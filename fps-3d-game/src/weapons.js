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
    hipSpread: 0.013,
    adsSpread: 0.0022,
    recoilPitch: 0.016,
    recoilYaw: 0.0075,
    adsFov: 50,
    range: 120,
    isSniper: false,
    hipPos: new THREE.Vector3(0.23, -0.22, -0.42),
    adsPos: new THREE.Vector3(0, -0.142, -0.31),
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
    hipSpread: 0.066,
    adsSpread: 0.04,
    recoilPitch: 0.066,
    recoilYaw: 0.018,
    adsFov: 58,
    range: 46,
    isSniper: false,
    hipPos: new THREE.Vector3(0.25, -0.235, -0.45),
    adsPos: new THREE.Vector3(0, -0.158, -0.35),
  },
  {
    id: "awp",
    name: "AWP PHANTOM",
    shortName: "AWP",
    auto: false,
    damage: 118,
    headshotMult: 2.5,
    fireRateMs: 1180,
    magSize: 5,
    maxReserve: 30,
    reloadTime: 2.35,
    pellets: 1,
    hipSpread: 0.044,
    adsSpread: 0.0003,
    recoilPitch: 0.092,
    recoilYaw: 0.014,
    adsFov: 19,
    range: 180,
    isSniper: true,
    hipPos: new THREE.Vector3(0.24, -0.23, -0.46),
    adsPos: new THREE.Vector3(0, -0.12, -0.28),
  },
  {
    id: "glock",
    name: "GLOCK-19 TACTICAL",
    shortName: "GLOCK-19",
    auto: false,
    damage: 28,
    headshotMult: 2.1,
    fireRateMs: 170,
    magSize: 15,
    maxReserve: 120,
    reloadTime: 1.25,
    pellets: 1,
    hipSpread: 0.015,
    adsSpread: 0.0038,
    recoilPitch: 0.021,
    recoilYaw: 0.0085,
    adsFov: 56,
    range: 85,
    isSniper: false,
    hipPos: new THREE.Vector3(0.2, -0.21, -0.36),
    adsPos: new THREE.Vector3(0, -0.142, -0.29),
  },
];

// Realistic tactical weapon & operator glove materials
const GUN_MATS = {
  darkMetal: new THREE.MeshPhongMaterial({ color: 0x222832, specular: 0x76889e, shininess: 68 }),
  gunmetal: new THREE.MeshPhongMaterial({ color: 0x3b4453, specular: 0x99abbf, shininess: 82 }),
  chromeSteel: new THREE.MeshPhongMaterial({ color: 0x7b8798, specular: 0xdce6f2, shininess: 110 }),
  polymer: new THREE.MeshPhongMaterial({ color: 0x161a20, specular: 0x343c48, shininess: 22 }),
  oliveAccent: new THREE.MeshPhongMaterial({ color: 0x41523f, specular: 0x5c6d59, shininess: 28 }),
  glove: new THREE.MeshLambertMaterial({ color: 0x22252b }),
  gloveKnuckle: new THREE.MeshPhongMaterial({ color: 0x363b44, specular: 0x555c68, shininess: 35 }),
  sleeve: new THREE.MeshLambertMaterial({ color: 0x2d352e }),
  opticGlass: new THREE.MeshBasicMaterial({ color: 0x1e4e68, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
  redDotGlow: new THREE.MeshBasicMaterial({ color: 0xff2244 }),
  cyanGlow: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
  laserMat: new THREE.LineBasicMaterial({ color: 0x22ff66, transparent: true, opacity: 0.32 }),
  flashCore: new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.96, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
  flashOuter: new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.78, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
};

function createMuzzleFlashStar() {
  const grp = new THREE.Group();
  const plane1 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), GUN_MATS.flashOuter);
  const plane2 = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), GUN_MATS.flashOuter);
  plane2.rotation.z = Math.PI / 4;

  const side1 = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.24), GUN_MATS.flashCore);
  side1.rotation.y = Math.PI / 2;
  side1.position.z = -0.09;

  const side2 = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.24), GUN_MATS.flashCore);
  side2.rotation.x = Math.PI / 2;
  side2.position.z = -0.09;

  grp.add(plane1, plane2, side1, side2);
  grp.visible = false;
  return grp;
}

