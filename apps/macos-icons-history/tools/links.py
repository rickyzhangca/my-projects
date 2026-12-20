#!/usr/bin/env python3
"""Hard links in a macOS installer payload (payloadv2/links.txt).

links.txt lists groups: a line "=path" names a file stored in the archive, and each following
"+path" line is a hard link to it, absent from the archive itself.

usage:
  links.py plan <links.txt> <regex> <include-list-out> <pairs-out>
      For every link whose path matches regex, write its source path to include-list-out
      (so the extraction pass pulls it) and "source\\tlink" to pairs-out.
  links.py apply <pairs> <root>
      Copy each extracted source to its link path under root.
  links.py dests <links.txt>
      Print every link path (for the audit's view of what the system contains).
"""
import os
import re
import shutil
import sys


def groups(path):
    src = None
    with open(path, encoding="utf-8", errors="surrogateescape") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line:
                continue
            kind, p = line[0], line[1:]
            if kind == "=":
                src = p
            elif kind == "+" and src is not None:
                yield src, p


def main():
    cmd = sys.argv[1]
    if cmd == "plan":
        links, regex, include_out, pairs_out = sys.argv[2:6]
        rx = re.compile(regex)
        pairs = [(s, d) for s, d in groups(links) if rx.search(d)]
        with open(include_out, "w") as f:
            for s in sorted({s for s, _ in pairs}):
                f.write(s + "\n")
        with open(pairs_out, "w") as f:
            for s, d in pairs:
                f.write(f"{s}\t{d}\n")
        print(f"  {len(pairs)} hard-linked icon/plist files from {len({s for s, _ in pairs})} sources")
    elif cmd == "apply":
        pairs, root = sys.argv[2:4]
        done = missing = 0
        for line in open(pairs):
            s, d = line.rstrip("\n").split("\t")
            src, dst = os.path.join(root, s), os.path.join(root, d)
            if not os.path.exists(src):
                missing += 1
                print(f"  missing link source: {s}", file=sys.stderr)
                continue
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            if not os.path.exists(dst):
                shutil.copy2(src, dst)
            done += 1
        print(f"  restored {done} hard links ({missing} sources missing)")
        if missing:
            sys.exit(1)
    elif cmd == "dests":
        for _, d in groups(sys.argv[2]):
            print(d)
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
