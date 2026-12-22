#!/bin/zsh
# Build the skeleton for a release from an installed system (a mounted disk of a Mac or virtual
# machine that runs it) rather than from its installer, then export like the rest. For releases
# whose install discs are not at hand (10.5 Leopard: a 10.5.8 virtual machine disk).
#
# usage: from-installed.sh <system-root> <versionKey>
#
# An installed system is someone's copy: apps they added, files changed since. So every app bundle
# the skeleton takes from it must pass Apple's code signature check where it stands (verify-apps.py,
# as for installers from outside Apple); a bundle whose signature does not hold stops the run. Apps
# of other companies are skipped by the export as everywhere. Users' folders are left out.
# Nothing on the system is run or changed: it is read only.
set -euo pipefail
SRC=${1:A}
KEY=$2
HERE=${0:A:h}
PROJECT=${HERE:h}
WORK=$PROJECT/skeletons/$KEY
SV=$SRC/System/Library/CoreServices/SystemVersion.plist
[[ -f $SV ]] || { echo "no system at $SRC" >&2; exit 1; }

chmod -R u+w "$WORK" 2>/dev/null || true
rm -rf "$WORK" && mkdir -p "$WORK/root" "$WORK/lists"
TMP=$(mktemp -d "$PROJECT/work/installed-$KEY.XXXX")
trap 'rm -rf "$TMP"' EXIT

# 1. Every path of the system (as the installer path lists record them), but not the users' own.
echo "macOS $KEY: listing $SRC"
PRUNE=( \( -path ./Users -o -path ./Volumes -o -path ./dev -o -path ./private/var -o -path ./Network
         -o -path ./.Spotlight-V100 -o -path ./.fseventsd -o -path ./.Trashes -o -path ./cores
         -o -path ./private/tmp \) -prune -o )
(cd "$SRC" && { find . $PRUNE -type d -print | sed 's|$|/|'; find . $PRUNE ! -type d -print; } 2>/dev/null) |
  sed -e 's|^\./||' -e '/^\.\/$/d' -e '/^$/d' | sort |
  gzip > "$WORK/all-paths.txt.gz"
echo "  $(gzcat "$WORK/all-paths.txt.gz" | wc -l | tr -d ' ') paths"

# 2. The files an icon needs: the same patterns as extract-legacy.sh (* also matches "/").
PATTERNS=(
  '*.app/Contents/Info.plist' '*.app/Contents/Info-macos.plist'
  '*.app/Contents/Resources'  # where it is a symlink into the host app
  '*.app/Contents/Resources/*.icns' '*.app/Contents/Resources/*.car'
  '*.app/Contents/Resources/*.tif' '*.app/Contents/Resources/*.tiff'
  '*CoreTypes.bundle/Contents/Resources/*.icns'
  '*.wdgt/Info.plist' '*.wdgt/Icon.png' '*.wdgt/Icon@2x.png' '*.wdgt/Icon.icns'
  '*Dock.app/Contents/Resources/trash*.png'
  '*.app/Contents/Resources/*.rsrc'
)
python3 -I - "$WORK/all-paths.txt.gz" "$TMP/take.txt" "${PATTERNS[@]}" <<'EOF'
import fnmatch, gzip, re, sys
lst, out, pats = sys.argv[1], sys.argv[2], sys.argv[3:]
rx = re.compile("|".join(fnmatch.translate(p) for p in pats))
with gzip.open(lst, "rt", errors="surrogateescape") as f, open(out, "w", errors="surrogateescape") as o:
    o.writelines(l for l in f if not l.endswith("/\n") and rx.match(l.rstrip("\n")))
EOF
copy_list() {  # copy_list <list>: these paths, from the system into the skeleton
  (cd "$SRC" && tr '\n' '\0' < "$1" | cpio -0 -pdm --quiet "$WORK/root" 2>/dev/null) || true
}
copy_list "$TMP/take.txt"
echo "  $(wc -l < "$TMP/take.txt" | tr -d ' ') icon files"

# 3. Icon files referenced by absolute path elsewhere in the system.
for round in 1 2 3 4; do
  python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$TMP/icon-refs.txt"
  [[ -s $TMP/icon-refs.txt ]] || break
  cmp -s "$TMP/icon-refs.txt" "$TMP/icon-refs.prev" && break
  cp "$TMP/icon-refs.txt" "$TMP/icon-refs.prev"
  copy_list "$TMP/icon-refs.txt"
done
python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$TMP/icon-refs.txt"

# 4. Every bundle the skeleton uses must be Apple's, unchanged, where it stands on the system.
python3 -I "$HERE/verify-apps.py" "$SRC" "$WORK/root" | tee "$WORK/codesign.txt"
grep -q '^FAILED 0$' "$WORK/codesign.txt" || { echo "code signature check failed" >&2; exit 1; }

python3 -I "$HERE/rsrc-icons.py" "$WORK/root"
echo "  system: $(plutil -extract ProductVersion raw "$SV") ($(plutil -extract ProductBuildVersion raw "$SV"))" |
  tee "$WORK/system-version.txt"
echo "  skeleton: $(du -sh "$WORK" | cut -f1)"
"$HERE/extract-version.sh" --from-skeleton "$KEY"
