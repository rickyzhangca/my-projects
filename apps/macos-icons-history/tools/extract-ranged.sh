#!/bin/zsh
# Extract a macOS build's app icons from its restore image without downloading it (tried on 11.1
# to 27.3.1): `ipsw` reads just the icon files out of the system's disk image by HTTP
# range, about 2.7 GB of 26. The app cryptex (Safari, from 13 on) is small and fetched whole, and the system's
# own file list, which comes beside its image, is what audit.py checks the result against. The apps
# only recoveryOS has are read too (add-recovery.sh, 1.3 GB more), or they would seem to be gone.
#
# usage: extract-ranged.sh <versionKey> <ipsw-url> [<device>]
#   ipsw-url  a UniversalMac_…_Restore.ipsw; or, for a beta before macOS 13 whose image is not open, the
#             .zip of its full over-the-air update, read whole but kept only as far as needed
#   device    one of the Macs it is for, where it is for new ones alone (default: Mac14,2)
#
# The app files are deleted once the icons are drawn (drop-originals.py); KEEP=1 keeps them.
set -euo pipefail
KEY=$1 URL=$2
HERE=${0:A:h}
PROJECT=${HERE:h}
DL=$PROJECT/installers/ranged-$KEY
WORK=$PROJECT/skeletons/$KEY
DEVICE=${3:-Mac14,2}   # any Mac it is for: they share the system's image
[[ $URL == https://updates.cdn-apple.com/* ]] || { echo "not Apple's update CDN: $URL" >&2; exit 1; }
# As in extract-version.sh.
REGEX='(\.app/Contents/(Info\.plist|Resources|Resources/[^/]*\.(icns|car|tiff?))|CoreTypes\.bundle/Contents/Resources/[^/]*\.icns)$'

mkdir -p "$DL"
fetch() {   # fetch <folder> <what ipsw extracts...>: kept if a later step fails
  [[ -d $DL/$1 ]] && return
  local try
  for try in 1 2 3; do
    rm -rf "$DL/$1.part"
    if ipsw extract --remote "${@:2}" -o "$DL/$1.part" "$URL" > "$DL/$1.log" 2>&1; then
      mv "$DL/$1.part" "$DL/$1"
      return
    fi
    sleep 5
  done
  echo "macOS $KEY: could not read the $1, see $DL/$1.log" >&2
  exit 1
}
echo "macOS $KEY: reading ${URL:t}"
if [[ $URL == *.zip ]]; then
  # (The icon in Image Capture is one that an app points at, see below.)
  rm -rf "$DL/ota" "$DL/files" "$DL/list"
  python3 -I "$PROJECT/../ios-icons-history/tools/ota-apps.py" "$URL" "$DL/ota/system" \
    "$REGEX|Image Capture/Support/Icons/[^/]*\.icns\$" \
    'Firmware/[^/]*[0-9]\.dmg\.mtree$' '(basesystem_patches/x86_64|Restore/)BaseSystem\.dmg$'
  mkdir -p "$DL/files" "$DL/list" "$PROJECT/work"
  mv "$DL/ota/system" "$DL/files/"
  mv "$DL"/ota/system.members/*.mtree "$DL/list/"
  RECOVERY=$PROJECT/work/recovery-$KEY.dmg
  if [[ -f $DL/ota/system.members/BaseSystem.dmg ]]; then   # whole in macOS 11's
    mv "$DL/ota/system.members/BaseSystem.dmg" "$RECOVERY"
  else
    python3 -I "$HERE/bxdiff-full.py" "$DL/ota/system.members/x86_64BaseSystem.dmg" "$RECOVERY"
  fi
fi
fetch list --pattern '^Firmware/.*\.dmg(\.aea)?\.mtree$'
(( ${KEY%%[.-]*} < 13 )) || fetch cryptex --dmg app --device $DEVICE
fetch files --files --ranged --device $DEVICE --pattern "$REGEX"
SYSTEM=("$DL"/files/*(/)) LIST=("$DL"/list/**/*.mtree) CRYPTEX=("$DL"/cryptex/**/*.dmg(N))
(( ${#SYSTEM} == 1 && ${#LIST} == 1 && ${#CRYPTEX} == (${KEY%%[.-]*} < 13 ? 0 : 1) )) ||
  { echo "expected one system and list, and from 13 on a cryptex, in $DL" >&2; exit 1; }

rm -rf "$WORK" && mkdir -p "$WORK/lists"
cp -Rc "$SYSTEM[1]" "$WORK/root"
ipsw img4 im4p extract -o "$DL/list.aar" "$LIST[1]" > /dev/null 2>&1 || cp "$LIST[1]" "$DL/list.aar"
mkdir -p "$DL/mtree" && aa extract -i "$DL/list.aar" -d "$DL/mtree"
python3 -I "$HERE/mtree-paths.py" "$DL/mtree/mtree.txt" "$WORK/lists/system.gz" "$WORK/root" "$REGEX" \
  "$PROJECT/skeletons/${KEY%%[.-]*}"/(links|root)(N[1])

if (( ${#CRYPTEX} )); then
mkdir -p "$DL/mnt"
hdiutil attach -nobrowse -readonly -mountpoint "$DL/mnt" "$CRYPTEX[1]" >/dev/null 2>&1
trap 'hdiutil detach "$DL/mnt" >/dev/null 2>&1 || true' EXIT
(cd "$DL/mnt" && find . -type f) | sed 's|^\./|System/Cryptexes/App/|' > "$WORK/lists/cryptex.txt"
(cd "$DL/mnt" && find . \( -path '*.app/Contents/Info.plist' -o -path '*.app/Contents/Resources/*.icns' \
    -o -path '*.app/Contents/Resources/Assets.car' \) -print0) |
  while IFS= read -r -d '' f; do
    dst="$WORK/root/System/Cryptexes/App/${f#./}"
    mkdir -p "${dst:h}" && cp "$DL/mnt/$f" "$dst"
  done
hdiutil detach "$DL/mnt" >/dev/null 2>&1
trap - EXIT
fi
{ gzcat "$WORK/lists/system.gz"; cat "$WORK"/lists/cryptex.txt(N) /dev/null; } | gzip -9 > "$WORK/all-paths.txt.gz"
rm -rf "$WORK/lists"

# Icon files that apps point at by absolute path elsewhere in the system (macOS 13 has one).
refs() { python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$WORK/icon-refs.txt" }
refs
if [[ -s $WORK/icon-refs.txt ]]; then
  REFS=$(python3 -I -c 'import re, sys; print("|".join(re.escape(l.strip("/\n")) for l in sys.stdin))' < "$WORK/icon-refs.txt")
  fetch refs --files --ranged --device $DEVICE --pattern "^/?($REFS)\$"
  FOUND=("$DL"/refs/*(/))
  cp -Rc "$FOUND[1]/" "$WORK/root/"
  refs
  [[ ! -s $WORK/icon-refs.txt ]] || { echo "macOS $KEY: still without the files in $WORK/icon-refs.txt" >&2; exit 1; }
fi

"$HERE/add-recovery.sh" "$KEY" - "${RECOVERY:-$URL}"   # and draws them all
[[ -z ${RECOVERY:-} ]] || rm -f "$RECOVERY"
rm -rf "$DL"
[[ -n ${KEEP:-} ]] || python3 -I "$HERE/drop-originals.py" "$WORK"