function addOperatorHands(g, rightPos, leftPos) {
  const { glove, gloveKnuckle, sleeve } = GUN_MATS;
  const makePart = (w, h, d, mat, x, y, z, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    g.add(m);
    return m;
  };

  // Right tactical gloved hand + armored knuckle guard + forearm sleeve
  makePart(0.068, 0.075, 0.085, glove, rightPos.x, rightPos.y, rightPos.z, -0.25, 0, 0);
  makePart(0.072, 0.022, 0.052, gloveKnuckle, rightPos.x, rightPos.y + 0.025, rightPos.z - 0.015, -0.25, 0, 0);
  makePart(0.078, 0.078, 0.28, sleeve, rightPos.x + 0.04, rightPos.y - 0.075, rightPos.z + 0.17, -0.42, 0.22, 0);

  // Left support gloved hand + forearm sleeve
  const leftHand = new THREE.Group();
  leftHand.position.set(leftPos.x, leftPos.y, leftPos.z);
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.064, 0.092), glove);
  const knuck = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.02, 0.055), gloveKnuckle);
  knuck.position.set(-0.015, 0.02, -0.01);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.08, 0.34), sleeve);
  arm.position.set(-0.11, -0.085, 0.18);
  arm.rotation.set(-0.34, -0.45, 0.12);
  leftHand.add(palm, knuck, arm);
  g.add(leftHand);
  return leftHand;
}

