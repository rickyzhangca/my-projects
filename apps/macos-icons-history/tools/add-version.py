#!/usr/bin/env python3
"""Add or update a release in icons/versions.json, kept in release order.

usage: add-version.py <key> <name> <version> <build> <year> [<source>]
  e.g. add-version.py 10.15 Catalina 10.15.7 19H15 2019

source says where the installer came from, when not from Apple's own servers:
  verified    a copy from elsewhere whose apps all carry Apple's intact code signature
  unverified  a copy from elsewhere that predates code signing (10.0–10.4): nothing proves it

The brand follows Apple's naming at the time: "Mac OS X" through 10.7, "OS X" for 10.8–10.11,
"macOS" from 10.12 on; "Mac OS X Server" for the Rhapsody-based Server 1.x (keys server-1.2).
"""
import json
import os
import sys

key, name, version, build, year = sys.argv[1:6]
source = sys.argv[6] if len(sys.argv) > 6 else None
assert source in (None, "verified", "unverified"), source
path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons", "versions.json")
# Mac OS X Server 1.x (Rhapsody, 1999) comes before 10.0: its keys are "server-<version>".
order = lambda k: (9, *map(int, k[7:].split("."))) if k.startswith("server-") else tuple(int(x) for x in k.split("."))
major = order(key)
brand = ("Mac OS X Server" if key.startswith("server-") else "macOS" if major >= (10, 12)
         else "OS X" if major >= (10, 8) else "Mac OS X")

versions = json.load(open(path))
versions = [v for v in versions if v["key"] != key]
entry = {"key": key, "brand": brand, "name": name, "version": version, "build": build, "year": int(year)}
if source:
    entry["source"] = source
versions.append(entry)
for v in versions:
    v.setdefault("brand", "macOS")
versions.sort(key=lambda v: order(v["key"]))
json.dump(versions, open(path, "w"), indent=1)
print(" ".join(v["key"] for v in versions))
