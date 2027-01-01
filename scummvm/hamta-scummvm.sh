#!/usr/bin/env bash
# Hämtar ScummVM:s Android-kod och den färdiga spelmotorn från samma utgåva till upstream/.
set -euo pipefail
cd "$(dirname "$0")"
VERSION=2026.4.1
RELEASE_DIR=2026.4.0
# Utgåvan saknar egen tagg. Det här är den sista ändringen av Android-koden före den (2026-11-28).
COMMIT=6b1d11550554c539de0c109da85adafc5be18aa0
ABIS=${*:-arm64-v8a}

rm -rf upstream
git init -q upstream
git -C upstream remote add origin https://github.com/scummvm/scummvm
git -C upstream sparse-checkout set backends/platform/android dists/android
git -C upstream fetch -q --depth 1 --filter=blob:none origin "$COMMIT"
git -C upstream -c advice.detachedHead=false checkout -q FETCH_HEAD
git -C upstream apply ../touch-overlay.patch

for abi in $ABIS; do
  apk="scummvm-$VERSION-android-$abi.apk"
  curl -fsSL --retry 3 -o "$apk" "https://downloads.scummvm.org/frs/scummvm/$RELEASE_DIR/$apk"
  grep -F " $apk" SHA256SUMS | sha256sum -c -
  unzip -q -o "$apk" "lib/$abi/*" "assets/*" -x "assets/dexopt/*" -d upstream/apk
  rm "$apk"
done
