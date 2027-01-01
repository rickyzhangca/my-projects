#!/usr/bin/env python3
"""Take an app's icon files out of a remote App Store package, reading no further than they are.

usage: store-pkg.py <url> <out-folder>

The package is a xar whose Payload is one cpio (odc) archive, packed as a gzip stream or, since 2025,
as pbzx. So it is read from its start, nothing but the files wanted is written, and the rest is
dropped once it has passed them: soon in the older packages, whose files are in order of name.

Then the app is checked: its code must carry the App Store's signature on an app of Apple's, and the
icon files must have the hashes that signature seals (_CodeSignature/CodeResources). It fails otherwise,
and says so of an icon the seal leaves out.
"""
import hashlib
import itertools
import lzma
import os
import plistlib
import re
import struct
import subprocess
import sys
import xml.etree.ElementTree as ET
import zlib
from collections import deque
from concurrent.futures import ThreadPoolExecutor

PIECE, AHEAD = 4 << 20, 4
APP = re.compile(r"^\./(?:Applications/)?([^/]+\.app)/Contents/(.+)$")
# Apple's own apps alone can have such an identifier there.
STORE = '=anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.9] and identifier "{}"'


def ranged(url, at, length):
    for _ in range(6):
        r = subprocess.run(["curl", "-sfL", "-m", "90", "-r", f"{at}-{at + length - 1}", url], capture_output=True)
        if r.returncode == 0 and len(r.stdout) == length:
            return r.stdout
    raise SystemExit(f"could not read {at} of {url}")


def payload_of(url):
    head = ranged(url, 0, 28)
    size, = struct.unpack(">H", head[4:6])
    packed, = struct.unpack(">Q", head[8:16])
    if head[:4] != b"xar!":
        raise SystemExit(f"not a package: {url}")
    toc = ET.fromstring(zlib.decompress(ranged(url, size, packed)))
    found = [f.find("data") for f in toc.iter("file") if f.findtext("name") == "Payload"]
    data = max(found, key=lambda d: int(d.findtext("length")))
    return size + packed + int(data.findtext("offset")), int(data.findtext("length"))


def stream(url, start, length):
    """The payload as it is stored, a few pieces read ahead: archive.org holds each connection to a crawl."""
    places = iter(range(start, start + length, PIECE))
    pool = ThreadPoolExecutor(AHEAD)

    def ask(at):
        return pool.submit(ranged, url, at, min(PIECE, start + length - at))

    try:
        coming = deque(ask(at) for at in itertools.islice(places, AHEAD))
        while coming:
            yield coming.popleft().result()
            coming.extend(ask(at) for at in itertools.islice(places, 1))
    finally:
        pool.shutdown(wait=False, cancel_futures=True)


def unpacked(parts):
    first = next(parts)
    if first[:2] == b"\x1f\x8b":
        gzip = zlib.decompressobj(31)
        yield gzip.decompress(first)
        for part in parts:
            yield gzip.decompress(part)
        return
    if first[:4] != b"pbzx":
        raise SystemExit("a payload of an unknown kind")
    data = bytearray(first[12:])
    while True:
        while len(data) < 16 or len(data) < 16 + struct.unpack(">Q", data[8:16])[0]:
            part = next(parts, None)
            if part is None:
                return
            data += part
        size, stored = struct.unpack(">QQ", data[:16])
        body = bytes(data[16:16 + stored])
        yield body if stored == size else lzma.decompress(body)
        del data[:16 + stored]


def files(parts, wanted):
    """(name, data or None, modified) of each file of a cpio; its data only if `wanted` says so."""
    data, at = b"", 0

    def fill(n):
        nonlocal data, at
        if len(data) - at < n:
            more, have = [data[at:]], len(data) - at
            while have < n:
                more.append(next(parts))
                have += len(more[-1])
            data, at = b"".join(more), 0

    while True:
        fill(76)
        head = data[at:at + 76]
        if head[:6] != b"070707":
            raise SystemExit("not a cpio archive")
        modified, name_size, size = int(head[48:59], 8), int(head[59:65], 8), int(head[65:76], 8)
        fill(76 + name_size)
        name = data[at + 76:at + 75 + name_size].decode("utf-8", "replace")
        at += 76 + name_size
        if name == "TRAILER!!!":
            return
        body = None
        if wanted(name):
            fill(size)
            body = data[at:at + size]
        while size > len(data) - at:
            size, data, at = size - (len(data) - at), next(parts), 0
        at += size
        yield name, body, modified


def main():
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    url, out = sys.argv[1:]
    start, length = payload_of(url)
    app, found, info, read, dated = None, {}, None, 0, 0

    def counted():
        nonlocal read
        for part in stream(url, start, length):
            read += len(part)
            yield part

    def wanted(path):
        m = APP.match(path)
        if not m or app not in (None, m[1]):
            return False
        return m[2] in ("Info.plist", "_CodeSignature/CodeResources", "Resources/Assets.car") \
            or bool(re.fullmatch(r"MacOS/[^/]+|Resources/[^/]+\.icns", m[2]))

    for path, data, modified in files(unpacked(counted()), wanted):
        m = APP.match(path)
        if not m:
            continue
        app = app or m[1]
        if data is not None and m[1] == app:
            found[m[2]] = data
        if m[2] == "Info.plist":
            info, dated = plistlib.loads(data), modified
        if info and {"_CodeSignature/CodeResources", "MacOS/" + info["CFBundleExecutable"]} <= set(found):
            icon = f"Resources/{info.get('CFBundleIconFile', 'AppIcon').removesuffix('.icns')}.icns"
            seal = plistlib.loads(found["_CodeSignature/CodeResources"])
            sealed = {**seal.get("files", {}), **seal.get("files2", {})}
            need = {icon} | ({"Resources/Assets.car"} & set(sealed))  # iWork 9.3 seals no icon
            if need <= set(found):
                break
    else:
        raise SystemExit(f"{url}: only found {sorted(found)}")

    main_code = "MacOS/" + info["CFBundleExecutable"]
    for name in ("Info.plist", "_CodeSignature/CodeResources", main_code, *need):
        target = os.path.join(out, "Applications", app, "Contents", name)
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, "wb") as f:
            f.write(found[name])
    bundle = os.path.join(out, "Applications", app)
    os.chmod(os.path.join(bundle, "Contents", main_code), 0o755)
    r = subprocess.run(["codesign", "--verify", "--no-strict", "--ignore-resources", "-R",
                        STORE.format(info["CFBundleIdentifier"]), bundle], capture_output=True, text=True)
    if r.returncode or not info["CFBundleIdentifier"].startswith("com.apple."):
        raise SystemExit(f"not the App Store's signature on an app of Apple's: {r.stderr.strip()}")
    for name in need & set(sealed):
        want = sealed[name]
        want = want if isinstance(want, bytes) else want.get("hash2") or want.get("hash")
        if want not in (hashlib.sha1(found[name]).digest(), hashlib.sha256(found[name]).digest()):
            raise SystemExit(f"{name} is not the file that was signed")
    os.remove(os.path.join(bundle, "Contents", main_code))   # only for the signature
    print("\t".join([app, info["CFBundleShortVersionString"], info["CFBundleVersion"], info["CFBundleIdentifier"],
                     str(dated), info.get("LSMinimumSystemVersion", ""), info.get("DTSDKName", ""),
                     f"{read / 1e6:.0f} of {length / 1e6:.0f} MB", " ".join(n if n in sealed else n + " (not sealed)" for n in sorted(need))]))


if __name__ == "__main__":
    main()
    sys.stdout.flush()
    os._exit(0)   # reads still under way are of no use now
