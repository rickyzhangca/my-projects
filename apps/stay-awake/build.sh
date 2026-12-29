#!/bin/zsh
# Builds dist/Stay Awake.app; with --install, also puts it in ~/Applications and opens it.
set -euo pipefail
cd "${0:A:h}"

app="dist/Stay Awake.app"
rm -rf "$app"
mkdir -p "$app/Contents/MacOS"
cp Info.plist "$app/Contents/"
swiftc -O -swift-version 5 -parse-as-library -target arm64-apple-macosx15.0 \
  Sources/*.swift -o "$app/Contents/MacOS/StayAwake"
codesign --force --sign - "$app"

if [[ "${1:-}" == "--install" ]]; then
  pkill -x StayAwake && sleep 1 || true
  mkdir -p ~/Applications
  rm -rf ~/Applications/"Stay Awake.app"
  cp -R "$app" ~/Applications/
  open ~/Applications/"Stay Awake.app"
fi
