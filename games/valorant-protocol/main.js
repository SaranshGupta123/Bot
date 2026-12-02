import * as THREE from "three";
import { createCloudGameClient } from "../shared/cloud-sdk.js";

// ============================================================================
// VALORANT PROTOCOL — 3 REALISTIC PBR MAPS, ARTICULATED AGENTS & TACTICAL MAP
// + BATTAMIZDILL CLOUD LOGIN, CROSS-GAME PROGRESSION & BACKEND SAVES
// ============================================================================
const valCareer = { wins: 0, losses: 0, roundsWon: 0, kills: 0, headshots: 0, spikesPlanted: 0, bestScore: 0, favoriteAgent: "jett", favoriteMap: "ascent" };
const cloud = createCloudGameClient({
  gameId: "valorant-protocol",
  gameTitle: "VALORANT PROTOCOL",
  onUserReady(user) {
    Object.assign(valCareer, user.games?.["valorant-protocol"] || {});
  },
});

const WEAPONS = [
  { id: "vandal", name: "VANDAL", dmg: 40, hs: 4.0, rate: 105, mag: 25, res: 75, auto: true, spread: 0.012, adsSpread: 0.003, fov: 62, sniper: false, col: 0x263240, acc: 0xff4655 },
  { id: "phantom", name: "PHANTOM", dmg: 35, hs: 3.6, rate: 84, mag: 30, res: 90, auto: true, spread: 0.01, adsSpread: 0.0028, fov: 62, sniper: false, col: 0x1e293b, acc: 0x2ee6c5 },
  { id: "operator", name: "OPERATOR", dmg: 150, hs: 3.0, rate: 1150, mag: 5, res: 20, auto: false, spread: 0.05, adsSpread: 0.0005, fov: 22, sniper: true, col: 0x17202b, acc: 0xfacc15 },
  { id: "sheriff", name: "SHERIFF", dmg: 55, hs: 2.9, rate: 250, mag: 6, res: 36, auto: false, spread: 0.014, adsSpread: 0.003, fov: 66, sniper: false, col: 0x334155, acc: 0x94a3b8 },
];

const MAPS = {
  ascent: {
    name: "ASCENT COURTYARD",
    skyTop: "#2b6cb0", skyHor: "#bfe0f7", fog: 0xaad0ea, sunCol: 0xfff3db,
    floorHex: "#cfc1ad", floorAccent: "#b9aa95", wallHex: "#e3d8c7", trimHex: 0xa64d3c, crateHex: "#149c8e",
  },
  bind: {
    name: "BIND DESERT BAZAAR",
    skyTop: "#3b82c4", skyHor: "#f7d59c", fog: 0xe6c792, sunCol: 0xffe4b5,
    floorHex: "#d6b585", floorAccent: "#be9b68", wallHex: "#d9bd96", trimHex: 0x9e5b2c, crateHex: "#0f766e",
  },
  icebox: {
    name: "ICEBOX ARCTIC PORT",
    skyTop: "#132944", skyHor: "#8cb4d6", fog: 0x7ea5c4, sunCol: 0xdff2ff,
    floorHex: "#8d9eaa", floorAccent: "#6c7f8f", wallHex: "#b7c9d6", trimHex: 0x2563eb, crateHex: "#e07a24",
  },
};

// Procedural PBR Texture & Bump Map Generator (Stonework, Tiles, Brushed Metal, Sky Dome)
function makeTileMaps(baseHex, accentHex, repeat = 14) {
  const c = document.createElement("canvas"); c.width = 256; c.height = 256;
  const b = document.createElement("canvas"); b.width = 256; b.height = 256;
  const ctx = c.getContext("2d"), bctx = b.getContext("2d");

  ctx.fillStyle = baseHex; ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = "#888"; bctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256, y = Math.random() * 256, s = 1 + Math.random() * 3;
    ctx.fillStyle = Math.random() > 0.5 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.07)";
    ctx.fillRect(x, y, s, s);
    bctx.fillStyle = Math.random() > 0.5 ? "#9c9c9c" : "#6b6b6b";
    bctx.fillRect(x, y, s, s);
  }
  ctx.strokeStyle = accentHex; ctx.lineWidth = 3;
  bctx.strokeStyle = "#333"; bctx.lineWidth = 4;
  for (let g = 0; g < 256; g += 64) {
    ctx.beginPath(); ctx.moveTo(g, 0); ctx.lineTo(g, 256); ctx.moveTo(0, g); ctx.lineTo(256, g); ctx.stroke();
    bctx.beginPath(); bctx.moveTo(g, 0); bctx.lineTo(g, 256); bctx.moveTo(0, g); bctx.lineTo(256, g); bctx.stroke();
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(repeat, repeat); map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.wrapS = bumpMap.wrapT = THREE.RepeatWrapping; bumpMap.repeat.set(repeat, repeat);
  return { map, bumpMap };
}

