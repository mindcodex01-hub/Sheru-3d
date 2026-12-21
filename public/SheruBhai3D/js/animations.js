/**
 * js/animations.js
 * Sheru Bhai: Delhi Open World 3D (HopWeb Compatible ES6 Module)
 * Manages THREE.AnimationMixer clip crossfading for idle, walking, running,
 * jumping, driving, bike riding, and combat animations with procedural fallback.
 */
import * as THREE from 'three';

export class CharacterAnimationController {
  /**
   * @param {THREE.Object3D} modelRoot
   * @param {THREE.AnimationClip[]} clips
   */
  constructor(modelRoot, clips = []) {
    this.modelRoot = modelRoot;
    this.mixer = new THREE.AnimationMixer(modelRoot);
    this.actions = new Map();
    this.currentState = 'idle';
    this.currentAction = null;
    this.combatTimer = 0;

    // Normalize clip names so any exported Mixamo/Blender GLB names map cleanly
    const aliases = {
      idle: ['idle', 'breathing', 'stand'],
      walk: ['walk', 'walking'],
      run: ['run', 'running', 'sprint', 'jog'],
      jump: ['jump', 'jumping', 'air'],
      drive: ['drive', 'driving', 'sit', 'sitting', 'car'],
      bike: ['bike', 'motorcycle', 'ride'],
      combat: ['punch', 'attack', 'fight', 'melee', 'combat'],
      aim: ['aim', 'hold_gun', 'weapon'],
      fire: ['fire', 'shoot', 'recoil'],
      reload: ['reload', 'reloading'],
    };

    for (const clip of clips) {
      const lower = clip.name.toLowerCase();
      const action = this.mixer.clipAction(clip);
      this.actions.set(lower, action);

      for (const [canonical, keywords] of Object.entries(aliases)) {
        if (!this.actions.has(canonical) && keywords.some((k) => lower.includes(k))) {
          if (canonical === 'jump' || canonical === 'combat' || canonical === 'fire' || canonical === 'reload') {
            action.setLoop(THREE.LoopOnce, 1);
            action.clampWhenFinished = true;
          }
          this.actions.set(canonical, action);
        }
      }
    }

    if (this.actions.has('idle')) {
      this.play('idle', 0.05);
    }
  }

  /**
   * Smoothly crossfade between animation states.
   * @param {'idle'|'walk'|'run'|'jump'|'drive'|'bike'|'combat'|'aim'|'fire'|'reload'} nextState
   * @param {number} fadeDuration
   */
  play(nextState, fadeDuration = 0.22) {
    if (this.currentState === nextState && this.currentAction) return;

    const nextAction = this.actions.get(nextState);
    if (!nextAction) {
      this.currentState = nextState;
      return;
    }

    if (this.currentAction && this.currentAction !== nextAction) {
      this.currentAction.fadeOut(fadeDuration);
    }

    nextAction.reset().setEffectiveTimeScale(1).setEffectiveWeight(1).fadeIn(fadeDuration).play();
    this.currentAction = nextAction;
    this.currentState = nextState;

    if (nextState === 'combat' || nextState === 'fire') {
      this.combatTimer = 0.42;
    } else if (nextState === 'reload') {
      this.combatTimer = 1.25;
    }
  }

  setTimeScale(scale) {
    if (this.currentAction) {
      this.currentAction.setEffectiveTimeScale(scale);
    }
  }

  /**
   * Advance AnimationMixer every frame. Falls back to subtle procedural
   * breathing/stride motion when a GLB has no embedded clips.
   * @param {number} dt
   * @param {number} elapsed
   */
  update(dt, elapsed = 0) {
    if (this.combatTimer > 0) {
      this.combatTimer = Math.max(0, this.combatTimer - dt);
    }

    if (this.actions.size > 0) {
      this.mixer.update(dt);
      return;
    }

    // Procedural fallback motion for static GLB meshes without rigs
    if (this.currentState === 'walk' || this.currentState === 'run') {
      const freq = this.currentState === 'run' ? 11 : 6.5;
      this.modelRoot.position.y += (Math.abs(Math.sin(elapsed * freq)) * 0.04 - this.modelRoot.position.y * 0.05) * 0.5;
    } else if (this.currentState === 'combat') {
      this.modelRoot.rotation.z = Math.sin(elapsed * 22) * 0.06;
    } else {
      this.modelRoot.rotation.z *= 0.85;
    }
  }

  dispose() {
    this.mixer.stopAllAction();
    this.mixer.uncacheRoot(this.modelRoot);
  }
}
