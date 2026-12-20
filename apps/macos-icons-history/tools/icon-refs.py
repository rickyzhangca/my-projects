#!/usr/bin/env python3
"""List icon files that apps reference by absolute path but the skeleton does not have yet.

usage: icon-refs.py <skeleton-root> <all-paths.txt.gz> <out-list>

Some apps set CFBundleIconFile to a path elsewhere in the system (for example
"/System/Library/Image Capture/Support/Icons/module.icns"). The main extraction pass only takes
icon files inside app bundles, so this finds the referenced files that exist in the installer
(per all-paths) and are missing from the skeleton, and writes them, relative and one per line, to
out-list for a second, targeted `aa extract -include-path-list` pass. Prints how many it found.
"""
import gzip
import os
import plistlib
import re
import sys
import subprocess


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


root, paths_file, out = sys.argv[1:4]
with gzip.open(paths_file, "rt", encoding="utf-8", errors="surrogateescape") as f:
    paths = {line.rstrip("\n").lstrip("/") for line in f}

want = set()
for dirpath, dirnames, filenames in os.walk(root):
    if dirpath.endswith(".app/Contents") and "Info.plist" in filenames:
        try:
            info = load_plist(os.path.join(dirpath, "Info.plist"))
        except Exception:
            continue
        f = info.get("CFBundleIconFile")
        if not isinstance(f, str) or not f:
            continue
        f = f if os.path.splitext(f)[1] else f + ".icns"
        # Absolute paths point elsewhere in the system; relative names live in Contents/Resources
        # and may have any extension (TamilIM in 10.8 declares a .png).
        rel = f.lstrip("/") if f.startswith("/") else \
            os.path.relpath(os.path.join(dirpath, "Resources", f), root)
        if rel in paths and not os.path.lexists(os.path.join(root, rel)):
            want.add(rel)

# Icon files inside app bundles that the installer has but the skeleton lacks (in old cpio
# payloads, hard links whose first copy was skipped by the main pass), and Contents/Resources
# entries that are links (listed, but nothing listed under them).
children = set()
for p in paths:
    head, sep, _ = p.rpartition("/")
    while sep:
        if head in children:
            break
        children.add(head)
        head, sep, _ = head.rpartition("/")
for p in paths:
    if not os.path.lexists(os.path.join(root, p)):
        if re.search(r"\.app/Contents/Resources/((?!\._)[^/]*\.(icns|tiff?)|Assets\.car)$", p) or re.search(r"\.app/Contents/Info\.plist$", p):
            want.add(p)
        elif p.endswith(".app/Contents/Resources") and p not in children:
            want.add(p)

dangling = []
# Symlinks with absolute targets (old payloads link e.g. WebStart.icns to /System/Library/...)
# point at the live system; fetch their targets and repoint them inside the skeleton.
for dirpath, dirnames, filenames in os.walk(root):
    for name in dirnames + filenames:
        link = os.path.join(dirpath, name)
        if not os.path.islink(link):
            continue
        target = os.readlink(link)
        if not target.startswith("/"):
            continue
        rel = target.lstrip("/")
        if not os.path.exists(os.path.join(root, rel)):
            dangling.append(rel)
        os.remove(link)
        os.symlink(os.path.relpath(os.path.join(root, rel), dirpath), link)

# Also any relative link in the skeleton that does not resolve yet.
for dirpath, dirnames, filenames in os.walk(root):
    for name in dirnames + filenames:
        link = os.path.join(dirpath, name)
        if os.path.islink(link) and not os.path.exists(link):
            dangling.append(os.path.relpath(os.path.realpath(link), os.path.realpath(root)))
# A target may itself run through links (JavaVM.framework/Resources -> Versions/Current/...):
# fetch the target if the installer lists it, else every listed ancestor that has nothing listed
# under it (a link), so the next round can follow it.
iconish = re.compile(r"(\.(icns|car|tiff?|png)|/Info\.plist)$")
for rel in dangling:
    # Only what an icon needs: icon files and Info.plists, or directories on the way to them.
    if rel.startswith("..") or not (iconish.search(rel) or rel in children):
        continue
    if rel in paths:
        want.add(rel)
        continue
    head = rel
    while "/" in head:
        head = head.rpartition("/")[0]
        if head in paths and head not in children and not os.path.lexists(os.path.join(root, head)):
            want.add(head)

with open(out, "w") as fh:
    for p in sorted(want):
        fh.write(p + "\n")
print(f"  {len(want)} icon files, Info.plists or Resources links still to fetch")
