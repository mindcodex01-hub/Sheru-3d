import * as THREE from 'three';
import { OutfitSpec } from './types';

export type AnimState = 'idle' | 'walk' | 'run' | 'jump' | 'punch' | 'aim' | 'sit_car' | 'ride_bike' | 'pilot_heli';

export interface CharacterRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  weaponMount: THREE.Group;
  shadesGroup: THREE.Group;
  jacketMat: THREE.MeshStandardMaterial;
  shirtMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  pantsMat: THREE.MeshStandardMaterial;
  shoeMat: THREE.MeshStandardMaterial;
  shadesLensMat: THREE.MeshStandardMaterial;
  shadesFrameMat: THREE.MeshStandardMaterial;
  isCub: boolean;
  applyOutfit: (outfit: OutfitSpec, shadesId: string, shoeColor?: string) => void;
  animate: (state: AnimState, time: number, speedRatio: number, punchTimer: number, recoil: number) => void;
}

function makeContactShadow(tex: THREE.CanvasTexture, radius: number): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(radius * 2, radius * 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.48 }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.03;
  return m;
}

function buildLionHead(isCub: boolean, shadesFrameMat: THREE.MeshStandardMaterial, shadesLensMat: THREE.MeshStandardMaterial): {
  head: THREE.Group;
  shadesGroup: THREE.Group;
} {
  const head = new THREE.Group();
  const s = isCub ? 0.92 : 1.0;

  const furWhite = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.85, metalness: 0.02 });
  const maneMat = new THREE.MeshStandardMaterial({ color: isCub ? 0xeae1d0 : 0xdfd5c2, roughness: 0.92, metalness: 0.02 });
  const noseMat = new THREE.MeshStandardMaterial({ color: 0x2a1f1b, roughness: 0.45, metalness: 0.1 });
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 });
  const irisMat = new THREE.MeshStandardMaterial({ color: isCub ? 0x3b82f6 : 0xd97706, roughness: 0.25, emissive: isCub ? 0x0b2550 : 0x331800, emissiveIntensity: 0.3 });
  const earInner = new THREE.MeshStandardMaterial({ color: 0xe6c8be, roughness: 0.85 });

  // Cranium
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 16, 14), furWhite);
  skull.scale.set(1.0, 0.98, 1.06);
  skull.castShadow = true;
  head.add(skull);

  // Layered White Lion Mane Tufts
  const tuftCount = isCub ? 10 : 14;
  for (let i = 0; i < tuftCount; i++) {
    const a = (i / tuftCount) * Math.PI * 2;
    const tuft = new THREE.Mesh(new THREE.ConeGeometry((isCub ? 0.095 : 0.125) * s, (isCub ? 0.18 : 0.26) * s, 6), maneMat);
    const r = (isCub ? 0.22 : 0.25) * s;
    tuft.position.set(Math.cos(a) * r, Math.sin(a) * r * 0.95 + 0.02 * s, -0.07 * s);
    tuft.rotation.z = a - Math.PI / 2;
    tuft.rotation.x = -0.35;
    tuft.castShadow = true;
    head.add(tuft);
  }
  // Back mane fullness
  const backMane = new THREE.Mesh(new THREE.SphereGeometry((isCub ? 0.24 : 0.29) * s, 12, 10), maneMat);
  backMane.position.set(0, -0.02 * s, -0.14 * s);
  backMane.scale.set(1.06, 1.12, 0.85);
  backMane.castShadow = true;
  head.add(backMane);

  // Snout & Jaw
  const snout = new THREE.Mesh(new THREE.BoxGeometry(0.2 * s, 0.14 * s, 0.16 * s), furWhite);
  snout.position.set(0, -0.045 * s, 0.21 * s);
  snout.castShadow = true;
  head.add(snout);

  const cheekL = new THREE.Mesh(new THREE.SphereGeometry(0.08 * s, 10, 8), furWhite);
  cheekL.position.set(-0.085 * s, -0.07 * s, 0.23 * s);
  head.add(cheekL);
  const cheekR = cheekL.clone();
  cheekR.position.x = 0.085 * s;
  head.add(cheekR);

  // Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055 * s, 0.07 * s, 5), noseMat);
  nose.rotation.x = Math.PI / 2;
  nose.rotation.z = Math.PI;
  nose.position.set(0, -0.005 * s, 0.3 * s);
  head.add(nose);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.075 * s, 10, 8), furWhite);
    ear.position.set(side * 0.19 * s, 0.2 * s, -0.01 * s);
    ear.scale.set(0.85, 1.0, 0.55);
    head.add(ear);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 8, 6), earInner);
    inner.position.set(side * 0.19 * s, 0.2 * s, 0.025 * s);
    inner.scale.set(0.8, 0.9, 0.4);
    head.add(inner);
  }

  // Eyes
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.042 * s, 10, 8), eyeWhite);
    eye.position.set(side * 0.088 * s, 0.065 * s, 0.21 * s);
    head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.024 * s, 8, 6), irisMat);
    pupil.position.set(side * 0.088 * s, 0.065 * s, 0.244 * s);
    head.add(pupil);
  }

  // Sunglasses / Aviators Group
  const shadesGroup = new THREE.Group();
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.016 * s, 0.018 * s), shadesFrameMat);
  bridge.position.set(0, 0.072 * s, 0.262 * s);
  shadesGroup.add(bridge);
  for (const side of [-1, 1]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.092 * s, 0.06 * s, 0.018 * s), shadesLensMat);
    lens.position.set(side * 0.09 * s, 0.065 * s, 0.26 * s);
    shadesGroup.add(lens);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.014 * s, 0.016 * s, 0.22 * s), shadesFrameMat);
    arm.position.set(side * 0.145 * s, 0.072 * s, 0.155 * s);
    shadesGroup.add(arm);
  }
  shadesGroup.visible = !isCub;
  head.add(shadesGroup);

  return { head, shadesGroup };
}

