import * as THREE from 'three';
import { WeaponSpec } from './types';

export function buildWeaponMesh(spec: WeaponSpec): THREE.Group {
  const g = new THREE.Group();
  const mainMat = new THREE.MeshStandardMaterial({ color: spec.color, metalness: 0.78, roughness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({ color: spec.accent, metalness: 0.45, roughness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111318, metalness: 0.82, roughness: 0.35 });

  // Grip (shared base)
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.14, 0.06), accentMat);
  grip.position.set(0, -0.05, 0);
  grip.rotation.x = 0.22;
  g.add(grip);

  if (spec.category === 'pistol') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.065, spec.id === 'deagle_gold' ? 0.34 : 0.25), mainMat);
    slide.position.set(0, 0.045, 0.11);
    g.add(slide);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.048, spec.id === 'deagle_gold' ? 0.28 : 0.22);
    g.add(barrel);
  } else if (spec.category === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.1, 0.36), mainMat);
    body.position.set(0, 0.055, 0.14);
    g.add(body);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.055), darkMat);
    mag.position.set(0, -0.09, 0.2);
    mag.rotation.x = spec.id === 'mp5_smg' ? -0.18 : 0;
    g.add(mag);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 8), accentMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.36);
    g.add(barrel);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.075, 0.18), darkMat);
    stock.position.set(0, 0.055, -0.12);
    g.add(stock);
  } else if (spec.category === 'rifle') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.1, 0.44), mainMat);
    rec.position.set(0, 0.055, 0.18);
    g.add(rec);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.075, 0.26), accentMat);
    handguard.position.set(0, 0.052, 0.44);
    g.add(handguard);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.06, 0.64);
    g.add(barrel);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.24, 0.075), darkMat);
    mag.position.set(0, -0.1, 0.24);
    mag.rotation.x = -0.25;
    g.add(mag);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.1, 0.26), accentMat);
    stock.position.set(0, 0.035, -0.15);
    g.add(stock);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.055, 0.12), darkMat);
    sight.position.set(0, 0.13, 0.18);
    g.add(sight);
  } else if (spec.category === 'shotgun') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.38), mainMat);
    rec.position.set(0, 0.05, 0.16);
    g.add(rec);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.07, 0.52);
    g.add(barrel);
    const pump = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.22, 10), accentMat);
    pump.rotation.x = Math.PI / 2;
    pump.position.set(0, 0.018, 0.44);
    g.add(pump);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.12, 0.28), accentMat);
    stock.position.set(0, 0.02, -0.14);
    stock.rotation.x = 0.14;
    g.add(stock);
  } else if (spec.category === 'sniper') {
    const rec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.5), mainMat);
    rec.position.set(0, 0.055, 0.22);
    g.add(rec);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.72, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.068, 0.74);
    g.add(barrel);
    const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.048, 0.08), accentMat);
    muzzle.position.set(0, 0.068, 1.1);
    g.add(muzzle);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.34, 10), darkMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.155, 0.24);
    g.add(scope);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.32), mainMat);
    stock.position.set(0, 0.03, -0.16);
    g.add(stock);
  } else {
    // Heavy Minigun
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 12), mainMat);
    housing.rotation.x = Math.PI / 2;
    housing.position.set(0, 0.03, 0.22);
    g.add(housing);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.68, 6), darkMat);
      b.rotation.x = Math.PI / 2;
      b.position.set(Math.cos(a) * 0.055, 0.03 + Math.sin(a) * 0.055, 0.66);
      g.add(b);
    }
    const clamp = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 10), accentMat);
    clamp.rotation.x = Math.PI / 2;
    clamp.position.set(0, 0.03, 0.88);
    g.add(clamp);
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 12), accentMat);
    drum.rotation.z = Math.PI / 2;
    drum.position.set(0.1, -0.12, 0.2);
    g.add(drum);
  }

  return g;
}
