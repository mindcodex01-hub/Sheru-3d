import * as THREE from 'three';
import { BikeSpec, CarSpec, HeliSpec, VehicleCustomization } from './types';

export interface VehicleInstance {
  uid: string;
  specId: string;
  kind: 'car' | 'bike' | 'heli';
  name: string;
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontSteerPivots: THREE.Object3D[];
  mainRotor?: THREE.Object3D;
  tailRotor?: THREE.Object3D;
  headlightMat: THREE.MeshStandardMaterial;
  brakeMat: THREE.MeshStandardMaterial;
  paintMat: THREE.MeshPhysicalMaterial;
  rimMat: THREE.MeshStandardMaterial;
  neonMesh?: THREE.Mesh;
  spoilerMesh?: THREE.Object3D;
  seatOffset: THREE.Vector3;
  // Physics state
  x: number;
  y: number;
  z: number;
  yaw: number;
  speed: number;
  vy: number;
  steerAngle: number;
  wheeliePitch: number;
  roll: number;
  maxSpeed: number;
  accel: number;
  handling: number;
  liftPower: number;
  halfW: number;
  halfL: number;
  isTraffic?: boolean;
  trafficDir?: number;
  trafficAxis?: 'x' | 'z';
  trafficLane?: number;
  applyCustom: (custom: VehicleCustomization) => void;
}

function addShadow(tex: THREE.CanvasTexture, w: number, l: number): THREE.Mesh {
  const s = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.4, l * 1.25),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.55 }),
  );
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.03;
  return s;
}

