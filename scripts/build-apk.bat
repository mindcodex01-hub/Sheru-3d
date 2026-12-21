@echo off
setlocal enabledelayedexpansion

echo ==^> 1/5 Building web bundle (dist/)...
call npm install --no-audit --no-fund || exit /b 1
call npm run build || exit /b 1

echo ==^> 2/5 Installing Capacitor 8 Android packages...
call npm install --no-audit --no-fund @capacitor/core@8 @capacitor/cli@8 @capacitor/android@8 || exit /b 1

echo ==^> 3/5 Scaffolding and syncing Android project...
if not exist android (
  call npx cap add android || exit /b 1
)
call npx cap sync android || exit /b 1

echo ==^> 4/5 Setting landscape orientation in AndroidManifest.xml...
node --input-type=module -e "import fs from 'node:fs';const p='android/app/src/main/AndroidManifest.xml';if(fs.existsSync(p)){let x=fs.readFileSync(p,'utf8');if(!x.includes('android:screenOrientation')){x=x.replace(/<activity(\s)/,'<activity android:screenOrientation=\"sensorLandscape\"$1');fs.writeFileSync(p,x,'utf8');}}"

echo ==^> 5/5 Compiling real Android Debug APK via Gradle...
pushd android
call gradlew.bat assembleDebug --no-daemon || (popd & exit /b 1)
popd

if not exist src mkdir src
copy /Y android\app\build\outputs\apk\debug\app-debug.apk src\SheruBhai3D.apk
echo SUCCESS: APK created at src\SheruBhai3D.apk
