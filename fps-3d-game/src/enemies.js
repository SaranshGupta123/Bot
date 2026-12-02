import * as THREE from "three";

export const ENEMY_TYPES = {
  trooper: {
    name: "STRIKER TROOPER",
    hp: 100,
    speed: 4.1,
    damage: 9,
    fireRate: 0.72,
    range: 34,
    preferredDist: 14,
    score: 150,
    scale: 1.0,
    armorColor: 0x35404f,
    visorColor: 0xff3355,
  },
  breacher: {
    name: "SHADOW BREACHER",
    hp: 85,
    speed: 6.3,
    damage: 13,
    fireRate: 0.52,
    range: 22,
    preferredDist: 5.5,
    score: 200,
    scale: 0.96,
    armorColor: 0x4f2c33,
    visorColor: 0xff9900,
  },
  marksman: {
    name: "GHOST MARKSMAN",
    hp: 90,
    speed: 3.5,
    damage: 22,
    fireRate: 1.55,
    range: 56,
    preferredDist: 28,
    score: 260,
    scale: 0.98,
    armorColor: 0x263a47,
    visorColor: 0x00f0ff,
  },
  juggernaut: {
    name: "HEAVY JUGGERNAUT",
    hp: 310,
    speed: 2.7,
    damage: 15,
    fireRate: 0.36,
    range: 32,
    preferredDist: 11,
    score: 500,
    scale: 1.24,
    armorColor: 0x1e222a,
    visorColor: 0xff1133,
  },
  // Minecraft Survival Mobs
  zombie: {
    name: "VOXEL ZOMBIE",
    hp: 95,
    speed: 4.3,
    damage: 14,
    fireRate: 0.9,
    range: 2.5,
    preferredDist: 1.4,
    score: 140,
    scale: 1.0,
    meleeOnly: true,
    armorColor: 0x2d6a4f,
    visorColor: 0x95d5b2,
  },
  creeper: {
    name: "VOXEL CREEPER",
    hp: 75,
    speed: 5.1,
    damage: 42,
    fireRate: 1.2,
    range: 2.8,
    preferredDist: 1.2,
    score: 240,
    scale: 0.95,
    meleeOnly: true,
    exploder: true,
    armorColor: 0x40916c,
    visorColor: 0x0b1a10,
  },
};

const ELEMENT_COLORS = {
  pyro: 0xff5722,
  hydro: 0x00b4ff,
  electro: 0xb366ff,
  cryo: 0x7dd3fc,
  anemo: 0x34d399,
};

// Shared anatomical tactical soldier geometries (ZERO per-enemy geometry allocations!)
const SHARED_GEO = {
  legUpper: new THREE.CylinderGeometry(0.11, 0.095, 0.44, 8),
  legBoot: new THREE.BoxGeometry(0.18, 0.36, 0.26),
  pelvis: new THREE.BoxGeometry(0.5, 0.18, 0.28),
  torso: new THREE.BoxGeometry(0.56, 0.62, 0.3),
  vest: new THREE.BoxGeometry(0.52, 0.44, 0.36),
  pouch: new THREE.BoxGeometry(0.12, 0.15, 0.08),
  backpack: new THREE.BoxGeometry(0.38, 0.44, 0.18),
  shoulder: new THREE.SphereGeometry(0.13, 8, 6),
  arm: new THREE.CylinderGeometry(0.085, 0.075, 0.54, 8),
  rifleBody: new THREE.BoxGeometry(0.07, 0.11, 0.68),
  rifleBarrel: new THREE.CylinderGeometry(0.018, 0.018, 0.36, 6),
  muzzle: new THREE.OctahedronGeometry(0.12, 0),
  neck: new THREE.CylinderGeometry(0.085, 0.095, 0.12, 8),
  helmet: new THREE.SphereGeometry(0.21, 10, 8),
  nvg: new THREE.BoxGeometry(0.12, 0.06, 0.09),
  visor: new THREE.BoxGeometry(0.28, 0.085, 0.08),
  hpBg: new THREE.PlaneGeometry(0.95, 0.11),
  hpFill: new THREE.PlaneGeometry(0.91, 0.075),
  blobShadow: new THREE.CircleGeometry(0.58, 12),
  auraRing: new THREE.TorusGeometry(0.42, 0.045, 6, 16),
};

