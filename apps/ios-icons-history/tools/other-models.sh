#!/bin/zsh
# Add the apps that only other iPhones have to a release's skeleton, from their own firmware. A few
# apps go with the hardware: from 27, DockKit (not on the iPhone 18s) and Pencil Pairing (only on the
# iPhone Duo), and in iOS 8.2 to 9.3.5 Watch and Activity (not on the iPhone 4s). Each release's, and
# the iPhone each is read from, are in other-models.tsv: a line find-firmware.py prints, and the
# app's folder ("-" for a checksum AppleDB does not have). extract-version.sh runs this.
#
# A .zip is an over-the-air update of the whole system, as the firmware of iOS 8 and 9 is encrypted.
# Where none is open for a beta its line names the build of another whose app has the same icon and
# name, by the checksums in the lists of files (pre.bom, post.bom) of the updates from or to the beta.
#
# usage: other-models.sh <version> [<skeleton root>]     (default: skeletons/<version>; then
#                                                         extract-version.sh --from-skeleton <version>)
set -euo pipefail
HERE=${0:A:h}
VERSION=$1 SKELETON=${2:-${0:A:h:h}/skeletons/$1}
TMP=${0:A:h:h}/installers/other-models-$VERSION
[[ -d $SKELETON/Applications ]] || { echo "no skeleton at $SKELETON" >&2; exit 1; }
trap 'rm -rf "$TMP"' EXIT
{ grep "^$VERSION"$'\t' "$HERE/other-models.tsv" || true; } | while IFS=$'\t' read -r _ BUILD DEVICE _ URL APP; do
  rm -rf "$TMP" && mkdir -p "$TMP"
  if [[ $URL == *.zip ]]; then
    python3 -I "$HERE/ota-apps.py" --app "$APP" "$URL" "$TMP/files/$DEVICE" < /dev/null
  else
    ipsw extract --remote --files --ranged -o "$TMP/files" "$URL" --pattern \
      "^/?(Applications|private/var/staged_system_apps|System/Library/CoreServices)/${APP//./\\.}/(Info\\.plist|Assets\\.car|InfoPlist\\.loctable|(en|English)\\.lproj/InfoPlist\\.strings|[^/]*[Ii]con[^/]*\\.png)\$" \
      < /dev/null > "$TMP/log" 2>&1 || { cat "$TMP/log" >&2; exit 1; }
  fi
  FOUND=("$TMP"/files/*/**/$APP(N/))
  [[ ${#FOUND} == 1 && -f ${FOUND[1]}/Info.plist && ( $URL == *.zip || -f ${FOUND[1]}/Assets.car ) ]] || { echo "iOS $VERSION: no $APP for $DEVICE" >&2; exit 1; }
  ROOTS=("$TMP"/files/*(/))
  echo "  $APP from the $DEVICE ($BUILD)"
  python3 -I "$HERE/collect-apps.py" "${ROOTS[1]}" "$SKELETON" > /dev/null
done
