#!/usr/bin/env python3
"""Complete app bundles that the installer packages only partly carry, from the BaseSystem.

usage: basesystem.py <basesystem-root> <skeleton-root> <all-paths.gz> [<full>]

In 10.4–10.11 some apps (Disk Utility, Terminal, Installer, VoiceOver, …) are split: the packages
carry their resources at full size but not their Info.plist, executable or code signature, which
the installation copies from the BaseSystem it booted from (the install disc's own volume, or
BaseSystem.dmg inside InstallESD.dmg). The BaseSystem's copies of their icons are cut down (the
large sizes stripped to save space), so package files always win and the BaseSystem only fills in
what the packages lack.

For every app bundle that the packages list but whose Info.plist (or Info-macos.plist) they do not
carry, and that the BaseSystem holds:
  * add the BaseSystem's paths of that bundle to the installer's path list (for the audit),
  * copy its Info plists and icon files into the skeleton where the skeleton has none,
  * with <full>, copy the whole bundle into <full> without replacing any file there, so the code
    signature check sees the bundle as installed (packages' files over the BaseSystem's).
Prints one line per bundle completed, and the count.
"""
import gzip
import os
import re
import shutil
import sys

bs, skel, paths_file = sys.argv[1:4]
full = sys.argv[4] if len(sys.argv) > 4 else None

with gzip.open(paths_file, "rt", encoding="utf-8", errors="surrogateescape") as f:
    paths = {l.rstrip("\n").lstrip("./").rstrip("/") for l in f if l.strip()}

INFO = ("/Contents/Info.plist", "/Contents/Info-macos.plist")
bundles = {p for p in paths if p.endswith(".app") or p.endswith("/CoreTypes.bundle")}
incomplete = sorted(b for b in bundles if not any(b + s in paths for s in INFO))
ICONISH = re.compile(r"^Contents/(Info(-macos)?\.plist|Resources/[^/]*\.(icns|car|tiff?|rsrc))$")

added, done = [], 0
for b in incomplete:
    src = os.path.join(bs, b)
    if os.path.islink(src):
        continue   # another name for a bundle inside a framework, which is listed itself
    if not any(os.path.isfile(src + s) for s in INFO):
        continue
    for dirpath, dirnames, filenames in os.walk(src):
        # Nested app bundles are handled on their own, if the packages list them.
        dirnames[:] = [d for d in dirnames if not d.endswith(".app")]
        for name in filenames + [d for d in dirnames if os.path.islink(os.path.join(dirpath, d))]:
            p = os.path.join(dirpath, name)
            rel_bundle = os.path.relpath(p, src)
            rel = os.path.join(b, rel_bundle)
            if rel not in paths:
                added.append(rel)
            for dest_root, wanted in ((skel, ICONISH.match(rel_bundle)), (full, full)):
                if not wanted:
                    continue
                dest = os.path.join(dest_root, rel)
                if os.path.lexists(dest):
                    continue   # the packages' copy wins
                os.makedirs(os.path.dirname(dest), exist_ok=True)
                if os.path.islink(p):
                    os.symlink(os.readlink(p), dest)
                else:
                    shutil.copy2(p, dest)
    done += 1
    print(f"  from BaseSystem: /{b}")

if added:
    with gzip.open(paths_file, "at", encoding="utf-8", errors="surrogateescape") as f:
        f.writelines(p + "\n" for p in added)
print(f"  {done} app bundles completed from the BaseSystem")
