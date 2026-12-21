import * as THREE from 'three';
import { createNPC } from './characters';
import { DELHI_POIS } from './catalog';
import { ProceduralTexturePack } from './textures';

export interface ColliderBox {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxY: number;
}

export interface CashPickup {
  id: string;
  mesh: THREE.Group;
  x: number;
  z: number;
  amount: number;
  collected: boolean;
  respawnTimer: number;
}

export interface TargetDummy {
  id: string;
  mesh: THREE.Group;
  x: number;
  y: number;
  z: number;
  radius: number;
  hp: number;
  maxHp: number;
  respawnTimer: number;
  hitFlash: number;
}

export interface AnimatedNPC {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  role: 'guard' | 'student' | 'teacher' | 'citizen' | 'worker' | 'shopkeeper' | 'dancer';
  homeX: number;
  homeZ: number;
  homeY: number;
  x: number;
  z: number;
  radius: number;
  angle: number;
  speed: number;
  phase: number;
  hostile: boolean;
  attackCooldown: number;
}

export interface FlutteringBill {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  spinX: number;
  spinY: number;
  spinZ: number;
  life: number;
  grounded: boolean;
}

export interface DelhiWorld {
  group: THREE.Group;
  colliders: ColliderBox[];
  cashPickups: CashPickup[];
  targets: TargetDummy[];
  npcs: AnimatedNPC[];
  clubDancers: AnimatedNPC[];
  clubLights: THREE.PointLight[];
  fountainDrops: THREE.InstancedMesh;
  fountainData: Array<{ angle: number; speed: number; t: number; radius: number }>;
  lampBulbs: THREE.MeshStandardMaterial[];
  windowEmissiveMat: THREE.MeshStandardMaterial;
  gateLeft: THREE.Object3D;
  gateRight: THREE.Object3D;
  gateOpenAmount: number;
  wardrobeBeacon: THREE.Mesh;
  gunShopBeacon: THREE.Mesh;
  companyBeacon: THREE.Mesh;
  clubBeacon: THREE.Mesh;
  waypointBeam: THREE.Mesh;
  poolWater: THREE.Mesh;
  rainPoints: THREE.Points;
  spawnCashBills: (x: number, y: number, z: number, count?: number) => void;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    nightFactor: number,
    isRaining: boolean,
    waypointId: string | null,
    routeTarget: { x: number; z: number } | null,
  ) => void;
  dispose: () => void;
}

function addBox(
  parent: THREE.Group,
  colliders: ColliderBox[] | null,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  castShadow = true,
  receiveShadow = true,
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y + h / 2, z);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  if (colliders) {
    colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, maxY: y + h });
  }
  return m;
}

