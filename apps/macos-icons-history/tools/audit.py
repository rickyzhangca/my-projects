#!/usr/bin/env python3
"""Audit one extracted version against everything the installer contains.

usage: audit.py <all-paths.txt[.gz]> <skeleton-root> <manifest.jsonl>

all-paths.txt lists every path in the system (archive entries, hard-link paths, app cryptex
files), relative, without a leading slash. For every .app bundle in it this checks that:
  * the skeleton has its Info.plist;
  * every icon resource the installer holds for it (.icns / Assets.car in Contents/Resources)
    made it into the skeleton;
  * if it is Apple's and the icon it declares exists in the installer, the manifest has an icon.
Apps that declare an icon file the installer does not contain are listed, not failed: the
system shows a generic icon for those too. Exits 1 if anything failed.
"""
import gzip
import json
import os
import plistlib
import subprocess
import sys


def load_plist(path):
    """Info.plist as a dict. Old releases (10.0–10.2) have NeXT-style text plists and XML with
    MacRoman bytes, which plistlib rejects but CoreFoundation reads; fall back to plutil."""
    try:
        with open(path, "rb") as f:
            return plistlib.load(f)
    except Exception:
        out = subprocess.run(["plutil", "-convert", "xml1", "-o", "-", path],
                             capture_output=True, check=True).stdout
        return plistlib.loads(out)


paths_file, root, manifest_file = sys.argv[1:4]
paths = set()
opener = gzip.open if paths_file.endswith(".gz") else open
with opener(paths_file, "rt", encoding="utf-8", errors="surrogateescape") as f:
    for line in f:
        p = line.rstrip("\n").lstrip("/")
        if p:
            paths.add(p)

# Files the signature check left out on purpose (unverified, and no icon depends on them).
unverified = set()
uv = os.path.join(os.path.dirname(root.rstrip("/")), "unverified.txt")
if os.path.exists(uv):
    unverified = {l.rstrip("\n") for l in open(uv, encoding="utf-8", errors="surrogateescape") if l.strip()}

SUFFIX = "/Contents/Info.plist"
# Cocoa apps of 10.0–10.2 may have only Info-macos.plist (the skeleton then holds it as Info.plist).
MACOS = "/Contents/Info-macos.plist"
apps = sorted({p[: -len(SUFFIX)] for p in paths if p.endswith(".app" + SUFFIX)} |
              {p[: -len(MACOS)] for p in paths if p.endswith(".app" + MACOS)})
# Every app bundle in the installer must have one or the other, or it would be missed silently.
bundles = {p.rstrip("/") for p in paths if p.rstrip("/").endswith(".app")}
for b in sorted(bundles - set(apps)):
    if any(q.startswith(b + "/Contents/") for q in paths):
        print(f"  note: /{b}: app bundle with no Info.plist (not exported)")
manifest = {}
for line in open(manifest_file):
    r = json.loads(line)
    manifest[r["path"].lstrip("/")] = r

