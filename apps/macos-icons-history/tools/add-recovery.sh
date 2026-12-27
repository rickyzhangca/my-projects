#!/bin/zsh
# Add the apps that only the installer's own system has to a version already extracted: those in
# recoveryOS / the BaseSystem (Startup Disk, Reset Password, the installer's utilities…) and the
# "Install macOS" app itself, then re-export the version from its skeleton.
#
# usage: add-recovery.sh <versionKey> <installer-pkg-url> [<BaseSystem.dmg-url or one built under work/>
#                                                                or ipsw-url>]
#   installer-pkg-url  Apple's InstallAssistant.pkg (11+; its SharedSupport.dmg holds recoveryOS)
#                      or InstallAssistantAuto.pkg (10.13–10.15, with BaseSystem.dmg on its own);
#                      "-" where Apple no longer serves it, with an ipsw-url or image: recoveryOS alone, and
#                      the Install app is left as it is
#   ipsw-url           the build's restore image: its BaseSystem is 1.3 GB on its own (27), where
#                      the package's SharedSupport.dmg is 18
#
# Only Apple's servers (swcdn.apple.com). Members of the package are checked against its signed
# table of contents; every app taken from recoveryOS passes codesign where it stands. Nothing is
# installed.
set -euo pipefail
KEY=$1 PKG_URL=$2 BS_URL=${3:-}
HERE=${0:A:h}
PROJECT=${HERE:h}
WORK=$PROJECT/skeletons/$KEY
[[ -d $WORK/root ]] || { echo "no skeleton for $KEY" >&2; exit 1; }
[[ $PKG_URL == https://swcdn.apple.com/* || ( $PKG_URL == - && ( $BS_URL == *.ipsw || -f $BS_URL ) ) ]] || { echo "not an Apple URL: $PKG_URL" >&2; exit 1; }
TMP=$PROJECT/work/recovery-$KEY
rm -rf "$TMP" && mkdir -p "$TMP/mnt-ss" "$TMP/mnt-bs" "$TMP/app"
cleanup() {
  local rc=$?
  for m in "$TMP"/mnt-bs/*(N/) "$TMP/mnt-ss"; do hdiutil detach "$m" >/dev/null 2>&1 || true; done
  if (( rc )); then   # keep the recoveryOS image or patch of a failed run to look at
    mkdir -p "$PROJECT/work/failed-$KEY"
    mv "$TMP"/BaseSystem.dmg "$TMP"/bs.patch "$PROJECT/work/failed-$KEY/" 2>/dev/null || true
  fi
  rm -rf "$TMP"
}
trap cleanup EXIT
# What is drawn already stays: signed before the skeleton changes, only the apps added are drawn.
# (Pictures older than the skeleton are of another build, or another try at it.)
ICONS=$PROJECT/icons/$KEY
if [[ ! -f $ICONS/signatures.json && $ICONS/manifest.jsonl -nt $WORK/all-paths.txt.gz ]]; then
  python3 -I "$HERE/reuse.py" sign "$KEY"
fi

if [[ $PKG_URL != - ]]; then
# The package's head (header, table of contents, signature): its Apple signature covers the table
# of contents, which holds the SHA-1 of every member, so each member fetched on its own by HTTP
# range is checked against that.
FIRST=$(python3 -I "$HERE/xar-member.py" "$PKG_URL" | cut -f2 | sort -n | head -1)
curl -fsS --retry 5 -r "0-$((FIRST - 1))" -o "$TMP/head.pkg" "$PKG_URL"
pkgutil --check-signature "$TMP/head.pkg" | grep -qE 'Status: signed (Apple Software|by a certificate trusted by Mac OS X)' ||
  { echo "package signature check failed" >&2; pkgutil --check-signature "$TMP/head.pkg" >&2; exit 1; }
pkgutil --check-signature "$TMP/head.pkg" | grep -q 'Apple Inc\|Software Update\|Apple Root CA' ||
  { echo "package not signed by Apple" >&2; exit 1; }
member() {  # <name> <dest>: one stored member, by HTTP range, checked against the signed TOC
  local line off len enc ck
  line=$(python3 -I "$HERE/xar-member.py" "$TMP/head.pkg" "$1")
  [[ -n $line ]] || { echo "no $1 in the package" >&2; return 1; }
  IFS=$'\t' read -r _ off len enc ck <<< "$line"
  [[ $enc == application/octet-stream ]] || { echo "$1 is encoded ($enc)" >&2; return 1; }
  [[ $ck == sha1:* ]] || { echo "unexpected checksum $ck" >&2; return 1; }
  curl -fsS --retry 5 -r "$off-$((off + len - 1))" -o "$2" "$PKG_URL"
  [[ $(shasum -a 1 "$2" | cut -d' ' -f1) == ${ck#sha1:} ]] || { echo "$1 does not match the signed checksum" >&2; return 1; }
  echo "  $1: $len bytes, checksum matches the signed package"
}

# 1. The Install app (Payload: a cpio archive of Applications/Install macOS X.app).
echo "macOS $KEY: the Install app"
member Payload "$TMP/Payload"
unpack() {  # a package Payload of any era to a cpio stream
  case $(head -c 4 "$1" | xxd -p) in
    1f8b*) gunzip -c "$1" ;;
    425a68*) bunzip2 -c "$1" ;;
    70627a78) python3 -I "$HERE/pbzx.py" "$1" ;;
    *) cat "$1" ;;
  esac
}
unpack "$TMP/Payload" | (cd "$TMP/app" && bsdtar -xf - --include '*.app/Contents/Info.plist' \
  --include '*.app/Contents/Resources/*.icns' --include '*.app/Contents/Resources/Assets.car' 2>/dev/null || true)
find "$TMP/app" -name '*.app' -maxdepth 4 | sed 's|^|  payload: |' 
python3 -I "$HERE/recovery-apps.py" installer "$TMP/app" "$WORK/root" "$WORK/all-paths.txt.gz"
fi

# 2. recoveryOS: BaseSystem.dmg on its own (10.13–10.15) or inside SharedSupport.dmg's update zip
#    (11: AssetData/Restore; 12+: a patch in AssetData/payloadv2/basesystem_patches).
echo "macOS $KEY: recoveryOS"
if [[ -f $BS_URL && ${BS_URL:A} == $PROJECT/work/* ]]; then   # one this script already built
  cp "$BS_URL" "$TMP/BaseSystem.dmg"
elif [[ $BS_URL == https://updates.cdn-apple.com/*.ipsw ]]; then
  ipsw extract --remote --pattern '^BuildManifest\.plist$' -o "$TMP/ipsw" "$BS_URL" >/dev/null 2>&1
  BSNAME=$(python3 -I - "$TMP"/ipsw/**/BuildManifest.plist <<'EOF'
import plistlib, sys
with open(sys.argv[1], "rb") as f:
    builds = plistlib.load(f)["BuildIdentities"]
(path,) = {b["Manifest"]["BaseSystem"]["Info"]["Path"] for b in builds if "BaseSystem" in b["Manifest"]}
print(path)
EOF
)
  echo "  $BSNAME"
  ipsw extract --remote --pattern "^${BSNAME//./\\.}\$" -o "$TMP/ipsw" "$BS_URL" >/dev/null 2>&1
  # Not encrypted before macOS 15.
  [[ $BSNAME != *.aea ]] || ipsw fw aea -o "$TMP/ipsw" "$TMP"/ipsw/**/"$BSNAME" >/dev/null 2>&1
  mv "$TMP"/ipsw/**/"${BSNAME%.aea}" "$TMP/BaseSystem.dmg"
elif [[ -n $BS_URL ]]; then
  [[ $BS_URL == https://swcdn.apple.com/* ]] || { echo "not an Apple URL: $BS_URL" >&2; exit 1; }
  curl -fsS --retry 5 -o "$TMP/BaseSystem.dmg" "$BS_URL"
else
  member SharedSupport.dmg "$TMP/SharedSupport.dmg"
  hdiutil attach -nobrowse -readonly -noverify -mountpoint "$TMP/mnt-ss" "$TMP/SharedSupport.dmg" >/dev/null
  ZIP=$(ls "$TMP"/mnt-ss/com_apple_MobileAsset_MacSoftwareUpdate/*.zip | head -1)
  BSNAME=$(unzip -Z1 "$ZIP" | grep -E '^AssetData/Restore/(x86_64)?BaseSystem\.dmg$' | head -1 || true)
  if [[ -n $BSNAME ]]; then
    echo "  $BSNAME"
    unzip -p "$ZIP" "$BSNAME" > "$TMP/BaseSystem.dmg"
  else
    # 12+: recoveryOS ships as a BXDIFF50 patch that carries the whole image; bxdiff-full.py
    # rebuilds it and checks it against the size and SHA-1 in the patch.
    # The Intel image where there is one; 27 on is Apple silicon only.
    PATCH=$(unzip -Z1 "$ZIP" | grep -E '^AssetData/payloadv2/basesystem_patches/(x86_64|arm64e)BaseSystem\.dmg$' | sort -r | head -1 || true)
    [[ -n $PATCH ]] || { echo "no BaseSystem in the update:" >&2; unzip -Z1 "$ZIP" | grep -iE 'basesystem|restore/' >&2; exit 1; }
    unzip -p "$ZIP" "$PATCH" > "$TMP/bs.patch"
    hdiutil detach "$TMP/mnt-ss" >/dev/null; rm -f "$TMP/SharedSupport.dmg"
    echo "  $PATCH"
    python3 -I "$HERE/bxdiff-full.py" "$TMP/bs.patch" "$TMP/BaseSystem.dmg"
    rm -f "$TMP/bs.patch"
  fi
  hdiutil detach "$TMP/mnt-ss" >/dev/null 2>&1 || true; rm -f "$TMP/SharedSupport.dmg"
fi
hdiutil verify -quiet "$TMP/BaseSystem.dmg" 2>/dev/null || echo "  (BaseSystem.dmg has no checksum to verify)"
# Newer images hold more than one volume: mount them all and take the one with the system.
hdiutil attach -nobrowse -readonly -noverify -mountrandom "$TMP/mnt-bs" "$TMP/BaseSystem.dmg" > "$TMP/attach.txt"
BS=
for v in "$TMP"/mnt-bs/*(N/); do [[ -f $v/System/Library/CoreServices/SystemVersion.plist ]] && { BS=$v; break; }; done
[[ -n $BS ]] || { echo "no system volume in BaseSystem.dmg:" >&2; cat "$TMP/attach.txt" >&2; exit 1; }
SV=$BS/System/Library/CoreServices/SystemVersion.plist
echo "  recoveryOS $(plutil -extract ProductVersion raw "$SV") ($(plutil -extract ProductBuildVersion raw "$SV"))"
# Every app taken from it must pass Apple's code signature check where it stands.
python3 -I "$HERE/recovery-apps.py" --verify recovery "$BS" "$WORK/root" "$WORK/all-paths.txt.gz"
for v in "$TMP"/mnt-bs/*(N/); do hdiutil detach "$v" >/dev/null 2>&1 || true; done

REUSE=1 "$HERE/extract-version.sh" --from-skeleton "$KEY"   # not exec: the EXIT trap cleans up
