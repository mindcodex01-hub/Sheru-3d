import {
  AccessorySpec,
  BikeArchetype,
  BikeSpec,
  CarArchetype,
  CarSpec,
  HeliSpec,
  OutfitSpec,
  POISpec,
  WeaponSpec,
} from './types';

function makeCar(
  id: string,
  brand: string,
  name: string,
  archetype: CarArchetype,
  defaultColor: string,
  accentColor: string,
  maxSpeed: number,
  accel: number,
  handling: number,
  price: number,
): CarSpec {
  const dims: Record<CarArchetype, [number, number, number]> = {
    hypercar: [4.6, 2.04, 1.16],
    supercar: [4.55, 1.98, 1.2],
    coupe: [4.5, 1.9, 1.32],
    convertible: [5.0, 1.96, 1.42],
    muscle: [4.75, 1.94, 1.34],
    sedan: [4.68, 1.86, 1.44],
    suv: [4.82, 1.98, 1.88],
    hatchback: [3.85, 1.74, 1.48],
  };
  const [length, width, height] = dims[archetype];
  return { id, brand, name, archetype, defaultColor, accentColor, maxSpeed, accel, handling, price, length, width, height };
}

export const CARS_CATALOG: CarSpec[] = [
  makeCar('mclaren_720s_gold', 'McLaren', '720S Royal Gold', 'supercar', '#d4af37', '#1a1a1d', 52, 24, 3.0, 0),
  makeCar('rolls_royce_dawn_gold', 'Rolls-Royce', 'Dawn Gold Convertible', 'convertible', '#c9a227', '#f5eedc', 40, 15, 2.2, 0),
  makeCar('mercedes_gwagon_gold', 'Mercedes-Benz', 'G-63 AMG Gold', 'suv', '#b8942c', '#18181b', 38, 17, 2.1, 0),
  makeCar('porsche_911_gt3rs', 'Porsche', '911 GT3 RS Gold', 'coupe', '#d8b448', '#151517', 50, 23, 3.1, 0),
  makeCar('bugatti_chiron', 'Bugatti', 'Chiron Super Sport', 'hypercar', '#103b7a', '#0f172a', 58, 26, 2.9, 8500),
  makeCar('bugatti_divo', 'Bugatti', 'Divo Carbon', 'hypercar', '#263238', '#00b4d8', 56, 25, 3.1, 9200),
  makeCar('lamborghini_aventador', 'Lamborghini', 'Aventador SVJ', 'supercar', '#eab308', '#18181b', 54, 24, 2.95, 6500),
  makeCar('lamborghini_huracan', 'Lamborghini', 'Huracan EVO', 'supercar', '#ea580c', '#111827', 51, 23, 3.0, 5200),
  makeCar('lamborghini_urus', 'Lamborghini', 'Urus Performante', 'suv', '#facc15', '#171717', 44, 20, 2.4, 4800),
  makeCar('ferrari_sf90', 'Ferrari', 'SF90 Stradale', 'supercar', '#dc2626', '#18181b', 55, 25, 3.1, 7000),
  makeCar('ferrari_f8', 'Ferrari', 'F8 Tributo', 'supercar', '#b91c1c', '#1c1917', 52, 24, 3.0, 6100),
  makeCar('ferrari_roma', 'Ferrari', 'Roma Spider', 'convertible', '#7f1d1d', '#d6d3d1', 49, 21, 2.8, 5400),
  makeCar('mclaren_p1', 'McLaren', 'P1 Track', 'hypercar', '#f97316', '#18181b', 55, 25, 3.1, 7800),
  makeCar('koenigsegg_jesko', 'Koenigsegg', 'Jesko Absolut', 'hypercar', '#e5e7eb', '#d97706', 60, 27, 3.0, 12000),
  makeCar('pagani_huayra', 'Pagani', 'Huayra BC', 'hypercar', '#94a3b8', '#b91c1c', 54, 24, 3.1, 10500),
  makeCar('aston_valkyrie', 'Aston Martin', 'Valkyrie AMR', 'hypercar', '#065f46', '#d4af37', 56, 25, 3.2, 9500),
  makeCar('bmw_m4', 'BMW', 'M4 Competition', 'coupe', '#0284c7', '#111827', 46, 21, 2.85, 2600),
  makeCar('bmw_m5', 'BMW', 'M5 CS', 'sedan', '#14532d', '#d4af37', 47, 21, 2.75, 2800),
  makeCar('bmw_x7', 'BMW', 'X7 M60i', 'suv', '#1e293b', '#94a3b8', 39, 17, 2.2, 2900),
  makeCar('bmw_i8', 'BMW', 'i8 Roadster', 'supercar', '#f8fafc', '#0ea5e9', 46, 20, 2.85, 3200),
  makeCar('bmw_z4', 'BMW', 'Z4 M40i', 'convertible', '#be123c', '#18181b', 43, 19, 2.8, 2400),
  makeCar('audi_r8', 'Audi', 'R8 V10 Plus', 'supercar', '#dc2626', '#27272a', 50, 23, 3.0, 4200),
  makeCar('audi_rs7', 'Audi', 'RS7 Sportback', 'sedan', '#475569', '#0f172a', 46, 21, 2.7, 3000),
  makeCar('audi_q8', 'Audi', 'RS Q8', 'suv', '#0f172a', '#d97706', 42, 18, 2.3, 3100),
  makeCar('mercedes_amg_gt', 'Mercedes-Benz', 'AMG GT Black', 'supercar', '#334155', '#f59e0b', 51, 23, 3.0, 4600),
  makeCar('mercedes_s580', 'Mercedes-Benz', 'Maybach S580', 'sedan', '#111827', '#cbd5e1', 41, 16, 2.3, 3800),
  makeCar('mercedes_e63', 'Mercedes-Benz', 'E63 S AMG', 'sedan', '#64748b', '#0f172a', 45, 20, 2.7, 2700),
  makeCar('porsche_taycan', 'Porsche', 'Taycan Turbo S', 'sedan', '#e2e8f0', '#0284c7', 48, 24, 2.9, 3600),
  makeCar('porsche_cayenne', 'Porsche', 'Cayenne Turbo GT', 'suv', '#7c2d12', '#18181b', 43, 19, 2.4, 3400),
  makeCar('rolls_royce_phantom', 'Rolls-Royce', 'Phantom VIII', 'sedan', '#0b0f19', '#e5e7eb', 38, 14, 2.0, 7500),
  makeCar('rolls_royce_cullinan', 'Rolls-Royce', 'Cullinan Black', 'suv', '#18181b', '#d4af37', 38, 15, 2.1, 7200),
  makeCar('bentley_continental', 'Bentley', 'Continental GT', 'coupe', '#064e3b', '#f5eedc', 45, 20, 2.7, 4500),
  makeCar('range_rover_sv', 'Range Rover', 'Autobiography SV', 'suv', '#292524', '#d4af37', 39, 16, 2.2, 3400),
  makeCar('range_rover_defender', 'Range Rover', 'Defender 110 V8', 'suv', '#3f6212', '#18181b', 37, 16, 2.2, 2800),
  makeCar('dodge_challenger', 'Dodge', 'Challenger Hellcat', 'muscle', '#b91c1c', '#18181b', 47, 22, 2.4, 2200),
  makeCar('ford_mustang', 'Ford', 'Mustang GT 500', 'muscle', '#1d4ed8', '#f8fafc', 46, 21, 2.55, 2100),
  makeCar('maruti_swift', 'Maruti Suzuki', 'Swift Sport', 'hatchback', '#dc2626', '#18181b', 32, 13, 2.6, 400),
  makeCar('maruti_alto', 'Maruti Suzuki', 'Alto K10', 'hatchback', '#f8fafc', '#475569', 28, 11, 2.5, 200),
  makeCar('maruti_baleno', 'Maruti Suzuki', 'Baleno Alpha', 'hatchback', '#1e40af', '#cbd5e1', 31, 13, 2.5, 350),
  makeCar('maruti_dzire', 'Maruti Suzuki', 'Dzire ZXi+', 'sedan', '#94a3b8', '#334155', 32, 13, 2.4, 420),
  makeCar('maruti_brezza', 'Maruti Suzuki', 'Brezza ZXi', 'suv', '#ca8a04', '#18181b', 32, 13, 2.3, 550),
  makeCar('mahindra_thar', 'Mahindra', 'Thar Roxx 4x4', 'suv', '#b91c1c', '#18181b', 33, 14, 2.2, 750),
  makeCar('mahindra_scorpio', 'Mahindra', 'Scorpio-N Black', 'suv', '#09090b', '#71717a', 35, 15, 2.2, 850),
  makeCar('mahindra_xuv700', 'Mahindra', 'XUV700 AX7L', 'suv', '#1e3a8a', '#cbd5e1', 36, 16, 2.3, 950),
  makeCar('tata_harrier', 'Tata', 'Harrier Dark', 'suv', '#171717', '#525252', 35, 15, 2.3, 850),
  makeCar('tata_nexon', 'Tata', 'Nexon Fearless', 'suv', '#7e22ce', '#f8fafc', 33, 14, 2.4, 650),
  makeCar('tata_safari', 'Tata', 'Safari Accomplished', 'suv', '#d4af37', '#1c1917', 35, 15, 2.2, 950),
  makeCar('hyundai_creta', 'Hyundai', 'Creta SX(O)', 'suv', '#f8fafc', '#18181b', 34, 14, 2.35, 700),
  makeCar('toyota_fortuner', 'Toyota', 'Fortuner Legender', 'suv', '#f8fafc', '#09090b', 37, 16, 2.2, 1400),
  makeCar('vw_virtus', 'Volkswagen', 'Virtus GT', 'sedan', '#991b1b', '#18181b', 37, 16, 2.6, 800),
];