export function createCharacterRig(
  isCub: boolean,
  outfit: OutfitSpec,
  shadesId: string,
  contactShadowTex: THREE.CanvasTexture,
): CharacterRig {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);
  root.add(makeContactShadow(contactShadowTex, isCub ? 0.36 : 0.56));

  const scale = isCub ? 0.64 : 1.0;

  const jacketMat = new THREE.MeshStandardMaterial({
    color: outfit.primary,
    roughness: outfit.roughness,
    metalness: outfit.metalness,
  });
  const shirtMat = new THREE.MeshStandardMaterial({ color: outfit.secondary, roughness: 0.72, metalness: 0.05 });
  const accentMat = new THREE.MeshStandardMaterial({ color: outfit.accent, roughness: 0.22, metalness: 0.88 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: outfit.pants, roughness: 0.68, metalness: 0.06 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: outfit.shoes, roughness: 0.32, metalness: 0.55 });
  const skinFur = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.84, metalness: 0.02 });
  const shadesFrameMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.2, metalness: 0.92 });
  const shadesLensMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.12, metalness: 0.88 });

  // Torso (muscular V-taper for Sheru Bhai)
  const chest = new THREE.Mesh(
    new THREE.BoxGeometry((isCub ? 0.44 : 0.6) * scale, 0.58 * scale, (isCub ? 0.28 : 0.34) * scale),
    jacketMat,
  );
  chest.position.y = 1.18 * scale;
  chest.castShadow = true;
  chest.receiveShadow = true;
  bodyPivot.add(chest);

  // Shirt V-front
  const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.48 * scale, 0.35 * scale), shirtMat);
  shirtFront.position.y = 1.2 * scale;
  bodyPivot.add(shirtFront);

  // Gold embroidered lapels
  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.065 * scale, 0.44 * scale, 0.04 * scale), accentMat);
    lapel.position.set(side * 0.11 * scale, 1.23 * scale, 0.17 * scale);
    lapel.rotation.z = side * -0.18;
    bodyPivot.add(lapel);
  }

  // Gold Lion Medallion Chain
  if (!isCub) {
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.14 * scale, 0.014 * scale, 6, 16), accentMat);
    chain.position.set(0, 1.36 * scale, 0.17 * scale);
    chain.rotation.x = Math.PI * 0.32;
    bodyPivot.add(chain);
    const medal = new THREE.Mesh(new THREE.CylinderGeometry(0.048 * scale, 0.048 * scale, 0.018 * scale, 12), accentMat);
    medal.rotation.x = Math.PI / 2;
    medal.position.set(0, 1.23 * scale, 0.215 * scale);
    bodyPivot.add(medal);
  } else {
    // School backpack for Tigeren
    const packMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 });
    const pack = new THREE.Mesh(new THREE.BoxGeometry(0.32 * scale, 0.36 * scale, 0.18 * scale), packMat);
    pack.position.set(0, 1.2 * scale, -0.22 * scale);
    pack.castShadow = true;
    bodyPivot.add(pack);
  }

  // Pelvis / Belt
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46 * scale, 0.18 * scale, 0.3 * scale), pantsMat);
  pelvis.position.y = 0.86 * scale;
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.48 * scale, 0.06 * scale, 0.32 * scale), accentMat);
  belt.position.y = 0.92 * scale;
  bodyPivot.add(belt);

  // Arms
  const makeArm = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * (isCub ? 0.31 : 0.4) * scale, 1.42 * scale, 0);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.115 * scale, 10, 8), jacketMat);
    g.add(shoulder);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * scale, 0.082 * scale, 0.52 * scale, 10), jacketMat);
    upper.position.y = -0.26 * scale;
    upper.castShadow = true;
    g.add(upper);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.086 * scale, 0.086 * scale, 0.055 * scale, 10), accentMat);
    cuff.position.y = -0.5 * scale;
    g.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.078 * scale, 8, 8), skinFur);
    hand.position.y = -0.58 * scale;
    hand.castShadow = true;
    g.add(hand);
    if (side === -1 && !isCub) {
      // Gold Rolex-style Watch
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.092 * scale, 0.092 * scale, 0.036 * scale, 12), accentMat);
      watch.position.y = -0.53 * scale;
      g.add(watch);
    }
    return g;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  bodyPivot.add(leftArm, rightArm);

  // Weapon mount point on right hand
  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.58 * scale, 0.09 * scale);
  weaponMount.rotation.x = Math.PI / 2;
  rightArm.add(weaponMount);

  // Legs
  const makeLeg = (side: number) => {
    const g = new THREE.Group();
    g.position.set(side * 0.145 * scale, 0.8 * scale, 0);
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.115 * scale, 0.09 * scale, 0.72 * scale, 10), pantsMat);
    thigh.position.y = -0.36 * scale;
    thigh.castShadow = true;
    g.add(thigh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.16 * scale, 0.12 * scale, 0.28 * scale), shoeMat);
    shoe.position.set(0, -0.74 * scale, 0.055 * scale);
    shoe.castShadow = true;
    g.add(shoe);
    return g;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Head
  const { head, shadesGroup } = buildLionHead(isCub, shadesFrameMat, shadesLensMat);
  head.scale.setScalar(scale);
  head.position.set(0, 1.72 * scale, 0);
  bodyPivot.add(head);

  const applyOutfit = (o: OutfitSpec, sId: string, shoeColor?: string) => {
    jacketMat.color.set(o.primary);
    jacketMat.roughness = o.roughness;
    jacketMat.metalness = o.metalness;
    shirtMat.color.set(o.secondary);
    accentMat.color.set(o.accent);
    pantsMat.color.set(o.pants);
    shoeMat.color.set(shoeColor || o.shoes);

    if (sId === 'none') {
      shadesGroup.visible = false;
    } else {
      shadesGroup.visible = true;
      shadesLensMat.color.set(sId === 'blue_mirror' ? 0x0284c7 : sId === 'gold_aviator' ? 0x1c1917 : 0x09090b);
      shadesFrameMat.color.set(sId === 'gold_aviator' ? 0xd4af37 : sId === 'blue_mirror' ? 0x94a3b8 : 0x27272a);
    }
  };
  applyOutfit(outfit, shadesId);

  const animate = (state: AnimState, time: number, speedRatio: number, punchTimer: number, recoil: number) => {
    bodyPivot.rotation.set(0, 0, 0);
    bodyPivot.position.y = 0;

    if (state === 'sit_car' || state === 'pilot_heli') {
      bodyPivot.position.y = -0.34 * scale;
      leftLeg.rotation.x = -Math.PI / 2.2;
      rightLeg.rotation.x = -Math.PI / 2.2;
      leftArm.rotation.x = -0.9;
      rightArm.rotation.x = -0.9;
      leftArm.rotation.z = -0.15;
      rightArm.rotation.z = 0.15;
      head.rotation.y = Math.sin(time * 0.9) * 0.08;
      return;
    }

    if (state === 'ride_bike') {
      bodyPivot.position.y = -0.2 * scale;
      bodyPivot.rotation.x = 0.28;
      leftLeg.rotation.x = -0.85;
      rightLeg.rotation.x = -0.85;
      leftLeg.rotation.z = -0.28;
      rightLeg.rotation.z = 0.28;
      leftArm.rotation.x = -1.15;
      rightArm.rotation.x = -1.15;
      head.rotation.x = -0.2;
      return;
    }

    if (state === 'walk' || state === 'run') {
      const freq = state === 'run' ? 11.5 : 7.0;
      const amp = state === 'run' ? 0.85 : 0.48;
      const swing = Math.sin(time * freq) * amp * Math.max(0.35, speedRatio);
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      leftArm.rotation.x = -swing * 0.85;
      rightArm.rotation.x = swing * 0.85;
      leftArm.rotation.z = -0.06;
      rightArm.rotation.z = 0.06;
      bodyPivot.position.y = Math.abs(Math.sin(time * freq)) * (state === 'run' ? 0.075 : 0.032) * scale;
      bodyPivot.rotation.x = state === 'run' ? 0.12 : 0.04;
      head.rotation.y = Math.sin(time * freq * 0.5) * 0.05;
      head.rotation.x = 0;
    } else if (state === 'jump') {
      leftLeg.rotation.x = -0.4;
      rightLeg.rotation.x = 0.35;
      leftArm.rotation.x = -0.6;
      rightArm.rotation.x = -0.4;
      bodyPivot.position.y = 0.05 * scale;
    } else {
      // Idle breathe
      leftLeg.rotation.x = 0;
      rightLeg.rotation.x = 0;
      leftArm.rotation.x = Math.sin(time * 1.8) * 0.03;
      rightArm.rotation.x = -Math.sin(time * 1.8) * 0.03;
      leftArm.rotation.z = -0.08;
      rightArm.rotation.z = 0.08;
      bodyPivot.position.y = Math.sin(time * 2.1) * 0.015 * scale;
      head.rotation.y = Math.sin(time * 0.7) * 0.08;
      head.rotation.x = Math.sin(time * 1.2) * 0.025;
    }

    if (state === 'aim') {
      rightArm.rotation.x = -Math.PI / 2 + 0.08 - recoil * 0.5;
      rightArm.rotation.z = 0.05;
      leftArm.rotation.x = -Math.PI / 2.6;
      leftArm.rotation.z = 0.25;
    } else if (punchTimer > 0) {
      const p = Math.sin((1 - punchTimer / 0.28) * Math.PI);
      rightArm.rotation.x = -1.65 * p;
      bodyPivot.rotation.y = -0.35 * p;
    }
  };

  return {
    root,
    bodyPivot,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    weaponMount,
    shadesGroup,
    jacketMat,
    shirtMat,
    accentMat,
    pantsMat,
    shoeMat,
    shadesLensMat,
    shadesFrameMat,
    isCub,
    applyOutfit,
    animate,
  };
}

