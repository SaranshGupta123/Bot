import * as THREE from "three";
import { buildOpenWorld, resolveCircleAABBs, rayHitsBuildings, ROAD_CENTERS } from "./world.js";
import { createVehicle, createCharacter } from "./entities.js";
import { sound } from "./audio.js";

// ============================================================================
// WEAPONS CATALOG
// ============================================================================

const WEAPONS = [
  {
    id: "pistol",
    name: "9MM TACTICAL PISTOL",
    magSize: 12,
    mag: 12,
    reserve: 96,
    fireRate: 0.24,
    damage: 34,
    pellets: 1,
    spread: 0.012,
    range: 140,
    auto: false,
    reloadTime: 1.15,
    color: 0xfef08a,
  },
  {
    id: "rifle",
    name: "M4A1 CARBINE",
    magSize: 30,
    mag: 30,
    reserve: 180,
    fireRate: 0.095,
    damage: 26,
    pellets: 1,
    spread: 0.022,
    range: 170,
    auto: true,
    reloadTime: 1.55,
    color: 0x38bdf8,
  },
  {
    id: "shotgun",
    name: "COMBAT SHOTGUN",
    magSize: 8,
    mag: 8,
    reserve: 48,
    fireRate: 0.62,
    damage: 20,
    pellets: 8,
    spread: 0.075,
    range: 75,
    auto: false,
    reloadTime: 1.85,
    color: 0xfb923c,
  },
  {
    id: "rpg",
    name: "RPG-7 LAUNCHER",
    magSize: 1,
    mag: 1,
    reserve: 10,
    fireRate: 1.25,
    damage: 180,
    pellets: 1,
    spread: 0.008,
    range: 200,
    auto: false,
    reloadTime: 2.1,
    explosive: true,
    color: 0xef4444,
  },
];

// ============================================================================
// TIME-OF-DAY ATMOSPHERE PRESETS
// ============================================================================

const TIME_PRESETS = [
  {
    name: "SUNSET • 18:30",
    skyTop: 0x1e1b4b,
    skyHorizon: 0xf97316,
    fogColor: 0x2d1b36,
    fogDensity: 0.0024,
    sunColor: 0xffa04a,
    sunIntensity: 2.35,
    sunPos: [140, 62, 110],
    hemiSky: 0xfb923c,
    hemiGround: 0x1e1b4b,
    hemiIntensity: 0.85,
    winEmissive: 0.9,
  },
  {
    name: "NEON NIGHT • 23:15",
    skyTop: 0x030712,
    skyHorizon: 0x1e1b4b,
    fogColor: 0x090d1e,
    fogDensity: 0.0031,
    sunColor: 0x60a5fa,
    sunIntensity: 0.95,
    sunPos: [-90, 120, -70],
    hemiSky: 0x38bdf8,
    hemiGround: 0x0f172a,
    hemiIntensity: 0.55,
    winEmissive: 1.55,
  },
  {
    name: "DAYLIGHT • 13:00",
    skyTop: 0x0284c7,
    skyHorizon: 0xbae6fd,
    fogColor: 0x93c5fd,
    fogDensity: 0.0014,
    sunColor: 0xfffbeb,
    sunIntensity: 2.9,
    sunPos: [110, 175, 90],
    hemiSky: 0x7dd3fc,
    hemiGround: 0x334155,
    hemiIntensity: 1.05,
    winEmissive: 0.18,
  },
];

// ============================================================================
// DOM ELEMENTS
// ============================================================================

const canvas = document.getElementById("game-canvas");
const startOverlay = document.getElementById("start-overlay");
const wastedOverlay = document.getElementById("wasted-overlay");
const btnPlay = document.getElementById("btn-play");
const btnGfx = document.getElementById("btn-gfx");
const btnRespawn = document.getElementById("btn-respawn");
const damageVig = document.getElementById("damage-vignette");
const hitMarker = document.getElementById("hit-marker");
const crosshair = document.getElementById("crosshair");
const interactPrompt = document.getElementById("interact-prompt");
const toastBanner = document.getElementById("toast-banner");
const missionBanner = document.getElementById("mission-banner");
const missionTitleEl = document.getElementById("mission-title");
const missionDescEl = document.getElementById("mission-desc");
const missionProgEl = document.getElementById("mission-progress");

const wantedStarsEl = document.getElementById("wanted-stars");
const starEls = Array.from(wantedStarsEl.querySelectorAll(".star"));
const cashEl = document.getElementById("cash-display");
const weaponNameEl = document.getElementById("weapon-name");
const ammoMagEl = document.getElementById("ammo-mag");
const ammoResEl = document.getElementById("ammo-res");
const wSlotEls = Array.from(document.querySelectorAll(".wslot"));
const timeBadgeEl = document.getElementById("time-badge");

const healthFill = document.getElementById("health-fill");
const healthText = document.getElementById("health-text");
const armorFill = document.getElementById("armor-fill");
const armorText = document.getElementById("armor-text");

const vehicleHud = document.getElementById("vehicle-hud");
const vehNameEl = document.getElementById("veh-name");
const vehSpeedEl = document.querySelector("#veh-speed span");
const nitroFill = document.getElementById("nitro-fill");
const hullFill = document.getElementById("hull-fill");

const minimapCanvas = document.getElementById("minimap");
const mmCtx = minimapCanvas.getContext("2d");

// ============================================================================
// THREE.JS RENDERER & SCENE SETUP
// ============================================================================

let graphicsUltra = true;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.2, 620);

