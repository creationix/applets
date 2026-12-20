#!/bin/bash
set -eu
cd "$(dirname "$0")"
out=${1:?Pass the absolute output directory containing web/}
tmp=$(mktemp -d)
app="$tmp/Craft.app"
res="$app/Contents/Resources"
mkdir -p "$app/Contents/MacOS" "$res/web" "$tmp/Craft.iconset"
cp "$out/web/index.html" "$out/web/game.html" "$res/web/"
for size in 16 32 128 256 512; do
  for scale in 1 2; do
    name=icon_${size}x${size}
    if [ "$scale" = 2 ]; then name="$name@2x"; fi
    sips -Z "$((size*scale))" ../../icons/512.png --out "$tmp/Craft.iconset/$name.png" >/dev/null
  done
done
iconutil -c icns "$tmp/Craft.iconset" -o "$res/Craft.icns"
cp Info.plist "$app/Contents/Info.plist"
xcrun --sdk macosx clang -fobjc-arc -Os -mmacosx-version-min=13.0 -framework Cocoa -framework WebKit Main.m -o "$app/Contents/MacOS/Craft"
codesign --force --sign - "$app"
codesign --verify --strict "$app"
ditto "$app" "$out/Craft.app"
ditto -ck --keepParent "$app" "$out/Craft-macOS.zip"
