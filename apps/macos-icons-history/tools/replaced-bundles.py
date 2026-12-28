#!/usr/bin/env python3
"""List what a software update removes by replacing whole bundles.

usage: replaced-bundles.py <PackageInfo> <payload-list> <skeleton-root> <paths.txt>

A package lays most of its files over the system's own, but a bundle its PackageInfo names under
upgrade-bundle takes the place of the old one: a file only the old one had is gone (ARDAgent's icon
in 10.13.2). Prints those paths, as a cleanList does, for clean-list.py.
"""
import os
import sys
import xml.etree.ElementTree as ET

info, payload, root, paths_file = sys.argv[1:]

tree = ET.parse(info).getroot()
ids = {b.get("id") for u in tree.findall("upgrade-bundle") for b in u.findall("bundle")}
bundles = {
    os.path.normpath(b.get("path")) + "/"
    for b in tree.iter("bundle")
    if b.get("path") and ("*" in ids or b.get("id") in ids)
}
if not bundles:
    sys.exit()


def lines(name):
    with open(name, encoding="utf-8", errors="surrogateescape") as f:
        return {os.path.normpath(line.rstrip("\n").removeprefix("./")) for line in f if line.strip()}


new = lines(payload)
old = lines(paths_file)
for folder, _, files in os.walk(root):
    old |= {os.path.relpath(os.path.join(folder, name), root) for name in files}
sys.stdout.reconfigure(errors="surrogateescape")
for path in sorted(old - new):
    # Only a bundle the update really brings: a name in PackageInfo alone replaces nothing.
    if any(path.startswith(b) and b + "Contents/Info.plist" in new for b in bundles):
        print(path)
