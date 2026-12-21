# Sheru Bhai: Delhi Open World 3D — Android APK Packaging & Architecture Guide

## 1. Project Folder Structure

```
/
├── server.ts                         # Express backend API (port 3000) + Vite dev middleware
├── data/
│   └── sheru_db.json                 # Auto-created atomic JSON database (save state + bank ledger)
├── public/
│   └── SheruBhai3D/
│       ├── index.html                # Standalone HopWeb ES6 entry point
│       ├── manifest.json             # Web App Manifest
│       ├── css/style.css
│       ├── js/
│       │   ├── main.js               # Core Three.js renderer & loop
│       │   ├── world.js              # GLTFLoader + delhi-map.glb collision setup
│       │   ├── character.js          # Sheru Bhai & Tigeren character loader
│       │   └── animations.js         # AnimationMixer state transitions
│       └── ANDROID_APK_GUIDE.md      # This guide
└── src/
    ├── App.tsx                       # Root shell mounting WebGL canvas + UI modals
    ├── components/
    │   ├── HudOverlay.tsx            # Upper-left money/200HP/wanted, Day/Rain, top-right minimap
    │   ├── MinimapRadar.tsx          # Interactive clickable circle/square minimap with route guidance
    │   ├── WeaponWheel.tsx           # 3-active-slot radial quick-slot wheel
    │   ├── GunShopModal.tsx          # Royal Arms Luxury Gun Shop + Arjun NPC greeting
    │   ├── BackpackModal.tsx         # Stash for weapons purchased beyond 3 quick-slots
    │   ├── SmartphoneModal.tsx       # Sheru OS + Sheru Bank + Vehicles + Map + Settings
    │   ├── DefeatModal.tsx           # 0 HP / 200 damage defeat & respawn overlay
    │   ├── WardrobeModal.tsx         # Mansion Dressing Room preview
    │   ├── PauseModal.tsx            # Pause & quick switch
    │   └── TitleScreen.tsx
    └── game/
        ├── types.ts                  # Shared simulation & snapshot interfaces
        ├── catalog.ts                # 50 cars, 20 bikes, 3 helis, 9 guns, outfits, POIs
        ├── textures.ts               # Procedural canvas textures (signs, cash bills, shadows)
        ├── audio.ts                  # Procedural Web Audio SFX (weapons, rain, siren, cash)
        ├── storage.ts                # LocalStorage + /api/* backend sync helper
        ├── characters.ts             # Sheru Bhai, Tigeren & NPC 3D rigs
        ├── vehicles.ts               # Cars, bikes, helicopters 3D builders
        ├── weapons.ts                # 9 distinct 3D weapon builders
        ├── world.ts                  # Delhi estate, Ghop Ghop Intl HQ, Gun Shop, Club, Rain, Cash bills
        └── engine.ts                 # Simulation loop, day/dusk/night cycle, AI, police, physics
```

## 2. Backend API Endpoints (`server.ts`)

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | Service status check |
| `/api/state` | `GET` | Retrieve saved player state & Sheru Bank ledger |
| `/api/save` | `POST` | Atomically save full `SavedState` JSON to `data/sheru_db.json` |
| `/api/bank/tx` | `POST` | Append a Sheru Bank transaction (`label`, `amount`) |
| `/api/bank/ledger` | `GET` | Return latest 40 bank ledger entries |
| `/api/reset` | `POST` | Reset saved server state & ledger |

> **Offline Fallback:** In HopWeb or an offline Android APK WebView where `/api/*` is unreachable, `src/game/storage.ts` silently falls back to `localStorage` (`sheru_bhai_delhi_v2`) so the game remains 100% playable offline.

## 3. Step-by-Step Android APK Packaging (Capacitor + Gradle)

### Prerequisites
- Node.js 20+
- Android Studio (with Android SDK Platform 34+ & Build Tools)
- Java JDK 17

### Step 1: Build the Web Bundle
```bash
npm install
npm run build
```
This outputs the optimized static web app into `dist/`.

### Step 2: Add Capacitor & Android Platform
```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "Sheru Bhai 3D" "com.sherubhai.delhi3d" --web-dir=dist
npx cap add android
npx cap sync android
```

### Step 3: Lock Landscape Orientation (Recommended for 16:9 HUD)
In `android/app/src/main/AndroidManifest.xml`, add `android:screenOrientation="sensorLandscape"` to the `<activity android:name=".MainActivity" ...>` tag.

### Step 4: Plug In Your Custom App Icon / Logo
Option A — Manual placement (replace PNG files with your logo):
- `android/app/src/main/res/mipmap-mdpi/ic_launcher.png` (48×48)
- `android/app/src/main/res/mipmap-hdpi/ic_launcher.png` (72×72)
- `android/app/src/main/res/mipmap-xhdpi/ic_launcher.png` (96×96)
- `android/app/src/main/res/mipmap-xxhdpi/ic_launcher.png` (144×144)
- `android/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png` (192×192)
*(Also replace `ic_launcher_round.png` and `ic_launcher_foreground.png` in the same folders.)*

Option B — Automatic generation via `@capacitor/assets`:
1. Place a `1024×1024` icon at `assets/icon-only.png` (and optional splash at `assets/splash.png`).
2. Run:
```bash
npm install -D @capacitor/assets
npx capacitor-assets generate --android
```

### Step 5: Build the APK via Gradle or Android Studio
**Command-line Debug APK:**
```bash
cd android
./gradlew assembleDebug
```
Output APK: `android/app/build/outputs/apk/debug/app-debug.apk`

**Signed Release APK (for Play Store / distribution):**
1. Open the `android/` folder in Android Studio: `npx cap open android`
2. Go to **Build → Generate Signed Bundle / APK → APK**
3. Create/select your `.jks` keystore and choose **release**.
4. Output APK: `android/app/build/outputs/apk/release/app-release.apk`

### Step 6: Optional — HopWeb Offline Packaging
Copy the contents of `public/SheruBhai3D/` into a HopWeb project folder, place your `delhi-map.glb`, `sheru-bhai.glb`, and `tigeren.glb` inside `assets/models/`, and export directly inside HopWeb.

## 4. Notable TODO Markers for Native / AAA Extensions
- `src/game/engine.ts` (`applyDamage`): Add native physics ragdoll drop animation when Sheru Bhai reaches 0 HP.
- `src/game/world.ts` (`rainPoints`): Upgrade particle rain streaks to volumetric ground ripple & planar wet-reflection shaders on high-end GPUs.
