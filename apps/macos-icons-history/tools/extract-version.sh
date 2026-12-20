#!/bin/zsh
# Extract every first-party app icon from a macOS full installer (macOS 11+ layout).
#
# usage: extract-version.sh "<Install macOS X.app>" <versionKey>
#        extract-version.sh <SharedSupport.dmg> <versionKey>
#        extract-version.sh --from-skeleton <versionKey>   (re-run from skeletons/<key>, no installer)
#
# Streams the installer's payload (pbz*-compressed Apple Archive chunks inside the update zip
# inside SharedSupport.dmg) and unpacks only each app's Info.plist, .icns and Assets.car, so the
# whole system never lands on disk. Hard links (payloadv2/links.txt) and the app cryptex (Safari)
# are restored too. extract-icons then exports every Apple app's icon from that skeleton, and
# audit.py checks the result against the installer's full file list before it replaces icons/<key>.
set -euo pipefail

INSTALLER=$1
KEY=$2
HERE=${0:A:h}
PROJECT=${HERE:h}
# The skeleton (Info.plists + icon files, a few hundred MB) is kept for good, so a later change to
# the exporter never needs the installer again.
WORK=$PROJECT/skeletons/$KEY
OUT=$PROJECT/icons/$KEY

if [[ $INSTALLER == --from-skeleton ]]; then
  [[ -d $WORK/root && -f $WORK/all-paths.txt.gz ]] || { echo "no skeleton at $WORK" >&2; exit 1; }
  echo "macOS $KEY: exporting from the kept skeleton"
else
# Either an "Install macOS X.app" or its SharedSupport.dmg on its own (what we keep for 11–13,
# taken out of Apple's InstallAssistant.pkg).
if [[ $INSTALLER == *.dmg ]]; then DMG=$INSTALLER; else DMG="$INSTALLER/Contents/SharedSupport/SharedSupport.dmg"; fi
[[ -f $DMG ]] || { echo "no SharedSupport.dmg in $INSTALLER" >&2; exit 1; }

MNT=$(mktemp -d /tmp/shared-support.XXXX)
hdiutil attach -nobrowse -readonly -mountpoint "$MNT" "$DMG" >/dev/null 2>&1
trap 'hdiutil detach "$MNT" >/dev/null 2>&1 || true' EXIT

ZIP=$(ls "$MNT"/com_apple_MobileAsset_MacSoftwareUpdate/*.zip | head -1)
CHUNKS=($(unzip -Z1 "$ZIP" | grep -E '^AssetData/payloadv2/payload\.[0-9]+$' | sort))
echo "macOS $KEY: ${#CHUNKS} payload chunks in ${ZIP:t}"

rm -rf "$WORK" && mkdir -p "$WORK/root" "$WORK/lists"
# Only what an icon needs: each bundle's Info.plist and its Resources-level .icns / Assets.car.
# Plus .tiff icons (a few input methods) and the system icon library some apps point into.
# Contents/Resources itself too: some helper apps make it a symlink into their host app.
REGEX='(\.app/Contents/(Info\.plist|Resources|Resources/[^/]*\.(icns|car|tiff?))|CoreTypes\.bundle/Contents/Resources/[^/]*\.icns)$'

# Hard links are not in the archive under their own path: pull their sources in the same pass.
unzip -p "$ZIP" AssetData/payloadv2/links.txt > "$WORK/links.txt"
python3 -I "$HERE/links.py" plan "$WORK/links.txt" "$REGEX" "$WORK/link-sources.txt" "$WORK/link-pairs.tsv"

# Decoded Apple Archive stream of one payload chunk. pbzx (xz chunks, up to macOS 26) needs our
# decoder; newer pbz* streams (pbzm in 27) aa reads itself.
chunk() {
  if [[ $(unzip -p "$ZIP" "$1" | head -c 4) == pbzx ]]; then
    unzip -p "$ZIP" "$1" | python3 -I "$HERE/pbzx.py"
  else
    unzip -p "$ZIP" "$1"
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
if unzip -Z1 "$ZIP" AssetData/payloadv2/image_patches/cryptex-app >/dev/null 2>&1; then
  echo "  patching app cryptex (Safari)"
  unzip -p "$ZIP" AssetData/payloadv2/image_patches/cryptex-app > "$WORK/cryptex-app"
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
hdiutil detach "$MNT" >/dev/null 2>&1 || true
fi

# Exporting registers the skeleton's apps with LaunchServices and edits their plists (stub
# executables, bundle ids), so export from a scratch copy and keep the skeleton pristine.
EXPORT=$PROJECT/work/$KEY
rm -rf "$EXPORT" && mkdir -p "$EXPORT" && cp -Rc "$WORK/root" "$EXPORT/root"
rm -rf "$EXPORT/icons"
if ! "$HERE/extract-icons" "$EXPORT/root" "$EXPORT/icons" > "$EXPORT/manifest.jsonl" 2> "$EXPORT/extract.err"; then
  echo "macOS $KEY: extract-icons failed; icons/$KEY left unchanged, details in $EXPORT/extract.err" >&2
  exit 1
fi
if ! python3 -I "$HERE/audit.py" "$WORK/all-paths.txt.gz" "$WORK/root" "$EXPORT/manifest.jsonl" | tee "$EXPORT/audit.txt"; then
  echo "macOS $KEY: audit failed; icons/$KEY left unchanged, details in $EXPORT/audit.txt" >&2
  exit 1
fi

rm -rf "$OUT" && mv "$EXPORT/icons" "$OUT" && mv "$EXPORT/manifest.jsonl" "$OUT/manifest.jsonl"
cp "$EXPORT/audit.txt" "$OUT/audit.txt"
# Full native size, lossless (pixel-identical, verified) WebP.
python3 -I "$HERE/special-icons.py" "$WORK/root" "$OUT"   # the Trash and other non-app icons
node "$PROJECT/web/scripts/to-webp.mjs" "$OUT"
rm -rf "$EXPORT"
echo "macOS $KEY: $(grep -c '"icon":"' "$OUT/manifest.jsonl") icons from $(wc -l < "$OUT/manifest.jsonl" | tr -d ' ') apps -> $OUT"
