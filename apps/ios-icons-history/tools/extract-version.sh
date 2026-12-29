#!/bin/zsh
# Extract the app icons of an iOS release from its iPhone restore image.
#
# usage: extract-version.sh <version>                   a version listed in firmware.tsv, or a beta: 27.0-beta1
#                                                       (27.3-rc its release candidate, and
#                                                       27.3-beta2-24C5049f a beta's second build,
#                                                       27.2-duo the iPhone Duo's own)
#        extract-version.sh --from-skeleton <version>   again from skeletons/<version>, no download
#        extract-version.sh --from-skeleton 26.0-on-27  iOS 26's icons in iOS 27's glass, only for the
#                                                       site to compare 27's betas with
#
# How the system is read depends on its age:
#   iOS 1 to 9    encrypted, with a published key (rootfs-key.py): only the files the icons need are
#                 read, by HTTP range (ranged-apps.py). Where that fails, or with WHOLE=1, the whole
#                 firmware is downloaded, checked against its checksum and decrypted
#                 (decrypt-rootfs.py)
#   (a .rar       the same, packed: their betas, on the Internet Archive)
#   iOS 10 to 13  open, but compressed: only the system image is downloaded (ipsw-fetch.py)
#   (a .zip       an over-the-air update, never encrypted, for a beta whose firmware needs a
#                 developer login: only the files the icons need are kept, ota-apps.py)
#   (archive.org  a copy of firmware Apple no longer serves openly, whose checksum there is
#                 Apple's: from iOS 14 read as below, for that server is slow; ipsw cannot
#                 read iOS 13's image so)
#   iOS 14 on     only the files the icons need are read, by HTTP range (ipsw --ranged)
#
# skeletons/<version> keeps those files, so a change to the exporter does not need the firmware
# again; but from iOS 14 on, where Apple still serves it, they are deleted once the icons are checked
# (the Mac's drop-originals.py), as they take many times the icons' space. So is the download, in
# installers/<version>. KEEP=1 keeps both, and a download already there is used instead of fetching it.
# icons/<version> is replaced only by a set that passes check-icons.py.
#
# Needs Xcode's command line tools, ipsw (brew install ipsw) and the workspace's node modules.
set -euo pipefail
HERE=${0:A:h} PROJECT=${0:A:h:h}
MAC=$PROJECT/../macos-icons-history   # its ipsw-fetch.py, extract-layers and to-webp.mjs are used as they are

