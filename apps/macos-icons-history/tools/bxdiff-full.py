#!/usr/bin/env python3
"""Rebuild the file a full-replacement BXDIFF50 patch carries (recoveryOS, 12+:
AssetData/payloadv2/basesystem_patches/*BaseSystem.dmg in the macOS installer's update zip).

usage: bxdiff-full.py <patch> <out>

Such a patch is a 60-byte header and one pbzx (xz) or pbzm (LZRaven, 27+) stream of the whole file:
  0x00  b'BXDIFF50'
  0x10  u64 LE  size of the result
  0x20  u64 LE  length of the stream that follows the header
  0x28  20 bytes  SHA-1 of the result
The result is written only if its size and SHA-1 match the header; anything else (a real delta
against a base file) is refused.
"""
import hashlib
import os
import struct
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pbzx  # noqa: E402


class Hashing:
    def __init__(self, f):
        self.f, self.sha, self.size = f, hashlib.sha1(), 0

    def write(self, b):
        self.sha.update(b)
        self.size += len(b)
        self.f.write(b)


def main():
    patch, out = sys.argv[1:3]
    with open(patch, "rb") as f:
        head = f.read(0x3C)
        if head[:8] != b"BXDIFF50":
            sys.exit(f"{patch}: not a BXDIFF50 patch")
        size, = struct.unpack("<Q", head[0x10:0x18])
        length, = struct.unpack("<Q", head[0x20:0x28])
        digest = head[0x28:0x3C]
        if 0x3C + length != os.path.getsize(patch) or f.read(4) not in (b"pbzx", b"pbzm"):
            sys.exit(f"{patch}: not a full-replacement patch")
        f.seek(0x3C)
        tmp = out + ".part"
        with open(tmp, "wb") as o:
            h = Hashing(o)
            pbzx.decode(f, h)
    if h.size != size or h.sha.digest() != digest:
        os.remove(tmp)
        sys.exit(f"{patch}: result does not match the patch's size and SHA-1")
    os.rename(tmp, out)
    print(f"  {size} bytes, SHA-1 {digest.hex()} matches the patch")


if __name__ == "__main__":
    main()
