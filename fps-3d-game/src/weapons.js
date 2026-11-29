import * as THREE from "three";

export const WEAPON_DEFS = [
  {
    id: "m4a1",
    name: "M4A1-S TACTICAL",
    shortName: "M4A1-S",
    auto: true,
    damage: 34,
    headshotMult: 2.2,
    fireRateMs: 95,
    magSize: 30,
    maxReserve: 180,
    reloadTime: 1.65,
    pellets: 1,
    hipSpread: 0.014,
    adsSpread: 0.0025,
    recoilPitch: 0.017,
    recoilYaw: 0.008,
    adsFov: 52,
    range: 120,
    isSniper: false,
    hipPos: new THREE.Vector3(0.24, -0.22, -0.42),
    adsPos: new THREE.Vector3(0, -0.145, -0.32),
  },
  {
    id: "shotgun",
    name: "M870 BREACHER",
    shortName: "M870",
    auto: false,
    damage: 19,
    headshotMult: 1.8,
    fireRateMs: 720,
    magSize: 8,
    maxReserve: 48,
    reloadTime: 2.1,
    pellets: 8,
    hipSpread: 0.068,
    adsSpread: 0.042,
    recoilPitch: 0.068,
    recoilYaw: 0.02,
    adsFov: 60,
    range: 46,
    isSniper: false,
    hipPos: new THREE.Vector3(0.26, -0.24, -0.45),
    adsPos: new THREE.Vector3(0, -0.16, -0.36),
  },
  {
    id: "awp",
    name: "AWP PHANTOM",
    shortName: "AWP",
    auto: false,
    damage: 115,
    headshotMult: 2.5,
    fireRateMs: 1180,
    magSize: 5,
    maxReserve: 30,
    reloadTime: 2.35,
    pellets: 1,
    hipSpread: 0.045,
    adsSpread: 0.0004,
    recoilPitch: 0.095,
    recoilYaw: 0.015,
    adsFov: 20,
    range: 180,
    isSniper: true,
    hipPos: new THREE.Vector3(0.25, -0.23, -0.46),
    adsPos: new THREE.Vector3(0, -0.12, -0.28),
  },
  {
    id: "glock",
    name: "GLOCK-19 TACTICAL",
    shortName: "GLOCK-19",
    auto: false,
    damage: 28,
    headshotMult: 2.1,
    fireRateMs: 175,
    magSize: 15,
    maxReserve: 120,
    reloadTime: 1.25,
    pellets: 1,
    hipSpread: 0.016,
    adsSpread: 0.004,
    recoilPitch: 0.022,
    recoilYaw: 0.009,
    adsFov: 58,
    range: 85,
    isSniper: false,
    hipPos: new THREE.Vector3(0.2, -0.21, -0.36),
    adsPos: new THREE.Vector3(0, -0.145, -0.3),
  },
];

// Shared gun materials (Lambert + subtle Phong sheen — fast and crisp)
const GUN_MATS = {
  darkMetal: new THREE.MeshPhongMaterial({ color: 0x262d38, specular: 0x556677, shininess: 48 }),
  gunmetal: new THREE.MeshPhongMaterial({ color: 0x414b5a, specular: 0x778899, shininess: 65 }),
  polymer: new THREE.MeshLambertMaterial({ color: 0x191d24 }),
  oliveAccent: new THREE.MeshLambertMaterial({ color: 0x465843 }),
  redDotGlow: new THREE.MeshBasicMaterial({ color: 0xff2244 }),
  cyanGlow: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
  flash: new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.92 }),
};

const FLASH_GEO = new THREE.OctahedronGeometry(0.07, 0);

