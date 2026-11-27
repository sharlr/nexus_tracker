#!/usr/bin/env bash
# Builds an installable Android APK for one of the mobile apps, entirely inside Docker (no Android SDK needed).
#
# From the repo root:
#   docker run --rm -v "$PWD:/src" -v tracker-gradle:/root/.gradle -v tracker-npm:/root/.npm \
#     reactnativecommunity/react-native-android:v13.2.1 bash /src/mobile-build/build.sh mobile-employee
#   (same with mobile-hr)
# Output: dist/<app>.apk  — signed with the debug key: fine for sideloading, not for the Play Store.
set -euo pipefail
APP="${1:?usage: build.sh mobile-employee|mobile-hr}"

rm -rf /build && mkdir -p /build
tar -C "/src/$APP" --exclude=node_modules --exclude=android --exclude=dist-check -cf - . | tar -C /build -xf -
cd /build

echo "== npm install"
npm install --no-audit --no-fund --loglevel=error
echo "== align native module versions with the Expo SDK"
npx expo install --fix
echo "== JS bundle check"
npx expo export --platform android --output-dir /tmp/bundle-check >/dev/null

echo "== generate the native Android project"
npx expo prebuild --platform android --no-install --clean
cd android
{
  echo "org.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=1g"
  echo "reactNativeArchitectures=arm64-v8a,armeabi-v7a"   # real phones; skip emulator ABIs to halve build time
  echo "kotlin.compiler.execution.strategy=in-process"     # the separate Kotlin daemon hangs in memory-limited containers
  echo "org.gradle.parallel=false"
} >> gradle.properties

echo "== gradle assembleRelease"
./gradlew assembleRelease --no-daemon --console=plain --warning-mode=none

mkdir -p /src/dist
cp app/build/outputs/apk/release/app-release.apk "/src/dist/$APP.apk"
echo "== done: dist/$APP.apk ($(du -h "/src/dist/$APP.apk" | cut -f1))"
