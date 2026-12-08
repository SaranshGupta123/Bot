// Procedural WebAudio Sound Engine — Zero external MP3s, instant crisp FX!

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.sirenOsc = null;
    this.sirenGain = null;
    this.muted = false;
  }

  init() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();

    // Shared white noise buffer for gunshots & explosions
    const len = this.ctx.sampleRate * 1.5;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    // Continuous car engine synth
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 55;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 260;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();

    // Continuous police siren synth
    this.sirenOsc = this.ctx.createOscillator();
    this.sirenOsc.type = "triangle";
    this.sirenOsc.frequency.value = 620;
    this.sirenGain = this.ctx.createGain();
    this.sirenGain.gain.value = 0.0;
    this.sirenOsc.connect(this.sirenGain);
    this.sirenGain.connect(this.ctx.destination);
    this.sirenOsc.start();
  }

  updateContinuous(inVehicle, speedKmh, nitroActive, policeProximity) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.engineGain && this.engineOsc) {
      const targetGain = inVehicle ? 0.045 + Math.min(0.06, (speedKmh / 220) * 0.06) : 0.0;
      const targetFreq = inVehicle ? 46 + speedKmh * 0.92 + (nitroActive ? 45 : 0) : 45;
      this.engineGain.gain.setTargetAtTime(targetGain, now, 0.08);
      this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.06);
    }
    if (this.sirenGain && this.sirenOsc) {
      const sGain = policeProximity > 0 ? Math.min(0.05, policeProximity * 0.05) : 0.0;
      const wail = 580 + Math.sin(now * 6.5) * 210;
      this.sirenGain.gain.setTargetAtTime(sGain, now, 0.12);
      this.sirenOsc.frequency.setTargetAtTime(wail, now, 0.05);
    }
  }

  playShot(weaponType) {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    if (weaponType === "pistol") {
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1400, now);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    } else if (weaponType === "rifle") {
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1100, now);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    } else if (weaponType === "shotgun") {
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(900, now);
      gain.gain.setValueAtTime(0.42, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    } else {
      // RPG launch whoosh
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 0.45);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 0.5);

    // Low punch oscillator
    const punch = this.ctx.createOscillator();
    const pGain = this.ctx.createGain();
    punch.type = "triangle";
    punch.frequency.setValueAtTime(weaponType === "shotgun" ? 130 : 180, now);
    punch.frequency.exponentialRampToValueAtTime(36, now + 0.11);
    pGain.gain.setValueAtTime(weaponType === "shotgun" ? 0.34 : 0.18, now);
    pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    punch.connect(pGain);
    pGain.connect(this.ctx.destination);
    punch.start(now);
    punch.stop(now + 0.13);
  }

  playExplosion() {
    if (!this.ctx || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(420, now);
    filter.frequency.exponentialRampToValueAtTime(60, now + 0.9);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + 1.05);
  }

  playHit(kill = false) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(kill ? 980 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(kill ? 1480 : 420, now + 0.06);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  playCash() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [784, 1046, 1318].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.12, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.18);
    });
  }

  playReload() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [320, 540].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(freq, now + i * 0.14);
      g.gain.setValueAtTime(0.06, now + i * 0.14);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.14 + 0.06);
      osc.connect(g);
      g.connect(this.ctx.destination);
      osc.start(now + i * 0.14);
      osc.stop(now + i * 0.14 + 0.07);
    });
  }
}

export const sound = new SoundEngine();
