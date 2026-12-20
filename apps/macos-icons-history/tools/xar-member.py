#!/usr/bin/env python3
"""Locate a file inside a remote xar package (an Apple .pkg) without downloading the package.

usage: xar-member.py <url-or-file> [<name>]

Reads the xar header and table of contents (with HTTP range requests for a URL) and prints, for
each file in the package (or only <name>): name, absolute byte offset, length, encoding, and the
SHA-1 of its stored bytes from the table of contents (which the package signature covers: check
a local copy of the package's head with pkgutil --check-signature, then read the checksums from
that copy, not from the server again). A stored (unencoded)
member can then be fetched on its own with `curl -r <offset>-<offset+length-1>`.
"""
import struct
import sys
import urllib.request
import xml.etree.ElementTree as ET
import zlib


def get(url, start, end):
    if not url.startswith("https://"):
        with open(url, "rb") as f:
            f.seek(start)
            return f.read(end - start + 1)
    req = urllib.request.Request(url, headers={"Range": f"bytes={start}-{end}"})
    with urllib.request.urlopen(req) as r:
        return r.read()


url = sys.argv[1]
want = sys.argv[2] if len(sys.argv) > 2 else None
head = get(url, 0, 27)
magic, hsize, _, toc_c, _, _ = struct.unpack(">4sHHQQI", head)
assert magic == b"xar!", "not a xar package"
toc = ET.fromstring(zlib.decompress(get(url, hsize, hsize + toc_c - 1)))
heap = hsize + toc_c


def walk(node, prefix=""):
    for f in node.findall("file"):
        name = prefix + f.findtext("name")
        data = f.find("data")
        if data is not None:
            enc = data.find("encoding").get("style")
            ck = data.find("archived-checksum")
            yield name, heap + int(data.findtext("offset")), int(data.findtext("length")), enc, f"{ck.get('style')}:{ck.text}"
        yield from walk(f, name + "/")


for name, off, length, enc, ck in walk(toc.find("toc")):
    if want is None or name == want:
        print(f"{name}\t{off}\t{length}\t{enc}\t{ck}")
