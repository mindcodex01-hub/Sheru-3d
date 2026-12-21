import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { SoundEngine } from './audio';
import {
  BIKES_CATALOG,
  CARS_CATALOG,
  DELHI_POIS,
  HELIS_CATALOG,
  OUTFITS_CATALOG,
  WEAPONS_CATALOG,
} from './catalog';
import { AnimState, CharacterRig, createCharacterRig } from './characters';
import {
  loadSavedGame,
  recordBankTransaction,
  resetSavedGame,
  saveGame,
  saveStateToBackend,
  syncStateFromBackend,
} from './storage';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  CameraMode,
  CharacterId,
  ControlMode,
  DamageTick,
  GamePhase,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  NearbyPrompt,
  RoutePoint,
  SavedState,
  VehicleCustomization,
} from './types';
import { buildBikeInstance, buildCarInstance, buildHeliInstance, VehicleInstance } from './vehicles';
import { buildWeaponMesh } from './weapons';
import { buildDelhiWorld, DelhiWorld } from './world';

// Cycle durations requested by user: ~7m Day (420s), ~3m Dusk (180s), ~10m Night (600s) => 1200s per day
const DAY_SEC = 420;
const DUSK_SEC = 180;
const NIGHT_SEC = 600;
const TOTAL_CYCLE_SEC = DAY_SEC + DUSK_SEC + NIGHT_SEC;

const MAX_HP = 200;

// Pre-allocated scratch vectors (zero GC in loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camPos = new THREE.Vector3();

interface BulletTracer {
  mesh: THREE.Mesh;
  life: number;
}

interface SparkParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
}

interface PoliceUnit {
  car: VehicleInstance;
  sirenBarR: THREE.MeshStandardMaterial;
  sirenBarB: THREE.MeshStandardMaterial;
  shootTimer: number;
  hp: number;
}