errors, absent, third_party, no_icon = [], [], 0, 0
with_icon = 0
for app in apps:
    plist_path = os.path.join(root, app + SUFFIX)
    if not os.path.exists(plist_path) and app + SUFFIX in unverified:
        absent.append(f"{app}: left out, not verified by its bundle's signature")
        continue
    if not os.path.exists(plist_path):
        errors.append(f"Info.plist not extracted: {app}")
        continue
    try:
        info = load_plist(plist_path)
    except Exception as e:
        errors.append(f"unreadable Info.plist ({e}): {app}")
        continue
    bid = info.get("CFBundleIdentifier") or ""
    if not bid and os.environ.get("PRERELEASE"):   # same rule as extract-icons.m
        c = f'{info.get("NSHumanReadableCopyright", "")} {info.get("CFBundleGetInfoString", "")}'
        if not ("copyright" in c.lower() and "Apple" not in c):
            bid = "com.apple.prerelease"
    if not bid.startswith("com.apple."):
        third_party += 1
        continue

    res = app + "/Contents/Resources/"

    def link_outside(p):
        """A symlink in the skeleton whose target the installer does not have (e.g. an icon that
        links into a component Apple shipped separately, like Java in 10.7–10.8)."""
        full = os.path.join(root, p)
        if not os.path.islink(full) or os.path.exists(full):
            return False
        target = os.path.relpath(os.path.realpath(full), os.path.realpath(root))
        return target.startswith("..") or target not in paths
    held = {p for p in paths if p.startswith(res) and "/" not in p[len(res):]
            and not p[len(res):].startswith("._")   # AppleDouble metadata (10.1–10.2 archives)
            and (p.endswith((".icns", ".tif", ".tiff")) or p.endswith("Assets.car"))}
    for p in held:
        if link_outside(p):
            absent.append(f"/{p}: links to /{os.path.relpath(os.path.realpath(os.path.join(root, p)), os.path.realpath(root))}, not in installer")
        elif p in unverified:
            absent.append(f"/{p}: left out, not verified by its bundle's signature")
        elif not os.path.exists(os.path.join(root, p)):
            errors.append(f"icon resource not extracted: /{p}")

    name = info.get("CFBundleIconName")
    primary = (info.get("CFBundleIcons") or {}).get("CFBundlePrimaryIcon") if isinstance(info.get("CFBundleIcons"), dict) else None
    if not name and isinstance(primary, dict):
        name = primary.get("CFBundleIconName")
        if primary.get("CFBundleIconFiles"):
            errors.append(f"uses CFBundleIconFiles (PNG icons, not handled): /{app}")
    file = info.get("CFBundleIconFile")
    declared = []
    if isinstance(file, str) and file:
        f = file if os.path.splitext(file)[1] else file + ".icns"
        declared.append(f.lstrip("/") if f.startswith("/") else res + f)
    if isinstance(name, str) and name:
        declared.append(res + "Assets.car")
    # A declared file can also be reached through a symlinked Contents/Resources (the link is a
    # path in the list with nothing under it); then it must resolve in the skeleton.
    available = []
    # Like CFBundle, a declared file may sit in a localization folder (iCal 1.5 in 10.3).
    dev = info.get("CFBundleDevelopmentRegion") if isinstance(info.get("CFBundleDevelopmentRegion"), str) else "English"
    def localized(d):
        if not d.startswith(res) or "/" in d[len(res):]:
            return []
        return [res + l + "/" + d[len(res):] for l in (dev + ".lproj", "English.lproj", "en.lproj", "Base.lproj")]
    for d in declared:
        if link_outside(d):
            continue
        if d in paths or os.path.exists(os.path.join(root, d)):
            available.append(d)
        elif any(l in paths or os.path.exists(os.path.join(root, l)) for l in localized(d)):
            available.append(next(l for l in localized(d) if l in paths or os.path.exists(os.path.join(root, l))))
        elif res.rstrip("/") in paths and not any(p.startswith(res) for p in paths):
            link = os.path.join(root, res.rstrip("/"))
            if os.path.isdir(link) and not os.path.islink(link):
                continue   # a folder whose every file an update deleted (10.7.4's AddressBookManager)
            errors.append(f"Contents/Resources is a link that does not resolve in the skeleton "
                          f"({os.readlink(link) if os.path.islink(link) else 'not extracted as a link'}): /{app}")

    rec = manifest.get(app)
    if rec is None:
        errors.append(f"not in manifest: /{app}")
        continue
    if rec.get("icon"):
        with_icon += 1
        if rec.get("blank"):
            errors.append(f"extracted icon is blank (fully transparent): /{app}")
        if rec.get("variantCheck"):
            errors.append(f"variants: {rec['variantCheck']}: /{app}")
        if rec.get("badged") or rec.get("badgeCheck"):
            errors.append(f"render is badged or unchecked ({rec.get('badgeCheck') or 'badgeDiff ' + str(rec.get('badgeDiff'))}): /{app}")
    elif available:
        # Assets.car alone does not prove an icon exists under that name; check the file.
        # A file Apple shipped empty (EOModeler's EOapp.icns in DP3) holds no icon either.
        real = [d for d in available if not d.endswith("Assets.car")
                and not (os.path.isfile(os.path.join(root, d)) and os.path.getsize(os.path.join(root, d)) == 0)]
        if not real and len(real) < len([d for d in available if not d.endswith("Assets.car")]):
            no_icon += 1
        elif real:
            errors.append(f"icon file exists but no icon extracted: /{app} ({', '.join(available)})")
        else:
            # Ask the catalog itself whether it holds an icon under that name.
            car = os.path.join(root, res + "Assets.car")
            out = subprocess.run(["/usr/bin/assetutil", "-I", car], capture_output=True, text=True).stdout
            try:
                assets = json.loads(out)
            except ValueError:
                assets = []
            kinds = {a.get("AssetType") for a in assets if isinstance(a, dict) and a.get("Name") == name}
            if kinds & {"Icon Image", "IconImageStack", "MultiSized Image"}:
                errors.append(f"Assets.car holds icon {name!r} but none extracted: /{app}")
            else:
                absent.append(f"/{app}: Assets.car has no icon named {name!r} (has {sorted(k for k in kinds if k) or 'nothing'})")
    else:
        no_icon += 1
        if declared:
            absent.append(f"/{app}: declares {', '.join('/' + d for d in declared)}, not in installer")

print(f"  audit: {len(apps)} app bundles, {third_party} third-party skipped, "
      f"{with_icon} with icons, {no_icon} declare no available icon")
for a in absent:
    print(f"  note: {a}")
for e in errors:
    print(f"  ERROR: {e}")
print(f"  audit {'FAILED' if errors else 'passed'} ({len(errors)} errors)")
sys.exit(1 if errors else 0)