function makeSkyDome(topHex, horHex) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 256;
  const ctx = c.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.55, horHex);
  grad.addColorStop(1, "#1e293b");
  ctx.fillStyle = grad; ctx.fillRect(0, 0, 512, 256);
  // Soft atmospheric cloud streaks
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.ellipse(Math.random() * 512, 40 + Math.random() * 75, 25 + Math.random() * 55, 6 + Math.random() * 10, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Procedural WebAudio
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
function playSfx(freq, dur, type = "sawtooth", vol = 0.14) {
  if (audioCtx.state === "suspended") audioCtx.resume();
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, audioCtx.currentTime);
  o.frequency.exponentialRampToValueAtTime(42, audioCtx.currentTime + dur);
  g.gain.setValueAtTime(vol, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  o.connect(g); g.connect(audioCtx.destination); o.start(); o.stop(audioCtx.currentTime + dur);
}

// Renderer & Scene
const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 220);
camera.rotation.order = "YXZ";
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xeef6ff, 0x7d6e5d, 0.98);
const sun = new THREE.DirectionalLight(0xfff4de, 1.65);
sun.position.set(32, 46, 24);
const rim = new THREE.DirectionalLight(0x7cc4ff, 0.45);
rim.position.set(-28, 18, -30);
scene.add(hemi, sun, rim);

const mapGroup = new THREE.Group();
scene.add(mapGroup);
let colliders = [];
let shootables = [];
let sites = [];

function buildSelectedMap(mapKey) {
  while (mapGroup.children.length > 0) mapGroup.remove(mapGroup.children[0]);
  colliders = [];
  shootables = [];

  const cfg = MAPS[mapKey] || MAPS.ascent;
  scene.fog = new THREE.FogExp2(cfg.fog, 0.0082);
  sun.color.setHex(cfg.sunCol);

  // 360 Sky Dome
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(140, 20, 14),
    new THREE.MeshBasicMaterial({ map: makeSkyDome(cfg.skyTop, cfg.skyHor), side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  mapGroup.add(sky);

  // PBR Bump-Mapped Floor & Walls
  const floorMaps = makeTileMaps(cfg.floorHex, cfg.floorAccent, 18);
  const wallMaps = makeTileMaps(cfg.wallHex, cfg.floorAccent, 4);
  const crateMaps = makeTileMaps(cfg.crateHex, "#0a3330", 2);

  const floorMat = new THREE.MeshPhongMaterial({ map: floorMaps.map, bumpMap: floorMaps.bumpMap, bumpScale: 0.05, shininess: 22 });
  const wallMat = new THREE.MeshPhongMaterial({ map: wallMaps.map, bumpMap: wallMaps.bumpMap, bumpScale: 0.06, shininess: 18 });
  const trimMat = new THREE.MeshPhongMaterial({ color: cfg.trimHex, shininess: 35 });
  const crateMat = new THREE.MeshPhongMaterial({ map: crateMaps.map, bumpMap: crateMaps.bumpMap, bumpScale: 0.04, specular: 0x67e8f9, shininess: 70 });
  const steelMat = new THREE.MeshPhongMaterial({ color: 0x263140, specular: 0x8fa3b8, shininess: 80 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(78, 78), floorMat);
  floor.rotation.x = -Math.PI / 2;
  mapGroup.add(floor);
  shootables.push(floor);

  const addStruct = (w, h, d, x, y, z, mat, solid = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.matrixAutoUpdate = false; m.updateMatrix();
    mapGroup.add(m);
    shootables.push(m);
    if (solid) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minY: y - h / 2, maxY: y + h / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return m;
  };

  // Perimeter Architecture + Terracotta/Steel Roof Cornices
  addStruct(78, 8.5, 2, 0, 4.25, -39, wallMat);
  addStruct(78, 8.5, 2, 0, 4.25, 39, wallMat);
  addStruct(2, 8.5, 78, -39, 4.25, 0, wallMat);
  addStruct(2, 8.5, 78, 39, 4.25, 0, wallMat);
  addStruct(78, 0.7, 2.5, 0, 8.8, -39, trimMat, false);
  addStruct(78, 0.7, 2.5, 0, 8.8, 39, trimMat, false);

  // Mid Courtyard Archway & Tactical Lanes (distinct geometry per map!)
  if (mapKey === "icebox") {
    addStruct(3.2, 4.4, 14, -12, 2.2, -10, crateMat);
    addStruct(3.2, 4.4, 14, 12, 2.2, -4, steelMat);
    addStruct(10, 3.8, 3.2, 0, 1.9, -12, crateMat);
    addStruct(6, 3.2, 3, -24, 1.6, 8, steelMat);
    addStruct(6, 3.2, 3, 24, 1.6, 8, steelMat);
  } else {
    addStruct(2.2, 6.2, 24, -12, 3.1, -6, wallMat);
    addStruct(2.2, 6.2, 24, 12, 3.1, -6, wallMat);
    // Overhead Venetian / Desert Arch connecting Mid!
    addStruct(24, 1.8, 2.6, 0, 6.8, -6, trimMat, false);
    addStruct(10, 3.4, 2.2, 0, 1.7, -3, wallMat);
    addStruct(6, 3.0, 2.2, -24, 1.5, 6, wallMat);
    addStruct(6, 3.0, 2.2, 24, 1.5, 6, wallMat);
  }

  // Ornate Stone Columns + Radianite Energy Crates with Steel Straps
  const colGeo = new THREE.CylinderGeometry(0.55, 0.65, 6.5, 10);
  for (const [cx, cz] of [[-12, 8], [12, 8], [-12, -18], [12, -18]]) {
    const col = new THREE.Mesh(colGeo, wallMat);
    col.position.set(cx, 3.25, cz);
    mapGroup.add(col);
  }

  const radPositions = [[-24, -20], [-21.2, -21.6], [24, -20], [21.2, -21.6], [0, 11]];
  for (const [rx, rz] of radPositions) {
    addStruct(2.3, 2.3, 2.3, rx, 1.15, rz, crateMat);
    addStruct(2.42, 0.22, 2.42, rx, 1.15, rz, steelMat, false);
  }

  // Site A & Site B Glowing Plant Zones
  sites = [
    { label: "A", pos: new THREE.Vector3(-24, 0.06, -24), color: 0xff4655 },
    { label: "B", pos: new THREE.Vector3(24, 0.06, -24), color: 0x2ee6c5 },
  ];
  for (const s of sites) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.2, 3.8, 32), new THREE.MeshBasicMaterial({ color: s.color, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.copy(s.pos);
    mapGroup.add(ring);
  }
}

// Detailed Multi-Part First-Person Weapon + Tactical Gloved Hands!
const gunGroup = new THREE.Group();
const gunMetal = new THREE.MeshPhongMaterial({ color: 0x263240, specular: 0x94a3b8, shininess: 85 });
const gunAccentMat = new THREE.MeshBasicMaterial({ color: 0xff4655 });
const gloveMat = new THREE.MeshLambertMaterial({ color: 0x1e222a });
const sleeveMat = new THREE.MeshLambertMaterial({ color: 0x263447 });

const rec = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.44), gunMetal);
const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.34, 8), gunMetal);
barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.025, -0.34);
const mag = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.16, 0.07), gunMetal);
mag.position.set(0, -0.1, -0.06); mag.rotation.x = 0.22;
const optic = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.05, 0.12), gunMetal);
optic.position.set(0, 0.078, 0.02);
const strip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.28), gunAccentMat);
strip.position.set(0, 0.028, -0.05);
// Gloved hands
const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.07, 0.09), gloveMat);
rHand.position.set(0.01, -0.07, 0.12);
const rArm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.26), sleeveMat);
rArm.position.set(0.05, -0.14, 0.26); rArm.rotation.set(-0.35, 0.2, 0);
const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.065, 0.09), gloveMat);
lHand.position.set(-0.04, -0.04, -0.16);
const lArm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.28), sleeveMat);
lArm.position.set(-0.14, -0.12, 0.02); lArm.rotation.set(-0.3, -0.45, 0);
const muzzleStar = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.08, 0),
  new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.9 }),
);
muzzleStar.position.set(0, 0.025, -0.54); muzzleStar.visible = false;

