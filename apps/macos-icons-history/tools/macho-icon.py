#!/usr/bin/env python3
"""Take the application icon a NeXT-era executable carries in its __ICON segment.

usage: macho-icon.py <executable> <out.tiff>

Before Info plists named icons, a NeXTSTEP/Rhapsody app could embed its icons as TIFF sections of
an __ICON segment; the __header section lists them ("F\tWorkspace.app\tWorkspace\tapp\n": the app
icon is the section named "app"). Reads big-endian 32-bit Mach-O (ppc, the Developer Previews and
Rhapsody), thin or inside a fat file. Exits 1 if there is no such icon.
"""
import struct
import sys

exe, out = sys.argv[1:]
data = open(exe, "rb").read()


def thin(data):
    magic = data[:4]
    if magic == b"\xca\xfe\xba\xbe":   # fat: take the first ppc (cputype 18) slice, else the first
        n = struct.unpack(">I", data[4:8])[0]
        archs = [struct.unpack(">5I", data[8 + 20 * i:28 + 20 * i]) for i in range(n)]
        cpu, _, off, size, _ = next((a for a in archs if a[0] == 18), archs[0])
        return data[off:off + size]
    return data


m = thin(data)
if m[:4] != b"\xfe\xed\xfa\xce":
    sys.exit(1)   # not a big-endian 32-bit Mach-O
ncmds = struct.unpack(">I", m[16:20])[0]
p, sections = 28, {}
for _ in range(ncmds):
    cmd, size = struct.unpack(">II", m[p:p + 8])
    if cmd == 1 and m[p + 8:p + 24].rstrip(b"\0") == b"__ICON":   # LC_SEGMENT
        nsects = struct.unpack(">I", m[p + 48:p + 52])[0]
        for i in range(nsects):
            s = p + 56 + 68 * i
            name = m[s:s + 16].rstrip(b"\0").decode()
            ssize, soff = struct.unpack(">II", m[s + 36:s + 44])
            sections[name] = m[soff:soff + ssize]
    p += size
header = sections.get("__header", b"").decode("latin-1")
names = [l.split("\t")[3] for l in header.split("\n") if l.startswith("F\t") and len(l.split("\t")) > 3]
icon = next((sections[n] for n in names if n in sections and sections[n][:4] in (b"MM\0*", b"II*\0")), None)
if icon is None:
    sys.exit(1)
open(out, "wb").write(icon)