const SHARED_MAT = {
  darkCloth: new THREE.MeshLambertMaterial({ color: 0x1b2028 }),
  boots: new THREE.MeshPhongMaterial({ color: 0x14171c, specular: 0x3a404c, shininess: 24 }),
  vest: new THREE.MeshPhongMaterial({ color: 0x252a33, specular: 0x454e5c, shininess: 30 }),
  gunMetal: new THREE.MeshPhongMaterial({ color: 0x1d222b, specular: 0x6b7b92, shininess: 60 }),
  muzzle: new THREE.MeshBasicMaterial({ color: 0xffc857 }),
  hpBg: new THREE.MeshBasicMaterial({ color: 0x090d14, side: THREE.DoubleSide }),
  hpFillRed: new THREE.MeshBasicMaterial({ color: 0xff3355, side: THREE.DoubleSide }),
  hpFillBlue: new THREE.MeshBasicMaterial({ color: 0x00e5ff, side: THREE.DoubleSide }),
  hitFlash: new THREE.MeshBasicMaterial({ color: 0xff5566 }),
  frozenMat: new THREE.MeshPhongMaterial({ color: 0x7dd3fc, emissive: 0x1d6a96, specular: 0xffffff, shininess: 90 }),
  allyArmor: new THREE.MeshPhongMaterial({ color: 0x1b4b7a, specular: 0x6ec6ff, shininess: 42 }),
  allyVisor: new THREE.MeshBasicMaterial({ color: 0x00f0ff }),
  blobShadow: new THREE.MeshBasicMaterial({
    color: 0x05070a,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  }),
  armorByType: {},
  visorByType: {},
  auraByElem: {},
};

for (const [k, def] of Object.entries(ENEMY_TYPES)) {
  SHARED_MAT.armorByType[k] = new THREE.MeshPhongMaterial({
    color: def.armorColor,
    specular: 0x5c6878,
    shininess: 36,
  });
  SHARED_MAT.visorByType[k] = new THREE.MeshBasicMaterial({ color: def.visorColor });
}

for (const [el, col] of Object.entries(ELEMENT_COLORS)) {
  SHARED_MAT.auraByElem[el] = new THREE.MeshBasicMaterial({ color: col });
}

const _toTarget = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _headPos = new THREE.Vector3();
const _targetEye = new THREE.Vector3();

let unitUidCounter = 1;

