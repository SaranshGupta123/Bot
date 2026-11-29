import "./style.css";
import * as THREE from "three";
import { sound } from "./audio";
import { buildTacticalArena, ARENA_HALF } from "./world";
import { WeaponSystem } from "./weapons";
import { EnemyUnit } from "./enemies";
import { CombatEffects } from "./effects";

const DIFFICULTIES = {
  recruit: { hp: 0.78, speed: 0.88, damage: 0.65, label: "Recruit" },
  veteran: { hp: 1.0, speed: 1.0, damage: 1.0, label: "Veteran" },
  specops: { hp: 1.32, speed: 1.16, damage: 1.35, label: "Spec-Ops" },
};

const QUALITY_PRESETS = {
  low: { dpr: 0.75, shadows: false, shadowType: THREE.BasicShadowMap },
  medium: { dpr: 1.0, shadows: true, shadowType: THREE.BasicShadowMap },
  high: { dpr: Math.min(window.devicePixelRatio || 1, 1.5), shadows: true, shadowType: THREE.PCFShadowMap },
};

const BEST_SCORE_KEY = "shadow_protocol_best_score_v1";
const QUALITY_KEY = "shadow_protocol_quality_v1";

// ============================================================
// RENDERER, SCENE & CAMERA (Optimized for High FPS)
// ============================================================
const canvas = document.getElementById("game-canvas");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false,
  powerPreference: "high-performance",
  precision: "mediump",
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false; // Static world shadows baked once!
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 160);
camera.rotation.order = "YXZ";
scene.add(camera);

const arena = buildTacticalArena(scene);
const weaponSys = new WeaponSystem(camera);
const fx = new CombatEffects(scene);
const raycaster = new THREE.Raycaster();

// Scratch vectors for zero per-frame garbage collection
const _vFwd = new THREE.Vector3();
const _vRight = new THREE.Vector3();
const _vUp = new THREE.Vector3();
const _vDir = new THREE.Vector3();
const _vMuzzle = new THREE.Vector3();
const _vShellOrigin = new THREE.Vector3();
const _vRayEnd = new THREE.Vector3();
const _vNormal = new THREE.Vector3();
const _vEnemyMuzzle = new THREE.Vector3();
const _vEnemyTarget = new THREE.Vector3();
const _vMoveWish = new THREE.Vector3();
const _targetBuf = [];

// ============================================================
// GAME STATE & PLAYER PHYSICS
// ============================================================
const state = {
  phase: "menu", // menu | playing | paused | gameover
  difficulty: "veteran",
  quality: localStorage.getItem(QUALITY_KEY) || "medium",
  sensitivity: 1.0,
  hp: 100,
  maxHp: 100,
  armor: 100,
  maxArmor: 100,
  stamina: 100,
  grenades: 3,
  wave: 1,
  score: 0,
  kills: 0,
  headshots: 0,
  shotsFired: 0,
  shotsHit: 0,
  streakCount: 0,
  streakTimer: 0,
  waveDelayTimer: 0,
  pendingSpawns: [],
  spawnTimer: 0,
  cameraShake: 0,
  damageFlash: 0,
  damageDirTimer: 0,
  hitmarkerTimer: 0,
  hsPopupTimer: 0,
  bannerTimer: 0,
  footstepTimer: 0,
  bestScore: Number(localStorage.getItem(BEST_SCORE_KEY) || 0),
};

const player = {
  pos: new THREE.Vector3(0, 0, 2),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  onGround: true,
  crouching: false,
  eyeHeight: 1.72,
  radius: 0.45,
};

const keys = {};
let mouseDownLeft = false;
let enemies = [];

// ============================================================
// GRAPHICS QUALITY CONTROLLER
// ============================================================
function applyQuality(presetKey) {
  const key = QUALITY_PRESETS[presetKey] ? presetKey : "medium";
  state.quality = key;
  localStorage.setItem(QUALITY_KEY, key);

  const cfg = QUALITY_PRESETS[key];
  renderer.setPixelRatio(cfg.dpr);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = cfg.shadows;
  renderer.shadowMap.type = cfg.shadowType;
  arena.sun.castShadow = cfg.shadows;
  if (cfg.shadows) {
    renderer.shadowMap.needsUpdate = true;
    arena.sun.shadow.needsUpdate = true;
  }

  document.querySelectorAll(".qual-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.qual === key);
  });
}

