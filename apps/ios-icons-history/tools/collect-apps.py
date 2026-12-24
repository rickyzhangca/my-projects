#!/usr/bin/env python3
"""Copy what the icons need out of an iOS system into a skeleton.

usage: collect-apps.py <system root> <skeleton root>

From every app: Info.plist, its English name, Assets.car, and the .png files its icon can be.
Only the folders that hold apps are looked in; AppPlaceholders repeats the apps of
staged_system_apps, the ones a person can delete.
"""
import os
import plistlib
import re
import shutil
import sys

SRC, DST = sys.argv[1:]
APPS = ("Applications", "private/var/staged_system_apps", "System/Library/CoreServices")
NAMES = ("en.lproj/InfoPlist.strings", "English.lproj/InfoPlist.strings", "InfoPlist.loctable")


def named(info):
    """Every icon file name the Info.plist gives, however old the way of giving it."""
    found = [info.get("CFBundleIconFile"), *(info.get("CFBundleIconFiles") or [])]
    for key, icons in info.items():
        if key.startswith("CFBundleIcons") and isinstance(icons, dict):
            for icon in icons.values():
                if isinstance(icon, dict):
                    found += icon.get("CFBundleIconFiles") or []
    return tuple(os.path.splitext(f)[0].lower() for f in found if isinstance(f, str) and f)


count = 0
for folder in APPS:
    base = os.path.join(SRC, folder)
    for name in sorted(os.listdir(base)) if os.path.isdir(base) else []:
        app = os.path.join(base, name)
        plist = os.path.join(app, "Info.plist")
        if not name.endswith(".app") or not os.path.isfile(plist):
            continue
        with open(plist, "rb") as f:
            names = named(plistlib.load(f))
        take = ["Info.plist", "Assets.car", *NAMES]
        take += [
            f for f in os.listdir(app)
            if f.lower().endswith(".png") and (re.match(r"icon", f, re.I) or f.lower().startswith(names))
        ]
        for f in take:
            source, target = os.path.join(app, f), os.path.join(DST, folder, name, f)
            if os.path.isfile(source) and not os.path.islink(source):
                os.makedirs(os.path.dirname(target), exist_ok=True)
                shutil.copyfile(source, target)
        count += 1
if not count:
    raise SystemExit(f"no apps in {SRC}")
print(f"  {count} apps")
