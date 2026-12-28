#!/usr/bin/env python3
"""Take the files the icons need out of a full over-the-air update (.zip) on Apple's CDN.

usage: ota-apps.py <update url> <system root to make> [<regex> [<member> ...]]
       ota-apps.py --app <name>.app <update url> <system root to make>
  regex   the files to take, by path, in place of the ones an iPhone's icons need (the Mac's
          extract-ranged.sh)
  member  a pattern of other files of the update to keep whole, in <system root>.members

For the betas whose restore image Apple keeps behind a developer login: the update that brought the
whole system to a phone (one without a prerequisite build) is open. Its files are packed, in the
order of their paths, in AssetData/payloadv2/payload, or from iOS 12 in payload.000 and on. The
parts are read a few at a time by HTTP range, checked against the CRC-32 the zip records, and thrown
away once the apps' files are out.

Each part is a pbzx stream. Until iOS 13 it holds entries of a 30-byte header, a name and the data;
from iOS 14 it is an Apple Archive, which macOS's own aa reads.

From iOS 11 the apps a person can delete are beside them, whole, in app_patches/<name>.app: a
28-byte DIDIFF10 header, the app's folders, and its files as a pbzx stream of an Apple Archive.
They go to private/var/staged_system_apps, where a restore image has them.

--app takes one app of Applications, whole, out of an update of iOS 8 or 9 (other-models.sh). Its
only part is in the order of the paths, so it is read no further than the app, some 30 MB of 1.2 GB,
and each file is checked against the size and the checksum post.bom lists for it.

A file that is in several places is packed once: links.txt gives the place it is at ("=") and the
others ("+"), which are copied from it.
"""
import io
import os
import re
import shutil
import struct
import subprocess
import sys
import tempfile
import time
import urllib.request
import zipfile
from concurrent.futures import ThreadPoolExecutor
from threading import Thread

APP_ONLY = sys.argv[2] if sys.argv[1] == "--app" else None
if APP_ONLY:
    del sys.argv[1:3]
URL, ROOT = sys.argv[1:3]
MEMBERS = sys.argv[4:]
HERE = os.path.dirname(os.path.abspath(__file__))
PBZX = os.path.join(HERE, "../../macos-icons-history/tools/pbzx.py")
STAGED = "private/var/staged_system_apps"
FILES = r"(Info\.plist|Assets\.car|InfoPlist\.loctable|(en|English)\.lproj/InfoPlist\.strings|[^/]+\.png)$"
WANTED = rf"^(Applications|{STAGED}|System/Library/CoreServices)/[^/]+\.app/{FILES}"
if APP_ONLY:
    WANTED = f"^Applications/{re.escape(APP_ONLY)}/"
elif len(sys.argv) > 3:
    WANTED = sys.argv[3]
APP = re.compile(r"^AssetData/payloadv2/app_patches/([^/]+\.app)$")
PART = re.compile(r"^AssetData/payloadv2/payload(\.\d+)?$")
HEADER = struct.Struct(">IHIHQHHHHH")

if not re.match(r"https://([\w-]+\.)*(apple|cdn-apple)\.com/", URL):
    raise SystemExit(f"not Apple's, or not https: {URL}")


class Remote(io.RawIOBase):
    """The remote file, seekable: enough for zipfile to read its members."""

    def __init__(self, size=None):
        self.pos = 0
        self.size = size
        if size is None:
            with urllib.request.urlopen(urllib.request.Request(URL, method="HEAD"), timeout=60) as r:
                self.size = int(r.headers["Content-Length"])

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, offset, whence=0):
        self.pos = offset + (0, self.pos, self.size)[whence]
        return self.pos

    def readinto(self, buffer):
        end = min(self.size, self.pos + len(buffer))
        if end <= self.pos:
            return 0
        for attempt in range(6):
            try:
                req = urllib.request.Request(URL, headers={"Range": f"bytes={self.pos}-{end - 1}"})
                with urllib.request.urlopen(req, timeout=60) as r:
                    data = r.read()
                if r.status == 206 and len(data) == end - self.pos:
                    buffer[: len(data)] = data
                    self.pos = end
                    return len(data)
            except OSError:
                pass
            time.sleep(2**attempt)
        raise SystemExit(f"could not fetch bytes {self.pos}-{end - 1} of {URL}")


def save(name, data):
    target = os.path.join(ROOT, name)
    os.makedirs(os.path.dirname(target), exist_ok=True)
    with open(target, "wb") as f:
        f.write(data)


def shared(links):
    """The files wanted that are packed under another path, by that path."""
    found, source = {}, None
    for line in links.splitlines():
        if line.startswith("="):
            source = line[1:]
        elif line.startswith("+") and re.match(WANTED, line[1:]):
            found.setdefault(source, []).append(line[1:])
    return found


def unpack_entries(stream, sources, last=None):
    """Until iOS 13. Stops after the entries under the path last, where it is given."""
    wanted = re.compile(WANTED)
    found = 0
    while head := stream.read(HEADER.size):
        kind, _, size, _, _, _, length, _, _, mode = HEADER.unpack(head)
        if kind >> 24 != 0x10:
            raise ValueError(f"not an entry: {head.hex()}")
        name = stream.read(length).decode()
        if last and found and not name.startswith(last):
            break
        keep = mode & 0o170000 == 0o100000 and (wanted.match(name) or name in sources)
        data = bytearray() if keep else None
        while size:
            piece = stream.read(min(size, 1 << 20))
            if not piece:
                raise EOFError(name)
            size -= len(piece)
            if keep:
                data += piece
        if keep:
            save(name, data)
            found += 1
    return found