function buildWeaponMesh(id) {
  const g = new THREE.Group();
  const { darkMetal, gunmetal, polymer, oliveAccent, redDotGlow, cyanGlow } = GUN_MATS;

  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const cyl = (rTop, rBot, len, mat, x, y, z, rx = Math.PI / 2) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, 8), mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    g.add(m);
    return m;
  };

  if (id === "m4a1") {
    box(0.068, 0.088, 0.38, darkMetal, 0, 0, 0);
    box(0.056, 0.064, 0.32, polymer, 0, 0.008, -0.32);
    cyl(0.018, 0.018, 0.28, gunmetal, 0, 0.015, -0.58);
    box(0.044, 0.14, 0.068, polymer, 0, -0.1, -0.08).rotation.x = 0.16;
    box(0.044, 0.11, 0.052, polymer, 0, -0.09, 0.12).rotation.x = -0.25;
    box(0.052, 0.085, 0.24, polymer, 0, -0.01, 0.28);
    box(0.048, 0.042, 0.075, gunmetal, 0, 0.065, -0.02);
    box(0.006, 0.006, 0.006, redDotGlow, 0, 0.068, -0.02);
  } else if (id === "shotgun") {
    box(0.072, 0.085, 0.34, darkMetal, 0, 0, 0.02);
    cyl(0.02, 0.02, 0.56, gunmetal, 0, 0.022, -0.38);
    cyl(0.017, 0.017, 0.44, darkMetal, 0, -0.016, -0.33);
    box(0.064, 0.055, 0.22, oliveAccent, 0, -0.024, -0.32);
    box(0.054, 0.095, 0.28, oliveAccent, 0, -0.035, 0.28).rotation.x = 0.12;
    box(0.008, 0.014, 0.012, cyanGlow, 0, 0.048, -0.63);
  } else if (id === "awp") {
    box(0.074, 0.09, 0.46, oliveAccent, 0, -0.005, 0.02);
    cyl(0.016, 0.022, 0.64, darkMetal, 0, 0.022, -0.48);
    box(0.036, 0.036, 0.07, gunmetal, 0, 0.022, -0.82);
    box(0.05, 0.09, 0.09, polymer, 0, -0.08, -0.04);
    box(0.055, 0.09, 0.3, oliveAccent, 0, -0.015, 0.34);
    cyl(0.026, 0.022, 0.28, darkMetal, 0, 0.088, -0.06);
    cyl(0.031, 0.027, 0.07, gunmetal, 0, 0.088, -0.2);
    box(0.014, 0.03, 0.025, gunmetal, 0.048, 0.02, 0.05);
  } else {
    box(0.052, 0.056, 0.24, darkMetal, 0, 0.02, -0.04);
    box(0.046, 0.034, 0.22, polymer, 0, -0.018, -0.03);
    box(0.044, 0.12, 0.058, polymer, 0, -0.08, 0.05).rotation.x = -0.24;
    cyl(0.013, 0.013, 0.09, gunmetal, 0, 0.02, -0.19);
    box(0.007, 0.01, 0.007, cyanGlow, 0, 0.054, -0.14);
  }

  const flashGroup = new THREE.Group();
  const f1 = new THREE.Mesh(FLASH_GEO, GUN_MATS.flash);
  f1.scale.set(1, 1, 2.2);
  flashGroup.add(f1);
  const muzzleZ = id === "awp" ? -0.88 : id === "shotgun" ? -0.68 : id === "m4a1" ? -0.74 : -0.25;
  flashGroup.position.set(0, 0.02, muzzleZ);
  flashGroup.visible = false;
  g.add(flashGroup);

  g.userData.flashGroup = flashGroup;
  g.userData.muzzleOffset = new THREE.Vector3(0, 0.02, muzzleZ);
  return g;
}

export class WeaponSystem {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    // Single shared muzzle flash light (instead of 4 separate PointLights!)
    this.flashLight = new THREE.PointLight(0xffb84d, 0, 7);
    this.flashLight.position.set(0.2, -0.15, -1.0);
    this.root.add(this.flashLight);

    this.weapons = WEAPON_DEFS.map((def) => {
      const mesh = buildWeaponMesh(def.id);
      mesh.visible = false;
      this.root.add(mesh);
      return {
        def,
        mesh,
        mag: def.magSize,
        reserve: def.maxReserve,
      };
    });

    this.currentIndex = 0;
    this.isAds = false;
    this.isReloading = false;
    this.reloadProgress = 0;
    this.lastFireTime = 0;
    this.recoilZ = 0;
    this.recoilRotX = 0;
    this.flashTimer = 0;
    this.bobPhase = 0;
    this.swayX = 0;
    this.swayY = 0;