function buildWeaponMesh(id) {
  const g = new THREE.Group();
  const { darkMetal, gunmetal, chromeSteel, polymer, oliveAccent, opticGlass, redDotGlow, cyanGlow } = GUN_MATS;

  const box = (w, h, d, mat, x, y, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  const cyl = (rTop, rBot, len, mat, x, y, z, rx = Math.PI / 2, seg = 12) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, len, seg), mat);
    m.position.set(x, y, z);
    m.rotation.x = rx;
    g.add(m);
    return m;
  };

  let movingPart = null;
  let movingRestZ = 0;
  let leftHandRef = null;

  if (id === "m4a1") {
    // Upper & lower receiver
    box(0.066, 0.086, 0.36, darkMetal, 0, 0, 0.01);
    box(0.028, 0.014, 0.34, gunmetal, 0, 0.048, -0.02); // Top Picatinny rail
    // Vented quad-rail handguard
    box(0.056, 0.064, 0.33, polymer, 0, 0.008, -0.32);
    for (let z = -0.2; z >= -0.44; z -= 0.06) {
      box(0.06, 0.014, 0.025, gunmetal, 0, 0.008, z);
    }
    // Suppressor barrel + thermal rings
    cyl(0.019, 0.019, 0.32, darkMetal, 0, 0.014, -0.62);
    cyl(0.021, 0.021, 0.018, gunmetal, 0, 0.014, -0.52);
    cyl(0.021, 0.021, 0.018, gunmetal, 0, 0.014, -0.72);
    // Curved mag + pistol grip + collapsible stock
    const mag = box(0.042, 0.145, 0.068, polymer, 0, -0.105, -0.085);
    mag.rotation.x = 0.18;
    box(0.042, 0.11, 0.05, polymer, 0, -0.09, 0.115).rotation.x = -0.26;
    box(0.05, 0.088, 0.25, polymer, 0, -0.008, 0.29);
    // Side PEQ laser box
    box(0.024, 0.024, 0.085, oliveAccent, 0.038, 0.024, -0.36);
    // EOTech-style holographic optic hood + tinted glass + glowing red dot
    box(0.048, 0.012, 0.075, gunmetal, 0, 0.056, -0.02);
    box(0.007, 0.044, 0.068, darkMetal, -0.022, 0.078, -0.02);
    box(0.007, 0.044, 0.068, darkMetal, 0.022, 0.078, -0.02);
    box(0.048, 0.008, 0.068, darkMetal, 0, 0.1, -0.02);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.036), opticGlass);
    glass.position.set(0, 0.078, -0.02);
    g.add(glass);
    box(0.0045, 0.0045, 0.0045, redDotGlow, 0, 0.078, -0.02);

    // Subtle green tactical laser beam
    const laserGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0.038, 0.024, -0.41),
      new THREE.Vector3(0.01, 0.02, -16),
    ]);
    const laserLine = new THREE.Line(laserGeo, GUN_MATS.laserMat);
    g.add(laserLine);
    g.userData.laserLine = laserLine;

    leftHandRef = addOperatorHands(g, { x: 0.005, y: -0.09, z: 0.115 }, { x: -0.02, y: -0.032, z: -0.32 });
  } else if (id === "shotgun") {
    box(0.07, 0.084, 0.34, darkMetal, 0, 0, 0.02);
    // Side-saddle red shells on receiver
    for (let i = 0; i < 4; i++) {
      cyl(0.009, 0.009, 0.048, new THREE.MeshLambertMaterial({ color: 0xb91c1c }), -0.04, 0.004, -0.06 + i * 0.03, 0, 8);
    }
    cyl(0.02, 0.02, 0.62, gunmetal, 0, 0.024, -0.4);
    cyl(0.017, 0.017, 0.48, darkMetal, 0, -0.016, -0.35);
    // Animated pump forend
    const pump = box(0.066, 0.056, 0.22, oliveAccent, 0, -0.024, -0.34);
    movingPart = pump;
    movingRestZ = -0.34;
    box(0.052, 0.095, 0.29, oliveAccent, 0, -0.035, 0.28).rotation.x = 0.12;
    box(0.008, 0.014, 0.012, cyanGlow, 0, 0.05, -0.68);
    leftHandRef = addOperatorHands(g, { x: 0.005, y: -0.07, z: 0.17 }, { x: -0.02, y: -0.045, z: -0.34 });
  } else if (id === "awp") {
    box(0.072, 0.088, 0.48, oliveAccent, 0, -0.005, 0.02);
    cyl(0.015, 0.022, 0.68, darkMetal, 0, 0.022, -0.5);
    // Multi-baffle muzzle brake
    box(0.038, 0.036, 0.085, gunmetal, 0, 0.022, -0.86);
    box(0.05, 0.092, 0.095, polymer, 0, -0.082, -0.04);
    box(0.054, 0.09, 0.32, oliveAccent, 0, -0.015, 0.35);
    // Telescopic sniper scope + turrets + lens
    cyl(0.024, 0.022, 0.32, darkMetal, 0, 0.09, -0.07);
    cyl(0.032, 0.026, 0.085, gunmetal, 0, 0.09, -0.24);
    cyl(0.01, 0.01, 0.03, chromeSteel, 0, 0.118, -0.06, 0);
    // Animated bolt handle
    const bolt = box(0.052, 0.018, 0.022, chromeSteel, 0.055, 0.022, 0.06);
    movingPart = bolt;
    movingRestZ = 0.06;
    // Folded bipod legs under forend
    cyl(0.007, 0.007, 0.24, darkMetal, -0.038, -0.045, -0.36);
    cyl(0.007, 0.007, 0.24, darkMetal, 0.038, -0.045, -0.36);

    leftHandRef = addOperatorHands(g, { x: 0.005, y: -0.08, z: 0.14 }, { x: -0.02, y: -0.045, z: -0.28 });
  } else {
    // Glock-19 with animated blowback slide
    const slide = box(0.05, 0.05, 0.24, darkMetal, 0, 0.024, -0.04);
    movingPart = slide;
    movingRestZ = -0.04;
    box(0.046, 0.032, 0.22, polymer, 0, -0.016, -0.03);
    box(0.042, 0.12, 0.056, polymer, 0, -0.08, 0.052).rotation.x = -0.24;
    cyl(0.013, 0.013, 0.1, gunmetal, 0, 0.022, -0.2);
    // Underbarrel tactical weapon light
    box(0.03, 0.028, 0.07, gunmetal, 0, -0.036, -0.1);
    box(0.007, 0.01, 0.007, cyanGlow, 0, 0.054, -0.145);
    box(0.006, 0.009, 0.006, cyanGlow, -0.014, 0.053, 0.06);
    box(0.006, 0.009, 0.006, cyanGlow, 0.014, 0.053, 0.06);

    leftHandRef = addOperatorHands(g, { x: 0.008, y: -0.08, z: 0.05 }, { x: -0.018, y: -0.085, z: 0.03 });
  }

  const flashGroup = createMuzzleFlashStar();
  const muzzleZ = id === "awp" ? -0.93 : id === "shotgun" ? -0.74 : id === "m4a1" ? -0.8 : -0.27;
  flashGroup.position.set(0, 0.02, muzzleZ);
  g.add(flashGroup);

  g.userData.flashGroup = flashGroup;
  g.userData.muzzleOffset = new THREE.Vector3(0, 0.02, muzzleZ);
  g.userData.movingPart = movingPart;
  g.userData.movingRestZ = movingRestZ;
  g.userData.leftHandRef = leftHandRef;
  return g;
}

