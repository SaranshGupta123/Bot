// Procedural Realistic Tactical Web Audio Engine (Zero external audio files!)
// Synthesizes layered gunshots (M4A1, Shotgun, AWP Sniper, Glock), reloads,
// metallic headshot dinks, hitmarkers, footsteps, explosions, and pickups.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.volume = 0.75;
    this.noiseBuffer = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(2.0);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  }

  createNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  playShot(weaponId) {
    this.init();
    const now = this.ctx.currentTime;

    // Noise burst (gunpowder crack)
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    // Low-end punch oscillator (chamber thump)
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    if (weaponId === "m4a1") {
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1600, now);
      filter.frequency.exponentialRampToValueAtTime(360, now + 0.14);
      filter.Q.value = 0.8;

      gain.gain.setValueAtTime(0.65, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      osc.type = "triangle";
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.09);
      oscGain.gain.setValueAtTime(0.55, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    } else if (weaponId === "shotgun") {
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(210, now + 0.34);

      gain.gain.setValueAtTime(0.95, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

      osc.type = "sine";
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.24);
      oscGain.gain.setValueAtTime(0.9, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    } else if (weaponId === "awp") {
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(2600, now);
      filter.frequency.exponentialRampToValueAtTime(280, now + 0.45);
      filter.Q.value = 0.6;

      gain.gain.setValueAtTime(1.0, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);

      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.3);
      oscGain.gain.setValueAtTime(0.85, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    } else {
      // Glock pistol snap
      filter.type = "highpass";
      filter.frequency.setValueAtTime(700, now);
      gain.gain.setValueAtTime(0.55, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

      osc.type = "triangle";
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(60, now + 0.07);
      oscGain.gain.setValueAtTime(0.45, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    }

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    osc.connect(oscGain);
    oscGain.connect(this.master);

    noise.start(now);
    noise.stop(now + 0.55);
    osc.start(now);
    osc.stop(now + 0.35);

    // Realistic outdoor compound echo tail + brass shell casing clink on concrete
    const tail = this.ctx.createBufferSource();
    tail.buffer = this.noiseBuffer;
    const tFilt = this.ctx.createBiquadFilter();
    tFilt.type = "lowpass";
    tFilt.frequency.setValueAtTime(weaponId === "awp" ? 720 : 520, now + 0.06);
    const tGain = this.ctx.createGain();
    tGain.gain.setValueAtTime(weaponId === "awp" ? 0.28 : 0.14, now + 0.06);
    tGain.gain.exponentialRampToValueAtTime(0.001, now + (weaponId === "awp" ? 0.72 : 0.34));
    tail.connect(tFilt);
    tFilt.connect(tGain);
    tGain.connect(this.master);
    tail.start(now + 0.05);
    tail.stop(now + 0.75);

    this.playShellClink(now + 0.32 + Math.random() * 0.12);
  }

  playShellClink(atTime) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    const base = 3600 + Math.random() * 750;
    osc.frequency.setValueAtTime(base, atTime);
    osc.frequency.exponentialRampToValueAtTime(base * 0.82, atTime + 0.035);
    g.gain.setValueAtTime(0.038, atTime);
    g.gain.exponentialRampToValueAtTime(0.0005, atTime + 0.04);
    osc.connect(g);
    g.connect(this.master);
    osc.start(atTime);
    osc.stop(atTime + 0.045);
  }

  playLandThud() {
    this.init();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.1);
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playEnemyShot(distance = 18) {
    this.init();
    const now = this.ctx.currentTime;
    const atten = Math.max(0.06, Math.min(0.45, 10 / Math.max(4, distance)));
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(300, now + 0.12);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(atten, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
    noise.stop(now + 0.16);
  }

  playHitmarker(isHeadshot = false) {
    this.init();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (isHeadshot) {
      // Crisp metallic helmet dink!
      osc.type = "sine";
      osc.frequency.setValueAtTime(2300, now);
      osc.frequency.exponentialRampToValueAtTime(1450, now + 0.11);
      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(1150, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.055);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    }

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playReload() {
    this.init();
    const now = this.ctx.currentTime;
    const clicks = [0, 0.35, 0.72];
    const freqs = [480, 720, 960];
    clicks.forEach((offset, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freqs[idx], now + offset);
      osc.frequency.exponentialRampToValueAtTime(freqs[idx] * 0.6, now + offset + 0.05);
      g.gain.setValueAtTime(0.14, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.06);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.07);
    });
  }

  playEmptyClick() {
    this.init();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(1200, now);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playExplosion() {
    this.init();
    const now = this.ctx.currentTime;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(65, now + 0.9);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(1.0, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);

    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = "sine";
    sub.frequency.setValueAtTime(95, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 0.65);
    subGain.gain.setValueAtTime(0.95, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);

    sub.connect(subGain);
    subGain.connect(this.master);

    noise.start(now);
    noise.stop(now + 1.1);
    sub.start(now);
    sub.stop(now + 0.75);
  }

  playFootstep(sprinting = false) {
    this.init();
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = sprinting ? 380 : 260;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(sprinting ? 0.14 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    noise.start(now);
    noise.stop(now + 0.08);
  }

  playPickup() {
    this.init();
    const now = this.ctx.currentTime;
    [520, 780].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      g.gain.setValueAtTime(0.18, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.12);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.14);
    });
  }

  playPlayerHurt() {
    this.init();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.16);
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.2);
  }
}

export const sound = new SoundEngine();
