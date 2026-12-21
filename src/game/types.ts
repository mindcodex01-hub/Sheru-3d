export type GamePhase = 'title' | 'playing' | 'paused' | 'phone' | 'wardrobe' | 'gunshop' | 'backpack' | 'defeated';
export type ControlMode = 'foot' | 'car' | 'bike' | 'heli';
export type CharacterId = 'sheru' | 'tigeren';
export type CameraMode = 'chase' | 'close' | 'cinematic' | 'fpv';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type TimePreset = 'day' | 'dusk' | 'night';

export type CarArchetype =
  | 'supercar'
  | 'hypercar'
  | 'suv'
  | 'sedan'
  | 'hatchback'
  | 'convertible'
  | 'muscle'
  | 'coupe';

export type BikeArchetype = 'superbike' | 'street' | 'cruiser' | 'commuter' | 'adventure';

export interface CarSpec {
  id: string;
  name: string;
  brand: string;
  archetype: CarArchetype;
  defaultColor: string;
  accentColor: string;
  maxSpeed: number;
  accel: number;
  handling: number;
  price: number;
  length: number;
  width: number;
  height: number;
}

export interface BikeSpec {
  id: string;
  name: string;
  brand: string;
  archetype: BikeArchetype;
  defaultColor: string;
  accentColor: string;
  maxSpeed: number;
  accel: number;
  handling: number;
  price: number;
}

export interface HeliSpec {
  id: string;
  name: string;
  brand: string;
  defaultColor: string;
  accentColor: string;
  maxSpeed: number;
  liftPower: number;
  price: number;
}

export interface WeaponSpec {
  id: string;
  name: string;
  shortName: string;
  category: 'pistol' | 'smg' | 'rifle' | 'shotgun' | 'sniper' | 'heavy';
  ammoType: string;
  price: number;
  damage: number;
  fireRate: number;
  magSize: number;
  reloadTime: number;
  spread: number;
  range: number;
  recoil: number;
  color: string;
  accent: string;
  auto: boolean;
}

export interface OutfitSpec {
  id: string;
  name: string;
  category: 'Luxury Suit' | 'Traditional' | 'Streetwear' | 'Executive' | 'Casual';
  primary: string;
  secondary: string;
  accent: string;
  pants: string;
  shoes: string;
  metalness: number;
  roughness: number;
}

export interface AccessorySpec {
  id: string;
  name: string;
  type: 'shades' | 'chain' | 'watch';
  color: string;
}

export interface POISpec {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  kind: 'mansion' | 'garage' | 'wardrobe' | 'helipad' | 'school' | 'landmark' | 'service' | 'park' | 'company' | 'gunshop' | 'club';
}

export interface VehicleCustomization {
  color: string;
  rimColor: string;
  neonColor: string;
  spoiler: boolean;
  engineLevel: number;
  handlingLevel: number;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  timePreset: TimePreset;
  autoCycleTime: boolean;
  sfxVolume: number;
  musicVolume: number;
  sensitivity: number;
  muted: boolean;
}

export interface SavedState {
  cash: number;
  unlimitedMoney: boolean;
  companyBalance: number;
  dayCount: number;
  cycleSeconds: number;
  activeCharacter: CharacterId;
  outfitId: string;
  shadesId: string;
  shoeColor: string;
  tigerenOutfitId: string;
  ownedCars: string[];
  ownedBikes: string[];
  ownedHelis: string[];
  ownedGuns: number[];
  activeGunSlots: number[]; // max 3 indices into WEAPONS_CATALOG
  backpackGuns: number[]; // extra owned weapon indices
  vehicleCustom: Record<string, VehicleCustomization>;
  settings: GameSettings;
  score: number;
  lastPos: { x: number; y: number; z: number; yaw: number };
}

export interface NearbyPrompt {
  id: string;
  label: string;
  sublabel?: string;
  actionType: 'car' | 'bike' | 'heli' | 'wardrobe' | 'school' | 'cash' | 'gate' | 'npc' | 'gunshop' | 'company' | 'club';
  targetId?: string;
}

export interface DamageTick {
  id: number;
  amount: number;
  age: number;
}

export interface RoutePoint {
  x: number;
  z: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: ControlMode;
  activeCharacter: CharacterId;
  cameraMode: CameraMode;
  health: number;
  maxHealth: number;
  damageFlash: number;
  lastDamageTick: DamageTick | null;
  totalDamageTaken: number;
  stamina: number;
  cash: number;
  unlimitedMoney: boolean;
  companyBalance: number;
  companyNpcCount: number;
  wantedLevel: number;
  policeActive: number;
  score: number;
  speedKmh: number;
  altitudeM: number;
  rpmRatio: number;
  vehicleName: string;
  vehicleId: string;
  boostActive: boolean;
  boostCooldown: number;
  stuntText: string;
  stuntBonus: number;
  equippedWeaponIndex: number; // -1 = unarmed, 0..8
  ownedGuns: number[];
  activeGunSlots: number[]; // max 3 active guns shown in radial wheel
  backpackGuns: number[]; // extra guns in stash
  ammoInMag: number;
  ammoReserve: number;
  reloading: boolean;
  reloadProgress: number;
  weaponWheelOpen: boolean;
  muted: boolean;
  dayCount: number;
  cyclePhase: 'Day' | 'Dusk' | 'Night';
  timeOfDayLabel: string;
  timeHours: number;
  isRaining: boolean;
  rainRemainingSec: number;
  nearby: NearbyPrompt | null;
  waypointId: string | null;
  routeTarget: RoutePoint | null;
  routePoints: RoutePoint[];
  routeLabel: string;
  toast: string | null;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  outfitId: string;
  shadesId: string;
  shoeColor: string;
  tigerenOutfitId: string;
  ownedCars: string[];
  ownedBikes: string[];
  ownedHelis: string[];
  vehicleCustom: Record<string, VehicleCustomization>;
  settings: GameSettings;
  targetsHit: number;
  vehiclesPositions: Array<{ x: number; z: number; kind: 'car' | 'bike' | 'heli' | 'police' }>;
  npcPositions: Array<{ x: number; z: number; role: string }>;
  cashPositions: Array<{ x: number; z: number }>;
  fps: number;
}
