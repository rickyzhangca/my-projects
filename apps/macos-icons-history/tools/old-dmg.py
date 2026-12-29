#!/usr/bin/env python3
"""Turn an update of 2001 or 2002 into a disk image this macOS can mount.

usage: old-dmg.py <in.dmg|in.dmg.bin> <out.img>

Apple still serves the updates to 10.0 to 10.2.6 as .dmg.bin: the image in a MacBinary wrapper, which
is taken off. Up to 10.2.1 the image itself is of the first kind of UDIF, whose table is a resource
fork and whose blocks are packed with ADC. hdiutil no longer reads it, so it is unpacked to a plain
image (mount it with -imagekey diskimage-class=CRawDiskImage). Every partition is checked against the
CRC-32 the image has of it.
"""
import struct
import sys
import zlib

SECTOR = 512
ZERO, RAW, IGNORE, ADC, ZLIB = 0, 1, 2, 0x80000004, 0x80000005
COMMENT, END = 0x7FFFFFFE, 0xFFFFFFFF


def unwrap(data):
    """The data fork of a MacBinary file; any other file as it is."""
    length = struct.unpack(">I", data[83:87])[0]
    if data[0] == 0 and 0 < data[1] < 64 and data[74] == 0 and 0 < length <= len(data) - 128:
        return data[128:128 + length]
    return data


def adc(data):
    """Apple Data Compression: runs of plain bytes, and copies from what came before."""
    out, i = bytearray(), 0
    while i < len(data):
        b = data[i]
        if b & 0x80:
            n = (b & 0x7F) + 1
            out += data[i + 1:i + 1 + n]
            i += n + 1
            continue
        if b & 0x40:
            n, back = (b & 0x3F) + 4, (data[i + 1] << 8) + data[i + 2]
            i += 3
        else:
            n, back = ((b >> 2) & 0x0F) + 3, ((b & 3) << 8) + data[i + 1]
            i += 2
        start = len(out) - back - 1
        if start < 0:
            raise SystemExit("broken ADC data")
        for k in range(n):   # a copy may run into what it writes
            out.append(out[start + k])
    return bytes(out)


def unpack(kind, data, size):
    if kind in (ZERO, IGNORE):
        return bytes(size)
    block = {RAW: bytes, ADC: adc, ZLIB: zlib.decompress}.get(kind)
    if block is None:
        raise SystemExit(f"unknown kind of block {kind:#x}")
    out = block(data)
    if len(out) != size:
        raise SystemExit(f"a block of {len(out)} bytes, not {size}")
    return out


def tables(fork):
    """The blkx resources of a resource fork, one per partition."""
    data_at, map_at = struct.unpack(">II", fork[:8])
    types = map_at + struct.unpack(">H", fork[map_at + 24:map_at + 26])[0]
    for t in range(struct.unpack(">H", fork[types:types + 2])[0] + 1):
        kind, count, refs = struct.unpack(">4sHH", fork[types + 2 + 8 * t:types + 10 + 8 * t])
        for r in range(count + 1 if kind == b"blkx" else 0):
            at = types + refs + 12 * r
            start = data_at + (struct.unpack(">I", fork[at + 4:at + 8])[0] & 0xFFFFFF)
            yield fork[start + 4:start + 4 + struct.unpack(">I", fork[start:start + 4])[0]]


def main(source, target):
    with open(source, "rb") as f:
        image = unwrap(f.read())
    at = 0 if image[:4] == b"koly" else len(image) - SECTOR   # the first ones have it in front
    if image[at:at + 4] != b"koly":
        raise SystemExit(f"{source}: not a UDIF image")
    data_at, _, fork_at, fork_size = struct.unpack(">4Q", image[at + 24:at + 56])
    if struct.unpack(">Q", image[at + 224:at + 232])[0]:   # a later image, its table a property list: hdiutil reads it
        with open(target, "wb") as f:
            f.write(image)
        return
    with open(target, "wb") as f:
        for table in tables(image[fork_at:fork_at + fork_size]):
            first, _, base = struct.unpack(">3Q", table[8:32])
            crc, checked = 0, struct.unpack(">3I", table[64:76])
            for n in range(struct.unpack(">I", table[200:204])[0]):
                kind, _, sector, count, start, size = struct.unpack(">2I4Q", table[204 + 40 * n:244 + 40 * n])
                if kind == COMMENT:
                    continue
                if kind == END:
                    break
                start += data_at + base
                block = unpack(kind, image[start:start + size], count * SECTOR)
                f.seek((first + sector) * SECTOR)
                f.write(block)
                if kind != IGNORE:   # free space, which the checksum leaves out
                    crc = zlib.crc32(block, crc)
            if checked != (2, 32, crc):
                raise SystemExit(f"{source}: wrong checksum")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(*sys.argv[1:])
