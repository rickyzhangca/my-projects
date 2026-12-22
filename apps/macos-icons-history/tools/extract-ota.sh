#!/bin/zsh
# Extract a macOS build's app icons from its full OTA update (betas and point releases, which
# have no full installer of their own): fetch only what extraction needs, extract, and delete it.
#
# usage: extract-ota.sh <versionKey> <ota-url> [<aea-key>]
#   ota-url   the full update for Apple silicon (no prerequisite build), on updates.cdn-apple.com:
#             a .zip, read in place by HTTP range (ota-fetch.py), or an encrypted .aea, which
#             is downloaded whole and decrypted with its key (base64; AppleDB lists them)
#
# Needs ipsw (brew install ipsw) for .aea updates and the app cryptex.
set -euo pipefail
KEY=$1 URL=$2 AEA_KEY=${3:-}
HERE=${0:A:h}
PROJECT=${HERE:h}
[[ $URL == https://updates.cdn-apple.com/* ]] || { echo "not Apple's update CDN: $URL" >&2; exit 1; }
DL=$PROJECT/installers/ota-$KEY
trap 'rm -rf "$DL"' EXIT
mkdir -p "$DL"

if [[ $URL == *.aea ]]; then
  [[ -n $AEA_KEY ]] || { echo "an .aea update needs its key" >&2; exit 1; }
  echo "macOS $KEY: downloading the encrypted update"
  curl -fsS --retry 5 -C - -o "$DL/update.aea" "$URL"
  # Decrypting yields a streamed Apple Archive that aa can't list; ipsw pulls the members out.
  ipsw ota extract "$DL/update.aea" --key-val "$AEA_KEY" -o "$DL/x" \
    -p '^AssetData/payloadv2/(payload\.[0-9]+|links\.txt|image_patches/cryptex-app)$' >/dev/null
  rm -f "$DL/update.aea"
  ASSET=$(dirname "$(dirname "$(find "$DL/x" -path '*/AssetData/payloadv2/links.txt' | head -1)")")
  mkdir -p "$DL/m" && mv "$ASSET" "$DL/m/AssetData"
else
  echo "macOS $KEY: fetching the update's payload"
  python3 -I "$HERE/ota-fetch.py" "$URL" "$DL/m"
fi
"$HERE/extract-version.sh" "$DL/m" "$KEY"