// ============================================================
// HUD ELEMENTS & DIRTY-CHECKED SYNC (ZERO DOM THRASHING)
// ============================================================
const els = {
  hud: document.getElementById("hud"),
  menu: document.getElementById("menu-overlay"),
  pause: document.getElementById("pause-overlay"),
  gameover: document.getElementById("gameover-overlay"),
  crosshair: document.getElementById("crosshair"),
  scope: document.getElementById("sniper-scope"),
  hitmarker: document.getElementById("hitmarker"),
  hsPopup: document.getElementById("headshot-popup"),
  dmgVig: document.getElementById("damage-vignette"),
  dmgDirRing: document.getElementById("damage-dir-ring"),
  banner: document.getElementById("center-banner"),
  killfeed: document.getElementById("killfeed"),
  wave: document.getElementById("hud-wave"),
  enemies: document.getElementById("hud-enemies"),
  score: document.getElementById("hud-score"),
  fps: document.getElementById("hud-fps"),
  hpNum: document.getElementById("hud-hp-num"),
  hpBar: document.getElementById("hud-hp-bar"),
  armorNum: document.getElementById("hud-armor-num"),
  armorBar: document.getElementById("hud-armor-bar"),
  stamBar: document.getElementById("hud-stam-bar"),
  weaponName: document.getElementById("hud-weapon-name"),
  ammoMag: document.getElementById("hud-ammo-mag"),
  ammoRes: document.getElementById("hud-ammo-res"),
  nades: document.getElementById("hud-nades"),
  reloadWrap: document.getElementById("reload-bar-wrap"),
  reloadFill: document.getElementById("reload-fill"),
  hotbarSlots: Array.from(document.querySelectorAll("#weapon-hotbar .slot[data-slot]")),
  radarCtx: document.getElementById("radar-canvas").getContext("2d"),
  menuBest: document.getElementById("menu-best-record"),
};

const hudCache = {
  hp: -1,
  armor: -1,
  stam: -1,
  weaponIdx: -1,
  mag: -1,
  res: -1,
  nades: -1,
  wave: -1,
  alive: -1,
  score: -1,
  reloading: null,
  reloadPct: -1,
  scoped: null,
  crosshairHidden: null,
  spreadPx: -1,
};

function updateBestDisplay() {
  els.menuBest.textContent =
    state.bestScore > 0 ? `🏆 PERSONAL RECORD: ${state.bestScore.toLocaleString()} PTS` : "";
}
updateBestDisplay();
applyQuality(state.quality);

function showBanner(text, duration = 2.4) {
  els.banner.textContent = text;
  els.banner.classList.add("show");
  state.bannerTimer = duration;
}

function addKillfeed(weaponShort, victimName, isHeadshot) {
  const div = document.createElement("div");
  div.className = `kf-item${isHeadshot ? " hs" : ""}`;
  div.textContent = `YOU [${weaponShort}${isHeadshot ? " 🎯 HS" : ""}] ${victimName}`;
  els.killfeed.prepend(div);
  while (els.killfeed.children.length > 5) {
    els.killfeed.lastChild.remove();
  }
  setTimeout(() => div.remove(), 4500);
}

function syncHud() {
  const w = weaponSys.current;
  const hpInt = Math.max(0, Math.ceil(state.hp));
  if (hpInt !== hudCache.hp) {
    hudCache.hp = hpInt;
    els.hpNum.textContent = hpInt;
    els.hpBar.style.width = `${(hpInt / state.maxHp) * 100}%`;
  }

  const armorInt = Math.max(0, Math.ceil(state.armor));
  if (armorInt !== hudCache.armor) {
    hudCache.armor = armorInt;
    els.armorNum.textContent = armorInt;
    els.armorBar.style.width = `${(armorInt / state.maxArmor) * 100}%`;
  }

  const stamInt = Math.round(state.stamina);
  if (stamInt !== hudCache.stam) {
    hudCache.stam = stamInt;
    els.stamBar.style.width = `${Math.max(0, stamInt)}%`;
  }

  if (weaponSys.currentIndex !== hudCache.weaponIdx) {
    hudCache.weaponIdx = weaponSys.currentIndex;
    els.weaponName.textContent = w.def.name;
    els.hotbarSlots.forEach((slot, idx) => {
      slot.classList.toggle("active", idx === weaponSys.currentIndex);
    });
  }

  if (w.mag !== hudCache.mag) {
    hudCache.mag = w.mag;
    els.ammoMag.textContent = w.mag;
  }
  if (w.reserve !== hudCache.res) {
    hudCache.res = w.reserve;
    els.ammoRes.textContent = w.reserve;
  }
  if (state.grenades !== hudCache.nades) {
    hudCache.nades = state.grenades;
    els.nades.textContent = `FRAG ×${state.grenades}`;
  }

  if (state.wave !== hudCache.wave) {
    hudCache.wave = state.wave;
    els.wave.textContent = `WAVE ${state.wave}`;
  }

  let aliveCount = state.pendingSpawns.length;
  for (let i = 0; i < enemies.length; i++) {
    if (enemies[i].alive) aliveCount++;
  }
  if (aliveCount !== hudCache.alive) {
    hudCache.alive = aliveCount;
    els.enemies.textContent = `HOSTILES: ${aliveCount}`;
  }

  if (state.score !== hudCache.score) {
    hudCache.score = state.score;
    els.score.textContent = `SCORE: ${state.score.toLocaleString()}`;
  }

  if (weaponSys.isReloading !== hudCache.reloading) {
    hudCache.reloading = weaponSys.isReloading;
    els.reloadWrap.classList.toggle("hidden", !weaponSys.isReloading);
  }
  if (weaponSys.isReloading) {
    const pct = Math.min(100, Math.round(weaponSys.reloadProgress * 100));
    if (pct !== hudCache.reloadPct) {
      hudCache.reloadPct = pct;
      els.reloadFill.style.width = `${pct}%`;
    }
  }

  const scoped = weaponSys.isAds && w.def.isSniper && state.phase === "playing";
  if (scoped !== hudCache.scoped) {
    hudCache.scoped = scoped;
    els.scope.classList.toggle("active", scoped);
  }

  const hideCrosshair = scoped || state.phase !== "playing";
  if (hideCrosshair !== hudCache.crosshairHidden) {
    hudCache.crosshairHidden = hideCrosshair;
    els.crosshair.style.display = hideCrosshair ? "none" : "block";
  }
}

