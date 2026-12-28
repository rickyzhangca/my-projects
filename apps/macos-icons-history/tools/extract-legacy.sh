#!/bin/zsh
# Build the skeleton for an older Mac OS X / macOS release (10.0–10.15), then export like the rest.
#
# usage: extract-legacy.sh <installer> <versionKey>
#   installer: InstallESDDmg.pkg (10.13–10.15, from Apple's catalog), InstallMacOSX.dmg /
#              InstallOS.dmg (10.7–10.12, from Apple's support page), or an InstallESD.dmg.
#
# These releases ship the system as installer packages inside InstallESD.dmg (Packages/*.pkg).
# Each package's Payload is a cpio archive, gzip-compressed up to 10.11 and pbzx from 10.12. We
# stream every payload through bsdtar and keep only what an icon needs, exactly like the modern
# path, and record every path for the audit. Then extract-version.sh --from-skeleton exports.
set -euo pipefail
# bsdtar lists names byte for byte only in a UTF-8 locale (under C it escapes them as \ooo, which
# then match no file: AppleWorks (Español) on Panther's disc).
export LC_ALL=en_US.UTF-8

INPUT=${1:A}
KEY=$2
HERE=${0:A:h}
PROJECT=${HERE:h}
WORK=$PROJECT/skeletons/$KEY
TMP=$PROJECT/work/legacy-$KEY
MOUNTS=()
cleanup() { for m in ${(Oa)MOUNTS}; do hdiutil detach "$m" >/dev/null 2>&1 || true; done }
trap cleanup EXIT

attach() {  # attach <dmg>: sets $MNTPT. Runs in this shell (never in $(...)) so cleanup sees it.
  MNTPT=$(mktemp -d /tmp/legacy-mnt.XXXX)
  hdiutil attach -nobrowse -readonly -noverify -noautofsck "${@:2}" -mountpoint "$MNTPT" "$1" >/dev/null
  MOUNTS+=("$MNTPT")
}

# Unpacking needs room for InstallESD.dmg plus one package payload at a time; a full disk makes
# bsdtar stop half way, so refuse to start without headroom.
free_gb=$(df -g "$PROJECT" | awk 'NR==2 {print $4}')
need=15; [[ -d $INPUT ]] && need=3   # a folder (a disc already copied off) needs room for its payloads only
(( free_gb >= need )) || { echo "only ${free_gb} GB free; need $need GB to unpack $INPUT" >&2; exit 1; }

chmod -R u+w "$TMP" "$WORK" 2>/dev/null || true   # earlier runs may have left read-only folders
rm -rf "$TMP" "$WORK" && mkdir -p "$TMP" "$WORK/root" "$WORK/lists"

