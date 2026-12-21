# Sheru Bhai: Delhi Open World 3D — HopWeb Standalone Module Pack

Place your actual `.glb` assets into these folders:
- `assets/maps/delhi-map.glb`
- `assets/characters/sherubhai/sherubhai.glb`
- `assets/characters/tigeren/tigeren.glb`

## Files Included
- `index.html` — Entry point with ES6 import map for Three.js r170 + GLTFLoader
- `manifest.json` — Landscape fullscreen Android/HopWeb manifest
- `css/style.css` — Clean mobile HUD stylesheet
- `js/main.js` — WebGLRenderer, lighting, shadows, GLB loader bootstrap, game loop
- `js/world.js` — `GLTFLoader` map loader, optimized mobile materials, AABB collisions & raycast ground height
- `js/character.js` — Sheru Bhai & Tigeren loader, outfit color switcher, companion AI, smooth character switch
- `js/animations.js` — `THREE.AnimationMixer` controller for idle, walk, run, jump, drive, bike, and combat clips

## Running in HopWeb
1. Copy the `SheruBhai3D/` folder into your HopWeb projects directory.
2. Add your `.glb` models inside `assets/`.
3. Open `index.html` in HopWeb preview (with internet for CDN module import, or replace the importmap URLs with local copies of `three.module.js` and `GLTFLoader.js` for 100% offline APK builds).
