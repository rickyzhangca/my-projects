#!/usr/bin/env python3
"""Remove from a skeleton what a software update deletes.

usage: clean-list.py <skeleton-root> <paths.txt> <cleanList file>...

An updater of 10.7 on deletes the files its Scripts name in Tools/cleanList*, one path a line,
after laying down its own. The same paths, and anything inside them, go from the skeleton and from
paths.txt, the list of every file the system has.
"""
import os
import shutil
import sys

root, paths_file, *lists = sys.argv[1:]


def relative(line):
    """A list's path from the system's root, or nothing for one that would leave it."""
    path = os.path.normpath(line.strip().lstrip("./"))
    return "" if path in ("", ".") or path.split("/")[0] == ".." else path


gone = set()
for name in lists:
    with open(name, encoding="utf-8", errors="surrogateescape") as f:
        gone |= {relative(line) for line in f} - {""}

removed = 0
for path in sorted(gone):
    target = os.path.join(root, path)
    if not os.path.lexists(target):
        continue
    if os.path.isdir(target) and not os.path.islink(target):
        shutil.rmtree(target)
    else:
        os.remove(target)
    removed += 1


def deleted(path):
    parts = path.strip("/").split("/")
    return any("/".join(parts[:n]) in gone for n in range(1, len(parts) + 1))


with open(paths_file, encoding="utf-8", errors="surrogateescape") as f:
    kept = [line for line in f if not deleted(line.rstrip("\n"))]
with open(paths_file, "w", encoding="utf-8", errors="surrogateescape") as f:
    f.writelines(kept)
print(f"  {removed} skeleton entries deleted by the update")
