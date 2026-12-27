#!/usr/bin/env python3
"""Decode pbzx streams (Apple's chunked xz) and pbzm streams (the same, chunks in LZRaven) to stdout.

usage: pbzx.py [file ...]   (reads stdin when no file is given; files are decoded in order)

Format: b'pbzx' + u64 BE flags (chunk size), then repeated
        u64 BE uncompressed size, u64 BE stored size, stored bytes.
A chunk whose stored size equals its uncompressed size is stored raw, otherwise it is an xz stream
(pbzx) or LZRaven (b'pbzm', macOS 27's recoveryOS patch; decoded by libcompression, macOS 27+).
"""
import ctypes
import lzma
import struct
import sys
from collections import deque
from concurrent.futures import ThreadPoolExecutor

WORKERS = 4
AHEAD = 2 * WORKERS


def read_exact(f, n):
    buf = bytearray()
    while len(buf) < n:
        part = f.read(n - len(buf))
        if not part:
            raise EOFError("truncated pbzx stream")
        buf += part
    return bytes(buf)


def lzraven(data, usize):
    lib = ctypes.CDLL("/usr/lib/libcompression.dylib")
    fn = lib.compression_decode_buffer
    fn.restype = ctypes.c_size_t
    fn.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.c_void_p, ctypes.c_size_t, ctypes.c_void_p, ctypes.c_int]
    out = ctypes.create_string_buffer(usize)
    if fn(out, usize, data, len(data), None, 0xD05) != usize:   # COMPRESSION_LZRAVEN
        raise ValueError("LZRaven chunk did not decode (needs macOS 27 or later)")
    return out.raw


def chunks(f):
    """Each chunk as (stored bytes, size once decoded)."""
    while True:
        head = f.read(16)
        if not head:
            return
        if len(head) < 16:
            head += read_exact(f, 16 - len(head))
        usize, csize = struct.unpack(">QQ", head)
        yield read_exact(f, csize), usize


def decode(f, out):
    magic = read_exact(f, 4)
    if magic not in (b"pbzx", b"pbzm"):
        raise ValueError("not a pbzx stream")
    read_exact(f, 8)  # flags

    def unpack(data, usize):
        if len(data) == usize:
            return data
        return lzma.decompress(data) if magic == b"pbzx" else lzraven(data, usize)

    # Chunks stand alone, and both decoders let other threads run: decode a few at once, and write
    # them in order. No more than AHEAD wait in memory.
    with ThreadPoolExecutor(WORKERS) as pool:
        waiting = deque()
        for data, usize in chunks(f):
            waiting.append(pool.submit(unpack, data, usize))
            if len(waiting) >= AHEAD:
                out.write(waiting.popleft().result())
        while waiting:
            out.write(waiting.popleft().result())


def main():
    out = sys.stdout.buffer
    paths = sys.argv[1:]
    if not paths:
        decode(sys.stdin.buffer, out)
    for p in paths:
        with open(p, "rb") as f:
            decode(f, out)
    out.flush()


if __name__ == "__main__":
    main()
