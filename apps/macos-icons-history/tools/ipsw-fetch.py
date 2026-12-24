#!/usr/bin/env python3
"""Fetch just the system disk image out of an Apple silicon restore image (.ipsw) on Apple's CDN.

usage: ipsw-fetch.py <ipsw-url> <out.dmg>

An .ipsw is a zip whose largest member is the system's .dmg, so it can be read in place by HTTP
range; one deflated in the zip (the iPhone's until iOS 11) is then inflated. The parts are fetched a few at a time, each retried on its own, and
the whole is checked against the CRC-32 the zip records. A complete image already at <out.dmg> is
kept.
"""
import io
import os
import sys
import time
import urllib.request
import zipfile
import zlib
from concurrent.futures import ThreadPoolExecutor

URL, OUT = sys.argv[1:3]
PART = 64 << 20


def fetch(start, end):
    """Bytes start..end-1 of the file."""
    for attempt in range(6):
        try:
            req = urllib.request.Request(URL, headers={"Range": f"bytes={start}-{end - 1}"})
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
                if r.status == 206 and len(data) == end - start:
                    return data
        except OSError:
            pass
        time.sleep(2**attempt)
    raise SystemExit(f"could not fetch bytes {start}-{end - 1} of {URL}")


class Remote(io.RawIOBase):
    """The remote file, seekable: enough for zipfile to read its directory."""

    def __init__(self):
        with urllib.request.urlopen(urllib.request.Request(URL, method="HEAD"), timeout=60) as r:
            self.size = int(r.headers["Content-Length"])
        self.pos = 0

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = offset + (0, self.pos, self.size)[whence]
        return self.pos

    def read(self, n=-1):
        end = self.size if n < 0 else min(self.size, self.pos + n)
        if end <= self.pos:
            return b""
        data = fetch(self.pos, end)
        self.pos = end
        return data


def crc(path):
    value = 0
    with open(path, "rb") as f:
        while data := f.read(PART):
            value = zlib.crc32(data, value)
    return value


image = max(zipfile.ZipFile(Remote()).infolist(), key=lambda i: i.file_size)
if not image.filename.endswith(".dmg") or image.compress_type not in (zipfile.ZIP_STORED, zipfile.ZIP_DEFLATED):
    raise SystemExit(f"unexpected largest member: {image.filename}")
size = image.file_size
stored = image.compress_type == zipfile.ZIP_STORED
fetched, length = (OUT, size) if stored else (f"{OUT}.deflated", image.compress_size)
if os.path.exists(OUT) and os.path.getsize(OUT) == size and crc(OUT) == image.CRC:
    print(f"  {image.filename}: already here")
    raise SystemExit

# The data follows the member's own header, whose name and extra field have their own lengths.
head = fetch(image.header_offset, image.header_offset + 30)
base = image.header_offset + 30 + int.from_bytes(head[26:28], "little") + int.from_bytes(head[28:30], "little")
fd = os.open(fetched, os.O_RDWR | os.O_CREAT | os.O_TRUNC, 0o644)
os.ftruncate(fd, length)


def part(start):
    data = fetch(base + start, base + min(length, start + PART))
    while data:
        n = os.pwrite(fd, data, start)
        data, start = data[n:], start + n


with ThreadPoolExecutor(4) as pool:
    for _ in pool.map(part, range(0, length, PART)):
        pass
os.close(fd)
if not stored:
    inflate = zlib.decompressobj(-15)
    with open(fetched, "rb") as f, open(OUT, "wb") as out:
        while data := f.read(PART):
            out.write(inflate.decompress(data))
        out.write(inflate.flush())
    os.remove(fetched)
if crc(OUT) != image.CRC:
    raise SystemExit(f"{image.filename}: checksum mismatch")
print(f"  {image.filename}: {size} bytes, checksum matches")
