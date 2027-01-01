#!/bin/zsh
# Draw the icon of one version of an app that macOS does not come with (Xcode), for a folder of its own.
#
# usage: extract-app.sh <folder> <key> <root> <macos-major>
#   <root>         holds Applications/<App>.app, with at least its Info.plist and icon files; it is left
#                  as it is
#   <macos-major>  the macOS whose look the icon is drawn in: the one of the app's time (10 for all
#                  of Mac OS X)
#
# Writes icons/<folder>/<key> as extract-version.sh does icons/<key>: manifest.jsonl, the icon at full
# size in lossless WebP, its copy without a colour profile (untagged.py), and an Icon Composer icon's looks and layers.
set -euo pipefail
FOLDER=$1 KEY=$2 ROOT=${3:A} MAJOR=$4
HERE=${0:A:h}
PROJECT=${HERE:h}
OUT=$PROJECT/icons/$FOLDER/$KEY
EXPORT=$PROJECT/work/$FOLDER-$KEY
rm -rf "$EXPORT" && mkdir -p "$EXPORT" "${OUT:h}"
trap 'rm -rf "$EXPORT"' EXIT
cp -Rc "$ROOT" "$EXPORT/root"
# macOS badges the versions of Xcode it no longer runs as unable to open, by their build number, and
# would draw the badge into an Icon Composer icon. The copy to draw gets one it does not know.
plutil -replace CFBundleVersion -string 99999 "$EXPORT"/root/Applications/*.app/Contents/Info.plist
lockf -k "$PROJECT/work/drawing.lock" "$HERE/extract-icons" "$EXPORT/root" "$EXPORT/icons" --macos "$MAJOR" \
  > "$EXPORT/manifest.jsonl" 2> "$EXPORT/err" || { cat "$EXPORT/err" >&2; exit 1; }
[[ $(grep -c '"icon":"' "$EXPORT/manifest.jsonl") == 1 ]] || { echo "$FOLDER $KEY: expected one icon" >&2; exit 1; }
mv "$EXPORT/manifest.jsonl" "$EXPORT/icons/"
if (( MAJOR >= 26 )) && grep -q '"source":"iconservices"' "$EXPORT/icons/manifest.jsonl"; then
  "$HERE/extract-layers" "$ROOT" "$EXPORT/icons" --macos "$MAJOR"
fi
node "$PROJECT/web/scripts/to-webp.mjs" "$EXPORT/icons" > /dev/null
python3 -I "$HERE/untagged.py" --root "$ROOT" "$EXPORT/icons" > /dev/null
rm -rf "$OUT" && mv "$EXPORT/icons" "$OUT"
echo "$FOLDER $KEY: $(du -sh "$OUT" | cut -f1)"
