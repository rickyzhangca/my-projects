#!/usr/bin/env python3
"""Take an app's icon files out of a remote .xip (Xcode's) without storing or fetching it whole.

usage: xip-app.py <url> <out-folder> [<hint> ...]
  hint: where to look first, as a fraction of the archive (what the last run printed); the search
        goes outward from the hints and stops once every file is there.

A .xip is a xar whose "Content" is a pbzx: xz chunks of 16 MB, each of which decodes alone, of one
cpio (odc) archive. So any stretch of it can be read by HTTP range, its chunks found by their xz
magic, and the files in them by their cpio headers. Nothing but the files wanted is written.

Then the app is checked: its code must carry Apple's signature, and the icon files must have the
hashes that signature seals (_CodeSignature/CodeResources). It fails otherwise.
"""
import hashlib
import lzma
import os
import plistlib
import re
import struct
import subprocess
import sys
import threading
import time
import urllib.request
import xml.etree.ElementTree as ET
import zlib
from concurrent.futures import FIRST_COMPLETED, ThreadPoolExecutor, wait

XZ = b"\xfd7zXZ\x00"
HEADER = re.compile(rb"070707([0-7]{70})")
WANTED = re.compile(r"^\./(?:Applications/)?Xcode[^/]*\.app/Contents/(Info\.plist|version\.plist|MacOS/Xcode"
                    r"|_CodeSignature/CodeResources|Resources/(?:Xcode(?:Beta)?\.icns|AppIcon[^/]*\.icns|Assets\.car))$")
NEEDED = {"Info.plist", "MacOS/Xcode", "_CodeSignature/CodeResources"}
WINDOW = 16 << 20   # each also reads about a chunk (up to 7 MB) that its neighbour reads
WORKERS = 20   # archive.org holds each connection to a crawl
SLOW = 60_000   # bytes a second: a connection below it is dropped and asked for again