export function createNPC(role: 'guard' | 'student' | 'teacher' | 'citizen', seed: number, contactShadowTex: THREE.CanvasTexture): {
  root: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
} {
  const root = new THREE.Group();
  const isStudent = role === 'student';
  const s = isStudent ? 0.78 : 1.0;

  root.add(makeContactShadow(contactShadowTex, 0.42 * s));

  const palettes = {
    guard: { top: 0x1e293b, pants: 0x0f172a, accent: 0xd4af37, skin: 0xd8a888 },
    student: { top: seed % 2 === 0 ? 0x1d4ed8 : 0x0f766e, pants: 0x334155, accent: 0xfacc15, skin: 0xc99672 },
    teacher: { top: seed % 2 === 0 ? 0x7c2d12 : 0x312e81, pants: 0x1f2937, accent: 0xe5e7eb, skin: 0xd29c76 },
    citizen: { top: [0xb91c1c, 0x047857, 0xd97706, 0x4f46e5, 0x334155][seed % 5], pants: 0x1e293b, accent: 0xf8fafc, skin: 0xc7926c },
  }[role];

  const topMat = new THREE.MeshStandardMaterial({ color: palettes.top, roughness: 0.75 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: palettes.pants, roughness: 0.8 });
  const skinMat = new THREE.MeshStandardMaterial({ color: palettes.skin, roughness: 0.8 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
  const accMat = new THREE.MeshStandardMaterial({ color: palettes.accent, roughness: 0.35, metalness: 0.5 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46 * s, 0.54 * s, 0.28 * s), topMat);
  torso.position.y = 1.14 * s;
  torso.castShadow = true;
  root.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18 * s, 10, 8), skinMat);
  head.position.y = 1.62 * s;
  head.castShadow = true;
  root.add(head);

  const cap = new THREE.Mesh(
    role === 'guard' ? new THREE.CylinderGeometry(0.2 * s, 0.19 * s, 0.09 * s, 10) : new THREE.SphereGeometry(0.185 * s, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    role === 'guard' ? pantsMat : hairMat,
  );
  cap.position.y = (role === 'guard' ? 1.76 : 1.65) * s;
  root.add(cap);

  if (role === 'guard') {
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.04), accMat);
    badge.position.set(0.12, 1.24, 0.15);
    root.add(badge);
  }

  const mkLimb = (x: number, y: number, w: number, h: number, mat: THREE.Material) => {
    const g = new THREE.Group();
    g.position.set(x * s, y * s, 0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(w * s, w * 0.82 * s, h * s, 8), mat);
    m.position.y = (-h / 2) * s;
    m.castShadow = true;
    g.add(m);
    return g;
  };
  const leftArm = mkLimb(-0.3, 1.38, 0.075, 0.52, topMat);
  const rightArm = mkLimb(0.3, 1.38, 0.075, 0.52, topMat);
  const leftLeg = mkLimb(-0.12, 0.84, 0.09, 0.78, pantsMat);
  const rightLeg = mkLimb(0.12, 0.84, 0.09, 0.78, pantsMat);
  root.add(leftArm, rightArm, leftLeg, rightLeg);

  return { root, leftArm, rightArm, leftLeg, rightLeg };
}