# 1. Find the installer packages: in InstallESD.dmg, or on an install volume (a folder, or an
#    .iso/.img/.cdr disk image of one) that has System/Installation/Packages or Packages.
ESD=""; VOL=""
[[ -d $INPUT ]] && VOL=$INPUT
case $INPUT in
  # Disc images may be a bare HFS+ volume with no partition map (Tiger's DVD): attach them raw.
  # A disc may hold several volumes (Apple Hardware Test beside the installer): mount them all and
  # take the one with the installer packages.
  *.iso|*.img|*.cdr|*.toast)
    base=$(mktemp -d /tmp/legacy-disc.XXXX)
    hdiutil attach -nobrowse -readonly -noverify -noautofsck -imagekey diskimage-class=CRawDiskImage \
      -mountrandom "$base" "$INPUT" >/dev/null
    for m in "$base"/*(N/); do
      MOUNTS+=("$m")
      [[ -d $m/System/Installation/Packages || -d $m/Packages ]] && [[ -z $VOL ]] && VOL=$m
    done
    [[ -n $VOL ]] || VOL=$base ;;
  *InstallESD.dmg) ESD=$INPUT ;;
  *.pkg)
    member=$(xar -tf "$INPUT" | grep -E '(^|/)InstallESD\.dmg$' | head -1)
    (cd "$TMP" && xar -xf "$INPUT" "$member")
    ESD=$TMP/$member ;;
  *.dmg)
    attach "$INPUT"
    # An image of an install disc (Leopard's DVD as a .dmg) is the install volume itself.
    if [[ -d $MNTPT/System/Installation/Packages ]]; then VOL=$MNTPT; else
    PKG=$(find "$MNTPT" -maxdepth 1 -name '*.pkg' | head -1)
    # The dmg itself is unsigned; the installer package inside must be signed by Apple.
    # Packages from 2013 and earlier carry Apple certificates that have since expired; accept those
    # only when the chain is Apple's own (Apple Software Update CA up to Apple Root CA).
    sig=$(pkgutil --check-signature "$PKG" || true)   # non-zero for expired certificates
    if ! grep -q 'Status: signed Apple Software' <<< "$sig" &&
       ! { grep -q 'Status: signed by a certificate that has since expired' <<< "$sig" &&
           grep -q '2. Apple Software Update Certification Authority' <<< "$sig" &&
           grep -q '3. Apple Root CA' <<< "$sig"; }; then
      echo "installer package is not signed by Apple: $PKG" >&2; exit 1
    fi
    member=$(xar -tf "$PKG" | grep -E '(^|/)InstallESD\.dmg$' | head -1)
    (cd "$TMP" && xar -xf "$PKG" "$member")
    ESD=$TMP/$member; fi ;;
esac
if [[ -n $VOL ]]; then
  E=$VOL
  PKGDIR=$VOL/System/Installation/Packages; [[ -d $PKGDIR ]] || PKGDIR=$VOL/Packages
  # A tools CD may keep its one package at the top (10.0's Developer Tools: Developer.pkg).
  [[ -d $PKGDIR ]] || [[ -z $(find "$VOL" -maxdepth 1 -name '*.pkg' -print -quit 2>/dev/null) ]] || PKGDIR=$VOL
else
  [[ -f $ESD ]] || { echo "no InstallESD.dmg found in $INPUT" >&2; exit 1; }
  attach "$ESD"
  E=$MNTPT; PKGDIR=$E/Packages
fi
[[ -d $PKGDIR ]] || { echo "no installer packages found in $INPUT" >&2; exit 1; }
# Flat packages (10.5+) are files; older bundle packages are folders, found at any depth (bundled
# software in Packages/.packages, packages inside .mpkg bundles) but never inside another package.
# EXTRA_PKGDIRS adds further folders (colon-separated): another disc's packages (Jaguar's second
# CD), or a folder of this disc given relative to it ("Optional Installs.localized/Packages").
EXTRA=()
for d in ${(s.:.)${EXTRA_PKGDIRS:-}}; do [[ $d == /* ]] && EXTRA+=("$d") || EXTRA+=("${VOL:-$E}/$d"); done
PKGS=("${(@f)$( { for d in $PKGDIR $EXTRA; do
                    find "$d/" -name '*.pkg' -type d -prune -o -name '*.pkg' -type f -print
                    find "$d/" -name '*.pkg' -type d -prune -print; done; } | sort -u)}")
echo "macOS $KEY: ${#PKGS} packages in ${PKGDIR#$E/}"
# Installers from outside Apple (VERIFY=1): keep every app bundle whole, then check below that
# each one carries Apple's code signature, which seals its Info.plist and every Resources file.
# (And CommerceKit whole: 10.11 has the icon of its storeuid.app in the framework's own resources.)
VERIFY=${VERIFY:-0}
(( VERIFY )) && mkdir -p "$TMP/full"

# 2. Stream each package payload. bsdtar patterns are globs in which * also matches "/".
PATTERNS=(
  '*.app/Contents/Info.plist'
  '*.app/Contents/Info-macos.plist'   # Cocoa apps of 10.0–10.2 have only this platform-specific one
  '*.app/Contents/Resources/*.icns' '*.app/Contents/Resources/*.car'
  '*.app/Contents/Resources/*.tif' '*.app/Contents/Resources/*.tiff'
  '*CoreTypes.bundle/Contents/Resources/*.icns'
  '*.wdgt/Info.plist' '*.wdgt/Icon.png' '*.wdgt/Icon@2x.png' '*.wdgt/Icon.icns'   # Dashboard widgets (10.4–10.14)
  '*Dock.app/Contents/Resources/trash*.png'   # the Dock's Trash in 10.2–10.3 (CoreTypes has it from 10.4)
  '*Dock.app/Contents/Resources/springboard.png'   # Launchpad in 10.7's first preview, before it was an app
  '*.app/Contents/Resources/*.rsrc'   # Carbon apps of 10.0–10.4 keep some icons in resource files
)
# Take a package's Payload out to $TMP/Payload; returns 1 if it has none (metapackages).
take_payload() {
  rm -f "$TMP/Payload"
  if [[ -d $1 ]]; then   # bundle package: Contents/Archive.pax.gz, or Contents/Resources/<name>.pax.gz (10.0–10.1)
    # (Developer Previews, NeXT style: <name>.pax.gz at the package's top, no Contents folder.)
    local top=$1/Contents; [[ -d $top ]] || top=$1
    local a=$(find "$top" -maxdepth 2 -type f \( -name 'Archive.pax*' -o -name '*.pax.gz' -o -name '*.pax' \) | head -1)
    [[ -n $a ]] || return 1   # a placeholder whose archive is on another disc
    # A symbolic link the disc image kept as a small file holding its target ("../../Other.pkg/…"):
    # the package shares another package's archive, which is extracted on its own.
    if (( $(stat -f %z "$a") < 1024 )) && [[ $(head -c 3 "$a") == ../ ]]; then return 1; fi
    ln -s "$a" "$TMP/Payload"; return 0
  fi
  xar -tf "$1" | grep -qx Payload || return 1
  (cd "$TMP" && xar -xf "$1" Payload)
  [[ -s $TMP/Payload ]] || { echo "empty Payload in $1" >&2; exit 1; }
}
decode() {  # decoded cpio stream of $TMP/Payload
  if [[ $(head -c 4 "$TMP/Payload") == pbzx ]]; then python3 -I "$HERE/pbzx.py" < "$TMP/Payload"
  elif [[ -L $TMP/Payload ]]; then   # bundle package (10.0–10.4): folders may be read-only
    bsdtar -cf - --format pax @"$TMP/Payload" | python3 -I "$HERE/writable.py"
  else cat "$TMP/Payload"; fi   # gzip or raw cpio: bsdtar detects either
}
# bsdtar warnings that are harmless here: patterns that match nothing in a given package, and hard
# links whose first copy was not extracted (the second pass fetches those files).
benign='(Not found in archive|Error exit delayed|Can.t create .*: No such file|hard ?link|Hard-link target .* does not exist)'
# DAMAGED names packages (colon-separated) whose archive breaks off part way, where no better copy
# of the disc exists: what comes before the break is kept, and VERIFY=1 is needed to prove it whole.
DAMAGED=":${DAMAGED:-}:"
[[ $DAMAGED == "::" ]] || (( VERIFY )) || { echo "DAMAGED needs VERIFY=1" >&2; exit 1; }
i=0
for p in $PKGS; do
  ok=$benign; [[ $DAMAGED == *":${p:t}:"* ]] && ok="($benign|Truncated input file)"
  i=$((i + 1))
  print -n "\r  package $i/${#PKGS} ${p:t}                    "
  take_payload "$p" || continue
  # List every entry (for the audit) and extract the icon files, from one decode; both must read
  # the whole archive cleanly.
  if ! decode | bsdtar -tf - > "$TMP/list.txt" 2> "$TMP/list.err" &&
     { [[ $ok == $benign ]] || ! grep -q 'Truncated input file' "$TMP/list.err"; }; then
    echo; echo "failed listing ${p:t}:" >&2; head "$TMP/list.err" >&2; exit 1
  fi
  decode | bsdtar -xf - -C "$WORK/root" "${PATTERNS[@]}" 2> "$TMP/x.err" || true
  if grep -vE "$ok" "$TMP/x.err" | grep -q .; then
    echo; echo "failed extracting ${p:t}:" >&2; grep -vE "$ok" "$TMP/x.err" | head >&2; exit 1
  fi
  if (( VERIFY )); then
    decode | bsdtar -xf - -C "$TMP/full" '*.app/*' '*CoreTypes.bundle/*' '*CommerceKit.framework/*' 2> "$TMP/x.err" || true
    if grep -vE "$ok" "$TMP/x.err" | grep -q .; then
      echo; echo "failed extracting apps from ${p:t}:" >&2; grep -vE "$ok" "$TMP/x.err" | head >&2; exit 1
    fi
  fi
  [[ $ok == $benign ]] || { echo; echo "  ${p:t} is damaged: kept its first $(wc -l < "$TMP/list.txt" | tr -d ' ') entries"; }
  sed 's|^\./||' "$TMP/list.txt" > "$WORK/lists/$i.txt"
  rm -f "$TMP/Payload"
done
echo
cat "$WORK"/lists/*.txt | gzip -9 > "$WORK/all-paths.txt.gz"
rm -rf "$WORK/lists"

# The BaseSystem: BaseSystem.dmg inside InstallESD.dmg (whose own root is only a boot shell with a
# SystemVersion.plist but no apps, in 10.7–10.8), else the install disc's own volume.
BSROOT=""
BSDMG=$(find "$E" -maxdepth 3 -name BaseSystem.dmg 2>/dev/null | head -1 || true)   # discs have unreadable .Trashes
if [[ -n $BSDMG ]]; then
  attach "$BSDMG"; BSROOT=$MNTPT
elif [[ -f $E/System/Library/CoreServices/SystemVersion.plist ]]; then
  BSROOT=$E
elif [[ -f $E/System/Library/CoreServices/software_version ]]; then   # Developer Previews: no SystemVersion.plist yet
  BSROOT=$E
fi
OLDVER=$BSROOT/System/Library/CoreServices/software_version
# Apps the packages carry only in part get the rest from the BaseSystem (see basesystem.py).
if [[ -n $BSROOT ]]; then
  if (( VERIFY )); then python3 -I "$HERE/basesystem.py" "$BSROOT" "$WORK/root" "$WORK/all-paths.txt.gz" "$TMP/full"
  else python3 -I "$HERE/basesystem.py" "$BSROOT" "$WORK/root" "$WORK/all-paths.txt.gz"; fi
fi

# Apps only the installer's own system has (Startup Disk, Reset Password, the installer itself…).
# Up to 10.6 the install disc is itself the base system the installation copies onto the Mac
# (BaseSystem.bom lists what it copies; a BaseSystem package, where there is one, may be only a
# receipt), so the apps it lists are ordinary installed apps. From 10.7 the BaseSystem is only the
# installer's own environment (recoveryOS).
if [[ -n $BSROOT ]]; then
  RA=(recovery-apps.py)
  (( VERIFY )) && RA+=(--full "$TMP/full")
  BSVER=$(plutil -extract ProductVersion raw "$BSROOT/System/Library/CoreServices/SystemVersion.plist" 2>/dev/null ||
          { [[ -f $OLDVER ]] && echo 10.0; } || echo 99)   # a pre-release's disc is its base system too
  # The list is BaseSystem.bom on the disc (10.0–10.1) or the bill of materials of a BaseSystem
  # package that carries no archive of its own (10.2–10.3).
  BOM=$BSROOT/System/Library/CoreServices/BaseSystem.bom
  [[ -f $BOM ]] || BOM=$PKGDIR/BaseSystem.pkg/Contents/Archive.bom
  if [[ -f $BOM ]] && [[ ${BSVER%%.*} == 10 ]] && (( ${${BSVER#10.}%%.*} <= 6 )); then
    RA+=(--installed-bom "$BOM")
  fi
  python3 -I "$HERE/${RA[1]}" "${RA[@]:1}" recovery "$BSROOT" "$WORK/root" "$WORK/all-paths.txt.gz"
fi

# CFBundle reads Info-macos.plist when there is no Info.plist (Preview, Grab, Image Capture in
# 10.0); give such apps an Info.plist in the skeleton so every later step sees them.
find "$WORK/root" -path '*.app/Contents/Info-macos.plist' | while read -r f; do
  [[ -e ${f:h}/Info.plist ]] || cp "$f" "${f:h}/Info.plist"
done

# 3. Icon files referenced by absolute path elsewhere in the system.
# Repeat while it finds more: following one link can reveal the next.
for round in 1 2 3 4; do
  python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$TMP/icon-refs.txt"
  [[ -s $TMP/icon-refs.txt ]] || break
  cmp -s "$TMP/icon-refs.txt" "$TMP/icon-refs.prev" && break   # nothing new could be fetched
  cp "$TMP/icon-refs.txt" "$TMP/icon-refs.prev"
  sed 's|^|./|' "$TMP/icon-refs.txt" > "$TMP/icon-refs-dot.txt"
  for p in $PKGS; do
    take_payload "$p" || continue
    decode | bsdtar -xf - -C "$WORK/root" -T "$TMP/icon-refs-dot.txt" 2>/dev/null || true
    rm -f "$TMP/Payload"
  done
done
# Final check, which also repoints any absolute links the last round brought in.
python3 -I "$HERE/icon-refs.py" "$WORK/root" "$WORK/all-paths.txt.gz" "$TMP/icon-refs.txt"

if (( VERIFY )); then
  # LEAVE_OUT names bundles (colon-separated paths) to go without if their signature fails.
  python3 -I "$HERE/verify-apps.py" "$TMP/full" "$WORK/root" ${(s.:.)LEAVE_OUT:-} | tee "$WORK/codesign.txt"
  grep -q '^FAILED 0$' "$WORK/codesign.txt" || { echo "code signature check failed" >&2; exit 1; }
fi

# Icons in resource files (after the signature check: this edits the skeleton's Info.plists).
python3 -I "$HERE/rsrc-icons.py" "$WORK/root"

# The exact release, from the installer's BaseSystem (SystemVersion.plist is in no package).
if [[ -n $BSROOT && ! -f $BSROOT/System/Library/CoreServices/SystemVersion.plist && -f $OLDVER ]]; then
  # software_version: product name, then build. RELEASE_LABEL names the pre-release ("DP4").
  echo "  system: ${RELEASE_LABEL:-$(sed -n 1p "$OLDVER")} ($(sed -n 2p "$OLDVER"))" | tee "$WORK/system-version.txt"
elif [[ -n $BSROOT ]]; then
  SV=$BSROOT/System/Library/CoreServices/SystemVersion.plist
  echo "  system: $(plutil -extract ProductVersion raw "$SV") ($(plutil -extract ProductBuildVersion raw "$SV"))" |
    tee "$WORK/system-version.txt"
fi

cleanup; MOUNTS=()
chmod -R u+w "$TMP" && rm -rf "$TMP"
echo "  skeleton: $(du -sh "$WORK" | cut -f1)"

"$HERE/extract-version.sh" --from-skeleton "$KEY"   # not exec: the EXIT trap detaches the images