export function buildCarInstance(
  uid: string,
  spec: CarSpec,
  custom: VehicleCustomization | undefined,
  contactShadowTex: THREE.CanvasTexture,
  x: number,
  z: number,
  yaw: number,
): VehicleInstance {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(addShadow(contactShadowTex, spec.width, spec.length));

  const color = custom?.color || spec.defaultColor;
  const rimCol = custom?.rimColor || '#e2e8f0';
  const neonCol = custom?.neonColor || 'none';

  const paintMat = new THREE.MeshPhysicalMaterial({
    color,
    metalness: spec.archetype === 'supercar' || spec.archetype === 'hypercar' || spec.id.includes('gold') ? 0.85 : 0.62,
    roughness: spec.id.includes('gold') ? 0.16 : 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, metalness: 0.45, roughness: 0.45 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101c28,
    metalness: 0.1,
    roughness: 0.06,
    transparent: true,
    opacity: 0.78,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.88, metalness: 0.04 });
  const rimMat = new THREE.MeshStandardMaterial({ color: rimCol, roughness: 0.2, metalness: 0.92 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.15, metalness: 0.96 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.4,
    roughness: 0.1,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0x7f1d1d,
    emissive: 0xef4444,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });

  const L = spec.length;
  const W = spec.width;
  const H = spec.height;
  const wheelR = spec.archetype === 'suv' ? 0.44 : spec.archetype === 'hatchback' ? 0.33 : 0.36;
  const chassisBottom = wheelR * 0.72;
  const bodyH = spec.archetype === 'suv' ? H * 0.46 : spec.archetype === 'supercar' || spec.archetype === 'hypercar' ? H * 0.42 : H * 0.38;

  // Main Lower Chassis
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(W, bodyH, L), paintMat);
  chassis.position.y = chassisBottom + bodyH / 2;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Front Splitter / Bumper
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(W * 1.02, 0.16, 0.38), trimMat);
  bumper.position.set(0, chassisBottom + 0.08, L / 2 - 0.12);
  bodyGroup.add(bumper);

  // Sloped Hood accent
  const hood = new THREE.Mesh(new THREE.BoxGeometry(W * 0.92, 0.09, L * 0.32), paintMat);
  hood.position.set(0, chassisBottom + bodyH + 0.02, L * 0.24);
  hood.rotation.x = 0.08;
  hood.castShadow = true;
  bodyGroup.add(hood);

  // Chrome Grille (Rolls-Royce / SUV / Sedan standout)
  const grille = new THREE.Mesh(
    new THREE.BoxGeometry(W * 0.48, bodyH * 0.56, 0.08),
    spec.brand === 'Rolls-Royce' || spec.brand === 'BMW' ? chromeMat : trimMat,
  );
  grille.position.set(0, chassisBottom + bodyH * 0.48, L / 2 + 0.02);
  bodyGroup.add(grille);

  // Cabin Greenhouse
  const isConvertible = spec.archetype === 'convertible';
  const cabLen = spec.archetype === 'suv' ? L * 0.62 : spec.archetype === 'hatchback' ? L * 0.58 : spec.archetype === 'supercar' || spec.archetype === 'hypercar' ? L * 0.42 : L * 0.48;
  const cabH = spec.archetype === 'suv' ? H * 0.38 : H * 0.34;
  const cabZ = spec.archetype === 'suv' ? -L * 0.08 : -L * 0.04;

  if (!isConvertible) {
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, cabH, cabLen), glassMat);
    cabin.position.set(0, chassisBottom + bodyH + cabH * 0.45, cabZ);
    cabin.castShadow = true;
    bodyGroup.add(cabin);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(W * 0.82, 0.08, cabLen * 0.86), spec.archetype === 'suv' && spec.id.includes('defender') ? trimMat : paintMat);
    roof.position.set(0, chassisBottom + bodyH + cabH * 0.92, cabZ);
    roof.castShadow = true;
    bodyGroup.add(roof);
  } else {
    // Open convertible windshield + luxury cream seats
    const ws = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, cabH * 0.9, 0.08), glassMat);
    ws.position.set(0, chassisBottom + bodyH + cabH * 0.35, L * 0.14);
    ws.rotation.x = -0.52;
    bodyGroup.add(ws);
    const interior = new THREE.Mesh(
      new THREE.BoxGeometry(W * 0.78, 0.22, cabLen * 0.88),
      new THREE.MeshStandardMaterial({ color: 0xf1e8d6, roughness: 0.75 }),
    );
    interior.position.set(0, chassisBottom + bodyH - 0.02, cabZ);
    bodyGroup.add(interior);
  }

  // Rear Wing / Spoiler (active for supercar/hypercar/coupe or toggled via phone)
  const spoilerGroup = new THREE.Group();
  for (const sx of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.32, 0.14), trimMat);
    strut.position.set(sx * W * 0.32, chassisBottom + bodyH + 0.14, -L / 2 + 0.22);
    spoilerGroup.add(strut);
  }
  const wing = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, 0.06, 0.34), trimMat);
  wing.position.set(0, chassisBottom + bodyH + 0.31, -L / 2 + 0.18);
  wing.rotation.x = 0.08;
  wing.castShadow = true;
  spoilerGroup.add(wing);
  const defaultSpoiler = spec.archetype === 'supercar' || spec.archetype === 'hypercar' || spec.id === 'porsche_911_gt3rs';
  spoilerGroup.visible = custom ? custom.spoiler : defaultSpoiler;
  bodyGroup.add(spoilerGroup);

  // Rear spare tire for G-Wagon / Thar / Defender
  if (spec.id.includes('gwagon') || spec.id.includes('thar') || spec.id.includes('defender')) {
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.24, 16), tireMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, chassisBottom + bodyH * 0.78, -L / 2 - 0.1);
    bodyGroup.add(spare);
  }

  // Headlights & Taillights
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(W * 0.2, 0.11, 0.08), headlightMat);
    hl.position.set(side * W * 0.33, chassisBottom + bodyH * 0.65, L / 2 + 0.02);
    bodyGroup.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(W * 0.24, 0.1, 0.08), brakeMat);
    tl.position.set(side * W * 0.31, chassisBottom + bodyH * 0.66, -L / 2 - 0.02);
    bodyGroup.add(tl);

    const exh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 10), chromeMat);
    exh.rotation.x = Math.PI / 2;
    exh.position.set(side * W * 0.28, chassisBottom + 0.12, -L / 2 - 0.04);
    bodyGroup.add(exh);

    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.12), paintMat);
    mirror.position.set(side * (W * 0.52), chassisBottom + bodyH + 0.1, L * 0.12);
    bodyGroup.add(mirror);
  }

  // Underglow Neon plane
  const neonMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(W * 0.9, L * 0.85),
    new THREE.MeshBasicMaterial({
      color: neonCol === 'none' ? 0xd4af37 : neonCol,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  neonMesh.rotation.x = -Math.PI / 2;
  neonMesh.position.y = 0.055;
  neonMesh.visible = neonCol !== 'none';
  root.add(neonMesh);

  // Wheels with steering pivots on front
  const wheels: THREE.Object3D[] = [];
  const frontSteerPivots: THREE.Object3D[] = [];
  const wheelZ = L * 0.32;
  const wheelX = W * 0.48;
  const tireGeo = new THREE.CylinderGeometry(wheelR, wheelR, 0.28, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const rimGeo = new THREE.CylinderGeometry(wheelR * 0.62, wheelR * 0.62, 0.3, 12);
  rimGeo.rotateZ(Math.PI / 2);

  for (const [sx, sz] of [
    [-1, 1],
    [1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * wheelX, wheelR, sz * wheelZ);
    const wheel = new THREE.Group();
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    const rim = new THREE.Mesh(rimGeo, rimMat);
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.32, wheelR * 1.15, 0.06), rimMat);
    wheel.add(tire, rim, spoke);
    pivot.add(wheel);
    root.add(pivot);
    wheels.push(wheel);
    if (sz > 0) frontSteerPivots.push(pivot);
  }

  root.position.set(x, 0, z);
  root.rotation.y = yaw;

  const engineMul = 1 + ((custom?.engineLevel || 1) - 1) * 0.16;
  const handMul = 1 + ((custom?.handlingLevel || 1) - 1) * 0.15;

  const instance: VehicleInstance = {
    uid,
    specId: spec.id,
    kind: 'car',
    name: `${spec.brand} ${spec.name}`,
    root,
    bodyGroup,
    wheels,
    frontSteerPivots,
    headlightMat,
    brakeMat,
    paintMat,
    rimMat,
    neonMesh,
    spoilerMesh: spoilerGroup,
    seatOffset: new THREE.Vector3(-0.38, chassisBottom + 0.35, 0.05),
    x,
    y: 0,
    z,
    yaw,
    speed: 0,
    vy: 0,
    steerAngle: 0,
    wheeliePitch: 0,
    roll: 0,
    maxSpeed: spec.maxSpeed * engineMul,
    accel: spec.accel * engineMul,
    handling: spec.handling * handMul,
    liftPower: 0,
    halfW: W * 0.55,
    halfL: L * 0.52,
    applyCustom: (c: VehicleCustomization) => {
      paintMat.color.set(c.color);
      rimMat.color.set(c.rimColor);
      spoilerGroup.visible = c.spoiler;
      if (c.neonColor === 'none') {
        neonMesh.visible = false;
      } else {
        neonMesh.visible = true;
        (neonMesh.material as THREE.MeshBasicMaterial).color.set(c.neonColor);
      }
      const em = 1 + (c.engineLevel - 1) * 0.16;
      const hm = 1 + (c.handlingLevel - 1) * 0.15;
      instance.maxSpeed = spec.maxSpeed * em;
      instance.accel = spec.accel * em;
      instance.handling = spec.handling * hm;
    },
  };
  return instance;
}

export function buildBikeInstance(
  uid: string,
  spec: BikeSpec,
  custom: VehicleCustomization | undefined,
  contactShadowTex: THREE.CanvasTexture,
  x: number,
  z: number,
  yaw: number,
): VehicleInstance {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(addShadow(contactShadowTex, 0.9, 2.1));

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: custom?.color || spec.defaultColor,
    metalness: 0.78,
    roughness: 0.2,
    clearcoat: 1.0,
  });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, metalness: 0.55, roughness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.95, roughness: 0.16 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: custom?.rimColor || '#cbd5e1', metalness: 0.9, roughness: 0.2 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe4a0, emissiveIntensity: 0.45 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0x7f1d1d, emissive: 0xef4444, emissiveIntensity: 0.35 });

  // Main frame & engine block
  const frame = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 1.25), accentMat);
  frame.position.set(0, 0.62, 0);
  frame.castShadow = true;
  bodyGroup.add(frame);

  // Sculpted Tank / Fairing
  const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.78), paintMat);
  tank.position.set(0, 0.95, 0.28);
  tank.castShadow = true;
  bodyGroup.add(tank);

  if (spec.archetype === 'superbike') {
    const fairing = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.48, 0.62), paintMat);
    fairing.position.set(0, 0.88, 0.68);
    fairing.rotation.x = 0.28;
    fairing.castShadow = true;
    bodyGroup.add(fairing);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.24, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.6, transparent: true, opacity: 0.75 }),
    );
    visor.position.set(0, 1.18, 0.74);
    visor.rotation.x = -0.58;
    bodyGroup.add(visor);
  }

  // Seat
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.12, 0.68), tireMat);
  seat.position.set(0, 0.86, -0.32);
  bodyGroup.add(seat);

  // Tail cowl
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.45), paintMat);
  tail.position.set(0, 0.94, -0.78);
  tail.rotation.x = -0.18;
  bodyGroup.add(tail);

  // Dual Exhausts
  for (const s of [-1, 1]) {
    const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.88, 10), chromeMat);
    ex.rotation.x = Math.PI / 2 - 0.12;
    ex.position.set(s * 0.22, 0.46, -0.54);
    bodyGroup.add(ex);
  }

  // Headlight & Taillight
  const hl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.1), headlightMat);
  hl.position.set(0, 0.96, 0.98);
  bodyGroup.add(hl);
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.08), brakeMat);
  tl.position.set(0, 0.96, -1.01);
  bodyGroup.add(tl);

  // Front fork + handlebars (steers!)
  const frontSteer = new THREE.Group();
  frontSteer.position.set(0, 0.36, 0.82);
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.78, 8), chromeMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 0.78, -0.1);
  frontSteer.add(bar);
  for (const s of [-1, 1]) {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.82, 8), chromeMat);
    fork.position.set(s * 0.12, 0.38, -0.05);
    fork.rotation.x = -0.22;
    frontSteer.add(fork);
  }

  const wGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.17, 16);
  wGeo.rotateZ(Math.PI / 2);
  const rGeo = new THREE.CylinderGeometry(0.23, 0.23, 0.18, 12);
  rGeo.rotateZ(Math.PI / 2);

  const fw = new THREE.Group();
  fw.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rGeo, rimMat));
  frontSteer.add(fw);
  bodyGroup.add(frontSteer);

  const rw = new THREE.Group();
  rw.position.set(0, 0.36, -0.8);
  rw.add(new THREE.Mesh(wGeo, tireMat), new THREE.Mesh(rGeo, rimMat));
  bodyGroup.add(rw);

  // Underglow
  const neonMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 1.85),
    new THREE.MeshBasicMaterial({
      color: custom?.neonColor && custom.neonColor !== 'none' ? custom.neonColor : 0x00e5ff,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  neonMesh.rotation.x = -Math.PI / 2;
  neonMesh.position.y = 0.06;
  neonMesh.visible = Boolean(custom?.neonColor && custom.neonColor !== 'none');
  root.add(neonMesh);

  root.position.set(x, 0, z);
  root.rotation.y = yaw;

  const em = 1 + ((custom?.engineLevel || 1) - 1) * 0.16;
  const hm = 1 + ((custom?.handlingLevel || 1) - 1) * 0.15;

  const instance: VehicleInstance = {
    uid,
    specId: spec.id,
    kind: 'bike',
    name: `${spec.brand} ${spec.name}`,
    root,
    bodyGroup,
    wheels: [fw, rw],
    frontSteerPivots: [frontSteer],
    headlightMat,
    brakeMat,
    paintMat,
    rimMat,
    neonMesh,
    seatOffset: new THREE.Vector3(0, 0.52, -0.25),
    x,
    y: 0,
    z,
    yaw,
    speed: 0,
    vy: 0,
    steerAngle: 0,
    wheeliePitch: 0,
    roll: 0,
    maxSpeed: spec.maxSpeed * em,
    accel: spec.accel * em,
    handling: spec.handling * hm,
    liftPower: 0,
    halfW: 0.5,
    halfL: 1.15,
    applyCustom: (c: VehicleCustomization) => {
      paintMat.color.set(c.color);
      rimMat.color.set(c.rimColor);
      if (c.neonColor === 'none') {
        neonMesh.visible = false;
      } else {
        neonMesh.visible = true;
        (neonMesh.material as THREE.MeshBasicMaterial).color.set(c.neonColor);
      }
      const em2 = 1 + (c.engineLevel - 1) * 0.16;
      const hm2 = 1 + (c.handlingLevel - 1) * 0.15;
      instance.maxSpeed = spec.maxSpeed * em2;
      instance.accel = spec.accel * em2;
      instance.handling = spec.handling * hm2;
    },
  };
  return instance;
}

export function buildHeliInstance(
  uid: string,
  spec: HeliSpec,
  custom: VehicleCustomization | undefined,
  contactShadowTex: THREE.CanvasTexture,
  x: number,
  z: number,
  yaw: number,
): VehicleInstance {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);
  root.add(addShadow(contactShadowTex, 3.6, 5.2));

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: custom?.color || spec.defaultColor,
    metalness: 0.82,
    roughness: 0.18,
    clearcoat: 1.0,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: spec.accentColor, metalness: 0.65, roughness: 0.3 });
  const rimMat = new THREE.MeshStandardMaterial({ color: custom?.rimColor || '#cbd5e1', metalness: 0.9, roughness: 0.2 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b1f30, roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.72 });
  const headlightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffe8b0, emissiveIntensity: 0.6 });
  const brakeMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff2222, emissiveIntensity: 0.8 });

  // Landing skids
  for (const s of [-1, 1]) {
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.4, 8), rimMat);
    skid.rotation.x = Math.PI / 2;
    skid.position.set(s * 1.15, 0.12, 0.2);
    skid.castShadow = true;
    bodyGroup.add(skid);
    for (const sz of [-0.9, 1.0]) {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), rimMat);
      strut.position.set(s * 1.02, 0.54, sz);
      strut.rotation.z = s * 0.26;
      bodyGroup.add(strut);
    }
  }

  // Fuselage cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.62, 3.7), paintMat);
  cabin.position.set(0, 1.72, 0.3);
  cabin.castShadow = true;
  bodyGroup.add(cabin);

  // Curved nose cockpit
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.02, 16, 12), glassMat);
  nose.scale.set(0.98, 0.76, 1.38);
  nose.position.set(0, 1.62, 2.05);
  bodyGroup.add(nose);

  // Accent Stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.22, 3.72), trimMat);
  stripe.position.set(0, 1.35, 0.3);
  bodyGroup.add(stripe);

  // Tail Boom
  const boom = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 4.5), paintMat);
  boom.position.set(0, 2.02, -3.5);
  boom.castShadow = true;
  bodyGroup.add(boom);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.45, 0.85), trimMat);
  fin.position.set(0, 2.55, -5.55);
  fin.rotation.x = -0.22;
  bodyGroup.add(fin);

  const stab = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.45), paintMat);
  stab.position.set(0, 2.02, -4.6);
  bodyGroup.add(stab);

  // Rotor Mast + Main 4-Blade Rotor
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.65, 10), rimMat);
  mast.position.set(0, 2.82, 0.3);
  bodyGroup.add(mast);

  const mainRotor = new THREE.Group();
  mainRotor.position.set(0, 3.16, 0.3);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.14, 12), trimMat);
  mainRotor.add(hub);
  for (let i = 0; i < 4; i++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 4.4), trimMat);
    blade.position.set(Math.sin((i * Math.PI) / 2) * 2.2, 0.02, Math.cos((i * Math.PI) / 2) * 2.2);
    blade.rotation.y = (i * Math.PI) / 2;
    blade.castShadow = true;
    mainRotor.add(blade);
  }
  bodyGroup.add(mainRotor);

  // Tail Rotor
  const tailRotor = new THREE.Group();
  tailRotor.position.set(0.24, 2.65, -5.58);
  for (let i = 0; i < 2; i++) {
    const tb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.35, 0.12), trimMat);
    tb.rotation.x = (i * Math.PI) / 2;
    tailRotor.add(tb);
  }
  bodyGroup.add(tailRotor);

  // Beacon & Searchlight
  const search = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), headlightMat);
  search.position.set(0, 1.02, 2.35);
  bodyGroup.add(search);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), brakeMat);
  beacon.position.set(0, 3.25, -5.55);
  bodyGroup.add(beacon);

  root.position.set(x, 0, z);
  root.rotation.y = yaw;

  const instance: VehicleInstance = {
    uid,
    specId: spec.id,
    kind: 'heli',
    name: spec.name,
    root,
    bodyGroup,
    wheels: [],
    frontSteerPivots: [],
    mainRotor,
    tailRotor,
    headlightMat,
    brakeMat,
    paintMat,
    rimMat,
    seatOffset: new THREE.Vector3(0, 1.15, 0.85),
    x,
    y: 0,
    z,
    yaw,
    speed: 0,
    vy: 0,
    steerAngle: 0,
    wheeliePitch: 0,
    roll: 0,
    maxSpeed: spec.maxSpeed,
    accel: 24,
    handling: 2.2,
    liftPower: spec.liftPower,
    halfW: 1.8,
    halfL: 2.9,
    applyCustom: (c: VehicleCustomization) => {
      paintMat.color.set(c.color);
      rimMat.color.set(c.rimColor);
    },
  };
  return instance;
}