class Remote:
    def __init__(self, url):
        self.url, self.read = url, 0
        req = urllib.request.Request(url, headers={"Range": "bytes=0-0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            self.url = r.geturl()   # past archive.org's redirect to the machine that has it
            self.size = int(r.headers["Content-Range"].split("/")[1])

    def get(self, at, length):
        end = min(at + length, self.size)
        for attempt in range(20):
            try:
                req = urllib.request.Request(self.url, headers={"Range": f"bytes={at}-{end - 1}"})
                with urllib.request.urlopen(req, timeout=90) as r:
                    data, began = bytearray(), time.time()
                    while part := r.read1(1 << 18):
                        data += part
                        if time.time() - began > 8 and len(data) < SLOW * (time.time() - began):
                            raise OSError("stalled")
                    data = bytes(data)
                if r.status == 206 and len(data) == end - at:
                    self.read += len(data)
                    return data
            except OSError:
                pass
            time.sleep(.2 + attempt / 2)
        raise SystemExit(f"could not read {at} of {self.url}")


def content_of(remote):
    head = remote.get(0, 1 << 20)
    size, = struct.unpack(">H", head[4:6])
    packed, = struct.unpack(">Q", head[8:16])
    if head[:4] != b"xar!" or size + packed > len(head):
        raise SystemExit("not a xip")
    for f in ET.fromstring(zlib.decompress(head[size:size + packed])).iter("file"):
        if f.findtext("name") == "Content":
            start = size + packed + int(f.find("data").findtext("offset"))
            return start, start + int(f.find("data").findtext("length"))
    raise SystemExit("no Content in the xip")


class Search:
    def __init__(self, remote):
        self.remote, self.found, self.lock = remote, {}, threading.Lock()
        self.start, self.end = content_of(remote)
        self.done = threading.Event()

    def chunks(self, at, stop):
        """The decoded chunks that start in [at, stop), and as many after as the caller reads."""
        data, base, i, known = b"", at, 0, False
        while base + i < self.end and (base + i < stop or known):
            if len(data) - i < 32:
                more = self.remote.get(base + len(data), min(1 << 20, self.end - base - len(data))) \
                    if base + len(data) < self.end else b""
                if not more:
                    return
                data += more
            if not known:
                m = data.find(XZ, max(i, 16))
                if m < 0:
                    base, data, i = base + len(data) - 32, data[-32:], 0
                    if base + 32 >= min(stop + (32 << 20), self.end):
                        return
                    data += self.remote.get(base + 32, min(1 << 20, self.end - base - 32))
                    continue
                size, stored = struct.unpack(">QQ", data[m - 16:m])
                if size > 1 << 26 or stored > size:
                    i = m + 1
                    continue
                i = m - 16
                if base + i >= stop:
                    return
            size, stored = struct.unpack(">QQ", data[i:i + 16])
            if size > 1 << 26 or stored > size:   # it was a pbzx inside a file of the app: find the way back
                known, i = False, i + 1
                continue
            need = i + 16 + stored - len(data)
            if need > 0:
                data += self.remote.get(base + len(data), need)
            body = data[i + 16:i + 16 + stored]
            try:
                plain = body if stored == size else lzma.decompress(body)
            except lzma.LZMAError:   # the magic by chance
                known, i = False, i + 17
                continue
            known = True
            yield base + i, plain, stored < size
            base, data, i = base + i + 16 + stored, data[i + 16 + stored:], 0

    def look(self, at):
        """One window: its chunks, and those after it a file goes on into."""
        stop, plain, whole = at + WINDOW, b"", self.chunks(at, at + WINDOW)
        for where, more, packed in whole:
            if self.done.is_set():
                return
            plain = plain[-4096:] + more
            pos = 0
            while m := HEADER.search(plain, pos):
                pos = m.end()
                f = m.group(1)
                name_size, size = int(f[53:59], 8), int(f[59:70], 8)
                name = plain[pos:pos + name_size - 1]
                hit = WANTED.match(name.decode("utf-8", "replace"))
                if not hit or plain[pos + name_size - 1:pos + name_size] != b"\0":
                    continue
                begin = pos + name_size
                while len(plain) < begin + size:
                    plain += next(whole)[1]
                with self.lock:
                    self.found[hit.group(1)] = (plain[begin:begin + size], (where - self.start) / (self.end - self.start))
                    print(f"  {hit.group(1)} at {self.found[hit.group(1)][1]:.3f}", file=sys.stderr, flush=True)
                    if self.complete():
                        self.done.set()
            # One chunk past the window, as a header can straddle two, and on past the chunks stored
            # as they are: with no xz magic, the next window cannot see them.
            if where >= stop and packed:
                return

    def complete(self):
        if not NEEDED <= set(self.found):
            return False
        # What the seal lists is what there is: no more to look for once it is all here.
        return all(name in self.found for name in self.sealed())

    def sealed(self):
        seal = plistlib.loads(self.found["_CodeSignature/CodeResources"][0])
        files = {**seal.get("files", {}), **seal.get("files2", {})}
        return {n: h for n, h in files.items()
                if WANTED.match(f"./Xcode.app/Contents/{n}") and n.startswith("Resources/")}

    def run(self, hints):
        places = range(self.start, self.end, WINDOW)
        hinted = [self.start + h * (self.end - self.start) for h in hints] or [self.start]
        order = sorted(places, key=lambda p: min(abs(p + WINDOW / 2 - h) for h in hinted))
        pool = ThreadPoolExecutor(WORKERS)
        try:
            waiting, queue, windows = set(), iter(order), 0
            while not self.done.is_set():
                while len(waiting) < WORKERS and (p := next(queue, None)) is not None:
                    waiting.add(pool.submit(self.look, p))
                if not waiting:
                    break
                ready, waiting = wait(waiting, timeout=.5, return_when=FIRST_COMPLETED)
                for f in ready:
                    f.result()
                    windows += 1
                if ready and windows % 40 < len(ready):
                    print(f"  {windows} of {len(places)} windows, {self.remote.read / 1e6:.0f} MB", file=sys.stderr, flush=True)
        finally:
            pool.shutdown(wait=False, cancel_futures=True)


def check(search, app):
    apple = ('=anchor apple or (anchor apple generic and certificate leaf[subject.CN] = "Software Signing")'
             " or (anchor apple generic and certificate leaf[subject.OU] = K36BKF7T3D)"
             " or (anchor apple generic and certificate leaf[subject.OU] = \"59GAB85EFG\")")
    r = subprocess.run(["codesign", "--verify", "--no-strict", "--ignore-resources", "-R", apple, app],
                       capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"not Apple's signature: {r.stderr.strip()}")
    for name, sealed in search.sealed().items():
        want = sealed if isinstance(sealed, bytes) else sealed.get("hash2") or sealed.get("hash")
        data = search.found[name][0]
        if want not in (hashlib.sha1(data).digest(), hashlib.sha256(data).digest()):
            raise SystemExit(f"{name} is not the file Apple signed")


def main():
    if len(sys.argv) < 3:
        raise SystemExit(__doc__)
    url, out, hints = sys.argv[1], sys.argv[2], [float(h) for h in sys.argv[3:]]
    began, remote = time.time(), Remote(url)
    search = Search(remote)
    search.run(hints)
    if not search.complete():
        raise SystemExit(f"{url}: only found {sorted(search.found)}")
    app = os.path.join(out, "Applications", "Xcode.app")
    for name, (data, _) in search.found.items():
        path = os.path.join(app, "Contents", name)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(data)
    os.chmod(os.path.join(app, "Contents/MacOS/Xcode"), 0o755)
    check(search, app)
    info = plistlib.loads(search.found["Info.plist"][0])
    print(f"{info['CFBundleShortVersionString']}\t{time.time() - began:.0f} s\t{remote.read / 1e6:.0f} of {remote.size / 1e6:.0f} MB\t"
          + " ".join(sorted({f"{at:.3f}" for _, at in search.found.values()})) + "\t" + " ".join(sorted(search.found)))


if __name__ == "__main__":
    main()
    sys.stdout.flush()
    os._exit(0)   # reads still under way are of no use now