FETCH=1
[[ ${1:-} == --from-skeleton ]] && { FETCH=; shift; }
VERSION=${1:-}
[[ $VERSION =~ '^[0-9]+(\.[0-9]+)+(-beta[0-9]+(-[0-9A-Za-z]+)?|-rc|-duo|-on-[0-9]+)?$' ]] || { sed -n '4,8s/^# //p' "$0" >&2; exit 1; }
MAJOR=${VERSION%%.*}
[[ $VERSION == *-on-* ]] && MAJOR=${VERSION##*-on-}
SKELETON=$PROJECT/skeletons/${VERSION%-on-*} DL=$PROJECT/installers/$VERSION
WORK=$PROJECT/work/$VERSION OUT=$PROJECT/icons/$VERSION

fail() { echo "iOS $VERSION: $1" >&2; exit 1; }
unmount() { hdiutil detach "$DL/mnt" >/dev/null 2>&1 || true; }

# Copy the icon files out of a disk image into the skeleton being made.
collect_image() {
  mkdir -p "$DL/mnt"
  trap unmount EXIT
  hdiutil attach -nobrowse -readonly -mountpoint "$DL/mnt" "$1" >/dev/null 2>&1 || fail "could not mount $1"
  python3 -I "$HERE/collect-apps.py" "$DL/mnt" "$SKELETON.new"
  unmount
  trap - EXIT
}

# Read an encrypted firmware's apps into $DL/files, without downloading it.
by_range() {
  local key
  rm -rf "$DL/files"
  key=$(python3 -I "$HERE/rootfs-key.py" "$BUILD" "$DEVICE") &&
    python3 -I "$HERE/ranged-apps.py" "$URL" "${key% *}" "${key#* }" "$DL/files" ||
    { echo "  downloading the whole firmware instead" >&2; return 1; }
}

IFS=$'\t' read -r _ BUILD DEVICE SHA URL < <(grep "^$VERSION"$'\t' "$HERE/firmware.tsv") ||
  [[ -z $FETCH ]] || fail "not in firmware.tsv (find-firmware.py makes its line)"
if [[ -n $FETCH ]]; then
  echo "iOS $VERSION ($BUILD, $DEVICE)"
  mkdir -p "$DL"
  rm -rf "$SKELETON.new" && mkdir -p "$SKELETON.new"

  if [[ $URL == *.zip ]]; then
    rm -rf "$DL/files"
    python3 -I "$HERE/ota-apps.py" "$URL" "$DL/files"
    python3 -I "$HERE/collect-apps.py" "$DL/files" "$SKELETON.new"
  elif (( MAJOR < 10 )) && [[ -z ${WHOLE:-} && ! -f $DL/firmware.ipsw ]] && by_range; then
    python3 -I "$HERE/collect-apps.py" "$DL/files" "$SKELETON.new"
  elif (( MAJOR < 10 )); then
    if [[ ! -f $DL/firmware.ipsw ]]; then
      for TRY in {1..20}; do   # the Internet Archive drops connections
        curl -fsSL --speed-limit 1000 --speed-time 60 -C - -o "$DL/firmware.part" "$URL" && break
        (( TRY < 20 )) || fail "could not download the firmware"
        sleep 5
      done
      if [[ $URL == *.rar ]]; then
        bsdtar -xOf "$DL/firmware.part" '*.ipsw' > "$DL/firmware.unpacked"
        mv "$DL/firmware.unpacked" "$DL/firmware.ipsw"
        rm "$DL/firmware.part"
      else
        mv "$DL/firmware.part" "$DL/firmware.ipsw"
      fi
    fi
    # AppleDB has only the SHA-1 of a few.
    [[ $(shasum -a $(( ${#SHA} == 40 ? 1 : 256 )) "$DL/firmware.ipsw" | cut -d' ' -f1) == $SHA ]] || fail "$DL/firmware.ipsw: wrong checksum"
    if [[ ! -f $DL/system.dmg ]]; then
      ROOTFS=$(python3 -I "$HERE/rootfs-key.py" "$BUILD" "$DEVICE")
      unzip -oqj "$DL/firmware.ipsw" "${ROOTFS% *}" -d "$DL"
      python3 -I "$HERE/decrypt-rootfs.py" "$DL/${ROOTFS% *}" "$DL/system.dmg" "${ROOTFS#* }"
      rm "$DL/${ROOTFS% *}"
    fi
    collect_image "$DL/system.dmg"
  elif (( MAJOR < 14 )); then
    python3 -I "$MAC/tools/ipsw-fetch.py" "$URL" "$DL/system.dmg"
    collect_image "$DL/system.dmg"
  else
    # Until iOS 17 a few icons went by other names (family_29@2x.png).
    (( MAJOR < 18 )) && PNG= || PNG="[Ii]con|CalendarMonth"
    if [[ ! -d $DL/files ]]; then
      for TRY in 1 2 3 4 5; do   # the Internet Archive drops connections
        rm -rf "$DL/files.part"
        ipsw extract --remote --files --ranged -o "$DL/files.part" "$URL" --pattern \
          '^/?(Applications|private/var/staged_system_apps|System/Library/CoreServices)/[^/]+\.app/(Info\.plist|Assets\.car|InfoPlist\.loctable|(en|English)\.lproj/InfoPlist\.strings|[^/]*('"$PNG"')[^/]*\.png)$' \
          > "$DL/files.log" 2>&1 && break
        (( TRY < 5 )) || fail "could not read the firmware, see $DL/files.log"
        sleep 5
      done
      mv "$DL/files.part" "$DL/files"
    fi
    SYSTEMS=("$DL"/files/*(/))   # one folder, named after the build and the device
    [[ ${#SYSTEMS} == 1 ]] || fail "expected one system in $DL/files, found ${#SYSTEMS}"
    python3 -I "$HERE/collect-apps.py" "${SYSTEMS[1]}" "$SKELETON.new"
  fi
  "$HERE/other-models.sh" "$VERSION" "$SKELETON.new"
  rm -rf "$SKELETON" && mv "$SKELETON.new" "$SKELETON"
fi
[[ -d $SKELETON/Applications ]] || fail "no skeleton at $SKELETON"

if [[ ! $HERE/extract-icons -nt $HERE/extract-icons.m || ! $HERE/extract-icons -nt $HERE/calendar-date.h ]]; then
  clang -fobjc-arc -O2 -Wall -framework AppKit -lz -o "$HERE/extract-icons" "$HERE/extract-icons.m"
fi
rm -rf "$WORK" && mkdir -p "$WORK"
"$HERE/extract-icons" "$SKELETON" "$WORK" --ios "${${VERSION:#*-on-*}:-$MAJOR}" > "$WORK/manifest.jsonl"
python3 -I "$HERE/check-icons.py" "$WORK/manifest.jsonl" ${${(M)VERSION:#*-beta*}:+--beta} \
  ${${(M)DEVICE:#iPad*}:+--ipad} | tee "$WORK/check.txt" ||
  fail "check failed; icons/$VERSION left as it was, see $WORK"
"$HERE/extract-icons" --sheet "$WORK" < "$WORK/manifest.jsonl"
# The layers of the Icon Composer icons, which iOS has had since 26.
if (( MAJOR >= 26 )) && [[ $VERSION != *-on-* ]]; then
  LAYERS=$MAC/tools/extract-layers
  if [[ ! $LAYERS -nt $LAYERS.m ]]; then
    clang -fobjc-arc -O2 -Wall -framework AppKit -o "$LAYERS" "$LAYERS.m"
  fi
  "$LAYERS" "$SKELETON" "$WORK" --ios "$MAJOR" || echo "iOS $VERSION: some icons have no layers" >&2
fi
node "$MAC/web/scripts/to-webp.mjs" "$WORK" >/dev/null
mkdir -p "${OUT:h}" && rm -rf "$OUT" && mv "$WORK" "$OUT"
if [[ -n $FETCH && -z ${KEEP:-} ]]; then
  rm -rf "$DL"
  if (( MAJOR >= 14 )) && [[ $URL == https://updates.cdn-apple.com/* ]]; then
    python3 -I "$MAC/tools/drop-originals.py" "$SKELETON"
  fi
fi
echo "  -> $OUT (then: pnpm --filter ios-icons-history data)"