function makeBike(
  id: string,
  brand: string,
  name: string,
  archetype: BikeArchetype,
  defaultColor: string,
  accentColor: string,
  maxSpeed: number,
  accel: number,
  handling: number,
  price: number,
): BikeSpec {
  return { id, brand, name, archetype, defaultColor, accentColor, maxSpeed, accel, handling, price };
}

export const BIKES_CATALOG: BikeSpec[] = [
  makeBike('suzuki_hayabusa', 'Suzuki', 'Hayabusa Silver 1300', 'superbike', '#cbd5e1', '#18181b', 56, 26, 3.3, 0),
  makeBike('hero_honda_splendor', 'Hero Honda', 'Splendor Plus Classic', 'commuter', '#111827', '#d97706', 28, 12, 3.2, 0),
  makeBike('bajaj_pulsar_ns200', 'Bajaj', 'Pulsar NS200', 'street', '#dc2626', '#111827', 36, 17, 3.3, 350),
  makeBike('bajaj_pulsar_rs200', 'Bajaj', 'Pulsar RS200', 'superbike', '#eab308', '#18181b', 38, 18, 3.3, 450),
  makeBike('bajaj_pulsar_220f', 'Bajaj', 'Pulsar 220F', 'street', '#1e3a8a', '#cbd5e1', 37, 17, 3.2, 400),
  makeBike('royal_enfield_classic', 'Royal Enfield', 'Classic 350 Chrome', 'cruiser', '#7f1d1d', '#d4af37', 32, 13, 2.8, 550),
  makeBike('royal_enfield_gt', 'Royal Enfield', 'Continental GT 650', 'cruiser', '#cbd5e1', '#b91c1c', 38, 16, 2.9, 850),
  makeBike('royal_enfield_himalayan', 'Royal Enfield', 'Himalayan 450', 'adventure', '#57534e', '#f59e0b', 35, 15, 2.9, 750),
  makeBike('ktm_duke_390', 'KTM', 'Duke 390 Orange', 'street', '#f97316', '#0f172a', 42, 21, 3.5, 900),
  makeBike('ktm_rc_390', 'KTM', 'RC 390 GP', 'superbike', '#ea580c', '#f8fafc', 44, 21, 3.5, 1050),
  makeBike('yamaha_r15', 'Yamaha', 'R15 V4 Racing Blue', 'superbike', '#1d4ed8', '#18181b', 39, 18, 3.4, 650),
  makeBike('yamaha_mt15', 'Yamaha', 'MT-15 Dark Side', 'street', '#334155', '#06b6d4', 37, 18, 3.4, 600),
  makeBike('yamaha_r1', 'Yamaha', 'YZF-R1M Carbon', 'superbike', '#1e40af', '#cbd5e1', 54, 25, 3.5, 2800),
  makeBike('honda_cbr650r', 'Honda', 'CBR650R Red', 'superbike', '#dc2626', '#111827', 47, 22, 3.3, 1800),
  makeBike('honda_shine', 'Honda', 'Shine SP 125', 'commuter', '#374151', '#dc2626', 29, 12, 3.1, 200),
  makeBike('kawasaki_zx10r', 'Kawasaki', 'Ninja ZX-10R', 'superbike', '#16a34a', '#09090b', 55, 26, 3.4, 3000),
  makeBike('ducati_panigale', 'Ducati', 'Panigale V4 R', 'superbike', '#b91c1c', '#f8fafc', 56, 26, 3.45, 3800),
  makeBike('bmw_s1000rr', 'BMW', 'S1000RR M Pack', 'superbike', '#f8fafc', '#dc2626', 55, 25, 3.45, 3400),
  makeBike('tvs_apache_rr310', 'TVS', 'Apache RR 310', 'superbike', '#991b1b', '#f8fafc', 40, 19, 3.35, 700),
  makeBike('harley_fatboy', 'Harley-Davidson', 'Fat Boy 114', 'cruiser', '#1c1917', '#d4af37', 38, 16, 2.5, 2600),
];

