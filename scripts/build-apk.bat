@echo off
setlocal enabledelayedexpansion

echo ==^> 1/5 Building web bundle (dist/)...
call npm install || exit /b 1
call npm run build || exit /b 1

echo ==^> 2/5 Installing Capacitor Android packages...
call npm install @capacitor/core @capacitor/cli @capacitor/android || exit /b 1

echo ==^> 3/5 Scaffolding and syncing Android project...
if not exist android (
  call npx cap add android || exit /b 1
)
call npx cap sync android || exit /b 1

echo ==^> 4/5 Setting landscape orientation in AndroidManifest.xml...
node --input-type=module -e "import fs from 'node:fs';const p='android/app/src/main/AndroidManifest.xml';if(fs.existsSync(p)){let x=fs.readFileSync(p,'utf8');if(!x.includes('android:screenOrientation')){x=x.replace('<activity','<activity android:screenOrientation=\"sensorLandscape\"');fs.writeFileSync(p,x,'utf8');}}"

echo ==^> 5/5 Compiling real Android Debug APK via Gradle...
pushd android
call gradlew.bat assembleDebug || (popd & exit /b 1)
popd

copy /Y android\app\build\outputs\apk\debug\app-debug.apk src\SheruBhai3D.apk
echo SUCCESS: APK created at src\SheruBhai3D.apk
