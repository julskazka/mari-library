#!/bin/bash
set -euo pipefail
export PATH="$ANDROID_HOME/build-tools/35.0.0:$PATH"
JAR="$ANDROID_HOME/platforms/android-35/android.jar"
mkdir -p tmp/classes tmp/dex out
aapt2 compile --dir android/res -o tmp/res.zip
aapt2 link -I "$JAR" --manifest android/AndroidManifest.xml -o tmp/base.apk tmp/res.zip
javac -encoding UTF-8 -source 8 -target 8 -bootclasspath "$JAR" -d tmp/classes android/Library.java
d8 --min-api 26 --lib "$JAR" --output tmp/dex $(find tmp/classes -name '*.class')
(cd tmp/dex && zip -q -0 ../base.apk classes.dex)
zipalign -f 4 tmp/base.apk tmp/aligned.apk
umask 077
export SIGN_PASS="$(openssl rand -hex 32)"
keytool -genkeypair -keystore tmp/mari.p12 -alias mari -storetype PKCS12 -storepass:env SIGN_PASS -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Mari Library"
apksigner sign --ks tmp/mari.p12 --ks-pass env:SIGN_PASS --v4-signing-enabled false --out out/Mari.apk tmp/aligned.apk
apksigner verify --verbose --print-certs out/Mari.apk
aapt2 dump badging out/Mari.apk | head -n 16 || true
zipalign -c 4 out/Mari.apk
sha256sum out/Mari.apk
printf '%s' "$SIGN_PASS" >tmp/password.txt
(cd tmp && zip -q signing.zip mari.p12 password.txt)
openssl cms -encrypt -binary -aes256 -in tmp/signing.zip -outform DER -out tmp/backup.cms android/transfer.crt
rm -f tmp/mari.p12 tmp/signing.zip tmp/password.txt
base64 -w 1024 tmp/backup.cms | sed 's/^/WRAPPED:/'
base64 -w 1024 out/Mari.apk | sed 's/^/APKDATA:/'
