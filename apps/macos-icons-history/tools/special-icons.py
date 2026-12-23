#!/usr/bin/env python3
"""Add first-party icons that act like apps but are no .app bundle (the Dock's Trash, Dashboard
widgets, Launchpad while it was a part of the Dock) to a version's manifest, so they show up as rows
of their own next to the apps, and mark apps that came from the installer's own system
(extra-apps.tsv, written by recovery-apps.py).

usage: special-icons.py <skeleton-root> <out-dir>

Writes <id>.png into <out-dir> and replaces this script's records (marked "special": true) in
<out-dir>/manifest.jsonl. to-webp.mjs then converts the PNGs like any other icon. An entry whose
source is not in this release is skipped.
"""
import glob
import json
import plistlib
import os
import re
import shutil
import subprocess
import sys
import tempfile

root, out = sys.argv[1:]

CORETYPES = "/System/Library/CoreServices/CoreTypes.bundle/Contents/Resources/"
DOCK = "/System/Library/CoreServices/Dock.app/Contents/Resources/"
# One row per entry: the first source that exists wins (CoreTypes from 10.4, the Dock's PNGs in
# 10.2–10.3; IconServices draws the Trash the same in every appearance, so there are no variants).
ENTRIES = [
    ("com.apple.trash", "Trash", [CORETYPES + "TrashIcon.icns", DOCK + "trashempty.png"]),
    ("com.apple.trash.full", "Trash (full)", [CORETYPES + "FullTrashIcon.icns", DOCK + "trashfull.png"]),
    # Lion's first preview, where Launchpad was a part of the Dock and not yet an app.
    ("com.apple.launchpad.launcher", "Launchpad", [DOCK + "springboard.png"]),
]


def png_size(path):
    with open(path, "rb") as f:
        head = f.read(24)
    return int.from_bytes(head[16:20], "big")


def largest_png(src, dest):
    """Copy a PNG, or the largest image of an .icns, to dest; returns its width in pixels."""
    if src.endswith(".png"):
        shutil.copyfile(src, dest)
        return png_size(dest)
    with tempfile.TemporaryDirectory() as tmp:
        iconset = os.path.join(tmp, "x.iconset")
        r = subprocess.run(["iconutil", "-c", "iconset", "-o", iconset, src], capture_output=True)
        pngs = [os.path.join(iconset, f) for f in os.listdir(iconset)] if r.returncode == 0 and os.path.isdir(iconset) else []
        if pngs:
            best = max(pngs, key=png_size)
            shutil.copyfile(best, dest)
            return png_size(dest)
        # Old icns iconutil can't read: sips decodes the largest representation.
        subprocess.run(["sips", "-s", "format", "png", src, "--out", dest], capture_output=True, check=True)
        return png_size(dest)


def system_version():
    p = os.path.join(os.path.dirname(root.rstrip("/")), "system-version.txt")
    m = re.search(r"system: (\S+)", open(p).read()) if os.path.exists(p) else None
    return m.group(1) if m else ""


manifest = os.path.join(out, "manifest.jsonl")
records = [json.loads(l) for l in open(manifest) if l.strip()]
records = [r for r in records if not r.get("special")]
added = []
for bid, name, sources in ENTRIES:
    src = next((s for s in sources if os.path.isfile(root + s)), None)
    if not src:
        continue
    px = largest_png(root + src, os.path.join(out, bid + ".png"))
    records.append({"bundleId": bid, "name": name, "path": src, "icon": bid + ".png", "px": px,
                    "source": "png" if src.endswith(".png") else "icns", "version": system_version(),
                    "special": True, "kind": "system"})
    added.append(f"{name} {px}px")
# Dashboard widgets (10.4–10.14): Icon.png is the icon shown in the widget bar.
for wdgt in sorted(glob.glob(os.path.join(root, "Library/Widgets/*.wdgt"))):
    info = os.path.join(wdgt, "Info.plist")
    # Icon.png, a Retina Icon@2x.png from 10.8, or (10.9+) an Icon.icns: the largest wins.
    icns = os.path.join(wdgt, "Icon.icns")
    pngs = [p for p in (os.path.join(wdgt, "Icon@2x.png"), os.path.join(wdgt, "Icon.png")) if os.path.isfile(p)]
    if not pngs and not os.path.isfile(icns):
        continue
    icon = icns if os.path.isfile(icns) else max(pngs, key=png_size)
    if os.path.isfile(icns) and pngs:
        tmp = os.path.join(out, ".probe.png")
        if largest_png(icns, tmp) < png_size(max(pngs, key=png_size)):
            icon = max(pngs, key=png_size)
        os.remove(tmp)
    try:
        meta = plistlib.load(open(info, "rb")) if os.path.isfile(info) else {}
    except Exception:
        meta = {}
    folder = os.path.basename(wdgt)[:-5]
    bid = meta.get("CFBundleIdentifier") or "com.apple.widget." + folder
    name = meta.get("CFBundleDisplayName") or meta.get("CFBundleName") or folder
    out_name = bid + ".png"
    px = largest_png(icon, os.path.join(out, out_name))
    records.append({"bundleId": bid, "name": f"{name} widget", "path": "/" + os.path.relpath(wdgt, root),
                    "icon": out_name, "px": px, "source": "icns" if icon.endswith(".icns") else "png",
                    "version": meta.get("CFBundleShortVersionString") or meta.get("CFBundleVersion") or "",
                    "special": True, "kind": "widget"})
    added.append(f"{name} widget {px}px")

# Apps only the installer's own system carries.
tsv = os.path.join(os.path.dirname(root.rstrip("/")), "extra-apps.tsv")
origins = dict(l.rstrip("\n").split("\t")[:2] for l in open(tsv, encoding="utf-8")) if os.path.exists(tsv) else {}
for r in records:
    if origins.get(r.get("path")) in ("recovery", "installer"):   # "base": installed as usual
        r["origin"] = origins[r["path"]]

with open(manifest, "w") as f:
    for r in records:
        f.write(json.dumps(r, ensure_ascii=False, sort_keys=True) + "\n")
print(f"  special icons: {', '.join(added) or 'none'}")
if origins:
    print(f"  {sum(1 for r in records if r.get('origin'))} apps only on the installer's own system")
