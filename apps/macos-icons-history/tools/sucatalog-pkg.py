#!/usr/bin/env python3
"""Take a package of Apple's Software Update out of archive.org's record of it.

usage: sucatalog-pkg.py <item> <out.pkg>
  <item>  archive.org's sucatalog_<product id>; search there for "Software Update" and the app's name

Apps like SF Symbols update through Software Update, and Apple's catalogue lists only the newest
package. archive.org kept each one as it came out, in a WARC: gzip members one after another, one for
each file fetched. This reads the WARC as it downloads, many pieces at a time as archive.org holds
each connection to a crawl, and keeps only the package. Check what it writes with
`pkgutil --check-signature`: it must be signed by Apple.
"""
import json
import os
import sys
import time
import urllib.parse
import urllib.request
import zlib
from collections import deque
from concurrent.futures import ThreadPoolExecutor

HEADER_END = b"\r\n\r\n"
PIECE = 8 << 20
WORKERS = 20
SLOW = 60_000  # bytes a second: a connection below it is dropped and asked for again


def piece(url, at, end):
    for attempt in range(20):
        data, began = bytearray(), time.time()
        try:
            request = urllib.request.Request(url, headers={"Range": f"bytes={at}-{end - 1}"})
            with urllib.request.urlopen(request, timeout=60) as r:
                while part := r.read1(1 << 18):
                    data += part
                    took = time.time() - began
                    if took > 8 and len(data) < SLOW * took:
                        raise OSError("stalled")
                if r.status == 206 and len(data) == end - at:
                    return bytes(data)
        except OSError:
            time.sleep(min(attempt, 10))
    raise SystemExit(f"{url}: cannot read bytes {at} to {end}")


class Ahead:
    """A remote file read in order, its next pieces already on their way."""

    def __init__(self, url, size):
        self.pool = ThreadPoolExecutor(WORKERS)
        self.url, self.size, self.at, self.coming = url, size, 0, deque()

    def read(self, _):
        while self.at < self.size and len(self.coming) < WORKERS:
            end = min(self.at + PIECE, self.size)
            self.coming.append(self.pool.submit(piece, self.url, self.at, end))
            self.at = end
        return self.coming.popleft().result() if self.coming else b""

    def close(self):
        self.pool.shutdown(wait=False, cancel_futures=True)


def records(stream):
    """Each record of a WARC as (its headers, an iterator over the bytes after them)."""
    left = b""
    while left or (left := stream.read(1 << 20)):
        member = zlib.decompressobj(31)

        def plain(data):
            nonlocal left
            while True:
                if out := member.decompress(data):
                    yield out
                if member.eof:
                    left = member.unused_data
                    return
                if not (data := stream.read(1 << 20)):
                    raise EOFError("the WARC ends in the middle of a record")

        body = plain(left)
        head = b""
        while HEADER_END not in head:
            head += next(body)
        warc, _, rest = head.partition(HEADER_END)
        yield warc.decode("utf-8", "replace"), rest, body
        for _ in body:
            pass


def field(headers, name):
    for line in headers.split("\r\n"):
        key, _, value = line.partition(":")
        if key.lower() == name:
            return value.strip()
    return ""


def package(stream, out):
    for warc, rest, body in records(stream):
        uri = field(warc, "warc-target-uri").strip("<>")
        if field(warc, "warc-type") != "response" or not uri.endswith(".pkg"):
            continue
        while HEADER_END not in rest:
            rest += next(body)
        http, _, rest = rest.partition(HEADER_END)
        http = http.decode("latin-1")
        if " 200" not in http.split("\r\n")[0]:
            continue
        size, got = int(field(http, "content-length")), 0
        with open(out + ".part", "wb") as f:
            while got < size:
                part = rest[: size - got]
                got += f.write(part)
                if got < size:
                    rest = next(body)
        os.rename(out + ".part", out)
        return uri, size
    return None


def main():
    item, out = sys.argv[1:]
    with urllib.request.urlopen(f"https://archive.org/metadata/{item}/files", timeout=60) as r:
        files = json.load(r)["result"]
    warcs = [f for f in files if f["name"].endswith(".warc.gz") and "-meta." not in f["name"]]
    for f in sorted(warcs, key=lambda f: int(f["size"])):
        if int(f["size"]) < 1 << 20:
            continue  # only the package's headers
        url = f"https://archive.org/download/{item}/{urllib.parse.quote(f['name'])}"
        remote = Ahead(url, int(f["size"]))
        found = package(remote, out)
        remote.close()
        if found:
            print(f"{item}: {found[1]} bytes of {found[0]}")
            return
    sys.exit(f"{item}: no package in it")


main()
