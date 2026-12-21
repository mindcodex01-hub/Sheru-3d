#!/usr/bin/env bash
set -euo pipefail

echo "==> 1/5 Building web bundle (dist/)..."
npm install --no-audit --no-fund
npm run build

echo "==> 2/5 Installing Capacitor 8 Android packages..."
npm install --no-audit --no-fund @capacitor/core@8 @capacitor/cli@8 @capacitor/android@8

echo "==> 3/5 Scaffolding and syncing Android project..."
if [ ! -d "android" ]; then
  npx cap add android
fi
npx cap sync android

echo "==> 4/5 Setting landscape orientation in AndroidManifest.xml..."
node --input-type=module -e "
import fs from 'node:fs';
const p = 'android/app/src/main/AndroidManifest.xml';
if (fs.existsSync(p)) {
  let xml = fs.readFileSync(p, 'utf8');
  if (!xml.includes('android:screenOrientation')) {
    xml = xml.replace(/<activity(\s)/, '<activity android:screenOrientation=\"sensorLandscape\"\$1');
    fs.writeFileSync(p, xml, 'utf8');
  }
}
"

echo "==> 5/5 Compiling real Android Debug APK via Gradle..."
cd android
chmod +x gradlew
./gradlew assembleDebug --no-daemon
cd ..

mkdir -p src
cp android/app/build/outputs/apk/debug/app-debug.apk src/SheruBhai3D.apk
echo "SUCCESS: APK created at src/SheruBhai3D.apk"
