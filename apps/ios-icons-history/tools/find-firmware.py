#!/usr/bin/env python3
"""Look up an iPhone firmware on AppleDB and print its line for firmware.tsv.

usage: find-firmware.py <version> <build> <device>      e.g. find-firmware.py 9.0 13A344 iPhone4,1

Only a restore image Apple still serves is taken. Pick the first release of a major version, and the
newest iPhone of its day whose files can be read: up to iOS 9 that means a 32-bit one, as only their
keys are public.
"""
import json
import re
import subprocess
import sys
import urllib.parse

if len(sys.argv) != 4:
    raise SystemExit(__doc__)
VERSION, BUILD, DEVICE = sys.argv[1:]
if not re.fullmatch(r"[0-9A-Za-z]+", BUILD):
    raise SystemExit(f"not a build number: {BUILD}")


def record():
    # AppleDB files a build under the name the system had then.
    for name in ("iOS", "iPhone OS", "iPhone Software"):
        url = f"https://api.appledb.dev/ios/{urllib.parse.quote(f'{name};{BUILD}')}.json"
        got = subprocess.run(
            ["curl", "-sS", "--retry", "3", "-m", "60", "-w", "\n%{http_code}", url],
            stdout=subprocess.PIPE, check=True,
        )
        body, status = got.stdout.decode().rsplit("\n", 1)
        if status == "200":
            return json.loads(body)
        if status != "404":
            raise SystemExit(f"AppleDB answered {status} for {BUILD}")
    raise SystemExit(f"AppleDB has no build {BUILD}")


for source in record().get("sources", []):
    if source.get("type") != "ipsw" or DEVICE not in source.get("deviceMap", []):
        continue
    links = [l["url"] for l in source.get("links", []) if l.get("active")]
    links = [u for u in links if re.fullmatch(r"([\w-]+\.)*(apple|cdn-apple)\.com", urllib.parse.urlparse(u).hostname or "")]
    links.sort(key=lambda u: not u.startswith("https:"))
    hashes = source.get("hashes", {})
    sha = hashes.get("sha2-256") or hashes.get("sha1")  # a few old ones have only the latter
    if links and sha:
        print(VERSION, BUILD, DEVICE, sha, links[0], sep="\t")
        break
else:
    raise SystemExit(f"no restore image of {BUILD} for {DEVICE} that Apple still serves")
