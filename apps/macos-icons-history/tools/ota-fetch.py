#!/usr/bin/env python3
"""Fetch the members of a full macOS OTA update zip that icon extraction needs, straight from
Apple's CDN, without downloading the whole update (most of it is firmware and the system cryptex).

usage: ota-fetch.py <ota-zip-url> <dest-dir> [<member-regex>]

Reads the zip's central directory by HTTP range, then fetches every member matching the regex
(default: the payload chunks, the hard-link list and the app cryptex) in parallel, each checked
against the CRC-32 the zip records for it. Members land under <dest-dir> by their own path
(<dest-dir>/AssetData/payloadv2/payload.000, ...), which extract-version.sh reads as a folder.
Only Apple's update servers.
"""
import concurrent.futures
import os
import re
import struct
import sys
import urllib.request
import zlib

url, dest = sys.argv[1:3]
pattern = re.compile(sys.argv[3] if len(sys.argv) > 3 else
                     r"^AssetData/payloadv2/(payload\.[0-9]+|links\.txt|image_patches/cryptex-app)$")
assert re.match(r"^https://updates\.cdn-apple\.com/", url), f"not Apple's update CDN: {url}"
PART = 64 << 20  # one ranged request at most; big members come in several


def get(a, b):
    req = urllib.request.Request(url, headers={"Range": f"bytes={a}-{b}"})
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=120) as r:
                data = r.read()
            if len(data) == b - a + 1:
                return data
        except OSError:
            if attempt == 4:
                raise
    raise OSError(f"short read {a}-{b}")


def directory():
    with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=60) as r:
        size = int(r.headers["Content-Length"])
    tail = get(size - 65536, size - 1)
    i = tail.rfind(b"PK\x06\x06")
    if i >= 0:
        cd_size, cd_off = struct.unpack("<QQ", tail[i + 40:i + 56])
    else:
        i = tail.rfind(b"PK\x05\x06")
        cd_size, cd_off = struct.unpack("<II", tail[i + 12:i + 20])
    cd, p = get(cd_off, cd_off + cd_size - 1), 0
    while cd[p:p + 4] == b"PK\x01\x02":
        method, = struct.unpack("<H", cd[p + 10:p + 12])
        crc, csize, usize = struct.unpack("<III", cd[p + 16:p + 28])
        nl, el, cl = struct.unpack("<HHH", cd[p + 28:p + 34])
        off, = struct.unpack("<I", cd[p + 42:p + 46])
        name = cd[p + 46:p + 46 + nl].decode()
        extra, q = cd[p + 46 + nl:p + 46 + nl + el], 0
        while q + 4 <= len(extra):  # zip64 sizes and offset
            tag, length = struct.unpack("<HH", extra[q:q + 4])
            if tag == 1:
                vals = list(struct.unpack("<" + "Q" * (length // 8), extra[q + 4:q + 4 + length]))
                if usize == 0xFFFFFFFF: usize = vals.pop(0)
                if csize == 0xFFFFFFFF: csize = vals.pop(0)
                if off == 0xFFFFFFFF: off = vals.pop(0)
            q += 4 + length
        yield name, method, crc, csize, off
        p += 46 + nl + el + cl


def fetch(member):
    name, method, crc, csize, off = member
    head = get(off, off + 29)
    nl, el = struct.unpack("<HH", head[26:30])
    start = off + 30 + nl + el
    out = os.path.join(dest, name)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    inflate = zlib.decompressobj(-15) if method == 8 else None
    check = 0
    with open(out + ".part", "wb") as f:
        for a in range(start, start + csize, PART):
            data = get(a, min(a + PART, start + csize) - 1)
            if inflate:
                data = inflate.decompress(data)
            check = zlib.crc32(data, check)
            f.write(data)
        if inflate:
            data = inflate.flush()
            check = zlib.crc32(data, check)
            f.write(data)
    if check != crc:
        raise ValueError(f"{name}: CRC-32 {check:08x}, the zip says {crc:08x}")
    os.rename(out + ".part", out)
    return name, csize


wanted = [m for m in directory() if pattern.search(m[0]) and not m[0].endswith("/")]
# Skip what an earlier, interrupted run already finished.
todo = [m for m in wanted if not os.path.exists(os.path.join(dest, m[0]))]
total = sum(m[3] for m in todo)
print(f"  {len(wanted)} members, {len(todo)} to fetch, {total / 1e9:.1f} GB", flush=True)
done = 0
with concurrent.futures.ThreadPoolExecutor(6) as pool:
    for name, size in pool.map(fetch, sorted(todo, key=lambda m: -m[3])):
        done += size
        print(f"\r  {done / 1e9:.1f} / {total / 1e9:.1f} GB", end="", flush=True)
print()
