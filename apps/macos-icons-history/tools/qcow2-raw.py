#!/usr/bin/env python3
"""Convert a QCOW2 disk image (QEMU's format) to a raw image that hdiutil can attach, read-only.

usage: qcow2-raw.py <image.qcow2> <out.raw>

Handles QCOW2 v2/v3 without encryption, backing files or incompatible features, with plain or
zlib-compressed clusters. Unallocated clusters are left as holes, so the output is sparse.
"""
import os
import struct
import sys
import zlib


def main():
    src, out = sys.argv[1:3]
    f = open(src, "rb")
    h = f.read(112)
    magic, ver, bfo, _bfs, cbits, size, crypt, l1size, l1off = struct.unpack(">IIQIIQIIQ", h[:48])
    if magic != 0x514649FB:
        sys.exit(f"{src}: not a QCOW2 image")
    if crypt or bfo:
        sys.exit(f"{src}: encrypted or backed images are not handled")
    if ver >= 3 and struct.unpack(">Q", h[72:80])[0]:
        sys.exit(f"{src}: incompatible features set")
    cs = 1 << cbits
    l2n = cs // 8
    f.seek(l1off)
    l1 = struct.unpack(f">{l1size}Q", f.read(8 * l1size))
    off_mask = (1 << 62) - 1
    with open(out + ".part", "wb") as o:
        o.truncate(size)
        done = 0
        for i, e in enumerate(l1):
            l2off = e & 0x00FFFFFFFFFFFE00
            if not l2off:
                continue
            f.seek(l2off)
            l2 = struct.unpack(f">{l2n}Q", f.read(cs))
            for j, d in enumerate(l2):
                vo = (i * l2n + j) * cs
                if vo >= size or not d:
                    continue
                if d & (1 << 62):   # compressed: offset and sector count packed by cluster bits
                    x = 62 - (cbits - 8)
                    coff = d & ((1 << x) - 1)
                    nsec = ((d & off_mask) >> x) + 1
                    f.seek(coff)
                    raw = f.read(nsec * 512 - (coff & 511))
                    data = zlib.decompressobj(-15).decompress(raw)[:cs]
                else:
                    if d & 1 and not (d & 0x00FFFFFFFFFFFE00):   # v3 "all zeroes" cluster
                        continue
                    f.seek(d & 0x00FFFFFFFFFFFE00)
                    data = f.read(cs)
                if data.count(0) == len(data):
                    continue
                o.seek(vo)
                o.write(data)
                done += 1
    os.rename(out + ".part", out)
    print(f"{out}: {size} bytes, {done} clusters of {cs} written")


if __name__ == "__main__":
    main()
