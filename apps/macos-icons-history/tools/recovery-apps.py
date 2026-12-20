#!/usr/bin/env python3
"""Add the apps that only the installer's own system carries (Startup Disk, Reset Password, the
installer and its utilities in the BaseSystem / recoveryOS, or the "Install macOS" app itself).

usage: recovery-apps.py [--full <dir>] [--verify] [--installed-bom <bom>] <kind> <source-root> <skeleton-root> <all-paths.gz> [<dest-prefix>]
  --full       also copy each added bundle whole into <dir> (for the code signature check)
  --verify     add only bundles that pass Apple's code signature check where they stand
  --installed-bom  the source's BaseSystem.bom when the installation copies that volume onto the Mac
               (10.0–10.3: the install disc is the base system): apps it lists are ordinary
               installed apps the packages lack, recorded as kind "base" (no recovery mark)
  kind         recovery (a BaseSystem or recoveryOS volume) or installer (the Install app's folder)
  dest-prefix  where the source root's apps land in the skeleton (default: the same paths)

basesystem.py completes bundles the packages carry in part; this adds the bundles they lack
altogether. For each .app under <source-root> (nested ones too) whose Info.plist the path list does
not have: copy its Info plists and icon files into the skeleton (where absent), append its paths to
the path list, and record it in <skeleton>/../extra-apps.tsv (path, kind) so the export can say
where it came from.
"""
import gzip
import plistlib
import os
import re
import shutil
import subprocess
import sys

args = sys.argv[1:]
full = None
verify = False
bom = None
while args[0].startswith("--"):
    if args[0] == "--full":
        full, args = args[1], args[2:]
    elif args[0] == "--verify":
        verify, args = True, args[1:]
    elif args[0] == "--installed-bom":
        bom, args = args[1], args[2:]
APPLE = ('=anchor apple or (anchor apple generic'
         ' and certificate root = H"611e5b662c593a08ff58d14ae22452d198df6c60"'
         ' and certificate leaf[subject.CN] = "Software Signing"'
         ' and certificate leaf[subject.OU] = "Apple Software")')
kind, src_root, skel, paths_file = args[:4]
prefix = args[4].strip("/") if len(args) > 4 else ""

with gzip.open(paths_file, "rt", encoding="utf-8", errors="surrogateescape") as f:
    paths = {l.rstrip("\n").lstrip("./").rstrip("/") for l in f if l.strip()}

INFO = ("Contents/Info.plist", "Contents/Info-macos.plist")
ICONISH = re.compile(r"^Contents/(Info(-macos)?\.plist|Resources/[^/]*\.(icns|car|tiff?|rsrc)|"
                     r"Resources/[^/]+\.lproj/[^/]*\.icns)$")
SKIP = re.compile(r"^(dev|Volumes|private/var/vm|\.Spotlight-V100|\.fseventsd|\.Trashes|"
                  r"System/Installation/Packages)(/|$)")   # helpers inside the packages themselves

found = []
installed = set()
for dirpath, dirnames, filenames in os.walk(src_root):
    rel_dir = os.path.relpath(dirpath, src_root)
    if SKIP.match(rel_dir):
        dirnames[:] = []
        continue
    for d in dirnames:
        if d.endswith(".app") and not os.path.islink(os.path.join(dirpath, d)):
            found.append(os.path.normpath(os.path.join(rel_dir, d)))

def copy(src, dest):
    """Contents, mode and dates, not file flags: recoveryOS files carry flags (restricted,
    compressed) that may not be set here."""
    shutil.copyfile(src, dest)
    shutil.copymode(src, dest)
    st = os.stat(src)
    os.utime(dest, ns=(st.st_atime_ns, st.st_mtime_ns))


tsv = os.path.join(os.path.dirname(skel.rstrip("/")), "extra-apps.tsv")
known, ids = {}, {}
if os.path.exists(tsv):
    for line in open(tsv, encoding="utf-8"):
        p, k, *rest = line.rstrip("\n").split("\t")
        known[p] = k
        if rest and rest[0]:
            ids[rest[0]] = p


