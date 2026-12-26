#!/usr/bin/env python3
"""List what a system holds from the mtree in its restore image (mtree(5): a tree of every entry).

usage: mtree-paths.py <mtree.txt> <all-paths.txt.gz> <skeleton-root> <regex> <earlier-root>

Writes every path, relative, folders with a slash at the end, as audit.py reads them, and makes the
symbolic links whose path matches the regex in the skeleton, as a ranged read brings only files. The
mtree does not say where a link leads, so that is taken from an earlier release's skeleton; one it
does not have stops the run, to be looked into by hand.
"""
import gzip
import os
import re
import sys

mtree, out, root, wanted, earlier = sys.argv[1:6]
wanted = re.compile(wanted)
UNVIS = re.compile(rb"\\([0-7]{3})")


def unvis(s):
    """Names are written with spaces and other bytes as octal."""
    raw = UNVIS.sub(lambda m: bytes([int(m[1], 8)]), s.encode("utf-8", "surrogateescape"))
    return raw.replace(b"\\\\", b"\\").decode("utf-8", "surrogateescape")


def entries(f):
    """Its entries, each on one line."""
    whole = ""
    for line in f:
        line = line.strip()
        if line.endswith("\\") and not line.endswith("\\\\"):
            whole += line[:-1] + " "
            continue
        yield whole + line
        whole = ""


count = links = 0
here, default = [], "file"
with open(mtree, encoding="utf-8", errors="surrogateescape") as f, \
        gzip.open(out, "wt", encoding="utf-8", errors="surrogateescape") as paths:
    for line in entries(f):
        if not line or line.startswith("#"):
            continue
        name, *words = line.split()
        fields = dict(w.split("=", 1) for w in words if "=" in w)
        if name == "/set":
            default = fields.get("type", default)
            continue
        if name == "/unset":
            continue
        if name == "..":
            here.pop()
            continue
        kind = fields.get("type", default)
        path = "/".join([*here[1:], unvis(name)])
        if kind == "dir":
            here.append(unvis(name))
        if name == ".":
            continue
        paths.write(path + ("/" if kind == "dir" else "") + "\n")
        count += 1
        if kind == "link" and wanted.search(path):
            to, known = os.path.join(root, path), os.path.join(earlier, path)
            if not os.path.lexists(to):
                if not os.path.islink(known):
                    raise SystemExit(f"where does this link lead? /{path}")
                os.makedirs(os.path.dirname(to), exist_ok=True)
                os.symlink(os.readlink(known), to)
                links += 1
if here:
    raise SystemExit(f"the mtree ends inside {'/'.join(here)}")
print(f"  {count} paths, {links} links made")
