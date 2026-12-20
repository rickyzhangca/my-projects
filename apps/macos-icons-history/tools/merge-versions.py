#!/usr/bin/env python3
"""Merge several extractions of one release into one column: the union of their apps, and where
more than one has an app (same bundle identifier), the newest build's.

usage: merge-versions.py <out-key> <newest-key> <older-key> [<older-key> …]
  e.g. merge-versions.py 10.2 10.2-imac 10.2-gm

Each source is icons/<key>/ (manifest.jsonl and its images) with skeletons/<key>/system-version.txt
naming its build. Writes icons/<out-key>/: the chosen records, each with "from": {"version",
"build"} of the build it came from, their images copied, and merge.txt saying what came from where.
"""
import json
import os
import re
import shutil
import sys

project = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out_key, *sources = sys.argv[1:]
out = os.path.join(project, "icons", out_key)


def build_of(key):
    text = open(os.path.join(project, "skeletons", key, "system-version.txt")).read()
    m = re.search(r"system: (\S+) \((\S+)\)", text)
    return {"version": m.group(1), "build": m.group(2)}


chosen, seen, log = [], set(), []
for key in sources:   # newest first: its apps win
    src = os.path.join(project, "icons", key)
    frm = build_of(key)
    records = [json.loads(l) for l in open(os.path.join(src, "manifest.jsonl")) if l.strip()]
    ids = {r["bundleId"] for r in records}
    taken = [r for r in records if r["bundleId"] not in seen]
    for r in taken:
        r["from"] = frm
        chosen.append((src, r))
    log.append(f"{frm['version']} ({frm['build']}) from {key}: {sum(1 for r in taken if r.get('icon'))} icons"
               + ("" if not seen else f", only apps the newer builds lack"))
    seen |= ids

shutil.rmtree(out, ignore_errors=True)
os.makedirs(out)
with open(os.path.join(out, "manifest.jsonl"), "w") as f:
    for src, r in chosen:
        for file in [r.get("icon")] + list((r.get("variants") or {}).values()):
            if file:
                shutil.copy2(os.path.join(src, file), os.path.join(out, file))
        f.write(json.dumps(r, ensure_ascii=False, sort_keys=True) + "\n")
with open(os.path.join(out, "merge.txt"), "w") as f:
    f.write("\n".join(log) + "\n")
print("\n".join(log))
print(f"{out_key}: {sum(1 for _, r in chosen if r.get('icon'))} icons from {len(chosen)} apps")
