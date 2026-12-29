#!/bin/zsh
# Build the skeleton of a release reached by a software update (a combo updater for 10.2–10.4),
# by laying the update's files over the skeleton of the release it updates, then export.
#
# usage: apply-update.sh <update.dmg|folder> <base-key> <new-key>
#   a folder holds an update's packages as Software Update downloads them, with no disk image
#   e.g. apply-update.sh MacOSXUpdateCombo10.3.9.dmg 10.3-7 10.3-9
#
# An updater carries only the files it changes, so an app it touches may come with a new
# Info.plist but not its (unchanged) icon: the base skeleton supplies the rest, as on a real Mac.
# Leopard's updaters up to 10.5.7 were never signed: MD5=<the disk image's checksum, as AppleDB lists
# it> takes one that has no signature at all, if the image is the one listed.
#
# Every path the update installs is added to the base's list, so the audit covers both.
set -euo pipefail
export LC_ALL=en_US.UTF-8   # bsdtar lists names byte for byte only in a UTF-8 locale

INPUT=${1:A}
BASE=$2
KEY=$3
HERE=${0:A:h}
PROJECT=${HERE:h}
WORK=$PROJECT/skeletons/$KEY
TMP=$PROJECT/work/update-$KEY
UNSIGNED_OK=0
if [[ -n ${MD5:-} ]]; then
  [[ -f $INPUT && $(md5 -q "$INPUT") == "$MD5" ]] || { echo "not the file with that MD5: $INPUT" >&2; exit 1; }
  UNSIGNED_OK=1
fi
MNT=""
cleanup() { [[ -n $MNT && $MNT != $INPUT ]] && hdiutil detach "$MNT" >/dev/null 2>&1 || true; }
trap cleanup EXIT

[[ -d $PROJECT/skeletons/$BASE/root ]] || { echo "no skeleton for $BASE" >&2; exit 1; }
chmod -R u+w "$TMP" "$WORK" 2>/dev/null || true
rm -rf "$TMP" "$WORK" && mkdir -p "$TMP" "$WORK"
ditto "$PROJECT/skeletons/$BASE/root" "$WORK/root"
for list in extra-apps.tsv unverified.txt; do   # the apps from elsewhere, and those left out for their signature
  [[ ! -f $PROJECT/skeletons/$BASE/$list ]] || cp "$PROJECT/skeletons/$BASE/$list" "$WORK/"
done

if [[ -d $INPUT ]]; then MNT=$INPUT; else
  MNT=$(mktemp -d /tmp/update-mnt.XXXX)
  hdiutil attach -nobrowse -readonly -noverify -noautofsck -mountpoint "$MNT" "$INPUT" >/dev/null
fi

# Bundle packages anywhere on the image (the updater, and packages nested in it such as
# SIUExtras.pkg). An archive that is a small file naming another ("../Archive.pax.gz") is a link
# the image kept as text: the archive it names is taken on its own.
# The image's .Trashes can't be read, so searches leave it out.
ARCHIVES=("${(@f)$(find "$MNT" -name .Trashes -prune -o -name '*.pax.gz' -type f -size +1k -print | sort)}")
[[ -n ${ARCHIVES[1]:-} ]] || ARCHIVES=()