export class EnemyUnit {
  constructor(typeKey, position, diffMult, scene, options = {}) {
    const def = ENEMY_TYPES[typeKey] || ENEMY_TYPES.trooper;
    this.uid = unitUidCounter++;
    this.typeKey = typeKey;
    this.def = def;
    this.team = options.team || "red"; // "red" | "blue" | "ffa"
    this.displayName = options.displayName || def.name;
    this.maxHp = Math.round(def.hp * (diffMult?.hp || 1));
    this.hp = this.maxHp;
    this.speed = def.speed * (diffMult?.speed || 1);
    this.damage = Math.round(def.damage * (diffMult?.damage || 1));
    this.fireCooldown = 0.65 + Math.random() * 0.7;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.strafeTimer = 1.5 + Math.random() * 2;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.losTimer = Math.random() * 0.16;
    this.cachedCanSee = false;
    this.alive = true;
    this.deathTimer = 0;
    this.deathRoll = (Math.random() - 0.5) * 0.65;
    this.hitFlashTimer = 0;
    this.flinchPitch = 0;

    // Genshin & Valorant Status Effects
    this.element = null;
    this.elementTimer = 0;
    this.frozenTimer = 0;
    this.blindTimer = 0;
    this.armorShredTimer = 0;
    this.botKills = 0;

    this.root = new THREE.Group();
    this.root.position.copy(position);
    this.root.scale.setScalar(def.scale);
    scene.add(this.root);

    this.baseArmorMat =
      this.team === "blue"
        ? SHARED_MAT.allyArmor
        : SHARED_MAT.armorByType[typeKey] || SHARED_MAT.armorByType.trooper;
    const visorMat =
      this.team === "blue"
        ? SHARED_MAT.allyVisor
        : SHARED_MAT.visorByType[typeKey] || SHARED_MAT.visorByType.trooper;

    this.hitMeshes = [];
    this.armorMeshes = [];

    const registerPart = (mesh, hitbox, isArmor = false) => {
      mesh.userData = { type: "enemy", enemy: this, hitbox };
      this.hitMeshes.push(mesh);
      if (isArmor) this.armorMeshes.push(mesh);
      return mesh;
    };

    // Grounded contact shadow
    this.blobShadow = new THREE.Mesh(SHARED_GEO.blobShadow, SHARED_MAT.blobShadow);
    this.blobShadow.rotation.x = -Math.PI / 2;
    this.blobShadow.position.y = 0.025;
    this.root.add(this.blobShadow);

    // Articulated Left & Right Legs
    this.leftLeg = new THREE.Group();
    this.leftLeg.position.set(-0.15, 0.78, 0);
    const lThigh = registerPart(new THREE.Mesh(SHARED_GEO.legUpper, SHARED_MAT.darkCloth), "body");
    lThigh.position.y = -0.22;
    const lBoot = registerPart(new THREE.Mesh(SHARED_GEO.legBoot, SHARED_MAT.boots), "body");
    lBoot.position.set(0, -0.58, 0.03);
    this.leftLeg.add(lThigh, lBoot);
    this.root.add(this.leftLeg);

    this.rightLeg = new THREE.Group();
    this.rightLeg.position.set(0.15, 0.78, 0);
    const rThigh = registerPart(new THREE.Mesh(SHARED_GEO.legUpper, SHARED_MAT.darkCloth), "body");
    rThigh.position.y = -0.22;
    const rBoot = registerPart(new THREE.Mesh(SHARED_GEO.legBoot, SHARED_MAT.boots), "body");
    rBoot.position.set(0, -0.58, 0.03);
    this.rightLeg.add(rThigh, rBoot);
    this.root.add(this.rightLeg);

    // Upper body pivot
    this.upperBody = new THREE.Group();
    this.upperBody.position.set(0, 0.82, 0);
    this.root.add(this.upperBody);

    const pelvis = registerPart(new THREE.Mesh(SHARED_GEO.pelvis, SHARED_MAT.vest), "body");
    pelvis.position.y = 0.02;
    this.upperBody.add(pelvis);

    const torso = registerPart(new THREE.Mesh(SHARED_GEO.torso, this.baseArmorMat), "body", true);
    torso.position.y = 0.36;
    this.upperBody.add(torso);

    const vest = new THREE.Mesh(SHARED_GEO.vest, SHARED_MAT.vest);
    vest.position.set(0, 0.38, 0.02);
    this.upperBody.add(vest);

    if (!def.meleeOnly) {
      for (let px = -0.15; px <= 0.16; px += 0.15) {
        const p = new THREE.Mesh(SHARED_GEO.pouch, SHARED_MAT.darkCloth);
        p.position.set(px, 0.3, 0.2);
        this.upperBody.add(p);
      }
      const pack = new THREE.Mesh(SHARED_GEO.backpack, SHARED_MAT.vest);
      pack.position.set(0, 0.38, -0.22);
      this.upperBody.add(pack);
    }

    const lSh = new THREE.Mesh(SHARED_GEO.shoulder, this.baseArmorMat);
    lSh.position.set(-0.34, 0.56, 0);
    const rSh = new THREE.Mesh(SHARED_GEO.shoulder, this.baseArmorMat);
    rSh.position.set(0.34, 0.56, 0);
    this.armorMeshes.push(lSh, rSh);
    this.upperBody.add(lSh, rSh);

    const leftArm = registerPart(new THREE.Mesh(SHARED_GEO.arm, this.baseArmorMat), "body", true);
    leftArm.position.set(-0.32, 0.35, 0.14);
    leftArm.rotation.set(def.meleeOnly ? -1.4 : -0.68, 0, -0.24);
    this.upperBody.add(leftArm);

    const rightArm = registerPart(new THREE.Mesh(SHARED_GEO.arm, this.baseArmorMat), "body", true);
    rightArm.position.set(0.34, 0.35, 0.16);
    rightArm.rotation.set(def.meleeOnly ? -1.4 : -0.92, 0, 0.12);
    this.upperBody.add(rightArm);

    // Rifle + Muzzle Flash (for armed units)
    if (!def.meleeOnly) {
      const rifle = new THREE.Mesh(SHARED_GEO.rifleBody, SHARED_MAT.gunMetal);
      rifle.position.set(0.24, 0.36, 0.44);
      const barrel = new THREE.Mesh(SHARED_GEO.rifleBarrel, SHARED_MAT.gunMetal);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0.24, 0.38, 0.88);
      this.upperBody.add(rifle, barrel);
    }