    this.selectWeapon(0);
  }

  get current() {
    return this.weapons[this.currentIndex];
  }

  resetAll() {
    for (const w of this.weapons) {
      w.mag = w.def.magSize;
      w.reserve = w.def.maxReserve;
    }
    this.isReloading = false;
    this.reloadProgress = 0;
    this.isAds = false;
    this.selectWeapon(0);
  }

  refillAmmo() {
    for (const w of this.weapons) {
      w.reserve = Math.min(w.def.maxReserve + w.def.magSize, w.reserve + w.def.magSize * 2);
    }
  }

  selectWeapon(index) {
    if (index < 0 || index >= this.weapons.length) return;
    if (this.isReloading) {
      this.isReloading = false;
      this.reloadProgress = 0;
    }
    this.weapons.forEach((w, i) => {
      w.mesh.visible = i === index;
    });
    this.currentIndex = index;
    this.recoilZ = 0.14;
  }

  addSway(dx, dy) {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00022, -0.03, 0.03);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00022, -0.025, 0.025);
  }

  startReload(onSound) {
    const w = this.current;
    if (this.isReloading || w.mag >= w.def.magSize || w.reserve <= 0) return false;
    this.isReloading = true;
    this.reloadProgress = 0;
    this.isAds = false;
    onSound?.();
    return true;
  }

  triggerRecoil() {
    const def = this.current.def;
    this.recoilZ = Math.min(0.14, this.recoilZ + (def.isSniper ? 0.12 : def.id === "shotgun" ? 0.1 : 0.055));
    this.recoilRotX = Math.min(0.28, this.recoilRotX + (def.isSniper ? 0.22 : 0.09));
    this.flashTimer = 0.045;
    const { flashGroup } = this.current.mesh.userData;
    flashGroup.visible = true;
    flashGroup.rotation.z = Math.random() * Math.PI * 2;
    this.flashLight.intensity = 8;
  }

  getMuzzleWorldPos(outVec = new THREE.Vector3()) {
    const w = this.current;
    outVec.copy(w.mesh.userData.muzzleOffset);
    return w.mesh.localToWorld(outVec);
  }

  update(dt, isMoving, isSprinting, onReloadFinish) {
    const w = this.current;
    const def = w.def;

    if (this.isReloading) {
      this.reloadProgress += dt / def.reloadTime;
      if (this.reloadProgress >= 1) {
        const needed = def.magSize - w.mag;
        const take = Math.min(needed, w.reserve);
        w.mag += take;
        w.reserve -= take;
        this.isReloading = false;
        this.reloadProgress = 0;
        onReloadFinish?.();
      }
    }

    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        w.mesh.userData.flashGroup.visible = false;
        this.flashLight.intensity = 0;
      }
    }

    w.mesh.visible = !(this.isAds && def.isSniper);

    const targetFov = this.isAds ? def.adsFov : isSprinting ? 80 : 74;
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 14));
      this.camera.updateProjectionMatrix();
    }

    const bobSpeed = isSprinting ? 13 : isMoving ? 8.5 : 1.8;
    const bobAmp = this.isAds ? 0.002 : isSprinting ? 0.018 : isMoving ? 0.009 : 0.002;
    this.bobPhase += dt * bobSpeed;
    const bobX = Math.cos(this.bobPhase * 0.5) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp;

    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 10));
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 10));
    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, Math.min(1, dt * 15));
    this.recoilRotX = THREE.MathUtils.lerp(this.recoilRotX, 0, Math.min(1, dt * 14));

    const basePos = this.isAds ? def.adsPos : def.hipPos;
    const targetX = basePos.x + bobX + this.swayX;
    const targetY = basePos.y - bobY + this.swayY - (this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * 0.16 : 0);
    const targetZ = basePos.z + this.recoilZ;

    w.mesh.position.x = THREE.MathUtils.lerp(w.mesh.position.x, targetX, Math.min(1, dt * 16));
    w.mesh.position.y = THREE.MathUtils.lerp(w.mesh.position.y, targetY, Math.min(1, dt * 16));
    w.mesh.position.z = THREE.MathUtils.lerp(w.mesh.position.z, targetZ, Math.min(1, dt * 18));

    const targetRotX = this.recoilRotX - (this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * 0.65 : 0);
    const targetRotY = isSprinting && !this.isAds ? 0.35 : 0;
    const targetRotZ = this.isReloading ? 0.4 : isSprinting && !this.isAds ? -0.18 : 0;

    w.mesh.rotation.x = THREE.MathUtils.lerp(w.mesh.rotation.x, targetRotX, Math.min(1, dt * 14));
    w.mesh.rotation.y = THREE.MathUtils.lerp(w.mesh.rotation.y, targetRotY, Math.min(1, dt * 12));
    w.mesh.rotation.z = THREE.MathUtils.lerp(w.mesh.rotation.z, targetRotZ, Math.min(1, dt * 12));
  }
}