export const HELIS_CATALOG: HeliSpec[] = [
  { id: 'heli_royal_gold', name: 'Royal Gold H145', brand: 'Airbus Executive', defaultColor: '#d4af37', accentColor: '#111827', maxSpeed: 42, liftPower: 16, price: 0 },
  { id: 'heli_delhi_hawk', name: 'Delhi Tactical Hawk', brand: 'AeroForce', defaultColor: '#1e293b', accentColor: '#f59e0b', maxSpeed: 48, liftPower: 19, price: 12000 },
  { id: 'heli_sky_pearl', name: 'Sky Pearl Bell 407', brand: 'Bell Luxury', defaultColor: '#f8fafc', accentColor: '#0284c7', maxSpeed: 38, liftPower: 14, price: 8000 },
];

export const WEAPONS_CATALOG: WeaponSpec[] = [
  { id: 'deagle_gold', name: 'Desert Eagle Gold', shortName: 'Deagle', category: 'pistol', ammoType: '.50 AE', price: 0, damage: 45, fireRate: 2.6, magSize: 7, reloadTime: 1.3, spread: 0.015, range: 70, recoil: 0.06, color: '#d4af37', accent: '#1a1a1d', auto: false },
  { id: 'glock_tac', name: 'Glock 19 Tactical', shortName: 'Glock', category: 'pistol', ammoType: '9mm', price: 950, damage: 24, fireRate: 5.0, magSize: 15, reloadTime: 1.1, spread: 0.02, range: 55, recoil: 0.03, color: '#27272a', accent: '#71717a', auto: false },
  { id: 'mp5_smg', name: 'MP5 Compact SMG', shortName: 'MP5', category: 'smg', ammoType: '9mm SMG', price: 0, damage: 18, fireRate: 10.5, magSize: 30, reloadTime: 1.5, spread: 0.035, range: 60, recoil: 0.025, color: '#1f2937', accent: '#94a3b8', auto: true },
  { id: 'uzi_pro', name: 'Micro Uzi Gold', shortName: 'Uzi', category: 'smg', ammoType: '.45 ACP', price: 1800, damage: 15, fireRate: 13.5, magSize: 32, reloadTime: 1.4, spread: 0.055, range: 45, recoil: 0.03, color: '#ca8a04', accent: '#18181b', auto: true },
  { id: 'ak47_gold', name: 'AK-47 Royal Gold', shortName: 'AK-47', category: 'rifle', ammoType: '7.62mm', price: 3200, damage: 34, fireRate: 7.5, magSize: 30, reloadTime: 1.8, spread: 0.03, range: 110, recoil: 0.05, color: '#d4af37', accent: '#78350f', auto: true },
  { id: 'm4a1_carbon', name: 'M4A1 Carbon Spec', shortName: 'M4A1', category: 'rifle', ammoType: '5.56 NATO', price: 3600, damage: 28, fireRate: 9.0, magSize: 30, reloadTime: 1.65, spread: 0.022, range: 120, recoil: 0.035, color: '#18181b', accent: '#0284c7', auto: true },
  { id: 'shotgun_pump', name: 'Royal Pump Shotgun', shortName: 'Shotgun', category: 'shotgun', ammoType: '12 Gauge', price: 2400, damage: 85, fireRate: 1.25, magSize: 8, reloadTime: 2.0, spread: 0.09, range: 28, recoil: 0.11, color: '#3f3f46', accent: '#92400e', auto: false },
  { id: 'awm_sniper', name: 'AWM Gold Sniper', shortName: 'Sniper', category: 'sniper', ammoType: '.338 Lapua', price: 5400, damage: 150, fireRate: 0.85, magSize: 5, reloadTime: 2.3, spread: 0.002, range: 220, recoil: 0.14, color: '#14532d', accent: '#d4af37', auto: false },
  { id: 'minigun_heavy', name: 'Vulcan Gold Minigun', shortName: 'Minigun', category: 'heavy', ammoType: '7.62 Belt', price: 9500, damage: 22, fireRate: 18.0, magSize: 100, reloadTime: 2.9, spread: 0.065, range: 95, recoil: 0.028, color: '#334155', accent: '#f59e0b', auto: true },
];