// ============================================================
// WAVE SPAWNING & ARENA RESET
// ============================================================
function queueWave(waveNum) {
  state.wave = waveNum;
  const total = 5 + waveNum * 2;
  const queue = [];

  for (let i = 0; i < total; i++) {
    if (waveNum >= 3 && i === total - 1) {
      queue.push("juggernaut");
    } else if (waveNum >= 2 && i % 4 === 0) {
      queue.push("marksman");
    } else if (i % 3 === 0) {
      queue.push("breacher");
    } else {
      queue.push("trooper");
    }
  }
  state.pendingSpawns = queue;
  state.spawnTimer = 0.6;
  showBanner(
    waveNum % 3 === 0 ? `⚠️ WAVE ${waveNum} — HEAVY JUGGERNAUT INBOUND` : `WAVE ${waveNum} — HOSTILES DETECTED`,
    2.5,
  );
}

function spawnNextEnemy() {
  if (state.pendingSpawns.length === 0) return;
  const typeKey = state.pendingSpawns.shift();

  const sortedSpawns = [...arena.spawnPoints].sort(
    (a, b) => b.distanceToSquared(player.pos) - a.distanceToSquared(player.pos),
  );
  const pick = sortedSpawns[Math.floor(Math.random() * Math.min(4, sortedSpawns.length))];
  const pos = pick.clone();
  pos.x += (Math.random() - 0.5) * 3;
  pos.z += (Math.random() - 0.5) * 3;

  const diffMult = DIFFICULTIES[state.difficulty] || DIFFICULTIES.veteran;
  const waveScale = {
    hp: diffMult.hp * (1 + (state.wave - 1) * 0.1),
    speed: diffMult.speed * (1 + Math.min(0.28, (state.wave - 1) * 0.03)),
    damage: diffMult.damage * (1 + (state.wave - 1) * 0.06),
  };

  enemies.push(new EnemyUnit(typeKey, pos, waveScale, scene));
}

function resetGame() {
  for (const e of enemies) e.dispose(scene);
  enemies = [];
  fx.clearAll();

  for (const b of arena.explosiveBarrels) {
    b.hp = 45;
    b.alive = true;
    b.mesh.visible = true;
    if (!arena.colliders.includes(b.collider)) arena.colliders.push(b.collider);
  }

  state.hp = 100;
  state.armor = 100;
  state.stamina = 100;
  state.grenades = 3;
  state.wave = 1;
  state.score = 0;
  state.kills = 0;
  state.headshots = 0;
  state.shotsFired = 0;
  state.shotsHit = 0;
  state.streakCount = 0;
  state.streakTimer = 0;
  state.waveDelayTimer = 0;
  state.cameraShake = 0;
  state.damageFlash = 0;

  player.pos.set(0, 0, 2);
  player.vel.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = 0;
  player.onGround = true;
  player.crouching = false;

  weaponSys.resetAll();
  els.killfeed.innerHTML = "";
  queueWave(1);
  syncHud();
}

// ============================================================
// FAST PURE-MATH AABB RAY-BOX LINE OF SIGHT (100x faster than Mesh Raycast!)
// ============================================================
function hasLineOfSight(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  if (distSq < 0.04) return true;

  const invX = dx !== 0 ? 1 / dx : 1e9;
  const invY = dy !== 0 ? 1 / dy : 1e9;
  const invZ = dz !== 0 ? 1 / dz : 1e9;

  const colliders = arena.colliders;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    let t1 = (c.minX - from.x) * invX;
    let t2 = (c.maxX - from.x) * invX;
    let tmin = t1 < t2 ? t1 : t2;
    let tmax = t1 > t2 ? t1 : t2;

    t1 = (c.minY - from.y) * invY;
    t2 = (c.maxY - from.y) * invY;
    const tymin = t1 < t2 ? t1 : t2;
    const tymax = t1 > t2 ? t1 : t2;
    if (tmin > tymax || tymin > tmax) continue;
    if (tymin > tmin) tmin = tymin;
    if (tymax < tmax) tmax = tymax;

    t1 = (c.minZ - from.z) * invZ;
    t2 = (c.maxZ - from.z) * invZ;
    const tzmin = t1 < t2 ? t1 : t2;
    const tzmax = t1 > t2 ? t1 : t2;
    if (tmin > tzmax || tzmin > tmax) continue;
    if (tzmin > tmin) tmin = tzmin;
    if (tzmax < tmax) tmax = tzmax;

    if (tmax > 0.01 && tmin < 0.98) {
      return false; // Blocked by cover
    }
  }
  return true;
}

