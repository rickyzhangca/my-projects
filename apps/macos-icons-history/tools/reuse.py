#!/usr/bin/env python3
"""Reuse the pictures of icons that have not changed since a release already drawn.

usage: reuse.py sign <versionKey>                  write icons/<key>/signatures.json
       reuse.py plan <versionKey> <export-dir>     which apps need no drawing: writes skip.txt (their
                                                   paths, for extract-icons --skip) and reused.jsonl
       reuse.py join <versionKey> <export-dir>     put their pictures and layers into <export-dir>/icons
                                                   and their records into its manifest

Most apps' files differ in every release, by build numbers and recompressed previews, while the icon
is the same. A signature covers what an icon is drawn from: its declaration in Info.plist, and

  * for an Icon Composer icon, the icon in the asset catalog and all it is made of (layers, groups,
    colours, gradients), without the flat previews the build adds and the sizes on disk;
  * for any other, the whole catalog and every icon file it could come from, in the app or, for one
    named by an absolute path (AirScanScanner), elsewhere in the system.

Only releases of the same major version are looked at, for each major draws in its own way, and only
those with a signatures.json: one whose pictures were drawn elsewhere (macOS 26's betas, in a virtual
machine) has none. After a change to extract-icons that shows, delete the signatures.json of the
releases drawn before it, or their pictures would go on being reused.
"""
import glob
import hashlib
import json
import os
import plistlib
import re
import subprocess
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor

PROJECT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLIST_KEYS = ("CFBundleIdentifier", "CFBundleIconName", "CFBundleIconFile", "CFBundleIcons",
              "CFBundleDevelopmentRegion", "UIDeviceFamily")
PREVIEWS = ("Icon Image", "MultiSized Image")
ICON_FILES = (".icns", ".tif", ".tiff", ".png")


def load_plist(path):
    """Info.plist as a dict, or None; plutil reads the old ones plistlib does not."""
    try:
        with open(path, "rb") as f:
            return plistlib.load(f)
    except Exception:
        r = subprocess.run(["plutil", "-convert", "xml1", "-o", "-", path], capture_output=True)
        return plistlib.loads(r.stdout) if r.returncode == 0 else None


def text(value):
    return value if isinstance(value, str) and value else None


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, (list, dict)):
        for v in value.values() if isinstance(value, dict) else value:
            yield from strings(v)


def without_sizes(value):
    if isinstance(value, dict):
        return {k: without_sizes(v) for k, v in value.items() if k != "SizeOnDisk"}
    return [without_sizes(v) for v in value] if isinstance(value, list) else value


def icon_parts(entries, name):
    """The catalog's entries the Icon Composer icon `name` is made of, or None if it has none."""
    if not any(e.get("AssetType") == "IconImageStack" and e.get("Name") == name for e in entries):
        return None
    by_name = {}
    for e in entries:
        by_name.setdefault(e.get("Name"), []).append(e)
    # What the icon names, and all of its own assets, should a reference not be listed.
    todo = [n for n in by_name if n == name or str(n).startswith(name + "_Assets/")]
    seen = set(todo)
    while todo:
        for s in strings(by_name[todo.pop()]):
            if s in by_name and s not in seen:
                seen.add(s)
                todo.append(s)
    return [e for n in seen for e in by_name[n]
            if not (n == name and e.get("AssetType") in PREVIEWS)]


def sign(root, path):
    """The signature of the app at `path` (as in the manifest), or None if it cannot be told."""
    contents = root + path + "/Contents"
    info = load_plist(contents + "/Info.plist")
    if not isinstance(info, dict) or not text(info.get("CFBundleIdentifier")):
        return None
    res = os.path.join(contents, "Resources")
    parts = [repr([info.get(k) for k in PLIST_KEYS])]
    icons = info.get("CFBundleIcons")
    primary = icons.get("CFBundlePrimaryIcon") if isinstance(icons, dict) else None
    icon_file = text(info.get("CFBundleIconFile"))
    name = (text(info.get("CFBundleIconName"))
            or text(primary.get("CFBundleIconName") if isinstance(primary, dict) else None)
            or (os.path.splitext(icon_file)[0] if icon_file else None))
    stack = None
    car = os.path.join(res, "Assets.car")
    if os.path.isfile(car):
        out = subprocess.run(["assetutil", "-I", car], capture_output=True).stdout
        try:
            head, *entries = json.loads(out)
        except ValueError:
            return None
        parts.append(repr(head.get("Platform")))
        stack = icon_parts(entries, name)
        parts += sorted(json.dumps(without_sizes(e), sort_keys=True)
                        for e in (entries if stack is None else stack))
    if stack is None:
        files = [f for f in glob.glob(glob.escape(res) + "/**", recursive=True)
                 if f.endswith(ICON_FILES) and (f.endswith(".icns") or os.path.dirname(f) == res)]
        if icon_file and icon_file.startswith("/"):
            files.append(root + icon_file + ("" if os.path.splitext(icon_file)[1] else ".icns"))
        for f in sorted(set(files)):
            if os.path.isfile(f):
                with open(f, "rb") as data:
                    parts.append(os.path.basename(f) + hashlib.sha256(data.read()).hexdigest())
    return hashlib.sha256("\n".join(parts).encode()).hexdigest()


