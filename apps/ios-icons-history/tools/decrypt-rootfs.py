#!/usr/bin/env python3
"""Decrypt the system image of an iOS 1 to 9 firmware.

usage: decrypt-rootfs.py <in.dmg> <out.dmg> <key>

The image is an "encrcdsa" (FileVault 1) container, version 2: blocks of AES-128-CBC, each with an
IV that is the HMAC-SHA1 of its number. The key is 16 bytes for AES, then 20 for the HMAC. AES comes
from the system's CommonCrypto, so nothing has to be installed.
"""
import ctypes
import hashlib
import hmac
import mmap
import os
import struct
import sys

SRC, DST, KEY = sys.argv[1:]
key = bytes.fromhex(KEY)
aes, mac = key[:16], key[16:]
if len(key) != 36:
    raise SystemExit("the key must be 36 bytes")

crypt = ctypes.CDLL("/usr/lib/libSystem.dylib").CCCrypt
crypt.argtypes = [ctypes.c_uint32] * 3 + [
    ctypes.c_char_p, ctypes.c_size_t, ctypes.c_char_p,  # key, its length, iv
    ctypes.c_char_p, ctypes.c_size_t,  # in
    ctypes.c_char_p, ctypes.c_size_t, ctypes.POINTER(ctypes.c_size_t),  # out
]

with open(SRC, "rb") as f, mmap.mmap(f.fileno(), 0, access=mmap.ACCESS_READ) as data:
    magic, version = struct.unpack(">8sI", data[:12])
    if magic != b"encrcdsa" or version != 2:
        raise SystemExit(f"{SRC}: not an encrypted image of the kind iOS used")
    block, size, start = struct.unpack(">IQQ", data[52:72])
    if not 0 < block <= 1 << 20 or start + size > len(data):
        raise SystemExit(f"{SRC}: header does not match the file")
    plain, n = ctypes.create_string_buffer(block), ctypes.c_size_t()
    with open(f"{DST}.part", "wb") as out:
        for i in range((size + block - 1) // block):
            iv = hmac.new(mac, struct.pack(">I", i), hashlib.sha1).digest()[:16]
            chunk = data[start + i * block : start + (i + 1) * block]
            if crypt(1, 0, 0, aes, 16, iv, chunk, len(chunk), plain, block, ctypes.byref(n)):
                raise SystemExit(f"{SRC}: could not decrypt block {i}")
            out.write(plain.raw[: n.value])
        out.truncate(size)

# A disk image ends in a "koly" block; with a wrong key it is noise.
with open(f"{DST}.part", "rb") as f:
    f.seek(-512, os.SEEK_END)
    good = f.read(4) == b"koly"
if not good:
    os.unlink(f"{DST}.part")
    raise SystemExit(f"{SRC}: wrong key")
os.rename(f"{DST}.part", DST)