export class WeaponSystem {
  constructor(camera) {
    this.camera = camera;
    this.root = new THREE.Group();
    this.camera.add(this.root);

    // Single shared muzzle flash PointLight (zero shader recompiles)
    this.flashLight = new THREE.PointLight(0xffb84d, 0, 9);
    this.flashLight.position.set(0.18, -0.12, -1.05);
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
    this.mechCycle = 0; // Animates Glock slide blowback, M870 pump, AWP bolt
    this.flashTimer = 0;
    this.bobPhase = 0;
    this.breathPhase = 0;
    this.swayX = 0;
    this.swayY = 0;
    this.strafeTilt = 0;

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
    this.mechCycle = 0;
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
    this.recoilZ = 0.15;
    this.mechCycle = 0;
  }

  addSway(dx, dy) {
    this.swayX = THREE.MathUtils.clamp(this.swayX - dx * 0.00024, -0.034, 0.034);
    this.swayY = THREE.MathUtils.clamp(this.swayY + dy * 0.00024, -0.026, 0.026);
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
    this.recoilZ = Math.min(0.15, this.recoilZ + (def.isSniper ? 0.13 : def.id === "shotgun" ? 0.11 : 0.052));
    this.recoilRotX = Math.min(0.28, this.recoilRotX + (def.isSniper ? 0.22 : 0.088));
    this.mechCycle = 1.0;
    this.flashTimer = 0.048;
    const { flashGroup } = this.current.mesh.userData;
    flashGroup.visible = true;
    flashGroup.rotation.z = Math.random() * Math.PI * 2;
    const sc = def.isSniper ? 1.55 : def.id === "shotgun" ? 1.45 : def.id === "m4a1" ? 0.95 : 0.85;
    flashGroup.scale.setScalar(sc * (0.85 + Math.random() * 0.3));
    this.flashLight.intensity = def.id === "m4a1" ? 6.5 : 10;
  }

  applySkin(skin) {
    if (!skin) return;
    GUN_MATS.darkMetal.color.setHex(skin.primary ?? 0x222832);
    GUN_MATS.darkMetal.emissive.setHex(skin.emissive ?? 0x000000);
    GUN_MATS.gunmetal.color.setHex(skin.accent ?? 0x3b4453);
    GUN_MATS.oliveAccent.color.setHex(skin.accent ?? 0x41523f);
    GUN_MATS.cyanGlow.color.setHex(skin.accent ?? 0x00f0ff);
  }

  getMuzzleWorldPos(outVec = new THREE.Vector3()) {
    const w = this.current;
    outVec.copy(w.mesh.userData.muzzleOffset);
    return w.mesh.localToWorld(outVec);
  }