export class SheruGameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: HudSnapshot) => void;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private tex: ProceduralTexturePack;
  private world: DelhiWorld;
  private sound = new SoundEngine();
  private isSoftwareGl = false;
  private gltfLoader = new GLTFLoader();
  private customMapGroup: THREE.Group | null = null;

  // Characters & Weapons
  private sheruRig: CharacterRig;
  private tigerenRig: CharacterRig;
  private activeChar: CharacterId = 'sheru';
  private weaponMeshes: THREE.Group[] = [];
  private equippedWeaponIndex = -1;
  private weaponWheelOpen = false;
  private magAmmo: number[] = WEAPONS_CATALOG.map((w) => w.magSize);
  private reserveAmmo: number[] = WEAPONS_CATALOG.map((w) => w.magSize * 6);
  private reloading = false;
  private reloadTimer = 0;
  private fireCooldown = 0;
  private recoilAmt = 0;
  private muzzleFlash: THREE.Mesh;
  private muzzleTimer = 0;
  private tracers: BulletTracer[] = [];
  private sparks: SparkParticle[] = [];

  // Vehicles & Police
  private vehicles: VehicleInstance[] = [];
  private trafficVehicles: VehicleInstance[] = [];
  private policeUnits: PoliceUnit[] = [];
  private activeVehicle: VehicleInstance | null = null;
  private nextVehUid = 1;
  private wantedLevel = 0;
  private sirenTimer = 0;

  // Economy & Weather
  private companyRevTimer = 0;
  private isRaining = false;
  private rainRemainingSec = 0;
  private nextRainCheckSec = 45;

  // Player state
  private save: SavedState;
  private phase: GamePhase = 'title';
  private mode: ControlMode = 'foot';
  private cameraMode: CameraMode = 'chase';
  private playerX = 0;
  private playerY = 0;
  private playerZ = 12;
  private playerVy = 0;
  private playerYaw = Math.PI;
  private grounded = true;
  private health = MAX_HP;
  private damageFlash = 0;
  private totalDamageTaken = 0;
  private lastDamageTick: DamageTick | null = null;
  private tickIdSeq = 1;
  private stamina = 100;
  private boostActive = false;
  private boostTimer = 0;
  private boostCooldown = 0;
  private punchTimer = 0;
  private stepTimer = 0;
  private stuntText = '';
  private stuntBonus = 0;
  private stuntTickTimer = 0;
  private cameraShake = 0;
  private waypointId: string | null = null;
  private routeTarget: RoutePoint | null = null;
  private routeLabel = '';
  private toastMsg: string | null = null;
  private toastTimer = 0;
  private targetsHit = 0;

  // Camera
  private orbitYaw = Math.PI;
  private orbitPitch = 0.24;
  private isDraggingCam = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private wardrobeSpin = 0;

  // Loop
  private elapsed = 0;
  private frameId = 0;
  private lastTime = 0;
  private hudTimer = 0;
  private autoSaveTimer = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private currentFps = 60;
  private disposed = false;

  // Inputs
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private touchButtons = {
    gas: false,
    brake: false,
    reverse: false,
    steerLeft: false,
    steerRight: false,
    wheelie: false,
    endo: false,
    sprint: false,
    fire: false,
    heliUp: false,
    heliDown: false,
  };

  constructor(container: HTMLElement, onSnapshot: (snap: HudSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.save = loadSavedGame();
    this.activeChar = this.save.activeCharacter;
    this.sound.setVolumes(this.save.settings.sfxVolume, this.save.settings.musicVolume, this.save.settings.muted);

    // Sync full validated state from backend sheru_db.json if available
    syncStateFromBackend().then((payload) => {
      if (this.disposed || !payload?.state) return;
      const st = payload.state;
      if (typeof st.cash === 'number' && Number.isFinite(st.cash)) this.save.cash = st.cash;
      if (typeof st.unlimitedMoney === 'boolean') this.save.unlimitedMoney = st.unlimitedMoney;
      if (typeof st.companyBalance === 'number' && Number.isFinite(st.companyBalance)) this.save.companyBalance = st.companyBalance;
      if (typeof st.dayCount === 'number' && Number.isFinite(st.dayCount)) this.save.dayCount = Math.max(1, Math.round(st.dayCount));
      if (typeof st.cycleSeconds === 'number' && Number.isFinite(st.cycleSeconds)) this.save.cycleSeconds = Math.max(0, st.cycleSeconds % TOTAL_CYCLE_SEC);
      if (typeof st.score === 'number' && Number.isFinite(st.score)) this.save.score = st.score;
      if (st.activeCharacter === 'sheru' || st.activeCharacter === 'tigeren') {
        this.save.activeCharacter = st.activeCharacter;
        this.activeChar = st.activeCharacter;
      }
      if (typeof st.outfitId === 'string' && st.outfitId) this.save.outfitId = st.outfitId;
      if (typeof st.shadesId === 'string' && st.shadesId) this.save.shadesId = st.shadesId;
      if (typeof st.shoeColor === 'string' && st.shoeColor) this.save.shoeColor = st.shoeColor;
      if (typeof st.tigerenOutfitId === 'string' && st.tigerenOutfitId) this.save.tigerenOutfitId = st.tigerenOutfitId;
      if (Array.isArray(st.ownedCars) && st.ownedCars.length) this.save.ownedCars = st.ownedCars;
      if (Array.isArray(st.ownedBikes) && st.ownedBikes.length) this.save.ownedBikes = st.ownedBikes;
      if (Array.isArray(st.ownedHelis) && st.ownedHelis.length) this.save.ownedHelis = st.ownedHelis;
      if (Array.isArray(st.ownedGuns) && st.ownedGuns.length) this.save.ownedGuns = st.ownedGuns;
      if (Array.isArray(st.activeGunSlots) && st.activeGunSlots.length) this.save.activeGunSlots = st.activeGunSlots.slice(0, 3);
      if (Array.isArray(st.backpackGuns)) this.save.backpackGuns = st.backpackGuns;
      if (st.vehicleCustom && typeof st.vehicleCustom === 'object') this.save.vehicleCustom = st.vehicleCustom;
      if (st.settings && typeof st.settings === 'object') {
        this.save.settings = { ...this.save.settings, ...st.settings };
        this.applyGraphicsQuality(this.save.settings.graphics);
        this.sound.setVolumes(this.save.settings.sfxVolume, this.save.settings.musicVolume, this.save.settings.muted);
      }
      const sheruOutfit = OUTFITS_CATALOG.find((o) => o.id === this.save.outfitId) || OUTFITS_CATALOG[0];
      const tigerenOutfit = OUTFITS_CATALOG.find((o) => o.id === this.save.tigerenOutfitId) || OUTFITS_CATALOG[5];
      this.sheruRig?.applyOutfit(sheruOutfit, this.save.shadesId, this.save.shoeColor);
      this.tigerenRig?.applyOutfit(tigerenOutfit, 'none');
      this.attachWeaponsToActive();
      this.emitSnapshot();
    });

    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.applyGraphicsQuality(this.save.settings.graphics);
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ecbf5);
    this.scene.fog = new THREE.FogExp2(0xc4dff7, 0.0028);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(
      62,
      (container.clientWidth || window.innerWidth) / (container.clientHeight || window.innerHeight),
      0.2,
      680,
    );

    this.hemiLight = new THREE.HemisphereLight(0xbbe1ff, 0x7b6a52, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d2, 2.2);
    this.sunLight.position.set(55, 86, 48);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 75;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 260;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    const rimLight = new THREE.DirectionalLight(0xaad4ff, 0.48);
    rimLight.position.set(-40, 28, -45);
    this.scene.add(rimLight);

    this.tex = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());
    this.world = buildDelhiWorld(this.tex);
    this.scene.add(this.world.group);

    const sheruOutfit = OUTFITS_CATALOG.find((o) => o.id === this.save.outfitId) || OUTFITS_CATALOG[0];
    const tigerenOutfit = OUTFITS_CATALOG.find((o) => o.id === this.save.tigerenOutfitId) || OUTFITS_CATALOG[5];
    this.sheruRig = createCharacterRig(false, sheruOutfit, this.save.shadesId, this.tex.contactShadow);
    this.tigerenRig = createCharacterRig(true, tigerenOutfit, 'none', this.tex.contactShadow);
    this.sheruRig.applyOutfit(sheruOutfit, this.save.shadesId, this.save.shoeColor);

    this.playerX = THREE.MathUtils.clamp(this.save.lastPos.x, -160, 160);
    this.playerZ = THREE.MathUtils.clamp(this.save.lastPos.z, -100, 160);
    this.playerYaw = this.save.lastPos.yaw || Math.PI;
    this.orbitYaw = this.playerYaw;
    this.sheruRig.root.position.set(this.playerX, 0, this.playerZ);
    this.tigerenRig.root.position.set(this.playerX - 2.3, 0, this.playerZ + 1.1);
    this.scene.add(this.sheruRig.root, this.tigerenRig.root);

    this.weaponMeshes = WEAPONS_CATALOG.map((w) => {
      const m = buildWeaponMesh(w);
      m.visible = false;
      return m;
    });
    this.muzzleFlash = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 6, 6),
      new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.92 }),
    );
    this.muzzleFlash.visible = false;
    this.scene.add(this.muzzleFlash);
    this.attachWeaponsToActive();

    this.spawnInitialFleet();
    this.updateAtmosphere(0);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.lastTime = performance.now();
    this.emitSnapshot();
    this.loop(this.lastTime);
  }

  private attachWeaponsToActive() {
    const rig = this.getActiveRig();
    this.weaponMeshes.forEach((m, i) => {
      rig.weaponMount.add(m);
      m.visible = i === this.equippedWeaponIndex;
    });
  }

  private getActiveRig(): CharacterRig {
    return this.activeChar === 'sheru' ? this.sheruRig : this.tigerenRig;
  }

  private getCompanionRig(): CharacterRig {
    return this.activeChar === 'sheru' ? this.tigerenRig : this.sheruRig;
  }

  private spawnInitialFleet() {
    const carSpots: Array<[string, number, number, number]> = [
      ['mclaren_720s_gold', 24, -10, -Math.PI / 2],
      ['rolls_royce_dawn_gold', 24, -16.5, -Math.PI / 2],
      ['mercedes_gwagon_gold', 12, -10, 0.25],
      ['porsche_911_gt3rs', -16, -6, 0.35],
      ['lamborghini_aventador', 94, 48, -Math.PI / 2],
      ['bugatti_chiron', 102, 48, -Math.PI / 2],
      ['maruti_swift', -26, 46, 0],
      ['mahindra_thar', 52, 62, 0.4],
    ];
    for (const [id, x, z, yaw] of carSpots) {
      const spec = CARS_CATALOG.find((c) => c.id === id);
      if (spec) {
        const v = buildCarInstance(`veh_${this.nextVehUid++}`, spec, this.save.vehicleCustom[id], this.tex.contactShadow, x, z, yaw);
        this.vehicles.push(v);
        this.scene.add(v.root);
      }
    }

    const bikeSpots: Array<[string, number, number, number]> = [
      ['suzuki_hayabusa', 16, -4, Math.PI / 4],
      ['hero_honda_splendor', -8, 6, 0],
      ['bajaj_pulsar_ns200', 88, -16, Math.PI / 2],
      ['royal_enfield_classic', 18, 22, -Math.PI / 3],
    ];
    for (const [id, x, z, yaw] of bikeSpots) {
      const spec = BIKES_CATALOG.find((b) => b.id === id);
      if (spec) {
        const v = buildBikeInstance(`veh_${this.nextVehUid++}`, spec, this.save.vehicleCustom[id], this.tex.contactShadow, x, z, yaw);
        this.vehicles.push(v);
        this.scene.add(v.root);
      }
    }

    const heliSpec = HELIS_CATALOG[0];
    const heli = buildHeliInstance(`veh_${this.nextVehUid++}`, heliSpec, this.save.vehicleCustom[heliSpec.id], this.tex.contactShadow, -30, -8, Math.PI / 6);
    this.vehicles.push(heli);
    this.scene.add(heli.root);

    const trafficIds = ['maruti_alto', 'maruti_dzire', 'hyundai_creta', 'tata_nexon', 'toyota_fortuner', 'bmw_m5', 'audi_rs7', 'vw_virtus'];
    trafficIds.forEach((id, idx) => {
      const spec = CARS_CATALOG.find((c) => c.id === id)!;
      const dir = idx % 2 === 0 ? 1 : -1;
      const laneZ = dir > 0 ? 37.2 : 30.8;
      const startX = -150 + idx * 42;
      const car = buildCarInstance(`traf_${idx}`, spec, undefined, this.tex.contactShadow, startX, laneZ, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      car.isTraffic = true;
      car.trafficDir = dir;
      car.trafficAxis = 'x';
      car.trafficLane = laneZ;
      car.speed = 9 + (idx % 3) * 2.5;
      this.trafficVehicles.push(car);
      this.scene.add(car.root);
    });
  }

  private onContextLost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  };

  private onContextRestored = () => {
    if (this.disposed) return;
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  };

  private bindEvents() {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    dom.addEventListener('webglcontextlost', this.onContextLost);
    dom.addEventListener('webglcontextrestored', this.onContextRestored);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onResize = () => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    Object.keys(this.touchButtons).forEach((k) => {
      this.touchButtons[k as keyof typeof this.touchButtons] = false;
    });
    this.joyX = 0;
    this.joyY = 0;
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    this.sound.unlock();
    const wasDown = this.keys.has(code);
    this.keys.add(code);
    if (wasDown) return;

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space')) {
      this.startGame();
      return;
    }

    if (code === 'Escape') {
      if (this.weaponWheelOpen) {
        this.weaponWheelOpen = false;
      } else if (['phone', 'wardrobe', 'gunshop', 'backpack'].includes(this.phase)) {
        this.setPhase('playing');
      } else if (this.phase === 'playing') {
        this.setPhase('paused');
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      this.emitSnapshot();
      return;
    }

    if (this.phase !== 'playing') return;

    if (code === 'KeyP' || code === 'KeyM') {
      this.setPhase('phone');
    } else if (code === 'KeyB') {
      this.setPhase('backpack');
    } else if (code === 'KeyG') {
      this.tossCash();
    } else if (code === 'KeyN') {
      this.toggleMute();
    } else if (code === 'KeyC') {
      this.cycleCamera();
    } else if (code === 'KeyQ') {
      this.triggerBoost();
    } else if (code === 'Tab' || code === 'Digit1') {
      this.toggleWeaponWheel();
    } else if (code === 'KeyR' && this.mode === 'foot' && this.equippedWeaponIndex >= 0) {
      this.startReload();
    } else if (code === 'KeyE' || code === 'KeyF') {
      if (this.mode !== 'foot') {
        this.exitVehicle();
      } else {
        this.interactNearest();
      }
    } else if (code === 'Space' && this.mode === 'foot') {
      this.jump();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent) => {
    this.sound.unlock();
    if (this.phase === 'playing' || this.phase === 'wardrobe') {
      this.isDraggingCam = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (!this.isDraggingCam) return;
    const dx = e.clientX - this.lastDragX;
    const dy = e.clientY - this.lastDragY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    const sens = 0.0055 * this.save.settings.sensitivity;
    if (this.phase === 'wardrobe') {
      this.wardrobeSpin += dx * 0.012;
    } else {
      this.orbitYaw -= dx * sens;
      this.orbitPitch = THREE.MathUtils.clamp(this.orbitPitch + dy * sens, -0.15, 0.92);
    }
  };

  private onPointerUp = () => {
    this.isDraggingCam = false;
  };

  // =============================================
  // PUBLIC API FOR REACT HUD / MODALS
  // =============================================
  startGame() {
    this.sound.unlock();
    this.sound.playClick();
    this.phase = 'playing';
    this.orbitYaw = this.playerYaw;
    this.showToast('Welcome to Delhi, Sheru Bhai!');
    this.emitSnapshot();
  }

  setPhase(p: GamePhase) {
    this.sound.unlock();
    this.sound.playClick();
    if (p === 'wardrobe') {
      if (this.mode !== 'foot') this.exitVehicle();
      this.weaponWheelOpen = false;
      this.wardrobeSpin = 0;
    }
    if (p !== 'playing') {
      this.touchButtons.fire = false;
      this.touchButtons.gas = false;
    }
    this.phase = p;
    this.emitSnapshot();
  }

  setJoystick(x: number, y: number) {
    this.joyX = THREE.MathUtils.clamp(x, -1, 1);
    this.joyY = THREE.MathUtils.clamp(y, -1, 1);
  }

  setTouchButton(name: keyof typeof this.touchButtons, down: boolean) {
    this.sound.unlock();
    this.touchButtons[name] = down;
  }

  toggleMute() {
    this.save.settings.muted = !this.save.settings.muted;
    this.sound.setVolumes(this.save.settings.sfxVolume, this.save.settings.musicVolume, this.save.settings.muted);
    this.sound.setRain(this.isRaining);
    this.persist();
    this.emitSnapshot();
  }

  toggleUnlimitedMoney() {
    this.save.unlimitedMoney = !this.save.unlimitedMoney;
    this.sound.playPurchase();
    this.showToast(this.save.unlimitedMoney ? 'Sandbox Unlimited Money ON' : 'Normal Economy Mode');
    this.persist();
    this.emitSnapshot();
  }

  toggleRain() {
    this.isRaining = !this.isRaining;
    this.rainRemainingSec = this.isRaining ? 210 : 0;
    this.sound.setRain(this.isRaining);
    this.showToast(this.isRaining ? 'Delhi Rain Started' : 'Clear Skies');
    this.emitSnapshot();
  }

  tossCash() {
    this.sound.unlock();
    if (this.phase !== 'playing') return;
    if (!this.save.unlimitedMoney && this.save.cash < 100) {
      this.showToast('Need $100 to toss cash!');
      return;
    }
    if (!this.save.unlimitedMoney) {
      this.save.cash -= 100;
    }
    this.world.spawnCashBills(this.playerX, this.playerY, this.playerZ, 14);
    this.sound.playCashToss();
    this.showToast('Tossed $100 into the air!');
    this.emitSnapshot();
  }

  claimCompanyRevenue() {
    if (this.save.companyBalance <= 0) {
      this.showToast('Ghop Ghop Intl revenue is building...');
      return;
    }
    const amt = Math.round(this.save.companyBalance);
    this.save.cash += amt;
    this.save.companyBalance = 0;
    this.sound.playCash();
    recordBankTransaction('Ghop Ghop International Payout', amt);
    this.showToast(`Transferred $${amt.toLocaleString()} to Sheru Bank!`);
    this.persist();
    this.emitSnapshot();
  }

  payBail() {
    if (this.wantedLevel <= 0) return;
    const cost = this.wantedLevel * 1000;
    if (!this.save.unlimitedMoney && this.save.cash < cost) {
      this.showToast(`Need $${cost.toLocaleString()} for Police Bail`);
      return;
    }
    if (!this.save.unlimitedMoney) this.save.cash -= cost;
    this.clearWanted();
    recordBankTransaction('Delhi Police Bail Settlement', -cost);
    this.sound.playPurchase();
    this.showToast('Wanted Level Cleared!');
    this.persist();
    this.emitSnapshot();
  }

  private clearWanted() {
    this.wantedLevel = 0;
    for (const p of this.policeUnits) {
      this.scene.remove(p.car.root);
    }
    this.policeUnits = [];
    for (const n of this.world.npcs) n.hostile = false;
  }

  applyDamage(amount: number, source: string) {
    if (this.phase !== 'playing' || this.health <= 0) return;
    const dmg = Math.max(1, Math.round(amount));
    this.health = Math.max(0, this.health - dmg);
    this.totalDamageTaken += dmg;
    this.damageFlash = 1.0;
    this.cameraShake = Math.max(this.cameraShake, 0.28);
    this.lastDamageTick = { id: this.tickIdSeq++, amount: dmg, age: 0 };
    this.sound.playDamage();

    if (this.health <= 0) {
      // TODO: Integrate native physics ragdoll drop for Sheru Bhai on defeat
      this.showToast(`Defeated by ${source}!`);
      this.setPhase('defeated');
      return;
    }
    this.emitSnapshot();
  }

  respawnAtMansion() {
    this.health = MAX_HP;
    this.totalDamageTaken = 0;
    this.damageFlash = 0;
    this.lastDamageTick = null;
    this.playerVy = 0;
    this.grounded = true;
    this.boostActive = false;
    this.boostTimer = 0;
    this.reloading = false;
    this.weaponWheelOpen = false;
    this.clearWanted();
    if (this.mode !== 'foot') this.exitVehicle();
    this.playerX = 0;
    this.playerY = 0;
    this.playerZ = 12;
    this.playerYaw = Math.PI;
    this.orbitYaw = Math.PI;
    this.getActiveRig().root.position.set(0, 0, 12);
    this.getCompanionRig().root.position.set(-2.2, 0, 13);
    this.setPhase('playing');
    this.showToast('Respawned at Sheru Mansion (200 HP)');
  }

  cycleCamera() {
    const order: CameraMode[] = ['chase', 'close', 'cinematic', 'fpv'];
    const idx = order.indexOf(this.cameraMode);
    this.cameraMode = order[(idx + 1) % order.length];
    this.sound.playClick();
    this.showToast(`Camera: ${this.cameraMode.toUpperCase()}`);
    this.emitSnapshot();
  }

  triggerBoost() {
    if (this.boostCooldown > 0 || this.boostActive) return;
    this.boostActive = true;
    this.boostTimer = 5.0;
    this.boostCooldown = 10.0;
    this.stamina = 100;
    this.sound.playBoost();
    this.showToast('Lion Lightning Boost!');
    this.emitSnapshot();
  }

  jump() {
    if (this.mode === 'foot' && this.grounded) {
      this.playerVy = 8.4;
      this.grounded = false;
      this.sound.playJump();
    }
  }

  triggerPrimaryAction() {
    this.sound.unlock();
    if (this.mode !== 'foot') {
      this.sound.playHorn();
      return;
    }
    if (this.equippedWeaponIndex >= 0) {
      this.fireWeapon();
    } else {
      this.punchTimer = 0.28;
      this.sound.playPunch();
      this.cameraShake = Math.max(this.cameraShake, 0.14);
      const fx = Math.sin(this.playerYaw);
      const fz = Math.cos(this.playerYaw);
      for (const t of this.world.targets) {
        if (t.respawnTimer > 0) continue;
        const dx = t.x - this.playerX;
        const dz = t.z - this.playerZ;
        const dist = Math.hypot(dx, dz);
        if (dist < 2.8 && (dx * fx + dz * fz) / Math.max(0.01, dist) > 0.2) {
          this.damageTarget(t, 35);
        }
      }
      // Provoke nearby citizens if punched -> NPC retaliation + Police wanted level!
      for (const n of this.world.npcs) {
        if (n.role !== 'citizen' && n.role !== 'guard') continue;
        if (Math.hypot(n.x - this.playerX, n.z - this.playerZ) < 3.6) {
          n.hostile = true;
          this.raiseWanted(1, 'Assault reported! Police dispatched');
          break;
        }
      }
    }
  }

  private raiseWanted(minStars: number, reason: string) {
    if (this.wantedLevel < minStars) {
      this.wantedLevel = Math.min(3, minStars);
      this.showToast(reason);
    }
    this.ensurePoliceSpawned();
  }

  private ensurePoliceSpawned() {
    const desired = Math.min(3, this.wantedLevel);
    while (this.policeUnits.length < desired) {
      const idx = this.policeUnits.length;
      const spec = CARS_CATALOG.find((c) => c.id === 'mahindra_scorpio') || CARS_CATALOG[0];
      const ang = (idx * Math.PI) / 1.5 + Math.random() * 0.5;
      const px = THREE.MathUtils.clamp(this.playerX + Math.cos(ang) * 48, -140, 140);
      const pz = THREE.MathUtils.clamp(this.playerZ + Math.sin(ang) * 48, -90, 145);
      const car = buildCarInstance(`pol_${Date.now()}_${idx}`, spec, {
        color: '#0f172a',
        rimColor: '#e2e8f0',
        neonColor: 'none',
        spoiler: false,
        engineLevel: 2,
        handlingLevel: 2,
      }, this.tex.contactShadow, px, pz, 0);

      // Add flashing red/blue police lightbar on roof
      const sirenBarR = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 2.0 });
      const sirenBarB = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 0.4 });
      const barR = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.34), sirenBarR);
      barR.position.set(-0.34, 2.0, 0.1);
      const barB = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.34), sirenBarB);
      barB.position.set(0.34, 2.0, 0.1);
      car.bodyGroup.add(barR, barB);

      this.scene.add(car.root);
      this.policeUnits.push({ car, sirenBarR, sirenBarB, shootTimer: 1.5 + idx * 0.4, hp: 120 });
    }
  }

  toggleWeaponWheel(force?: boolean) {
    if (this.mode !== 'foot') return;
    this.weaponWheelOpen = force !== undefined ? force : !this.weaponWheelOpen;
    this.sound.playClick();
    this.emitSnapshot();
  }

  equipWeapon(index: number) {
    this.sound.unlock();
    if (index >= 0 && !this.save.ownedGuns.includes(index)) {
      this.showToast('Purchase this gun at Royal Arms Shop!');
      return;
    }
    this.equippedWeaponIndex = index;
    this.reloading = false;
    this.reloadTimer = 0;
    this.weaponWheelOpen = false;
    this.attachWeaponsToActive();
    this.sound.playReload();
    if (index >= 0) {
      this.showToast(`Equipped: ${WEAPONS_CATALOG[index].name}`);
    } else {
      this.showToast('Unarmed');
    }
    this.emitSnapshot();
  }

  buyWeapon(index: number) {
    const spec = WEAPONS_CATALOG[index];
    if (!spec) return;
    if (this.save.ownedGuns.includes(index)) {
      this.equipWeapon(index);
      return;
    }
    if (!this.save.unlimitedMoney && this.save.cash < spec.price) {
      this.showToast(`Need $${spec.price.toLocaleString()} for ${spec.name}`);
      return;
    }
    if (!this.save.unlimitedMoney) {
      this.save.cash -= spec.price;
      recordBankTransaction(`Royal Arms: ${spec.name}`, -spec.price);
    }
    this.save.ownedGuns.push(index);
    // Max 3 active quick-slots in radial wheel; extras route to Backpack stash!
    if (this.save.activeGunSlots.length < 3) {
      this.save.activeGunSlots.push(index);
      this.showToast(`Added ${spec.shortName} to Quick-Slot ${this.save.activeGunSlots.length}!`);
    } else {
      this.save.backpackGuns.push(index);
      this.showToast(`3 Slots Full — Stored ${spec.shortName} in Backpack!`);
    }
    this.magAmmo[index] = spec.magSize;
    this.reserveAmmo[index] = spec.magSize * 6;
    this.sound.playPurchase();
    this.persist();
    this.emitSnapshot();
  }

  swapBackpackGunToSlot(slotIdx: number, backpackGunIdx: number) {
    if (slotIdx < 0 || slotIdx > 2) return;
    const bpPos = this.save.backpackGuns.indexOf(backpackGunIdx);
    if (bpPos < 0) return;

    const displaced = this.save.activeGunSlots[slotIdx];
    this.save.activeGunSlots[slotIdx] = backpackGunIdx;
    this.save.backpackGuns.splice(bpPos, 1);
    if (displaced !== undefined) {
      this.save.backpackGuns.push(displaced);
    }
    this.sound.playReload();
    this.showToast(`Swapped ${WEAPONS_CATALOG[backpackGunIdx].shortName} into Slot ${slotIdx + 1}`);
    this.persist();
    this.emitSnapshot();
  }

  startReload() {
    if (this.equippedWeaponIndex < 0 || this.reloading) return;
    const spec = WEAPONS_CATALOG[this.equippedWeaponIndex];
    if (this.magAmmo[this.equippedWeaponIndex] >= spec.magSize) return;
    if (this.reserveAmmo[this.equippedWeaponIndex] <= 0) return;
    this.reloading = true;
    this.reloadTimer = spec.reloadTime;
    this.sound.playReload();
    this.emitSnapshot();
  }

  private fireWeapon() {
    if (this.equippedWeaponIndex < 0 || this.reloading || this.fireCooldown > 0) return;
    const spec = WEAPONS_CATALOG[this.equippedWeaponIndex];
    if (this.magAmmo[this.equippedWeaponIndex] <= 0) {
      this.startReload();
      return;
    }
    this.magAmmo[this.equippedWeaponIndex]--;
    this.fireCooldown = 1 / spec.fireRate;
    this.recoilAmt = Math.min(1, this.recoilAmt + spec.recoil * 4.5);
    this.cameraShake = Math.max(this.cameraShake, spec.recoil * 1.4);
    this.sound.playShot(spec);

    const fx = Math.sin(this.playerYaw);
    const fz = Math.cos(this.playerYaw);
    const rx = Math.cos(this.playerYaw);
    const rz = -Math.sin(this.playerYaw);
    const mx = this.playerX + fx * 1.15 - rx * 0.28;
    const my = this.playerY + 1.38;
    const mz = this.playerZ + fz * 1.15 - rz * 0.28;

    this.muzzleFlash.position.set(mx, my, mz);
    this.muzzleFlash.visible = true;
    this.muzzleTimer = 0.045;

    const spreadX = (Math.random() - 0.5) * spec.spread;
    const spreadY = (Math.random() - 0.5) * spec.spread;
    const spreadZ = (Math.random() - 0.5) * spec.spread;
    const dir = new THREE.Vector3(fx + spreadX, spreadY - 0.015, fz + spreadZ).normalize();

    let hitDist = spec.range;
    let hitTarget = null;
    for (const t of this.world.targets) {
      if (t.respawnTimer > 0) continue;
      const toX = t.x - mx;
      const toY = t.y - my;
      const toZ = t.z - mz;
      const proj = toX * dir.x + toY * dir.y + toZ * dir.z;
      if (proj > 0 && proj < hitDist) {
        const px = mx + dir.x * proj - t.x;
        const py = my + dir.y * proj - t.y;
        const pz = mz + dir.z * proj - t.z;
        if (Math.hypot(px, py, pz) < t.radius + 0.35) {
          hitDist = proj;
          hitTarget = t;
        }
      }
    }

    // Check Police patrol hit
    for (let i = this.policeUnits.length - 1; i >= 0; i--) {
      const pu = this.policeUnits[i];
      const toX = pu.car.x - mx;
      const toZ = pu.car.z - mz;
      const proj = toX * dir.x + toZ * dir.z;
      if (proj > 0 && proj < hitDist) {
        if (Math.hypot(mx + dir.x * proj - pu.car.x, mz + dir.z * proj - pu.car.z) < 2.2) {
          hitDist = proj;
          pu.hp -= spec.damage;
          this.sound.playHit();
          if (pu.hp <= 0) {
            this.scene.remove(pu.car.root);
            this.policeUnits.splice(i, 1);
            this.save.score += 300;
            this.raiseWanted(Math.min(3, this.wantedLevel + 1), 'Police unit disabled!');
          }
          break;
        }
      }
    }

    // Firing near citizens triggers wanted star & retaliation
    for (const n of this.world.npcs) {
      if ((n.role === 'citizen' || n.role === 'guard') && Math.hypot(n.x - this.playerX, n.z - this.playerZ) < 16) {
        n.hostile = true;
        this.raiseWanted(1, 'Gunfire heard! Police pursuing');
      }
    }

    const endX = mx + dir.x * hitDist;
    const endY = Math.max(0.1, my + dir.y * hitDist);
    const endZ = mz + dir.z * hitDist;

    const len = Math.min(hitDist, 45);
    const tracer = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, len, 4),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.92 }),
    );
    tracer.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    tracer.position.set(mx + dir.x * len * 0.5, my + dir.y * len * 0.5, mz + dir.z * len * 0.5);
    this.scene.add(tracer);
    this.tracers.push({ mesh: tracer, life: 0.07 });

    if (hitTarget) {
      this.damageTarget(hitTarget, spec.damage);
      this.spawnSparks(endX, endY, endZ, 0xfacc15);
    } else if (hitDist < spec.range) {
      this.spawnSparks(endX, endY, endZ, 0xffffff);
    }

    if (this.magAmmo[this.equippedWeaponIndex] <= 0) {
      this.startReload();
    }
  }

  private damageTarget(t: { hp: number; respawnTimer: number; hitFlash: number; mesh: THREE.Group; x: number; z: number }, dmg: number) {
    t.hp -= dmg;
    t.hitFlash = 0.32;
    this.sound.playHit();
    if (t.hp <= 0) {
      t.mesh.visible = false;
      t.respawnTimer = 8.0;
      this.targetsHit++;
      this.save.cash += 250;
      this.save.score += 100;
      this.sound.playCash();
      this.showToast('Target Destroyed! +$250');
    }
  }

  private spawnSparks(x: number, y: number, z: number, color: number) {
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), new THREE.MeshBasicMaterial({ color }));
      m.position.set(x, y, z);
      this.scene.add(m);
      this.sparks.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 9,
        vy: 2 + Math.random() * 5,
        vz: (Math.random() - 0.5) * 9,
        life: 0.32,
      });
    }
  }

  switchCharacter(id: CharacterId) {
    if (this.activeChar === id) return;
    if (this.mode !== 'foot') this.exitVehicle();
    this.activeChar = id;
    this.save.activeCharacter = id;
    const active = this.getActiveRig();
    const other = this.getCompanionRig();
    this.playerX = active.root.position.x;
    this.playerZ = active.root.position.z;
    this.playerYaw = active.root.rotation.y;
    other.root.visible = true;
    this.attachWeaponsToActive();
    this.sound.playClick();
    this.showToast(id === 'sheru' ? 'Switched to Sheru Bhai' : 'Switched to Tigeren!');
    this.persist();
    this.emitSnapshot();
  }

  applyOutfit(outfitId: string, shadesId?: string, shoeColor?: string) {
    const outfit = OUTFITS_CATALOG.find((o) => o.id === outfitId) || OUTFITS_CATALOG[0];
    if (this.activeChar === 'sheru') {
      this.save.outfitId = outfit.id;
      if (shadesId !== undefined) this.save.shadesId = shadesId;
      if (shoeColor !== undefined) this.save.shoeColor = shoeColor;
      this.sheruRig.applyOutfit(outfit, this.save.shadesId, this.save.shoeColor);
    } else {
      this.save.tigerenOutfitId = outfit.id;
      this.tigerenRig.applyOutfit(outfit, 'none', shoeColor);
    }
    this.sound.playClick();
    this.persist();
    this.emitSnapshot();
  }

  customizeVehicle(specId: string, patch: Partial<VehicleCustomization>) {
    const prev: VehicleCustomization = this.save.vehicleCustom[specId] || {
      color: '#d4af37',
      rimColor: '#e2e8f0',
      neonColor: 'none',
      spoiler: true,
      engineLevel: 1,
      handlingLevel: 1,
    };
    const next: VehicleCustomization = { ...prev, ...patch };
    this.save.vehicleCustom[specId] = next;
    for (const v of this.vehicles) {
      if (v.specId === specId) v.applyCustom(next);
    }
    this.persist();
    this.emitSnapshot();
  }

  buyAndSpawnVehicle(kind: 'car' | 'bike' | 'heli', specId: string) {
    this.sound.unlock();
    const list = kind === 'car' ? this.save.ownedCars : kind === 'bike' ? this.save.ownedBikes : this.save.ownedHelis;
    const spec =
      kind === 'car'
        ? CARS_CATALOG.find((c) => c.id === specId)
        : kind === 'bike'
        ? BIKES_CATALOG.find((b) => b.id === specId)
        : HELIS_CATALOG.find((h) => h.id === specId);
    if (!spec) return;

    if (!list.includes(specId)) {
      if (!this.save.unlimitedMoney && this.save.cash < spec.price) {
        this.showToast(`Need $${spec.price.toLocaleString()} to unlock!`);
        return;
      }
      if (!this.save.unlimitedMoney) {
        this.save.cash -= spec.price;
        recordBankTransaction(`Vehicle: ${spec.brand} ${spec.name}`, -spec.price);
      }
      list.push(specId);
      this.sound.playPurchase();
    }

    let sx = this.playerX + Math.sin(this.playerYaw) * (kind === 'heli' ? 11 : 6.5);
    let sz = this.playerZ + Math.cos(this.playerYaw) * (kind === 'heli' ? 11 : 6.5);
    if (kind === 'heli' && this.playerZ < 10) {
      sx = -30;
      sz = -8;
    }

    const existingIdx = this.vehicles.findIndex((v) => v.specId === specId && v !== this.activeVehicle);
    if (existingIdx >= 0) {
      const old = this.vehicles[existingIdx];
      this.scene.remove(old.root);
      this.vehicles.splice(existingIdx, 1);
    }

    const custom = this.save.vehicleCustom[specId];
    const inst =
      kind === 'car'
        ? buildCarInstance(`veh_${this.nextVehUid++}`, spec as (typeof CARS_CATALOG)[number], custom, this.tex.contactShadow, sx, sz, this.playerYaw)
        : kind === 'bike'
        ? buildBikeInstance(`veh_${this.nextVehUid++}`, spec as (typeof BIKES_CATALOG)[number], custom, this.tex.contactShadow, sx, sz, this.playerYaw)
        : buildHeliInstance(`veh_${this.nextVehUid++}`, spec as (typeof HELIS_CATALOG)[number], custom, this.tex.contactShadow, sx, sz, this.playerYaw);

    this.vehicles.push(inst);
    this.scene.add(inst.root);
    this.sound.playDoor();
    this.showToast(`Delivered: ${inst.name}`);
    this.persist();
    this.setPhase('playing');
  }

  enterVehicle(v: VehicleInstance) {
    if (this.activeVehicle === v) return;
    this.activeVehicle = v;
    this.mode = v.kind;
    this.weaponWheelOpen = false;
    this.equippedWeaponIndex = -1;
    this.attachWeaponsToActive();
    this.getCompanionRig().root.visible = false;
    this.orbitYaw = v.yaw;
    this.sound.playDoor();
    this.showToast(v.kind === 'heli' ? `Flying ${v.name}` : `Driving ${v.name}`);
    this.emitSnapshot();
  }

  exitVehicle() {
    if (!this.activeVehicle) return;
    const v = this.activeVehicle;
    v.speed = 0;
    v.vy = 0;
    v.roll = 0;
    v.wheeliePitch = 0;
    v.bodyGroup.rotation.set(0, 0, 0);
    const rightX = Math.cos(v.yaw);
    const rightZ = -Math.sin(v.yaw);
    this.playerX = v.x - rightX * (v.halfW + 1.45);
    this.playerZ = v.z - rightZ * (v.halfW + 1.45);
    this.playerY = v.y;
    this.playerYaw = v.yaw;
    this.activeVehicle = null;
    this.mode = 'foot';
    const rig = this.getActiveRig();
    rig.root.position.set(this.playerX, this.playerY, this.playerZ);
    rig.root.rotation.set(0, this.playerYaw, 0);
    rig.root.visible = true;
    const comp = this.getCompanionRig();
    comp.root.visible = true;
    comp.root.position.set(this.playerX + rightX * 1.8, 0, this.playerZ + rightZ * 1.8);
    this.stuntText = '';
    this.stuntBonus = 0;
    this.sound.playDoor();
    this.sound.updateEngine(false, 'car', 0);
    this.emitSnapshot();
  }

  interactNearest() {
    const prompt = this.findNearby();
    if (!prompt) return;
    if (prompt.actionType === 'wardrobe') {
      this.setPhase('wardrobe');
    } else if (prompt.actionType === 'gunshop') {
      this.setPhase('gunshop');
    } else if (prompt.actionType === 'company') {
      this.claimCompanyRevenue();
    } else if (prompt.actionType === 'club') {
      this.showToast('Welcome to Crown Gold Club & Pub!');
      this.sound.playBoost();
    } else if (prompt.actionType === 'school') {
      this.save.cash += 500;
      this.save.score += 150;
      this.sound.playCash();
      this.showToast('School Day Completed! +$500');
      this.emitSnapshot();
    } else if (prompt.actionType === 'car' || prompt.actionType === 'bike' || prompt.actionType === 'heli') {
      const v = this.vehicles.find((veh) => veh.uid === prompt.targetId);
      if (v) this.enterVehicle(v);
    } else if (prompt.actionType === 'cash') {
      const c = this.world.cashPickups.find((p) => p.id === prompt.targetId);
      if (c && !c.collected) {
        c.collected = true;
        c.respawnTimer = 25;
        c.mesh.visible = false;
        this.save.cash += c.amount;
        this.save.score += 50;
        this.sound.playCash();
        this.showToast(`+$${c.amount} Collected!`);
        this.emitSnapshot();
      }
    }
  }

  setWaypoint(id: string | null) {
    this.waypointId = id;
    if (!id) {
      this.routeTarget = null;
      this.routeLabel = '';
    } else {
      const poi = DELHI_POIS.find((p) => p.id === id);
      if (poi) {
        this.routeTarget = { x: poi.x, z: poi.z };
        this.routeLabel = poi.name;
        this.showToast(`Route set to ${poi.name}`);
      }
    }
    this.emitSnapshot();
  }

  setRouteTarget(x: number, z: number, label = 'Custom Pin') {
    this.waypointId = null;
    this.routeTarget = { x: THREE.MathUtils.clamp(x, -195, 195), z: THREE.MathUtils.clamp(z, -145, 180) };
    this.routeLabel = label;
    this.sound.playClick();
    this.showToast(`GPS Route: ${label}`);
    this.emitSnapshot();
  }

  fastTravel(poiId: string) {
    const poi = DELHI_POIS.find((p) => p.id === poiId);
    if (!poi) return;
    if (this.mode !== 'foot') this.exitVehicle();
    this.playerX = poi.x;
    this.playerZ = poi.z + (poi.kind === 'mansion' || poi.kind === 'school' || poi.kind === 'company' ? 14 : 11);
    this.playerY = 0;
    this.getActiveRig().root.position.set(this.playerX, 0, this.playerZ);
    this.getCompanionRig().root.position.set(this.playerX - 2.2, 0, this.playerZ + 1);
    this.setPhase('playing');
    this.showToast(`Arrived at ${poi.name}`);
  }

  updateSettings(patch: Partial<GameSettings>) {
    this.save.settings = { ...this.save.settings, ...patch };
    if (patch.graphics) this.applyGraphicsQuality(patch.graphics);
    if (patch.timePreset) {
      this.save.cycleSeconds = patch.timePreset === 'day' ? 120 : patch.timePreset === 'dusk' ? DAY_SEC + 60 : DAY_SEC + DUSK_SEC + 120;
    }
    this.sound.setVolumes(this.save.settings.sfxVolume, this.save.settings.musicVolume, this.save.settings.muted);
    this.persist();
    this.emitSnapshot();
  }

  private applyGraphicsQuality(q: GraphicsQuality) {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      return;
    }
    const pr = q === 'low' ? 1 : q === 'medium' ? 1.25 : q === 'high' ? Math.min(window.devicePixelRatio, 1.75) : Math.min(window.devicePixelRatio, 2);
    this.renderer.setPixelRatio(pr);
    this.renderer.shadowMap.enabled = q !== 'low';
  }

  loadCustomGLB(file: File, target: 'map' | 'sheru' | 'tigeren') {
    const url = URL.createObjectURL(file);
    this.showToast(`Loading ${file.name}...`);
    this.gltfLoader.load(
      url,
      (gltf) => {
        if (this.disposed) {
          URL.revokeObjectURL(url);
          return;
        }
        if (target === 'map') {
          if (this.customMapGroup) this.scene.remove(this.customMapGroup);
          this.customMapGroup = gltf.scene;
          this.customMapGroup.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              child.receiveShadow = true;
              child.castShadow = true;
            }
          });
          this.scene.add(this.customMapGroup);
          this.showToast('Custom Delhi GLB loaded!');
        } else {
          const rig = target === 'sheru' ? this.sheruRig : this.tigerenRig;
          rig.bodyPivot.clear();
          gltf.scene.scale.setScalar(target === 'tigeren' ? 0.85 : 1.0);
          rig.bodyPivot.add(gltf.scene);
          this.showToast(`Loaded custom ${target} 3D model!`);
        }
        URL.revokeObjectURL(url);
      },
      undefined,
      () => {
        if (!this.disposed) this.showToast('Could not parse GLB file.');
        URL.revokeObjectURL(url);
      },
    );
  }

  persist() {
    this.save.lastPos = { x: this.playerX, y: this.playerY, z: this.playerZ, yaw: this.playerYaw };
    saveGame(this.save);
    saveStateToBackend(this.save).catch(() => {});
  }

  resetProgress() {
    if (this.mode !== 'foot') this.exitVehicle();
    this.save = resetSavedGame();
    this.activeChar = this.save.activeCharacter;
    this.equippedWeaponIndex = -1;
    this.weaponWheelOpen = false;
    this.reloading = false;
    this.magAmmo = WEAPONS_CATALOG.map((w) => w.magSize);
    this.reserveAmmo = WEAPONS_CATALOG.map((w) => w.magSize * 6);
    this.isRaining = false;
    this.rainRemainingSec = 0;
    this.sound.setRain(false);
    this.sound.setVolumes(this.save.settings.sfxVolume, this.save.settings.musicVolume, this.save.settings.muted);
    this.targetsHit = 0;
    this.health = MAX_HP;
    this.totalDamageTaken = 0;
    this.damageFlash = 0;
    this.lastDamageTick = null;
    this.playerVy = 0;
    this.grounded = true;
    this.clearWanted();
    const sheruOutfit = OUTFITS_CATALOG.find((o) => o.id === this.save.outfitId) || OUTFITS_CATALOG[0];
    const tigerenOutfit = OUTFITS_CATALOG.find((o) => o.id === this.save.tigerenOutfitId) || OUTFITS_CATALOG[5];
    this.sheruRig.applyOutfit(sheruOutfit, this.save.shadesId, this.save.shoeColor);
    this.tigerenRig.applyOutfit(tigerenOutfit, 'none');
    this.attachWeaponsToActive();
    this.fastTravel('mansion');
    this.showToast('Progress Reset');
  }

  private showToast(msg: string) {
    this.toastMsg = msg;
    this.toastTimer = 2.8;
  }

  private findNearby(): NearbyPrompt | null {
    if (this.mode !== 'foot') return null;

    if (Math.hypot(this.playerX - -11, this.playerZ - -18.2) < 4.2) {
      return { id: 'wardrobe', label: 'Dressing Room', sublabel: 'Change Luxury Outfits', actionType: 'wardrobe' };
    }
    if (Math.hypot(this.playerX - 60, this.playerZ - -5.2) < 5.5) {
      return { id: 'gunshop', label: 'Royal Arms Shop', sublabel: 'Buy Guns & Stash', actionType: 'gunshop' };
    }
    if (Math.hypot(this.playerX - -74, this.playerZ - -6.8) < 5.8) {
      return { id: 'company', label: 'Ghop Ghop Intl', sublabel: `Claim $${Math.round(this.save.companyBalance).toLocaleString()}`, actionType: 'company' };
    }
    if (Math.hypot(this.playerX - 62, this.playerZ - 21.4) < 5.2) {
      return { id: 'club', label: 'Crown Gold Club', sublabel: 'Enter Dance Floor', actionType: 'club' };
    }
    if (Math.hypot(this.playerX - 112, this.playerZ - -18) < 6.5) {
      return { id: 'school', label: 'Attend Class', sublabel: 'Earn +$500 Bonus', actionType: 'school' };
    }
    let bestV: VehicleInstance | null = null;
    let bestD = 5.4;
    for (const v of this.vehicles) {
      const d = Math.hypot(v.x - this.playerX, v.z - this.playerZ);
      const thresh = v.kind === 'heli' ? 6.8 : 4.8;
      if (d < thresh && d < bestD) {
        bestD = d;
        bestV = v;
      }
    }
    if (bestV) {
      return {
        id: bestV.uid,
        label: bestV.kind === 'heli' ? 'Fly Heli' : bestV.kind === 'bike' ? 'Ride Bike' : 'Drive Car',
        sublabel: bestV.name,
        actionType: bestV.kind,
        targetId: bestV.uid,
      };
    }
    return null;
  }

  private computeRoutePoints(): RoutePoint[] {
    if (!this.routeTarget) return [];
    const tx = this.routeTarget.x;
    const tz = this.routeTarget.z;
    // Simple road-guided L-bend via main E-W boulevard (z = 34) when distant
    if (Math.hypot(tx - this.playerX, tz - this.playerZ) > 35) {
      return [
        { x: this.playerX, z: this.playerZ },
        { x: this.playerX, z: 34 },
        { x: tx, z: 34 },
        { x: tx, z: tz },
      ];
    }
    return [
      { x: this.playerX, z: this.playerZ },
      { x: tx, z: tz },
    ];
  }

  // =============================================
  // SIMULATION LOOP
  // =============================================
  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl.fenceSync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsed += dt;

    this.fpsAccum += dt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    this.stepSimulation(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.frameId = requestAnimationFrame(this.loop);
    }
  };

  private stepSimulation(dt: number) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.toastMsg = null;
    }
    if (this.damageFlash > 0) this.damageFlash = Math.max(0, this.damageFlash - dt * 2.5);
    if (this.lastDamageTick) {
      this.lastDamageTick.age += dt;
      if (this.lastDamageTick.age > 1.4) this.lastDamageTick = null;
    }
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 1.4);
    if (this.recoilAmt > 0) this.recoilAmt = Math.max(0, this.recoilAmt - dt * 4.5);
    if (this.fireCooldown > 0) this.fireCooldown -= dt;
    if (this.punchTimer > 0) this.punchTimer = Math.max(0, this.punchTimer - dt);
    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleFlash.visible = false;
    }

    if (this.boostActive) {
      this.boostTimer -= dt;
      if (this.boostTimer <= 0) this.boostActive = false;
    }
    if (this.boostCooldown > 0) this.boostCooldown = Math.max(0, this.boostCooldown - dt);

    if (this.reloading && this.equippedWeaponIndex >= 0) {
      this.reloadTimer -= dt;
      if (this.reloadTimer <= 0) {
        this.reloading = false;
        const spec = WEAPONS_CATALOG[this.equippedWeaponIndex];
        const needed = spec.magSize - this.magAmmo[this.equippedWeaponIndex];
        const take = Math.min(needed, this.reserveAmmo[this.equippedWeaponIndex]);
        this.magAmmo[this.equippedWeaponIndex] += take;
        this.reserveAmmo[this.equippedWeaponIndex] -= take;
      }
    }

    // Tracers & sparks
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      this.tracers[i].life -= dt;
      if (this.tracers[i].life <= 0) {
        this.scene.remove(this.tracers[i].mesh);
        this.tracers[i].mesh.geometry.dispose();
        (this.tracers[i].mesh.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life -= dt;
      s.vy -= 14 * dt;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      if (s.life <= 0) {
        this.scene.remove(s.mesh);
        s.mesh.geometry.dispose();
        (s.mesh.material as THREE.Material).dispose();
        this.sparks.splice(i, 1);
      }
    }

    // Random Rain Events (max ~5 minutes = 300s)
    if (this.phase === 'playing') {
      if (this.isRaining) {
        this.rainRemainingSec -= dt;
        if (this.rainRemainingSec <= 0) {
          this.isRaining = false;
          this.sound.setRain(false);
          this.showToast('Rain cleared up');
        }
      } else {
        this.nextRainCheckSec -= dt;
        if (this.nextRainCheckSec <= 0) {
          this.nextRainCheckSec = 95 + Math.random() * 90;
          if (Math.random() < 0.38) {
            this.isRaining = true;
            this.rainRemainingSec = 90 + Math.random() * 210; // up to ~5 mins max
            this.sound.setRain(true);
            this.showToast('Monsoon rain rolling into Delhi!');
          }
        }
      }

      // Ghop Ghop International revenue tick (30 NPCs earning passive income!)
      this.companyRevTimer += dt;
      if (this.companyRevTimer >= 6.0) {
        this.companyRevTimer = 0;
        this.save.companyBalance += 150;
      }
    }

    const nightFactor = this.updateAtmosphere(dt);

    // Traffic AI (lane following + yield when player vehicle is near)
    for (const tv of this.trafficVehicles) {
      const dir = tv.trafficDir || 1;
      const distPlayer = Math.hypot(tv.x - this.playerX, tv.z - this.playerZ);
      const yieldFactor = distPlayer < 9 ? 0.12 : 1.0;
      tv.x += dir * tv.speed * yieldFactor * dt;
      if (tv.x > 210) tv.x = -210;
      if (tv.x < -210) tv.x = 210;
      tv.root.position.set(tv.x, 0, tv.z);
      tv.wheels.forEach((w) => {
        w.rotation.x += tv.speed * yieldFactor * dt * 2.2;
      });
      tv.headlightMat.emissiveIntensity = 0.25 + nightFactor * 1.4;
      tv.brakeMat.emissiveIntensity = yieldFactor < 0.5 ? 2.0 : 0.3;
    }

    if (this.phase === 'playing') {
      if (this.mode === 'foot') {
        this.updateFoot(dt);
        if (this.touchButtons.fire && this.equippedWeaponIndex >= 0) {
          this.fireWeapon();
        }
      } else if (this.activeVehicle) {
        if (this.mode === 'heli') this.updateHeli(dt, this.activeVehicle);
        else this.updateCarOrBike(dt, this.activeVehicle, nightFactor);
      }

      // Hostile NPC melee retaliation ticks (e.g., 20 HP per hit)
      for (const n of this.world.npcs) {
        if (n.hostile && n.attackCooldown <= 0 && Math.hypot(n.x - this.playerX, n.z - this.playerZ) < 2.25) {
          n.attackCooldown = 1.65;
          this.applyDamage(20, 'NPC Retaliation');
        }
      }

      // Police Patrol AI chase & gunfire (ticks of 30 / 40 HP)
      if (this.policeUnits.length > 0) {
        this.sirenTimer -= dt;
        if (this.sirenTimer <= 0) {
          this.sirenTimer = 1.3;
          this.sound.playSirenPulse();
        }
        const flashR = Math.sin(this.elapsed * 16) > 0;
        for (const pu of this.policeUnits) {
          pu.sirenBarR.emissiveIntensity = flashR ? 2.6 : 0.2;
          pu.sirenBarB.emissiveIntensity = flashR ? 0.2 : 2.6;
          const dx = this.playerX - pu.car.x;
          const dz = this.playerZ - pu.car.z;
          const d = Math.hypot(dx, dz) || 1;
          const targetYaw = Math.atan2(dx, dz);
          pu.car.yaw = targetYaw;
          if (d > 14) {
            const spd = Math.min(20, 11 + this.wantedLevel * 2.5);
            pu.car.x += (dx / d) * spd * dt;
            pu.car.z += (dz / d) * spd * dt;
          }
          pu.car.root.position.set(pu.car.x, 0, pu.car.z);
          pu.car.root.rotation.y = targetYaw;

          pu.shootTimer -= dt;
          if (pu.shootTimer <= 0 && d < 32 && this.playerY < 10) {
            pu.shootTimer = 2.1 - this.wantedLevel * 0.25;
            this.applyDamage(Math.random() > 0.45 ? 30 : 40, 'Delhi Police');
          }
        }
      }

      // Auto-collect floating cash pickups
      for (const c of this.world.cashPickups) {
        if (!c.collected && Math.hypot(c.x - this.playerX, c.z - this.playerZ) < 2.5) {
          c.collected = true;
          c.respawnTimer = 25;
          c.mesh.visible = false;
          this.save.cash += c.amount;
          this.save.score += 50;
          this.sound.playCash();
          this.showToast(`+$${c.amount} Collected!`);
        }
      }

      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 15) {
        this.autoSaveTimer = 0;
        this.persist();
      }
    } else if (this.phase === 'wardrobe') {
      this.wardrobeSpin += dt * 0.45;
      const rig = this.getActiveRig();
      rig.root.rotation.y = this.orbitYaw + this.wardrobeSpin;
      rig.animate('idle', this.elapsed, 0, 0, 0);
    }

    this.world.update(dt, this.elapsed, this.playerX, this.playerZ, nightFactor, this.isRaining, this.waypointId, this.routeTarget);
    this.updateCamera(dt);

    this.hudTimer += dt;
    if (this.hudTimer >= 0.09) {
      this.hudTimer = 0;
      this.emitSnapshot();
    }
  }

  private getCycleMeta(): { phase: 'Day' | 'Dusk' | 'Night'; nightFactor: number; duskFactor: number; hour: number } {
    const cs = this.save.cycleSeconds % TOTAL_CYCLE_SEC;
    if (cs < DAY_SEC) {
      const t = cs / DAY_SEC;
      return { phase: 'Day', nightFactor: 0, duskFactor: Math.max(0, (t - 0.85) / 0.15) * 0.5, hour: 6 + t * 11 };
    }
    if (cs < DAY_SEC + DUSK_SEC) {
      const t = (cs - DAY_SEC) / DUSK_SEC;
      return { phase: 'Dusk', nightFactor: t * 0.55, duskFactor: Math.sin(t * Math.PI), hour: 17 + t * 2.5 };
    }
    const t = (cs - DAY_SEC - DUSK_SEC) / NIGHT_SEC;
    return { phase: 'Night', nightFactor: 0.72 + Math.sin(t * Math.PI) * 0.28, duskFactor: 0, hour: (19.5 + t * 10.5) % 24 };
  }

  private updateAtmosphere(dt: number): number {
    if (this.save.settings.autoCycleTime && this.phase === 'playing') {
      this.save.cycleSeconds += dt;
      if (this.save.cycleSeconds >= TOTAL_CYCLE_SEC) {
        this.save.cycleSeconds -= TOTAL_CYCLE_SEC;
        this.save.dayCount += 1;
        this.showToast(`Day ${this.save.dayCount} Begins!`);
      }
    }
    const { nightFactor, duskFactor, hour } = this.getCycleMeta();
    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const elev = Math.sin(sunAngle);

    this.sunLight.position.set(this.playerX + Math.cos(sunAngle) * 70, Math.max(12, elev * 95), this.playerZ + 48);
    this.sunLight.target.position.set(this.playerX, 0, this.playerZ);

    const skyCol = new THREE.Color(this.isRaining ? 0x627386 : 0x91c6f5);
    const sunsetCol = new THREE.Color(0xf29f6a);
    const nightCol = new THREE.Color(0x0b1526);
    skyCol.lerp(sunsetCol, duskFactor * 0.72).lerp(nightCol, nightFactor);
    (this.scene.background as THREE.Color).copy(skyCol);
    (this.scene.fog as THREE.FogExp2).color.copy(skyCol);
    (this.scene.fog as THREE.FogExp2).density = (this.isRaining ? 0.0052 : 0.0024) + nightFactor * 0.0011;

    this.sunLight.intensity = (this.isRaining ? 1.15 : 2.15) * (1 - nightFactor * 0.78);
    this.sunLight.color.setHex(duskFactor > 0.35 ? 0xffc07a : nightFactor > 0.6 ? 0x6b93d6 : 0xfff3d8);
    this.hemiLight.intensity = (this.isRaining ? 0.7 : 0.92) * (1 - nightFactor * 0.62);
    return nightFactor;
  }

  private resolveCollisions(x: number, z: number, radius: number): [number, number] {
    let rx = THREE.MathUtils.clamp(x, -210, 210);
    let rz = THREE.MathUtils.clamp(z, -165, 195);
    for (const c of this.world.colliders) {
      if (this.playerY > c.maxY + 0.5) continue;
      const cx = THREE.MathUtils.clamp(rx, c.minX, c.maxX);
      const cz = THREE.MathUtils.clamp(rz, c.minZ, c.maxZ);
      const dx = rx - cx;
      const dz = rz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq) || 0.001;
        const push = radius - d;
        rx += (dx / d) * push;
        rz += (dz / d) * push;
      }
    }
    return [rx, rz];
  }

  private updateFoot(dt: number) {
    let ix = this.joyX;
    let iy = this.joyY;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
    const mag = Math.min(1, Math.hypot(ix, iy));

    const wantsSprint = (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchButtons.sprint) && this.stamina > 2;
    const sprinting = wantsSprint && mag > 0.1;
    if (sprinting) this.stamina = Math.max(0, this.stamina - dt * 16);
    else this.stamina = Math.min(100, this.stamina + dt * 20);

    const baseSpeed = this.activeChar === 'tigeren' ? 6.8 : 7.4;
    const speed = baseSpeed * (sprinting ? 1.72 : 1.0) * (this.boostActive ? 1.4 : 1.0) * mag;

    if (mag > 0.08) {
      const forwardX = -Math.sin(this.orbitYaw);
      const forwardZ = -Math.cos(this.orbitYaw);
      const rightX = Math.cos(this.orbitYaw);
      const rightZ = -Math.sin(this.orbitYaw);
      const moveX = rightX * ix + forwardX * (-iy);
      const moveZ = rightZ * ix + forwardZ * (-iy);
      const targetYaw = Math.atan2(moveX, moveZ);
      let diff = targetYaw - this.playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw += diff * (1 - Math.exp(-12 * dt));

      const nx = this.playerX + Math.sin(targetYaw) * speed * dt;
      const nz = this.playerZ + Math.cos(targetYaw) * speed * dt;
      [this.playerX, this.playerZ] = this.resolveCollisions(nx, nz, 0.55);

      this.stepTimer -= dt * (sprinting ? 1.65 : 1.0);
      if (this.stepTimer <= 0 && this.grounded) {
        this.sound.playFootstep(sprinting);
        this.stepTimer = 0.4;
      }
    }

    if (!this.grounded) {
      this.playerVy -= 22 * dt;
      this.playerY += this.playerVy * dt;
      if (this.playerY <= 0) {
        this.playerY = 0;
        this.playerVy = 0;
        this.grounded = true;
      }
    }

    const rig = this.getActiveRig();
    rig.root.position.set(this.playerX, this.playerY, this.playerZ);
    rig.root.rotation.y = this.playerYaw;
    const animState: AnimState =
      this.equippedWeaponIndex >= 0
        ? 'aim'
        : !this.grounded
        ? 'jump'
        : mag > 0.08
        ? sprinting
          ? 'run'
          : 'walk'
        : 'idle';
    rig.animate(animState, this.elapsed, mag, this.punchTimer, this.recoilAmt);

    const comp = this.getCompanionRig();
    const tx = this.playerX - Math.cos(this.playerYaw) * 2.2 - Math.sin(this.playerYaw) * 1.4;
    const tz = this.playerZ + Math.sin(this.playerYaw) * 2.2 - Math.cos(this.playerYaw) * 1.4;
    const cdx = tx - comp.root.position.x;
    const cdz = tz - comp.root.position.z;
    const cdist = Math.hypot(cdx, cdz);
    if (cdist > 1.2) {
      const cspeed = Math.min(10.5, cdist * 2.5);
      comp.root.position.x += (cdx / cdist) * cspeed * dt;
      comp.root.position.z += (cdz / cdist) * cspeed * dt;
      comp.root.rotation.y = Math.atan2(cdx, cdz);
      comp.animate(cspeed > 6 ? 'run' : 'walk', this.elapsed + 0.4, Math.min(1, cspeed / 7), 0, 0);
    } else {
      comp.animate('idle', this.elapsed + 0.7, 0, 0, 0);
    }
    this.sound.updateEngine(false, 'car', 0);
  }

  private updateCarOrBike(dt: number, v: VehicleInstance, nightFactor: number) {
    const gas = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchButtons.gas;
    const rev = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchButtons.reverse;
    const brake = this.keys.has('Space') || this.touchButtons.brake;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchButtons.steerLeft;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchButtons.steerRight;
    const boostMul = this.boostActive ? 1.35 : 1.0;

    if (gas) v.speed = Math.min(v.maxSpeed * boostMul, v.speed + v.accel * boostMul * dt);
    else if (rev) v.speed = Math.max(-14, v.speed - v.accel * 0.85 * dt);
    else v.speed *= Math.exp(-1.55 * dt);
    if (brake) v.speed *= Math.exp(-5.8 * dt);

    const steerTarget = (left ? 1 : 0) - (right ? 1 : 0);
    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, steerTarget * 0.45, 9, dt);
    if (Math.abs(v.speed) > 0.35) {
      const sign = v.speed >= 0 ? 1 : -1;
      v.yaw += steerTarget * v.handling * Math.min(1, Math.abs(v.speed) / 7) * sign * dt;
    }

    const nx = v.x + Math.sin(v.yaw) * v.speed * dt;
    const nz = v.z + Math.cos(v.yaw) * v.speed * dt;
    const [rx, rz] = this.resolveCollisions(nx, nz, v.kind === 'bike' ? 0.9 : 1.85);
    if (Math.hypot(rx - nx, rz - nz) > 0.05) {
      v.speed *= 0.25;
      this.cameraShake = Math.max(this.cameraShake, 0.2);
    }
    v.x = rx;
    v.z = rz;

    if (v.kind === 'bike') {
      const targetRoll = steerTarget * Math.min(0.45, Math.abs(v.speed) * 0.015);
      v.roll = THREE.MathUtils.damp(v.roll, targetRoll, 7, dt);
      const wheelie = this.touchButtons.wheelie || this.keys.has('KeyR');
      const endo = this.touchButtons.endo || this.keys.has('KeyT');
      const targetPitch = wheelie && v.speed > 4 ? -0.46 : endo && v.speed > 2 ? 0.32 : 0;
      v.wheeliePitch = THREE.MathUtils.damp(v.wheeliePitch, targetPitch, 6, dt);
      if (wheelie && v.speed > 5) {
        this.stuntText = 'WHEELIE STUNT +$10/s';
        this.stuntTickTimer += dt;
        if (this.stuntTickTimer >= 1.0) {
          this.stuntTickTimer = 0;
          this.stuntBonus += 10;
          this.save.cash += 10;
          this.save.score += 10;
          this.sound.playCash();
        }
      } else if (endo && v.speed > 3) {
        this.stuntText = 'ENDO / STOPPIE!';
      } else {
        this.stuntText = '';
        this.stuntBonus = 0;
      }
      v.bodyGroup.rotation.z = -v.roll;
      v.bodyGroup.rotation.x = v.wheeliePitch;
    } else {
      v.roll = THREE.MathUtils.damp(v.roll, -steerTarget * Math.min(0.08, Math.abs(v.speed) * 0.0022), 7, dt);
      v.bodyGroup.rotation.z = v.roll;
    }

    for (const w of v.wheels) w.rotation.x += v.speed * dt * 2.4;
    for (const p of v.frontSteerPivots) p.rotation.y = v.steerAngle;

    v.headlightMat.emissiveIntensity = 0.35 + nightFactor * 1.65;
    v.brakeMat.emissiveIntensity = brake || rev ? 2.2 : 0.35;
    v.root.position.set(v.x, v.y, v.z);
    v.root.rotation.y = v.yaw;

    this.playerX = v.x;
    this.playerY = v.y;
    this.playerZ = v.z;
    this.playerYaw = v.yaw;
    const rig = this.getActiveRig();
    _v1.copy(v.seatOffset).applyAxisAngle(_v2.set(0, 1, 0), v.yaw);
    rig.root.position.set(v.x + _v1.x, v.y + _v1.y, v.z + _v1.z);
    rig.root.rotation.y = v.yaw;
    rig.animate(v.kind === 'bike' ? 'ride_bike' : 'sit_car', this.elapsed, 0, 0, 0);

    if (!this.isDraggingCam) {
      let dYaw = v.yaw - this.orbitYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.orbitYaw += dYaw * (1 - Math.exp(-3.6 * dt));
    }
    this.sound.updateEngine(true, v.kind, Math.abs(v.speed) / v.maxSpeed);
  }

  private updateHeli(dt: number, v: VehicleInstance) {
    const up = this.touchButtons.heliUp || this.keys.has('Space') || this.keys.has('KeyR');
    const down = this.touchButtons.heliDown || this.keys.has('ShiftLeft') || this.keys.has('KeyX');
    const fwd = this.keys.has('KeyW') || this.keys.has('ArrowUp') || this.touchButtons.gas;
    const back = this.keys.has('KeyS') || this.keys.has('ArrowDown') || this.touchButtons.reverse;
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft') || this.touchButtons.steerLeft;
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight') || this.touchButtons.steerRight;

    const targetVy = up ? v.liftPower : down ? -v.liftPower * 0.8 : 0;
    v.vy = THREE.MathUtils.damp(v.vy, targetVy, 4.5, dt);
    v.y = THREE.MathUtils.clamp(v.y + v.vy * dt, 0, 95);
    const airborne = v.y > 0.3;
    v.speed = THREE.MathUtils.damp(v.speed, airborne ? ((fwd ? 1 : 0) - (back ? 1 : 0)) * v.maxSpeed : 0, 2.2, dt);
    const steer = (left ? 1 : 0) - (right ? 1 : 0);
    v.yaw += steer * (airborne ? 1.55 : 0.45) * dt;
    v.x = THREE.MathUtils.clamp(v.x + Math.sin(v.yaw) * v.speed * dt, -220, 220);
    v.z = THREE.MathUtils.clamp(v.z + Math.cos(v.yaw) * v.speed * dt, -180, 200);
    v.bodyGroup.rotation.x = THREE.MathUtils.damp(v.bodyGroup.rotation.x, (v.speed / v.maxSpeed) * 0.24, 5, dt);
    v.bodyGroup.rotation.z = THREE.MathUtils.damp(v.bodyGroup.rotation.z, steer * 0.22, 5, dt);
    if (v.mainRotor) v.mainRotor.rotation.y += dt * (airborne ? 24 : 11);
    if (v.tailRotor) v.tailRotor.rotation.x += dt * 32;
    v.root.position.set(v.x, v.y, v.z);
    v.root.rotation.y = v.yaw;

    this.playerX = v.x;
    this.playerY = v.y;
    this.playerZ = v.z;
    this.playerYaw = v.yaw;
    const rig = this.getActiveRig();
    _v1.copy(v.seatOffset).applyAxisAngle(_v2.set(0, 1, 0), v.yaw);
    rig.root.position.set(v.x + _v1.x, v.y + _v1.y, v.z + _v1.z);
    rig.root.rotation.y = v.yaw;
    rig.animate('pilot_heli', this.elapsed, 0, 0, 0);
    if (!this.isDraggingCam) {
      let dYaw = v.yaw - this.orbitYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.orbitYaw += dYaw * (1 - Math.exp(-3.2 * dt));
    }
    this.sound.updateEngine(true, 'heli', airborne ? 0.85 : 0.3);
  }

  private updateCamera(dt: number) {
    if (this.phase === 'title') {
      const a = this.elapsed * 0.12;
      _camPos.set(Math.sin(a) * 34 + 6, 13 + Math.sin(a * 0.7) * 2.5, Math.cos(a) * 28 + 12);
      _camTarget.set(0, 5.5, -18);
      this.camera.position.lerp(_camPos, 1 - Math.exp(-3 * dt));
      this.camera.lookAt(_camTarget);
      return;
    }
    if (this.phase === 'wardrobe') {
      const rig = this.getActiveRig();
      _camTarget.set(rig.root.position.x + 0.45, rig.root.position.y + 1.12, rig.root.position.z);
      _camPos.set(rig.root.position.x + Math.sin(this.orbitYaw) * 3.8 + 0.8, rig.root.position.y + 1.45, rig.root.position.z + Math.cos(this.orbitYaw) * 3.8);
      this.camera.position.lerp(_camPos, 1 - Math.exp(-6 * dt));
      this.camera.lookAt(_camTarget);
      return;
    }

    const isVehicle = this.mode !== 'foot';
    const baseDist =
      this.cameraMode === 'fpv' ? 0.25 : this.cameraMode === 'close' ? (isVehicle ? 6.2 : 4.2) : this.cameraMode === 'cinematic' ? (isVehicle ? 14.5 : 10.5) : this.mode === 'heli' ? 14.0 : isVehicle ? 9.2 : 6.4;
    const baseHeight =
      this.cameraMode === 'fpv' ? (isVehicle ? 1.55 : 1.62) : this.cameraMode === 'cinematic' ? 5.8 : this.mode === 'heli' ? 5.2 : isVehicle ? 3.3 : 2.55;

    if (this.cameraMode === 'fpv') {
      const fx = Math.sin(this.playerYaw);
      const fz = Math.cos(this.playerYaw);
      this.camera.position.set(this.playerX + fx * 0.2, this.playerY + baseHeight, this.playerZ + fz * 0.2);
      this.camera.lookAt(this.playerX + fx * 12, this.playerY + baseHeight - 0.35, this.playerZ + fz * 12);
      return;
    }

    const ox = Math.sin(this.orbitYaw) * baseDist;
    const oz = Math.cos(this.orbitYaw) * baseDist;
    const oy = baseHeight + Math.sin(this.orbitPitch) * (baseDist * 0.55);
    _camPos.set(this.playerX - ox, Math.max(0.85, this.playerY + oy), this.playerZ - oz);
    if (this.cameraShake > 0) {
      _camPos.x += (Math.random() - 0.5) * this.cameraShake;
      _camPos.y += (Math.random() - 0.5) * this.cameraShake;
    }
    _camTarget.set(this.playerX, this.playerY + (this.mode === 'heli' ? 2.0 : 1.35), this.playerZ);
    this.camera.position.lerp(_camPos, 1 - Math.exp(-8.5 * dt));
    this.camera.lookAt(_camTarget);
  }

  private emitSnapshot() {
    const wIdx = this.equippedWeaponIndex;
    const v = this.activeVehicle;
    const meta = this.getCycleMeta();
    const h = Math.floor(meta.hour) % 24;
    const mm = String(Math.floor((meta.hour % 1) * 60)).padStart(2, '0');

    this.onSnapshot({
      phase: this.phase,
      mode: this.mode,
      activeCharacter: this.activeChar,
      cameraMode: this.cameraMode,
      health: Math.round(this.health),
      maxHealth: MAX_HP,
      damageFlash: this.damageFlash,
      lastDamageTick: this.lastDamageTick ? { ...this.lastDamageTick } : null,
      totalDamageTaken: Math.round(this.totalDamageTaken),
      stamina: Math.round(this.stamina),
      cash: Math.round(this.save.cash),
      unlimitedMoney: this.save.unlimitedMoney,
      companyBalance: Math.round(this.save.companyBalance),
      companyNpcCount: 30,
      wantedLevel: this.wantedLevel,
      policeActive: this.policeUnits.length,
      score: Math.round(this.save.score),
      speedKmh: v ? Math.round(Math.abs(v.speed) * 3.6) : 0,
      altitudeM: v && v.kind === 'heli' ? Math.round(v.y) : 0,
      rpmRatio: v ? THREE.MathUtils.clamp(Math.abs(v.speed) / Math.max(1, v.maxSpeed), 0, 1) : 0,
      vehicleName: v ? v.name : '',
      vehicleId: v ? v.specId : '',
      boostActive: this.boostActive,
      boostCooldown: this.boostCooldown,
      stuntText: this.stuntText,
      stuntBonus: this.stuntBonus,
      equippedWeaponIndex: wIdx,
      ownedGuns: [...this.save.ownedGuns],
      activeGunSlots: [...this.save.activeGunSlots],
      backpackGuns: [...this.save.backpackGuns],
      ammoInMag: wIdx >= 0 ? this.magAmmo[wIdx] : 0,
      ammoReserve: wIdx >= 0 ? this.reserveAmmo[wIdx] : 0,
      reloading: this.reloading,
      reloadProgress: this.reloading && wIdx >= 0 ? 1 - this.reloadTimer / WEAPONS_CATALOG[wIdx].reloadTime : 0,
      weaponWheelOpen: this.weaponWheelOpen,
      muted: this.save.settings.muted,
      dayCount: this.save.dayCount,
      cyclePhase: meta.phase,
      timeOfDayLabel: `${String(h).padStart(2, '0')}:${mm}`,
      timeHours: meta.hour,
      isRaining: this.isRaining,
      rainRemainingSec: Math.round(this.rainRemainingSec),
      nearby: this.findNearby(),
      waypointId: this.waypointId,
      routeTarget: this.routeTarget,
      routePoints: this.computeRoutePoints(),
      routeLabel: this.routeLabel,
      toast: this.toastMsg,
      playerX: this.playerX,
      playerZ: this.playerZ,
      playerYaw: this.playerYaw,
      outfitId: this.activeChar === 'sheru' ? this.save.outfitId : this.save.tigerenOutfitId,
      shadesId: this.save.shadesId,
      shoeColor: this.save.shoeColor,
      tigerenOutfitId: this.save.tigerenOutfitId,
      ownedCars: [...this.save.ownedCars],
      ownedBikes: [...this.save.ownedBikes],
      ownedHelis: [...this.save.ownedHelis],
      vehicleCustom: { ...this.save.vehicleCustom },
      settings: { ...this.save.settings },
      targetsHit: this.targetsHit,
      vehiclesPositions: [
        ...this.vehicles.map((veh) => ({ x: veh.x, z: veh.z, kind: veh.kind })),
        ...this.policeUnits.map((pu) => ({ x: pu.car.x, z: pu.car.z, kind: 'police' as const })),
      ],
      npcPositions: this.world.npcs.map((n) => ({ x: n.x, z: n.z, role: n.role })),
      cashPositions: this.world.cashPickups.filter((c) => !c.collected).map((c) => ({ x: c.x, z: c.z })),
      fps: this.currentFps,
    });
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDown);
    dom.removeEventListener('webglcontextlost', this.onContextLost);
    dom.removeEventListener('webglcontextrestored', this.onContextRestored);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.persist();
    for (const tr of this.tracers) {
      this.scene.remove(tr.mesh);
      tr.mesh.geometry.dispose();
      (tr.mesh.material as THREE.Material).dispose();
    }
    this.tracers = [];
    for (const sp of this.sparks) {
      this.scene.remove(sp.mesh);
      sp.mesh.geometry.dispose();
      (sp.mesh.material as THREE.Material).dispose();
    }
    this.sparks = [];
    this.clearWanted();
    this.world.dispose();
    this.sound.dispose();
    this.tex.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
