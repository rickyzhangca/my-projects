#!/usr/bin/env python3
"""Icons kept in resource files, for Carbon apps of Mac OS X 10.0–10.4 that declare no icon file.

usage: rsrc-icons.py <skeleton-root>

Such an app keeps its icon family in Contents/Resources/<name>.rsrc (a resource fork stored as
a data file), where the Finder found it through the BNDL resource (see app_icon_id). For each
Apple app whose Info.plist names no icon file, take that family's 'icns' resource out to Contents/Resources/<name>.rsrc-icon.icns and name it as the
app's icon in the skeleton's copy of Info.plist (the skeleton only; the export reads it from
there). Apps whose resource files hold only classic 32 px icons (icl8, ICN#) are listed and left
alone.
"""
import os
import plistlib
import struct
import subprocess
import sys

root = sys.argv[1]


def load_plist(path):
    try:
        with open(path, "rb") as f:
            return plistlib.load(f)
    except Exception:
        out = subprocess.run(["plutil", "-convert", "xml1", "-o", "-", path],
                             capture_output=True, check=True).stdout
        return plistlib.loads(out)


def resources(data):
    """{type: {id: bytes}} from a resource fork."""
    doff, moff, _, _ = struct.unpack(">4I", data[:16])
    m = data[moff:]
    tl = struct.unpack(">H", m[24:26])[0]
    n = struct.unpack(">H", m[28:30])[0] + 1
    out = {}
    for i in range(n):
        t, cnt, ref = struct.unpack(">4sHH", m[30 + i * 8:38 + i * 8])
        t = t.decode("mac_roman")
        for j in range(cnt + 1):
            rid, _, attr_off = struct.unpack(">hhI", m[tl + ref + j * 12:tl + ref + j * 12 + 8])
            off = doff + (attr_off & 0xFFFFFF)
            size = struct.unpack(">I", data[off:off + 4])[0]
            out.setdefault(t, {})[rid] = data[off + 4:off + 4 + size]
    return out


def app_icon_id(r):
    """The Finder's rule: the BNDL maps the FREF for file type 'APPL' to a local icon ID, and the
    BNDL's ICN# table maps that to the resource ID of the icon family. None if there is none."""
    for b in r.get("BNDL", {}).values():
        ntypes = struct.unpack(">H", b[6:8])[0] + 1
        maps, i = {}, 8
        for _ in range(ntypes):
            t = b[i:i + 4].decode("mac_roman")
            n = struct.unpack(">H", b[i + 4:i + 6])[0] + 1
            maps[t] = dict(struct.unpack(">hh", b[i + 6 + k * 4:i + 10 + k * 4]) for k in range(n))
            i += 6 + n * 4
        for local_fref, fref_id in maps.get("FREF", {}).items():
            fref = r.get("FREF", {}).get(fref_id, b"")
            if fref[:4] == b"APPL":
                local_icon = struct.unpack(">h", fref[4:6])[0]
                return maps.get("ICN#", {}).get(local_icon)
    return None


taken, classic = 0, []
for dirpath, dirnames, filenames in os.walk(root):
    if not dirpath.endswith(".app/Contents") or "Info.plist" not in filenames:
        continue
    plist = os.path.join(dirpath, "Info.plist")
    try:
        info = load_plist(plist)
    except Exception:
        continue
    if not str(info.get("CFBundleIdentifier", "")).startswith("com.apple.") or info.get("CFBundleIconFile"):
        continue
    res = os.path.join(dirpath, "Resources")
    # The app's own resource files first, then the English localization's.
    rsrcs = [os.path.join(sub, f) for sub in ("", "English.lproj")
             for f in sorted(os.listdir(os.path.join(res, sub)) if os.path.isdir(os.path.join(res, sub)) else [])
             if f.endswith(".rsrc")]
    icns, has_classic = None, False
    for f in rsrcs:
        try:
            r = resources(open(os.path.join(res, f), "rb").read())
        except Exception:
            continue
        rid = app_icon_id(r)
        if rid is None:
            continue
        if rid in r.get("icns", {}):
            icns = (f, r["icns"][rid])
            break
        has_classic |= rid in r.get("icl8", {}) or rid in r.get("ICN#", {})
    app = os.path.relpath(os.path.dirname(dirpath), root)
    if icns:
        name = os.path.basename(icns[0])[:-5] + ".rsrc-icon.icns"
        with open(os.path.join(res, name), "wb") as out:
            out.write(icns[1])
        info["CFBundleIconFile"] = name
        with open(plist, "wb") as out:
            plistlib.dump(info, out)
        taken += 1
        print(f"  icon from {icns[0]}: /{app}")
    elif has_classic:
        classic.append(app)
for app in classic:
    print(f"  only classic 32 px resource icons, left out: /{app}")
print(f"  {taken} icons taken from resource files")