  update(dt, isMoving, isSprinting, onReloadFinish, strafeInput = 0) {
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

    // Animate moving bolt / slide / shotgun pump
    if (this.mechCycle > 0) {
      const decay = def.id === "glock" ? 12 : def.id === "shotgun" ? 2.6 : 1.7;
      this.mechCycle = Math.max(0, this.mechCycle - dt * decay);
      const mp = w.mesh.userData.movingPart;
      if (mp) {
        const restZ = w.mesh.userData.movingRestZ;
        const pull = Math.sin(this.mechCycle * Math.PI);
        const travel = def.id === "glock" ? 0.048 : def.id === "shotgun" ? 0.11 : 0.08;
        mp.position.z = restZ + pull * travel;
        if (def.id === "shotgun" && w.mesh.userData.leftHandRef) {
          w.mesh.userData.leftHandRef.position.z = -0.34 + pull * travel;
        }
      }
    }

    // Hide laser beam when ADS or reloading
    if (w.mesh.userData.laserLine) {
      w.mesh.userData.laserLine.visible = !this.isAds && !this.isReloading;
    }

    w.mesh.visible = !(this.isAds && def.isSniper);

    const targetFov = this.isAds ? def.adsFov : isSprinting ? 81 : 74;
    if (Math.abs(this.camera.fov - targetFov) > 0.06) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 14));
      this.camera.updateProjectionMatrix();
    }

    // Natural breathing sway + walking/sprint bob
    this.breathPhase += dt * 1.9;
    const breathY = Math.sin(this.breathPhase) * (this.isAds ? 0.0008 : 0.0024);
    const breathX = Math.cos(this.breathPhase * 0.5) * (this.isAds ? 0.0006 : 0.0016);

    const bobSpeed = isSprinting ? 13.2 : isMoving ? 8.8 : 0;
    const bobAmp = this.isAds ? 0.002 : isSprinting ? 0.019 : isMoving ? 0.0095 : 0;
    this.bobPhase += dt * bobSpeed;
    const bobX = isMoving ? Math.cos(this.bobPhase * 0.5) * bobAmp : 0;
    const bobY = isMoving ? Math.abs(Math.sin(this.bobPhase)) * bobAmp : 0;

    this.swayX = THREE.MathUtils.lerp(this.swayX, 0, Math.min(1, dt * 10));
    this.swayY = THREE.MathUtils.lerp(this.swayY, 0, Math.min(1, dt * 10));
    this.recoilZ = THREE.MathUtils.lerp(this.recoilZ, 0, Math.min(1, dt * 14));
    this.recoilRotX = THREE.MathUtils.lerp(this.recoilRotX, 0, Math.min(1, dt * 13));
    this.strafeTilt = THREE.MathUtils.lerp(this.strafeTilt, -strafeInput * (this.isAds ? 0.02 : 0.065), Math.min(1, dt * 9));

    const basePos = this.isAds ? def.adsPos : def.hipPos;
    const targetX = basePos.x + bobX + breathX + this.swayX;
    const targetY =
      basePos.y - bobY + breathY + this.swayY - (this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * 0.17 : 0);
    const targetZ = basePos.z + this.recoilZ;

    w.mesh.position.x = THREE.MathUtils.lerp(w.mesh.position.x, targetX, Math.min(1, dt * 16));
    w.mesh.position.y = THREE.MathUtils.lerp(w.mesh.position.y, targetY, Math.min(1, dt * 16));
    w.mesh.position.z = THREE.MathUtils.lerp(w.mesh.position.z, targetZ, Math.min(1, dt * 18));

    const targetRotX = this.recoilRotX - (this.isReloading ? Math.sin(this.reloadProgress * Math.PI) * 0.65 : 0);
    const targetRotY = isSprinting && !this.isAds ? 0.36 : 0;
    const targetRotZ =
      (this.isReloading ? 0.42 : isSprinting && !this.isAds ? -0.2 : 0) + this.strafeTilt;

    w.mesh.rotation.x = THREE.MathUtils.lerp(w.mesh.rotation.x, targetRotX, Math.min(1, dt * 14));
    w.mesh.rotation.y = THREE.MathUtils.lerp(w.mesh.rotation.y, targetRotY, Math.min(1, dt * 12));
    w.mesh.rotation.z = THREE.MathUtils.lerp(w.mesh.rotation.z, targetRotZ, Math.min(1, dt * 12));
  }
}