// ============================================================
// COMBAT: BALLISTICS, EXPLOSIONS & DAMAGE
// ============================================================
function detonateAt(center, radius, maxDamage, sourceLabel = "EXPLOSION") {
  sound.playExplosion();
  const distPlayer = player.pos.distanceTo(center);
  if (distPlayer < radius * 2.5) {
    state.cameraShake = Math.max(state.cameraShake, Math.min(0.45, (1 - distPlayer / (radius * 2.5)) * 0.45));
  }

  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (!enemy.alive) continue;
    const d = enemy.root.position.distanceTo(center);
    if (d <= radius) {
      const dmg = Math.round(maxDamage * (1 - d / (radius * 1.15)));
      if (enemy.takeDamage(dmg)) onEnemyKilled(enemy, sourceLabel, false);
    }
  }

  for (let i = 0; i < arena.explosiveBarrels.length; i++) {
    const barrel = arena.explosiveBarrels[i];
    if (!barrel.alive) continue;
    if (barrel.position.distanceTo(center) < radius * 0.85) {
      explodeBarrel(barrel);
    }
  }

  if (distPlayer < radius * 0.72) {
    const selfDmg = Math.round(45 * (1 - distPlayer / (radius * 0.8)));
    damagePlayer(selfDmg, center);
  }
}

function explodeBarrel(barrel) {
  if (!barrel.alive) return;
  barrel.alive = false;
  barrel.mesh.visible = false;
  const idx = arena.colliders.indexOf(barrel.collider);
  if (idx >= 0) arena.colliders.splice(idx, 1);
  const pos = barrel.position.clone();
  fx.spawnExplosion(pos, 8.5);
  detonateAt(pos, 8.5, 175, "BARREL BLAST");
}

function onEnemyKilled(enemy, weaponShort, isHeadshot) {
  state.kills++;
  if (isHeadshot) state.headshots++;
  state.streakCount++;
  state.streakTimer = 4.5;

  const bonus = isHeadshot ? 75 : 0;
  const streakBonus = state.streakCount >= 2 ? state.streakCount * 50 : 0;
  state.score += enemy.def.score + bonus + streakBonus;

  if (state.score > state.bestScore) {
    state.bestScore = state.score;
    localStorage.setItem(BEST_SCORE_KEY, String(state.bestScore));
  }

  addKillfeed(weaponShort, enemy.def.name, isHeadshot);

  if (state.streakCount === 2) showBanner("DOUBLE KILL!", 1.4);
  else if (state.streakCount === 3) showBanner("TRIPLE KILL!", 1.5);
  else if (state.streakCount >= 4) showBanner(`UNSTOPPABLE ×${state.streakCount}!`, 1.6);

  if (Math.random() < 0.42) {
    const roll = Math.random();
    const type = roll < 0.4 ? "medkit" : roll < 0.7 ? "armor" : "ammo";
    fx.spawnPickup(type, enemy.root.position);
  }
}

function damagePlayer(amount, attackerPos) {
  if (state.phase !== "playing" || amount <= 0) return;
  sound.playPlayerHurt();

  let remaining = amount;
  if (state.armor > 0) {
    const absorbed = Math.min(state.armor, Math.ceil(amount * 0.65));
    state.armor -= absorbed;
    remaining -= absorbed;
  }
  state.hp = Math.max(0, state.hp - remaining);
  state.damageFlash = Math.min(1, state.damageFlash + 0.65);
  state.cameraShake = Math.max(state.cameraShake, 0.14);

  if (attackerPos) {
    const toAttacker = Math.atan2(attackerPos.x - player.pos.x, attackerPos.z - player.pos.z);
    const rel = -(toAttacker - player.yaw) + Math.PI;
    els.dmgDirRing.style.transform = `translate(-50%, -50%) rotate(${rel}rad)`;
    els.dmgDirRing.style.opacity = "1";
    state.damageDirTimer = 0.65;
  }

  if (state.hp <= 0) {
    triggerGameOver();
  }
}

