/**
 * js/character.js
 * Sheru Bhai: Delhi Open World 3D (HopWeb Compatible ES6 Module)
 * Handles async GLB loading for Sheru Bhai and Tigeren, outfit customization,
 * weapon hand mounting, companion following AI, and smooth character switching.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { CharacterAnimationController } from './animations.js';

export class CharacterManager {
  /**
   * @param {THREE.Scene} scene
   * @param {Object} options
   */
  constructor(scene, options = {}) {
    this.scene = scene;
    this.loader = new GLTFLoader();
    this.characters = {
      sheru: null,
      tigeren: null,
    };
    this.activeId = 'sheru';
    this.onSwitch = options.onSwitch || (() => {});
    this.isTransitioning = false;
  }

  /**
   * Load both Sheru Bhai and Tigeren GLB models with graceful fallback rigs.
   */
  async loadCharacters({
    sheruUrl = './assets/characters/sherubhai/sherubhai.glb',
    tigerenUrl = './assets/characters/tigeren/tigeren.glb',
  } = {}) {
    const [sheru, tigeren] = await Promise.all([
      this._loadSingle('sheru', sheruUrl, 1.0, new THREE.Vector3(0, 0, 12)),
      this._loadSingle('tigeren', tigerenUrl, 0.72, new THREE.Vector3(-2.4, 0, 13.2)),
    ]);

    this.characters.sheru = sheru;
    this.characters.tigeren = tigeren;
    this.scene.add(sheru.root, tigeren.root);
    return this.characters;
  }

  async _loadSingle(id, url, scale, spawnPos) {
    const root = new THREE.Group();
    root.name = `character_${id}`;
    root.position.copy(spawnPos);

    let model;
    let clips = [];
    let outfitMeshes = [];
    let weaponMount = new THREE.Object3D();
    weaponMount.position.set(0.35, 1.05, 0.25);

    try {
      const gltf = await this.loader.loadAsync(url);
      model = gltf.scene;
      clips = gltf.animations || [];
      model.scale.setScalar(scale);

      model.traverse((child) => {
        if (child.isMesh) {
          child.castShadow = true;
          child.receiveShadow = true;
          if (/suit|shirt|jacket|cloth|outfit|torso/i.test(child.name)) {
            outfitMeshes.push(child);
          }
        }
        if (/hand_r|righthand|weapon/i.test(child.name)) {
          weaponMount = child;
        }
      });
    } catch {
      // Fallback composite procedural proxy if .glb hasn't been placed in assets/ yet
      model = this._buildFallbackCharacter(id === 'tigeren');
      model.traverse((child) => {
        if (child.isMesh && child.userData.isOutfit) outfitMeshes.push(child);
      });
    }

    root.add(model);
    if (!weaponMount.parent) root.add(weaponMount);

    const anim = new CharacterAnimationController(model, clips);

    return {
      id,
      root,
      model,
      anim,
      outfitMeshes,
      weaponMount,
      velocity: new THREE.Vector3(),
      yaw: Math.PI,
      health: 100,
      stamina: 100,
      inVehicle: false,
    };
  }

  _buildFallbackCharacter(isCub) {
    const g = new THREE.Group();
    const s = isCub ? 0.68 : 1.0;
    const suitMat = new THREE.MeshStandardMaterial({
      color: isCub ? 0x1e3a8a : 0xf4efe3,
      roughness: 0.55,
      metalness: 0.12,
    });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.24, metalness: 0.88 });
    const furMat = new THREE.MeshStandardMaterial({ color: 0xf4efe6, roughness: 0.86 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56 * s, 0.72 * s, 0.34 * s), suitMat);
    body.position.y = 1.15 * s;
    body.castShadow = true;
    body.userData.isOutfit = true;
    g.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 14, 12), furMat);
    head.position.y = 1.72 * s;
    head.castShadow = true;
    g.add(head);

    const medallion = new THREE.Mesh(new THREE.TorusGeometry(0.11 * s, 0.018 * s, 8, 16), goldMat);
    medallion.position.set(0, 1.38 * s, 0.18 * s);
    g.add(medallion);

    for (const sx of [-0.14, 0.14]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.095 * s, 0.08 * s, 0.78 * s, 10), suitMat);
      leg.position.set(sx * s, 0.39 * s, 0);
      leg.castShadow = true;
      leg.userData.isOutfit = true;
      g.add(leg);
    }
    return g;
  }

  getActive() {
    return this.characters[this.activeId];
  }

  getCompanion() {
    return this.characters[this.activeId === 'sheru' ? 'tigeren' : 'sheru'];
  }

  /**
   * Smoothly switch control between Sheru Bhai and Tigeren.
   * @param {'sheru'|'tigeren'} nextId
   */
  switchCharacter(nextId) {
    if (!this.characters[nextId] || nextId === this.activeId) return this.getActive();
    this.activeId = nextId;
    const active = this.getActive();
    this.onSwitch(active, nextId);
    return active;
  }

  /**
   * Swap outfit color/material live on character clothing meshes.
   */
  applyOutfitColor(targetId, hexColor) {
    const ch = this.characters[targetId];
    if (!ch) return;
    for (const mesh of ch.outfitMeshes) {
      if (mesh.material && mesh.material.color) {
        mesh.material.color.set(hexColor);
        mesh.material.needsUpdate = true;
      }
    }
  }

  /**
   * Update active character state animation + trailing companion follow AI.
   */
  update(dt, elapsed, moveSpeedRatio, state = 'idle') {
    const active = this.getActive();
    const companion = this.getCompanion();
    if (!active) return;

    active.anim.play(state);
    active.anim.update(dt, elapsed);

    if (companion && !active.inVehicle) {
      const followDist = 2.6;
      const tx = active.root.position.x - Math.cos(active.yaw) * followDist;
      const tz = active.root.position.z + Math.sin(active.yaw) * followDist;
      const dx = tx - companion.root.position.x;
      const dz = tz - companion.root.position.z;
      const d = Math.hypot(dx, dz);

      if (d > 1.2) {
        const spd = Math.min(8.5, d * 2.2);
        companion.root.position.x += (dx / d) * spd * dt;
        companion.root.position.z += (dz / d) * spd * dt;
        companion.yaw = Math.atan2(dx, dz);
        companion.root.rotation.y = companion.yaw;
        companion.anim.play(spd > 5 ? 'run' : 'walk');
      } else {
        companion.anim.play('idle');
      }
      companion.anim.update(dt, elapsed);
    }

    if (moveSpeedRatio > 0.05) {
      active.anim.setTimeScale(0.75 + moveSpeedRatio * 0.65);
    }
  }
}
