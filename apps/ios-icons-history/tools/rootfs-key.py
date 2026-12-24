#!/usr/bin/env python3
"""Print the name and key of an encrypted firmware's system image (iOS 1 to 9).

usage: rootfs-key.py <build> <device>      prints "<image>.dmg <72 hex digits>"

The keys are the ones The Apple Wiki publishes; `ipsw` (brew install ipsw) looks them up.
"""
import json
import re
import subprocess
import sys

BUILD, DEVICE = sys.argv[1:]
out = subprocess.run(
    ["ipsw", "download", "keys", "--device", DEVICE, "--build", BUILD, "--json"],
    stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=120, check=False,
)
if out.returncode:
    raise SystemExit(f"no keys for {BUILD} on {DEVICE}: {out.stderr.decode().strip()}")
for name, entry in json.loads(out.stdout).items():
    if name.lower().endswith("##rootfs"):
        image, key = entry["filename"][0], entry["key"][0]
        if not re.fullmatch(r"[\w.-]+", image) or not re.fullmatch(r"[0-9a-fA-F]{72}", key):
            raise SystemExit(f"unexpected key entry for {BUILD}: {image} {key}")
        print(image if image.endswith(".dmg") else f"{image}.dmg", key)
        break
else:
    raise SystemExit(f"no system image key published for {BUILD} on {DEVICE}")