function fireWeapon() {
  if (state.phase !== "playing" || weaponSys.isReloading) return;
  const now = performance.now();
  const w = weaponSys.current;
  const def = w.def;

  if (now - weaponSys.lastFireTime < def.fireRateMs) return;

  if (w.mag <= 0) {
    weaponSys.lastFireTime = now;
    sound.playEmptyClick();
    weaponSys.startReload(() => sound.playReload());
    return;
  }

  weaponSys.lastFireTime = now;
  w.mag--;
  state.shotsFired++;
  sound.playShot(def.id);
  weaponSys.triggerRecoil();

  player.pitch = THREE.MathUtils.clamp(
    player.pitch + def.recoilPitch * (weaponSys.isAds ? 0.68 : 1.0),
    -Math.PI / 2 + 0.08,
    Math.PI / 2 - 0.08,
  );
  player.yaw += (Math.random() - 0.5) * def.recoilYaw * 2;

  weaponSys.getMuzzleWorldPos(_vMuzzle);
  _vFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
  _vRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  _vUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
  _vShellOrigin.copy(_vMuzzle).addScaledVector(_vFwd, -0.35);
  fx.spawnShellCasing(_vShellOrigin, _vRight, _vUp, _vFwd);

  // Reuse target array (zero array spread allocations)
  _targetBuf.length = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    for (let j = 0; j < e.hitMeshes.length; j++) {
      _targetBuf.push(e.hitMeshes[j]);
    }
  }
  for (let i = 0; i < arena.shootableMeshes.length; i++) {
    const m = arena.shootableMeshes[i];
    if (m.visible) _targetBuf.push(m);
  }

  const spread = weaponSys.isAds ? def.adsSpread : def.hipSpread;
  let anyHit = false;
  let anyHeadshot = false;

  for (let p = 0; p < def.pellets; p++) {
    _vDir
      .copy(_vFwd)
      .addScaledVector(_vRight, (Math.random() - 0.5) * spread * 2)
      .addScaledVector(_vUp, (Math.random() - 0.5) * spread * 2)
      .normalize();

    raycaster.set(camera.position, _vDir);
    raycaster.far = def.range;

    const hits = raycaster.intersectObjects(_targetBuf, false);
    if (hits.length > 0) {
      const hit = hits[0];
      fx.spawnTracer(_vMuzzle, hit.point, false);

      const ud = hit.object.userData || {};
      const hasNormal = Boolean(hit.face);
      if (hasNormal) {
        _vNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      }

      if (ud.type === "enemy" && ud.enemy?.alive) {
        const isHead = ud.hitbox === "head";
        const dmg = Math.round(def.damage * (isHead ? def.headshotMult : 1));
        anyHit = true;
        if (isHead) anyHeadshot = true;

        fx.spawnImpact(hit.point, hasNormal ? _vNormal : null, true, isHead);
        if (ud.enemy.takeDamage(dmg)) onEnemyKilled(ud.enemy, def.shortName, isHead);
      } else if (ud.type === "barrel" && ud.barrel?.alive) {
        fx.spawnImpact(hit.point, hasNormal ? _vNormal : null, false, false);
        ud.barrel.hp -= def.damage;
        if (ud.barrel.hp <= 0) explodeBarrel(ud.barrel);
      } else {
        fx.spawnImpact(hit.point, hasNormal ? _vNormal : null, false, false);
      }
    } else {
      _vRayEnd.copy(camera.position).addScaledVector(_vDir, def.range);
      fx.spawnTracer(_vMuzzle, _vRayEnd, false);
    }
  }

  if (anyHit) {
    state.shotsHit++;
    sound.playHitmarker(anyHeadshot);
    els.hitmarker.classList.add("show");
    els.hitmarker.classList.toggle("crit", anyHeadshot);
    state.hitmarkerTimer = 0.14;
    if (anyHeadshot) {
      els.hsPopup.classList.add("show");
      state.hsPopupTimer = 0.55;
    }
  }

  if (w.mag === 0 && w.reserve > 0) {
    setTimeout(() => {
      if (state.phase === "playing" && weaponSys.current.mag === 0) {
        weaponSys.startReload(() => sound.playReload());
      }
    }, 180);
  }
}

// ============================================================
// PLAYER MOVEMENT & COLLISION PHYSICS
// ============================================================
function updatePlayer(dt) {
  player.crouching = Boolean(keys.KeyC || keys.ControlLeft);
  let inX = 0;
  let inZ = 0;
  if (keys.KeyW) inZ -= 1;
  if (keys.KeyS) inZ += 1;
  if (keys.KeyA) inX -= 1;
  if (keys.KeyD) inX += 1;

  const isMoving = inX !== 0 || inZ !== 0;
  const wantsSprint = Boolean(keys.ShiftLeft && keys.KeyW && !player.crouching && !weaponSys.isAds && state.stamina > 5);

  if (wantsSprint && isMoving) {
    state.stamina = Math.max(0, state.stamina - 24 * dt);
  } else {
    state.stamina = Math.min(100, state.stamina + 18 * dt);
  }

  const speed = player.crouching ? 4.0 : weaponSys.isAds ? 4.4 : wantsSprint ? 10.2 : 6.8;

  if (isMoving) {
    const invLen = 1 / Math.hypot(inX, inZ);
    inX *= invLen;
    inZ *= invLen;

    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    _vMoveWish.set(-sinY * -inZ + cosY * inX, 0, -cosY * -inZ - sinY * inX);

    const stepX = _vMoveWish.x * speed * dt;
    const stepZ = _vMoveWish.z * speed * dt;

    const nextX = THREE.MathUtils.clamp(player.pos.x + stepX, -ARENA_HALF + 1, ARENA_HALF - 1);
    if (!collidesPlayer(nextX, player.pos.y, player.pos.z)) player.pos.x = nextX;

    const nextZ = THREE.MathUtils.clamp(player.pos.z + stepZ, -ARENA_HALF + 1, ARENA_HALF - 1);
    if (!collidesPlayer(player.pos.x, player.pos.y, nextZ)) player.pos.z = nextZ;

    if (player.onGround) {
      state.footstepTimer -= dt;
      if (state.footstepTimer <= 0) {
        sound.playFootstep(wantsSprint);
        state.footstepTimer = wantsSprint ? 0.31 : player.crouching ? 0.62 : 0.45;
      }
    }
  }

  if (keys.Space && player.onGround) {
    player.vel.y = 7.4;
    player.onGround = false;
  }

  player.vel.y -= 20 * dt;
  player.pos.y += player.vel.y * dt;

  const floorY = getFloorHeightAt(player.pos.x, player.pos.z, player.pos.y);
  if (player.pos.y <= floorY) {
    player.pos.y = floorY;
    player.vel.y = 0;
    player.onGround = true;
  }

  const targetEye = player.crouching ? 1.12 : 1.72;
  player.eyeHeight = THREE.MathUtils.lerp(player.eyeHeight, targetEye, Math.min(1, dt * 12));

  const shakeX = state.cameraShake > 0 ? (Math.random() - 0.5) * state.cameraShake : 0;
  const shakeY = state.cameraShake > 0 ? (Math.random() - 0.5) * state.cameraShake : 0;
  if (state.cameraShake > 0) state.cameraShake = Math.max(0, state.cameraShake - dt * 1.4);

  camera.position.set(player.pos.x + shakeX, player.pos.y + player.eyeHeight + shakeY, player.pos.z);
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  // Dirty-check crosshair spread CSS var
  const spreadPx = (weaponSys.isAds ? 4 : wantsSprint ? 18 : isMoving ? 12 : 7) + Math.round(weaponSys.recoilZ * 80);
  if (spreadPx !== hudCache.spreadPx) {
    hudCache.spreadPx = spreadPx;
    els.crosshair.style.setProperty("--spread", `${spreadPx}px`);
  }

  return { isMoving, isSprinting: wantsSprint && isMoving };
}