    this.muzzleFlash = new THREE.Mesh(SHARED_GEO.muzzle, SHARED_MAT.muzzle);
    this.muzzleFlash.position.set(0.24, 0.38, 1.08);
    this.muzzleFlash.visible = false;
    this.upperBody.add(this.muzzleFlash);
    this.muzzleTimer = 0;

    // Head + Helmet + Visor (HEADSHOT HITBOX)
    const neck = new THREE.Mesh(SHARED_GEO.neck, SHARED_MAT.darkCloth);
    neck.position.set(0, 0.72, 0);
    this.upperBody.add(neck);

    const head = registerPart(new THREE.Mesh(SHARED_GEO.helmet, this.baseArmorMat), "head", true);
    head.position.set(0, 0.88, 0);
    head.scale.set(1.0, 1.06, 1.08);
    this.upperBody.add(head);

    if (!def.meleeOnly) {
      const nvg = new THREE.Mesh(SHARED_GEO.nvg, SHARED_MAT.gunMetal);
      nvg.position.set(0, 1.03, 0.15);
      this.upperBody.add(nvg);
    }

    const visor = registerPart(new THREE.Mesh(SHARED_GEO.visor, visorMat), "head");
    visor.position.set(0, 0.88, 0.175);
    this.upperBody.add(visor);

    // Genshin Elemental Aura Ring (hidden unless infused!)
    this.auraRing = new THREE.Mesh(SHARED_GEO.auraRing, SHARED_MAT.auraByElem.pyro);
    this.auraRing.rotation.x = Math.PI / 2;
    this.auraRing.position.set(0, 2.02, 0);
    this.auraRing.visible = false;
    this.root.add(this.auraRing);

