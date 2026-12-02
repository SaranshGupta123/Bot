import * as THREE from "three";
import { createCloudGameClient } from "../shared/cloud-sdk.js";

// ============================================================================
// AETHERIA IMPACT — INFINITE CHUNK-STREAMING MULTI-BIOME WORLD + 5-ACT STORY
// + BATTAMIZDILL CLOUD LOGIN, PROGRESSION & BACKEND SAVES
// ============================================================================

const SAVE_KEY = "aetheria_story_world_v2";

const HEROES = [
  { id: "anemo", name: "KAZUHA", icon: "🌪️", color: 0x34d399, hex: "#34d399", skill: "Chihayaburu Vortex", burst: "Kazuha Slash", speed: 1.24 },
  { id: "pyro", name: "HU TAO", icon: "🔥", color: 0xff5722, hex: "#ff5722", skill: "Guide to Afterlife", burst: "Spirit Soother", speed: 1.08 },
  { id: "electro", name: "RAIDEN", icon: "⚡", color: 0xc084fc, hex: "#c084fc", skill: "Baleful Omen", burst: "Musou Shinsetsu", speed: 1.08 },
  { id: "cryo", name: "AYAKA", icon: "❄️", color: 0x7dd3fc, hex: "#7dd3fc", skill: "Hyouka Frost", burst: "Kamisato Soumetsu", speed: 1.12 },
];

const BIOMES = {
  meadow: { name: "🌿 WINDRISE MEADOW", sky: 0x6ec6ff, fog: 0x99d9ff, grass: [0.34, 0.72, 0.34], rock: [0.46, 0.52, 0.48], treeCol: 0x2c7a45 },
  desert: { name: "🏜️ SUNSPIRE DESERT", sky: 0xf4c97a, fog: 0xeed29c, grass: [0.85, 0.72, 0.44], rock: [0.76, 0.56, 0.34], treeCol: 0x4b7d3b },
  frost: { name: "❄️ DRAGONSPINE PEAKS", sky: 0x9cc7e8, fog: 0xc8e4f7, grass: [0.88, 0.93, 0.98], rock: [0.56, 0.66, 0.76], treeCol: 0x265466 },
  caldera: { name: "🌋 OBSIDIAN CALDERA", sky: 0x361b2e, fog: 0x4b223b, grass: [0.24, 0.18, 0.25], rock: [0.48, 0.16, 0.22], treeCol: 0x3e2230 },
};

// Deterministic Seeded 2D Smooth Value Noise + FBM (world generates identically from any seed!)
function hashSeedStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 777;
}

let WORLD_SEED = 777;
function hash2(ix, iz, salt = 0) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(WORLD_SEED + salt, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function noise2(x, z, salt = 0) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz, salt);
  const b = hash2(ix + 1, iz, salt);
  const c = hash2(ix, iz + 1, salt);
  const d = hash2(ix + 1, iz + 1, salt);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x, z, salt = 0) {
  return (
    noise2(x, z, salt) * 0.56 +
    noise2(x * 2.03, z * 2.03, salt + 11) * 0.29 +
    noise2(x * 4.1, z * 4.1, salt + 29) * 0.15
  );
}

function getBiomeAt(x, z) {
  // Keep spawn area peaceful Windrise Meadow, then seamlessly transition into huge procedural biomes
  const distOrigin = Math.hypot(x, z);
  if (distOrigin < 42) return "meadow";
  const temp = fbm(x * 0.0045, z * 0.0045, 101);
  const moist = fbm(x * 0.0045, z * 0.0045, 202);
  if (temp > 0.62 && moist < 0.48) return "caldera";
  if (temp > 0.54) return "desert";
  if (temp < 0.4) return "frost";
  return "meadow";
}

function terrainH(x, z) {
  const base = fbm(x * 0.015, z * 0.015, 7) * 14 - 4;
  const ridge = Math.pow(Math.max(0, fbm(x * 0.007, z * 0.007, 43) - 0.45), 2) * 32;
  const b = getBiomeAt(x, z);
  const mult = b === "frost" ? 1.45 : b === "desert" ? 0.68 : b === "caldera" ? 1.2 : 0.9;
  return base * mult + ridge * (b === "frost" || b === "caldera" ? 1.3 : 0.45);
}

// ============================================================================
// PERSISTENT SAVE & 5-ACT ARCHON STORY DEFINITIONS
// ============================================================================
const DEFAULT_SAVE = {
  seedStr: "AETHER-777",
  primos: 480,
  atkMult: 1.0,
  wishes: 0,
  act: 1, // 1..6 (6 = Story Complete / Endless)
  actProgress: 0,
  talkedLyra: false,
  shrinesActivated: [],
};

let save = (() => {
  try {
    return { ...DEFAULT_SAVE, ...JSON.parse(localStorage.getItem(SAVE_KEY) || "{}") };
  } catch {
    return { ...DEFAULT_SAVE };
  }
})();
const persist = (progressionDelta = null, immediate = false) => {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  if (typeof cloud !== "undefined" && cloud.isLoggedIn()) {
    cloud.sync(save, progressionDelta || {}, immediate);
  }
};

const cloud = createCloudGameClient({
  gameId: "aetheria-impact",
  gameTitle: "AETHERIA IMPACT",
  onUserReady(user) {
    const remote = user.games?.["aetheria-impact"];
    if (remote && typeof remote === "object") {
      save = { ...DEFAULT_SAVE, ...remote };
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
      const si = document.getElementById("seed-input");
      if (si) si.value = save.seedStr;
      if (typeof initWorldFromSeed === "function") initWorldFromSeed(save.seedStr);
    }
  },
});

// Story Waypoint Coordinates across the huge world
const STORY_ANCHORS = {
  lyra: { x: 0, z: -18 },
  shrine1: { x: 76, z: -64 },
  shrine2: { x: -82, z: -88 },
  frostSeal: { x: -115, z: 72 },
  bossArena: { x: 125, z: 95 },
};

const DIALOGUES = {
  intro: [
    { sp: "✨ LYRA — KEEPER OF THE WIND", txt: "Traveler! At last you've awakened in Windrise Valley. Three nights ago, the Abyssal Sovereign shattered the Sky Citadel and scattered the three Elemental Seals across our endless lands." },
    { sp: "✨ LYRA — KEEPER OF THE WIND", txt: "Without the Seals, corruption is spreading into the Sunspire Desert, Dragonspine Frostpeaks, and the Obsidian Caldera. Switch between your 4 Elemental Heroes [1–4] and combine elements for Melt, Vaporize & Swirl reactions!" },
    { sp: "✨ LYRA — KEEPER OF THE WIND", txt: "First, recover 3 glowing Wind Anemoculi floating above the valley so your Vision regains full power. Hold [SPACE] mid-air to deploy your Wind Glider!" },
  ],
  act2: [
    { sp: "✨ LYRA — KEEPER OF THE WIND", txt: "Brilliant! Your Elemental Resonance shines again (+120 Primogems!). Now follow your Golden Compass Beacon to unseal the two Ancient Ruin Shrines in the outer lands and trigger 3 Elemental Reactions!" },
  ],
  act3: [
    { sp: "❄️ VOICE OF DRAGONSPINE", txt: "The twin Shrines are lit! Ahead lies the Cryo Seal of the Frozen Peaks. Seek the glowing Frost Shrine at the compass marker and claim its ancient power (+160 Primogems!)." },
  ],
  act4: [
    { sp: "🌋 ABYSSAL ECHO", txt: "You hold the Sky Seals... Yet the Abyssal Sovereign awaits at the Caldera Citadel! Venture to the crimson beacon to shatter the Sovereign's throne!" },
  ],
  epilogue: [
    { sp: "✨ LYRA — KEEPER OF THE WIND", txt: "You did it, Traveler!! The Abyssal Sovereign has fallen and the Sky Citadel is whole once more! (+640 Primogems & +0.5× Permanent Archon Power!). This infinite seeded world is now yours to explore forever." },
  ],
};

// ============================================================================
// THREE.JS GPU RENDERER + STREAMING CHUNK ENGINE
// ============================================================================
const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
const currentSky = new THREE.Color(0x6ec6ff);
scene.background = currentSky;
scene.fog = new THREE.FogExp2(0x99d9ff, 0.0072);

