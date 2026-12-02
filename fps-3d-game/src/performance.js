import * as THREE from "three";

// ============================================================================
// HARDWARE-ADAPTIVE GPU / CPU / RAM PERFORMANCE GOVERNOR + DYNAMIC RES SCALING
// ============================================================================

export const PERF_PRESETS = {
  potato: {
    label: "Ultra-FPS (Potato)",
    dpr: 0.65,
    minDpr: 0.5,
    maxDpr: 0.75,
    shadows: false,
    shadowType: THREE.BasicShadowMap,
    maxEnemies: 5,
    particleScale: 0.35,
    dustVisible: false,
    radarInterval: 0.14,
    farClip: 185,
  },
  low: {
    label: "Low (High FPS)",
    dpr: 0.8,
    minDpr: 0.55,
    maxDpr: 0.85,
    shadows: false,
    shadowType: THREE.BasicShadowMap,
    maxEnemies: 6,
    particleScale: 0.55,
    dustVisible: false,
    radarInterval: 0.11,
    farClip: 210,
  },
  medium: {
    label: "Medium (Balanced)",
    dpr: 1.0,
    minDpr: 0.65,
    maxDpr: 1.0,
    shadows: true,
    shadowType: THREE.BasicShadowMap,
    maxEnemies: 7,
    particleScale: 0.8,
    dustVisible: true,
    radarInterval: 0.08,
    farClip: 240,
  },
  high: {
    label: "High (Crisp)",
    dpr: Math.min(window.devicePixelRatio || 1, 1.35),
    minDpr: 0.8,
    maxDpr: Math.min(window.devicePixelRatio || 1, 1.4),
    shadows: true,
    shadowType: THREE.PCFSoftShadowMap,
    maxEnemies: 8,
    particleScale: 1.0,
    dustVisible: true,
    radarInterval: 0.066,
    farClip: 260,
  },
};

export function detectHardwareProfile(renderer) {
  const cpuCores = Number(navigator.hardwareConcurrency || 4);
  const ramGb = Number(navigator.deviceMemory || 0); // 0 if hidden by browser

  let gpuName = "WebGL GPU";
  let gpuTier = "medium";
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    if (dbg) {
      gpuName = String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || "WebGL GPU");
    }
    const lower = gpuName.toLowerCase();
    if (/(rtx|rx\s*6\d00|rx\s*7\d00|rx\s*8\d00|rx\s*9\d00|apple\s*m[2-5]|gtx\s*16|gtx\s*10[78]|radeon\s*pro)/i.test(lower)) {
      gpuTier = "high";
    } else if (/(gtx|rx\s*5|arc|iris\s*xe|apple\s*m1|radeon\s*vega|mx[345]50)/i.test(lower)) {
      gpuTier = "medium";
    } else if (/(swiftshader|llvmpipe|software|intel.*uhd|intel.*hd|mali|adreno|angle.*basic)/i.test(lower)) {
      gpuTier = "low";
    }
  } catch { }

  // Combined Hardware Score (GPU + CPU + RAM)
  let recommendedPreset = "medium";
  if (gpuTier === "low" || cpuCores <= 2 || (ramGb > 0 && ramGb <= 4)) {
    recommendedPreset = cpuCores <= 2 ? "potato" : "low";
  } else if (gpuTier === "high" && cpuCores >= 6 && (ramGb === 0 || ramGb >= 8)) {
    recommendedPreset = "high";
  }

  // Short readable GPU label
  const shortGpu = gpuName
    .replace(/^ANGLE\s*\([^,]+,\s*/i, "")
    .replace(/Direct3D11.*$/i, "")
    .replace(/OpenGL.*$/i, "")
    .replace(/\)$/, "")
    .trim()
    .slice(0, 28);

  return {
    gpuName: shortGpu || "WebGL GPU",
    gpuTier,
    cpuCores,
    ramGb: ramGb || null,
    recommendedPreset,
  };
}

