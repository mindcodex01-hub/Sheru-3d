/**
 * js/main.js
 * Sheru Bhai: Delhi Open World 3D (HopWeb Compatible ES6 Entry Module)
 * Sets up WebGLRenderer, ACESFilmic tone mapping, lighting, shadows, DelhiWorldLoader,
 * CharacterManager (Sheru Bhai <-> Tigeren switching), and the clamped 60fps loop.
 */
import * as THREE from 'three';
import { DelhiWorldLoader } from './world.js';
import { CharacterManager } from './character.js';

const container = document.getElementById('game-container') || document.body;

// 1. Renderer Setup
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// 2. Scene & Fog
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9ecbf5);
scene.fog = new THREE.FogExp2(0xc4dff7, 0.0028);

// 3. Camera
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 650);
camera.position.set(0, 6, 22);

// 4. Lighting Rig (Hemisphere Ambient + Warm Sun Directional Shadow Caster)
const hemiLight = new THREE.HemisphereLight(0xbbe1ff, 0x7b6a52, 0.9);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xfff1d2, 2.1);
sunLight.position.set(55, 85, 48);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
const d = 75;
sunLight.shadow.camera.left = -d;
sunLight.shadow.camera.right = d;
sunLight.shadow.camera.top = d;
sunLight.shadow.camera.bottom = -d;
sunLight.shadow.bias = -0.0005;
sunLight.shadow.normalBias = 0.03;
scene.add(sunLight);
scene.add(sunLight.target);

// 5. World & Characters
const world = new DelhiWorldLoader(scene);
const characters = new CharacterManager(scene, {
  onSwitch: (_, id) => {
    const badge = document.getElementById('char-badge');
    if (badge) badge.textContent = id === 'sheru' ? 'Sheru Bhai' : 'Tigeren';
  },
});

const keys = new Set();
window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'KeyT') {
    const next = characters.activeId === 'sheru' ? 'tigeren' : 'sheru';
    characters.switchCharacter(next);
  } else if (e.code === 'KeyF') {
    characters.getActive()?.anim.play('combat', 0.12);
  }
});
window.addEventListener('keyup', (e) => keys.delete(e.code));

document.getElementById('switch-btn')?.addEventListener('click', () => {
  const next = characters.activeId === 'sheru' ? 'tigeren' : 'sheru';
  characters.switchCharacter(next);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

async function init() {
  await Promise.all([
    world.loadMap('./assets/maps/delhi-map.glb'),
    characters.loadCharacters({
      sheruUrl: './assets/characters/sherubhai/sherubhai.glb',
      tigerenUrl: './assets/characters/tigeren/tigeren.glb',
    }),
  ]);

  const clock = new THREE.Clock();
  const camTarget = new THREE.Vector3();
  const desiredCam = new THREE.Vector3();

  function animate() {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;
    const active = characters.getActive();

    if (active) {
      let ix = 0;
      let iz = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) iz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) iz += 1;
      const mag = Math.hypot(ix, iz);
      const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');

      let animState = 'idle';
      if (mag > 0.05) {
        const speed = (sprint ? 11.5 : 6.4) * dt;
        const nx = active.root.position.x + (ix / mag) * speed;
        const nz = active.root.position.z + (iz / mag) * speed;
        const resolved = world.resolveCollision(nx, active.root.position.y, nz, 0.55);
        active.root.position.x = resolved.x;
        active.root.position.z = resolved.z;
        active.yaw = Math.atan2(ix, iz);
        active.root.rotation.y = active.yaw;
        animState = sprint ? 'run' : 'walk';
      }

      const groundY = world.getGroundHeight(active.root.position.x, active.root.position.z, 25);
      active.root.position.y = THREE.MathUtils.lerp(active.root.position.y, groundY, 1 - Math.exp(-12 * dt));

      characters.update(dt, elapsed, mag > 0 ? (sprint ? 1.0 : 0.6) : 0, animState);

      sunLight.position.set(active.root.position.x + 55, 85, active.root.position.z + 48);
      sunLight.target.position.copy(active.root.position);

      desiredCam.set(active.root.position.x, active.root.position.y + 4.2, active.root.position.z + 9.5);
      camera.position.lerp(desiredCam, 1 - Math.exp(-6 * dt));
      camTarget.set(active.root.position.x, active.root.position.y + 1.4, active.root.position.z);
      camera.lookAt(camTarget);
    }

    renderer.render(scene, camera);
  }

  animate();
}

init();