const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.1, 260);
camera.rotation.order = "YXZ";
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xf2fbff, 0x3b6e3c, 1.15);
const sun = new THREE.DirectionalLight(0xfff5d6, 1.65);
sun.position.set(55, 78, 36);
const rimLight = new THREE.DirectionalLight(0x7cc8ff, 0.45);
rimLight.position.set(-45, 28, -40);
scene.add(hemi, sun, rimLight);

// ============================================================================
// PROCEDURAL PBR TEXTURES & 360° ATMOSPHERIC SKY DOME
// ============================================================================
function makeTerrainMicroMaps() {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d");
  const b = document.createElement("canvas");
  b.width = b.height = s;
  const bg = b.getContext("2d");

  g.fillStyle = "#e6ebe4";
  g.fillRect(0, 0, s, s);
  bg.fillStyle = "#808080";
  bg.fillRect(0, 0, s, s);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 73) % s;
    const y = (i * 151 + Math.floor(i / 17) * 19) % s;
    const v = 215 + ((i * 29) % 40);
    g.fillStyle = `rgb(${v},${v + 2},${v - 2})`;
    g.fillRect(x, y, 2, 2);
    const bv = 90 + ((i * 41) % 95);
    bg.fillStyle = `rgb(${bv},${bv},${bv})`;
    bg.fillRect(x, y, 2, 2);
  }
  // Subtle organic grass/stone streaks
  for (let i = 0; i < 240; i++) {
    const x = (i * 97) % s;
    const y = (i * 61) % s;
    g.fillStyle = i % 2 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
    g.fillRect(x, y, 6, 2);
    bg.fillStyle = i % 2 ? "rgba(215,215,215,0.35)" : "rgba(45,45,45,0.35)";
    bg.fillRect(x, y, 5, 2);
  }
  const map = new THREE.CanvasTexture(c);
  const bumpMap = new THREE.CanvasTexture(b);
  for (const t of [map, bumpMap]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(5, 5);
  }
  return { map, bumpMap };
}

function makeStoneMaps() {
  const s = 128;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d");
  g.fillStyle = "#d9d4c7";
  g.fillRect(0, 0, s, s);
  g.strokeStyle = "rgba(70,65,58,0.38)";
  g.lineWidth = 2;
  for (let y = 0; y < s; y += 32) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(s, y); g.stroke();
    const off = (y / 32) % 2 ? 32 : 0;
    for (let x = off; x < s; x += 64) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke();
    }
  }
  for (let i = 0; i < 900; i++) {
    const v = 185 + ((i * 23) % 45);
    g.fillStyle = `rgba(${v},${v - 4},${v - 10},0.35)`;
    g.fillRect((i * 47) % s, (i * 89) % s, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  return tex;
}

function makeSkyDome() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, "#235fa8");
  grad.addColorStop(0.38, "#6cbbf2");
  grad.addColorStop(0.62, "#cbeaff");
  grad.addColorStop(0.78, "#ffe7c2");
  grad.addColorStop(1.0, "#7ea6c8");
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 256);

  // Glowing sun halo
  const sg = g.createRadialGradient(340, 82, 4, 340, 82, 56);
  sg.addColorStop(0, "rgba(255,252,225,1)");
  sg.addColorStop(0.3, "rgba(255,232,165,0.65)");
  sg.addColorStop(1, "rgba(255,220,140,0)");
  g.fillStyle = sg;
  g.fillRect(280, 22, 120, 120);

  // Soft painted clouds
  g.fillStyle = "rgba(255,255,255,0.42)";
  for (let i = 0; i < 36; i++) {
    const cx = (i * 43) % 512;
    const cy = 62 + ((i * 19) % 58);
    g.beginPath();
    g.ellipse(cx, cy, 24 + (i % 5) * 9, 6 + (i % 3) * 3, 0, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(220, 24, 14),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, depthWrite: false }),
  );
  scene.add(dome);
  return dome;
}

const skyDome = makeSkyDome();
const terrainMaps = makeTerrainMicroMaps();
const stoneTex = makeStoneMaps();
const TERRAIN_MAT = new THREE.MeshPhongMaterial({
  vertexColors: true,
  map: terrainMaps.map,
  bumpMap: terrainMaps.bumpMap,
  bumpScale: 0.14,
  shininess: 14,
  specular: 0x334438,
});

// Shared geometries for sculpted realistic props (ZERO memory leak!)
const CHUNK_SIZE = 32;
const VIEW_RADIUS = 2; // 5x5 chunks = 160m x 160m live around player as you walk infinitely!
const TRUNK_GEO = new THREE.CylinderGeometry(0.22, 0.44, 3.2, 8);
const LEAF_BOT_GEO = new THREE.ConeGeometry(2.3, 2.8, 8);
const LEAF_MID_GEO = new THREE.ConeGeometry(1.75, 2.5, 8);
const LEAF_TOP_GEO = new THREE.ConeGeometry(1.15, 2.1, 8);
const ROCK_GEO = new THREE.DodecahedronGeometry(1.25, 1);
const CRYSTAL_SPIRE_GEO = new THREE.ConeGeometry(0.55, 3.4, 5);
const PILLAR_GEO = new THREE.CylinderGeometry(0.62, 0.78, 6.2, 10);
const PLINTH_GEO = new THREE.BoxGeometry(2.1, 0.7, 2.1);
const CHEST_BODY_GEO = new THREE.BoxGeometry(1.15, 0.56, 0.74);
const CHEST_LID_GEO = new THREE.CylinderGeometry(0.37, 0.37, 1.15, 10, 1, false, 0, Math.PI);
CHEST_LID_GEO.rotateZ(Math.PI / 2);
const ORB_GEO = new THREE.OctahedronGeometry(0.55, 0);
const ORB_RING_GEO = new THREE.TorusGeometry(0.85, 0.05, 6, 18);
const SLIME_BODY_GEO = new THREE.SphereGeometry(0.78, 14, 10);
const SLIME_CORE_GEO = new THREE.OctahedronGeometry(0.36, 0);
const SLIME_EYE_GEO = new THREE.SphereGeometry(0.09, 6, 6);
const SLIME_HALO_GEO = new THREE.TorusGeometry(0.52, 0.05, 6, 16);
const NOVA_GEO = new THREE.RingGeometry(0.7, 1.4, 24);

const MAT_TRUNK = new THREE.MeshPhongMaterial({ color: 0x5d3b22, bumpMap: terrainMaps.bumpMap, bumpScale: 0.12, shininess: 8 });
const MAT_MARBLE = new THREE.MeshPhongMaterial({ color: 0xe6dfd1, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.12, shininess: 22 });
const MAT_ROCK = new THREE.MeshPhongMaterial({ color: 0x6f7782, map: stoneTex, bumpMap: stoneTex, bumpScale: 0.18, shininess: 14 });
const MAT_ICE_SPIRE = new THREE.MeshPhongMaterial({ color: 0x9ee8ff, emissive: 0x164e63, shininess: 110, transparent: true, opacity: 0.88 });
const MAT_MAGMA_SPIRE = new THREE.MeshPhongMaterial({ color: 0x3b1224, emissive: 0x9f1239, shininess: 70 });
const MAT_CHEST_WOOD = new THREE.MeshPhongMaterial({ color: 0x7c4318, shininess: 35 });
const MAT_CHEST_GOLD = new THREE.MeshPhongMaterial({ color: 0xfacc15, emissive: 0x5c3c00, shininess: 110 });
const MAT_ORB = new THREE.MeshPhongMaterial({ color: 0x34d399, emissive: 0x0ea574, shininess: 120 });
const MAT_EYE_DARK = new THREE.MeshBasicMaterial({ color: 0x0b0f19 });
const MAT_BEACON = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
const LEAF_MATS = {};
for (const [k, b] of Object.entries(BIOMES)) {
  LEAF_MATS[k] = new THREE.MeshPhongMaterial({ color: b.treeCol, bumpMap: terrainMaps.bumpMap, bumpScale: 0.08, shininess: 12 });
}

const activeChunks = new Map(); // "cx,cz" -> { group, chests, orbs }
const collectedKeys = new Set();