def sign_all(root, paths):
    with ThreadPoolExecutor(max(1, (os.cpu_count() or 4) - 2)) as pool:
        return dict(zip(paths, pool.map(lambda p: sign(root, p), paths)))


def read_lines(path):
    with open(path, encoding="utf-8") as f:
        return [json.loads(line) for line in f if line.strip()]


def reusable(records):
    """The records of real, faithful icons whose identifier no other app of the release shares."""
    count = Counter(r["bundleId"] for r in records)
    return [r for r in records if r.get("icon") and not r.get("special") and count[r["bundleId"]] == 1
            and not any(k in r for k in ("error", "variantCheck", "blank"))]


def main():
    command, key = sys.argv[1:3]
    skeleton, icons = f"{PROJECT}/skeletons/{key}/root", f"{PROJECT}/icons/{key}"
    if command == "sign":
        paths = [r["path"] for r in reusable(read_lines(f"{icons}/manifest.jsonl"))]
        signed = {p: s for p, s in sign_all(skeleton, paths).items() if s}
        with open(f"{icons}/signatures.json", "w", encoding="utf-8") as f:
            json.dump(signed, f, indent=0, sort_keys=True)
        print(f"macOS {key}: {len(signed)} of {len(paths)} icons signed")
        return
    export = sys.argv[3]
    if command == "plan":
        major = re.split(r"[.-]", key)[0]
        known = {}
        for f in glob.glob(f"{PROJECT}/icons/*/signatures.json"):
            other = os.path.basename(os.path.dirname(f))
            if re.split(r"[.-]", other)[0] != major or "-on-" in other or "-on-" in key:
                continue
            with open(f, encoding="utf-8") as data:
                signed = json.load(data)
            for r in reusable(read_lines(f"{os.path.dirname(f)}/manifest.jsonl")):
                if r["path"] in signed:
                    known[signed[r["path"]]] = (other, r)
        apps = {}
        for folder, dirs, _ in os.walk(skeleton):
            for d in dirs:
                app = os.path.join(folder, d)
                if d.endswith(".app") and not os.path.islink(app):
                    apps[app[len(skeleton):]] = load_plist(app + "/Contents/Info.plist") or {}
        ids = Counter(text(i.get("CFBundleIdentifier")) for i in apps.values())
        single = [p for p, i in apps.items() if ids[text(i.get("CFBundleIdentifier"))] == 1]
        reused = []
        for path, signature in sign_all(skeleton, single).items() if known else ():
            if signature not in known:
                continue
            other, was = known[signature]
            info = apps[path]
            stem = os.path.basename(path)[:-len(".app")]
            reused.append({**{k: v for k, v in was.items() if k != "origin"}, "path": path,
                           "name": info.get("CFBundleDisplayName", info.get("CFBundleName", stem)),
                           "version": info.get("CFBundleShortVersionString", ""), "reused": other})
        with open(f"{export}/reused.jsonl", "w", encoding="utf-8") as f:
            f.writelines(json.dumps(r, ensure_ascii=False) + "\n" for r in reused)
        with open(f"{export}/skip.txt", "w", encoding="utf-8") as f:
            f.writelines(r["path"] + "\n" for r in reused)
        print(f"macOS {key}: {len(reused)} of {len(apps)} apps have an icon already drawn")
    elif command == "join":
        with open(f"{export}/icons/manifest.jsonl", "a", encoding="utf-8") as f:
            for r in read_lines(f"{export}/reused.jsonl"):
                source = f"{PROJECT}/icons/{r['reused']}"
                for name in [r["icon"], *r.get("variants", {}).values()]:
                    subprocess.run(["cp", "-c", f"{source}/{name}", f"{export}/icons/{name}"], check=True)
                layers = "layers/" + os.path.splitext(r["icon"])[0]
                if os.path.isdir(f"{source}/{layers}"):
                    os.makedirs(f"{export}/icons/layers", exist_ok=True)
                    subprocess.run(["cp", "-Rc", f"{source}/{layers}", f"{export}/icons/{layers}"], check=True)
                f.write(json.dumps(r, ensure_ascii=False) + "\n")
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
