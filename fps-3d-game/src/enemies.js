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
    armorColor: 0x333d4f,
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
    armorColor: 0x4d2833,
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
    armorColor: 0x223647,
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
    armorColor: 0x20232b,
    visorColor: 0xff1133,
  },
};

// Shared cached geometries & materials (ZERO per-enemy geometry allocations!)
const SHARED_GEO = {
  leg: new THREE.BoxGeometry(0.22, 0.78, 0.24),
  torso: new THREE.BoxGeometry(0.62, 0.72, 0.34),
  chest: new THREE.BoxGeometry(0.5, 0.45, 0.39),
  arm: new THREE.BoxGeometry(0.18, 0.62, 0.2),
  rifle: new THREE.BoxGeometry(0.08, 0.12, 0.78),
  muzzle: new THREE.SphereGeometry(0.11, 6, 6),
  head: new THREE.BoxGeometry(0.36, 0.36, 0.36),
  visor: new THREE.BoxGeometry(0.3, 0.11, 0.06),
  hpBg: new THREE.PlaneGeometry(0.95, 0.11),
  hpFill: new THREE.PlaneGeometry(0.91, 0.075),
  blobShadow: new THREE.CircleGeometry(0.55, 10),
};

const SHARED_MAT = {
  dark: new THREE.MeshLambertMaterial({ color: 0x1a1e26 }),
  muzzle: new THREE.MeshBasicMaterial({ color: 0xffc14d }),
  hpBg: new THREE.MeshBasicMaterial({ color: 0x090d14, side: THREE.DoubleSide }),
  hpFill: new THREE.MeshBasicMaterial({ color: 0xff3355, side: THREE.DoubleSide }),
  hitFlash: new THREE.MeshBasicMaterial({ color: 0xff4455 }),
  blobShadow: new THREE.MeshBasicMaterial({
    color: 0x05070a,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  }),
  armorByType: {},
  visorByType: {},
};

for (const [k, def] of Object.entries(ENEMY_TYPES)) {
  SHARED_MAT.armorByType[k] = new THREE.MeshLambertMaterial({ color: def.armorColor });
  SHARED_MAT.visorByType[k] = new THREE.MeshBasicMaterial({ color: def.visorColor });
}

// Reusable scratch vectors (zero per-frame GC)
const _toPlayer = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _right = new THREE.Vector3();
const _headPos = new THREE.Vector3();

export class EnemyUnit {
  constructor(typeKey, position, diffMult, scene) {
    const def = ENEMY_TYPES[typeKey] || ENEMY_TYPES.trooper;
    this.typeKey = typeKey;
    this.def = def;
    this.maxHp = Math.round(def.hp * diffMult.hp);
    this.hp = this.maxHp;
    this.speed = def.speed * diffMult.speed;
    this.damage = Math.round(def.damage * diffMult.damage);
    this.fireCooldown = 0.7 + Math.random() * 0.8;
    this.strafeDir = Math.random() > 0.5 ? 1 : -1;
    this.strafeTimer = 1.5 + Math.random() * 2;
    this.walkPhase = Math.random() * Math.PI * 2;
    this.losTimer = Math.random() * 0.16; // Staggered LOS checks
    this.cachedCanSee = false;
    this.alive = true;
    this.deathTimer = 0;
    this.hitFlashTimer = 0;

    this.root = new THREE.Group();
    this.root.position.copy(position);
    this.root.scale.setScalar(def.scale);
    scene.add(this.root);

    this.baseArmorMat = SHARED_MAT.armorByType[typeKey] || SHARED_MAT.armorByType.trooper;
    const darkMat = SHARED_MAT.dark;
    const visorMat = SHARED_MAT.visorByType[typeKey] || SHARED_MAT.visorByType.trooper;

    this.hitMeshes = [];
    this.armorMeshes = [];

    const registerPart = (mesh, hitbox, isArmor = false) => {
      mesh.userData = { type: "enemy", enemy: this, hitbox };
      this.hitMeshes.push(mesh);
      if (isArmor) this.armorMeshes.push(mesh);
      return mesh;
    };

    // Lightweight dark contact blob shadow (replaces expensive per-limb dynamic shadows)
    this.blobShadow = new THREE.Mesh(SHARED_GEO.blobShadow, SHARED_MAT.blobShadow);
    this.blobShadow.rotation.x = -Math.PI / 2;
    this.blobShadow.position.y = 0.025;
    this.root.add(this.blobShadow);

    // Legs
    this.leftLeg = registerPart(new THREE.Mesh(SHARED_GEO.leg, darkMat), "body");
    this.leftLeg.position.set(-0.16, 0.39, 0);
    this.root.add(this.leftLeg);

    this.rightLeg = registerPart(new THREE.Mesh(SHARED_GEO.leg, darkMat), "body");
    this.rightLeg.position.set(0.16, 0.39, 0);
    this.root.add(this.rightLeg);

    // Armored Torso + Tactical Vest
    const torso = registerPart(new THREE.Mesh(SHARED_GEO.torso, this.baseArmorMat), "body", true);
    torso.position.set(0, 1.12, 0);
    this.root.add(torso);

    const chestPlate = new THREE.Mesh(SHARED_GEO.chest, darkMat);
    chestPlate.position.set(0, 1.16, 0);
    this.root.add(chestPlate);

    // Shoulders & Arms
    const leftArm = registerPart(new THREE.Mesh(SHARED_GEO.arm, this.baseArmorMat), "body", true);
    leftArm.position.set(-0.4, 1.1, 0.08);
    leftArm.rotation.x = -0.55;
    this.root.add(leftArm);

    const rightArm = registerPart(new THREE.Mesh(SHARED_GEO.arm, this.baseArmorMat), "body", true);
    rightArm.position.set(0.4, 1.1, 0.14);
    rightArm.rotation.x = -0.85;
    this.root.add(rightArm);

    // Enemy Rifle + Muzzle Flash
    const rifle = new THREE.Mesh(SHARED_GEO.rifle, darkMat);
    rifle.position.set(0.26, 1.16, 0.48);
    this.root.add(rifle);

    this.muzzleFlash = new THREE.Mesh(SHARED_GEO.muzzle, SHARED_MAT.muzzle);
    this.muzzleFlash.position.set(0.26, 1.18, 0.92);
    this.muzzleFlash.visible = false;
    this.root.add(this.muzzleFlash);
    this.muzzleTimer = 0;

    // Helmet + Glowing Tactical Visor (HEADSHOT HITBOX)
    const head = registerPart(new THREE.Mesh(SHARED_GEO.head, this.baseArmorMat), "head", true);
    head.position.set(0, 1.68, 0);
    this.root.add(head);

    const visor = registerPart(new THREE.Mesh(SHARED_GEO.visor, visorMat), "head");
    visor.position.set(0, 1.69, 0.17);
    this.root.add(visor);

    // Floating Health Bar
    this.hpBarGroup = new THREE.Group();
    const bg = new THREE.Mesh(SHARED_GEO.hpBg, SHARED_MAT.hpBg);
    this.hpBarFill = new THREE.Mesh(SHARED_GEO.hpFill, SHARED_MAT.hpFill);
    this.hpBarFill.position.z = 0.005;
    this.hpBarGroup.add(bg, this.hpBarFill);
    this.hpBarGroup.visible = false;
    this.hpBarGroup.position.set(0, 2.15, 0);
    this.root.add(this.hpBarGroup);
  }