function buildChunk(cx, cz) {
  const group = new THREE.Group();
  const originX = cx * CHUNK_SIZE;
  const originZ = cz * CHUNK_SIZE;

  // Vertex-colored multi-biome terrain mesh
  const segs = 12;
  const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segs, segs);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  for (let i = 0; i < pos.count; i++) {
    const wx = originX + pos.getX(i);
    const wz = originZ + pos.getZ(i);
    const wy = terrainH(wx, wz);
    pos.setY(i, wy);

    const bKey = getBiomeAt(wx, wz);
    const bm = BIOMES[bKey];
    const steep = Math.abs(terrainH(wx + 1.5, wz) - wy) > 0.7;
    const rgb = steep ? bm.rock : bm.grass;
    colors[i * 3] = rgb[0];
    colors[i * 3 + 1] = rgb[1];
    colors[i * 3 + 2] = rgb[2];
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const terrainMesh = new THREE.Mesh(geo, TERRAIN_MAT);
  terrainMesh.position.set(originX, 0, originZ);
  group.add(terrainMesh);

  const chunkChests = [];
  const chunkOrbs = [];

  // Deterministic sculpted multi-tier trees, stone ruins, boulders & biome spires!
  const treeCount = 4 + Math.floor(hash2(cx, cz, 55) * 4);
  for (let i = 0; i < treeCount; i++) {
    const lx = originX + (hash2(cx * 17 + i, cz * 31, 71) - 0.5) * (CHUNK_SIZE - 4);
    const lz = originZ + (hash2(cx * 29, cz * 13 + i, 83) - 0.5) * (CHUNK_SIZE - 4);
    const bKey = getBiomeAt(lx, lz);
    const ly = terrainH(lx, lz);
    const sc = 0.82 + hash2(cx + i, cz - i, 91) * 0.45;
    if (bKey === "desert" && i % 2 === 0) {
      const base = new THREE.Mesh(PLINTH_GEO, MAT_MARBLE);
      base.position.set(lx, ly + 0.35, lz);
      const ob = new THREE.Mesh(PILLAR_GEO, MAT_MARBLE);
      ob.position.set(lx, ly + 3.4, lz);
      const cap = new THREE.Mesh(PLINTH_GEO, MAT_CHEST_GOLD);
      cap.scale.set(0.65, 0.45, 0.65);
      cap.position.set(lx, ly + 6.5, lz);
      group.add(base, ob, cap);
    } else if ((bKey === "caldera" || bKey === "frost") && i % 3 === 0) {
      const spire = new THREE.Mesh(CRYSTAL_SPIRE_GEO, bKey === "frost" ? MAT_ICE_SPIRE : MAT_MAGMA_SPIRE);
      spire.position.set(lx, ly + 1.5 * sc, lz);
      spire.scale.setScalar(sc);
      spire.rotation.set((hash2(cx, i, 12) - 0.5) * 0.25, hash2(i, cz, 14) * 6, (hash2(cx, cz, i) - 0.5) * 0.25);
      group.add(spire);
    } else {
      const tree = new THREE.Group();
      const tr = new THREE.Mesh(TRUNK_GEO, MAT_TRUNK);
      tr.position.y = 1.5;
      const l1 = new THREE.Mesh(LEAF_BOT_GEO, LEAF_MATS[bKey]);
      l1.position.y = 3.2;
      const l2 = new THREE.Mesh(LEAF_MID_GEO, LEAF_MATS[bKey]);
      l2.position.y = 4.6;
      const l3 = new THREE.Mesh(LEAF_TOP_GEO, LEAF_MATS[bKey]);
      l3.position.y = 5.9;
      tree.add(tr, l1, l2, l3);
      tree.position.set(lx, ly - 0.15, lz);
      tree.scale.setScalar(sc);
      tree.rotation.y = hash2(cx + i, cz + i, 99) * Math.PI * 2;
      group.add(tree);
    }
  }

  // Sculpted natural boulders per chunk
  for (let r = 0; r < 2; r++) {
    const rx = originX + (hash2(cx * 11 + r, cz * 19, 131) - 0.5) * (CHUNK_SIZE - 5);
    const rz = originZ + (hash2(cx * 23, cz * 7 + r, 137) - 0.5) * (CHUNK_SIZE - 5);
    const rock = new THREE.Mesh(ROCK_GEO, MAT_ROCK);
    rock.position.set(rx, terrainH(rx, rz) + 0.4, rz);
    rock.scale.set(0.8 + hash2(cx, r, 141) * 0.9, 0.55 + hash2(r, cz, 149) * 0.5, 0.8 + hash2(cx, cz, 151 + r) * 0.8);
    rock.rotation.set(r * 0.7, hash2(cx + r, cz, 157) * 6, 0.3);
    group.add(rock);
  }

  // Procedural Detailed Ornate Primogem Chest (38% of chunks)
  const chestKey = `ch_${cx}_${cz}`;
  if (hash2(cx, cz, 303) < 0.38 && !collectedKeys.has(chestKey)) {
    const wx = originX + (hash2(cx, cz, 307) - 0.5) * 18;
    const wz = originZ + (hash2(cx, cz, 311) - 0.5) * 18;
    const chest = new THREE.Group();
    const body = new THREE.Mesh(CHEST_BODY_GEO, MAT_CHEST_WOOD);
    body.position.y = 0.28;
    const lid = new THREE.Mesh(CHEST_LID_GEO, MAT_CHEST_GOLD);
    lid.position.y = 0.56;
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), MAT_CHEST_GOLD);
    lock.position.set(0, 0.42, 0.39);
    chest.add(body, lid, lock);
    chest.position.set(wx, terrainH(wx, wz) + 0.05, wz);
    group.add(chest);
    chunkChests.push({ key: chestKey, mesh: chest });
  }

  // Procedural Floating Anemoculus Orb with Halo Ring (48% of chunks)
  const orbKey = `orb_${cx}_${cz}`;
  if (hash2(cx, cz, 409) < 0.48 && !collectedKeys.has(orbKey)) {
    const wx = originX + (hash2(cx, cz, 419) - 0.5) * 20;
    const wz = originZ + (hash2(cx, cz, 421) - 0.5) * 20;
    const orbG = new THREE.Group();
    orbG.add(new THREE.Mesh(ORB_GEO, MAT_ORB), new THREE.Mesh(ORB_RING_GEO, MAT_CHEST_GOLD));
    orbG.position.set(wx, terrainH(wx, wz) + 3.2 + hash2(cx, cz, 431) * 2.5, wz);
    group.add(orbG);
    chunkOrbs.push({ key: orbKey, mesh: orbG });
  }

  scene.add(group);
  return { group, geo, chests: chunkChests, orbs: chunkOrbs };
}

function updateChunks(px, pz) {
  const pcx = Math.round(px / CHUNK_SIZE);
  const pcz = Math.round(pz / CHUNK_SIZE);
  const needed = new Set();

  for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
    for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
      const cx = pcx + dx;
      const cz = pcz + dz;
      const key = `${cx},${cz}`;
      needed.add(key);
      if (!activeChunks.has(key)) {
        activeChunks.set(key, buildChunk(cx, cz));
      }
    }
  }

  for (const [key, ch] of activeChunks) {
    if (!needed.has(key)) {
      scene.remove(ch.group);
      ch.geo.dispose();
      activeChunks.delete(key);
    }
  }
}

// ============================================================================
// STORY LANDMARKS: LYRA NPC, ANCIENT SHRINES, QUEST BEACON & FINAL BOSS
// ============================================================================
const storyGroup = new THREE.Group();
scene.add(storyGroup);

const questBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 48, 12, 1, true), MAT_BEACON);
storyGroup.add(questBeacon);

