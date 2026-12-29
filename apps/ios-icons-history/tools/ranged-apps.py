#!/usr/bin/env python3
"""Read the files the icons need out of an encrypted firmware (iOS 1 to 9) without downloading it.

usage: ranged-apps.py <.ipsw or .rar address> <image name in the ipsw> <key> <out folder>

<out folder> gets the apps' plists, names, catalogs and top-level .png files, laid out as in the
system, for collect-apps.py. Everything is found by HTTP range, one layer inside the other:

  .rar     (the Internet Archive's betas) holds the .ipsw stored, so at a fixed offset
  .ipsw    a zip. The system image in it is deflated, but encrypted data does not compress: all of
           it but the start is stored blocks of some 16 KB, each after a 5-byte header. Their lengths
           differ by a few bytes, so how many came before one is known from where it is (Deflated)
  image    "encrcdsa", decrypted a block at a time, as in decrypt-rootfs.py
  .dmg     a table of chunks, each compressed on its own
  HFS+     the catalog says where each file is; most are compressed once more, by the file system

The firmware's own checksum cannot be checked this way. What is read is: a chunk that was misplaced,
damaged or decrypted wrongly fails its own checksum (zlib's or bzip2's). Whatever is not laid out as
expected stops the script; extract-version.sh then downloads the whole firmware.
"""
import bisect
import bz2
import ctypes
import hashlib
import hmac
import http.client
import os
import plistlib
import re
import struct
import sys
import time
import urllib.request
import zlib
from concurrent.futures import ThreadPoolExecutor

APPS = ("Applications", "private/var/staged_system_apps", "System/Library/CoreServices")
WANTED = re.compile(r"(Info\.plist|Assets\.car|InfoPlist\.loctable|(en|English)\.lproj/InfoPlist\.strings|[^/]+\.png)$", re.I)
GAP = 128 << 10  # ranges closer than this are read as one
PART = 4 << 20


def fail(why):
    raise SystemExit(f"  cannot be read by range: {why}")


def joined(ranges, gap):
    """Sorted (start, end) ranges, those less than `gap` apart made one."""
    out = []
    for start, end in sorted(ranges):
        if out and start - out[-1][1] <= gap:
            out[-1][1] = max(out[-1][1], end)
        else:
            out.append([start, end])
    return [tuple(r) for r in out]


class Remote:
    def __init__(self, url):
        with urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=60) as r:
            self.size, self.url = int(r.headers["Content-Length"]), r.geturl()
        self.base = self.read_bytes = 0
        self.pool = ThreadPoolExecutor(6)

    def one(self, span):
        start, end = (self.base + n for n in span)
        for attempt in range(7):
            try:
                req = urllib.request.Request(self.url, headers={"Range": f"bytes={start}-{end - 1}"})
                with urllib.request.urlopen(req, timeout=60) as r:
                    data = r.read() if r.status == 206 else b""
                if len(data) == end - start:
                    self.read_bytes += len(data)
                    return data
            except (OSError, http.client.HTTPException):
                pass
            time.sleep(2**attempt / 2)
        fail(f"no answer for bytes {start}-{end - 1}")

    def read(self, start, end):
        return self.many([(start, end)])[0]

    def many(self, spans):
        """The bytes of each span, long ones fetched in parts."""
        parts = [[(a, min(a + PART, end)) for a in range(start, end, PART)] for start, end in spans]
        got = self.pool.map(self.one, [p for span in parts for p in span])
        return [b"".join(next(got) for _ in span) for span in parts]


def enter_rar(remote):
    """Move to the .ipsw stored in a .rar (version 4)."""
    head = remote.read(0, 64 << 10)
    if head[:7] != b"Rar!\x1a\x07\x00":
        fail("not the kind of .rar expected")
    at = 7
    while at + 32 < len(head):
        _, kind, flags, size = struct.unpack_from("<HBHH", head, at)
        more = struct.unpack_from("<I", head, at + 7)[0] if flags & 0x8000 or kind == 0x74 else 0
        if kind == 0x74:
            packed, full = struct.unpack_from("<II", head, at + 7)
            method, name = head[at + 25], head[at + 32 : at + 32 + struct.unpack_from("<H", head, at + 26)[0]]
            if flags & 0x100 or method != 0x30 or packed != full or b".ipsw" not in name.lower():
                fail("the .rar does not hold the .ipsw as it is")
            remote.base, remote.size = at + size, full
            return
        at += size + more
        if size < 7:
            break
    fail("no .ipsw at the start of the .rar")