# Flat packages (10.5 and later updaters): signed by Apple, each sub-package's Payload (a gzip'd
# cpio archive) taken out to $TMP. Their certificates have since expired; accept those only when
# the chain is Apple's own, as extract-legacy does.
n=0
for pkg in "${(@f)$(find "$MNT" -maxdepth 2 -name .Trashes -prune -o -name '*.pkg' -type f -print | sort)}"; do
  [[ -n $pkg ]] || continue
  sig=$(pkgutil --check-signature "$pkg" || true)
  if ! grep -q 'Status: signed Apple Software' <<< "$sig" &&
     ! { grep -q 'Status: signed by a certificate that has since expired' <<< "$sig" &&
         grep -q 'Apple Software Update Certification Authority' <<< "$sig" &&
         grep -q 'Apple Root CA' <<< "$sig"; } &&
     ! { (( UNSIGNED_OK )) && grep -q 'Status: no signature' <<< "$sig"; }; then
    echo "update package is not signed by Apple: $pkg" >&2; exit 1
  fi
  # Mavericks's updates came twice: whole files, and the same files as binary patches to the build
  # before. Only the whole ones are of use here.
  mkdir -p "$TMP/info/${pkg:t}"
  (cd "$TMP/info/${pkg:t}" && xar -xf "$pkg" PackageInfo 2>/dev/null) || true
  if grep -qsE ' identifier="[^"]*\.patch"' "$TMP/info/${pkg:t}/PackageInfo"; then
    echo "  left out, patches only: ${pkg:t}"; continue
  fi
  if grep -q 'Status: no signature' <<< "$sig"; then echo "  not signed, but the image's MD5 is the one listed: ${pkg:t}"
  else echo "  signed by Apple: ${pkg:t}"; fi
  for member in "${(@f)$(xar -tf "$pkg" | grep -E '(^|/)Payload$')}"; do
    n=$((n + 1)); mkdir -p "$TMP/flat/$n"
    (cd "$TMP/flat/$n" && xar -xf "$pkg" "$member")
    (cd "$TMP/flat/$n" && xar -xf "$pkg" "${member%Payload}PackageInfo" && mv "${member%Payload}PackageInfo" info.xml) 2>/dev/null || true
    mv "$TMP/flat/$n/$member" "$TMP/flat/$n/Payload.pax.gz"
    # Yosemite's updates are pbzx-compressed, which bsdtar can't read.
    if [[ $(head -c 4 "$TMP/flat/$n/Payload.pax.gz") == pbzx ]]; then
      python3 -I "$HERE/pbzx.py" < "$TMP/flat/$n/Payload.pax.gz" > "$TMP/flat/$n/Payload.cpio"
      mv "$TMP/flat/$n/Payload.cpio" "$TMP/flat/$n/Payload.pax.gz"
    # Mavericks's are bzip2, too slow to unpack again for every pass below.
    elif [[ $(head -c 3 "$TMP/flat/$n/Payload.pax.gz") == BZh ]]; then
      bzcat "$TMP/flat/$n/Payload.pax.gz" > "$TMP/flat/$n/Payload.cpio"
      mv "$TMP/flat/$n/Payload.cpio" "$TMP/flat/$n/Payload.pax.gz"
    fi
    ARCHIVES+=("$TMP/flat/$n/Payload.pax.gz")
  done
  # The files the update deletes are named in its Scripts.
  for member in "${(@f)$(xar -tf "$pkg" | grep -E '(^|/)Scripts$')}"; do
    [[ -n $member ]] || continue
    s=$TMP/scripts/${pkg:t}/${member:h}; mkdir -p "$s"
    (cd "$s" && xar -xf "$pkg" "$member" && bsdtar -xf "$member" 'Tools/cleanList*' './Tools/cleanList*' 2>/dev/null) || true
  done
  # High Sierra's and later ones carry the list beside the Payload instead.
  for member in "${(@f)$(xar -tf "$pkg" | grep -E '(^|/)cleanList[^/]*$')}"; do
    [[ -n $member ]] || continue
    s=$TMP/scripts/${pkg:t}/beside; mkdir -p "$s"
    (cd "$s" && xar -xf "$pkg" "$member")
  done
