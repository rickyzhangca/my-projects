#!/usr/bin/env python3
"""tar stream filter: give every entry owner read/write (and search, for folders), so an archive
whose folders are read-only (Mac OS X 10.0–10.4 packages) can be extracted by a normal user.

usage: bsdtar -cf - --format pax @- < archive | writable.py | bsdtar -xf - ...
"""
import sys
import tarfile

src = tarfile.open(fileobj=sys.stdin.buffer, mode='r|')
dst = tarfile.open(fileobj=sys.stdout.buffer, mode='w|', format=tarfile.PAX_FORMAT)
for m in src:
    m.mode |= 0o700 if m.isdir() else 0o600
    dst.addfile(m, src.extractfile(m) if m.isreg() else None)
dst.close()
