#!/usr/bin/env bash
# 打安卓安装包（云端 Linux 用；作者不用跑）
# 用法：bash android/build.sh   → 安装包/ 里生成 apk
# 正式签名：设置 FOX_KEYSTORE（钥匙文件）、FOX_ALIAS、FOX_STOREPASS；不设就用临时测试钥匙。
set -euo pipefail
export LC_ALL=C.UTF-8 LANG=C.UTF-8
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
SDKM="$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager"
if [ ! -d "$ANDROID_HOME/build-tools/35.0.0" ] || [ ! -d "$ANDROID_HOME/platforms/android-35" ]; then
  if [ ! -x "$SDKM" ]; then
    echo "== 下载 Android 工具 =="
    tmp="$(mktemp -d)"
    curl -sSfL -o "$tmp/t.zip" https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip
    unzip -q "$tmp/t.zip" -d "$tmp"
    mkdir -p "$ANDROID_HOME/cmdline-tools"
    mv "$tmp/cmdline-tools" "$ANDROID_HOME/cmdline-tools/latest"
    rm -rf "$tmp"
  fi
  { yes || true; } | "$SDKM" --sdk_root="$ANDROID_HOME" "platforms;android-35" "build-tools;35.0.0" >/dev/null
fi
BT="$ANDROID_HOME/build-tools/35.0.0"
JAR="$ANDROID_HOME/platforms/android-35/android.jar"
B="$ROOT/android/build"
rm -rf "$B"; mkdir -p "$B/assets" "$B/classes" "$B/dex" "$ROOT/安装包"
python3 "$ROOT/tools/build_html.py" "$B/assets/index.html"
cp -r "$ROOT/web/voice" "$B/assets/voice"
"$BT/aapt2" compile --dir "$ROOT/android/res" -o "$B/res.zip"
"$BT/aapt2" link -I "$JAR" --manifest "$ROOT/android/AndroidManifest.xml" -A "$B/assets" -o "$B/a.apk" "$B/res.zip"
javac -nowarn -encoding UTF-8 --release 11 -classpath "$JAR" -d "$B/classes" \
  "$ROOT/android/src/cn/foxtrail/words/MainActivity.java"
"$BT/d8" --min-api 26 --lib "$JAR" --output "$B/dex" "$B"/classes/cn/foxtrail/words/*.class
(cd "$B/dex" && zip -q "$B/a.apk" classes.dex)
"$BT/zipalign" -f -p 4 "$B/a.apk" "$B/b.apk"
VER="$(sed -n 's/.*versionName="\([^"]*\)".*/\1/p' "$ROOT/android/AndroidManifest.xml")"
if [ -n "${FOX_KEYSTORE:-}" ]; then
  : "${FOX_ALIAS:?要设置 FOX_ALIAS}" "${FOX_STOREPASS:?要设置 FOX_STOREPASS}"
  OUT="$ROOT/安装包/小狐单词岛-$VER.apk"
else
  echo "注意：没有正式钥匙，用临时测试钥匙签名，不能覆盖安装到旧版上。"
  FOX_KEYSTORE="$ROOT/android/test.jks"; FOX_ALIAS=test; export FOX_STOREPASS=testtest
  [ -f "$FOX_KEYSTORE" ] || keytool -genkeypair -keystore "$FOX_KEYSTORE" -alias test -storepass testtest \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Test Only" >/dev/null 2>&1
  OUT="$ROOT/安装包/小狐单词岛-$VER-测试签名.apk"
fi
export FOX_STOREPASS
cp "$B/b.apk" "$B/s.apk"
"$BT/apksigner" sign --ks "$FOX_KEYSTORE" --ks-key-alias "$FOX_ALIAS" --ks-pass env:FOX_STOREPASS \
  --v1-signing-enabled true --v2-signing-enabled true --v3-signing-enabled true "$B/s.apk"
"$BT/apksigner" verify "$B/s.apk"
mv "$B/s.apk" "$OUT"; ls -la "$OUT"