done
(( ${#ARCHIVES} )) || { echo "no package archives in $INPUT" >&2; exit 1; }

PATTERNS=(
  '*.app/Contents/Info.plist' '*.app/Contents/Info-macos.plist'
  '*.app/Contents/Resources/*.icns' '*.app/Contents/Resources/*.car'
  '*.app/Contents/Resources/*.tif' '*.app/Contents/Resources/*.tiff'
  '*CoreTypes.bundle/Contents/Resources/*.icns'
  '*.wdgt/Info.plist' '*.wdgt/Icon.png' '*.wdgt/Icon@2x.png' '*.wdgt/Icon.icns'
  '*Dock.app/Contents/Resources/trash*.png'
  '*.app/Contents/Resources/*.rsrc'
  './System/Library/CoreServices/SystemVersion.plist'
)
benign='(Not found in archive|Error exit delayed|Can.t create .*: No such file|hard ?link)'
decode() { bsdtar -cf - --format pax @"$1" | python3 -I "$HERE/writable.py"; }   # folders may be read-only

gzcat "$PROJECT/skeletons/$BASE/all-paths.txt.gz" > "$TMP/paths.txt"
for a in $ARCHIVES; do
  echo "  ${${a#$MNT/}#$TMP/}"
  # (bsdtar stops at the archive's end mark: the padding after it is read too, or its writer fails.)
  decode "$a" | { bsdtar -tf - 2> "$TMP/list.err" && cat > /dev/null; } | sed 's|^\./||' > "$TMP/list.txt" ||
    { echo "failed listing $a:" >&2; head "$TMP/list.err" >&2; exit 1; }
  if [[ -f ${a:h}/info.xml ]]; then   # the bundles it replaces whole, before its own are laid down
    python3 -I "$HERE/replaced-bundles.py" "${a:h}/info.xml" "$TMP/list.txt" "$WORK/root" "$TMP/paths.txt" > "$TMP/replaced.txt"
    [[ ! -s $TMP/replaced.txt ]] || python3 -I "$HERE/clean-list.py" "$WORK/root" "$TMP/paths.txt" "$TMP/replaced.txt"
  fi
  cat "$TMP/list.txt" >> "$TMP/paths.txt"
  decode "$a" | bsdtar -xf - -C "$WORK/root" "${PATTERNS[@]}" 2> "$TMP/x.err" || true
  if grep -vE "$benign" "$TMP/x.err" | grep -q .; then
    echo "failed extracting $a:" >&2; grep -vE "$benign" "$TMP/x.err" | head >&2; exit 1
  fi
done
# A patch laid down as if it were the file would pass for a broken icon, or go unnoticed.
SV=$WORK/root/System/Library/CoreServices/SystemVersion.plist
PATCHED=("${(@f)$(find "$WORK/root" -type f ! -path "$SV" -exec grep -lE '^BSDIFF4' {} + 2>/dev/null || true)}")
[[ -z ${PATCHED[1]:-} ]] || { echo "binary patches where files should be:" >&2; print -l ${PATCHED[1,10]} >&2; exit 1; }
CLEAN=("${(@f)$(find "$TMP" -path "$TMP/scripts/*" -name 'cleanList*' -type f)}")
[[ -z ${CLEAN[1]:-} ]] || python3 -I "$HERE/clean-list.py" "$WORK/root" "$TMP/paths.txt" $CLEAN
sort -u "$TMP/paths.txt" | gzip -9c > "$WORK/all-paths.txt.gz"

# Same as extract-legacy: Info-macos.plist stands in for a missing Info.plist.
find "$WORK/root" -path '*.app/Contents/Info-macos.plist' | while read -r f; do
  [[ -e ${f:h}/Info.plist ]] || cp "$f" "${f:h}/Info.plist"
done

# Icon files referenced by absolute path that the update changed (the base has the rest).
for round in 1 2 3 4; do
  python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$TMP/icon-refs.txt"
  [[ -s $TMP/icon-refs.txt ]] || break
  cmp -s "$TMP/icon-refs.txt" "$TMP/icon-refs.prev" 2>/dev/null && break
  cp "$TMP/icon-refs.txt" "$TMP/icon-refs.prev"
  sed 's|^|./|' "$TMP/icon-refs.txt" > "$TMP/icon-refs-dot.txt"
  for a in $ARCHIVES; do decode "$a" | bsdtar -xf - -C "$WORK/root" -T "$TMP/icon-refs-dot.txt" 2>/dev/null || true; done
done
python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$TMP/icon-refs.txt"

python3 -I "$HERE/rsrc-icons.py" "$WORK/root"

[[ -f $SV ]] || { echo "the update has no SystemVersion.plist" >&2; exit 1; }
# 10.9 DP2 patches this one file in both its packages; the packages' own names say which build it is.
if grep -q '^BSDIFF4' "$SV"; then
  cat "$TMP"/info/*/PackageInfo | grep -oE 'com\.apple\.update\.[^"]*' | head -1 | sed 's/^/  system: /'
else
  echo "  system: $(plutil -extract ProductVersion raw "$SV") ($(plutil -extract ProductBuildVersion raw "$SV"))"
fi | tee "$WORK/system-version.txt"

cleanup; MNT=""
chmod -R u+w "$TMP" && rm -rf "$TMP"
echo "  skeleton: $(du -sh "$WORK" | cut -f1)"
"$HERE/extract-version.sh" --from-skeleton "$KEY"