function makeLandmark(x, z, color, label) {
  const g = new THREE.Group();
  const baseY = terrainH(x, z);
  // Stepped Ancient Temple Dais + Twin Carved Pillars + Arch Lintel + Floating Crystal
  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.55, 10), MAT_MARBLE);
  dais1.position.y = 0.25;
  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 0.5, 10), MAT_MARBLE);
  dais2.position.y = 0.72;
  const leftCol = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 5.2, 10), MAT_MARBLE);
  leftCol.position.set(-2.2, 3.0, 0);
  const rightCol = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 5.2, 10), MAT_MARBLE);
  rightCol.position.set(2.2, 3.0, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.65, 1.15), MAT_MARBLE);
  lintel.position.set(0, 5.8, 0);
  const trim = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.16, 1.24), MAT_CHEST_GOLD);
  trim.position.set(0, 5.5, 0);
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.85, 0),
    new THREE.MeshPhongMaterial({ color, emissive: color, emissiveIntensity: 0.55, shininess: 120 }),
  );
  crystal.position.y = 2.75;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.06, 6, 24), MAT_CHEST_GOLD);
  ring.position.y = 2.75;
  ring.rotation.x = Math.PI / 2.6;
  g.add(dais1, dais2, leftCol, rightCol, lintel, trim, crystal, ring);
  g.position.set(x, baseY - 0.1, z);
  storyGroup.add(g);
  return { group: g, crystal, ring, x, z, label };
}

let landmarks = {};
let finalBoss = null;

function rebuildStoryLandmarks() {
  while (storyGroup.children.length > 0) storyGroup.remove(storyGroup.children[0]);
  storyGroup.add(questBeacon);
  landmarks = {
    lyra: makeLandmark(STORY_ANCHORS.lyra.x, STORY_ANCHORS.lyra.z, 0x34d399, "LYRA"),
    shrine1: makeLandmark(STORY_ANCHORS.shrine1.x, STORY_ANCHORS.shrine1.z, 0xfacc15, "DESERT SHRINE"),
    shrine2: makeLandmark(STORY_ANCHORS.shrine2.x, STORY_ANCHORS.shrine2.z, 0x38bdf8, "RUIN SHRINE"),
    frostSeal: makeLandmark(STORY_ANCHORS.frostSeal.x, STORY_ANCHORS.frostSeal.z, 0x7dd3fc, "CRYO SEAL"),
  };
  finalBoss = null;
}

function createBossMesh() {
  const g = new THREE.Group();
  const armorMat = new THREE.MeshPhongMaterial({ color: 0x1e1028, emissive: 0x260824, specular: 0xc084fc, shininess: 95 });
  const coreMat = new THREE.MeshPhongMaterial({ color: 0xff2a5f, emissive: 0xff1e4b, emissiveIntensity: 0.8, shininess: 120 });
  const goldMat = MAT_CHEST_GOLD;

  // Armored Legs
  const legGeo = new THREE.CylinderGeometry(0.45, 0.58, 2.3, 8);
  const legL = new THREE.Mesh(legGeo, armorMat); legL.position.set(-0.85, 1.15, 0);
  const legR = new THREE.Mesh(legGeo, armorMat); legR.position.set(0.85, 1.15, 0);
  // Sculpted Torso + Glowing Abyssal Reactor Core
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.05, 2.7, 8), armorMat);
  torso.position.y = 3.4;
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 0), coreMat);
  core.position.set(0, 3.6, 1.15);
  // Spiked Shoulder Pauldrons
  const pauldronGeo = new THREE.DodecahedronGeometry(0.85, 0);
  const paulL = new THREE.Mesh(pauldronGeo, armorMat); paulL.position.set(-1.95, 4.4, 0);
  const paulR = new THREE.Mesh(pauldronGeo, armorMat); paulR.position.set(1.95, 4.4, 0);
  // Articulated Energy Arms
  const armGeo = new THREE.CylinderGeometry(0.32, 0.42, 2.4, 8);
  const armL = new THREE.Mesh(armGeo, armorMat); armL.position.set(-2.15, 2.9, 0.3);
  const armR = new THREE.Mesh(armGeo, armorMat); armR.position.set(2.15, 2.9, 0.3);
  const fistL = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat); fistL.position.set(-2.15, 1.65, 0.45);
  const fistR = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), coreMat); fistR.position.set(2.15, 1.65, 0.45);
  // Horned Crown Helm + Glowing Visor
  const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), armorMat); head.position.set(0, 5.25, 0);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.2, 0.35), coreMat); visor.position.set(0, 5.25, 0.6);
  const hornGeo = new THREE.ConeGeometry(0.2, 1.15, 6);
  const hornL = new THREE.Mesh(hornGeo, goldMat); hornL.position.set(-0.62, 5.95, 0); hornL.rotation.z = 0.4;
  const hornR = new THREE.Mesh(hornGeo, goldMat); hornR.position.set(0.62, 5.95, 0); hornR.rotation.z = -0.4;
  // Rotating Arcane Halo Ring behind shoulders
  const halo = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.1, 8, 28), goldMat);
  halo.position.set(0, 4.5, -0.9);

  g.add(legL, legR, torso, core, paulL, paulR, armL, armR, fistL, fistR, head, visor, hornL, hornR, halo);
  g.userData = { armL, armR, halo, core };
  return g;
}

function spawnFinalBoss() {
  if (finalBoss) return;
  const bx = STORY_ANCHORS.bossArena.x;
  const bz = STORY_ANCHORS.bossArena.z;
  const mesh = createBossMesh();
  mesh.position.set(bx, terrainH(bx, bz), bz);
  scene.add(mesh);
  finalBoss = { mesh, isBoss: true, isFinalBoss: true, element: "electro", hp: 2400, maxHp: 2400, frozen: 0, hop: 0, cd: 1.5 };
  mobs.push(finalBoss);
  document.getElementById("boss-bar").classList.remove("hidden");
  showBanner("👑 THE ABYSSAL SOVEREIGN HAS AWAKENED!", 3.0);
}

// Ornate Multi-Part First-Person Elemental Sword + Gloved Hand
const bladeGroup = new THREE.Group();
const bladeMat = new THREE.MeshPhongMaterial({ color: 0x34d399, emissive: 0x0e5e41, specular: 0xffffff, shininess: 130 });
const hiltMat = new THREE.MeshPhongMaterial({ color: 0x2a1f1b, shininess: 25 });
const sleeveMat = new THREE.MeshPhongMaterial({ color: 0x1e293b, shininess: 25 });
const gloveMat = new THREE.MeshPhongMaterial({ color: 0x0f172a, shininess: 40 });

const bladeCore = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.085, 0.72), bladeMat);
bladeCore.position.set(0, 0.04, -0.46);
const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.058, 0.22, 4), bladeMat);
bladeTip.rotation.x = -Math.PI / 2;
bladeTip.rotation.z = Math.PI / 4;
bladeTip.position.set(0, 0.04, -0.92);
const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.06), MAT_CHEST_GOLD);
crossguard.position.set(0, 0.04, -0.09);
const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.22, 8), hiltMat);
grip.rotation.x = Math.PI / 2;
grip.position.set(0, 0.02, 0.04);
const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), MAT_CHEST_GOLD);
pommel.position.set(0, 0.02, 0.16);
const glove = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.08, 0.13), gloveMat);
glove.position.set(0.01, -0.01, 0.05);
const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.34, 8), sleeveMat);
forearm.rotation.x = Math.PI / 2.25;
forearm.position.set(0.06, -0.1, 0.24);
const blade = bladeCore; // keeps selectHero(idx) color sync working cleanly!
bladeGroup.add(bladeCore, bladeTip, crossguard, grip, pommel, glove, forearm);
bladeGroup.position.set(0.34, -0.27, -0.44);
camera.add(bladeGroup);

const mobs = [];
const bolts = [];
const novas = [];

function createSlimeMesh(el) {
  const cols = { pyro: 0xff5722, hydro: 0x00b4ff, electro: 0xb366ff, cryo: 0x7dd3fc };
  const col = cols[el] || 0x34d399;
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    SLIME_BODY_GEO,
    new THREE.MeshPhongMaterial({ color: col, emissive: col, emissiveIntensity: 0.22, shininess: 120, transparent: true, opacity: 0.84 }),
  );
  outer.scale.set(1.08, 0.85, 1.08);
  const inner = new THREE.Mesh(SLIME_CORE_GEO, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  const eyeL = new THREE.Mesh(SLIME_EYE_GEO, MAT_EYE_DARK); eyeL.position.set(-0.24, 0.12, 0.68);
  const eyeR = new THREE.Mesh(SLIME_EYE_GEO, MAT_EYE_DARK); eyeR.position.set(0.24, 0.12, 0.68);
  const halo = new THREE.Mesh(SLIME_HALO_GEO, new THREE.MeshBasicMaterial({ color: col }));
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 0.86;
  g.add(outer, inner, eyeL, eyeR, halo);
  return g;
}

