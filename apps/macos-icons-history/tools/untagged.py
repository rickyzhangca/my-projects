#!/usr/bin/env python3
"""Copies of the icons with their colour profile ignored, for the site's data to compare.

usage: untagged.py <versionKey>...      write icons/<key>/untagged/<icon>.webp, from skeletons/<key>
       untagged.py --root <root> <iconsDir>      the same for any extracted root and its icons

Apple went back and forth between tagging the same pixels Generic RGB and sRGB (10.11 to 10.14 above
all). Each is drawn as tagged, so one is a little darker, and it would pass for another design. An icon
file whose largest picture has a profile other than sRGB gets a copy of its bare pixels here; two icons
are the same if they look the same either as drawn or bare (look-alike.mjs). Nothing here is shown.
"""
import json
import os
import plistlib
import shutil
import struct
import subprocess
import sys
import zlib
from xml.parsers.expat import ExpatError

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# The kinds of an icon file's pictures that can be PNG, with their size.
SIZES = {b"ic11": 32, b"ic12": 64, b"ic07": 128, b"ic08": 256, b"ic13": 256, b"ic09": 512,
         b"ic14": 512, b"ic10": 1024}


def largest(icns):
    """The data of the largest picture in an icon file, or None."""
    best, at = (0, None), 8
    while icns[:4] == b"icns" and at + 8 <= len(icns):
        kind, length = struct.unpack(">4sI", icns[at:at + 8])
        if length < 8:
            break
        if SIZES.get(kind, 0) > best[0]:
            best = (SIZES[kind], icns[at + 8:at + length])
        at += length
    return best[1]


def bare(png):
    """A PNG without its colour profile, or None if it has none or sRGB."""
    at, parts, other = 8, [png[:8]], False
    while png[:4] == b"\x89PNG" and at + 8 <= len(png):
        length, kind = struct.unpack(">I4s", png[at:at + 8])
        if kind == b"iCCP":
            body = png[at + 8:at + 8 + length]
            other = b"sRGB" not in zlib.decompress(body[body.index(b"\0") + 2:]).replace(b"\0", b"")
        elif kind not in (b"gAMA", b"cHRM"):
            parts.append(png[at:at + 12 + length])
        at += length + 12
    return b"".join(parts) if other else None


def icon_file(root, path):
    """The icon file of the app at `path`, or `path` itself for an icon that is no app's (the Trash)."""
    if path.endswith(".icns"):
        return root + path
    with open(f"{root}{path}/Contents/Info.plist", "rb") as f:
        name = plistlib.load(f)["CFBundleIconFile"]
    name += "" if name.endswith(".icns") else ".icns"
    return root + name if name.startswith("/") else f"{root}{path}/Contents/Resources/{name}"


def copy(root, record, out):
    try:
        with open(icon_file(root, record["path"]), "rb") as f:
            png = bare(largest(f.read()) or b"")
    except (OSError, KeyError, plistlib.InvalidFileException, ExpatError):
        return False   # drawn from something else, or from before icon files held PNG (10.0's plists)
    if png:
        with open(os.path.join(out, record["icon"].replace(".webp", ".png")), "wb") as f:
            f.write(png)
    return png is not None


def main():
    if sys.argv[1:2] == ["--root"]:
        _, _, root, icons = sys.argv
        jobs = [(os.path.basename(icons), icons, root)]
    else:
        jobs = [(k, f"{PROJECT}/icons/{k}", f"{PROJECT}/skeletons/{k}/root") for k in sys.argv[1:]]
    for key, icons, root in jobs:
        if not os.path.isdir(root):
            sys.exit(f"no skeleton for {key}")
        with open(f"{icons}/manifest.jsonl", encoding="utf-8") as f:
            records = [json.loads(line) for line in f if line.strip()]
        records = [r for r in records if r.get("icon") and r.get("source") == "icns"]
        out = f"{icons}/untagged"
        shutil.rmtree(out, ignore_errors=True)
        os.mkdir(out)
        n = sum(copy(root, r, out) for r in records)
        if n:
            subprocess.run(["node", f"{PROJECT}/web/scripts/shrink.mjs", out], check=True)
        else:
            os.rmdir(out)
        print(f"  {key}: {n} icons with another colour profile")


main()
