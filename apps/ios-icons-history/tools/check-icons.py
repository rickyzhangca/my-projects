#!/usr/bin/env python3
"""Check a set of icons before it replaces the archive's.

usage: check-icons.py <manifest.jsonl> [--beta] [--ipad]

Fails (exit status 1) when an app of the home screen has no icon, when one every iPhone has had since
2007 is missing, when two apps share an identifier, or when a rendered icon is unlike the flat
picture Apple ships beside its layers. Only mentions what may be right and is worth a look: an icon
smaller than the home screen's, or of a single colour (Calendar, whose date iOS draws).

In a beta, a missing icon and a render unlike the flat picture are only mentioned too: iOS 18 beta 1
had an app without one, and until iOS 26 beta 6 the flat pictures were iOS 18's or half drawn.

An iPad, read where no iPhone's firmware is left, had no Calculator, Phone, Stocks or Weather then.
"""
import json
import sys
from collections import Counter

# There since iPhone OS 1, under the same identifier.
ALWAYS = {
    f"com.apple.{app}" for app in (
        "calculator", "camera", "Maps", "mobilecal", "mobilemail", "mobilenotes", "mobilephone",
        "mobilesafari", "mobileslideshow", "MobileSMS", "mobiletimer", "Preferences", "stocks", "weather",
    )
}
IPAD_LACKS = {f"com.apple.{app}" for app in ("calculator", "mobilephone", "stocks", "weather")}
HOME_SIZES = {57, 59, 60, 114, 118, 120, 167, 180, 1024}
FLAT_DIFF = 15  # of 255; the furthest of iOS 26.0's is Find My, at about 10
# Looked at, and right: in 26.6.2 Apple's flat picture of Find My is a lighter green, though its layers
# are 26.0's. An app -> how far its picture may be.
SEEN = {"com.apple.findmy": 20}

with open(sys.argv[1], encoding="utf-8") as f:
    records = [json.loads(line) for line in f if line.strip()]
home = [r for r in records if r["home"]]
ids = Counter(r["bundleId"] for r in home)

missing = [f"{r['bundleId']}: no icon ({r['path']})" for r in home if not r["icon"]]
always = ALWAYS - IPAD_LACKS if "--ipad" in sys.argv[2:] else ALWAYS
errors = [f"{i}: missing" for i in sorted(always - set(ids))]
errors += [f"{i}: {n} apps on the home screen" for i, n in ids.items() if n > 1]
unlike = [
    f"{r['bundleId']}: render differs from Apple's picture by {r['flatDiff']}"
    for r in home if r.get("flatDiff", 0) > SEEN.get(r["bundleId"], FLAT_DIFF)
]
BETA = "--beta" in sys.argv[2:]
if not BETA:
    errors += missing + unlike
notes = missing + unlike if BETA else []
notes += [f"{r['bundleId']}: {r['px']} px" for r in home if r["icon"] and r["px"] not in HOME_SIZES]
notes += [f"{r['bundleId']}: a single colour" for r in home if r.get("blank")]

sizes = Counter(r["px"] for r in home if r["icon"])
print(f"  {len(home)} home screen apps, {len(records) - len(home)} others; "
      + ", ".join(f"{n} at {px} px" for px, n in sizes.most_common()))
for note in notes:
    print(f"  note: {note}")
for error in errors:
    print(f"  ERROR: {error}")
sys.exit(1 if errors else 0)