def member(remote, wanted):
    """Where a zip member's data starts, its method, and its sizes: packed and full."""
    tail = remote.read(max(0, remote.size - (64 << 10)), remote.size)
    end = tail.rfind(b"PK\5\6")
    if end < 0:
        fail("no zip directory")
    size, offset = struct.unpack_from("<II", tail, end + 12)
    listing, at = remote.read(offset, offset + size), 0
    while listing[at : at + 4] == b"PK\1\2":
        method, packed, full = struct.unpack_from("<H8xII", listing, at + 10)
        name, extra, comment = struct.unpack_from("<HHH", listing, at + 28)
        header = struct.unpack_from("<I", listing, at + 42)[0]
        if os.path.basename(listing[at + 46 : at + 46 + name].decode("utf-8", "replace")) == wanted:
            local = remote.read(header, header + 30)
            return header + 30 + sum(struct.unpack_from("<HH", local, 26)), method, packed, full
        at += 46 + name + extra + comment
    fail(f"no {wanted} in the firmware")


class Stored:
    """A member that is not compressed."""

    def __init__(self, remote, base, size):
        self.remote, self.base, self.size = remote, base, size

    def many(self, spans):
        return self.remote.many([(self.base + a, self.base + b) for a, b in spans])


class Deflated:
    """A deflated member that is stored blocks but for its ends.

    An anchor is a block's header: its place in the packed data, and in the full data. Between two
    anchors the number of blocks is exact (5 bytes each), so the average length is; how many lie
    before any header between them is then its distance over that average, to a small fraction.
    """

    BLOCK = range(16000, 16800)
    LEAD = 20 << 10  # more than a block

    def __init__(self, remote, base, packed, full):
        self.remote, self.base, self.size = remote, base, full
        head, tail = remote.many([(base, base + (256 << 10)), (base + packed - (256 << 10), base + packed)])
        first = self.header(head, 0)
        while first is not None and self.header(head, first + 5) != first + 5 + self.length(head, first):
            first = self.header(head, first + 1)
        last = self.header(tail, 0)
        if first is None or last is None:
            fail("the image is not stored blocks")
        self.start = self.inflated(head[:first], b"")
        # The end is not all stored: inflated from a header on, it tells where that header belongs.
        after, window = last, b""
        while len(window) < 32768:
            size = self.length(tail, after)
            window += tail[after + 5 : after + 5 + size]
            after += 5 + size
            if self.header(tail, after) != after:
                fail("the image's end is not stored blocks")
        self.end = self.inflated(tail[after:], window[-32768:], whole=True)
        self.anchors = [(first, len(self.start)), (packed - len(tail) + after, full - len(self.end))]

    @staticmethod
    def inflated(data, window, whole=False):
        inflate = zlib.decompressobj(-15, zdict=window) if window else zlib.decompressobj(-15)
        out = inflate.decompress(data)
        if whole and not inflate.eof:
            fail("the image does not end where it should")
        return out

    @staticmethod
    def length(data, at):
        return struct.unpack_from("<H", data, at + 1)[0]

    def header(self, data, at):
        """The first block header at or after `at`."""
        while (at := data.find(b"\0", at)) >= 0 and at + 5 <= len(data):
            size, inverse = struct.unpack_from("<HH", data, at + 1)
            if size ^ inverse == 0xFFFF and size in self.BLOCK:
                return at
            at += 1
        return None

    def around(self, place, side):
        """The anchors on either side of a place, by their packed (0) or full (1) position."""
        i = bisect.bisect_right([a[side] for a in self.anchors], place)
        i = min(max(i, 1), len(self.anchors) - 1)
        return self.anchors[i - 1], self.anchors[i]

    def packed_at(self, full):
        (p0, f0), (p1, f1) = self.around(full, 1)
        return p0 + (full - f0) * (p1 - p0) // (f1 - f0) if f1 > f0 else p0

    def full_at(self, packed):
        (p0, f0), (p1, f1) = self.around(packed, 0)
        if packed in (p0, p1):
            return f0 if packed == p0 else f1
        blocks = (p1 - p0 - (f1 - f0)) / 5
        count = (packed - p0) * blocks / (p1 - p0)
        if abs(count - round(count)) > 0.3:
            fail("could not tell where a block belongs")
        return f0 + packed - p0 - 5 * round(count)

    def many(self, spans):
        """The bytes of each span: what the start and the end have, and the blocks between."""
        first, last = self.anchors[0], self.anchors[-1]
        middle = [(max(a, first[1]), min(b, last[1])) for a, b in spans]
        asked = [
            (max(first[0], self.packed_at(a) - self.LEAD), min(last[0], self.packed_at(b) + (4 << 10)))
            for a, b in middle if a < b
        ]
        got = iter(zip(asked, self.remote.many([(self.base + a, self.base + b) for a, b in asked])))
        out = []
        for (start, end), (a, b) in zip(spans, middle):
            data = self.start[start:end] + (self.cut(a, b, *next(got)) if a < b else b"")
            data += self.end[max(0, start - last[1]) : max(0, end - last[1])]
            if len(data) != end - start:
                fail("a range came short")
            out.append(data)
        return out

    def cut(self, start, end, asked, data):
        at = self.header(data, 0)
        if at is None:
            fail("no block where one should be")
        anchor = (asked[0] + at, self.full_at(asked[0] + at))
        if anchor not in self.anchors:
            bisect.insort(self.anchors, anchor)
        out, full = [], anchor[1]
        if full > start:
            fail("a block began later than expected")
        while full < end:
            if self.header(data, at) != at:
                fail("the blocks are not in a row")
            size = self.length(data, at)
            out.append(data[at + 5 : at + 5 + size][max(0, start - full) : max(0, end - full)])
            at, full = at + 5 + size, full + size
        return b"".join(out)