function spawnWildSlimeNear(px, pz) {
  if (mobs.length >= 10) return;
  const elList = ["pyro", "hydro", "electro", "cryo"];
  const el = elList[Math.floor(Math.random() * elList.length)];
  const a = Math.random() * Math.PI * 2;
  const r = 18 + Math.random() * 24;
  const x = px + Math.cos(a) * r;
  const z = pz + Math.sin(a) * r;
  const mesh = createSlimeMesh(el);
  mesh.position.set(x, terrainH(x, z) + 0.72, z);
  scene.add(mesh);
  mobs.push({ mesh, isBoss: false, isFinalBoss: false, element: el, hp: 165, maxHp: 165, frozen: 0, hop: Math.random() * 6, cd: 1.5 });
}

// ============================================================================
// STORY STATE & DIALOGUE ENGINE
// ============================================================================
const state = {
  phase: "menu",
  heroIdx: 0,
  hp: 1000,
  maxHp: 1000,
  energy: 60,
  cdE: 0,
  cdQ: 0,
  swing: 0,
  gliding: false,
  bannerTimer: 0,
  dialogueQueue: [],
  fullMapOpen: false,
};

const player = { pos: new THREE.Vector3(0, 8, 6), velY: 0, yaw: 0, pitch: 0, onGround: false };
const keys = {};
const _proj = new THREE.Vector3();

function queueDialogue(lines) {
  state.dialogueQueue.push(...lines);
  showNextDialogue();
}

function showNextDialogue() {
  const box = document.getElementById("dialogue-box");
  if (!state.dialogueQueue.length) {
    box.classList.add("hidden");
    return;
  }
  const cur = state.dialogueQueue[0];
  document.getElementById("dlg-speaker").textContent = cur.sp;
  document.getElementById("dlg-text").textContent = cur.txt;
  box.classList.remove("hidden");
}

function advanceDialogue() {
  if (!state.dialogueQueue.length) return false;
  state.dialogueQueue.shift();
  showNextDialogue();
  return true;
}

function getActiveQuestInfo() {
  if (save.act === 1) {
    if (!save.talkedLyra) {
      return { act: "ACT I · AWAKENING", title: "Chronicles of the Shattered Sky", obj: "Approach Lyra at the Wind Shrine & press [F]", target: STORY_ANCHORS.lyra };
    }
    return { act: "ACT I · VISION RESTORED", title: "Gather the Wind's Blessing", obj: `Collect Floating Anemoculi (${save.actProgress}/3)`, target: STORY_ANCHORS.lyra };
  }
  if (save.act === 2) {
    const s1 = save.shrinesActivated.includes("shrine1");
    const target = s1 ? STORY_ANCHORS.shrine2 : STORY_ANCHORS.shrine1;
    return { act: "ACT II · WHISPERS OF THE RUINS", title: "Unseal the Two Outer Shrines", obj: `Activate Shrines (${save.shrinesActivated.length}/2) & Reactions (${Math.min(3, save.actProgress)}/3)`, target };
  }
  if (save.act === 3) {
    return { act: "ACT III · THE FROZEN SPIRE", title: "Recover the Cryo Seal", obj: "Journey to the Frozen Seal Shrine & press [F]", target: STORY_ANCHORS.frostSeal };
  }
  if (save.act === 4) {
    return { act: "ACT IV · OBSIDIAN CALDERA", title: "Fall of the Abyssal Sovereign", obj: "Approach the Crimson Beacon & defeat the Final Boss!", target: STORY_ANCHORS.bossArena };
  }
  return { act: "EPILOGUE · ARCHON OF AETHERIA", title: "Endless Seeded Exploration", obj: "Story Complete! Explore infinite biomes, chests & Wishes!", target: null };
}

function checkStoryProgression() {
  if (save.act === 1 && save.talkedLyra && save.actProgress >= 3) {
    save.act = 2;
    save.actProgress = 0;
    save.primos += 120;
    persist({ xpGain: 180, rpDelta: 55, primosDelta: 120 }, true);
    queueDialogue(DIALOGUES.act2);
    showBanner("⭐ ACT I COMPLETE! (+120 ✨ PRIMOGEMS · ☁️ +180 XP)", 2.5);
  } else if (save.act === 2 && save.shrinesActivated.length >= 2 && save.actProgress >= 3) {
    save.act = 3;
    save.actProgress = 0;
    save.primos += 160;
    persist({ xpGain: 240, rpDelta: 75, primosDelta: 160 }, true);
    queueDialogue(DIALOGUES.act3);
    showBanner("⭐ ACT II COMPLETE! (+160 ✨ PRIMOGEMS · ☁️ +240 XP)", 2.5);
  }
}

function showBanner(txt, dur = 1.8) {
  const el = document.getElementById("banner");
  el.textContent = txt;
  el.classList.add("show");
  state.bannerTimer = dur;
}

function floatText(worldPos, txt, color = "#fff") {
  _proj.copy(worldPos).project(camera);
  if (_proj.z > 1) return;
  const d = document.createElement("div");
  d.className = "fl";
  d.textContent = txt;
  d.style.left = `${(_proj.x * 0.5 + 0.5) * window.innerWidth}px`;
  d.style.top = `${(-_proj.y * 0.5 + 0.5) * window.innerHeight}px`;
  d.style.color = color;
  document.getElementById("floaters").appendChild(d);
  setTimeout(() => d.remove(), 900);
}

function spawnNova(pos, hex, maxScale = 12) {
  const m = new THREE.Mesh(
    NOVA_GEO,
    new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.set(pos.x, pos.y + 0.25, pos.z);
  scene.add(m);
  novas.push({ m, life: 0.55, maxScale });
}

function selectHero(idx) {
  state.heroIdx = idx;
  const h = HEROES[idx];
  blade.material.color.setHex(h.color);
  blade.material.emissive.setHex(h.color);
  document.querySelectorAll(".p-slot").forEach((el) => el.classList.toggle("active", Number(el.dataset.h) === idx));
}

function damageMob(mob, baseDmg, elemId) {
  let mult = 1.0;
  let reactName = null;
  let reactCol = "#fff";
  const pair = [mob.element, elemId].sort().join("+");
  if (mob.element && mob.element !== elemId) {
    if (pair === "cryo+pyro") { mult = 2.0; reactName = "🔥❄️ MELT!"; reactCol = "#ff7849"; }
    else if (pair === "hydro+pyro") { mult = 1.8; reactName = "🔥💧 VAPORIZE!"; reactCol = "#38bdf8"; }
    else if (pair === "electro+pyro") { mult = 1.65; reactName = "⚡🔥 OVERLOADED!"; reactCol = "#ff3b6b"; }
    else if (pair === "cryo+hydro") { mult = 1.3; reactName = "❄️💧 FROZEN!"; reactCol = "#7dd3fc"; mob.frozen = 3.5; }
    else if (elemId === "anemo") { mult = 1.45; reactName = "🌪️ SWIRL!"; reactCol = "#34d399"; }
  }
  const finalDmg = Math.round(baseDmg * mult * save.atkMult);
  mob.hp -= finalDmg;
  if (reactName) {
    floatText(mob.mesh.position.clone().add(new THREE.Vector3(0, 1.8, 0)), `${reactName} ${finalDmg}`, reactCol);
    if (save.act === 2) { save.actProgress++; persist(); checkStoryProgression(); }
  } else {
    floatText(mob.mesh.position.clone().add(new THREE.Vector3(0, 1.2, 0)), `${finalDmg}`, HEROES[state.heroIdx].hex);
  }

  if (mob.isFinalBoss) {
    document.getElementById("boss-fill").style.width = `${Math.max(0, (mob.hp / mob.maxHp) * 100)}%`;
  }

  if (mob.hp <= 0) {
    scene.remove(mob.mesh);
    const idx = mobs.indexOf(mob);
    if (idx >= 0) mobs.splice(idx, 1);

    if (mob.isFinalBoss) {
      finalBoss = null;
      document.getElementById("boss-bar").classList.add("hidden");
      save.act = 5;
      save.primos += 640;
      save.atkMult = Number((save.atkMult + 0.5).toFixed(2));
      save.bossesDefeated = (save.bossesDefeated || 0) + 1;
      persist({ xpGain: 480, rpDelta: 180, primosDelta: 640, killsAdd: 1, winsAdd: 1, matchesAdd: 1 }, true);
      spawnNova(mob.mesh.position, 0xfacc15, 28);
      queueDialogue(DIALOGUES.epilogue);
      showBanner("👑 ABYSSAL SOVEREIGN DEFEATED! (+640 ✨ · ☁️ +480 XP)", 3.5);
    } else {
      save.primos += 15;
      persist({ xpGain: 28, killsAdd: 1 }, false);
      state.energy = Math.min(100, state.energy + 20);
    }
  }
}

function castAttack() {
  state.swing = 1.0;
  const h = HEROES[state.heroIdx];
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial({ color: h.color }));
  orb.position.copy(camera.position).addScaledVector(dir, 0.8);
  scene.add(orb);
  bolts.push({ mesh: orb, vel: dir.multiplyScalar(38), elem: h.id, dmg: 60, life: 1.4 });
}