export function buildDelhiWorld(tex: ProceduralTexturePack): DelhiWorld {
  const group = new THREE.Group();
  const colliders: ColliderBox[] = [];
  const lampBulbs: THREE.MeshStandardMaterial[] = [];

  // Shared PBR Materials
  const grassMat = new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 0.94, metalness: 0.02 });
  const roadMat = new THREE.MeshStandardMaterial({ map: tex.asphalt, roughness: 0.86, metalness: 0.04, polygonOffset: true, polygonOffsetFactor: -1 });
  const sidewalkMat = new THREE.MeshStandardMaterial({ map: tex.sidewalk, roughness: 0.82, metalness: 0.03 });
  const marbleMat = new THREE.MeshStandardMaterial({ map: tex.marble, bumpMap: tex.marbleBump, bumpScale: 0.03, roughness: 0.42, metalness: 0.05 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.22, metalness: 0.9 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.45, metalness: 0.78 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x7dd3fc, roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.46, depthWrite: false });
  const brickMat = new THREE.MeshStandardMaterial({ map: tex.brick, roughness: 0.82, metalness: 0.04 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ map: tex.sandstone, roughness: 0.84, metalness: 0.03 });
  const windowEmissiveMat = new THREE.MeshStandardMaterial({
    map: tex.buildingWindowDay,
    emissiveMap: tex.buildingWindowNight,
    emissive: 0xffd584,
    emissiveIntensity: 0.15,
    roughness: 0.38,
    metalness: 0.35,
  });

  // Extended Horizon Ground (no boxed void!)
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), grassMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // Paved Mansion Estate Courtyard (cream stone plaza)
  const courtyard = new THREE.Mesh(
    new THREE.BoxGeometry(88, 0.12, 74),
    new THREE.MeshStandardMaterial({ map: tex.sidewalk, color: 0xefe8d8, roughness: 0.68 }),
  );
  courtyard.position.set(0, 0.02, -14);
  courtyard.receiveShadow = true;
  group.add(courtyard);

  // Main Delhi Boulevards & Ring Road
  const roadStrip = (x: number, z: number, len: number, wid: number, horiz: boolean) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(wid, len), roadMat);
    r.rotation.x = -Math.PI / 2;
    if (horiz) r.rotation.z = Math.PI / 2;
    r.position.set(x, 0.09, z);
    r.receiveShadow = true;
    group.add(r);
  };
  // East-West grand boulevard in front of Sheru Mansion & School
  roadStrip(0, 34, 480, 14, true);
  // North-South boulevard to India Gate Plaza
  roadStrip(0, 100, 220, 14, false);
  // Outer Ring Roads
  roadStrip(0, -108, 420, 14, true);
  roadStrip(0, 152, 420, 14, true);
  roadStrip(-148, 22, 280, 14, false);
  roadStrip(172, 22, 280, 14, false);
  // Mansion driveway connecting courtyard to boulevard
  roadStrip(0, 22, 24, 10, false);

  // =============================================
  // 1. SHERU BHAI'S LUXURY MODERN MANSION
  // =============================================
  const mansion = new THREE.Group();
  group.add(mansion);

  // Foundation plinth
  addBox(mansion, null, 0, 0, -28, 36, 0.6, 18, marbleMat, false, true);

  // Ground floor wings (leaving open front central lobby entrance + open left Dressing Room!)
  addBox(mansion, colliders, -13, 0.6, -28, 10, 6.2, 14, marbleMat); // Left wing (Dressing Room)
  addBox(mansion, colliders, 13, 0.6, -28, 10, 6.2, 14, marbleMat); // Right wing (Living/Gaming)
  addBox(mansion, colliders, 0, 0.6, -34, 16, 6.2, 2.5, marbleMat); // Back wall

  // Grand interior floor & glowing lobby furniture
  const lobbyRug = new THREE.Mesh(
    new THREE.BoxGeometry(10, 0.08, 8),
    new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.9 }),
  );
  lobbyRug.position.set(0, 0.65, -28);
  mansion.add(lobbyRug);
  // Luxury sofa set inside lobby
  addBox(mansion, null, 0, 0.65, -31.2, 5.2, 0.85, 1.4, new THREE.MeshStandardMaterial({ color: 0xf6f0e4, roughness: 0.72 }));
  addBox(mansion, null, 0, 0.65, -28.8, 2.4, 0.48, 1.3, goldMat); // coffee table

  // Second floor terrace slab & grand hall
  addBox(mansion, null, 0, 6.8, -28, 38, 0.8, 19, marbleMat);
  addBox(mansion, colliders, 0, 7.6, -29, 28, 5.8, 11, marbleMat);
  // Upper panoramic windows
  const upperGlass = new THREE.Mesh(new THREE.BoxGeometry(24, 4.1, 0.35), glassMat);
  upperGlass.position.set(0, 10.5, -23.3);
  mansion.add(upperGlass);

  // Gold roof cornice & pediment
  addBox(mansion, null, 0, 13.4, -29, 30, 0.9, 12.5, marbleMat);
  addBox(mansion, null, 0, 14.3, -23, 30.2, 0.32, 0.65, goldMat);
  addBox(mansion, null, 0, 7.6, -18.7, 38.2, 0.25, 0.4, goldMat);

  // Iconic Neoclassical Columns
  for (const cx of [-16, -9, -4.5, 4.5, 9, 16]) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.62, 6.2, 12), marbleMat);
    col.position.set(cx, 3.7, -19.8);
    col.castShadow = true;
    mansion.add(col);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.35, 1.45), goldMat);
    cap.position.set(cx, 6.7, -19.8);
    mansion.add(cap);
  }

  // Balcony Gold Railing
  const rail = new THREE.Mesh(new THREE.BoxGeometry(36, 0.14, 0.14), goldMat);
  rail.position.set(0, 8.75, -18.8);
  mansion.add(rail);

  // SHERU BHAI MANSION Golden Signboard
  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(14, 2.4, 0.4),
    new THREE.MeshStandardMaterial({ map: tex.mansionSign, emissiveMap: tex.mansionSign, emissive: 0x6b5210, emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.55 }),
  );
  sign.position.set(0, 15.6, -23.1);
  mansion.add(sign);

  // Twin Lion Golden Emblem Plaques flanking the entrance
  for (const sx of [-6.8, 6.8]) {
    const plaque = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.28, 16), goldMat);
    plaque.rotation.x = Math.PI / 2;
    plaque.position.set(sx, 4.5, -20.9);
    mansion.add(plaque);
  }

  // Dressing Room Wardrobe Trigger Beacon (right outside left wing doorway so easy to walk into)
  const wardrobeBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd4af37, emissiveIntensity: 0.7, transparent: true, opacity: 0.65 }),
  );
  wardrobeBeacon.position.set(-11, 0.2, -18.2);
  group.add(wardrobeBeacon);
  // Decorative Wardrobe Rack Arch next to Dressing Room beacon
  const rack = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.8, 0.7), goldMat);
  rack.position.set(-13, 1.9, -20.8);
  mansion.add(rack);

  // Swimming Pool (right lawn behind/beside mansion)
  addBox(mansion, null, -28, 0.08, -28, 14, 0.22, 10, marbleMat, false, true);
  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(12.2, 8.2),
    new THREE.MeshStandardMaterial({ map: tex.waterNormal, color: 0x22d3ee, roughness: 0.12, metalness: 0.2 }),
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(-28, 0.24, -28);
  mansion.add(poolWater);

  // Courtyard Circular Tiered Fountain
  const fBase = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 0.9, 24), marbleMat);
  fBase.position.set(0, 0.5, 2);
  fBase.receiveShadow = true;
  fBase.castShadow = true;
  group.add(fBase);
  colliders.push({ minX: -4.8, maxX: 4.8, minZ: -2.8, maxZ: 6.8, maxY: 1.5 });
  const fWater = new THREE.Mesh(
    new THREE.CylinderGeometry(4.6, 4.6, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.12, metalness: 0.28 }),
  );
  fWater.position.set(0, 0.92, 2);
  group.add(fWater);
  const fTier = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 2.2, 16), marbleMat);
  fTier.position.set(0, 1.6, 2);
  fTier.castShadow = true;
  group.add(fTier);
  const fTop = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 0.6, 0.6, 16), goldMat);
  fTop.position.set(0, 2.8, 2);
  group.add(fTop);

  // Animated Fountain Water Spray Particles (InstancedMesh)
  const dropCount = 48;
  const fountainDrops = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.14, 6, 6),
    new THREE.MeshBasicMaterial({ color: 0xbef2ff, transparent: true, opacity: 0.85 }),
    dropCount,
  );
  fountainDrops.frustumCulled = false;
  const fountainData = Array.from({ length: dropCount }, (_, i) => ({
    angle: (i / dropCount) * Math.PI * 2,
    speed: 3.2 + (i % 5) * 0.45,
    t: Math.random(),
    radius: 0.6 + (i % 4) * 0.45,
  }));
  group.add(fountainDrops);

  // Modern Curved Glass Garage / Lounge (Right side of courtyard)
  addBox(group, null, 28, 0.08, -12, 18, 0.3, 18, new THREE.MeshStandardMaterial({ color: 0x272a30, roughness: 0.45 }), false, true);
  addBox(group, colliders, 36.5, 0.3, -12, 0.8, 5.2, 18, marbleMat); // back wall
  addBox(group, colliders, 28, 0.3, -20.6, 18, 5.2, 0.8, marbleMat); // north wall
  addBox(group, null, 28, 5.5, -12, 19, 0.5, 19, marbleMat); // roof
  addBox(group, null, 28, 6.0, -3.2, 19, 0.25, 0.45, goldMat); // gold trim
  const gGlass = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.9, 17), glassMat);
  gGlass.position.set(19.3, 2.8, -12);
  gGlass.renderOrder = 3;
  group.add(gGlass);
  // Leave front open for driving right out!

  // Estate Perimeter Walls & Animated Main Gate
  addBox(group, colliders, -25, 0, 18, 36, 3.2, 0.9, marbleMat);
  addBox(group, colliders, 25, 0, 18, 36, 3.2, 0.9, marbleMat);
  addBox(group, colliders, -43, 0, -14, 0.9, 3.2, 65, marbleMat);
  addBox(group, colliders, 43, 0, -14, 0.9, 3.2, 65, marbleMat);
  addBox(group, colliders, 0, 0, -47, 86, 3.2, 0.9, marbleMat);

  // Gate Pillars
  for (const gx of [-6.8, 6.8]) {
    addBox(group, colliders, gx, 0, 18, 1.9, 4.8, 1.9, marbleMat);
    const lionFinial = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), goldMat);
    lionFinial.position.set(gx, 5.3, 18);
    group.add(lionFinial);
  }
  const gateLeft = new THREE.Group();
  gateLeft.position.set(-5.8, 0, 18);
  const glMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.4, 0.22), darkMetal);
  glMesh.position.set(2.8, 1.7, 0);
  gateLeft.add(glMesh);
  group.add(gateLeft);

  const gateRight = new THREE.Group();
  gateRight.position.set(5.8, 0, 18);
  const grMesh = new THREE.Mesh(new THREE.BoxGeometry(5.6, 3.4, 0.22), darkMetal);
  grMesh.position.set(-2.8, 1.7, 0);
  gateRight.add(grMesh);
  group.add(gateRight);

  // Estate Helipad (West courtyard)
  const helipadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 14),
    new THREE.MeshStandardMaterial({ map: tex.helipad, roughness: 0.72, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  helipadMesh.rotation.x = -Math.PI / 2;
  helipadMesh.position.set(-30, 0.14, -8);
  helipadMesh.receiveShadow = true;
  group.add(helipadMesh);

  // =============================================
  // 2. TIGEREN'S MODERN SCHOOL (TIGEREN ACADEMY)
  // =============================================
  const school = new THREE.Group();
  group.add(school);
  const sx = 112;
  const sz = -32;

  // Campus pavement
  const scGround = new THREE.Mesh(new THREE.BoxGeometry(74, 0.12, 68), sidewalkMat);
  scGround.position.set(sx, 0.02, sz);
  scGround.receiveShadow = true;
  school.add(scGround);

  // Main modern school building (multi-wing)
  addBox(school, colliders, sx, 0.1, sz - 14, 42, 11.5, 16, new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.65 }));
  addBox(school, colliders, sx - 16, 0.1, sz - 2, 10, 8.5, 14, brickMat);
  addBox(school, colliders, sx + 16, 0.1, sz - 2, 10, 8.5, 14, brickMat);
  // Modern Blue Glass Facade
  const scWin = new THREE.Mesh(new THREE.BoxGeometry(30, 7.6, 0.35), glassMat);
  scWin.position.set(sx, 6.2, sz - 5.8);
  school.add(scWin);
  // School signboard
  const scSign = new THREE.Mesh(
    new THREE.BoxGeometry(16, 2.5, 0.4),
    new THREE.MeshStandardMaterial({ map: tex.schoolSign, roughness: 0.4 }),
  );
  scSign.position.set(sx, 12.6, sz - 5.9);
  school.add(scSign);

  // Basketball Court
  const bb = new THREE.Mesh(new THREE.PlaneGeometry(18, 10), new THREE.MeshStandardMaterial({ map: tex.basketball, roughness: 0.78 }));
  bb.rotation.x = -Math.PI / 2;
  bb.position.set(sx - 18, 0.14, sz + 18);
  school.add(bb);
  // Basketball hoops
  for (const hx of [-8.2, 8.2]) {
    addBox(school, null, sx - 18 + hx, 0.1, sz + 18, 0.25, 3.2, 0.25, darkMetal);
    addBox(school, null, sx - 18 + hx * 0.96, 2.6, sz + 18, 0.15, 1.1, 1.5, new THREE.MeshStandardMaterial({ color: 0xffffff }));
  }

  // Football Ground
  const fb = new THREE.Mesh(new THREE.PlaneGeometry(24, 15), new THREE.MeshStandardMaterial({ map: tex.football, roughness: 0.9 }));
  fb.rotation.x = -Math.PI / 2;
  fb.position.set(sx + 16, 0.14, sz + 18);
  school.add(fb);
  for (const gx of [-11.5, 11.5]) {
    addBox(school, null, sx + 16 + gx, 0.1, sz + 18, 0.2, 2.2, 4.6, new THREE.MeshStandardMaterial({ color: 0xffffff }));
  }

  // Two Parked Yellow School Buses
  const busYellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25 });
  for (let b = 0; b < 2; b++) {
    const bx = sx - 28 + b * 10;
    const bz = sz + 30;
    addBox(school, colliders, bx, 0.4, bz, 2.6, 2.8, 8.4, busYellow);
    const bWin = new THREE.Mesh(new THREE.BoxGeometry(2.65, 1.0, 6.8), new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15 }));
    bWin.position.set(bx, 2.25, bz);
    school.add(bWin);
  }

  // =============================================
  // 3. INDIA GATE MONUMENT PLAZA
  // =============================================
  const ig = new THREE.Group();
  ig.position.set(0, 0, 122);
  group.add(ig);
  addBox(ig, null, 0, 0, 0, 46, 0.18, 34, sidewalkMat, false, true);
  // Two massive sandstone piers + grand arch lintel
  addBox(ig, colliders, -8.2, 0.18, 0, 6.2, 21, 7.6, sandstoneMat);
  addBox(ig, colliders, 8.2, 0.18, 0, 6.2, 21, 7.6, sandstoneMat);
  addBox(ig, null, 0, 14.5, 0, 23.5, 7.2, 7.8, sandstoneMat);
  addBox(ig, null, 0, 21.7, 0, 25.0, 2.2, 8.8, sandstoneMat);
  addBox(ig, null, 0, 23.9, 0, 19.5, 1.8, 6.8, sandstoneMat);
  addBox(ig, null, 0, 25.7, 0, 13.0, 1.2, 4.8, goldMat);

  // =============================================
  // 4. DELHI LANDMARKS & SKYLINE
  // =============================================
  const landmarks = [
    { x: -96, z: 36, w: 30, h: 18, d: 22, color: 0x3b2f5a, label: 'MALL' },
    { x: 96, z: 58, w: 26, h: 10, d: 18, color: 0x1e293b, label: 'SHOWROOM' },
    { x: -98, z: -48, w: 26, h: 20, d: 20, color: 0xe5e7eb, label: 'HOSPITAL' },
    { x: -56, z: 96, w: 22, h: 13, d: 16, color: 0x1e3a5f, label: 'POLICE' },
    { x: 52, z: 72, w: 16, h: 6, d: 10, color: 0xf97316, label: 'PETROL' },
  ];
  for (const lm of landmarks) {
    addBox(
      group,
      colliders,
      lm.x,
      0,
      lm.z,
      lm.w,
      lm.h,
      lm.d,
      new THREE.MeshStandardMaterial({ color: lm.color, roughness: 0.55, metalness: 0.15 }),
    );
    // Gold/Accent Roof band
    addBox(group, null, lm.x, lm.h, lm.z, lm.w + 0.6, 0.7, lm.d + 0.6, lm.label === 'HOSPITAL' ? new THREE.MeshStandardMaterial({ color: 0xef4444 }) : goldMat);
  }

  // City Skyline Towers around outer Delhi ring (varied heights, emissive night windows)
  const towerPositions: Array<[number, number, number, number, number]> = [
    [-76, -86, 18, 34, 16], [-42, -92, 16, 46, 16], [42, -90, 20, 42, 16], [84, -88, 18, 38, 18],
    [136, -92, 22, 54, 18], [-128, -14, 18, 44, 18], [-128, 76, 20, 38, 18], [140, 26, 20, 48, 20],
    [142, 108, 22, 40, 20], [-96, 128, 24, 36, 18], [86, 128, 22, 52, 20], [-164, 12, 22, 58, 22],
    [198, -28, 22, 62, 22], [60, -134, 24, 48, 20], [-40, -136, 26, 64, 22], [116, 178, 28, 56, 22],
    [-110, 180, 26, 48, 22], [0, -140, 28, 72, 24],
  ];
  for (const [tx, tz, tw, th, td] of towerPositions) {
    addBox(group, colliders, tx, 0, tz, tw, th, td, windowEmissiveMat, false, true);
    addBox(group, null, tx, th, tz, tw * 0.65, 2.2, td * 0.65, darkMetal, false, false);
  }

  // Central Park Lawn
  const park = new THREE.Mesh(new THREE.CircleGeometry(24, 28), new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.95 }));
  park.rotation.x = -Math.PI / 2;
  park.position.set(0, 0.05, 68);
  group.add(park);

  // =============================================
  // 4B. GHOP GHOP INTERNATIONAL (3-FLOOR HQ + 30 NPCs)
  // Spacious open clearance plaza around (-74, -18) for clean expansion
  // =============================================
  const gx = -74;
  const gz = -18;
  const ghopGroup = new THREE.Group();
  group.add(ghopGroup);

  // Reserved expansion clearance concrete pad (50m x 46m)
  const ghopPad = new THREE.Mesh(
    new THREE.BoxGeometry(50, 0.12, 46),
    new THREE.MeshStandardMaterial({ map: tex.sidewalk, color: 0xdce5ec, roughness: 0.7 }),
  );
  ghopPad.position.set(gx, 0.03, gz);
  ghopPad.receiveShadow = true;
  ghopGroup.add(ghopPad);

  const hqGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.25,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const hqFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.75 });
  const hqCyanTrim = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.55, roughness: 0.25 });

  // 3 Floor Slabs + Roof Crown
  for (let fl = 0; fl < 4; fl++) {
    const fy = fl * 4.4;
    addBox(ghopGroup, null, gx, fy, gz, 26, 0.45, 16, fl === 3 ? hqFrameMat : marbleMat, fl < 3, true);
    if (fl < 3) {
      addBox(ghopGroup, null, gx, fy + 0.42, gz + 8.15, 26.2, 0.16, 0.22, hqCyanTrim, false, false);
    }
  }
  // Structural corner columns (open front panoramic view so all 30 working NPCs are visible!)
  for (const cx of [-12.6, -4.5, 4.5, 12.6]) {
    addBox(ghopGroup, null, gx + cx, 0.45, gz + 7.6, 0.55, 13.0, 0.55, hqFrameMat);
    addBox(ghopGroup, null, gx + cx, 0.45, gz - 7.6, 0.55, 13.0, 0.55, hqFrameMat);
  }
  // Back wall + side walls (light colliders so lobby entrance stays open)
  addBox(ghopGroup, colliders, gx, 0.45, gz - 7.7, 26, 13.0, 0.6, hqFrameMat);
  addBox(ghopGroup, colliders, gx - 12.7, 0.45, gz, 0.6, 13.0, 16, hqFrameMat);
  addBox(ghopGroup, colliders, gx + 12.7, 0.45, gz, 0.6, 13.0, 16, hqFrameMat);

  // Panoramic glass front facade (skip ground lobby doorway center)
  const fGlassUpper = new THREE.Mesh(new THREE.BoxGeometry(25.2, 8.2, 0.16), hqGlassMat);
  fGlassUpper.position.set(gx, 9.0, gz + 7.8);
  fGlassUpper.renderOrder = 2;
  ghopGroup.add(fGlassUpper);

  // Ghop Ghop International Rooftop Billboard
  const ggSignMesh = new THREE.Mesh(
    new THREE.BoxGeometry(18, 2.8, 0.5),
    new THREE.MeshStandardMaterial({ map: tex.ghopSign, emissiveMap: tex.ghopSign, emissive: 0x0e7490, emissiveIntensity: 0.45 }),
  );
  ggSignMesh.position.set(gx, 15.2, gz + 7.4);
  ghopGroup.add(ggSignMesh);

  // Office desks across all 3 floors
  const deskMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  for (let fl = 0; fl < 3; fl++) {
    const fy = fl * 4.4 + 0.45;
    for (let col = 0; col < 5; col++) {
      addBox(ghopGroup, null, gx - 9 + col * 4.5, fy, gz + 2.2, 2.1, 0.85, 0.9, deskMat, false, false);
      addBox(ghopGroup, null, gx - 9 + col * 4.5, fy, gz - 3.2, 2.1, 0.85, 0.9, deskMat, false, false);
    }
  }

  // Company Interaction Beacon (front lobby)
  const companyBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(2.1, 2.1, 0.18, 24),
    new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x06b6d4, emissiveIntensity: 0.75, transparent: true, opacity: 0.65 }),
  );
  companyBeacon.position.set(gx, 0.22, gz + 11.2);
  group.add(companyBeacon);

  // =============================================
  // 4C. ROYAL ARMS LUXURY GUN SHOP (58, -14)
  // Greeting ~30yr NPC + wall-mounted weapon racks
  // =============================================
  const gsX = 60;
  const gsZ = -14;
  const gunShopGroup = new THREE.Group();
  group.add(gunShopGroup);
  addBox(gunShopGroup, null, gsX, 0, gsZ, 18, 0.25, 14, new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: 0.35, metalness: 0.25 }), false, true);
  addBox(gunShopGroup, colliders, gsX, 0.25, gsZ - 6.6, 18, 5.8, 0.8, darkMetal);
  addBox(gunShopGroup, colliders, gsX - 8.6, 0.25, gsZ, 0.8, 5.8, 14, darkMetal);
  addBox(gunShopGroup, colliders, gsX + 8.6, 0.25, gsZ, 0.8, 5.8, 14, darkMetal);
  addBox(gunShopGroup, null, gsX, 6.05, gsZ, 18.8, 0.6, 14.8, marbleMat);
  addBox(gunShopGroup, null, gsX, 6.6, gsZ + 7.2, 18.8, 0.28, 0.4, goldMat);

  // Gun Shop Sign
  const gsSign = new THREE.Mesh(
    new THREE.BoxGeometry(12.5, 2.2, 0.4),
    new THREE.MeshStandardMaterial({ map: tex.gunShopSign, emissiveMap: tex.gunShopSign, emissive: 0x8a6d1c, emissiveIntensity: 0.48 }),
  );
  gsSign.position.set(gsX, 7.8, gsZ + 6.9);
  gunShopGroup.add(gsSign);

  // Interior Display Counter
  addBox(gunShopGroup, null, gsX, 0.25, gsZ - 2.2, 9.5, 1.15, 1.3, marbleMat);
  addBox(gunShopGroup, null, gsX, 1.4, gsZ - 2.2, 9.6, 0.08, 1.35, goldMat);

  // Wall-mounted weapon display racks (glowing gold accent panels with mounted silhouettes)
  const rackBg = new THREE.MeshStandardMaterial({ color: 0x261d12, emissive: 0x452b06, emissiveIntensity: 0.45, roughness: 0.45 });
  for (let i = 0; i < 6; i++) {
    const rx = gsX - 6.2 + i * 2.48;
    addBox(gunShopGroup, null, rx, 2.4, gsZ - 6.1, 1.9, 1.3, 0.16, rackBg, false, false);
    addBox(gunShopGroup, null, rx, 2.95, gsZ - 5.9, 1.25, 0.18, 0.14, goldMat, false, false);
    addBox(gunShopGroup, null, rx - 0.15, 2.72, gsZ - 5.9, 0.16, 0.36, 0.12, darkMetal, false, false);
  }
  const gunShopBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(2.0, 2.0, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xd97706, emissiveIntensity: 0.78, transparent: true, opacity: 0.7 }),
  );
  gunShopBeacon.position.set(gsX, 0.24, gsZ + 8.8);
  group.add(gunShopBeacon);

  // =============================================
  // 4D. CROWN GOLD CLUB & PUB (62, 12)
  // Animated dancers + rotating stage spotlights
  // =============================================
  const clX = 62;
  const clZ = 12;
  const clubGroup = new THREE.Group();
  group.add(clubGroup);
  addBox(clubGroup, null, clX, 0, clZ, 18, 0.22, 16, new THREE.MeshStandardMaterial({ color: 0x160a22, roughness: 0.28, metalness: 0.4 }), false, true);
  addBox(clubGroup, colliders, clX, 0.22, clZ - 7.6, 18, 6.2, 0.8, new THREE.MeshStandardMaterial({ color: 0x1c0f2b, roughness: 0.45 }));
  addBox(clubGroup, colliders, clX - 8.6, 0.22, clZ, 0.8, 6.2, 16, new THREE.MeshStandardMaterial({ color: 0x1c0f2b, roughness: 0.45 }));
  addBox(clubGroup, colliders, clX + 8.6, 0.22, clZ, 0.8, 6.2, 16, new THREE.MeshStandardMaterial({ color: 0x1c0f2b, roughness: 0.45 }));
  addBox(clubGroup, null, clX, 6.42, clZ, 18.8, 0.55, 16.8, darkMetal);

  const clSign = new THREE.Mesh(
    new THREE.BoxGeometry(13, 2.2, 0.4),
    new THREE.MeshStandardMaterial({ map: tex.clubSign, emissiveMap: tex.clubSign, emissive: 0xa21caf, emissiveIntensity: 0.55 }),
  );
  clSign.position.set(clX, 7.8, clZ + 8.0);
  clubGroup.add(clSign);

  // Elevated DJ Stage Booth
  addBox(clubGroup, null, clX, 0.22, clZ - 5.2, 8.5, 0.9, 3.2, goldMat, false, true);
  addBox(clubGroup, null, clX, 1.12, clZ - 4.4, 3.6, 1.0, 1.0, darkMetal, false, false);

  // Illuminated Dance Floor Tiles
  for (let dx = -2; dx <= 2; dx++) {
    for (let dz = -1; dz <= 2; dz++) {
      const col = (dx + dz) % 2 === 0 ? 0xc026d3 : 0x06b6d4;
      const tile = new THREE.Mesh(
        new THREE.PlaneGeometry(1.9, 1.9),
        new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.2 }),
      );
      tile.rotation.x = -Math.PI / 2;
      tile.position.set(clX + dx * 2.05, 0.26, clZ + 0.8 + dz * 2.05);
      clubGroup.add(tile);
    }
  }

  // Stage Lights (kept modest in count for smooth mobile FPS)
  const clubLights: THREE.PointLight[] = [
    new THREE.PointLight(0xe879f9, 2.4, 22),
    new THREE.PointLight(0x22d3ee, 2.2, 22),
  ];
  clubLights[0].position.set(clX - 4, 5.2, clZ);
  clubLights[1].position.set(clX + 4, 5.2, clZ);
  clubGroup.add(clubLights[0], clubLights[1]);

  const clubBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.9, 1.9, 0.16, 24),
    new THREE.MeshStandardMaterial({ color: 0xe879f9, emissive: 0xc026d3, emissiveIntensity: 0.72, transparent: true, opacity: 0.65 }),
  );
  clubBeacon.position.set(clX, 0.24, clZ + 9.4);
  group.add(clubBeacon);

  // =============================================
  // 5. INSTANCED TREES & STREETLAMPS
  // =============================================
  const treeCoords: Array<[number, number, number]> = [];
  for (let i = -9; i <= 9; i++) {
    if (Math.abs(i) < 2) continue;
    treeCoords.push([i * 18, 24, 0.9 + (Math.abs(i) % 3) * 0.14]);
    treeCoords.push([i * 18, 44, 0.85 + (Math.abs(i) % 4) * 0.12]);
  }
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    treeCoords.push([Math.cos(a) * 20, 68 + Math.sin(a) * 18, 0.95 + (i % 3) * 0.15]);
  }
  for (const [px, pz] of [[-38, -32], [-38, -18], [-38, 6], [38, -32], [38, 6], [-20, 10], [20, 10], [82, -10], [82, -52], [142, -10]]) {
    treeCoords.push([px, pz, 1.1]);
  }

  const trunkInst = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.28, 0.42, 4.4, 8),
    new THREE.MeshStandardMaterial({ color: 0x5b402a, roughness: 0.92 }),
    treeCoords.length,
  );
  const crownInst = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(2.35, 1),
    new THREE.MeshStandardMaterial({ color: 0x3b7a35, roughness: 0.88 }),
    treeCoords.length,
  );
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treeCoords.forEach(([x, z, s], i) => {
    dummy.position.set(x, 2.2 * s, z);
    dummy.scale.set(s, s, s);
    dummy.rotation.y = i * 1.1;
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, 5.1 * s, z);
    dummy.scale.set(s * (0.9 + (i % 3) * 0.1), s * 0.95, s * (0.9 + ((i + 1) % 3) * 0.1));
    dummy.updateMatrix();
    crownInst.setMatrixAt(i, dummy.matrix);
    tint.setHSL(0.28 + ((i % 5) - 2) * 0.015, 0.44, 0.36 + (i % 3) * 0.04);
    crownInst.setColorAt(i, tint);
  });
  trunkInst.instanceMatrix.needsUpdate = true;
  crownInst.instanceMatrix.needsUpdate = true;
  if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
  trunkInst.castShadow = true;
  crownInst.castShadow = true;
  trunkInst.computeBoundingSphere();
  crownInst.computeBoundingSphere();
  group.add(trunkInst, crownInst);

  for (let lx = -120; lx <= 140; lx += 28) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.2, 6), darkMetal);
    pole.position.set(lx, 3.6, 26.5);
    group.add(pole);
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3c4, emissive: 0xffd166, emissiveIntensity: 0.25 });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), bulbMat);
    bulb.position.set(lx, 7.3, 27.1);
    group.add(bulb);
    lampBulbs.push(bulbMat);
  }

  // =============================================
  // 6. FLOATING CASH PICKUPS
  // =============================================
  const cashLocations: Array<[number, number, number]> = [
    [0, 12, 500],
    [14, -6, 1000],
    [-16, -24, 750],
    [0, 50, 500],
    [40, 34, 800],
    [102, -4, 1000],
    [120, 4, 1200],
    [0, 104, 1500],
    [-64, 34, 900],
    [-90, 20, 1100],
    [76, 56, 1000],
    [-22, 68, 850],
  ];
  const cashPickups: CashPickup[] = cashLocations.map(([x, z, amount], idx) => {
    const g = new THREE.Group();
    const stack = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.36, 0.52),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.55, roughness: 0.35 }),
    );
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.56), goldMat);
    g.add(stack, band);
    g.position.set(x, 1.1, z);
    group.add(g);
    return { id: `cash_${idx}`, mesh: g, x, z, amount, collected: false, respawnTimer: 0 };
  });

  // =============================================
  // 7. SHOOTING TARGET RANGE
  // =============================================
  const targetCoords: Array<[number, number]> = [
    [-26, 26], [-32, 26], [-38, 26],
    [46, 56], [52, 56], [58, 56],
    [-16, 62], [16, 62],
  ];
  const targets: TargetDummy[] = targetCoords.map(([x, z], idx) => {
    const g = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.32, 1.1, 8), darkMetal);
    stand.position.y = 0.55;
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.75, 0.22, 16),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x7f1d1d, emissiveIntensity: 0.35, roughness: 0.35 }),
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.y = 1.65;
    const bull = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.26, 14), goldMat);
    bull.rotation.x = Math.PI / 2;
    bull.position.y = 1.65;
    g.add(stand, disc, bull);
    g.position.set(x, 0, z);
    group.add(g);
    return { id: `target_${idx}`, mesh: g, x, y: 1.65, z, radius: 1.0, hp: 50, maxHp: 50, respawnTimer: 0, hitFlash: 0 };
  });

  // =============================================
  // 8. NPCs (Guards, Students, Teachers, Citizens, 30 Ghop Ghop Workers, Shopkeeper, Club Dancers)
  // =============================================
  const npcs: AnimatedNPC[] = [];
  const clubDancers: AnimatedNPC[] = [];

  const pushNpc = (
    role: AnimatedNPC['role'],
    x: number,
    y: number,
    z: number,
    r: number,
    seed: number,
  ): AnimatedNPC => {
    const visualRole = role === 'worker' || role === 'shopkeeper' || role === 'dancer' ? 'citizen' : role;
    const rig = createNPC(visualRole, seed, tex.contactShadow);
    rig.root.position.set(x, y, z);
    group.add(rig.root);
    const n: AnimatedNPC = {
      ...rig,
      role,
      homeX: x,
      homeZ: z,
      homeY: y,
      x,
      z,
      radius: r,
      angle: seed * 1.2,
      speed: role === 'guard' ? 0.35 : role === 'student' ? 1.05 : role === 'worker' ? 0.4 : 0.78,
      phase: seed * 0.75,
      hostile: false,
      attackCooldown: 0,
    };
    npcs.push(n);
    return n;
  };

  // Estate guards, school & sidewalk citizens
  [
    { role: 'guard' as const, x: -8.5, z: 16, r: 0.5 },
    { role: 'guard' as const, x: 8.5, z: 16, r: 0.5 },
    { role: 'guard' as const, x: -4.2, z: -18, r: 0.4 },
    { role: 'student' as const, x: 96, z: -14, r: 6 },
    { role: 'student' as const, x: 108, z: -14, r: 7 },
    { role: 'student' as const, x: 126, z: -14, r: 6 },
    { role: 'teacher' as const, x: 112, z: -18, r: 3.5 },
    { role: 'citizen' as const, x: -24, z: 42, r: 10 },
    { role: 'citizen' as const, x: 26, z: 42, r: 12 },
    { role: 'citizen' as const, x: 0, z: 86, r: 10 },
    { role: 'citizen' as const, x: -72, z: 42, r: 8 },
    { role: 'citizen' as const, x: 48, z: 42, r: 9 },
  ].forEach((d, i) => pushNpc(d.role, d.x, 0, d.z, d.r, i));

  // 30 Working NPCs inside Ghop Ghop International HQ (10 per floor!)
  let wSeed = 100;
  for (let fl = 0; fl < 3; fl++) {
    const fy = fl * 4.4 + 0.45;
    for (let col = 0; col < 5; col++) {
      pushNpc('worker', gx - 9 + col * 4.5, fy, gz + 3.2, 0.35, wSeed++);
      pushNpc('worker', gx - 9 + col * 4.5, fy, gz - 2.2, 0.35, wSeed++);
    }
  }

  // Luxury Gun Shopkeeper (~30 yrs old) behind the counter
  pushNpc('shopkeeper', gsX, 0.25, gsZ - 3.6, 0.2, 200);

  // 8 Stylized Animated Dancers inside Crown Gold Club
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const dx = clX + Math.cos(a) * 3.4;
    const dz = clZ + 1.2 + Math.sin(a) * 2.8;
    const d = pushNpc('dancer', dx, 0.24, dz, 0.3, 300 + i);
    clubDancers.push(d);
  }

  // =============================================
  // 9. RAIN WEATHER PARTICLE SYSTEM
  // TODO: Replace basic streak Points with volumetric screen-space wet shader for ultra 4K pass
  // =============================================
  const rainCount = 900;
  const rainPositions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainPositions[i * 3] = (Math.random() - 0.5) * 90;
    rainPositions[i * 3 + 1] = Math.random() * 44;
    rainPositions[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rainPoints = new THREE.Points(
    rainGeo,
    new THREE.PointsMaterial({ color: 0xdbeafe, size: 0.28, transparent: true, opacity: 0.65, depthWrite: false }),
  );
  rainPoints.visible = false;
  rainPoints.frustumCulled = false;
  group.add(rainPoints);

  // =============================================
  // 10. FLUTTERING TOSSED CASH BILLS POOL
  // =============================================
  const billGeo = new THREE.PlaneGeometry(0.46, 0.22);
  const billMat = new THREE.MeshBasicMaterial({ map: tex.cashBillTex, side: THREE.DoubleSide });
  const bills: FlutteringBill[] = [];
  const MAX_ACTIVE_BILLS = 84;
  const spawnCashBills = (x: number, y: number, z: number, count = 14) => {
    while (bills.length + count > MAX_ACTIVE_BILLS && bills.length > 0) {
      const oldest = bills.shift();
      if (oldest) group.remove(oldest.mesh);
    }
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(billGeo, billMat);
      m.position.set(x + (Math.random() - 0.5) * 0.6, y + 1.4, z + (Math.random() - 0.5) * 0.6);
      group.add(m);
      const ang = Math.random() * Math.PI * 2;
      const spd = 1.6 + Math.random() * 3.2;
      bills.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: 3.4 + Math.random() * 3.0,
        vz: Math.sin(ang) * spd,
        spinX: (Math.random() - 0.5) * 9,
        spinY: (Math.random() - 0.5) * 8,
        spinZ: (Math.random() - 0.5) * 9,
        life: 6.5 + Math.random() * 2.0,
        grounded: false,
      });
    }
  };

  // GPS Waypoint Vertical Light Beam
  const waypointBeam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.4, 58, 16, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
  );
  waypointBeam.visible = false;
  group.add(waypointBeam);

  const _mat = new THREE.Matrix4();
  const _pos = new THREE.Vector3();
  const _quat = new THREE.Quaternion();
  const _scale = new THREE.Vector3(1, 1, 1);

  let gateOpenAmount = 0;

  const update = (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    nightFactor: number,
    isRaining: boolean,
    waypointId: string | null,
    routeTarget: { x: number; z: number } | null,
  ) => {
    const distGate = Math.hypot(playerX - 0, playerZ - 18);
    const targetGate = distGate < 14 ? 1 : 0;
    gateOpenAmount = THREE.MathUtils.damp(gateOpenAmount, targetGate, 4.5, dt);
    gateLeft.rotation.y = -gateOpenAmount * (Math.PI / 2.2);
    gateRight.rotation.y = gateOpenAmount * (Math.PI / 2.2);

    // Fountain droplets
    for (let i = 0; i < dropCount; i++) {
      const fd = fountainData[i];
      fd.t = (fd.t + dt * 0.85) % 1;
      const r = fd.radius * fd.t * 1.4;
      const h = 3.1 + Math.sin(fd.t * Math.PI) * 2.1 - fd.t * fd.t * 2.2;
      _pos.set(Math.cos(fd.angle + elapsed * 0.15) * r, h, 2 + Math.sin(fd.angle + elapsed * 0.15) * r);
      const sc = 0.65 + (1 - fd.t) * 0.6;
      _scale.set(sc, sc, sc);
      _mat.compose(_pos, _quat, _scale);
      fountainDrops.setMatrixAt(i, _mat);
    }
    fountainDrops.instanceMatrix.needsUpdate = true;

    tex.waterNormal.offset.x = (elapsed * 0.04) % 1;
    tex.waterNormal.offset.y = (elapsed * 0.025) % 1;

    windowEmissiveMat.emissiveIntensity = 0.1 + nightFactor * 1.15;
    for (const b of lampBulbs) {
      b.emissiveIntensity = 0.18 + nightFactor * 1.75;
    }

    // Wet surface darkening effect when raining (lightweight reflection fallback)
    roadMat.roughness = isRaining ? 0.34 : 0.86;
    marbleMat.roughness = isRaining ? 0.22 : 0.42;

    // Spin glowing beacons
    wardrobeBeacon.rotation.y = elapsed * 1.2;
    gunShopBeacon.rotation.y = -elapsed * 1.4;
    companyBeacon.rotation.y = elapsed * 1.1;
    clubBeacon.rotation.y = elapsed * 1.9;

    // Club animated stage spotlights
    clubLights[0].color.setHSL((elapsed * 0.35) % 1, 0.88, 0.6);
    clubLights[1].color.setHSL((elapsed * 0.35 + 0.5) % 1, 0.88, 0.6);
    clubLights[0].position.x = clX + Math.sin(elapsed * 1.8) * 5;
    clubLights[1].position.x = clX - Math.sin(elapsed * 1.8) * 5;

    // Rain particle fall following player
    rainPoints.visible = isRaining;
    if (isRaining) {
      rainPoints.position.set(playerX, 0, playerZ);
      const posAttr = rainGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < rainCount; i++) {
        let ry = posAttr.getY(i) - 34 * dt;
        if (ry < 0) ry = 42;
        posAttr.setY(i, ry);
      }
      posAttr.needsUpdate = true;
    }

    // Update fluttering cash bills
    for (let i = bills.length - 1; i >= 0; i--) {
      const b = bills[i];
      b.life -= dt;
      if (!b.grounded) {
        b.vy -= 5.8 * dt;
        b.vx += Math.sin(elapsed * 6 + i) * 1.4 * dt;
        b.vz += Math.cos(elapsed * 5 + i) * 1.4 * dt;
        b.mesh.position.x += b.vx * dt;
        b.mesh.position.y += b.vy * dt;
        b.mesh.position.z += b.vz * dt;
        b.mesh.rotation.x += b.spinX * dt;
        b.mesh.rotation.y += b.spinY * dt;
        b.mesh.rotation.z += b.spinZ * dt;
        if (b.mesh.position.y <= 0.14) {
          b.mesh.position.y = 0.14;
          b.mesh.rotation.set(-Math.PI / 2, b.mesh.rotation.y, 0);
          b.grounded = true;
        }
      }
      if (b.life <= 0) {
        group.remove(b.mesh);
        bills.splice(i, 1);
      }
    }

    // Floating cash pickups
    for (const c of cashPickups) {
      if (c.collected) {
        c.respawnTimer -= dt;
        if (c.respawnTimer <= 0) {
          c.collected = false;
          c.mesh.visible = true;
        }
      } else {
        c.mesh.rotation.y = elapsed * 1.8;
        c.mesh.position.y = 1.1 + Math.sin(elapsed * 2.6 + c.x) * 0.22;
      }
    }

    // Shooting targets
    for (const t of targets) {
      if (t.respawnTimer > 0) {
        t.respawnTimer -= dt;
        if (t.respawnTimer <= 0) {
          t.hp = t.maxHp;
          t.mesh.visible = true;
        }
      }
      if (t.hitFlash > 0) {
        t.hitFlash -= dt;
        t.mesh.scale.setScalar(1 + t.hitFlash * 0.45);
      } else {
        t.mesh.scale.setScalar(1);
      }
    }

    // Animate NPCs (workers typing/swaying, dancers grooving, citizens walking & yielding!)
    for (const n of npcs) {
      if (n.attackCooldown > 0) n.attackCooldown -= dt;
      if (n.role === 'dancer') {
        n.root.position.y = n.homeY + Math.abs(Math.sin(elapsed * 6.5 + n.phase)) * 0.22;
        n.root.rotation.y = elapsed * 0.9 + n.phase;
        n.leftArm.rotation.x = -2.4 + Math.sin(elapsed * 8 + n.phase) * 0.55;
        n.rightArm.rotation.x = -2.4 - Math.sin(elapsed * 8 + n.phase) * 0.55;
        n.leftLeg.rotation.x = Math.sin(elapsed * 6.5 + n.phase) * 0.35;
        n.rightLeg.rotation.x = -Math.sin(elapsed * 6.5 + n.phase) * 0.35;
      } else if (n.role === 'worker') {
        n.root.rotation.y = Math.PI + Math.sin(elapsed * 0.7 + n.phase) * 0.16;
        n.leftArm.rotation.x = -0.9 + Math.sin(elapsed * 7 + n.phase) * 0.15;
        n.rightArm.rotation.x = -0.9 + Math.cos(elapsed * 7 + n.phase) * 0.15;
      } else if (n.role === 'shopkeeper') {
        n.root.rotation.y = Math.atan2(playerX - n.x, playerZ - n.z);
        n.rightArm.rotation.x = Math.hypot(playerX - n.x, playerZ - n.z) < 8 ? -1.4 + Math.sin(elapsed * 5) * 0.3 : 0;
      } else if (n.hostile) {
        // Hostile retaliation chase toward player
        const dx = playerX - n.x;
        const dz = playerZ - n.z;
        const d = Math.hypot(dx, dz) || 1;
        if (d > 1.8) {
          n.x = THREE.MathUtils.clamp(n.x + (dx / d) * 4.8 * dt, -205, 205);
          n.z = THREE.MathUtils.clamp(n.z + (dz / d) * 4.8 * dt, -160, 190);
        }
        n.root.position.set(n.x, n.homeY, n.z);
        n.root.rotation.y = Math.atan2(dx, dz);
        const swing = Math.sin(elapsed * 9.5 + n.phase) * 0.68;
        n.leftLeg.rotation.x = swing;
        n.rightLeg.rotation.x = -swing;
        n.rightArm.rotation.x = d < 2.4 ? -1.6 : -swing * 0.7;
      } else if (n.radius > 1) {
        // Normal patrol + gentle yielding step aside when player nears quickly
        n.angle += dt * n.speed * 0.28;
        let nx = n.homeX + Math.cos(n.angle) * n.radius;
        let nz = n.homeZ + Math.sin(n.angle) * n.radius;
        const pd = Math.hypot(nx - playerX, nz - playerZ);
        if (pd < 5.5) {
          const push = (5.5 - pd) * 0.6;
          nx += ((nx - playerX) / Math.max(0.5, pd)) * push;
          nz += ((nz - playerZ) / Math.max(0.5, pd)) * push;
        }
        const yaw = Math.atan2(nx - n.x, nz - n.z);
        n.x = nx;
        n.z = nz;
        n.root.position.set(nx, n.homeY, nz);
        n.root.rotation.y = yaw;
        const swing = Math.sin(elapsed * 5.2 + n.phase) * 0.42;
        n.leftLeg.rotation.x = swing;
        n.rightLeg.rotation.x = -swing;
        n.leftArm.rotation.x = -swing * 0.7;
        n.rightArm.rotation.x = swing * 0.7;
      } else {
        n.root.rotation.y = Math.sin(elapsed * 0.45 + n.phase) * 0.2;
      }
    }

    // Waypoint or clicked custom minimap route beam
    const targetPt = routeTarget || (waypointId ? DELHI_POIS.find((p) => p.id === waypointId) || null : null);
    if (targetPt) {
      waypointBeam.visible = true;
      waypointBeam.position.set(targetPt.x, 29, targetPt.z);
    } else {
      waypointBeam.visible = false;
    }
  };

  const dispose = () => {
    for (const b of bills) group.remove(b.mesh);
    bills.length = 0;
    const geometries = new Set<THREE.BufferGeometry>();
    const materials = new Set<THREE.Material>();
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) geometries.add(mesh.geometry);
      if (mesh.material) {
        if (Array.isArray(mesh.material)) mesh.material.forEach((m) => materials.add(m));
        else materials.add(mesh.material);
      }
    });
    geometries.forEach((g) => g.dispose());
    materials.forEach((m) => m.dispose());
  };

  return {
    group,
    colliders,
    cashPickups,
    targets,
    npcs,
    clubDancers,
    clubLights,
    fountainDrops,
    fountainData,
    lampBulbs,
    windowEmissiveMat,
    gateLeft,
    gateRight,
    gateOpenAmount,
    wardrobeBeacon,
    gunShopBeacon,
    companyBeacon,
    clubBeacon,
    waypointBeam,
    poolWater,
    rainPoints,
    spawnCashBills,
    update,
    dispose,
  };
}