export const OUTFITS_CATALOG: OutfitSpec[] = [
  { id: 'royal_white_gold', name: 'Royal White-Gold Suit', category: 'Luxury Suit', primary: '#f6f2e9', secondary: '#18181b', accent: '#d4af37', pants: '#ece6d8', shoes: '#d4af37', metalness: 0.15, roughness: 0.55 },
  { id: 'crimson_sherwani', name: 'Crimson Maharaja Sherwani', category: 'Traditional', primary: '#7f1d1d', secondary: '#f5e7c2', accent: '#e5b842', pants: '#f3e8d2', shoes: '#b45309', metalness: 0.25, roughness: 0.48 },
  { id: 'midnight_tux', name: 'Midnight Gold Tuxedo', category: 'Executive', primary: '#111827', secondary: '#f8fafc', accent: '#d4af37', pants: '#0f172a', shoes: '#18181b', metalness: 0.2, roughness: 0.42 },
  { id: 'gold_tracksuit', name: 'Lion Gold Tracksuit', category: 'Streetwear', primary: '#d4af37', secondary: '#18181b', accent: '#fef08a', pants: '#1f2937', shoes: '#f8fafc', metalness: 0.45, roughness: 0.35 },
  { id: 'emerald_kurta', name: 'Emerald Royal Kurta', category: 'Traditional', primary: '#065f46', secondary: '#fef3c7', accent: '#eab308', pants: '#f5f0e1', shoes: '#78350f', metalness: 0.15, roughness: 0.6 },
  { id: 'cyber_street', name: 'Cobalt Designer Jacket', category: 'Streetwear', primary: '#1e3a8a', secondary: '#e2e8f0', accent: '#38bdf8', pants: '#1e293b', shoes: '#e2e8f0', metalness: 0.3, roughness: 0.4 },
  { id: 'ivory_resort', name: 'Ivory Coastal Linen', category: 'Casual', primary: '#e7e5e4', secondary: '#0ea5e9', accent: '#d97706', pants: '#d6d3d1', shoes: '#78350f', metalness: 0.05, roughness: 0.78 },
  { id: 'velvet_burgundy', name: 'Velvet Burgundy Blazer', category: 'Luxury Suit', primary: '#4c0519', secondary: '#18181b', accent: '#fbbf24', pants: '#1c1917', shoes: '#3f3f46', metalness: 0.18, roughness: 0.5 },
];