function castSkillE() {
  if (state.cdE > 0) return;
  const h = HEROES[state.heroIdx];
  state.cdE = 4.5;
  state.energy = Math.min(100, state.energy + 25);
  const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
  const center = player.pos.clone().addScaledVector(dir, 6);
  spawnNova(center, h.color, 11);
  showBanner(`${h.icon} ${h.skill.toUpperCase()}!`, 1.3);
  for (const m of [...mobs]) {
    if (m.mesh.position.distanceTo(center) < 12) damageMob(m, 125, h.id);
  }
}

function castBurstQ() {
  if (state.energy < 100 || state.cdQ > 0) return;
  const h = HEROES[state.heroIdx];
  state.energy = 0;
  state.cdQ = 9;
  state.hp = Math.min(state.maxHp, state.hp + 300);
  spawnNova(player.pos, h.color, 22);
  showBanner(`✨ ELEMENTAL BURST: ${h.burst.toUpperCase()}!`, 2.0);
  for (const m of [...mobs]) {
    if (m.mesh.position.distanceTo(player.pos) < 23) damageMob(m, 290, h.id);
  }
}

function tryInteract() {
  if (advanceDialogue()) return;

  // Check Lyra NPC
  if (Math.hypot(player.pos.x - STORY_ANCHORS.lyra.x, player.pos.z - STORY_ANCHORS.lyra.z) < 5.5) {
    if (!save.talkedLyra) {
      save.talkedLyra = true;
      persist();
      queueDialogue(DIALOGUES.intro);
      return;
    }
    showBanner("✨ Lyra: Follow the Golden Compass Beacon, Traveler!", 1.8);
    return;
  }

  // Check Act 2 Shrines
  if (save.act === 2) {
    for (const key of ["shrine1", "shrine2"]) {
      const a = STORY_ANCHORS[key];
      if (!save.shrinesActivated.includes(key) && Math.hypot(player.pos.x - a.x, player.pos.z - a.z) < 5.5) {
        save.shrinesActivated.push(key);
        save.primos += 60;
        persist();
        spawnNova(new THREE.Vector3(a.x, terrainH(a.x, a.z), a.z), 0xfacc15, 14);
        showBanner("⛩️ ANCIENT SHRINE UNSEALED! (+60 ✨)", 2.2);
        checkStoryProgression();
        return;
      }
    }
  }

  // Check Act 3 Cryo Seal
  if (save.act === 3 && Math.hypot(player.pos.x - STORY_ANCHORS.frostSeal.x, player.pos.z - STORY_ANCHORS.frostSeal.z) < 5.5) {
    save.act = 4;
    save.primos += 200;
    persist();
    spawnNova(player.pos, 0x7dd3fc, 18);
    queueDialogue(DIALOGUES.act4);
    showBanner("❄️ CRYO SEAL RECOVERED! PROCEED TO THE FINAL BOSS!", 2.6);
  }
}

function initWorldFromSeed(seedStr) {
  save.seedStr = String(seedStr || "AETHER-777").trim().toUpperCase();
  WORLD_SEED = hashSeedStr(save.seedStr);
  persist();
  for (const ch of activeChunks.values()) { scene.remove(ch.group); ch.geo.dispose(); }
  activeChunks.clear();
  for (const m of mobs) scene.remove(m.mesh);
  mobs.length = 0;
  rebuildStoryLandmarks();
  player.pos.set(0, terrainH(0, 6) + 2, 6);
  updateChunks(player.pos.x, player.pos.z);
}

// Menu Controls
const seedInput = document.getElementById("seed-input");
seedInput.value = save.seedStr;

document.getElementById("btn-rand-seed").addEventListener("click", () => {
  seedInput.value = `TEYVAT-${Math.floor(100 + Math.random() * 899)}`;
});

document.getElementById("btn-wish").addEventListener("click", () => {
  const out = document.getElementById("wish-result");
  if (save.primos < 160) {
    out.textContent = `Need 160 Primogems (you have ${save.primos} ✨). Complete Story Acts & open chests!`;
    return;
  }
  save.primos -= 160;
  save.wishes++;
  const is5 = save.wishes % 5 === 0 || Math.random() < 0.25;
  save.atkMult = Number((save.atkMult + (is5 ? 0.35 : 0.15)).toFixed(2));
  persist();
  out.textContent = is5
    ? `★★★★★ PULLED 5★ ENGULFING LIGHTNING! Permanent ATK ×${save.atkMult}!`
    : `★★★★ PULLED 4★ FAVORITE BLADE! Permanent ATK ×${save.atkMult}!`;
});

document.getElementById("btn-reset-story").addEventListener("click", () => {
  save = { ...DEFAULT_SAVE, seedStr: seedInput.value || "AETHER-777" };
  persist();
  collectedKeys.clear();
  initWorldFromSeed(save.seedStr);
  document.getElementById("wish-result").textContent = "↻ Story progress reset! Ready for Act I.";
});

document.getElementById("btn-play").addEventListener("click", () => {
  if (!cloud.isLoggedIn()) return;
  cloud.setPillVisible(false);
  initWorldFromSeed(seedInput.value);
  state.phase = "playing";
  document.getElementById("menu").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  document.getElementById("crosshair").classList.remove("hidden");
  canvas.requestPointerLock?.();
  if (save.act === 1 && !save.talkedLyra) {
    showBanner("✨ APPROACH LYRA AT THE WIND SHRINE [F] TO BEGIN ACT I", 3.2);
  }
});

document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement !== canvas && state.phase === "playing") {
    state.phase = "menu";
    cloud.setPillVisible(true);
    persist(null, true);
    state.fullMapOpen = false;
    document.getElementById("fullmap-modal").classList.add("hidden");
    document.getElementById("menu").classList.remove("hidden");
    document.getElementById("hud").classList.add("hidden");
    document.getElementById("crosshair").classList.add("hidden");
  }
});

document.addEventListener("mousemove", (e) => {
  if (document.pointerLockElement !== canvas || state.phase !== "playing") return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * 0.0022, -1.4, 1.4);
});
document.addEventListener("mousedown", (e) => {
  if (state.phase !== "playing") return;
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.(); return; }
  if (e.button === 0) {
    if (state.dialogueQueue.length) advanceDialogue();
    else castAttack();
  }
});
document.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (state.phase !== "playing") return;
  if (e.code === "KeyM") {
    state.fullMapOpen = !state.fullMapOpen;
    document.getElementById("fullmap-modal").classList.toggle("hidden", !state.fullMapOpen);
    if (state.fullMapOpen) drawFullWorldMap();
    return;
  }
  if (e.code === "Digit1") selectHero(0);
  if (e.code === "Digit2") selectHero(1);
  if (e.code === "Digit3") selectHero(2);
  if (e.code === "Digit4") selectHero(3);
  if (e.code === "KeyE") castSkillE();
  if (e.code === "KeyQ") castBurstQ();
  if (e.code === "KeyF" || e.code === "Enter") tryInteract();
});
document.addEventListener("keyup", (e) => (keys[e.code] = false));
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