// Gradient Sky Dome
const skyGeo = new THREE.SphereGeometry(520, 24, 16);
const skyUniforms = {
  topColor: { value: new THREE.Color(0x1e1b4b) },
  bottomColor: { value: new THREE.Color(0xf97316) },
};
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: skyUniforms,
  vertexShader: `
    varying vec3 vPos;
    void main() {
      vPos = position;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    varying vec3 vPos;
    void main() {
      float h = clamp(normalize(vPos).y * 1.4 + 0.15, 0.0, 1.0);
      gl_FragColor = vec4(mix(bottomColor, topColor, pow(h, 0.7)), 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(skyGeo, skyMat);
scene.add(skyDome);

// Lighting (Sun + Hemisphere + Muzzle Flash PointLight)
const hemiLight = new THREE.HemisphereLight(0xfb923c, 0x1e1b4b, 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight(0xffa04a, 2.35);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 360;
const shadowExtent = 95;
sunLight.shadow.camera.left = -shadowExtent;
sunLight.shadow.camera.right = shadowExtent;
sunLight.shadow.camera.top = shadowExtent;
sunLight.shadow.camera.bottom = -shadowExtent;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

const flashLight = new THREE.PointLight(0xffaa33, 0, 26);
scene.add(flashLight);

// Build the Open-World City
const world = buildOpenWorld(scene);

let timeIdx = 0;
function applyTimeOfDay(idx) {
  timeIdx = ((idx % TIME_PRESETS.length) + TIME_PRESETS.length) % TIME_PRESETS.length;
  const p = TIME_PRESETS[timeIdx];
  skyUniforms.topColor.value.setHex(p.skyTop);
  skyUniforms.bottomColor.value.setHex(p.skyHorizon);
  scene.fog = new THREE.FogExp2(p.fogColor, p.fogDensity);
  sunLight.color.setHex(p.sunColor);
  sunLight.intensity = p.sunIntensity;
  hemiLight.color.setHex(p.hemiSky);
  hemiLight.groundColor.setHex(p.hemiGround);
  hemiLight.intensity = p.hemiIntensity;
  for (const m of world.buildingMaterials) m.emissiveIntensity = p.winEmissive;
  world.bulbMat.emissiveIntensity = timeIdx === 2 ? 0.3 : 2.5;
  timeBadgeEl.textContent = `${p.name} [T]`;
}
applyTimeOfDay(0);

// ============================================================================
// GAME STATE & ENTITIES
// ============================================================================

const player = createCharacter("player", -42, -22);
player.hp = 100;
player.maxHp = 100;
player.armor = 100;
player.cash = 2500;
scene.add(player.mesh);

const vehicles = [];
const npcs = [];
const tracers = [];
const rockets = [];
const particles = [];

// Spawn featured parked cars near Vice Plaza
const starterCar = createVehicle("supercar", -28, -14, Math.PI / 2, 0xff1e7a);
scene.add(starterCar.mesh);
vehicles.push(starterCar);

const parkedDefs = [
  ["supercar", -58, -14, -Math.PI / 2, 0x38bdf8],
  ["muscle", 0, -24, 0, 0xf59e0b],
  ["suv", 26, -42, Math.PI, 0x334155],
  ["police", 0, 12, 0, 0x0f172a],
  ["supercar", 168, -22, 0, 0xa855f7],
];
for (const [t, x, z, r, c] of parkedDefs) {
  const v = createVehicle(t, x, z, r, c);
  scene.add(v.mesh);
  vehicles.push(v);
}

// Spawn AI Traffic cruising on the city roads
const trafficColors = [0xe11d48, 0x2563eb, 0x10b981, 0xf59e0b, 0x8b5cf6, 0x64748b, 0xf8fafc];
for (let i = 0; i < 12; i++) {
  const axisNS = i % 2 === 0;
  const rc = ROAD_CENTERS[i % ROAD_CENTERS.length];
  const laneSign = i % 4 < 2 ? 1 : -1;
  const posAlong = -150 + ((i * 53) % 300);
  const x = axisNS ? rc + laneSign * 3.8 : posAlong;
  const z = axisNS ? posAlong : rc + laneSign * 3.8;
  const rotY = axisNS ? (laneSign > 0 ? 0 : Math.PI) : laneSign > 0 ? Math.PI / 2 : -Math.PI / 2;
  const types = ["muscle", "suv", "supercar"];
  const v = createVehicle(types[i % 3], x, z, rotY, trafficColors[i % trafficColors.length]);
  v.isTraffic = true;
  v.speed = 11 + (i % 4) * 2.5;
  scene.add(v.mesh);
  vehicles.push(v);
}

// Spawn Civilians strolling around city blocks
for (let i = 0; i < 18; i++) {
  const rx = -150 + ((i * 71) % 300);
  const rz = -150 + ((i * 97) % 300);
  const res = resolveCircleAABBs(rx, rz, 1.5, world.colliders);
  const civ = createCharacter("civilian", res.x, res.z);
  scene.add(civ.mesh);
  npcs.push(civ);
}

// Runtime Player Control State
let activeVehicle = null;
let weaponIdx = 1; // M4A1 Carbine default
let fireTimer = 0;
let reloadTimer = 0;
let camYaw = 0;
let camPitch = 0.22;
let camDistanceMode = 0; // 0 = standard, 1 = far
let isAiming = false;
let isFiring = false;
let isPlaying = false;
let isWasted = false;
let shakeMag = 0;
let hitMarkerTimer = 0;
let flashTimer = 0;
let toastTimer = 0;
let resprayCooldown = 0;

// Wanted System (0..5 Stars)
let wantedHeat = 0;
let wantedStars = 0;
let wantedDecayTimer = 0;
let policeSpawnTimer = 0;

// Active Mission State
let missionCycleIdx = 0;
let currentMission = null; // { type, title, desc, targets, checkpoints, cpIdx, timer, reward, markers }
const missionMarkersGroup = new THREE.Group();
scene.add(missionMarkersGroup);

// Keyboard & Pointer Input
const keys = {};
window.addEventListener("keydown", (e) => {
  const code = e.code;
  keys[code] = true;
  if (!isPlaying || isWasted) return;
  if (code === "Digit1") selectWeapon(0);
  if (code === "Digit2") selectWeapon(1);
  if (code === "Digit3") selectWeapon(2);
  if (code === "Digit4") selectWeapon(3);
  if (code === "KeyR") startReload();
  if (code === "KeyF") toggleVehicle();
  if (code === "KeyT") { applyTimeOfDay(timeIdx + 1); showToast(`TIME: ${TIME_PRESETS[timeIdx].name}`); }
  if (code === "KeyQ") toggleGraphics();
  if (code === "KeyV") { camDistanceMode = (camDistanceMode + 1) % 2; showToast(camDistanceMode ? "CAMERA: WIDE CINEMATIC" : "CAMERA: STANDARD"); }
  if (code === "KeyM") startNextMission();
});

window.addEventListener("keyup", (e) => {
  keys[e.code] = false;
});

window.addEventListener("wheel", (e) => {
  if (!isPlaying || isWasted) return;
  const dir = e.deltaY > 0 ? 1 : -1;
  selectWeapon((weaponIdx + dir + WEAPONS.length) % WEAPONS.length);
});

window.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas) return;
  const sens = isAiming ? 0.0014 : 0.0023;
  camYaw -= e.movementX * sens;
  camPitch = Math.max(-0.32, Math.min(0.82, camPitch + e.movementY * sens));
});

window.addEventListener("mousedown", (e) => {
  if (!isPlaying || isWasted) return;
  if (document.pointerLockElement !== canvas) {
    canvas.requestPointerLock?.();
    return;
  }
  if (e.button === 0) {
    isFiring = true;
    tryFireWeapon();
  } else if (e.button === 2) {
    isAiming = true;
    crosshair.classList.add("ads");
  }
});

window.addEventListener("mouseup", (e) => {
  if (e.button === 0) isFiring = false;
  if (e.button === 2) {
    isAiming = false;
    crosshair.classList.remove("ads");
  }
});

window.addEventListener("contextmenu", (e) => e.preventDefault());

document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement !== canvas && isPlaying && !isWasted) {
    isFiring = false;
    isAiming = false;
    crosshair.classList.remove("ads");
    startOverlay.classList.remove("hidden");
    btnPlay.textContent = "▶ RESUME OPEN WORLD";
  }
});

btnPlay.addEventListener("click", () => {
  sound.init();
  isPlaying = true;
  startOverlay.classList.add("hidden");
  canvas.requestPointerLock?.();
  showToast("WELCOME TO NEON VICE — PRESS [M] FOR MISSIONS, [F] TO DRIVE!");
});

btnGfx.addEventListener("click", toggleGraphics);
btnRespawn.addEventListener("click", respawnPlayer);

function toggleGraphics() {
  graphicsUltra = !graphicsUltra;
  renderer.setPixelRatio(graphicsUltra ? Math.min(window.devicePixelRatio || 1, 2) : 1);
  renderer.shadowMap.enabled = graphicsUltra;
  btnGfx.textContent = graphicsUltra ? "GRAPHICS: ULTRA" : "GRAPHICS: HIGH FPS";
  showToast(graphicsUltra ? "GRAPHICS: ULTRA PBR + SHADOWS" : "GRAPHICS: HIGH FPS MODE");
}

function showToast(msg, duration = 3.2) {
  toastBanner.textContent = msg;
  toastBanner.classList.remove("hidden");
  toastTimer = duration;
}

function selectWeapon(idx) {
  if (idx === weaponIdx) return;
  weaponIdx = idx;
  reloadTimer = 0;
  updateWeaponVisual();
  updateHud();
}

function updateWeaponVisual() {
  const w = WEAPONS[weaponIdx];
  const { gunBody, barrel } = player.parts;
  if (w.id === "pistol") {
    gunBody.scale.set(0.8, 0.8, 0.5);
    barrel.scale.set(0.8, 0.8, 0.45);
  } else if (w.id === "rifle") {
    gunBody.scale.set(1.0, 1.0, 1.05);
    barrel.scale.set(1.0, 1.0, 1.15);
  } else if (w.id === "shotgun") {
    gunBody.scale.set(1.3, 1.15, 1.15);
    barrel.scale.set(1.4, 1.4, 1.0);
  } else {
    gunBody.scale.set(1.6, 1.6, 1.85);
    barrel.scale.set(2.2, 2.2, 1.6);
  }
}
updateWeaponVisual();

function startReload() {
  const w = WEAPONS[weaponIdx];
  if (reloadTimer > 0 || w.mag >= w.magSize || w.reserve <= 0) return;
  reloadTimer = w.reloadTime;
  sound.playReload();
  showToast(`RELOADING ${w.name}...`, 1.4);
}

// ============================================================================
// FX HELPERS (Tracers, Particles, Explosions)
// ============================================================================

function spawnTracer(start, end, color = 0x38bdf8) {
  const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
  const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.92 });
  const line = new THREE.Line(geo, mat);
  scene.add(line);
  tracers.push({ line, life: 0.085 });
}

function spawnParticles(pos, color, count = 10, speed = 8, size = 0.25, life = 0.55) {
  const geo = new THREE.BoxGeometry(size, size, size);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(pos);
    scene.add(m);
    particles.push({
      mesh: m,
      vx: (Math.random() - 0.5) * speed * 2,
      vy: Math.random() * speed * 1.1 + 1.5,
      vz: (Math.random() - 0.5) * speed * 2,
      life,
      maxLife: life,
    });
  }
}

function triggerExplosion(pos, radius = 14, maxDamage = 180) {
  sound.playExplosion();
  shakeMag = Math.max(shakeMag, 0.75);
  flashLight.position.set(pos.x, pos.y + 2, pos.z);
  flashLight.color.setHex(0xff5500);
  flashLight.intensity = 18;
  flashTimer = 0.22;

  spawnParticles(pos, 0xff6b00, 26, 16, 0.65, 0.85);
  spawnParticles(pos, 0xfacc15, 18, 12, 0.45, 0.65);
  spawnParticles(pos, 0x1e293b, 16, 8, 0.9, 1.1);

  // Expanding shockwave ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.5, 1.6, 24),
    new THREE.MeshBasicMaterial({ color: 0xfb923c, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pos.x, 0.45, pos.z);
  scene.add(ring);
  particles.push({ mesh: ring, vx: 0, vy: 0, vz: 0, life: 0.4, maxLife: 0.4, expandRate: 34 });

  // Splash damage to NPCs
  for (const npc of npcs) {
    if (!npc.alive) continue;
    const d = Math.hypot(npc.x - pos.x, npc.z - pos.z);
    if (d < radius) {
      damageNpc(npc, maxDamage * (1 - d / radius));
    }
  }
  // Splash damage to Vehicles
  for (const v of vehicles) {
    if (v.destroyed) continue;
    const d = Math.hypot(v.x - pos.x, v.z - pos.z);
    if (d < radius) {
      damageVehicle(v, maxDamage * 1.1 * (1 - d / radius));
    }
  }
  // Splash damage to Player
  const pPos = activeVehicle ? activeVehicle : player;
  const pd = Math.hypot(pPos.x - pos.x, pPos.z - pos.z);
  if (pd < radius * 0.75) {
    damagePlayer(Math.round(55 * (1 - pd / (radius * 0.75))));
  }
  addWantedHeat(18);
}

// ============================================================================
// COMBAT, WANTED LEVEL & DAMAGE
// ============================================================================

function addWantedHeat(amount) {
  wantedHeat = Math.min(100, wantedHeat + amount);
  wantedDecayTimer = 18;
  const newStars = wantedHeat >= 85 ? 5 : wantedHeat >= 65 ? 4 : wantedHeat >= 45 ? 3 : wantedHeat >= 25 ? 2 : wantedHeat >= 10 ? 1 : 0;
  if (newStars > wantedStars) {
    wantedStars = newStars;
    showToast(`⚠️ WANTED LEVEL: ${"★".repeat(wantedStars)} — EVADE OR VISIT LS CUSTOMS!`, 3.5);
  }
  updateHud();
}

function showHitMarker(kill = false) {
  hitMarker.classList.toggle("kill", kill);
  hitMarker.style.opacity = "1";
  hitMarkerTimer = 0.14;
  sound.playHit(kill);
}

function damagePlayer(amount) {
  if (isWasted || amount <= 0) return;
  let rem = amount;
  if (player.armor > 0) {
    const absorbed = Math.min(player.armor, rem);
    player.armor -= absorbed;
    rem -= absorbed;
  }
  player.hp = Math.max(0, player.hp - rem);
  damageVig.style.opacity = "0.9";
  setTimeout(() => { damageVig.style.opacity = "0"; }, 180);

  if (player.hp <= 0) {
    triggerWasted();
  }
  updateHud();
}

function triggerWasted() {
  isWasted = true;
  isFiring = false;
  if (document.pointerLockElement === canvas) document.exitPointerLock?.();
  if (activeVehicle) exitVehicle();
  player.cash = Math.max(0, player.cash - 500);
  wastedOverlay.classList.remove("hidden");
  updateHud();
}

function respawnPlayer() {
  isWasted = false;
  wastedOverlay.classList.add("hidden");
  player.hp = 100;
  player.armor = 100;
  player.x = -42;
  player.y = 0;
  player.z = -22;
  player.vy = 0;
  player.mesh.position.set(player.x, 0, player.z);
  wantedHeat = 0;
  wantedStars = 0;
  // Clear police pursuit
  for (let i = npcs.length - 1; i >= 0; i--) {
    if (npcs[i].role === "police") {
      scene.remove(npcs[i].mesh);
      npcs.splice(i, 1);
    }
  }
  // Refill starter ammo
  WEAPONS.forEach((w) => { w.mag = w.magSize; w.reserve = Math.max(w.reserve, w.magSize * 4); });
  canvas.requestPointerLock?.();
  showToast("RESPAWNED AT VICE PLAZA — ALL WANTED STARS CLEARED");
  updateHud();
}

function damageNpc(npc, dmg) {
  if (!npc.alive) return;
  npc.hp -= dmg;
  if (npc.hpBarFill) {
    const pct = Math.max(0.001, npc.hp / npc.maxHp);
    npc.hpBarFill.scale.x = pct;
  }
  spawnParticles(new THREE.Vector3(npc.x, 1.25, npc.z), 0xef4444, 5, 4, 0.16, 0.35);

  if (npc.hp <= 0) {
    npc.alive = false;
    npc.mesh.rotation.x = -Math.PI / 2;
    npc.mesh.position.y = 0.25;
    if (npc.hpBarGroup) npc.hpBarGroup.visible = false;
    showHitMarker(true);

    const reward = npc.role === "gang" ? 250 : npc.role === "police" ? 150 : 75;
    player.cash += reward;
    sound.playCash();
    if (npc.role === "civilian") addWantedHeat(14);
    else if (npc.role === "police") addWantedHeat(22);
    else addWantedHeat(6);

    setTimeout(() => {
      scene.remove(npc.mesh);
      const idx = npcs.indexOf(npc);
      if (idx >= 0) npcs.splice(idx, 1);
    }, 6000);
    updateHud();
  } else {
    showHitMarker(false);
  }
}

function damageVehicle(v, dmg) {
  if (v.destroyed) return;
  v.hull -= dmg;
  if (v.hull <= 0) {
    v.destroyed = true;
    v.hull = 0;
    v.speed = 0;
    v.bodyMat.color.setHex(0x1f2937);
    if (activeVehicle === v) {
      exitVehicle();
      damagePlayer(45);
    }
    triggerExplosion(new THREE.Vector3(v.x, v.y + 1, v.z), 15, 160);
    if (v.isMissionTarget) {
      checkMissionProgress();
    }
  }
}

function tryFireWeapon() {
  if (activeVehicle || fireTimer > 0 || reloadTimer > 0) return;
  const w = WEAPONS[weaponIdx];
  if (w.mag <= 0) {
    startReload();
    return;
  }
  w.mag--;
  fireTimer = w.fireRate;
  sound.playShot(w.id);

  // Align player toward aim yaw
  player.rotY = camYaw + Math.PI;
  player.mesh.rotation.y = player.rotY;

  // Muzzle world origin
  const muzzle = new THREE.Vector3(
    player.x + Math.sin(player.rotY) * 0.8 + Math.cos(player.rotY) * 0.35,
    player.y + 1.48,
    player.z + Math.cos(player.rotY) * 0.8 - Math.sin(player.rotY) * 0.35,
  );
  flashLight.position.copy(muzzle);
  flashLight.color.setHex(w.color);
  flashLight.intensity = 9;
  flashTimer = 0.06;

  // Camera center aim ray
  const camDir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();
  const bldgDist = rayHitsBuildings(camera.position, camDir, w.range, world.colliders);
  const aimPoint = camera.position.clone().addScaledVector(camDir, bldgDist);

  // Explosive RPG projectile
  if (w.explosive) {
    const dir = aimPoint.clone().sub(muzzle).normalize();
    const rMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.1, 0.8, 8).rotateX(Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xff6b00, emissiveIntensity: 2.0 }),
    );
    rMesh.position.copy(muzzle);
    rMesh.lookAt(muzzle.clone().add(dir));
    scene.add(rMesh);
    rockets.push({ mesh: rMesh, pos: muzzle.clone(), dir, speed: 68, life: 3.5 });
    camPitch = Math.min(0.82, camPitch + 0.045);
    shakeMag = Math.max(shakeMag, 0.28);
    updateHud();
    return;
  }

  // Hitscan pellets (Pistol / M4A1 / Shotgun)
  for (let p = 0; p < w.pellets; p++) {
    const dir = aimPoint.clone().sub(muzzle).normalize();
    const sp = isAiming ? w.spread * 0.45 : w.spread;
    dir.x += (Math.random() - 0.5) * sp;
    dir.y += (Math.random() - 0.5) * sp;
    dir.z += (Math.random() - 0.5) * sp;
    dir.normalize();

    let bestDist = rayHitsBuildings(muzzle, dir, w.range, world.colliders);
    let hitNpc = null;
    let hitVeh = null;

    // Check NPC cylinder hits
    for (const npc of npcs) {
      if (!npc.alive) continue;
      const toNpc = new THREE.Vector3(npc.x - muzzle.x, 1.15 - muzzle.y, npc.z - muzzle.z);
      const proj = toNpc.dot(dir);
      if (proj > 0.3 && proj < bestDist) {
        const perp = toNpc.clone().addScaledVector(dir, -proj);
        const horiz = Math.hypot(perp.x, perp.z);
        if (horiz < 0.72 && Math.abs(perp.y) < 1.1) {
          bestDist = proj;
          hitNpc = npc;
          hitVeh = null;
        }
      }
    }

    // Check Vehicle box hits
    for (const v of vehicles) {
      if (v.destroyed) continue;
      const toV = new THREE.Vector3(v.x - muzzle.x, v.y + 1.0 - muzzle.y, v.z - muzzle.z);
      const proj = toV.dot(dir);
      if (proj > 0.5 && proj < bestDist) {
        const perp = toV.clone().addScaledVector(dir, -proj);
        if (perp.length() < 2.15) {
          bestDist = proj;
          hitVeh = v;
          hitNpc = null;
        }
      }
    }

    const endPt = muzzle.clone().addScaledVector(dir, bestDist);
    spawnTracer(muzzle, endPt, w.color);

    if (hitNpc) {
      damageNpc(hitNpc, w.damage);
    } else if (hitVeh) {
      damageVehicle(hitVeh, w.damage * 0.8);
      spawnParticles(endPt, 0xfacc15, 4, 5, 0.14, 0.25);
      showHitMarker(false);
    } else if (bestDist < w.range) {
      spawnParticles(endPt, 0xfef08a, 3, 4, 0.12, 0.25);
    }
  }

  camPitch = Math.min(0.82, camPitch + (w.id === "shotgun" ? 0.035 : 0.01));
  if (w.mag === 0 && w.reserve > 0) startReload();
  updateHud();
}

// ============================================================================
// VEHICLE ENTER / EXIT
// ============================================================================

function findNearestVehicle(maxDist = 6.2) {
  let best = null;
  let bestD = maxDist;
  for (const v of vehicles) {
    if (v.destroyed) continue;
    const d = Math.hypot(v.x - player.x, v.z - player.z);
    if (d < bestD) { bestD = d; best = v; }
  }
  return best;
}

function toggleVehicle() {
  if (activeVehicle) {
    exitVehicle();
    return;
  }
  const near = findNearestVehicle(6.5);
  if (!near) return;

  activeVehicle = near;
  activeVehicle.isTraffic = false;
  player.mesh.visible = false;
  vehicleHud.classList.remove("hidden");
  vehNameEl.textContent = activeVehicle.spec.name;
  crosshair.style.opacity = "0.25";
  if (activeVehicle.isPolice) addWantedHeat(20);
  else addWantedHeat(6);
  showToast(`DRIVING: ${activeVehicle.spec.name} — [SHIFT] NITRO • [SPACE] DRIFT`);
}

function exitVehicle() {
  if (!activeVehicle) return;
  const v = activeVehicle;
  const exitX = v.x + Math.cos(v.rotY) * 2.7;
  const exitZ = v.z - Math.sin(v.rotY) * 2.7;
  const safe = resolveCircleAABBs(exitX, exitZ, 0.7, world.colliders);
  player.x = safe.x;
  player.y = 0;
  player.z = safe.z;
  player.mesh.position.set(player.x, 0, player.z);
  player.mesh.visible = true;
  activeVehicle = null;
  vehicleHud.classList.add("hidden");
  crosshair.style.opacity = "1";
}

// ============================================================================
// OPEN-WORLD MISSIONS (Gang Takedown, Neon Checkpoint Race, Armored Heist)
// ============================================================================

function clearMissionMarkers() {
  while (missionMarkersGroup.children.length) {
    missionMarkersGroup.remove(missionMarkersGroup.children[0]);
  }
}

function addBeacon(x, z, color = 0xfacc15, radius = 4.2) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.6, radius, 28),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.25;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.45, radius * 0.65, 36, 16, 1, true),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: THREE.DoubleSide }),
  );
  beam.position.y = 18;
  g.add(ring, beam);
  g.position.set(x, 0, z);
  missionMarkersGroup.add(g);
  return g;
}

function startNextMission() {
  clearMissionMarkers();
  const kind = missionCycleIdx % 3;
  missionCycleIdx++;

  if (kind === 0) {
    // Mission 1: Gang Takedown
    const targets = [];
    const basePoints = [
      [0, -84], [12, -84], [-10, -78], [4, -92], [84, -84], [76, -78],
    ];
    for (const [gx, gz] of basePoints) {
      const safe = resolveCircleAABBs(gx, gz, 1.2, world.colliders);
      const gang = createCharacter("gang", safe.x, safe.z);
      gang.isMissionTarget = true;
      scene.add(gang.mesh);
      npcs.push(gang);
      targets.push(gang);
    }
    addBeacon(0, -84, 0xef4444, 5);
    currentMission = {
      type: "gang",
      title: "MISSION: SYNDICATE TAKEDOWN",
      desc: "Eliminate the rival syndicate squad on North Boulevard",
      targets,
      reward: 1500,
      targetPos: { x: 0, z: -84 },
    };
  } else if (kind === 1) {
    // Mission 2: Neon Street Race
    const cps = [
      { x: 0, z: -84 },
      { x: 84, z: -84 },
      { x: 168, z: 0 },
      { x: 84, z: 84 },
      { x: -84, z: 84 },
      { x: -42, z: -22 },
    ];
    addBeacon(cps[0].x, cps[0].z, 0xfacc15, 6);
    currentMission = {
      type: "race",
      title: "MISSION: NEON STREET RACE",
      desc: "Blast through all 6 glowing highway checkpoints!",
      checkpoints: cps,
      cpIdx: 0,
      timer: 75,
      reward: 2000,
      targetPos: cps[0],
    };
  } else {
    // Mission 3: Armored Cash Truck Heist
    const truck = createVehicle("armored", 84, 0, 0, 0x1e3a5f);
    truck.isTraffic = true;
    truck.isMissionTarget = true;
    truck.speed = 14;
    scene.add(truck.mesh);
    vehicles.push(truck);

    const guards = [];
    for (const off of [-6, 6]) {
      const g = createCharacter("gang", 84 + off, 6);
      g.isMissionTarget = true;
      scene.add(g.mesh);
      npcs.push(g);
      guards.push(g);
    }
    currentMission = {
      type: "heist",
      title: "MISSION: ARMORED CONVOY HEIST",
      desc: "Intercept and destroy the Vice Bank Armored Truck (Use RPG [4] or Rifle!)",
      truck,
      guards,
      reward: 3000,
      targetPos: { x: truck.x, z: truck.z },
    };
  }

  missionBanner.classList.remove("hidden");
  showToast(`🎯 STARTED: ${currentMission.title}`);
  updateMissionHud();
}

function checkMissionProgress() {
  if (!currentMission) return;
  const pPos = activeVehicle || player;

  if (currentMission.type === "gang") {
    const alive = currentMission.targets.filter((t) => t.alive);
    if (alive.length > 0) {
      currentMission.targetPos = { x: alive[0].x, z: alive[0].z };
    } else {
      completeMission();
      return;
    }
  } else if (currentMission.type === "race") {
    const cp = currentMission.checkpoints[currentMission.cpIdx];
    const d = Math.hypot(pPos.x - cp.x, pPos.z - cp.z);
    if (d < 8.5) {
      sound.playCash();
      currentMission.cpIdx++;
      clearMissionMarkers();
      if (currentMission.cpIdx >= currentMission.checkpoints.length) {
        completeMission();
        return;
      }
      const next = currentMission.checkpoints[currentMission.cpIdx];
      addBeacon(next.x, next.z, 0xfacc15, 6);
      currentMission.targetPos = next;
      showToast(`CHECKPOINT ${currentMission.cpIdx}/${currentMission.checkpoints.length} CLEARED!`, 1.4);
    }
  } else if (currentMission.type === "heist") {
    if (currentMission.truck.destroyed) {
      completeMission();
      return;
    }
    currentMission.targetPos = { x: currentMission.truck.x, z: currentMission.truck.z };
  }
  updateMissionHud();
}

function completeMission() {
  const m = currentMission;
  currentMission = null;
  clearMissionMarkers();
  missionBanner.classList.add("hidden");
  player.cash += m.reward;
  sound.playCash();
  showToast(`🏆 MISSION PASSED! +$${m.reward.toLocaleString()} — Press [M] for Next Mission!`, 4.5);
  updateHud();
}

function updateMissionHud() {
  if (!currentMission) return;
  missionTitleEl.textContent = currentMission.title;
  missionDescEl.textContent = currentMission.desc;
  if (currentMission.type === "gang") {
    const left = currentMission.targets.filter((t) => t.alive).length;
    missionProgEl.textContent = `TARGETS REMAINING: ${left} / ${currentMission.targets.length} • REWARD: $${currentMission.reward.toLocaleString()}`;
  } else if (currentMission.type === "race") {
    missionProgEl.textContent = `CHECKPOINT ${currentMission.cpIdx + 1}/${currentMission.checkpoints.length} • TIME: ${Math.ceil(currentMission.timer)}s • REWARD: $${currentMission.reward.toLocaleString()}`;
  } else if (currentMission.type === "heist") {
    const hpPct = Math.max(0, Math.round((currentMission.truck.hull / currentMission.truck.maxHull) * 100));
    missionProgEl.textContent = `ARMORED TRUCK HULL: ${hpPct}% • REWARD: $${currentMission.reward.toLocaleString()}`;
  }
}

// ============================================================================
// HUD & ROTATING RADAR MINIMAP
// ============================================================================

function updateHud() {
  cashEl.textContent = `$${player.cash.toLocaleString("en-US")}`;
  const w = WEAPONS[weaponIdx];
  weaponNameEl.textContent = reloadTimer > 0 ? `${w.name} (RELOADING)` : w.name;
  ammoMagEl.textContent = w.mag;
  ammoResEl.textContent = w.reserve;
  wSlotEls.forEach((el, i) => el.classList.toggle("active", i === weaponIdx));

  starEls.forEach((el, i) => el.classList.toggle("active", i < wantedStars));
  wantedStarsEl.classList.toggle("flashing", wantedStars > 0);

  healthFill.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  healthText.textContent = Math.ceil(player.hp);
  armorFill.style.width = `${Math.max(0, player.armor)}%`;
  armorText.textContent = Math.ceil(player.armor);
}
updateHud();

function drawMinimap() {
  const W = minimapCanvas.width;
  const H = minimapCanvas.height;
  const cx = W / 2;
  const cy = H / 2;
  const scale = 0.72; // pixels per meter
  const p = activeVehicle || player;

  mmCtx.fillStyle = "#0b1120";
  mmCtx.fillRect(0, 0, W, H);

  mmCtx.save();
  mmCtx.translate(cx, cy);
  mmCtx.rotate(camYaw);

  // Ocean strip on east
  mmCtx.fillStyle = "#075985";
  mmCtx.fillRect((235 - p.x) * scale, (-300 - p.z) * scale, 220 * scale, 600 * scale);

  // Roads
  mmCtx.fillStyle = "#334155";
  for (const rc of ROAD_CENTERS) {
    mmCtx.fillRect((rc - 8 - p.x) * scale, (-200 - p.z) * scale, 16 * scale, 400 * scale);
    mmCtx.fillRect((-200 - p.x) * scale, (rc - 8 - p.z) * scale, 400 * scale, 16 * scale);
  }

  // Buildings
  mmCtx.fillStyle = "#1e293b";
  for (const b of world.colliders) {
    mmCtx.fillRect((b.minX - p.x) * scale, (b.minZ - p.z) * scale, (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
  }

  // LS Customs Respray (Green Square)
  mmCtx.fillStyle = "#22c55e";
  mmCtx.fillRect((world.resprayZone.x - p.x) * scale - 5, (world.resprayZone.z - p.z) * scale - 5, 10, 10);

  // Mission Target (Yellow Pulse)
  if (currentMission?.targetPos) {
    mmCtx.fillStyle = "#facc15";
    mmCtx.beginPath();
    mmCtx.arc((currentMission.targetPos.x - p.x) * scale, (currentMission.targetPos.z - p.z) * scale, 6, 0, Math.PI * 2);
    mmCtx.fill();
  }

  // Vehicles
  for (const v of vehicles) {
    if (v.destroyed || v === activeVehicle) continue;
    mmCtx.fillStyle = v.isPolice ? (Math.floor(performance.now() / 220) % 2 === 0 ? "#ef4444" : "#38bdf8") : v.isMissionTarget ? "#facc15" : "#94a3b8";
    mmCtx.fillRect((v.x - p.x) * scale - 2.5, (v.z - p.z) * scale - 2.5, 5, 5);
  }

  // Hostiles
  for (const n of npcs) {
    if (!n.alive || n.role === "civilian") continue;
    mmCtx.fillStyle = n.role === "police" ? "#38bdf8" : "#ef4444";
    mmCtx.beginPath();
    mmCtx.arc((n.x - p.x) * scale, (n.z - p.z) * scale, 3.2, 0, Math.PI * 2);
    mmCtx.fill();
  }

  mmCtx.restore();

  // Player center arrow
  mmCtx.fillStyle = "#ffffff";
  mmCtx.beginPath();
  mmCtx.moveTo(cx, cy - 8);
  mmCtx.lineTo(cx - 5.5, cy + 6);
  mmCtx.lineTo(cx, cy + 3);
  mmCtx.lineTo(cx + 5.5, cy + 6);
  mmCtx.closePath();
  mmCtx.fill();
}

// ============================================================================
// MAIN 60FPS GAME LOOP
// ============================================================================

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  // Shimmering ocean animation
  world.oceanMesh.position.y = -0.35 + Math.sin(elapsed * 1.4) * 0.14;

  // Timers
  if (fireTimer > 0) fireTimer -= dt;
  if (resprayCooldown > 0) resprayCooldown -= dt;
  if (reloadTimer > 0) {
    reloadTimer -= dt;
    if (reloadTimer <= 0) {
      const w = WEAPONS[weaponIdx];
      const need = w.magSize - w.mag;
      const take = Math.min(need, w.reserve);
      w.mag += take;
      w.reserve -= take;
      updateHud();
    }
  }
  if (flashTimer > 0) {
    flashTimer -= dt;
    if (flashTimer <= 0) flashLight.intensity = 0;
  }
  if (hitMarkerTimer > 0) {
    hitMarkerTimer -= dt;
    if (hitMarkerTimer <= 0) hitMarker.style.opacity = "0";
  }
  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) toastBanner.classList.add("hidden");
  }
  if (shakeMag > 0) shakeMag = Math.max(0, shakeMag - dt * 1.8);

  if (isPlaying && !isWasted) {
    // Full-auto rifle fire while holding LMB
    if (isFiring && WEAPONS[weaponIdx].auto) tryFireWeapon();

    // ==================== PLAYER MOVEMENT OR DRIVING ====================
    if (!activeVehicle) {
      let mx = 0;
      let mz = 0;
      if (keys["KeyW"] || keys["ArrowUp"]) mz -= 1;
      if (keys["KeyS"] || keys["ArrowDown"]) mz += 1;
      if (keys["KeyA"] || keys["ArrowLeft"]) mx -= 1;
      if (keys["KeyD"] || keys["ArrowRight"]) mx += 1;

      const moving = mx !== 0 || mz !== 0;
      const sprint = Boolean(keys["ShiftLeft"] || keys["ShiftRight"]) && !isAiming;
      const moveSpeed = isAiming ? 5.2 : sprint ? 13.2 : 8.4;

      if (moving) {
        const len = Math.hypot(mx, mz);
        mx /= len;
        mz /= len;
        const sinY = Math.sin(camYaw);
        const cosY = Math.cos(camYaw);
        const wx = mx * cosY + mz * sinY;
        const wz = -mx * sinY + mz * cosY;

        const res = resolveCircleAABBs(player.x + wx * moveSpeed * dt, player.z + wz * moveSpeed * dt, 0.55, world.colliders);
        player.x = res.x;
        player.z = res.z;

        const targetRot = isAiming ? camYaw + Math.PI : Math.atan2(wx, wz);
        let diff = targetRot - player.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.rotY += diff * Math.min(1, dt * 12);

        // Walking / sprinting limb swing
        player.animPhase += dt * (sprint ? 14 : 9);
        const swing = Math.sin(player.animPhase) * 0.65;
        player.parts.leftLeg.rotation.x = swing;
        player.parts.rightLeg.rotation.x = -swing;
        player.parts.leftArm.rotation.x = -swing * 0.6;
      } else {
        player.parts.leftLeg.rotation.x *= 0.82;
        player.parts.rightLeg.rotation.x *= 0.82;
        player.parts.leftArm.rotation.x *= 0.82;
        if (isAiming) player.rotY = camYaw + Math.PI;
      }

      // Jump & gravity
      if (keys["Space"] && player.y <= 0.01) player.vy = 9.2;
      player.vy -= 24 * dt;
      player.y = Math.max(0, player.y + player.vy * dt);
      if (player.y === 0) player.vy = 0;

      player.mesh.position.set(player.x, player.y, player.z);
      player.mesh.rotation.y = player.rotY;

      // Nearby car enter prompt
      const nearCar = findNearestVehicle(6.2);
      if (nearCar) {
        interactPrompt.innerHTML = `Press <span>F</span> to Enter ${nearCar.spec.name}`;
        interactPrompt.classList.remove("hidden");
      } else {
        interactPrompt.classList.add("hidden");
      }
    } else {
      interactPrompt.classList.add("hidden");
      const v = activeVehicle;
      const accelIn = (keys["KeyW"] || keys["ArrowUp"] ? 1 : 0) - (keys["KeyS"] || keys["ArrowDown"] ? 1 : 0);
      const steerIn = (keys["KeyA"] || keys["ArrowLeft"] ? 1 : 0) - (keys["KeyD"] || keys["ArrowRight"] ? 1 : 0);
      const handbrake = Boolean(keys["Space"]);
      const nitro = Boolean(keys["ShiftLeft"] || keys["ShiftRight"]) && accelIn > 0 && v.nitro > 1;

      const maxSpd = v.spec.maxSpeed * (nitro ? 1.42 : 1.0);
      if (accelIn > 0) v.speed += v.spec.accel * (nitro ? 1.75 : 1.0) * dt;
      else if (accelIn < 0) v.speed -= v.spec.accel * 1.25 * dt;
      else v.speed *= Math.pow(0.28, dt);

      if (handbrake) v.speed *= Math.pow(0.18, dt);
      v.speed = Math.max(-16, Math.min(maxSpd, v.speed));

      if (nitro) v.nitro = Math.max(0, v.nitro - 26 * dt);
      else v.nitro = Math.min(100, v.nitro + 11 * dt);
      v.flames.forEach((f) => { f.visible = nitro; if (nitro) f.scale.y = 0.8 + Math.random() * 0.7; });

      // Turning proportional to velocity
      const steerFactor = Math.min(1, Math.abs(v.speed) / 6) * (v.speed >= 0 ? 1 : -1);
      v.rotY += steerIn * v.spec.turnRate * (handbrake ? 1.45 : 1.0) * steerFactor * dt;

      const vx = Math.sin(v.rotY) * v.speed;
      const vz = Math.cos(v.rotY) * v.speed;
      const res = resolveCircleAABBs(v.x + vx * dt, v.z + vz * dt, 1.9, world.colliders);
      if (res.hit && Math.abs(v.speed) > 12) {
        damageVehicle(v, Math.abs(v.speed) * 0.45);
        v.speed *= -0.32;
        shakeMag = Math.max(shakeMag, 0.25);
        spawnParticles(new THREE.Vector3(v.x, 1, v.z), 0xfacc15, 6, 6, 0.16, 0.3);
      }
      v.x = res.x;
      v.z = res.z;

      // Stunt ramp launches!
      if (v.y <= 0.15 && Math.abs(v.speed) > 18) {
        for (const r of world.ramps) {
          if (Math.hypot(v.x - r.x, v.z - r.z) < r.radius) {
            v.vy = r.boostY + Math.abs(v.speed) * 0.16;
            player.cash += 250;
            sound.playCash();
            showToast("🚀 INSANE STUNT JUMP! +$250");
            updateHud();
            break;
          }
        }
      }
      v.vy -= 22 * dt;
      v.y = Math.max(0, v.y + v.vy * dt);
      if (v.y === 0) v.vy = 0;

      v.mesh.position.set(v.x, v.y, v.z);
      v.mesh.rotation.y = v.rotY;
      v.mesh.rotation.x = v.y > 0.2 ? -v.vy * 0.025 : 0;
      v.wheels.forEach((w) => { w.rotation.x += v.speed * dt * 1.4; });

      // Keep player synced to car
      player.x = v.x;
      player.y = v.y;
      player.z = v.z;

      // Smoothly follow car behind unless mouse is moving
      const targetCamYaw = v.rotY + Math.PI;
      let yDiff = targetCamYaw - camYaw;
      while (yDiff > Math.PI) yDiff -= Math.PI * 2;
      while (yDiff < -Math.PI) yDiff += Math.PI * 2;
      camYaw += yDiff * Math.min(1, dt * 2.4);

      // Vehicle Ramming NPCs
      if (Math.abs(v.speed) > 11) {
        for (const npc of npcs) {
          if (!npc.alive) continue;
          if (Math.hypot(npc.x - v.x, npc.z - v.z) < 2.2) {
            damageNpc(npc, 120);
          }
        }
      }

      // LS Customs Respray Garage check
      if (resprayCooldown <= 0 && Math.hypot(v.x - world.resprayZone.x, v.z - world.resprayZone.z) < world.resprayZone.radius) {
        resprayCooldown = 8;
        v.hull = v.maxHull;
        v.nitro = 100;
        const freshColors = [0xff1e7a, 0x38bdf8, 0xfacc15, 0x22c55e, 0xa855f7, 0xf97316];
        v.bodyMat.color.setHex(freshColors[Math.floor(Math.random() * freshColors.length)]);
        wantedHeat = 0;
        wantedStars = 0;
        for (let i = npcs.length - 1; i >= 0; i--) {
          if (npcs[i].role === "police") {
            scene.remove(npcs[i].mesh);
            npcs.splice(i, 1);
          }
        }
        sound.playCash();
        showToast("🔧 LS CUSTOMS: REPAIRED, RESPRAYED & WANTED STARS CLEARED!", 4);
        updateHud();
      }

      // Update Vehicle HUD
      const kmh = Math.round(Math.abs(v.speed) * 4.2);
      vehSpeedEl.textContent = kmh;
      nitroFill.style.width = `${v.nitro}%`;
      hullFill.style.width = `${Math.max(0, (v.hull / v.maxHull) * 100)}%`;
      sound.updateContinuous(true, kmh, nitro, wantedStars > 0 ? 0.8 : 0);
    }

    if (!activeVehicle) {
      sound.updateContinuous(false, 0, false, wantedStars > 0 ? 0.5 : 0);
    }

    // ==================== PICKUPS ====================
    const pPos = activeVehicle || player;
    for (const pk of world.pickups) {
      if (!pk.active) {
        if (elapsed > pk.respawnAt) { pk.active = true; pk.mesh.visible = true; }
        continue;
      }
      pk.mesh.rotation.y += dt * 2.2;
      pk.mesh.position.y = 1.35 + Math.sin(elapsed * 3 + pk.x) * 0.25;
      if (Math.hypot(pPos.x - pk.x, pPos.z - pk.z) < 2.6) {
        pk.active = false;
        pk.mesh.visible = false;
        pk.respawnAt = elapsed + 22;
        sound.playCash();
        if (pk.type === "health") { player.hp = Math.min(100, player.hp + 50); showToast("💚 MEDKIT: +50 HEALTH"); }
        if (pk.type === "armor") { player.armor = Math.min(100, player.armor + 50); showToast("🛡️ ARMOR VEST: +50 ARMOR"); }
        if (pk.type === "ammo") { WEAPONS.forEach((w) => { w.reserve += w.magSize * 2; }); showToast("🔫 AMMO CRATE REFILLED!"); }
        if (pk.type === "cash") { player.cash += 350; showToast("💵 FOUND STASH: +$350"); }
        updateHud();
      }
    }

    // ==================== MISSION TIMER & PROGRESS ====================
    if (currentMission) {
      if (currentMission.type === "race") {
        currentMission.timer -= dt;
        if (currentMission.timer <= 0) {
          showToast("⌛ MISSION FAILED — TIME RAN OUT! Press [M] to Retry", 3.5);
          currentMission = null;
          clearMissionMarkers();
          missionBanner.classList.add("hidden");
        }
      }
      checkMissionProgress();
    }

    // ==================== WANTED LEVEL & POLICE SPAWNER ====================
    if (wantedStars > 0) {
      wantedDecayTimer -= dt;
      if (wantedDecayTimer <= 0) {
        wantedHeat = Math.max(0, wantedHeat - 8 * dt);
        if (wantedHeat < 8) {
          wantedHeat = 0;
          wantedStars = 0;
          showToast("✅ ESCAPED THE POLICE — WANTED LEVEL CLEARED!");
          updateHud();
        }
      }
      policeSpawnTimer -= dt;
      const activeCops = npcs.filter((n) => n.alive && n.role === "police").length;
      const maxCops = Math.min(8, wantedStars * 2);
      if (policeSpawnTimer <= 0 && activeCops < maxCops) {
        policeSpawnTimer = Math.max(3.5, 8 - wantedStars);
        const ang = Math.random() * Math.PI * 2;
        const sx = pPos.x + Math.cos(ang) * 42;
        const sz = pPos.z + Math.sin(ang) * 42;
        const safe = resolveCircleAABBs(sx, sz, 1.4, world.colliders);
        const cop = createCharacter("police", safe.x, safe.z);
        scene.add(cop.mesh);
        npcs.push(cop);
      }
    }
  }

  // ==================== AI TRAFFIC & POLICE LIGHTBARS ====================
  for (const v of vehicles) {
    if (v.isPolice && v.redLight && v.blueLight) {
      v.sirenPhase += dt * 11;
      const onRed = Math.sin(v.sirenPhase) > 0;
      v.redLight.material.emissiveIntensity = onRed ? 4.5 : 0.2;
      v.blueLight.material.emissiveIntensity = onRed ? 0.2 : 4.5;
    }
    if (v.destroyed || v === activeVehicle || !v.isTraffic) continue;

    const nx = v.x + Math.sin(v.rotY) * v.speed * dt;
    const nz = v.z + Math.cos(v.rotY) * v.speed * dt;
    const res = resolveCircleAABBs(nx, nz, 2.0, world.colliders);
    if (res.hit || Math.abs(res.x) > 195 || Math.abs(res.z) > 195) {
      v.rotY += Math.PI / 2;
    } else {
      v.x = res.x;
      v.z = res.z;
    }
    v.mesh.position.set(v.x, v.y, v.z);
    v.mesh.rotation.y = v.rotY;
    v.wheels.forEach((w) => { w.rotation.x += v.speed * dt * 1.3; });
  }

  // ==================== NPC AI (Civilians, Gang, Police SWAT) ====================
  const targetRef = activeVehicle || player;
  for (const npc of npcs) {
    if (!npc.alive) continue;
    const dx = targetRef.x - npc.x;
    const dz = targetRef.z - npc.z;
    const dist = Math.hypot(dx, dz);

    if (npc.role === "civilian") {
      npc.aiTimer -= dt;
      if (npc.aiTimer <= 0) {
        npc.aiTimer = 2 + Math.random() * 4;
        npc.aiAngle += (Math.random() - 0.5) * 2.2;
      }
      const flee = wantedStars > 0 && dist < 24;
      const spd = flee ? 6.5 : 2.4;
      const dirA = flee ? Math.atan2(-dx, -dz) : npc.aiAngle;
      const res = resolveCircleAABBs(npc.x + Math.sin(dirA) * spd * dt, npc.z + Math.cos(dirA) * spd * dt, 0.5, world.colliders);
      if (res.hit) npc.aiAngle += Math.PI * 0.7;
      npc.x = res.x;
      npc.z = res.z;
      npc.rotY = dirA;
      npc.animPhase += dt * spd * 1.5;
      npc.parts.leftLeg.rotation.x = Math.sin(npc.animPhase) * 0.5;
      npc.parts.rightLeg.rotation.x = -Math.sin(npc.animPhase) * 0.5;
    } else {
      // Hostile Police or Gang AI
      const aggroRange = npc.role === "police" ? 90 : 70;
      if (isPlaying && !isWasted && dist < aggroRange) {
        npc.rotY = Math.atan2(dx, dz);
        if (dist > 16) {
          const spd = npc.role === "police" ? 7.6 : 6.4;
          const res = resolveCircleAABBs(
            npc.x + (dx / dist) * spd * dt,
            npc.z + (dz / dist) * spd * dt,
            0.55,
            world.colliders,
          );
          npc.x = res.x;
          npc.z = res.z;
          npc.animPhase += dt * 9;
          npc.parts.leftLeg.rotation.x = Math.sin(npc.animPhase) * 0.55;
          npc.parts.rightLeg.rotation.x = -Math.sin(npc.animPhase) * 0.55;
        }
        // Fire back if clear LOS
        npc.fireCooldown -= dt;
        if (npc.fireCooldown <= 0 && dist < 52) {
          npc.fireCooldown = npc.role === "police" ? 0.95 : 1.15;
          const origin = new THREE.Vector3(npc.x, 1.45, npc.z);
          const aim = new THREE.Vector3(targetRef.x, 1.25, targetRef.z);
          const dir = aim.clone().sub(origin).normalize();
          const bDist = rayHitsBuildings(origin, dir, dist, world.colliders);
          if (bDist >= dist - 1.5) {
            spawnTracer(origin, aim, npc.role === "police" ? 0x38bdf8 : 0xef4444);
            sound.playShot("pistol");
            if (Math.random() < (activeVehicle ? 0.35 : 0.55)) {
              if (activeVehicle) damageVehicle(activeVehicle, 6);
              else damagePlayer(npc.role === "police" ? 8 : 6);
            }
          }
        }
      }
      if (npc.hpBarGroup) npc.hpBarGroup.lookAt(camera.position);
    }

    npc.mesh.position.set(npc.x, npc.y, npc.z);
    npc.mesh.rotation.y = npc.rotY;
  }

  // ==================== ROCKETS, TRACERS & PARTICLES ====================
  for (let i = rockets.length - 1; i >= 0; i--) {
    const rk = rockets[i];
    rk.life -= dt;
    const step = rk.speed * dt;
    const hitB = rayHitsBuildings(rk.pos, rk.dir, step, world.colliders);
    rk.pos.addScaledVector(rk.dir, Math.min(step, hitB));
    rk.mesh.position.copy(rk.pos);
    spawnParticles(rk.pos, 0x94a3b8, 1, 1.2, 0.25, 0.35);

    let hitSomething = hitB < step || rk.pos.y <= 0.3 || rk.life <= 0;
    if (!hitSomething) {
      for (const v of vehicles) {
        if (!v.destroyed && Math.hypot(v.x - rk.pos.x, v.z - rk.pos.z) < 2.6 && Math.abs(rk.pos.y - (v.y + 1)) < 2) {
          hitSomething = true; break;
        }
      }
    }
    if (hitSomething) {
      scene.remove(rk.mesh);
      rockets.splice(i, 1);
      triggerExplosion(rk.pos, 16, 200);
    }
  }

  for (let i = tracers.length - 1; i >= 0; i--) {
    tracers[i].life -= dt;
    if (tracers[i].life <= 0) {
      scene.remove(tracers[i].line);
      tracers[i].line.geometry.dispose();
      tracers.splice(i, 1);
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.life -= dt;
    if (pt.life <= 0) {
      scene.remove(pt.mesh);
      particles.splice(i, 1);
      continue;
    }
    if (pt.expandRate) {
      pt.mesh.scale.addScalar(pt.expandRate * dt);
      pt.mesh.material.opacity = pt.life / pt.maxLife;
    } else {
      pt.vy -= 18 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y = Math.max(0.1, pt.mesh.position.y + pt.vy * dt);
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.scale.setScalar(pt.life / pt.maxLife);
    }
  }

  // ==================== SMOOTH THIRD-PERSON CAMERA + SHADOW FOLLOW ====================
  const focus = activeVehicle || player;
  const targetFov = activeVehicle
    ? 68 + Math.min(18, Math.abs(activeVehicle.speed) * 0.3)
    : isAiming ? 42 : 64;
  camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 10);
  camera.updateProjectionMatrix();

  const camDist = activeVehicle
    ? (camDistanceMode ? 12.5 : 9.4)
    : isAiming ? 2.5 : (camDistanceMode ? 7.8 : 5.4);
  const camHeight = activeVehicle ? 3.5 : isAiming ? 1.85 : 2.35;
  const shoulderOff = activeVehicle ? 0 : isAiming ? 0.78 : 0.62;

  const idealX = focus.x + Math.sin(camYaw) * camDist * Math.cos(camPitch) + Math.cos(camYaw) * shoulderOff;
  const idealY = focus.y + camHeight + Math.sin(camPitch) * camDist;
  const idealZ = focus.z + Math.cos(camYaw) * camDist * Math.cos(camPitch) - Math.sin(camYaw) * shoulderOff;

  const shakeX = (Math.random() - 0.5) * shakeMag;
  const shakeY = (Math.random() - 0.5) * shakeMag;

  if (!isPlaying) {
    // Cinematic orbiting camera over Vice Plaza on Title Screen!
    const orbit = elapsed * 0.16;
    camera.position.set(-42 + Math.cos(orbit) * 52, 26, -22 + Math.sin(orbit) * 52);
    camera.lookAt(-42, 6, -22);
  } else {
    camera.position.set(idealX + shakeX, Math.max(1.2, idealY + shakeY), idealZ);
    const lookX = focus.x - Math.sin(camYaw) * 14 + Math.cos(camYaw) * shoulderOff;
    const lookY = focus.y + (activeVehicle ? 1.6 : 1.55) - Math.sin(camPitch) * 10;
    const lookZ = focus.z - Math.cos(camYaw) * 14 - Math.sin(camYaw) * shoulderOff;
    camera.lookAt(lookX, lookY, lookZ);
  }

  // Keep sky dome & directional shadow frustum centered around player
  skyDome.position.copy(camera.position);
  const tp = TIME_PRESETS[timeIdx];
  sunLight.position.set(focus.x + tp.sunPos[0], tp.sunPos[1], focus.z + tp.sunPos[2]);
  sunLight.target.position.set(focus.x, 0, focus.z);

  drawMinimap();
  renderer.render(scene, camera);
}

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();
