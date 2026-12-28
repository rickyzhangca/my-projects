#!/bin/zsh
# Extract every first-party app icon from a macOS full installer (macOS 11+ layout).
#
# usage: extract-version.sh "<Install macOS X.app>" <versionKey>
#        extract-version.sh <SharedSupport.dmg> <versionKey>
#        extract-version.sh <folder> <versionKey>   (an OTA update's members, as ota-fetch.py
#                                                    leaves them: <folder>/AssetData/payloadv2/...)
#        extract-version.sh --from-skeleton <versionKey> [<render>]
#            (re-run from skeletons/<key>, no installer; <render> is a folder holding the icons/ and
#             manifest.jsonl that extract-icons wrote elsewhere)
#
# An icon the same as in a release of that major already drawn is not drawn again but copied from
# there (reuse.py): most are, and drawing takes minutes. --from-skeleton draws every icon, as after a
# change to extract-icons, unless REUSE=1; REUSE=0 draws every one of a new release too.
#
# IconServices draws Icon Composer icons (macOS 26 on) in the running system's own style: macOS 27
# lights macOS 26's glass from above instead of at 45 degrees. On macOS 27, extract-icons asks it
# for macOS 26's glass; the result was checked against icons drawn by macOS 26 itself in a virtual
# machine (which is what <render> is for). "26-on-27" is macOS 26's icons in 27's glass, only for
# the site to compare 27's betas with.
#
# Streams the installer's payload (pbz*-compressed Apple Archive chunks inside the update zip
# inside SharedSupport.dmg) and unpacks only each app's Info.plist, .icns and Assets.car, so the
# whole system never lands on disk. Hard links (payloadv2/links.txt) and the app cryptex (Safari)
# are restored too. extract-icons then exports every Apple app's icon from that skeleton, and
# audit.py checks the result against the installer's full file list before it replaces icons/<key>.
set -euo pipefail

