#!/bin/sh
# Needs: aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 (Ubuntu/Debian) and a JDK.
set -e
cd "$(dirname "$0")"
JAR=/usr/lib/android-sdk/platforms/android-23/android.jar
rm -rf build && mkdir -p build/classes
[ -f release.keystore ] || keytool -genkeypair -keystore release.keystore -storepass silaibook -keypass silaibook -alias silaibook -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Silai Book"
javac -nowarn -source 8 -target 8 -bootclasspath $JAR -d build/classes $(find src -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=build/classes.dex build/classes
aapt package -f -M AndroidManifest.xml -S res -A assets -I $JAR --min-sdk-version 24 --target-sdk-version 34 --version-code 1 --version-name 1.0 -F build/unaligned.apk
(cd build && aapt add unaligned.apk classes.dex >/dev/null)
zipalign -f 4 build/unaligned.apk build/aligned.apk
apksigner sign --ks release.keystore --ks-pass pass:silaibook --key-pass pass:silaibook --out build/SilaiBook.apk build/aligned.apk
apksigner verify build/SilaiBook.apk
echo "Built build/SilaiBook.apk"
