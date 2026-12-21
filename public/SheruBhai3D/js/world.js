/**
 * js/world.js
 * Sheru Bhai: Delhi Open World 3D (HopWeb Compatible ES6 Module)
 * Loads assets/maps/delhi-map.glb using GLTFLoader, optimizes materials and shadows,
 * builds lightweight collision AABBs + ground raycasting for HopWeb mobile GPUs.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export class DelhiWorldLoader {
  constructor(scene) {
    this.scene = scene;
    this.loader = new GLTFLoader();
    this.worldRoot = new THREE.Group();
    this.worldRoot.name = 'delhi_world';
    this.scene.add(this.worldRoot);

    this.colliders = []; // Optimized AABB obstacles
    this.groundMeshes = []; // Meshes used for vertical raycast grounding
    this._raycaster = new THREE.Raycaster();
    this._rayOrigin = new THREE.Vector3();
    this._rayDown = new THREE.Vector3(0, -1, 0);
  }

  /**
   * Load the actual delhi-map.glb file and optimize geometry/materials/collisions.
   */
  async loadMap(url = './assets/maps/delhi-map.glb', onProgress = () => {}) {
    try {
      const gltf = await new Promise((resolve, reject) => {
        this.loader.load(url, resolve, onProgress, reject);
      });

      const root = gltf.scene;
      this.colliders.length = 0;
      this.groundMeshes.length = 0;

      root.traverse((obj) => {
        if (!obj.isMesh) return;

        // Optimize material precision & shadow settings for mobile HopWeb performance
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of mats) {
          if (!mat) continue;
          if (mat.map) {
            mat.map.colorSpace = THREE.SRGBColorSpace;
            mat.map.anisotropy = 4;
          }
          mat.side = THREE.FrontSide;
        }

        const n = obj.name.toLowerCase();
        const isGround = /road|ground|terrain|floor|plaza|grass|court|sidewalk|asphalt/.test(n);

        if (isGround) {
          obj.receiveShadow = true;
          obj.castShadow = false;
          this.groundMeshes.push(obj);
        } else {
          obj.castShadow = true;
          obj.receiveShadow = true;
          // Build lightweight world-space AABB collider for solid buildings/walls
          if (/building|wall|mansion|school|pillar|gate|house|tower|col/.test(n)) {
            const box = new THREE.Box3().setFromObject(obj);
            if (!box.isEmpty()) {
              this.colliders.push({
                name: obj.name,
                minX: box.min.x,
                maxX: box.max.x,
                minZ: box.min.z,
                maxZ: box.max.z,
                maxY: box.max.y,
              });
            }
          }
        }
      });

      this.worldRoot.add(root);
      return { loadedFromGlb: true, colliders: this.colliders.length };
    } catch {
      // Fallback courtyard + mansion blockout when delhi-map.glb isn't placed yet
      this._buildFallbackDelhi();
      return { loadedFromGlb: false, colliders: this.colliders.length };
    }
  }

  _buildFallbackDelhi() {
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(600, 600),
      new THREE.MeshStandardMaterial({ color: 0x4b7d3b, roughness: 0.94 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.worldRoot.add(ground);
    this.groundMeshes.push(ground);

    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(400, 14),
      new THREE.MeshStandardMaterial({ color: 0x2c3037, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.04, 34);
    this.worldRoot.add(road);

    const marble = new THREE.MeshStandardMaterial({ color: 0xf1eadc, roughness: 0.48 });
    const mansion = new THREE.Mesh(new THREE.BoxGeometry(34, 13, 16), marble);
    mansion.position.set(0, 6.5, -28);
    mansion.castShadow = true;
    mansion.receiveShadow = true;
    this.worldRoot.add(mansion);
    this.colliders.push({ name: 'SheruMansion', minX: -17, maxX: 17, minZ: -36, maxZ: -20, maxY: 13 });
  }

  /**
   * Sample vertical terrain/floor height under (x, z).
   */
  getGroundHeight(x, z, fromY = 40) {
    if (this.groundMeshes.length === 0) return 0;
    this._rayOrigin.set(x, fromY, z);
    this._raycaster.set(this._rayOrigin, this._rayDown);
    const hits = this._raycaster.intersectObjects(this.groundMeshes, false);
    return hits.length > 0 ? hits[0].point.y : 0;
  }

  /**
   * Resolve horizontal circle-vs-AABB collisions cleanly.
   */
  resolveCollision(x, y, z, radius = 0.55) {
    let rx = x;
    let rz = z;
    for (const c of this.colliders) {
      if (y > c.maxY + 0.4) continue;
      const cx = Math.max(c.minX, Math.min(rx, c.maxX));
      const cz = Math.max(c.minZ, Math.min(rz, c.maxZ));
      const dx = rx - cx;
      const dz = rz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq < radius * radius) {
        const d = Math.sqrt(dSq) || 0.001;
        rx += (dx / d) * (radius - d);
        rz += (dz / d) * (radius - d);
      }
    }
    return { x: rx, z: rz };
  }
}
