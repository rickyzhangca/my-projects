#!/usr/bin/env python3
"""Let identical files in the archive share their disk space.

usage: share-copies.py [<folder> ...]     (default: icons and skeletons)

Most apps keep an icon for years, so most files here are byte for byte the same as another
release's. Each such copy is replaced by an APFS clone of the first: still a file of its own at its
own path, with its own times and permissions, but stored once until one of them is changed. Safe to
run again (after extracting a release): files that share already are left alone.
"""
import ctypes
import fcntl
import filecmp
import hashlib
import os
import stat
import struct
import sys
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOLDERS = sys.argv[1:] or [os.path.join(PROJECT, d) for d in ("icons", "skeletons")]
F_LOG2PHYS = 49
libc = ctypes.CDLL(None, use_errno=True)


def digest(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while data := f.read(1 << 20):
            h.update(data)
    return h.digest()


def place(path):
    """Where on the disk the file starts, or None if the system will not say."""
    with open(path, "rb") as f:
        try:
            return struct.unpack("=Iqq", fcntl.fcntl(f, F_LOG2PHYS, bytes(20)))[2]
        except OSError:
            return None


def share(first, copy):
    """Replaces copy with a clone of first; returns the bytes it no longer takes."""
    at = place(first)
    if at is not None and at == place(copy):
        return 0
    info, folder = os.stat(copy), os.path.dirname(copy)
    mode = stat.S_IMODE(os.stat(folder).st_mode)
    tmp = copy + ".sharing"
    os.chmod(folder, mode | stat.S_IWUSR)
    try:
        if libc.clonefile(os.fsencode(first), os.fsencode(tmp), 0):
            raise OSError(ctypes.get_errno(), "clonefile", copy)
        if not filecmp.cmp(tmp, copy, shallow=False):
            raise SystemExit(f"not the same after all: {first} {copy}")
        os.chmod(tmp, stat.S_IMODE(info.st_mode) | stat.S_IWUSR)
        os.utime(tmp, ns=(info.st_atime_ns, info.st_mtime_ns))
        os.chmod(tmp, stat.S_IMODE(info.st_mode))
        os.replace(tmp, copy)
    finally:
        if os.path.exists(tmp):
            os.remove(tmp)
        os.chmod(folder, mode)
    return info.st_size


by_size = defaultdict(list)
for top in FOLDERS:
    for folder, _, names in os.walk(top):
        for name in names:
            path = os.path.join(folder, name)
            info = os.lstat(path)
            if stat.S_ISREG(info.st_mode) and info.st_nlink == 1 and info.st_size:
                by_size[info.st_size].append(path)
paths = [p for same in by_size.values() if len(same) > 1 for p in same]
groups = defaultdict(list)
with ThreadPoolExecutor(6) as pool:
    for path, key in zip(paths, pool.map(digest, paths)):
        groups[key].append(path)

freed = changed = copies = 0
for first, *rest in groups.values():  # one at a time: copies can lie in the same folder
    copies += len(rest)
    for copy in rest:
        if n := share(first, copy):
            freed, changed = freed + n, changed + 1
print(f"{copies} copies of another file: {changed} now share its space ({freed / 1e9:.1f} GB), {copies - changed} already did")