INSTALLER=$1
KEY=$2
RENDER=${3:-}
HERE=${0:A:h}
PROJECT=${HERE:h}
# The skeleton (Info.plists + icon files, a few hundred MB) is kept, so a later change to the
# exporter does not need the installer again. From macOS 14 on, delete it with drop-originals.py once
# the icons are checked (and add-recovery.sh has run): Apple still serves those.
WORK=$PROJECT/skeletons/$KEY
OUT=$PROJECT/icons/$KEY
GLASS=${KEY##*-on-} GLASS=${GLASS%%[.-]*}   # the major version whose glass the icons are drawn in

REUSE=${REUSE:-$([[ $INSTALLER == --from-skeleton ]] && echo 0 || echo 1)}

if [[ $INSTALLER == --from-skeleton ]]; then
  [[ -d $WORK/root && -f $WORK/all-paths.txt.gz ]] || { echo "no skeleton at $WORK" >&2; exit 1; }
  echo "macOS $KEY: exporting from the kept skeleton"
else
# The update's members: in the zip inside SharedSupport.dmg ("Install macOS X.app", or the dmg on
# its own as we keep it for 11–13, taken out of Apple's InstallAssistant.pkg), or in a folder
# (betas, from their OTA update: ota-fetch.py).
if [[ -d $INSTALLER/AssetData ]]; then
  ZIP=
  members() { (cd "$INSTALLER" && find AssetData -type f) }
  member() { cat "$INSTALLER/$1" }
  FROM=${INSTALLER:t}
else
  if [[ $INSTALLER == *.dmg ]]; then DMG=$INSTALLER; else DMG="$INSTALLER/Contents/SharedSupport/SharedSupport.dmg"; fi
  [[ -f $DMG ]] || { echo "no SharedSupport.dmg in $INSTALLER" >&2; exit 1; }
  MNT=$(mktemp -d /tmp/shared-support.XXXX)
  hdiutil attach -nobrowse -readonly -mountpoint "$MNT" "$DMG" >/dev/null 2>&1
  trap 'hdiutil detach "$MNT" >/dev/null 2>&1 || true' EXIT
  ZIP=$(ls "$MNT"/com_apple_MobileAsset_MacSoftwareUpdate/*.zip | head -1)
  members() { unzip -Z1 "$ZIP" }
  member() { unzip -p "$ZIP" "$1" }
  FROM=${ZIP:t}
fi
CHUNKS=($(members | grep -E '^AssetData/payloadv2/payload\.[0-9]+$' | sort))
echo "macOS $KEY: ${#CHUNKS} payload chunks in $FROM"

rm -rf "$WORK" && mkdir -p "$WORK/root" "$WORK/lists"
# Only what an icon needs: each bundle's Info.plist and its Resources-level .icns / Assets.car.
# Plus .tiff icons (a few input methods) and the system icon library some apps point into.
# Contents/Resources itself too: some helper apps make it a symlink into their host app.
REGEX='(\.app/Contents/(Info\.plist|Resources|Resources/[^/]*\.(icns|car|tiff?))|CoreTypes\.bundle/Contents/Resources/[^/]*\.icns)$'

# Hard links are not in the archive under their own path: pull their sources in the same pass.
member AssetData/payloadv2/links.txt > "$WORK/links.txt"
python3 -I "$HERE/links.py" plan "$WORK/links.txt" "$REGEX" "$WORK/link-sources.txt" "$WORK/link-pairs.tsv"

# Decoded Apple Archive stream of one payload chunk. pbzx (xz chunks, up to macOS 26) needs our
# decoder; newer pbz* streams (pbzm in 27) aa reads itself.
chunk() {
  if [[ $(member "$1" | head -c 4) == pbzx ]]; then
    member "$1" | python3 -I "$HERE/pbzx.py"
  else
    member "$1"
  fi
}

# Each chunk decodes to a standalone Apple Archive, so extract them one by one, listing every
# entry on the way for the audit.
for c in $CHUNKS; do
  print -n "\r  streaming ${c:t} "
  chunk "$c" | tee >(aa list > "$WORK/lists/${c:e}.txt") |
    aa extract -d "$WORK/root" -include-regex "$REGEX" -include-path-list "$WORK/link-sources.txt"
done
echo
python3 -I "$HERE/links.py" apply "$WORK/link-pairs.tsv" "$WORK/root"

# Safari (and a few helpers) ship in the app cryptex, a RIDIFF10 patch against an empty image.
# ipsw (brew install ipsw) applies it; we then copy just the icon files out of the result.
: > "$WORK/lists/cryptex-app.txt"
if members | grep -qx AssetData/payloadv2/image_patches/cryptex-app; then
  echo "  patching app cryptex (Safari)"
  member AssetData/payloadv2/image_patches/cryptex-app > "$WORK/cryptex-app"
  (cd "$WORK" && ipsw ota patch rsr --cryptex cryptex-app >/dev/null)
  CX=$(mktemp -d /tmp/cryptex-app.XXXX)
  hdiutil attach -nobrowse -readonly -mountpoint "$CX" "$WORK/cryptex-app.dmg" >/dev/null 2>&1
  (cd "$CX" && find . -type f) | sed 's|^\./|System/Cryptexes/App/|' > "$WORK/lists/cryptex-app.txt"
  (cd "$CX" && find . \( -path '*.app/Contents/Info.plist' -o -path '*.app/Contents/Resources/*.icns' \
      -o -path '*.app/Contents/Resources/Assets.car' \) -print0) |
    while IFS= read -r -d '' f; do
      dst="$WORK/root/System/Cryptexes/App/${f#./}"
      mkdir -p "${dst:h}" && cp "$CX/$f" "$dst"
    done
  hdiutil detach "$CX" >/dev/null 2>&1 || true
  rm -f "$WORK/cryptex-app" "$WORK/cryptex-app.dmg"
fi

# Everything the installed system contains: archive entries, hard-link paths, cryptex files.
{ cat "$WORK"/lists/*.txt; python3 -I "$HERE/links.py" dests "$WORK/links.txt"; } | gzip -9 > "$WORK/all-paths.txt.gz"
rm -rf "$WORK/lists"

# Second pass, only when needed: icon files that apps point at by absolute path elsewhere in the
# system (e.g. Image Capture's shared module.icns).
python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$WORK/icon-refs.txt"
if [[ -s $WORK/icon-refs.txt ]]; then
  for c in $CHUNKS; do
    print -n "\r  fetching referenced icons from ${c:t} "
    chunk "$c" | aa extract -d "$WORK/root" -include-path-list "$WORK/icon-refs.txt"
  done
  echo
  python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$WORK/icon-refs.txt"
fi
if [[ -n $ZIP ]]; then hdiutil detach "$MNT" >/dev/null 2>&1 || true; fi
fi

# Exporting registers the skeleton's apps with LaunchServices and edits their plists (stub
# executables, bundle ids), so export from a scratch copy and keep the skeleton pristine.
EXPORT=$PROJECT/work/$KEY
rm -rf "$EXPORT" && mkdir -p "$EXPORT" && cp -Rc "$WORK/root" "$EXPORT/root"
rm -rf "$EXPORT/icons"
: > "$EXPORT/skip.txt" > "$EXPORT/reused.jsonl"
[[ $REUSE == 0 || -n $RENDER ]] || python3 -I "$HERE/reuse.py" plan "$KEY" "$EXPORT"
# One release is drawn at a time, however many are being extracted: LaunchServices knows them all.
if [[ -n $RENDER ]]; then
  cp -Rc "$RENDER/icons" "$RENDER/manifest.jsonl" "$EXPORT/"
elif ! lockf -k "$PROJECT/work/drawing.lock" "$HERE/extract-icons" "$EXPORT/root" "$EXPORT/icons" --macos "$GLASS" --skip "$EXPORT/skip.txt" > "$EXPORT/manifest.jsonl" 2> "$EXPORT/extract.err"; then
  echo "macOS $KEY: extract-icons failed; icons/$KEY left unchanged, details in $EXPORT/extract.err" >&2
  exit 1
fi
cat "$EXPORT/manifest.jsonl" "$EXPORT/reused.jsonl" > "$EXPORT/all.jsonl"
if ! python3 -I "$HERE/audit.py" "$WORK/all-paths.txt.gz" "$WORK/root" "$EXPORT/all.jsonl" | tee "$EXPORT/audit.txt"; then
  echo "macOS $KEY: audit failed; icons/$KEY left unchanged, details in $EXPORT/audit.txt" >&2
  exit 1
fi

NEW=$EXPORT/icons
mv "$EXPORT/manifest.jsonl" "$EXPORT/audit.txt" "$NEW/"
# The layers of the Icon Composer icons, which macOS has had since 26.
if (( ${KEY%%[.-]*} >= 26 )); then
  "$HERE/extract-layers" "$WORK/root" "$NEW" --macos "${KEY%%[.-]*}" ||
    echo "macOS $KEY: some icons have no layers" >&2
fi
# Full native size, lossless (pixel-identical, verified) WebP.
node "$PROJECT/web/scripts/to-webp.mjs" "$NEW"
python3 -I "$HERE/reuse.py" join "$KEY" "$EXPORT"
python3 -I "$HERE/special-icons.py" "$WORK/root" "$NEW"   # the Trash and other non-app icons
node "$PROJECT/web/scripts/to-webp.mjs" "$NEW" > /dev/null
rm -rf "$OUT" && mv "$NEW" "$OUT"
rm -rf "$EXPORT"
# Icons drawn elsewhere (<render>) differ from this Mac's by a hair, so none are copied from there.
[[ -n $RENDER ]] || python3 -I "$HERE/reuse.py" sign "$KEY"
python3 -I "$HERE/untagged.py" "$KEY"
echo "macOS $KEY: $(grep -c '"icon":"' "$OUT/manifest.jsonl") icons from $(wc -l < "$OUT/manifest.jsonl" | tr -d ' ') apps -> $OUT"