export const SHADES_CATALOG: AccessorySpec[] = [
  { id: 'gold_aviator', name: 'Gold Aviators', type: 'shades', color: '#d4af37' },
  { id: 'obsidian_shield', name: 'Obsidian Shades', type: 'shades', color: '#111827' },
  { id: 'blue_mirror', name: 'Cobalt Mirror', type: 'shades', color: '#0284c7' },
  { id: 'none', name: 'No Glasses', type: 'shades', color: 'transparent' },
];

export const PAINT_SWATCHES = [
  '#d4af37', '#f8fafc', '#111827', '#dc2626', '#1d4ed8', '#059669',
  '#f97316', '#eab308', '#7e22ce', '#06b6d4', '#be123c', '#475569',
];

export const NEON_SWATCHES = [
  'none', '#d4af37', '#00e5ff', '#ff2d78', '#22c55e', '#a855f7', '#f97316',
];

export const DELHI_POIS: POISpec[] = [
  { id: 'mansion', name: 'Sheru Mansion', x: 0, z: -28, radius: 22, color: '#d4af37', kind: 'mansion' },
  { id: 'ghop_ghop', name: 'Ghop Ghop Intl HQ', x: -74, z: -18, radius: 24, color: '#22d3ee', kind: 'company' },
  { id: 'gun_shop', name: 'Royal Arms Gun Shop', x: 60, z: -14, radius: 14, color: '#ef4444', kind: 'gunshop' },
  { id: 'club', name: 'Crown Gold Club', x: 62, z: 12, radius: 14, color: '#e879f9', kind: 'club' },
  { id: 'garage', name: 'Glass Garage', x: 28, z: -12, radius: 12, color: '#f59e0b', kind: 'garage' },
  { id: 'wardrobe', name: 'Dressing Room', x: -11, z: -22, radius: 5, color: '#eab308', kind: 'wardrobe' },
  { id: 'helipad', name: 'Estate Helipad', x: -30, z: -8, radius: 9, color: '#22c55e', kind: 'helipad' },
  { id: 'school', name: "Tigeren's School", x: 112, z: -32, radius: 28, color: '#3b82f6', kind: 'school' },
  { id: 'india_gate', name: 'India Gate Plaza', x: 0, z: 122, radius: 20, color: '#fb923c', kind: 'landmark' },
  { id: 'mall', name: 'Delhi Luxury Mall', x: -96, z: 36, radius: 18, color: '#a855f7', kind: 'service' },
  { id: 'showroom', name: 'Supercars Showroom', x: 96, z: 58, radius: 16, color: '#facc15', kind: 'garage' },
  { id: 'hospital', name: 'City Hospital', x: -98, z: -48, radius: 16, color: '#ef4444', kind: 'service' },
  { id: 'police', name: 'Delhi Police HQ', x: -56, z: 96, radius: 15, color: '#0ea5e9', kind: 'service' },
  { id: 'petrol', name: 'Highway Petrol Pump', x: 52, z: 72, radius: 12, color: '#f97316', kind: 'service' },
  { id: 'park', name: 'Central Park', x: 0, z: 68, radius: 22, color: '#10b981', kind: 'park' },
];