class Decrypted:
    def __init__(self, source, key):
        self.source, self.aes, self.mac = source, key[:16], key[16:]
        head = source.many([(0, 72)])[0]
        if head[:12] != b"encrcdsa\0\0\0\2":
            fail("not an encrypted image of the kind iOS used")
        self.block, self.size, self.start = struct.unpack_from(">IQQ", head, 52)
        self.crypt = ctypes.CDLL("/usr/lib/libSystem.dylib").CCCrypt
        self.crypt.argtypes = [ctypes.c_uint32] * 3 + [
            ctypes.c_char_p, ctypes.c_size_t, ctypes.c_char_p,
            ctypes.c_char_p, ctypes.c_size_t, ctypes.c_char_p, ctypes.c_size_t, ctypes.POINTER(ctypes.c_size_t),
        ]

    def many(self, spans):
        """The bytes of each span, near ones read together."""
        spans, size = list(spans), self.block
        runs = joined([(a // size * size, -(-b // size) * size) for a, b in spans], GAP)
        plain = [self.plain(*job) for job in zip(runs, self.source.many([(self.start + a, self.start + b) for a, b in runs]))]
        starts, out = [a for a, _ in runs], []
        for a, b in spans:
            i = bisect.bisect_right(starts, a) - 1
            out.append(plain[i][a - starts[i] : b - starts[i]])
        return out

    def plain(self, run, data):
        out, buffer, n = [], ctypes.create_string_buffer(self.block), ctypes.c_size_t()
        for at in range(0, len(data), self.block):
            iv = hmac.new(self.mac, struct.pack(">I", (run[0] + at) // self.block), hashlib.sha1).digest()[:16]
            chunk = data[at : at + self.block]
            if self.crypt(1, 0, 0, self.aes, 16, iv, chunk, len(chunk), buffer, self.block, ctypes.byref(n)):
                fail("could not decrypt a block")
            out.append(buffer.raw[: n.value])
        return b"".join(out)


class Disk:
    """The volume in a .dmg: its chunks, by where they go on the disk."""

    def __init__(self, image):
        self.image = image
        end = image.many([(image.size - 512, image.size)])[0]
        if end[:4] != b"koly":
            fail("no disk image: is the key right?")
        fork, xml, length = struct.unpack_from(">Q", end, 24)[0], *struct.unpack_from(">QQ", end, 216)
        tables = plistlib.loads(image.many([(xml, xml + length)])[0])["resource-fork"]["blkx"]
        self.chunks, self.cache = [], {}
        for table in tables:
            mish = table["Data"]
            first, _, data = struct.unpack_from(">QQQ", mish, 8)
            for i in range(struct.unpack_from(">I", mish, 200)[0]):
                kind, _, sector, count, offset, size = struct.unpack_from(">IIQQQQ", mish, 204 + 40 * i)
                if count and kind not in (0x7FFFFFFE, 0xFFFFFFFF):
                    self.chunks.append(((first + sector) * 512, count * 512, kind, fork + data + offset, size))
        self.chunks.sort()
        self.starts = [c[0] for c in self.chunks]
        for start in self.starts:  # the volume is the partition whose header says so
            if self.many([(start + 1024, start + 1026)])[0] in (b"H+", b"HX"):
                self.volume = start
                return
        fail("no HFS+ volume")

    def many(self, spans):
        spans = list(spans)
        need = [range(bisect.bisect_right(self.starts, a) - 1, bisect.bisect_left(self.starts, b)) for a, b in spans]
        missing = sorted({i for r in need for i in r} - self.cache.keys())
        full = [i for i in missing if self.chunks[i][2] not in (0, 2)]
        raw = self.image.many([(self.chunks[i][3], self.chunks[i][3] + self.chunks[i][4]) for i in full])
        self.cache.update(zip(full, map(self.unpack, full, raw)))
        self.cache.update((i, bytes(self.chunks[i][1])) for i in missing if i not in self.cache)
        out = []
        for (a, b), r in zip(spans, need):
            data = b"".join(self.cache[i] for i in r)[a - self.starts[r[0]] :][: b - a]
            if len(data) != b - a:
                fail("the disk image has a gap")
            out.append(data)
        return out

    def unpack(self, i, raw):
        _, size, kind, _, _ = self.chunks[i]
        try:
            data = {1: bytes, 0x80000005: zlib.decompress, 0x80000006: bz2.decompress}[kind](raw)
        except KeyError:
            fail(f"chunks of kind {kind:#x}")
        except (zlib.error, OSError, ValueError) as error:
            fail(f"a damaged chunk ({error})")
        if len(data) != size:
            fail("a chunk of the wrong size")
        return data


class Volume:
    def __init__(self, disk):
        self.disk = disk
        head = disk.many([(disk.volume + 1024, disk.volume + 1536)])[0]
        self.block = struct.unpack_from(">I", head, 40)[0]
        self.overflow = {}
        for key, data in self.leaves(self.fork(head, 192, None)):  # the extents file
            kind, _, file, start = struct.unpack(">BBII", key[:10])
            if kind == 0:
                self.overflow.setdefault(file, []).append((start, data[:64]))
        self.folders = {}
        for key, data in self.leaves(self.fork(head, 272, 4)):  # the catalog
            kind = struct.unpack_from(">H", data)[0]
            if kind in (1, 2):
                parent, length = struct.unpack_from(">IH", key)
                name = key[6 : 6 + 2 * length].decode("utf-16-be")
                self.folders.setdefault(parent, {})[name] = data

        self.compressed = {}
        for key, data in self.leaves(self.fork(head, 352, 8)):  # the attributes
            file, _, length = struct.unpack_from(">IIH", key, 2)
            if key[12 : 12 + 2 * length].decode("utf-16-be") == "com.apple.decmpfs":
                if struct.unpack_from(">I", data)[0] != 0x10:
                    fail("a compressed file described in a way not known")
                self.compressed[file] = data[16 : 16 + struct.unpack_from(">I", data, 12)[0]]

    def pieces(self, record):
        """Where what a file holds is on the disk."""
        file = struct.unpack_from(">I", record, 8)[0]
        if not record[41] & 0x20:
            return self.fork(record, 88, file)
        kind = struct.unpack_from("<I", self.compressed.get(file, bytes(8)), 4)[0]
        if kind == 3:
            return []  # held in the attribute
        if kind != 4:
            fail(f"a file compressed in way {kind}")
        return self.fork(record, 168, None)

    def contents(self, record, data):
        """A file, from the bytes of its pieces."""
        if not record[41] & 0x20:
            return data
        note = self.compressed[struct.unpack_from(">I", record, 8)[0]]
        kind, size = struct.unpack_from("<IQ", note, 4)
        if kind == 3:
            blocks = [note[16:]] if size else []
        else:
            base = struct.unpack_from(">I", data)[0] + 4
            table = struct.iter_unpack("<II", data[base + 4 :][: 8 * struct.unpack_from("<I", data, base)[0]])
            blocks = [data[base + at : base + at + length] for at, length in table]
        out = b"".join(b[1:] if b[0] & 15 == 15 else zlib.decompress(b) for b in blocks)
        if len(out) != size:
            fail("a compressed file of the wrong size")
        return out

    def fork(self, record, at, file):
        """The (start, end) pieces of a file on the disk."""
        size, _, blocks = struct.unpack_from(">QII", record, at)
        extents = [record[at + 16 : at + 80]] + [e for _, e in sorted(self.overflow.get(file, []))]
        out, left = [], size
        for start, count in (struct.unpack_from(">II", e, i) for e in extents for i in range(0, 64, 8)):
            take = min(left, count * self.block)
            if take:
                out.append((self.disk.volume + start * self.block, self.disk.volume + start * self.block + take))
            left -= take
        if left:
            fail("a file with pieces unaccounted for")
        return out

    def leaves(self, pieces):
        """The records of a B-tree, as (key, data)."""
        tree = b"".join(self.disk.many(pieces))
        if not tree:
            return
        node = struct.unpack_from(">H", tree, 32)[0]
        at = struct.unpack_from(">I", tree, 24)[0]  # the first leaf; each names the next
        while at:
            leaf = tree[at * node : (at + 1) * node]
            count = struct.unpack_from(">H", leaf, 10)[0]
            offsets = struct.unpack_from(f">{count + 1}H", leaf, node - 2 * (count + 1))[::-1]
            for start, end in zip(offsets, offsets[1:]):
                length = struct.unpack_from(">H", leaf, start)[0]
                yield leaf[start + 2 : start + 2 + length], leaf[start + 2 + length + length % 2 : end]
            at = struct.unpack_from(">I", leaf)[0]

    def children(self, folder):
        return self.folders.get(folder, {})

    def find(self, path):
        folder = 2
        for name in path.split("/"):
            entry = self.children(folder).get(name)
            if entry is None or entry[:2] != b"\0\1":
                return None
            folder = struct.unpack_from(">I", entry, 8)[0]
        return folder

    def files(self, folder, depth=1):
        """The files in a folder, and in the folders in it."""
        for name, entry in self.children(folder).items():
            if name in ("", ".", "..") or "/" in name or "\0" in name:
                continue
            if entry[:2] == b"\0\2":
                yield name, entry
            elif depth and name.endswith(".lproj"):
                inner = self.files(struct.unpack_from(">I", entry, 8)[0], 0)
                yield from ((f"{name}/{n}", e) for n, e in inner)


URL, IMAGE, KEY, OUT = sys.argv[1:]
key = bytes.fromhex(KEY)
if len(key) != 36:
    raise SystemExit("the key must be 36 bytes")
remote = Remote(URL)
total = remote.size
if URL.endswith(".rar"):
    enter_rar(remote)
base, method, packed, full = member(remote, IMAGE)
if method not in (0, 8):
    fail(f"zip method {method}")
source = Stored(remote, base, full) if method == 0 else Deflated(remote, base, packed, full)
volume = Volume(Disk(Decrypted(source, key)))

take = []
for top in APPS:
    folder = volume.find(top)
    for app, entry in sorted(volume.children(folder).items()) if folder else []:
        if not app.endswith(".app") or "/" in app or entry[:2] != b"\0\1":
            continue
        for name, record in volume.files(struct.unpack_from(">I", entry, 8)[0]):
            if not WANTED.match(name) or record[48:52] == b"slnk":
                continue
            if record[48:52] == b"hlnk":
                fail(f"{app}/{name} is a hard link")
            take.append((f"{top}/{app}/{name}", record, volume.pieces(record)))
if not take:
    fail("no apps in it")
data = iter(volume.disk.many([piece for _, _, pieces in take for piece in pieces]))
for path, record, pieces in take:
    target = os.path.join(OUT, path)
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(target, "wb") as f:
        f.write(volume.contents(record, b"".join(next(data) for _ in pieces)))
print(f"  read {remote.read_bytes / 1e6:.0f} of {total / 1e6:.0f} MB")