def unpack(info, size, scratch, sources):
    """Take the files wanted out of one part."""
    path = os.path.join(scratch, os.path.basename(info.filename))
    with zipfile.ZipFile(io.BufferedReader(Remote(size), 16 << 20)) as z:
        with z.open(info) as source, open(path, "wb") as f:  # checks the CRC-32 at the end
            app = APP.match(info.filename)
            if app:
                magic, _, folders, _, length = struct.unpack("<8sIIIQ", source.read(28))
                source.read(folders)
                if magic != b"DIDIFF10" or 28 + folders + length != info.file_size:
                    raise SystemExit(f"{info.filename}: not a whole app")
            shutil.copyfileobj(source, f, 1 << 20)
    with subprocess.Popen([sys.executable, "-I", PBZX, path], stdout=subprocess.PIPE) as decoded:
        stream = decoded.stdout
        if stream.peek(4)[:4] in (b"YAA1", b"AA01"):
            folder = os.path.join(ROOT, STAGED, app[1]) if app else ROOT
            os.makedirs(folder, exist_ok=True)
            only = f"^{FILES}" if app else WANTED
            # Copied, as the pipe itself has lost what peek read.
            command = ["aa", "extract", "-d", folder, "-include-regex", only]
            for source in [] if app else sources:
                command += ["-include-path", source]
            aa = subprocess.Popen(command, stdin=subprocess.PIPE)
            with aa, aa.stdin:
                shutil.copyfileobj(stream, aa.stdin, 1 << 20)
            if aa.returncode:
                raise SystemExit(f"{info.filename}: could not be unpacked")
        else:
            unpack_entries(stream, sources)
    if decoded.returncode:
        raise SystemExit(f"{info.filename}: could not be decoded")
    os.remove(path)


def feed(source, pipe):
    try:
        shutil.copyfileobj(source, pipe, 1 << 20)
        pipe.close()
    except BrokenPipeError:  # the app is out
        pass


def unpack_app(update):
    """Take the one app out, and check its files against the list of the system's."""
    bom = os.path.join(ROOT, "post.bom")
    save("post.bom", update.read("AssetData/post.bom"))
    listed = subprocess.run(["lsbom", "-pfsc", bom], capture_output=True, text=True, check=True).stdout
    os.remove(bom)
    folder = f"Applications/{APP_ONLY}/"
    expected = {}
    for line in listed.splitlines():
        name, *sums = line.split("\t")
        if name.startswith(f"./{folder}") and len(sums) > 1 and sums[1]:
            expected[name[2:]] = sums[:2]
    if not expected:
        raise SystemExit(f"no {APP_ONLY} in {URL}")
    with update.open("AssetData/payloadv2/payload") as source:
        command = [sys.executable, "-I", PBZX]
        with subprocess.Popen(command, stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL) as decoded:
            feeder = Thread(target=feed, args=(source, decoded.stdin))
            feeder.start()
            unpack_entries(decoded.stdout, {}, folder)
            decoded.kill()
            feeder.join()
    for name, (size, checksum) in expected.items():
        path = os.path.join(ROOT, name)
        got = subprocess.run(["cksum", path], capture_output=True, text=True, check=False).stdout.split()[:2]
        if got != [checksum, size]:
            raise SystemExit(f"{name}: not as {URL} lists it")
    print(f"  {APP_ONLY}: {len(expected)} files, as post.bom lists them")


os.makedirs(ROOT, exist_ok=True)
first = Remote()
if APP_ONLY:
    with zipfile.ZipFile(io.BufferedReader(first, 4 << 20)) as update:
        unpack_app(update)
    raise SystemExit
with zipfile.ZipFile(io.BufferedReader(first, 1 << 20)) as update:
    LINKS = "AssetData/payloadv2/links.txt"
    copies = shared(update.read(LINKS).decode()) if LINKS in update.namelist() else {}
    for info in update.infolist():
        if any(re.search(pattern, info.filename) for pattern in MEMBERS):
            os.makedirs(f"{ROOT}.members", exist_ok=True)
            with update.open(info) as f, open(f"{ROOT}.members/{os.path.basename(info.filename)}", "wb") as out:
                shutil.copyfileobj(f, out, 16 << 20)
    parts = [i for i in update.infolist() if PART.match(i.filename) or APP.match(i.filename)]
if not any(PART.match(i.filename) for i in parts):
    raise SystemExit(f"no payload in {URL}")
with tempfile.TemporaryDirectory(dir=os.path.dirname(os.path.abspath(ROOT))) as folder:
    with ThreadPoolExecutor(4) as pool:
        for _ in pool.map(lambda part: unpack(part, first.size, folder, copies), parts):
            pass
for source, targets in copies.items():
    for target in targets:
        os.makedirs(os.path.dirname(os.path.join(ROOT, target)), exist_ok=True)
        shutil.copyfile(os.path.join(ROOT, source), os.path.join(ROOT, target))
print(f"  {len(parts)} parts, {sum(p.file_size for p in parts)} bytes, checksums match")