  getMuzzleWorldPos(targetVec) {
    targetVec.set(0.26, 1.18, 0.92);
    return this.root.localToWorld(targetVec);
  }

  takeDamage(amount) {
    if (!this.alive) return false;
    this.hp -= amount;
    this.hitFlashTimer = 0.08;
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
      for (let i = 0; i < this.armorMeshes.length; i++) {
        this.armorMeshes[i].material = this.baseArmorMat;
      }
      return true;
    }
    return false;
  }

  update(dt, playerPos, cameraPos, colliders, hasLineOfSight, onFire) {
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer -= dt;
      if (this.hitFlashTimer <= 0) {
        for (let i = 0; i < this.armorMeshes.length; i++) {
          this.armorMeshes[i].material = this.baseArmorMat;
        }
      }
    }

    if (this.muzzleTimer > 0) {
      this.muzzleTimer -= dt;
      if (this.muzzleTimer <= 0) this.muzzleFlash.visible = false;
    }

    if (!this.alive) {
      this.deathTimer += dt;
      this.root.rotation.x = THREE.MathUtils.lerp(this.root.rotation.x, -Math.PI / 2, Math.min(1, dt * 8));
      this.root.position.y = THREE.MathUtils.lerp(this.root.position.y, 0.22, Math.min(1, dt * 7));
      return this.deathTimer < 2.6;
    }

    if (this.hpBarGroup.visible) {
      this.hpBarGroup.lookAt(cameraPos);
    }

    const pos = this.root.position;
    _toPlayer.set(playerPos.x - pos.x, 0, playerPos.z - pos.z);
    const dist = _toPlayer.length();
    if (dist > 0.01) _toPlayer.divideScalar(dist);

    const targetYaw = Math.atan2(_toPlayer.x, _toPlayer.z);
    let diff = targetYaw - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 7);

    this.strafeTimer -= dt;
    if (this.strafeTimer <= 0) {
      this.strafeDir *= -1;
      this.strafeTimer = 1.4 + Math.random() * 2.2;
    }

    // Staggered fast AABB line-of-sight check (~6Hz per enemy instead of 60Hz triangle raycast!)
    this.losTimer -= dt;
    if (this.losTimer <= 0) {
      this.losTimer = 0.16;
      if (dist <= this.def.range) {
        _headPos.set(pos.x, pos.y + 1.68 * this.def.scale, pos.z);
        this.cachedCanSee = hasLineOfSight(_headPos, cameraPos);
      } else {
        this.cachedCanSee = false;
      }
    }

    const canSee = this.cachedCanSee;
    _moveDir.set(0, 0, 0);
    _right.set(-_toPlayer.z, 0, _toPlayer.x);

    if (!canSee || dist > this.def.preferredDist + 2) {
      _moveDir.addScaledVector(_toPlayer, 1.0);
      _moveDir.addScaledVector(_right, this.strafeDir * 0.35);
    } else if (dist < this.def.preferredDist - 3) {
      _moveDir.addScaledVector(_toPlayer, -0.5);
      _moveDir.addScaledVector(_right, this.strafeDir * 0.85);
    } else {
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
      const swing = Math.sin(this.walkPhase) * 0.55;
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
    }

    this.fireCooldown -= dt;
    if (canSee && this.fireCooldown <= 0) {
      this.fireCooldown = this.def.fireRate * (0.85 + Math.random() * 0.35);
      this.muzzleFlash.visible = true;
      this.muzzleTimer = 0.06;
      onFire(this, dist);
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