def installed_ids():
    """Bundle identifiers of the apps the skeleton already has: recoveryOS carries copies of some
    installed apps (Safari, Terminal, Disk Utility), which are not apps of its own."""
    out = set()
    for dirpath, dirnames, filenames in os.walk(skel):
        if dirpath.endswith(".app/Contents") and "Info.plist" in filenames:
            try:
                b = plistlib.load(open(os.path.join(dirpath, "Info.plist"), "rb")).get("CFBundleIdentifier")
                if b:
                    out.add(b)
            except Exception:
                pass
    return out


def bundle_id(app):
    for i in INFO:
        try:
            return plistlib.load(open(os.path.join(app, i), "rb")).get("CFBundleIdentifier", "")
        except Exception:
            pass
    return ""

installed = installed_ids() - set(ids)
base = set()
if bom:
    out = subprocess.run(["lsbom", "-s", "-f", bom], capture_output=True, text=True).stdout
    base = {l.strip().lstrip("./") for l in out.splitlines()}
added_paths, added_apps, failed = [], [], []
for app in sorted(found):
    src = os.path.join(src_root, app)
    dest_rel = os.path.join(prefix, app) if prefix else app
    if any(os.path.join(dest_rel, i) in paths for i in INFO):
        continue   # the packages carry it (basesystem.py completes partial ones)
    if not any(os.path.isfile(os.path.join(src, i)) for i in INFO):
        continue
    bid = bundle_id(src)
    if bid and bid in installed and "/" + dest_rel not in known:
        print(f"  already installed elsewhere ({bid}): /{dest_rel}")
        continue
    if bid and bid in ids:   # the same app already added from elsewhere (the Install app)
        print(f"  same as {ids[bid]}: /{dest_rel}")
        continue
    if verify:
        r = subprocess.run(["codesign", "--verify", "--no-strict", "-R", APPLE, src], capture_output=True, text=True)
        if r.returncode:
            print(f"  NOT ADDED (signature check failed): /{dest_rel}: {' '.join(r.stderr.split())}")
            failed.append(dest_rel)
            continue
    for dirpath, dirnames, filenames in os.walk(src):
        dirnames[:] = [d for d in dirnames if not d.endswith(".app")]   # nested apps on their own
        for name in filenames:
            p = os.path.join(dirpath, name)
            rel_bundle = os.path.relpath(p, src)
            rel = os.path.join(dest_rel, rel_bundle)
            if rel not in paths:
                added_paths.append(rel)
                paths.add(rel)
            for dest_root, wanted in ((skel, ICONISH.match(rel_bundle) and not os.path.islink(p)), (full, full)):
                if not wanted:
                    continue
                dest = os.path.join(dest_root, rel)
                if os.path.lexists(dest):
                    continue
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                if os.path.islink(p):
                    os.symlink(os.readlink(p), dest)
                else:
                    copy(p, dest)
        if full:   # links to folders (Versions/Current) too
            for d in dirnames:
                p = os.path.join(dirpath, d)
                if os.path.islink(p):
                    dest = os.path.join(full, dest_rel, os.path.relpath(p, src))
                    if not os.path.lexists(dest):
                        os.makedirs(os.path.dirname(dest), exist_ok=True)
                        os.symlink(os.readlink(p), dest)
    mac, plain = (os.path.join(skel, dest_rel, "Contents", n) for n in ("Info-macos.plist", "Info.plist"))
    if os.path.isfile(mac) and not os.path.exists(plain):
        copy(mac, plain)   # CFBundle reads Info-macos.plist when there is no Info.plist
    app_kind = "base" if any(os.path.join(app, i) in base for i in INFO) else kind
    known["/" + dest_rel] = app_kind
    if bid:
        ids[bid] = "/" + dest_rel
    added_apps.append(dest_rel)
    print(f"  {app_kind} app: /{dest_rel}")

if added_paths:
    with gzip.open(paths_file, "at", encoding="utf-8", errors="surrogateescape") as f:
        f.writelines(p + "\n" for p in added_paths)
with open(tsv, "w", encoding="utf-8") as f:
    by_path = {p: b for b, p in ids.items()}
    f.writelines(f"{p}\t{k}\t{by_path.get(p, '')}\n" for p, k in sorted(known.items()))
print(f"  {len(added_apps)} {kind} apps added" + (f", {len(failed)} failed the signature check" if failed else ""))
sys.exit(1 if failed else 0)
