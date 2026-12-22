#!/bin/zsh
# Extract a macOS build's app icons from its restore image, for betas Apple still serves only that
# way (11 betas 4 to 6: no full OTA update, installer gone). Fetches the system's disk image
# (ipsw-fetch.py), extracts from it mounted read-only like any installed system, and deletes it.
# The image is kept if a step fails, so a second run need not fetch it again.
#
# usage: extract-ipsw.sh <versionKey> <ipsw-url>     (a UniversalMac_…_Restore.ipsw)
set -euo pipefail
KEY=$1 URL=$2
HERE=${0:A:h}
DL=${HERE:h}/installers/ipsw-$KEY
[[ $URL == https://updates.cdn-apple.com/* ]] || { echo "not Apple's update CDN: $URL" >&2; exit 1; }

mkdir -p "$DL/mnt"
echo "macOS $KEY: fetching the system image"
python3 -I "$HERE/ipsw-fetch.py" "$URL" "$DL/system.dmg"
trap 'for m in "$DL"/mnt/*(N/); do hdiutil detach "$m" >/dev/null 2>&1 || true; done' EXIT
hdiutil attach -nobrowse -readonly -mountroot "$DL/mnt" "$DL/system.dmg" >/dev/null
ROOTS=("$DL"/mnt/*/System/Library/CoreServices/SystemVersion.plist(N))
[[ ${#ROOTS} == 1 ]] || { echo "expected one system in the image, found ${#ROOTS}" >&2; exit 1; }
"$HERE/from-installed.sh" "${ROOTS[1]%/System/Library/CoreServices/SystemVersion.plist}" "$KEY"
for m in "$DL"/mnt/*(N/); do hdiutil detach "$m" >/dev/null; done
trap - EXIT
rm -rf "$DL"
