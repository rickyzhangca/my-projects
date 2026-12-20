#!/usr/bin/env python3
"""Read-only access to the big-endian UFS of Rhapsody / Mac OS X Server 1.x discs, which current
macOS can no longer mount.

usage: ufs-read.py <image> list                      every path, one per line
       ufs-read.py <image> extract <dest> <regex>    copy files whose path matches into <dest>

The image's Apple partition map is searched for the Apple_Rhapsody_UFS partition; inside it a
NeXT disk label ("dlV3") precedes the file system, whose superblock is found by its magic number.
Only reads; symbolic links are recreated as links, other special files are skipped.
"""
import os
import re
import stat
import struct
import sys

FS_MAGIC = b"\x00\x01\x19\x54"


class UFS:
    def __init__(self, path):
        self.f = open(path, "rb")
        self.base = self.find_fs()
        sb = self.read(self.base + 8192 if self.check(self.base + 8192) else self.base, 2048, absolute=True)
        e = ">"
        (self.sblkno, self.cblkno, self.iblkno, self.dblkno, self.cgoffset, self.cgmask) = struct.unpack(e + "6i", sb[8:32])
        (_, _, self.ncg, self.bsize, self.fsize, self.frag) = struct.unpack(e + "6i", sb[36:60])
        self.inopb = struct.unpack(e + "i", sb[120:124])[0]
        self.nindir = struct.unpack(e + "i", sb[116:120])[0]
        self.ipg, self.fpg = struct.unpack(e + "ii", sb[184:192])
        self.maxsymlinklen = struct.unpack(e + "i", sb[1320:1324])[0]
        self.inodefmt = struct.unpack(e + "i", sb[1324:1328])[0]

    def check(self, off):
        self.f.seek(off + 1372)
        return self.f.read(4) == FS_MAGIC

    def find_fs(self):
        self.f.seek(0)
        head = self.f.read(65536)
        for off in range(512, 65536, 512):
            if head[off:off + 2] != b"PM":
                continue
            start, count = struct.unpack(">II", head[off + 8:off + 16])
            if head[off + 48:off + 80].split(b"\0")[0] in (b"Apple_Rhapsody_UFS", b"Apple_UFS"):   # DP1–4 say Apple_UFS
                part = start * 512
                self.f.seek(part)
                chunk = self.f.read(4 * 1024 * 1024)
                i = chunk.find(FS_MAGIC)
                while i >= 0:
                    sb = part + i - 1372
                    if (sb - part) % 512 == 0:
                        return sb - 8192   # the file system starts 8 KB before its superblock
                    i = chunk.find(FS_MAGIC, i + 1)
        raise SystemExit("no Rhapsody UFS partition found")

    def read(self, off, n, absolute=False):
        self.f.seek(off if absolute else self.base + off)
        return self.f.read(n)

    def frag_off(self, fragno):
        return fragno * self.fsize

    def inode(self, ino):
        cg = ino // self.ipg
        cgbase = self.fpg * cg
        cgstart = cgbase + self.cgoffset * (cg & ~self.cgmask)
        frag = cgstart + self.iblkno + ((ino % self.ipg) // self.inopb) * self.frag
        raw = self.read(self.frag_off(frag) + (ino % self.inopb) * 128, 128)
        mode = struct.unpack(">H", raw[0:2])[0]
        size = struct.unpack(">Q", raw[8:16])[0]
        db = struct.unpack(">12i", raw[40:88])
        ib = struct.unpack(">3i", raw[88:100])
        blocks = struct.unpack(">i", raw[104:108])[0]
        return mode, size, db, ib, blocks, raw

    def blocks_of(self, db, ib, size):
        nblocks = (size + self.bsize - 1) // self.bsize
        out = list(db[:min(12, nblocks)])

        def indirect(b, level):
            if b == 0:
                return [0] * (self.nindir ** (level + 1))
            ptrs = struct.unpack(f">{self.nindir}i", self.read(self.frag_off(b), self.bsize))
            if level == 0:
                return list(ptrs)
            r = []
            for p in ptrs:
                r += indirect(p, level - 1)
                if len(out) + len(r) >= nblocks:
                    break
            return r
        for level, b in enumerate(ib):
            if len(out) >= nblocks:
                break
            out += indirect(b, level)
        return out[:nblocks]

    def data(self, ino):
        mode, size, db, ib, blocks, raw = self.inode(ino)
        if stat.S_ISLNK(mode) and (size < self.maxsymlinklen or blocks == 0):
            return raw[40:40 + size]
        buf = bytearray()
        for b in self.blocks_of(db, ib, size):
            n = min(self.bsize, size - len(buf))
            buf += self.read(self.frag_off(b), n) if b else b"\0" * n
        return bytes(buf)

    def readdir(self, ino):
        d = self.data(ino)
        i = 0
        while i + 8 <= len(d):
            dino, reclen = struct.unpack(">IH", d[i:i + 6])
            if reclen == 0:
                break
            if self.inodefmt >= 2:   # 4.4BSD: d_type, d_namlen bytes
                namlen = d[i + 7]
            else:                    # 4.3BSD / NeXT: 16-bit d_namlen
                namlen = struct.unpack(">H", d[i + 6:i + 8])[0]
            name = d[i + 8:i + 8 + namlen].decode("utf-8", "surrogateescape")
            if dino and name not in (".", ".."):
                yield name, dino
            i += reclen

    def walk(self, ino=2, prefix=""):
        for name, child in self.readdir(ino):
            path = prefix + "/" + name
            mode = self.inode(child)[0]
            yield path, child, mode
            if stat.S_ISDIR(mode):
                yield from self.walk(child, path)


if __name__ == "__main__":
    fs = UFS(sys.argv[1])
    cmd = sys.argv[2]
    if cmd == "list":
        for path, ino, mode in fs.walk():
            print(path + ("/" if stat.S_ISDIR(mode) else ""))
    elif cmd == "extract":
        dest, pat = sys.argv[3], re.compile(sys.argv[4])
        n = 0
        for path, ino, mode in fs.walk():
            if not pat.search(path) or stat.S_ISDIR(mode):
                continue
            out = os.path.join(dest, path.lstrip("/"))
            os.makedirs(os.path.dirname(out), exist_ok=True)
            if stat.S_ISLNK(mode):
                if not os.path.lexists(out):
                    os.symlink(fs.data(ino).decode("utf-8", "surrogateescape"), out)
            elif stat.S_ISREG(mode):
                with open(out, "wb") as f:
                    f.write(fs.data(ino))
            n += 1
        print(f"{n} files extracted")
