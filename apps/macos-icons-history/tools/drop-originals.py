#!/usr/bin/env python3
"""Delete the app files a release's icons were drawn from, once the icons are drawn and checked.

usage: drop-originals.py [--dry-run] <skeleton-folder> ...

They take many times the space of the icons, and Apple still serves them: a release whose icons turn
out wrong is extracted again. Only for macOS 13 and iOS 14 and later; what is older is hard to find
again and stays. A release without its icons is left alone.

Of a macOS release the list of what the system holds stays (all-paths.txt.gz), and its symbolic
links, in links/: a restore image read by range does not say where a link leads (mtree-paths.py).
"""
import json
import os
import re
import shutil
import sys

folders = sys.argv[1:]
dry = "--dry-run" in folders
folders = [f.rstrip("/") for f in folders if f != "--dry-run"]
if not folders:
    sys.exit(__doc__)


def drawn(icons):
    """How many icons the release has, every one its manifest lists there."""
    with open(f"{icons}/manifest.jsonl", encoding="utf-8") as f:
        names = [r["icon"] for r in map(json.loads, f) if r.get("icon")]
    missing = [n for n in names if not os.path.getsize(f"{icons}/{n}")]
    if missing or not names:
        raise SystemExit(f"{icons}: icons missing: {missing or 'all'}")
    return len(names)


def keep_links(root, links):
    for folder, dirs, files in os.walk(root):
        for name in [*dirs, *files]:
            path = os.path.join(folder, name)
            if os.path.islink(path):
                to = os.path.join(links, os.path.relpath(path, root))
                os.makedirs(os.path.dirname(to), exist_ok=True)
                os.symlink(os.readlink(path), to)


def writable(remove, path, _):
    os.chmod(os.path.dirname(path), 0o755)
    if not os.path.islink(path):
        os.chmod(path, 0o755)
    remove(path)


for skeleton in folders:
    parent, key = os.path.split(os.path.abspath(skeleton))
    major = re.match(r"\d+", key)
    is_mac = os.path.isdir(f"{skeleton}/root") or os.path.isdir(f"{skeleton}/links")
    oldest = 13 if is_mac else 14
    if os.path.basename(parent) != "skeletons" or not major or int(major[0]) < oldest:
        raise SystemExit(f"not a release to do this to: {skeleton}")
    if is_mac and not os.path.isdir(f"{skeleton}/root"):
        continue  # done already
    count = drawn(f"{os.path.dirname(parent)}/icons/{key}")
    print(f"{key}: {count} icons drawn, originals {'would go' if dry else 'gone'}")
    if dry:
        continue
    if is_mac:
        shutil.rmtree(f"{skeleton}/links.new", ignore_errors=True)
        os.makedirs(f"{skeleton}/links.new")
        keep_links(f"{skeleton}/root", f"{skeleton}/links.new")
        os.rename(f"{skeleton}/links.new", f"{skeleton}/links")
        shutil.rmtree(f"{skeleton}/root", onerror=writable)
    else:
        shutil.rmtree(skeleton, onerror=writable)