function getFloorHeightAt(x, z, currentY) {
  let highest = 0;
  const colliders = arena.colliders;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (
      x + player.radius > c.minX &&
      x - player.radius < c.maxX &&
      z + player.radius > c.minZ &&
      z - player.radius < c.maxZ
    ) {
      if (c.maxY <= currentY + 0.55 && c.maxY > highest) {
        highest = c.maxY;
      }
    }
  }
  return highest;
}

function collidesPlayer(x, y, z) {
  const feetY = y + 0.52;
  const headY = y + player.eyeHeight + 0.1;
  const colliders = arena.colliders;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    if (headY <= c.minY || feetY >= c.maxY) continue;
    if (
      x + player.radius > c.minX &&
      x - player.radius < c.maxX &&
      z + player.radius > c.minZ &&
      z - player.radius < c.maxZ
    ) {
      return true;
    }
  }
  return false;
}

// ============================================================
// LIVE TACTICAL MINIMAP RADAR (Throttled to 15 FPS)
// ============================================================
function drawRadar() {
  const ctx = els.radarCtx;
  const W = 164;
  const H = 164;
  const cx = 82;
  const cy = 82;
  const scale = 2.6;

  ctx.fillStyle = "#060c14";
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = "rgba(0, 229, 255, 0.18)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.moveTo(cx + 48, cy);
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.moveTo(cx + 72, cy);
  ctx.arc(cx, cy, 72, 0, Math.PI * 2);
  ctx.stroke();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(player.yaw);

  ctx.fillStyle = "rgba(120, 145, 175, 0.28)";
  for (let i = 0; i < arena.colliders.length; i++) {
    const c = arena.colliders[i];
    if (c.maxY < 0.8) continue;
    ctx.fillRect(
      (c.minX - player.pos.x) * scale,
      (c.minZ - player.pos.z) * scale,
      (c.maxX - c.minX) * scale,
      (c.maxZ - c.minZ) * scale,
    );
  }

  for (let i = 0; i < fx.pickups.length; i++) {
    const pk = fx.pickups[i];
    ctx.fillStyle = pk.type === "medkit" ? "#22c55e" : pk.type === "armor" ? "#38bdf8" : "#facc15";
    ctx.fillRect((pk.group.position.x - player.pos.x) * scale - 2, (pk.group.position.z - player.pos.z) * scale - 2, 4, 4);
  }

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    ctx.fillStyle = e.typeKey === "juggernaut" ? "#ff0044" : "#ff4d6d";
    ctx.beginPath();
    ctx.arc(
      (e.root.position.x - player.pos.x) * scale,
      (e.root.position.z - player.pos.z) * scale,
      e.typeKey === "juggernaut" ? 4.8 : 3.4,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  ctx.restore();

  ctx.fillStyle = "rgba(0, 229, 255, 0.14)";
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.arc(cx, cy, 40, -Math.PI * 0.72, -Math.PI * 0.28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#00f0ff";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx - 4.5, cy + 5);
  ctx.lineTo(cx + 4.5, cy + 5);
  ctx.closePath();
  ctx.fill();
}

// ============================================================
// PHASE TRANSITIONS & INPUT LISTENERS
// ============================================================
function startPlaying(shouldReset = false) {
  sound.init();
  if (shouldReset) resetGame();
  state.phase = "playing";
  els.menu.classList.remove("visible");
  els.pause.classList.remove("visible");
  els.gameover.classList.remove("visible");
  els.hud.classList.remove("hidden");
  canvas.requestPointerLock?.();
  syncHud();
  drawRadar();
}

function pauseGame() {
  if (state.phase !== "playing") return;
  state.phase = "paused";
  mouseDownLeft = false;
  weaponSys.isAds = false;
  els.pause.classList.add("visible");
  syncHud();
}

function triggerGameOver() {
  state.phase = "gameover";
  mouseDownLeft = false;
  weaponSys.isAds = false;
  document.exitPointerLock?.();
  els.hud.classList.add("hidden");
  els.gameover.classList.add("visible");

  const acc = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
  document.getElementById("aar-score").textContent = state.score.toLocaleString();
  document.getElementById("aar-wave").textContent = state.wave;
  document.getElementById("aar-kills").textContent = state.kills;
  document.getElementById("aar-hs").textContent = state.headshots;
  document.getElementById("aar-acc").textContent = `${acc}%`;
  document.getElementById("aar-best").textContent = state.bestScore.toLocaleString();
  updateBestDisplay();
  syncHud();
}

document.getElementById("btn-deploy").addEventListener("click", () => startPlaying(true));
document.getElementById("btn-resume").addEventListener("click", () => startPlaying(false));
document.getElementById("btn-restart").addEventListener("click", () => startPlaying(true));
document.getElementById("btn-play-again").addEventListener("click", () => startPlaying(true));

document.querySelectorAll(".diff-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".diff-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.difficulty = btn.dataset.diff;
  });
});