gunGroup.add(rec, barrel, mag, optic, strip, rHand, rArm, lHand, lArm, muzzleStar);
gunGroup.position.set(0.24, -0.22, -0.44);
camera.add(gunGroup);

// Shared Articulated Agent Bot Geometries (Real Soldier Silhouettes!)
const BOT_GEO = {
  leg: new THREE.CylinderGeometry(0.095, 0.085, 0.72, 8),
  torso: new THREE.BoxGeometry(0.52, 0.64, 0.28),
  vest: new THREE.BoxGeometry(0.48, 0.44, 0.34),
  shoulder: new THREE.SphereGeometry(0.12, 8, 6),
  arm: new THREE.CylinderGeometry(0.075, 0.065, 0.5, 8),
  helmet: new THREE.SphereGeometry(0.2, 10, 8),
  visor: new THREE.BoxGeometry(0.26, 0.08, 0.08),
  rifle: new THREE.BoxGeometry(0.06, 0.09, 0.62),
};
const BOT_MATS = {
  armor: new THREE.MeshPhongMaterial({ color: 0x8f1d2e, specular: 0xfb7185, shininess: 40 }),
  vest: new THREE.MeshPhongMaterial({ color: 0x1d2430, shininess: 30 }),
  pants: new THREE.MeshLambertMaterial({ color: 0x181c24 }),
  visor: new THREE.MeshBasicMaterial({ color: 0xff2a55 }),
  gun: new THREE.MeshPhongMaterial({ color: 0x141920, shininess: 70 }),
};
const SMOKE_GEO = new THREE.SphereGeometry(4.4, 12, 10);

const state = {
  phase: "menu",
  mapKey: "ascent",
  agent: "jett",
  round: 1,
  blueScore: 0,
  redScore: 0,
  credits: 900,
  kills: 0,
  headshots: 0,
  hp: 100,
  armor: 50,
  wIdx: 0,
  ammo: WEAPONS.map((w) => ({ mag: w.mag, res: w.res })),
  lastShot: 0,
  reloading: false,
  ads: false,
  fullMapOpen: false,
  cdC: 0, cdQ: 0, cdE: 0,
  ultPts: 1, ultActive: 0,
  spikePlanted: false, spikeTimer: 0, spikeMesh: null,
  hitFlash: 0, bannerTimer: 0, recoilZ: 0, muzzleTimer: 0,
};

const player = { pos: new THREE.Vector3(0, 0, 28), velY: 0, yaw: 0, pitch: 0, onGround: true };
const keys = {};
let mouseLeft = false;
let bots = [];
let smokes = [];
let tracers = [];
const raycaster = new THREE.Raycaster();
const miniCtx = document.getElementById("minimap-canvas").getContext("2d");
const fullCtx = document.getElementById("fullmap-canvas").getContext("2d");

