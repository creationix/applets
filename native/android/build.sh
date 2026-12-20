#!/bin/bash
set -eu
cd "$(dirname "$0")"
root=$PWD
sdk=${ANDROID_HOME:-$HOME/Library/Android/sdk}
bt=$sdk/build-tools/36.0.0
platform=$sdk/platforms/android-35/android.jar
out=${1:?Pass the absolute output directory containing web/}
export JAVA_TOOL_OPTIONS="-Xmx112m -XX:ActiveProcessorCount=1 -XX:+UseSerialGC"
cd "$(mktemp -d)"
mkdir -p res/drawable-nodpi classes
cp "$root/../../icons/192.png" res/drawable-nodpi/craft.png
cp "$root/home.html" "$out/web/tv.html"
cp "$root/banner.xml" res/drawable-nodpi/
"$bt/aapt2" compile --dir res -o res.zip
"$bt/aapt2" link -o raw.apk -I "$platform" --manifest "$root/AndroidManifest.xml" -A "$out/web" res.zip
javac --release 11 -classpath "$platform" -d classes "$root/Main.java"
"$bt/d8" --thread-count 1 --lib "$platform" --min-api 26 --output . classes/studio/roama/craft/*.class
zip -q raw.apk classes.dex
"$bt/zipalign" -f 4 raw.apk aligned.apk
"$bt/apksigner" sign --ks "$HOME/.android/debug.keystore" --ks-pass pass:android --out "$out/Craft.apk" aligned.apk
"$bt/apksigner" verify "$out/Craft.apk"
