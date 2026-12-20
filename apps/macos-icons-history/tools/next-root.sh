#!/bin/zsh
# Build the skeleton of a NeXT-era release (Rhapsody DR1/DR2, Mac OS X Server 1.0, Developer
# Previews 1–2): its apps are NeXT-style bundles (Foo.app/Resources/Info-*.plist naming a TIFF or
# icns icon) that web/scripts/rhapsody-icons.mjs exports.
#
# usage: next-root.sh <disc-folder> <key> "<release label>"
#   disc-folder: the disc's files, copied off its UFS partition by tools/ufs-read.py
#
# The disc is itself the base system (its apps are installed as they are); the packages on it
# (Packages/*.pkg holding <name>.pax.gz, .tar.Z or .tar.gz) add the rest. Only app plists and
# images are taken. Receipts (records of what was installed) are skipped.
set -euo pipefail
export LC_ALL=en_US.UTF-8

DISC=${1:A}
KEY=$2
LABEL=$3
PROJECT=${0:A:h:h}
WORK=$PROJECT/skeletons/$KEY
chmod -R u+w "$WORK" 2>/dev/null || true
rm -rf "$WORK" && mkdir -p "$WORK/root"

# What an icon needs from a NeXT- or Mac OS X-style app bundle.
# (DP2 used an interim layout: Foo.app/Support Files/Info-macosx.plist and Support Files/Resources.)
keep='\.app/(Contents/|Support Files/)?(Resources/)?([^/]+\.lproj/|Non-localized Resources/)?(Info[^/]*\.plist|[^/]+\.(tiff?|icns))$'

# 1. The disc's own apps (not the packages' contents or receipts).
(cd "$DISC" && find . -type f | grep -E "$keep" | grep -vE '/(Packages|Receipts|Installation)/' | sed 's|^\./||') > "$WORK/disc.txt"
(cd "$DISC" && cpio -pdm "$WORK/root" < "$WORK/disc.txt" 2>/dev/null)
echo "  disc: $(grep -c . "$WORK/disc.txt") files"

# 2. Each package archive.
find "$DISC" -type f \( -name '*.pax.gz' -o -name '*.tar.Z' -o -name '*.tar.gz' -o -name '*.pax' \) |
  grep -v '/Receipts/' | sort | while read -r a; do
  bsdtar -tf "$a" 2>/dev/null | grep -aE "$keep" > "$WORK/list.txt" || true
  if [[ -s $WORK/list.txt ]]; then
    bsdtar -xf "$a" -C "$WORK/root" -T "$WORK/list.txt" 2>/dev/null || true
    echo "  ${a:t}: $(grep -c . "$WORK/list.txt") files"
  fi
done
rm -f "$WORK/list.txt" "$WORK/disc.txt"
chmod -R u+w "$WORK/root"

# 3. Apps with no Info plist (Workspace and loginwindow in DP1) name their icon inside their
#    executable: take it from its __ICON segment (tools/macho-icon.py) as Resources/__ICON_app.tiff.
find "$WORK/root" -name '*.app' -type d -prune | while read -r app; do
  find "$app" -maxdepth 3 -name 'Info*.plist' | grep -q . && continue
  rel=${app#$WORK/root/}; exe="$rel/${${app:t}%.app}"
  tmp=$(mktemp -d); found=""
  if [[ -f $DISC/$exe ]]; then found=$DISC/$exe; else
    find "$DISC" -type f \( -name '*.pax.gz' -o -name '*.tar.Z' -o -name '*.tar.gz' \) | grep -v '/Receipts/' |
      while read -r a; do bsdtar -xf "$a" -C "$tmp" "./$exe" "$exe" 2>/dev/null || true; done
    [[ -f $tmp/$exe ]] && found=$tmp/$exe
  fi
  if [[ -n $found ]] && mkdir -p "$app/Resources" && python3 -I "${0:A:h}/macho-icon.py" "$found" "$app/Resources/__ICON_app.tiff"; then
    echo "  ${app:t}: icon from its executable"
  fi
  rm -rf "$tmp"
done

SV=$(find "$DISC" -name software_version -path '*CoreServices*' | head -1)
[[ -n $SV ]] || SV=$(find "$DISC" -name software_version | head -1)
echo "  system: $LABEL ($(tail -1 "$SV" | awk '{print $NF}'))" | tee "$WORK/system-version.txt"
echo "  skeleton: $(du -sh "$WORK" | cut -f1)"