function showBanner(msg, dur = 2.2) {
  const b = document.getElementById("banner");
  b.textContent = msg; b.classList.add("show");
  state.bannerTimer = dur;
}
function addKf(txt) {
  const kf = document.getElementById("killfeed");
  const d = document.createElement("div"); d.className = "kf"; d.textContent = txt;
  kf.prepend(d); setTimeout(() => d.remove(), 4000);
}
function selectWeapon(idx) {
  state.wIdx = idx; state.reloading = false;
  const w = WEAPONS[idx];
  gunMetal.color.setHex(w.col); gunAccentMat.color.setHex(w.acc);
  document.getElementById("w-name").textContent = w.name;
}
function spawnTracer(from, to, color = 0x2ee6c5) {
  const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color }));
  scene.add(line);
  tracers.push({ line, life: 0.065 });
}

function spawnRoundBots() {
  for (const b of bots) scene.remove(b.root);
  bots = [];
  const spawns = [
    new THREE.Vector3(-24, 0, -28), new THREE.Vector3(-18, 0, -18),
    new THREE.Vector3(0, 0, -24), new THREE.Vector3(24, 0, -28), new THREE.Vector3(18, 0, -18),
  ];
  const names = ["REYNA", "CYPHER", "BRIMSTONE", "CHAMBER", "VIPER"];
  spawns.forEach((p, i) => {
    const root = new THREE.Group();
    root.position.copy(p);
    const lLeg = new THREE.Mesh(BOT_GEO.leg, BOT_MATS.pants); lLeg.position.set(-0.14, 0.36, 0);
    const rLeg = new THREE.Mesh(BOT_GEO.leg, BOT_MATS.pants); rLeg.position.set(0.14, 0.36, 0);
    const body = new THREE.Mesh(BOT_GEO.torso, BOT_MATS.armor); body.position.y = 1.05;
    const vest = new THREE.Mesh(BOT_GEO.vest, BOT_MATS.vest); vest.position.set(0, 1.07, 0.02);
    const lSh = new THREE.Mesh(BOT_GEO.shoulder, BOT_MATS.armor); lSh.position.set(-0.32, 1.28, 0);
    const rSh = new THREE.Mesh(BOT_GEO.shoulder, BOT_MATS.armor); rSh.position.set(0.32, 1.28, 0);
    const lArm = new THREE.Mesh(BOT_GEO.arm, BOT_MATS.armor); lArm.position.set(-0.3, 1.06, 0.14); lArm.rotation.x = -0.8;
    const rArm = new THREE.Mesh(BOT_GEO.arm, BOT_MATS.armor); rArm.position.set(0.3, 1.06, 0.14); rArm.rotation.x = -0.9;
    const rifle = new THREE.Mesh(BOT_GEO.rifle, BOT_MATS.gun); rifle.position.set(0.22, 1.08, 0.44);
    const head = new THREE.Mesh(BOT_GEO.helmet, BOT_MATS.armor); head.position.y = 1.56;
    const visor = new THREE.Mesh(BOT_GEO.visor, BOT_MATS.visor); visor.position.set(0, 1.56, 0.16);
    root.add(lLeg, rLeg, body, vest, lSh, rSh, lArm, rArm, rifle, head, visor);
    scene.add(root);

    const bot = { root, lLeg, rLeg, hitParts: [body, vest, lLeg, rLeg, head, visor], name: names[i], hp: 100 + state.round * 10, alive: true, cd: 0.9 + Math.random(), blind: 0, strafe: Math.random() > 0.5 ? 1 : -1, walk: Math.random() * 6 };
    [body, vest, lLeg, rLeg].forEach((m) => (m.userData = { bot, hs: false }));
    [head, visor].forEach((m) => (m.userData = { bot, hs: true }));
    bots.push(bot);
  });
}