    // Floating Health Bar
    this.hpBarGroup = new THREE.Group();
    const bg = new THREE.Mesh(SHARED_GEO.hpBg, SHARED_MAT.hpBg);
    this.hpBarFill = new THREE.Mesh(
      SHARED_GEO.hpFill,
      this.team === "blue" ? SHARED_MAT.hpFillBlue : SHARED_MAT.hpFillRed,
    );
    this.hpBarFill.position.z = 0.005;
    this.hpBarGroup.add(bg, this.hpBarFill);
    this.hpBarGroup.visible = this.team === "blue";
    this.hpBarGroup.position.set(0, 2.24, 0);
    this.root.add(this.hpBarGroup);
  }

  setElementalAura(elemId, duration = 7.0) {
    this.element = elemId;
    this.elementTimer = elemId ? duration : 0;
    if (elemId && SHARED_MAT.auraByElem[elemId]) {
      this.auraRing.material = SHARED_MAT.auraByElem[elemId];
      this.auraRing.visible = true;
    } else {
      this.auraRing.visible = false;
    }
  }

  freeze(duration = 3.0) {
    this.frozenTimer = Math.max(this.frozenTimer, duration);
    for (let i = 0; i < this.armorMeshes.length; i++) {
      this.armorMeshes[i].material = SHARED_MAT.frozenMat;
    }
  }

  blind(duration = 3.2) {
    this.blindTimer = Math.max(this.blindTimer, duration);
  }

  getMuzzleWorldPos(targetVec) {
    targetVec.set(0.24, 0.38, 1.08);
    return this.upperBody.localToWorld(targetVec);
  }

  takeDamage(amount) {
    if (!this.alive) return false;
    const mult = this.armorShredTimer > 0 ? 1.35 : 1.0;
    this.hp -= Math.round(amount * mult);
    this.hitFlashTimer = 0.08;
    this.flinchPitch = -0.26;
    for (let i = 0; i < this.armorMeshes.length; i++) {
      this.armorMeshes[i].material = SHARED_MAT.hitFlash;
    }

    this.hpBarGroup.visible = true;
    const ratio = Math.max(0, this.hp / this.maxHp);
    this.hpBarFill.scale.x = Math.max(0.001, ratio);
    this.hpBarFill.position.x = -(1 - ratio) * 0.455;

    if (this.hp <= 0) {
      this.alive = false;
      this.hpBarGroup.visible = false;
      this.muzzleFlash.visible = false;
      this.blobShadow.visible = false;
      this.auraRing.visible = false;
      for (let i = 0; i < this.armorMeshes.length; i++) {
        this.armorMeshes[i].material = this.baseArmorMat;
      }
      return true;
    }
    return false;
  }

  _pickTarget(playerPos, playerAlive, allUnits) {
    const pos = this.root.position;
    let bestTarget = null; // { isPlayer, unit, pos, distSq }
    let bestDistSq = Infinity;

    // Can this unit target the player? (All non-blue units can if player is alive)
    if (this.team !== "blue" && playerAlive) {
      const dSq = pos.distanceToSquared(playerPos);
      bestTarget = { isPlayer: true, unit: null, pos: playerPos, distSq: dSq };
      bestDistSq = dSq;
    }

    // Check other AI units (for TDM Blue vs Red, or FFA everyone vs everyone)
    if (allUnits && allUnits.length > 1) {
      for (let i = 0; i < allUnits.length; i++) {
        const other = allUnits[i];
        if (!other.alive || other === this) continue;
        const hostile =
          this.team === "ffa"
            ? true
            : this.team === "blue"
              ? other.team !== "blue"
              : other.team === "blue";
        if (!hostile) continue;
        const dSq = pos.distanceToSquared(other.root.position);
        if (dSq < bestDistSq) {
          bestDistSq = dSq;
          bestTarget = { isPlayer: false, unit: other, pos: other.root.position, distSq: dSq };
        }
      }
    }
    return bestTarget;
  }

  update(dt, playerPos, cameraPos, colliders, hasLineOfSight, onFire, opts = {}) {
    const { playerAlive = true, allUnits = null, smokeZones = null, onCreeperExplode = null } = opts;

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        const mat = this.frozenTimer > 0 ? SHARED_MAT.frozenMat : this.baseArmorMat;
        for (let i = 0; i < this.armorMeshes.length; i++) {
          this.armorMeshes[i].material = mat;
        }
      }
    }

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleFlash.visible = false;
    }

    if (this.elementTimer > 0) {
      this.elementTimer -= dt;
      this.auraRing.rotation.z += dt * 3.5;
      if (this.elementTimer <= 0) {
        this.element = null;
        this.auraRing.visible = false;
      }
    }

    if (this.armorShredTimer > 0) this.armorShredTimer -= dt;

    if (!this.alive) {
      this.deathTimer += dt;
      this.root.rotation.x = THREE.MathUtils.lerp(this.root.rotation.x, -Math.PI / 2, Math.min(1, dt * 8.5));
      this.root.rotation.z = THREE.MathUtils.lerp(this.root.rotation.z, this.deathRoll, Math.min(1, dt * 6));
      this.root.position.y = THREE.MathUtils.lerp(this.root.position.y, 0.2, Math.min(1, dt * 7.5));
      return this.deathTimer < 2.2;
    }

    if (this.hpBarGroup.visible) {
      this.hpBarGroup.lookAt(cameraPos);
    }

    // Frozen solid (Cryo + Hydro Genshin Reaction!)
    if (this.frozenTimer > 0) {
      this.frozenTimer -= dt;
      if (this.frozenTimer <= 0) {
        for (let i = 0; i < this.armorMeshes.length; i++) {
          this.armorMeshes[i].material = this.baseArmorMat;
        }
      }
      return true;
    }

    // Blinded by Valorant Flash!
    if (this.blindTimer > 0) {
      this.blindTimer -= dt;
      this.root.rotation.y += dt * 2.4;
      return true;
    }

    this.flinchPitch = THREE.MathUtils.lerp(this.flinchPitch, 0, Math.min(1, dt * 10));
    this.upperBody.rotation.x = this.flinchPitch;

    const target = this._pickTarget(playerPos, playerAlive, allUnits);
    if (!target) return true;

    const pos = this.root.position;
    _toTarget.set(target.pos.x - pos.x, 0, target.pos.z - pos.z);
    const dist = _toTarget.length();
    if (dist > 0.01) _toTarget.divideScalar(dist);

    // Creeper self-detonation in Minecraft mode!
    if (this.def.exploder && dist < 2.35 && target.isPlayer && onCreeperExplode) {
      this.alive = false;
      this.hpBarGroup.visible = false;
      this.blobShadow.visible = false;
      onCreeperExplode(this);
      return false;
    }

    const targetYaw = Math.atan2(_toTarget.x, _toTarget.z);
    let diff = targetYaw - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 7.5);

    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir *= -1;
      this.strafeTimer = 1.4 + Math.random() * 2.2;
    }

    this.losTimer -= dt;
    if (this.losTimer <= 0) {
      this.losTimer = 0.16;
      if (dist <= this.def.range) {
        _headPos.set(pos.x, pos.y + 1.65 * this.def.scale, pos.z);
        if (target.isPlayer) {
          _targetEye.copy(cameraPos);
        } else {
          _targetEye.set(target.pos.x, target.pos.y + 1.6, target.pos.z);
        }
        let blockedBySmoke = false;
        if (smokeZones && smokeZones.length > 0) {
          for (let s = 0; s < smokeZones.length; s++) {
            const sm = smokeZones[s];
            const midX = (_headPos.x + _targetEye.x) * 0.5;
            const midZ = (_headPos.z + _targetEye.z) * 0.5;
            if (Math.hypot(midX - sm.x, midZ - sm.z) < sm.radius + 1.2 || Math.hypot(pos.x - sm.x, pos.z - sm.z) < sm.radius) {
              blockedBySmoke = true;
              break;
            }
          }
        }
        this.cachedCanSee = !blockedBySmoke && hasLineOfSight(_headPos, _targetEye);
      } else {
        this.cachedCanSee = false;
      }
    }

    const canSee = this.cachedCanSee;
    _moveDir.set(0, 0, 0);
    _right.set(-_toTarget.z, 0, _toTarget.x);

    if (!canSee || dist > this.def.preferredDist + 2) {
      _moveDir.addScaledVector(_toTarget, 1.0);
      _moveDir.addScaledVector(_right, this.strafeDir * 0.35);
    } else if (dist < this.def.preferredDist - 3 && !this.def.meleeOnly) {
      _moveDir.addScaledVector(_toTarget, -0.5);
      _moveDir.addScaledVector(_right, this.strafeDir * 0.85);
    } else if (!this.def.meleeOnly) {
      _moveDir.addScaledVector(_right, this.strafeDir * 0.78);
    }

    if (_moveDir.lengthSq() > 0.01) {
      _moveDir.normalize();
      const step = this.speed * dt;
      const tryX = pos.x + _moveDir.x * step;
      const tryZ = pos.z + _moveDir.z * step;

      if (!hitsAnyCollider(tryX, pos.z, 0.55, colliders)) {
        pos.x = tryX;
      } else {
        this.strafeDir *= -1;
      }
      if (!hitsAnyCollider(pos.x, tryZ, 0.55, colliders)) {
        pos.z = tryZ;
      }

      this.walkPhase += dt * this.speed * 2.4;
      const swing = Math.sin(this.walkPhase) * 0.52;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    }

    this.fireCooldown -= dt;
    if (canSee && this.fireCooldown <= 0) {
      this.fireCooldown = this.def.fireRate * (0.85 + Math.random() * 0.35);
      if (!this.def.meleeOnly) {
        this.muzzleFlash.visible = true;
        this.muzzleFlash.rotation.z = Math.random() * Math.PI;
        this.muzzleTimer = 0.06;
      }
      this.flinchPitch = -0.09;
      onFire(this, dist, target);
    }

    return true;
  }

  dispose(scene) {
    scene.remove(this.root);
  }
}

function hitsAnyCollider(x, z, radius, colliders) {
  if (Math.abs(x) > 34.5 || Math.abs(z) > 34.5) return true;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (c.minY > 1.8) continue;
    if (
      x + radius > c.minX &&
      x - radius < c.maxX &&
      z + radius > c.minZ &&
      z - radius < c.maxZ
    ) {
      return true;
    }
  }
  return false;
}
