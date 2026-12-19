#!/usr/bin/env bash
# Builds the Android app: the single-file page (dist/learn-poker.html) inside a
# small full-screen shell. Needs a JDK and the Android SDK (platform 34,
# build-tools 34.0.0) at $ANDROID_HOME. Run `npm run build:artifact` first.
# Usage: android/build.sh  ->  dist/learn-poker.apk
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; root="$(dirname "$here")"
sdk="${ANDROID_HOME:-/opt/android-sdk}"; bt="$sdk/build-tools/34.0.0"; jar="$sdk/platforms/android-34/android.jar"
out="$(mktemp -d)"; trap 'rm -rf "$out"' EXIT
code="$(git -C "$root" rev-list --count HEAD)"   # rises with every commit, so a new build installs over the old
mkdir -p "$out/assets" "$out/classes" "$out/dex"
cp "$root/dist/learn-poker.html" "$out/assets/index.html"
"$bt/aapt2" compile --dir "$here/res" -o "$out/res.zip"
"$bt/aapt2" link -o "$out/app.apk" -I "$jar" --manifest "$here/AndroidManifest.xml" -A "$out/assets" \
  --version-code "$code" --version-name "1.$code" "$out/res.zip"
javac --release 8 -nowarn -Xlint:-options -cp "$jar" -d "$out/classes" "$here"/src/app/learnpoker/*.java
"$bt/d8" --lib "$jar" --min-api 24 --output "$out/dex" $(find "$out/classes" -name '*.class')
(cd "$out/dex" && zip -q "$out/app.apk" classes.dex)
"$bt/zipalign" -f 4 "$out/app.apk" "$out/aligned.apk"
# The key is kept in the repository on purpose (the owner's choice): every build must
# be signed with the same key or it will not install over the last one.
"$bt/apksigner" sign --ks "$here/learn-poker.keystore" --ks-pass pass:learnpoker --out "$root/dist/learn-poker.apk" "$out/aligned.apk"
"$bt/apksigner" verify "$root/dist/learn-poker.apk" && echo "built dist/learn-poker.apk (version 1.$code)"
