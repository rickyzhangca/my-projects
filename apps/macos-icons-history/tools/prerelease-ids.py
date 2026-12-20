#!/usr/bin/env python3
"""Give a pre-release's identifier-less apps (com.apple.prerelease.<Name>, see extract-icons.m)
the bundle identifier their successor uses in a later release, so both land on one row.

usage: prerelease-ids.py <key>

Successors are matched by normalized name ("Process Viewer" = "ProcessViewer"), the oldest
release's identifier winning, as web/scripts/rhapsody-icons.mjs does for Server 1.2. Apps with no
successor keep com.apple.prerelease.<Name>. Renames icons/<key>/<id>*.webp to match.
"""
import json
import os
import re
import sys

project = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
key = sys.argv[1]
icons = os.path.join(project, "icons")
norm = lambda s: re.sub(r"[^a-z0-9]", "", s.lower())
ALIASES = {"addressbook": "addressbook", "printcenter": "printcenter", "helpviewer": "helpviewer"}

successor = {}
versions = json.load(open(os.path.join(icons, "versions.json")))
for v in reversed(versions):   # the oldest release's id wins
    m = os.path.join(icons, v["key"], "manifest.jsonl")
    if v["key"] == key or not os.path.exists(m):
        continue
    for line in open(m):
        r = json.loads(line)
        if r.get("icon") and not r.get("special") and r["bundleId"].startswith("com.apple.") \
                and not r["bundleId"].startswith("com.apple.prerelease."):
            successor[norm(r["name"])] = r["bundleId"]
            successor.setdefault(norm(os.path.basename(r["path"])[:-4]), r["bundleId"])

path = os.path.join(icons, key, "manifest.jsonl")
records = [json.loads(l) for l in open(path)]
taken = {r["bundleId"] for r in records}
out = []
for r in records:
    old = r["bundleId"]
    if old.startswith("com.apple.prerelease."):
        name = os.path.basename(r["path"])[:-4]
        new = successor.get(norm(name)) or successor.get(norm(r["name"]))
        if new and new not in taken:
            for f in os.listdir(os.path.join(icons, key)):
                if f.startswith(old + ".") or f.startswith(old + "-"):
                    os.rename(os.path.join(icons, key, f), os.path.join(icons, key, new + f[len(old):]))
            r = json.loads(json.dumps(r).replace(json.dumps(old)[1:-1], new))
            taken.add(new)
            print(f"  {name}: {new}")
        else:
            print(f"  {name}: no successor, keeps {old}")
    out.append(r)
with open(path, "w") as f:
    for r in out:
        f.write(json.dumps(r, ensure_ascii=False) + "\n")