document.querySelectorAll(".qual-btn").forEach((btn) => {
  btn.addEventListener("click", () => applyQuality(btn.dataset.qual));
});

function bindSliderPair(idA, idB, valA, valB, onChange, fmt) {
  const sA = document.getElementById(idA);
  const sB = document.getElementById(idB);
  const vA = document.getElementById(valA);
  const vB = document.getElementById(valB);
  const sync = (val) => {
    sA.value = val;
    sB.value = val;
    vA.textContent = fmt(val);
    vB.textContent = fmt(val);
    onChange(Number(val));
  };
  sA.addEventListener("input", () => sync(sA.value));
  sB.addEventListener("input", () => sync(sB.value));
}

bindSliderPair("sens-slider", "pause-sens-slider", "sens-val", "pause-sens-val", (v) => (state.sensitivity = v), (v) => Number(v).toFixed(1));
bindSliderPair("vol-slider", "pause-vol-slider", "vol-val", "pause-vol-val", (v) => sound.setVolume(v / 100), (v) => `${v}%`);

document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement !== canvas && state.phase === "playing") {
    pauseGame();
  }
});

document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas || state.phase !== "playing") return;
  const zoomMult = weaponSys.isAds && weaponSys.current.def.isSniper ? 0.35 : weaponSys.isAds ? 0.65 : 1.0;
  const sens = 0.0021 * state.sensitivity * zoomMult;
  player.yaw -= e.movementX * sens;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * sens, -Math.PI / 2 + 0.08, Math.PI / 2 - 0.08);
  weaponSys.addSway(e.movementX, e.movementY);
});

document.addEventListener("mousedown", (e) => {
  if (state.phase !== "playing") return;
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
    return;
  }
  if (e.button === 0) {
    mouseDownLeft = true;
    fireWeapon();
  } else if (e.button === 2) {
    weaponSys.isAds = true;
  }
});

document.addEventListener("mouseup", (e) => {
  if (e.button === 0) mouseDownLeft = false;
  if (e.button === 2) weaponSys.isAds = false;
});

document.addEventListener("contextmenu", (e) => e.preventDefault());

document.addEventListener("wheel", (e) => {
  if (state.phase !== "playing") return;
  const dir = e.deltaY > 0 ? 1 : -1;
  const next = (weaponSys.currentIndex + dir + weaponSys.weapons.length) % weaponSys.weapons.length;
  weaponSys.selectWeapon(next);
  syncHud();
});

document.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (state.phase !== "playing") return;
  if (e.code === "Digit1") weaponSys.selectWeapon(0);
  else if (e.code === "Digit2") weaponSys.selectWeapon(1);
  else if (e.code === "Digit3") weaponSys.selectWeapon(2);
  else if (e.code === "Digit4") weaponSys.selectWeapon(3);
  else if (e.code === "KeyR") weaponSys.startReload(() => sound.playReload());
  else if (e.code === "KeyG" && state.grenades > 0) {
    state.grenades--;
    _vFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _vShellOrigin.copy(camera.position).addScaledVector(_vFwd, 0.7);
    fx.throwGrenade(_vShellOrigin, _vFwd);
    syncHud();
  }
});

document.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

// ============================================================
// MAIN GAME LOOP (High-FPS, Throttled Radar & Live FPS Meter)
// ============================================================
let prevTime = performance.now();
let menuRenderAccum = 0;
let radarAccum = 0;
let fpsFrames = 0;
let fpsAccum = 0;