export class PerformanceGovernor {
  constructor(renderer, camera, arena, fx) {
    this.renderer = renderer;
    this.camera = camera;
    this.arena = arena;
    this.fx = fx;
    this.hw = detectHardwareProfile(renderer);
    this.modeKey = "auto"; // "auto" | "potato" | "low" | "medium" | "high"
    this.activePresetKey = this.hw.recommendedPreset;
    this.drsEnabled = true;
    this.currentDpr = PERF_PRESETS[this.activePresetKey].dpr;
    this.fps = 60;
    this.frameMs = 16.6;

    this._accumTime = 0;
    this._accumFrames = 0;
    this._drsCooldown = 0;
  }

  get config() {
    return PERF_PRESETS[this.activePresetKey] || PERF_PRESETS.medium;
  }

  applyPreset(key) {
    if (key === "auto") {
      this.modeKey = "auto";
      this.activePresetKey = this.hw.recommendedPreset;
      this.drsEnabled = true;
    } else if (PERF_PRESETS[key]) {
      this.modeKey = key;
      this.activePresetKey = key;
      this.drsEnabled = key === "potato" || key === "low";
    } else {
      this.modeKey = "auto";
      this.activePresetKey = this.hw.recommendedPreset;
      this.drsEnabled = true;
    }

    const cfg = this.config;
    this.currentDpr = cfg.dpr;
    this.renderer.setPixelRatio(this.currentDpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.shadowMap.enabled = cfg.shadows;
    this.renderer.shadowMap.type = cfg.shadowType;

    if (this.arena?.sun) {
      this.arena.sun.castShadow = cfg.shadows;
      if (cfg.shadows) {
        this.renderer.shadowMap.needsUpdate = true;
        this.arena.sun.shadow.needsUpdate = true;
      }
    }
    if (this.arena?.dustPoints) {
      this.arena.dustPoints.visible = cfg.dustVisible;
    }
    if (this.camera) {
      this.camera.far = cfg.farClip;
      this.camera.updateProjectionMatrix();
    }
    if (this.fx?.setParticleScale) {
      this.fx.setParticleScale(cfg.particleScale);
    }

    return this.activePresetKey;
  }

  // Call every frame with rawDt; updates rolling FPS, Frame Time & Dynamic Resolution Scaling
  tick(rawDt) {
    this._accumTime += rawDt;
    this._accumFrames++;
    if (this._drsCooldown > 0) this._drsCooldown -= rawDt;

    if (this._accumTime >= 0.45) {
      this.fps = Math.round(this._accumFrames / this._accumTime);
      this.frameMs = Number(((this._accumTime / Math.max(1, this._accumFrames)) * 1000).toFixed(1));
      this._accumTime = 0;
      this._accumFrames = 0;

      // Dynamic Resolution Scaling (keeps gameplay silky 60+ FPS even during explosions!)
      if (this.drsEnabled && this._drsCooldown <= 0) {
        const cfg = this.config;
        if (this.fps < 50 && this.currentDpr > cfg.minDpr) {
          this.currentDpr = Math.max(cfg.minDpr, Number((this.currentDpr - 0.08).toFixed(2)));
          this.renderer.setPixelRatio(this.currentDpr);
          this.renderer.setSize(window.innerWidth, window.innerHeight, false);
          this._drsCooldown = 1.6;
        } else if (this.fps >= 60 && this.currentDpr < cfg.maxDpr) {
          this.currentDpr = Math.min(cfg.maxDpr, Number((this.currentDpr + 0.05).toFixed(2)));
          this.renderer.setPixelRatio(this.currentDpr);
          this.renderer.setSize(window.innerWidth, window.innerHeight, false);
          this._drsCooldown = 2.4;
        }
      }
      return true;
    }
    return false;
  }

  getTelemetrySummary() {
    const drawCalls = this.renderer.info?.render?.calls ?? 0;
    const tris = this.renderer.info?.render?.triangles ?? 0;
    const heapMb = performance?.memory?.usedJSHeapSize
      ? Math.round(performance.memory.usedJSHeapSize / (1024 * 1024))
      : null;
    return {
      fps: this.fps,
      frameMs: this.frameMs,
      dprPct: Math.round(this.currentDpr * 100),
      drawCalls,
      tris,
      heapMb,
      preset: this.activePresetKey.toUpperCase(),
      hw: this.hw,
    };
  }
}