function drawTacticalMap(ctx, size) {
  const half = size / 2;
  const scale = size / 80;
  ctx.fillStyle = "#0b1420"; ctx.fillRect(0, 0, size, size);

  // Subtle tactical grid
  ctx.strokeStyle = "rgba(46, 230, 197, 0.1)"; ctx.lineWidth = 1;
  for (let i = 0; i < size; i += size / 8) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, size); ctx.moveTo(0, i); ctx.lineTo(size, i); ctx.stroke();
  }

  // Walls & Structures
  ctx.fillStyle = "rgba(180, 198, 214, 0.35)";
  for (const c of colliders) {
    ctx.fillRect(half + c.minX * scale, half + c.minZ * scale, (c.maxX - c.minX) * scale, (c.maxZ - c.minZ) * scale);
  }

  // Sites A & B
  for (const s of sites) {
    const sx = half + s.pos.x * scale, sz = half + s.pos.z * scale;
    ctx.strokeStyle = s.label === "A" ? "#ff4655" : "#2ee6c5";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(sx, sz, 4.2 * scale, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle;
    ctx.font = `bold ${Math.round(size * 0.065)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText(s.label, sx, sz + 4);
  }

  // Active Smokes
  for (const sm of smokes) {
    ctx.fillStyle = "rgba(148, 163, 184, 0.45)";
    ctx.beginPath(); ctx.arc(half + sm.pos.x * scale, half + sm.pos.z * scale, 4.4 * scale, 0, Math.PI * 2); ctx.fill();
  }

  // Enemy Dots
  for (const b of bots) {
    if (!b.alive) continue;
    ctx.fillStyle = "#ff4655";
    ctx.beginPath(); ctx.arc(half + b.root.position.x * scale, half + b.root.position.z * scale, size > 200 ? 6 : 3.5, 0, Math.PI * 2); ctx.fill();
  }

  // Player Vision Cone + Dot
  const px = half + player.pos.x * scale, pz = half + player.pos.z * scale;
  ctx.save(); ctx.translate(px, pz); ctx.rotate(-player.yaw);
  ctx.fillStyle = "rgba(46, 230, 197, 0.24)";
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, size * 0.14, -Math.PI * 0.72, -Math.PI * 0.28); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#2ee6c5";
  ctx.beginPath(); ctx.arc(0, 0, size > 200 ? 6.5 : 4, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function startRound() {
  state.spikePlanted = false; state.spikeTimer = 0;
  if (state.spikeMesh) { scene.remove(state.spikeMesh); state.spikeMesh = null; }
  for (const s of smokes) scene.remove(s.mesh);
  smokes = [];
  player.pos.set(0, 0, 28); player.yaw = 0; player.pitch = 0; state.hp = 100;
  spawnRoundBots();
  showBanner(`ROUND ${state.round} (${MAPS[state.mapKey].name}) — PRESS [M] FOR MAP`, 2.6);
}

function startMatch() {
  if (!cloud.isLoggedIn()) return;
  cloud.setPillVisible(false);
  buildSelectedMap(state.mapKey);
  document.getElementById("minimap-lbl").textContent = `${state.mapKey.toUpperCase()} · [M] MAP`;
  document.getElementById("fullmap-title").textContent = `TACTICAL MAP — ${MAPS[state.mapKey].name} (PRESS [M] TO CLOSE)`;
  state.round = 1; state.blueScore = 0; state.redScore = 0; state.credits = 900;
  state.kills = 0; state.headshots = 0; state.armor = 50; state.ultPts = 1;
  state.ammo = WEAPONS.map((w) => ({ mag: w.mag, res: w.res }));
  selectWeapon(0); startRound();
  state.phase = "playing";
  document.getElementById("menu").classList.add("hidden");
  document.getElementById("end-screen").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  document.getElementById("crosshair").classList.remove("hidden");
  canvas.requestPointerLock?.();
}

function endMatch(won) {
  state.phase = "end";
  document.exitPointerLock?.();
  cloud.setPillVisible(true);
  document.getElementById("hud").classList.add("hidden");
  document.getElementById("crosshair").classList.add("hidden");
  document.getElementById("end-screen").classList.remove("hidden");
  document.getElementById("end-title").textContent = won ? "⚡ VICTORY" : "DEFEAT";
  document.getElementById("end-title").style.color = won ? "#2ee6c5" : "#ff4655";
  const xpGain = (won ? 280 : 100) + state.kills * 28 + state.headshots * 18;
  const rpDelta = won ? 115 + state.kills * 6 : Math.max(-25, state.kills * 4 - 20);
  const creditsDelta = (won ? 250 : 80) + state.kills * 20;
  valCareer.wins += won ? 1 : 0;
  valCareer.losses += won ? 0 : 1;
  valCareer.roundsWon += state.blueScore;
  valCareer.kills += state.kills;
  valCareer.headshots += state.headshots;
  valCareer.favoriteAgent = state.agent;
  valCareer.favoriteMap = state.mapKey;
  valCareer.bestScore = Math.max(valCareer.bestScore, state.kills * 200 + state.blueScore * 300);
  cloud.sync(valCareer, { xpGain, rpDelta, creditsDelta, killsAdd: state.kills, winsAdd: won ? 1 : 0, matchesAdd: 1 }, true);
  document.getElementById("end-stats").textContent = `${MAPS[state.mapKey].name} · Score: ${state.blueScore} - ${state.redScore} · Kills: ${state.kills} · HS: ${state.headshots} · ☁️ +${xpGain} XP (${rpDelta >= 0 ? "+" : ""}${rpDelta} RP)`;
}

function fire() {
  if (state.phase !== "playing" || state.reloading) return;
  const now = performance.now();
  const w = WEAPONS[state.wIdx], a = state.ammo[state.wIdx];
  const delay = state.ultActive > 0 ? w.rate * 0.55 : w.rate;
  if (now - state.lastShot < delay) return;
  if (a.mag <= 0) { reload(); return; }

  state.lastShot = now; a.mag--; state.recoilZ = 0.08;
  muzzleStar.visible = true; muzzleStar.rotation.z = Math.random() * 3; state.muzzleTimer = 0.045;
  playSfx(w.sniper ? 140 : 280, w.sniper ? 0.28 : 0.09, "sawtooth", 0.14);

  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const spread = state.ultActive > 0 ? 0.001 : state.ads ? w.adsSpread : w.spread;
  dir.x += (Math.random() - 0.5) * spread * 2; dir.y += (Math.random() - 0.5) * spread * 2; dir.normalize();

  raycaster.set(camera.position, dir); raycaster.far = 120;
  const targets = [...shootables];
  for (const b of bots) if (b.alive) targets.push(...b.hitParts);
  const hits = raycaster.intersectObjects(targets, false);

  const muzzle = camera.position.clone().addScaledVector(dir, 0.7);
  if (hits.length > 0) {
    const h = hits[0];
    spawnTracer(muzzle, h.point, 0x2ee6c5);
    if (h.object.userData?.bot?.alive) {
      const b = h.object.userData.bot, isHs = h.object.userData.hs;
      b.hp -= Math.round(w.dmg * (isHs ? w.hs : 1));
      playSfx(isHs ? 980 : 620, 0.07, "triangle", 0.12);
      if (b.hp <= 0) {
        b.alive = false; b.root.rotation.x = -Math.PI / 2; b.root.position.y = 0.22;
        state.kills++; if (isHs) state.headshots++;
        state.credits += 300; state.ultPts = Math.min(5, state.ultPts + 1);
        addKf(`${state.agent.toUpperCase()} [${w.name}${isHs ? " ☠HS" : ""}] ${b.name}`);
      }
    }
  } else {
    spawnTracer(muzzle, camera.position.clone().addScaledVector(dir, 90), 0x2ee6c5);
  }
}

function reload() {
  const w = WEAPONS[state.wIdx], a = state.ammo[state.wIdx];
  if (state.reloading || a.mag === w.mag || a.res <= 0) return;
  state.reloading = true;
  setTimeout(() => {
    const take = Math.min(w.mag - a.mag, a.res); a.mag += take; a.res -= take; state.reloading = false;
  }, 1100);
}

function collides(x, z) {
  if (Math.abs(x) > 37 || Math.abs(z) > 37) return true;
  for (const c of colliders) {
    if (x + 0.45 > c.minX && x - 0.45 < c.maxX && z + 0.45 > c.minZ && z - 0.45 < c.maxZ) return true;
  }
  return false;
}

// Menu & Input
buildSelectedMap("ascent");
document.querySelectorAll(".map-btn").forEach((b) => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".map-btn").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    state.mapKey = b.dataset.map;
    buildSelectedMap(state.mapKey);
  });
});
document.querySelectorAll(".agent-btn").forEach((b) => {
  b.addEventListener("click", () => {
    document.querySelectorAll(".agent-btn").forEach((x) => x.classList.remove("active"));
    b.classList.add("active");
    state.agent = b.dataset.ag;
  });
});
document.getElementById("btn-start").addEventListener("click", startMatch);
document.getElementById("btn-replay").addEventListener("click", startMatch);
document.getElementById("btn-buy-close").addEventListener("click", () => {
  document.getElementById("buy-menu").classList.add("hidden");
  state.phase = "playing"; canvas.requestPointerLock?.();
});
document.querySelectorAll(".buy-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.buy;
    const cost = { light: 400, heavy: 800, op: 900, heal: 450, ult: 500, ammo: 250 }[id];
    if (state.credits < cost) return;
    state.credits -= cost;
    if (id === "light") state.armor = Math.min(100, state.armor + 50);
    if (id === "heavy") state.armor = 100;
    if (id === "op") selectWeapon(2);
    if (id === "heal") state.hp = 100;
    if (id === "ult") state.ultPts = Math.min(5, state.ultPts + 2);
    if (id === "ammo") state.ammo = WEAPONS.map((w) => ({ mag: w.mag, res: w.res }));
    document.getElementById("buy-cr").textContent = `${state.credits} CR`;
  });
});

document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas || state.phase !== "playing") return;
  const s = state.ads && WEAPONS[state.wIdx].sniper ? 0.0008 : 0.0021;
  player.yaw -= e.movementX * s;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * s, -1.48, 1.48);
});
document.addEventListener("mousedown", (e) => {
  if (state.phase !== "playing") return;
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.(); return; }
  if (e.button === 0) { mouseLeft = true; fire(); }
  if (e.button === 2) state.ads = true;
});
document.addEventListener("mouseup", (e) => { if (e.button === 0) mouseLeft = false; if (e.button === 2) state.ads = false; });
document.addEventListener("contextmenu", (e) => e.preventDefault());

document.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (e.code === "KeyM" && state.phase === "playing") {
    state.fullMapOpen = !state.fullMapOpen;
    document.getElementById("fullmap-overlay").classList.toggle("hidden", !state.fullMapOpen);
    if (state.fullMapOpen) drawTacticalMap(fullCtx, 460);
    return;
  }
  if (e.code === "KeyB" && (state.phase === "playing" || state.phase === "buy")) {
    if (state.phase === "playing") {
      state.phase = "buy"; document.exitPointerLock?.();
      document.getElementById("buy-cr").textContent = `${state.credits} CR`;
      document.getElementById("buy-menu").classList.remove("hidden");
    } else {
      document.getElementById("buy-menu").classList.add("hidden");
      state.phase = "playing"; canvas.requestPointerLock?.();
    }
    return;
  }
  if (state.phase !== "playing") return;
  if (e.code === "Digit1") selectWeapon(0);
  if (e.code === "Digit2") selectWeapon(1);
  if (e.code === "Digit3") selectWeapon(2);
  if (e.code === "Digit4") selectWeapon(3);
  if (e.code === "KeyR") reload();

  if (e.code === "KeyC" && state.cdC <= 0) {
    state.cdC = 7;
    const fwd = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
    const nx = player.pos.x + fwd.x * 6, nz = player.pos.z + fwd.z * 6;
    if (!collides(nx, nz)) { player.pos.x = nx; player.pos.z = nz; }
    playSfx(520, 0.14, "sine", 0.12);
  }
  if (e.code === "KeyQ" && state.cdQ <= 0) {
    state.cdQ = 10; let cnt = 0;
    for (const b of bots) if (b.alive && b.root.position.distanceTo(player.pos) < 26) { b.blind = 3.2; cnt++; }
    showBanner(`⚡ FLASHBANG — BLINDED ${cnt} ENEMIES!`, 1.5);
  }
  if (e.code === "KeyE" && state.cdE <= 0) {
    state.cdE = 12;
    const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const sp = camera.position.clone().addScaledVector(fwd, 9); sp.y = 2.4;
    const mesh = new THREE.Mesh(SMOKE_GEO, new THREE.MeshLambertMaterial({ color: 0x3b4d63, transparent: true, opacity: 0.8 }));
    mesh.position.copy(sp); scene.add(mesh); smokes.push({ mesh, pos: sp, life: 11 });
    showBanner("💨 CLOUDBURST SMOKE DEPLOYED", 1.4);
  }
  if (e.code === "KeyX" && state.ultPts >= 5) {
    state.ultPts = 0; state.ultActive = 7;
    showBanner("🔥 ULTIMATE OVERDRIVE ACTIVE!", 2.2);
  }
  if (e.code === "KeyF" && !state.spikePlanted) {
    const near = sites.find((s) => Math.hypot(player.pos.x - s.pos.x, player.pos.z - s.pos.z) < 4.5);
    if (near) {
      state.spikePlanted = true; state.spikeTimer = 18; state.credits += 300;
      valCareer.spikesPlanted += 1;
      cloud.sync(valCareer, { xpGain: 65, rpDelta: 20, creditsDelta: 60 }, false);
      const sm = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), new THREE.MeshBasicMaterial({ color: 0xff4655 }));
      sm.position.set(player.pos.x, 0.5, player.pos.z); scene.add(sm); state.spikeMesh = sm;
      showBanner(`💣 SPIKE PLANTED ON SITE ${near.label}! DEFEND 18s`, 2.5);
    }
  }
});
document.addEventListener("keyup", (e) => (keys[e.code] = false));
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

let prev = performance.now(), fCount = 0, fAcc = 0, mapAcc = 0;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  if (state.phase !== "playing") {
    if (state.phase === "menu") {
      camera.position.set(Math.cos(now * 0.00022) * 28, 12, Math.sin(now * 0.00022) * 28);
      camera.lookAt(0, 2, -10);
      renderer.render(scene, camera);
    }
    return;
  }

  fCount++; fAcc += dt;
  if (fAcc >= 0.4) {
    document.getElementById("fps-tag").textContent = `FPS: ${Math.round(fCount / fAcc)} · GPU`;
    fCount = 0; fAcc = 0;
  }

  if (mouseLeft && WEAPONS[state.wIdx].auto) fire();
  if (state.muzzleTimer > 0) { state.muzzleTimer -= dt; if (state.muzzleTimer <= 0) muzzleStar.visible = false; }

  let ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  let iz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  if (ix || iz) {
    const l = Math.hypot(ix, iz); ix /= l; iz /= l;
    const spd = keys.ShiftLeft ? 4.2 : 7.8;
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    const nx = player.pos.x + (-s * -iz + c * ix) * spd * dt;
    const nz = player.pos.z + (-c * -iz - s * ix) * spd * dt;
    if (!collides(nx, player.pos.z)) player.pos.x = nx;
    if (!collides(player.pos.x, nz)) player.pos.z = nz;
  }
  if (keys.Space && player.onGround) { player.velY = 7.2; player.onGround = false; }
  player.velY -= 20 * dt; player.pos.y += player.velY * dt;
  if (player.pos.y <= 0) { player.pos.y = 0; player.velY = 0; player.onGround = true; }

  camera.position.set(player.pos.x, player.pos.y + 1.68, player.pos.z);
  camera.rotation.set(player.pitch, player.yaw, 0);

  const w = WEAPONS[state.wIdx];
  camera.fov = THREE.MathUtils.lerp(camera.fov, state.ads ? w.fov : 74, dt * 14);
  camera.updateProjectionMatrix();
  document.getElementById("scope").classList.toggle("on", state.ads && w.sniper);
  gunGroup.visible = !(state.ads && w.sniper);
  state.recoilZ = THREE.MathUtils.lerp(state.recoilZ, 0, dt * 14);
  gunGroup.position.z = -0.44 + state.recoilZ;

  if (state.cdC > 0) state.cdC = Math.max(0, state.cdC - dt);
  if (state.cdQ > 0) state.cdQ = Math.max(0, state.cdQ - dt);
  if (state.cdE > 0) state.cdE = Math.max(0, state.cdE - dt);
  if (state.ultActive > 0) state.ultActive = Math.max(0, state.ultActive - dt);
  if (state.bannerTimer > 0) { state.bannerTimer -= dt; if (state.bannerTimer <= 0) document.getElementById("banner").classList.remove("show"); }
  if (state.hitFlash > 0) { state.hitFlash = Math.max(0, state.hitFlash - dt * 2.5); document.getElementById("hit-vig").style.opacity = state.hitFlash; }

  for (let i = smokes.length - 1; i >= 0; i--) { smokes[i].life -= dt; if (smokes[i].life <= 0) { scene.remove(smokes[i].mesh); smokes.splice(i, 1); } }
  for (let i = tracers.length - 1; i >= 0; i--) { tracers[i].life -= dt; if (tracers[i].life <= 0) { scene.remove(tracers[i].line); tracers[i].line.geometry.dispose(); tracers.splice(i, 1); } }

  if (state.spikePlanted) {
    state.spikeTimer -= dt;
    if (state.spikeMesh) state.spikeMesh.rotation.y += dt * 6;
    if (state.spikeTimer <= 0) {
      state.blueScore++; state.credits += 800;
      if (state.blueScore >= 5) return endMatch(true);
      state.round++; startRound();
    }
  }

  let aliveCount = 0;
  for (const b of bots) {
    if (!b.alive) continue;
    aliveCount++;
    if (b.blind > 0) { b.blind -= dt; b.root.rotation.y += dt * 3; continue; }
    const dx = player.pos.x - b.root.position.x, dz = player.pos.z - b.root.position.z;
    const dist = Math.hypot(dx, dz) || 1;
    b.root.rotation.y = Math.atan2(dx, dz);

    const step = 4.2 * dt;
    const tx = b.root.position.x + (dx / dist) * (dist > 14 ? step : 0) + (-dz / dist) * b.strafe * step * 0.55;
    const tz = b.root.position.z + (dz / dist) * (dist > 14 ? step : 0) + (dx / dist) * b.strafe * step * 0.55;
    if (!collides(tx, tz)) {
      b.root.position.x = tx; b.root.position.z = tz;
      b.walk += dt * 9;
      b.lLeg.rotation.x = Math.sin(b.walk) * 0.5;
      b.rLeg.rotation.x = -Math.sin(b.walk) * 0.5;
    } else b.strafe *= -1;

    const smoked = smokes.some((s) => s.pos.distanceTo(b.root.position) < 5.5);
    b.cd -= dt;
    if (!smoked && dist < 34 && b.cd <= 0) {
      b.cd = 0.85 + Math.random() * 0.65;
      spawnTracer(b.root.position.clone().add(new THREE.Vector3(0, 1.35, 0)), camera.position.clone(), 0xff4655);
      if (Math.random() < 0.35) {
        let dmg = 14;
        if (state.armor > 0) { const ab = Math.min(state.armor, 9); state.armor -= ab; dmg -= ab; }
        state.hp -= dmg; state.hitFlash = 0.8;
        if (state.hp <= 0) {
          state.redScore++; state.credits += 500;
          if (state.redScore >= 5) return endMatch(false);
          state.round++; startRound(); break;
        }
      }
    }
  }

  if (aliveCount === 0 && !state.spikePlanted) {
    state.blueScore++; state.credits += 750;
    if (state.blueScore >= 5) return endMatch(true);
    state.round++; startRound();
  }

  // Minimap + Full Map redraw (12 FPS throttled for zero CPU cost)
  mapAcc += dt;
  if (mapAcc >= 0.08) {
    mapAcc = 0;
    drawTacticalMap(miniCtx, 156);
    if (state.fullMapOpen) drawTacticalMap(fullCtx, 460);
  }

  document.getElementById("sc-blue").textContent = state.blueScore;
  document.getElementById("sc-red").textContent = state.redScore;
  document.getElementById("round-info").textContent = state.spikePlanted
    ? `💣 SPIKE: ${state.spikeTimer.toFixed(1)}s · ${state.credits} CR [B]`
    : `ROUND ${state.round} · ${state.credits} CR [B]`;
  document.getElementById("v-hp").textContent = Math.max(0, Math.ceil(state.hp));
  document.getElementById("v-arm").textContent = Math.max(0, Math.ceil(state.armor));
  document.getElementById("w-ammo").textContent = `${state.ammo[state.wIdx].mag} / ${state.ammo[state.wIdx].res}`;
  document.getElementById("cd-c").textContent = state.cdC > 0 ? `${state.cdC.toFixed(1)}s` : "READY";
  document.getElementById("cd-q").textContent = state.cdQ > 0 ? `${state.cdQ.toFixed(1)}s` : "READY";
  document.getElementById("cd-e").textContent = state.cdE > 0 ? `${state.cdE.toFixed(1)}s` : "READY";
  document.getElementById("cd-x").textContent = state.ultActive > 0 ? `${state.ultActive.toFixed(1)}s` : `${state.ultPts}/5`;
  document.getElementById("ab-c").classList.toggle("cd", state.cdC > 0);
  document.getElementById("ab-q").classList.toggle("cd", state.cdQ > 0);
  document.getElementById("ab-e").classList.toggle("cd", state.cdE > 0);
  document.getElementById("ab-x").classList.toggle("cd", state.ultPts < 5 && state.ultActive <= 0);

  const canPlant = !state.spikePlanted && sites.some((s) => Math.hypot(player.pos.x - s.pos.x, player.pos.z - s.pos.z) < 4.5);
  document.getElementById("prompt").classList.toggle("hidden", !canPlant);

  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