function onEnemyFire(shooter, dist) {
  sound.playEnemyShot(dist);
  shooter.getMuzzleWorldPos(_vEnemyMuzzle);
  const accuracy = Math.max(0.18, 0.52 - dist * 0.008);
  const hitPlayer = Math.random() < accuracy;
  const spread = hitPlayer ? 0.3 : 2.2;
  _vEnemyTarget.set(
    camera.position.x + (Math.random() - 0.5) * spread,
    camera.position.y + (Math.random() - 0.5) * 0.6,
    camera.position.z + (Math.random() - 0.5) * spread,
  );
  fx.spawnTracer(_vEnemyMuzzle, _vEnemyTarget, true);
  if (hitPlayer) {
    damagePlayer(shooter.damage, shooter.root.position);
  }
}

function onPickupCollect(type) {
  sound.playPickup();
  if (type === "medkit") {
    state.hp = Math.min(state.maxHp, state.hp + 35);
    showBanner("+35 HP MEDKIT", 1.1);
  } else if (type === "armor") {
    state.armor = Math.min(state.maxArmor, state.armor + 50);
    showBanner("+50 KEVLAR ARMOR", 1.1);
  } else {
    weaponSys.refillAmmo();
    state.grenades = Math.min(5, state.grenades + 1);
    showBanner("+AMMO & FRAG RESUPPLY", 1.1);
  }
}

function onGrenadeExplode(pos, rad, dmg) {
  detonateAt(pos, rad, dmg, "FRAG GRENADE");
}

function animate(now) {
  requestAnimationFrame(animate);
  const rawDt = (now - prevTime) / 1000;
  prevTime = now;
  const dt = Math.min(0.05, Math.max(0.001, rawDt));

  if (state.phase === "menu") {
    menuRenderAccum += rawDt;
    if (menuRenderAccum >= 0.033) {
      menuRenderAccum = 0;
      const t = now * 0.00018;
      camera.position.set(Math.cos(t) * 26, 13, Math.sin(t) * 26);
      camera.lookAt(0, 2, 0);
      renderer.render(scene, camera);
    }
    return;
  }

  // Zero GPU usage while paused or on game-over screen
  if (state.phase !== "playing") return;

  // Live FPS counter (updates every 0.4s)
  fpsFrames++;
  fpsAccum += rawDt;
  if (fpsAccum >= 0.4) {
    const fps = Math.round(fpsFrames / fpsAccum);
    els.fps.textContent = `FPS: ${fps}`;
    els.fps.style.color = fps >= 50 ? "#4ade80" : fps >= 30 ? "#facc15" : "#ff4d6d";
    fpsFrames = 0;
    fpsAccum = 0;
  }

  if (mouseDownLeft && weaponSys.current.def.auto) {
    fireWeapon();
  }

  const { isMoving, isSprinting } = updatePlayer(dt);
  weaponSys.update(dt, isMoving, isSprinting);

  // Wave spawner & progression
  if (state.pendingSpawns.length > 0) {
    state.spawnTimer -= dt;
    let aliveNow = 0;
    for (let i = 0; i < enemies.length; i++) if (enemies[i].alive) aliveNow++;
    if (state.spawnTimer <= 0 && aliveNow < 7) {
      spawnNextEnemy();
      state.spawnTimer = Math.max(0.75, 2.2 - state.wave * 0.12);
    }
  } else {
    let anyAlive = false;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].alive) {
        anyAlive = true;
        break;
      }
    }
    if (!anyAlive) {
      state.waveDelayTimer += dt;
      if (state.waveDelayTimer >= 3.0) {
        state.waveDelayTimer = 0;
        state.grenades = Math.min(5, state.grenades + 1);
        state.armor = Math.min(state.maxArmor, state.armor + 25);
        weaponSys.refillAmmo();
        queueWave(state.wave + 1);
      }
    }
  }

  // Update AI Enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    const keep = enemy.update(dt, player.pos, camera.position, arena.colliders, hasLineOfSight, onEnemyFire);
    if (!keep) {
      enemy.dispose(scene);
      enemies.splice(i, 1);
    }
  }

  fx.update(dt, arena.colliders, player.pos, onGrenadeExplode, onPickupCollect);

  if (state.streakTimer > 0) {
    state.streakTimer -= dt;
    if (state.streakTimer <= 0) state.streakCount = 0;
  }
  if (state.hitmarkerTimer > 0) {
    state.hitmarkerTimer -= dt;
    if (state.hitmarkerTimer <= 0) els.hitmarker.classList.remove("show");
  }
  if (state.hsPopupTimer > 0) {
    state.hsPopupTimer -= dt;
    if (state.hsPopupTimer <= 0) els.hsPopup.classList.remove("show");
  }
  if (state.bannerTimer > 0) {
    state.bannerTimer -= dt;
    if (state.bannerTimer <= 0) els.banner.classList.remove("show");
  }
  if (state.damageFlash > 0) {
    state.damageFlash = Math.max(0, state.damageFlash - dt * 2.2);
    els.dmgVig.style.opacity = String(state.damageFlash * 0.85);
  }
  if (state.damageDirTimer > 0) {
    state.damageDirTimer -= dt;
    if (state.damageDirTimer <= 0) els.dmgDirRing.style.opacity = "0";
  }

  // Throttle radar redraw to 15 FPS
  radarAccum += dt;
  if (radarAccum >= 0.066) {
    radarAccum = 0;
    drawRadar();
  }

  syncHud();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
