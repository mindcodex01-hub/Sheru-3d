import { WeaponSpec } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private rainSrc: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainActive = false;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private muted = false;
  private sfxVol = 0.7;
  private musicVol = 0.45;
  private unlocked = false;

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      if (this.rainActive) this.setRain(true);
      return;
    }
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 1;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVol;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVol;
      this.musicGain.connect(this.masterGain);

      // Engine continuous loop oscillator
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.sfxGain);
      this.engineOsc.start();

      this.unlocked = true;
      this.startAmbientLoop();
      if (this.rainActive) this.setRain(true);
    } catch {
      // Web Audio blocked or unavailable
    }
  }

  private isReady(): boolean {
    return Boolean(this.ctx && this.sfxGain && this.ctx.state === 'running');
  }

  setVolumes(sfx: number, music: number, muted: boolean) {
    this.sfxVol = sfx;
    this.musicVol = music;
    this.muted = muted;
    if (this.sfxGain) this.sfxGain.gain.value = sfx;
    if (this.musicGain) this.musicGain.gain.value = music;
    if (this.masterGain) this.masterGain.gain.value = muted ? 0 : 1;
    if (this.rainGain && this.ctx && this.ctx.state === 'running') {
      this.rainGain.gain.setTargetAtTime(
        this.rainActive && !this.muted ? 0.12 : 0,
        this.ctx.currentTime,
        0.2,
      );
    }
  }

  updateEngine(active: boolean, kind: 'car' | 'bike' | 'heli', speedRatio: number) {
    if (!this.ctx || !this.engineOsc || !this.engineGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const baseFreq = kind === 'bike' ? 88 : kind === 'heli' ? 28 : 54;
    const range = kind === 'bike' ? 185 : kind === 'heli' ? 22 : 120;
    this.engineOsc.type = kind === 'heli' ? 'triangle' : 'sawtooth';
    this.engineOsc.frequency.setTargetAtTime(baseFreq + range * Math.min(1.2, speedRatio), now, 0.06);
    const targetGain = kind === 'heli' ? 0.14 : 0.045 + speedRatio * 0.06;
    this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
  }

  playShot(weapon: WeaponSpec) {
    if (!this.isReady() || !this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur =
      weapon.category === 'sniper' ? 0.34 : weapon.category === 'shotgun' ? 0.26 : weapon.category === 'heavy' ? 0.09 : 0.13;

    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.28));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buf;

    const filt = this.ctx.createBiquadFilter();
    filt.type = weapon.category === 'smg' ? 'bandpass' : 'lowpass';
    filt.frequency.value =
      weapon.category === 'sniper' ? 1900 : weapon.category === 'shotgun' ? 950 : weapon.category === 'pistol' ? 2400 : 1500;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(weapon.category === 'sniper' ? 0.55 : weapon.category === 'shotgun' ? 0.5 : 0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    noise.start(now);

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const startHz =
      weapon.category === 'sniper' ? 160 : weapon.category === 'shotgun' ? 115 : weapon.category === 'heavy' ? 195 : 220;
    osc.frequency.setValueAtTime(startHz, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + Math.min(0.14, dur));
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(0.32, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + Math.min(0.14, dur));
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  playReload() {
    this.tone(520, 340, 0.08, 'square', 0.14, 0);
    this.tone(420, 760, 0.1, 'triangle', 0.16, 0.28);
  }

  playFootstep(sprint: boolean) {
    this.noiseBurst(0.045, sprint ? 360 : 260, sprint ? 0.075 : 0.045);
  }

  playJump() {
    this.tone(180, 380, 0.12, 'sine', 0.14, 0);
  }

  playPunch() {
    this.noiseBurst(0.09, 420, 0.2);
    this.tone(160, 62, 0.1, 'sine', 0.18, 0);
  }

  playCash() {
    this.tone(880, 1175, 0.09, 'sine', 0.18, 0);
    this.tone(1319, 1760, 0.16, 'sine', 0.18, 0.08);
  }

  playDoor() {
    this.tone(120, 58, 0.14, 'triangle', 0.24, 0);
    this.noiseBurst(0.06, 220, 0.15);
  }

  playHorn() {
    this.tone(360, 360, 0.24, 'sawtooth', 0.12, 0);
    this.tone(450, 450, 0.24, 'sawtooth', 0.1, 0);
  }

  playBoost() {
    this.tone(320, 960, 0.28, 'sine', 0.22, 0);
    this.tone(640, 1280, 0.22, 'triangle', 0.14, 0.06);
  }

  playClick() {
    this.tone(640, 820, 0.05, 'sine', 0.09, 0);
  }

  playHit() {
    this.tone(1100, 320, 0.08, 'square', 0.12, 0);
  }

  playDamage() {
    this.noiseBurst(0.14, 540, 0.24);
    this.tone(140, 52, 0.16, 'sawtooth', 0.22, 0);
  }

  playCashToss() {
    this.noiseBurst(0.12, 2200, 0.14);
    this.tone(920, 1480, 0.09, 'sine', 0.12, 0.02);
  }

  playSirenPulse() {
    this.tone(640, 920, 0.28, 'sine', 0.075, 0);
    this.tone(920, 620, 0.28, 'sine', 0.07, 0.3);
  }

  playPurchase() {
    this.tone(523.25, 659.25, 0.1, 'triangle', 0.18, 0);
    this.tone(659.25, 1046.5, 0.18, 'sine', 0.2, 0.08);
  }

  setRain(active: boolean) {
    this.rainActive = active;
    if (!this.ctx || !this.sfxGain || this.ctx.state === 'closed') return;
    if (!this.rainGain && active) {
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.6;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = 1400;
      filt.Q.value = 0.6;
      this.rainGain = this.ctx.createGain();
      this.rainGain.gain.value = 0;
      src.connect(filt);
      filt.connect(this.rainGain);
      this.rainGain.connect(this.sfxGain);
      src.start();
      this.rainSrc = src;
    }
    if (this.rainGain && this.ctx.state === 'running') {
      this.rainGain.gain.setTargetAtTime(active && !this.muted ? 0.12 : 0, this.ctx.currentTime, 0.45);
    }
  }

  private tone(f0: number, f1: number, dur: number, type: OscillatorType, vol: number, delay: number) {
    if (!this.isReady() || !this.ctx || !this.sfxGain || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noiseBurst(dur: number, freq: number, vol: number) {
    if (!this.isReady() || !this.ctx || !this.sfxGain || this.muted) return;
    const n = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start();
  }

  private startAmbientLoop() {
    if (this.musicTimer) return;
    const scale = [220, 261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || this.musicVol <= 0.01 || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const note = scale[(this.musicStep * 2 + (this.musicStep % 3)) % scale.length];
      this.musicStep++;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = note * (this.musicStep % 8 === 0 ? 0.5 : 1);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(0.045, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
      osc.connect(g);
      g.connect(this.musicGain);
      osc.start(now);
      osc.stop(now + 0.95);
    }, 620);
  }

  dispose() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.engineOsc?.stop();
    } catch {
      // Oscillator already stopped
    }
    try {
      this.rainSrc?.stop();
    } catch {
      // Source already stopped
    }
    this.engineOsc = null;
    this.engineGain = null;
    this.rainSrc = null;
    this.rainGain = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.musicGain = null;
    this.unlocked = false;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