// ============================================================================
// LIVE CORNER BIOME MINIMAP + [M] FULL INTERACTIVE WORLD ATLAS MAP
// ============================================================================
const miniCanvas = document.getElementById("minimap-canvas");
const miniCtx = miniCanvas ? miniCanvas.getContext("2d") : null;
const fullCanvas = document.getElementById("fullmap-canvas");
const fullCtx = fullCanvas ? fullCanvas.getContext("2d") : null;

const BIOME_MAP_COL = {
  meadow: "#4ea855",
  desert: "#d8b468",
  frost: "#cde2f5",
  caldera: "#552940",
};

function renderWorldMap(ctx, size, centerX, centerZ, spanMeters, showLabels) {
  if (!ctx) return;
  const grid = showLabels ? 64 : 30;
  const cell = size / grid;
  const half = spanMeters * 0.5;
  for (let gx = 0; gx < grid; gx++) {
    const wx = centerX - half + ((gx + 0.5) / grid) * spanMeters;
    for (let gz = 0; gz < grid; gz++) {
      const wz = centerZ - half + ((gz + 0.5) / grid) * spanMeters;
      ctx.fillStyle = BIOME_MAP_COL[getBiomeAt(wx, wz)] || "#4ea855";
      ctx.fillRect(gx * cell, gz * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const toX = (wx) => ((wx - (centerX - half)) / spanMeters) * size;
  const toZ = (wz) => ((wz - (centerZ - half)) / spanMeters) * size;

  // Grid lines
  ctx.strokeStyle = "rgba(15,23,42,0.22)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const p = (size / 4) * i;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(size, p); ctx.stroke();
  }

  // Active Chests
  ctx.fillStyle = "#fde047";
  for (const ch of activeChunks.values()) {
    for (const c of ch.chests) {
      if (collectedKeys.has(c.key)) continue;
      const cx = toX(c.mesh.position.x), cz = toZ(c.mesh.position.z);
      if (cx >= 0 && cx <= size && cz >= 0 && cz <= size) ctx.fillRect(cx - 2, cz - 2, 4, 4);
    }
  }

  // Wild Mobs
  for (const m of mobs) {
    const mx = toX(m.mesh.position.x), mz = toZ(m.mesh.position.z);
    if (mx < 0 || mx > size || mz < 0 || mz > size) continue;
    ctx.fillStyle = m.isFinalBoss ? "#ff1e4b" : "#fb7185";
    ctx.beginPath(); ctx.arc(mx, mz, m.isFinalBoss ? 6 : 3, 0, Math.PI * 2); ctx.fill();
  }

  // Story Anchors
  const anchors = [
    { ...STORY_ANCHORS.lyra, col: "#34d399", label: "Lyra" },
    { ...STORY_ANCHORS.shrine1, col: "#facc15", label: "Desert Shrine" },
    { ...STORY_ANCHORS.shrine2, col: "#38bdf8", label: "Ruin Shrine" },
    { ...STORY_ANCHORS.frostSeal, col: "#e0f2fe", label: "Cryo Seal" },
    { ...STORY_ANCHORS.bossArena, col: "#ff3b6b", label: "Boss Citadel" },
  ];
  for (const a of anchors) {
    const ax = toX(a.x), az = toZ(a.z);
    if (ax < -12 || ax > size + 12 || az < -12 || az > size + 12) continue;
    ctx.fillStyle = a.col;
    ctx.strokeStyle = "#0b1326";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ax, az, showLabels ? 6 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (showLabels) {
      ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "rgba(0,0,0,0.85)";
      ctx.lineWidth = 3;
      ctx.strokeText(a.label, ax + 9, az + 4);
      ctx.fillText(a.label, ax + 9, az + 4);
    }
  }

  // Active Quest Line
  const qInfo = getActiveQuestInfo();
  const px = toX(player.pos.x), pz = toZ(player.pos.z);
  if (qInfo.target) {
    const tx = toX(qInfo.target.x), tz = toZ(qInfo.target.z);
    ctx.strokeStyle = "rgba(250,204,21,0.75)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(px, pz); ctx.lineTo(tx, tz); ctx.stroke();
    ctx.setLineDash([]);
  }

  // Player Vision Cone & Arrow
  const angle = -player.yaw - Math.PI / 2;
  ctx.fillStyle = "rgba(56,189,248,0.28)";
  ctx.beginPath();
  ctx.moveTo(px, pz);
  ctx.arc(px, pz, showLabels ? 26 : 18, angle - 0.55, angle + 0.55);
  ctx.closePath();
  ctx.fill();

  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(-player.yaw);
  ctx.fillStyle = "#38bdf8";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -7); ctx.lineTo(5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5, 6);
  ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawFullWorldMap() {
  const title = document.getElementById("fullmap-title");
  if (title) title.textContent = `🗺️ AETHERIA WORLD ATLAS (SEED: ${save.seedStr}) · PRESS [M] TO CLOSE`;
  const far = Math.hypot(player.pos.x, player.pos.z) > 165;
  renderWorldMap(fullCtx, 440, far ? player.pos.x : 0, far ? player.pos.z : 0, 360, true);
}

// Initialize preview world on load
initWorldFromSeed(save.seedStr);

let prev = performance.now();
let fCnt = 0, fAcc = 0, chunkAcc = 0, slimeAcc = 0, mapAcc = 0;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  if (state.phase !== "playing") {
    camera.position.set(Math.cos(now * 0.00018) * 32, 18, Math.sin(now * 0.00018) * 32);
    skyDome.position.copy(camera.position);
    camera.lookAt(0, 3, -15);
    renderer.render(scene, camera);
    return;
  }

  fCnt++; fAcc += dt;
  if (fAcc >= 0.4) {
    document.getElementById("fps-el").textContent = `FPS: ${Math.round(fCnt / fAcc)} · GPU`;
    fCnt = 0; fAcc = 0;
  }

  const hero = HEROES[state.heroIdx];
  let ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  let iz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  if (ix || iz) {
    const l = Math.hypot(ix, iz); ix /= l; iz /= l;
    const spd = (keys.ShiftLeft ? 16 : 10) * hero.speed;
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    player.pos.x += (-s * -iz + c * ix) * spd * dt;
    player.pos.z += (-c * -iz - s * ix) * spd * dt;
  }

  if (keys.Space && player.onGround) { player.velY = 12; player.onGround = false; }
  state.gliding = !player.onGround && player.velY < -0.5 && Boolean(keys.Space);
  player.velY -= (state.gliding ? 3.0 : 22) * dt;
  if (state.gliding) player.velY = Math.max(player.velY, -2.0);
  player.pos.y += player.velY * dt;

  const fy = terrainH(player.pos.x, player.pos.z);
  if (player.pos.y <= fy) { player.pos.y = fy; player.velY = 0; player.onGround = true; state.gliding = false; }

  camera.position.set(player.pos.x, player.pos.y + 1.78, player.pos.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  skyDome.position.copy(camera.position);

  if (state.swing > 0) state.swing = Math.max(0, state.swing - dt * 5);
  bladeGroup.rotation.x = -state.swing * 0.9;
  bladeGroup.rotation.z = Math.sin(now * 0.004) * 0.025 + state.swing * 0.35;
  if (state.cdE > 0) state.cdE = Math.max(0, state.cdE - dt);
  if (state.cdQ > 0) state.cdQ = Math.max(0, state.cdQ - dt);
  if (state.bannerTimer > 0) { state.bannerTimer -= dt; if (state.bannerTimer <= 0) document.getElementById("banner").classList.remove("show"); }

  // Infinite World Chunk Streaming + Smooth Biome Atmosphere Transition
  chunkAcc += dt;
  if (chunkAcc >= 0.35) {
    chunkAcc = 0;
    updateChunks(player.pos.x, player.pos.z);
  }
  const curBiomeKey = getBiomeAt(player.pos.x, player.pos.z);
  const curBiome = BIOMES[curBiomeKey];
  currentSky.lerp(new THREE.Color(curBiome.sky), dt * 1.5);
  scene.fog.color.lerp(new THREE.Color(curBiome.fog), dt * 1.5);

  // Spawn Final Boss when approaching Boss Arena in Act 4
  if (save.act === 4 && !finalBoss && Math.hypot(player.pos.x - STORY_ANCHORS.bossArena.x, player.pos.z - STORY_ANCHORS.bossArena.z) < 42) {
    spawnFinalBoss();
  }

  // Wild Slime spawner around player in infinite world
  slimeAcc += dt;
  if (slimeAcc >= 2.2) {
    slimeAcc = 0;
    spawnWildSlimeNear(player.pos.x, player.pos.z);
  }

  // Animate Story Landmarks & Quest Beacon
  const qInfo = getActiveQuestInfo();
  if (qInfo.target) {
    questBeacon.visible = true;
    questBeacon.position.set(qInfo.target.x, terrainH(qInfo.target.x, qInfo.target.z) + 24, qInfo.target.z);
    questBeacon.material.color.setHex(save.act === 4 ? 0xff1e4b : 0xfacc15);
  } else {
    questBeacon.visible = false;
  }
  for (const lm of Object.values(landmarks)) {
    lm.crystal.rotation.y += dt * 1.6;
    if (lm.ring) lm.ring.rotation.z += dt * 1.1;
  }

  // Check proximity to interactable story shrines
  let promptTxt = "";
  if (Math.hypot(player.pos.x - STORY_ANCHORS.lyra.x, player.pos.z - STORY_ANCHORS.lyra.z) < 5.5) promptTxt = "PRESS [F] TO SPEAK WITH LYRA";
  else if (save.act === 2 && (Math.hypot(player.pos.x - STORY_ANCHORS.shrine1.x, player.pos.z - STORY_ANCHORS.shrine1.z) < 5.5 || Math.hypot(player.pos.x - STORY_ANCHORS.shrine2.x, player.pos.z - STORY_ANCHORS.shrine2.z) < 5.5)) promptTxt = "PRESS [F] TO UNSEAL ANCIENT SHRINE";
  else if (save.act === 3 && Math.hypot(player.pos.x - STORY_ANCHORS.frostSeal.x, player.pos.z - STORY_ANCHORS.frostSeal.z) < 5.5) promptTxt = "PRESS [F] TO CLAIM CRYO SEAL";
  document.getElementById("prompt").classList.toggle("hidden", !promptTxt || state.dialogueQueue.length > 0);
  if (promptTxt) document.getElementById("prompt").textContent = promptTxt;

  // Collect Procedural Chests & Anemoculi in active chunks
  for (const ch of activeChunks.values()) {
    for (const c of ch.chests) {
      if (collectedKeys.has(c.key)) continue;
      c.mesh.rotation.y += dt * 1.5;
      if (c.mesh.position.distanceTo(player.pos) < 2.6) {
        collectedKeys.add(c.key);
        c.mesh.visible = false;
        save.primos += 60;
        persist();
        spawnNova(c.mesh.position, 0xfacc15, 7);
        showBanner("📦 TREASURE CHEST OPENED (+60 ✨ PRIMOGEMS!)", 1.7);
      }
    }
    for (const o of ch.orbs) {
      if (collectedKeys.has(o.key)) continue;
      o.mesh.rotation.y += dt * 2.5;
      if (o.mesh.position.distanceTo(camera.position) < 2.8) {
        collectedKeys.add(o.key);
        o.mesh.visible = false;
        save.primos += 35;
        state.energy = Math.min(100, state.energy + 30);
        if (save.act === 1 && save.talkedLyra) { save.actProgress++; checkStoryProgression(); }
        persist();
        showBanner("💎 ANEMOCULUS COLLECTED (+35 ✨)", 1.5);
      }
    }
  }

  // Projectiles & Novas
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    b.mesh.position.addScaledVector(b.vel, dt);
    b.life -= dt;
    let hit = false;
    for (const m of [...mobs]) {
      if (m.mesh.position.distanceTo(b.mesh.position) < (m.isFinalBoss ? 3.2 : 1.3)) {
        damageMob(m, b.dmg, b.elem);
        hit = true;
        break;
      }
    }
    if (hit || b.life <= 0) { scene.remove(b.mesh); bolts.splice(i, 1); }
  }
  for (let i = novas.length - 1; i >= 0; i--) {
    const n = novas[i];
    n.life -= dt;
    const p = 1 - n.life / 0.55;
    n.m.scale.setScalar(1 + p * n.maxScale);
    n.m.material.opacity = Math.max(0, 1 - p);
    if (n.life <= 0) { scene.remove(n.m); n.m.material.dispose(); novas.splice(i, 1); }
  }

  // Mobs AI + cleanup far slimes
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    const dx = player.pos.x - m.mesh.position.x;
    const dz = player.pos.z - m.mesh.position.z;
    const dist = Math.hypot(dx, dz) || 1;
    if (!m.isFinalBoss && dist > 78) { scene.remove(m.mesh); mobs.splice(i, 1); continue; }
    if (m.frozen > 0) { m.frozen -= dt; continue; }
    if (dist < 38 && dist > (m.isFinalBoss ? 4.2 : 2.2)) {
      const spd = m.isFinalBoss ? 4.2 : 4.8;
      m.mesh.position.x += (dx / dist) * spd * dt;
      m.mesh.position.z += (dz / dist) * spd * dt;
    }
    m.hop += dt * 5;
    const bh = terrainH(m.mesh.position.x, m.mesh.position.z) + (m.isFinalBoss ? 0 : 0.72);
    m.mesh.position.y = bh + (m.isFinalBoss ? 0 : Math.abs(Math.sin(m.hop)) * 0.7);
    m.mesh.rotation.y = Math.atan2(dx, dz);
    if (m.isFinalBoss && m.mesh.userData.halo) {
      m.mesh.userData.halo.rotation.z += dt * 1.8;
      m.mesh.userData.core.rotation.y += dt * 2.5;
      m.mesh.userData.armL.rotation.x = Math.sin(m.hop * 0.7) * 0.45;
      m.mesh.userData.armR.rotation.x = -Math.sin(m.hop * 0.7) * 0.45;
    }
    m.cd -= dt;
    if (dist < (m.isFinalBoss ? 5.5 : 2.8) && m.cd <= 0) {
      m.cd = 1.3;
      state.hp = Math.max(0, state.hp - (m.isFinalBoss ? 140 : 45));
      if (state.hp <= 0) {
        state.hp = state.maxHp;
        player.pos.set(0, terrainH(0, 6) + 3, 6);
        showBanner("✨ REVIVED AT WINDRISE STATUE!", 2.0);
      }
    }
  }

  // Sync HUD
  document.getElementById("primo-el").textContent = `✨ ${save.primos}`;
  document.getElementById("coord-el").textContent = `${Math.round(player.pos.x)}, ${Math.round(player.pos.z)}`;
  document.getElementById("biome-name").textContent = curBiome.name;
  document.getElementById("quest-act").textContent = qInfo.act;
  document.getElementById("quest-title").textContent = qInfo.title;
  document.getElementById("quest-obj").textContent = qInfo.obj;

  if (qInfo.target) {
    const distM = Math.round(Math.hypot(qInfo.target.x - player.pos.x, qInfo.target.z - player.pos.z));
    const ns = qInfo.target.z < player.pos.z ? "N" : "S";
    const ew = qInfo.target.x > player.pos.x ? "E" : "W";
    document.getElementById("waypoint-dir").textContent = `⭐ Quest: ${distM}m ${ns}${ew}`;
  } else {
    document.getElementById("waypoint-dir").textContent = "👑 Free Infinite Exploration";
  }

  document.getElementById("hero-title").textContent = `${hero.icon} ${hero.name} · ATK ×${save.atkMult}`;
  document.getElementById("hp-txt").textContent = `${Math.ceil(state.hp)} / ${state.maxHp}`;
  document.getElementById("hp-fill").style.width = `${(state.hp / state.maxHp) * 100}%`;
  document.getElementById("cd-e").textContent = state.cdE > 0 ? `${state.cdE.toFixed(1)}s` : "READY";
  document.getElementById("cd-q").textContent = state.energy >= 100 ? "READY!" : `${Math.round(state.energy)}%`;
  document.getElementById("sk-e").classList.toggle("cd", state.cdE > 0);
  document.getElementById("sk-q").classList.toggle("cd", state.energy < 100 || state.cdQ > 0);

  mapAcc += dt;
  if (mapAcc >= 0.14) {
    mapAcc = 0;
    renderWorldMap(miniCtx, 152, player.pos.x, player.pos.z, 170, false);
    if (state.fullMapOpen) drawFullWorldMap();
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
