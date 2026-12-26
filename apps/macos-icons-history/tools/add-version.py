#!/usr/bin/env python3
"""Add or update a release, or a beta, in icons/versions.json, kept in the order they came out.

usage: add-version.py <key> <name> <version> <build> <year> [<source>] [--of <release> --label <label>]
                      [--updates <release>]
  e.g. add-version.py 10.15 Catalina 10.15.7 19H15 2019
       add-version.py 26-beta1 "" "26.0 beta 1" 25A5279m 2025 --of 26 --label "26 beta 1"

An update (27.2, and its betas) names with --updates the release it came after; the site shows its
icon only where it changed (packages/icon-history/build/data/updates.mjs).
  e.g. add-version.py 27.2-beta4 "" "27.2 beta 4" 26B5112a 2026 --of 27.2 --label "27.2 beta 4" --updates 27
       add-version.py 27.2 "" 27.2 26B123 2026 --updates 27

source says where the installer came from, when not from Apple's own servers:
  verified    a copy from elsewhere whose apps all carry Apple's intact code signature
  unverified  a copy from elsewhere that predates code signing (10.0–10.4): nothing proves it

A beta (a developer release or preview, a seed, a public beta) names with --of the key of the
release it led to; the site shows its icon only where it was a design of its own. Its name is its
own codename, if it had one (Kodiak for the Public Beta); give "" for none. It goes just
before that release, after its earlier betas; a release goes after the betas that led to it.
Entries already listed keep their place (the early previews sit between releases by date).

The brand follows Apple's naming at the time: "Mac OS X" through 10.7, "OS X" for 10.8–10.11,
"macOS" from 10.12 on; "Mac OS X Server" for the Rhapsody-based Server 1.x (keys server-1.2).
A beta takes its release's brand.
"""
import json
import os
import sys

args = sys.argv[1:]
opts = {}
for flag in ("--of", "--label", "--updates"):
    if flag in args:
        i = args.index(flag)
        opts[flag[2:]] = args[i + 1]
        del args[i:i + 2]
key, name, version, build, year = args[:5]
source = args[5] if len(args) > 5 else None
assert source in (None, "verified", "unverified"), source
path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "icons", "versions.json")
# Mac OS X Server 1.x (Rhapsody, 1999) comes before 10.0: its keys are "server-<version>".
order = lambda k: (9, *map(int, k[7:].split("."))) if k.startswith("server-") else tuple(int(x) for x in k.split("."))
release = opts.get("of", key)
major = order(release)
brand = ("Mac OS X Server" if release.startswith("server-") else "macOS" if major >= (10, 12)
         else "OS X" if major >= (10, 8) else "Mac OS X")

versions = [v for v in json.load(open(path)) if v["key"] != key]
assert name or "of" in opts or "updates" in opts, "a release needs its name"
entry = {"key": key, **({"of": opts["of"]} if "of" in opts else {}), **({"updates": opts["updates"]} if "updates" in opts else {}), "brand": brand,
         **({"name": name} if name else {}), "version": version, "build": build, "year": int(year)}
if "label" in opts:
    entry["label"] = opts["label"]
if source:
    entry["source"] = source
# The release an entry belongs to: its own key, or a beta's release.
of = lambda v: order(v.get("of", v["key"]))
if "of" in opts:  # before its release, or else before the first entry of a later release
    at = next((i for i, v in enumerate(versions) if v["key"] == release or of(v) > major), len(versions))
else:  # before the first entry of a later release
    at = next((i for i, v in enumerate(versions) if of(v) > major), len(versions))
versions.insert(at, entry)
json.dump(versions, open(path, "w"), indent=1)
print(" ".join(v["key"] for v in versions))
