import * as THREE from "three";
import { createCloudGameClient } from "../shared/cloud-sdk.js";

// ============================================================================
// VOXELCRAFT 3D — INFINITE CHUNK-STREAMING PROCEDURAL WORLD + 5-CHAPTER STORY
// + BATTAMIZDILL CLOUD LOGIN, PROGRESSION & BACKEND SAVES
// ============================================================================

const WORLD_SAVE_KEY = "voxelcraft_infinite_world_v2";

const BLOCKS = [
  { id: "grass", key: "1", name: "Grass", icon: "🟩", col: 0x4ca64c, top: 0x62cc5e },
  { id: "dirt", key: "2", name: "Dirt", icon: "🟫", col: 0x7a5230, top: 0x8a603b },
  { id: "stone", key: "3", name: "Stone", icon: "🪨", col: 0x7b838c, top: 0x8d959e },
  { id: "sand", key: "4", name: "Sand", icon: "🟨", col: 0xe3cb81, top: 0xf0db96 },
  { id: "log", key: "5", name: "Oak Log", icon: "🪵", col: 0x6b4a2b, top: 0x8c6742 },
  { id: "plank", key: "6", name: "Planks", icon: "🟧", col: 0xb0804f, top: 0xc2925e },
  { id: "brick", key: "7", name: "Bricks", icon: "🧱", col: 0xa13b33, top: 0xb64a41 },
  { id: "glass", key: "8", name: "Glass", icon: "🔷", col: 0xa5f3fc, top: 0xcffafe, alpha: true },
  { id: "glow", key: "9", name: "Glow", icon: "💡", col: 0xffd166, top: 0xfff3b0, emissive: 0xc49210 },
  { id: "tnt", key: "0", name: "TNT", icon: "🧨", col: 0xd92626, top: 0xf8fafc, explosive: true },
  // World-gen special blocks
  { id: "snow", name: "Snow", icon: "⬜", col: 0xeaf4fc, top: 0xffffff, hidden: true },
  { id: "diamond", name: "Diamond Ore", icon: "💎", col: 0x5c6670, top: 0x00f0ff, emissive: 0x0b4b5c, hidden: true },
  { id: "leaf", name: "Leaves", icon: "🌿", col: 0x2e8540, top: 0x3ba650, hidden: true },
  { id: "cactus", name: "Cactus", icon: "🌵", col: 0x2d8a4e, top: 0x3da862, hidden: true },
  { id: "obsidian", name: "Obsidian", icon: "🟣", col: 0x221233, top: 0x7e22ce, emissive: 0x2d0c4e, hidden: true },
];

// Deterministic Seeded 2D Noise for Infinite Self-Generating Terrain & Biomes
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0) || 404;
}

let SEED = 404;
function hash2(ix, iz, salt = 0) {
  let n = Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(SEED + salt, 1442695041);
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

function getBiome(x, z) {
  if (Math.hypot(x, z) < 18) return "plains";
  const t = noise2(x * 0.022, z * 0.022, 17);
  const m = noise2(x * 0.022, z * 0.022, 53);
  if (t > 0.64) return "desert";
  if (t < 0.34) return "tundra";
  if (m > 0.62) return "highlands";
  return "plains";
}

const BIOME_LABEL = {
  plains: "🟩 EMERALD PLAINS",
  desert: "🏜️ GOLDEN DESERT",
  tundra: "❄️ FROZEN TUNDRA",
  highlands: "🏔️ DIAMOND HIGHLANDS",
};

function surfaceYAt(x, z) {
  const b = getBiome(x, z);
  const n1 = noise2(x * 0.075, z * 0.075, 3);
  const n2 = noise2(x * 0.16, z * 0.16, 19);
  const h = b === "highlands" ? 3 + n1 * 5.2 + n2 * 1.8 : b === "desert" ? 1 + n1 * 2.4 : 1 + n1 * 3.5 + n2 * 0.9;
  return Math.max(1, Math.min(11, Math.round(h)));
}

function naturalBlockAt(x, y, z) {
  if (y < 0) return null;
  const sy = surfaceYAt(x, z);
  const b = getBiome(x, z);
  if (y === 0) return "stone";
  if (y < sy) {
    if (b === "highlands" && hash2(x * 13 + y, z * 17, 99) < 0.16) return "diamond";
    if (b === "desert" && y === sy - 1) return "sand";
    return y === sy - 1 ? "dirt" : "stone";
  }
  if (y === sy) {
    if (b === "desert") return "sand";
    if (b === "tundra") return "snow";
    if (b === "highlands") return hash2(x, z, 88) < 0.14 ? "diamond" : "stone";
    return "grass";
  }
  return null;
}

function makeBlockTex(b) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;
  ctx.fillStyle = hex(b.col);
  ctx.fillRect(0, 0, 64, 64);

  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const r = (Math.sin(x * 13.7 + y * 71.3) * 43758.5453) % 1;
      if (r > 0.25) { ctx.fillStyle = "rgba(255,255,255,0.1)"; ctx.fillRect(x, y, 8, 8); }
      else if (r < -0.25) { ctx.fillStyle = "rgba(0,0,0,0.13)"; ctx.fillRect(x, y, 8, 8); }
    }
  }
  if (b.id === "grass") {
    ctx.fillStyle = hex(b.top); ctx.fillRect(0, 0, 64, 20);
    ctx.fillStyle = "#6e4a2b"; ctx.fillRect(0, 20, 64, 44);
  } else if (b.id === "diamond") {
    ctx.fillStyle = "#00f0ff";
    ctx.fillRect(14, 14, 10, 10); ctx.fillRect(38, 22, 12, 10); ctx.fillRect(22, 40, 12, 10);
  } else if (b.id === "brick") {
    ctx.fillStyle = "rgba(235,230,220,0.38)";
    for (let y = 0; y < 64; y += 16) ctx.fillRect(0, y, 64, 2);
    for (let r = 0; r < 4; r++) for (let x = (r % 2) * 16; x < 64; x += 32) ctx.fillRect(x, r * 16, 2, 16);
  } else if (b.id === "tnt") {
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 20, 64, 24);
    ctx.fillStyle = "#111"; ctx.font = "bold 18px monospace"; ctx.textAlign = "center"; ctx.fillText("TNT", 32, 38);
  } else if (b.id === "glass") {
    ctx.clearRect(6, 6, 52, 52); ctx.strokeStyle = "#cffafe"; ctx.lineWidth = 6; ctx.strokeRect(3, 3, 58, 58);
  }
  ctx.strokeStyle = "rgba(0,0,0,0.18)"; ctx.lineWidth = 2; ctx.strokeRect(1, 1, 62, 62);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ============================================================================
// PERSISTENT SAVE + 5-CHAPTER SURVIVAL STORY
// ============================================================================
const DEFAULT_SAVE = {
  seedStr: "REALM-404",
  chapter: 1, // 1..6 (6 = Complete / Endless)
  mined: 0,
  placed: 0,
  oreMined: 0,
  tntBlasts: 0,
  mobKills: 0,
  diamonds: 0,
  discoveredBiome: false,
  edits: {}, // "x,y,z" -> blockId | null
};

let save = (() => {
  try {
    return { ...DEFAULT_SAVE, ...JSON.parse(localStorage.getItem(WORLD_SAVE_KEY) || "{}") };
  } catch {
    return { ...DEFAULT_SAVE };
  }
})();
const persist = (progressionDelta = null, immediate = false) => {
  try {
    localStorage.setItem(WORLD_SAVE_KEY, JSON.stringify(save));
  } catch { }
  if (typeof cloud !== "undefined" && cloud.isLoggedIn()) {
    cloud.sync(save, progressionDelta || {}, immediate);
  }
};

const cloud = createCloudGameClient({
  gameId: "voxelcraft-3d",
  gameTitle: "VOXELCRAFT 3D",
  onUserReady(user) {
    const remote = user.games?.["voxelcraft-3d"];
    if (remote && typeof remote === "object") {
      save = { ...DEFAULT_SAVE, ...remote, edits: { ...(remote.edits || {}) } };
      localStorage.setItem(WORLD_SAVE_KEY, JSON.stringify(save));
      const si = document.getElementById("seed-input");
      if (si) si.value = save.seedStr;
      if (typeof resetWorldFromSeed === "function") resetWorldFromSeed(save.seedStr, false);
    }
  },
});

const OBELISK_POS = { x: 46, z: -46 };

const CHRONICLES = {
  ch1: "📖 CHAPTER I — FIRST LIGHT: You awaken in an infinite uncharted voxel world. An ancient purple Obelisk hums across the horizon, leaking shadow mobs each night. Mine 6 blocks [LMB] and place 6 blocks [RMB] to build your first shelter!",
  ch2: "📖 CHAPTER II — UNCHARTED BIOMES: Your shelter stands! Now venture 30+ blocks outward to discover a new Biome (Desert, Tundra, or Diamond Highlands) and mine 2 Stone or Diamond Ore blocks!",
  ch3: "📖 CHAPTER III — THE POWDER KEG: You've mastered the biomes! Select Explosive TNT [0], place it [RMB], and strike it [LMB] to detonate a shockwave blast!",
  ch4: "📖 CHAPTER IV — NIGHT WATCH: The blast awakened the Shadow Horde! Defeat 4 Night Zombies or Creepers with your pickaxe [LMB] or TNT traps!",
  ch5: "📖 CHAPTER V — THE END OBELISK: The path is clear! Follow the purple Obelisk Beacon to (46, -46) and defeat the giant OBSIDIAN WARDEN GOLEM!",
  victory: "👑 REALM LIBERATED! The Obsidian Warden has shattered! You've earned the Master Architect Crown (+20 💎 Diamonds). Your infinite seeded world is now yours to build & explore forever!",
};

// ============================================================================
// THREE.JS GPU RENDERER + INFINITE STREAMING VOXEL CHUNKS (8x8)
// ============================================================================
const canvas = document.getElementById("c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", stencil: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7cc6ff);
scene.fog = new THREE.Fog(0x7cc6ff, 26, 62);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.08, 150);
camera.rotation.order = "YXZ";
scene.add(camera);

const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x3b4d34, 1.05);
const sun = new THREE.DirectionalLight(0xfff5db, 1.45);
sun.position.set(24, 38, 16);
const fillLight = new THREE.DirectionalLight(0x7dd3fc, 0.35);
fillLight.position.set(-20, 14, -18);
scene.add(hemi, sun, fillLight);

// Dynamic 360° Celestial Sky Dome (Orbiting Sun, Moon & Night Starfield)
const celestialGroup = new THREE.Group();
const sunDisc = new THREE.Mesh(
  new THREE.BoxGeometry(9, 9, 1.5),
  new THREE.MeshBasicMaterial({ color: 0xfff3b0, fog: false }),
);
sunDisc.position.set(0, 75, -35);
const sunHalo = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 20),
  new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.25, fog: false, side: THREE.DoubleSide }),
);
sunHalo.position.copy(sunDisc.position);
const moonDisc = new THREE.Mesh(
  new THREE.BoxGeometry(7, 7, 1.5),
  new THREE.MeshBasicMaterial({ color: 0xe2e8f0, fog: false }),
);
moonDisc.position.set(0, -75, 35);

// Starfield dome for night sky
const starPos = [];
for (let i = 0; i < 240; i++) {
  const th = (i * 1.6180339) * Math.PI * 2;
  const ph = Math.acos(1 - 2 * ((i + 0.5) / 240));
  const rad = 88;
  starPos.push(rad * Math.sin(ph) * Math.cos(th), Math.abs(rad * Math.cos(ph)) + 4, rad * Math.sin(ph) * Math.sin(th));
}
const starGeo = new THREE.BufferGeometry();
starGeo.setAttribute("position", new THREE.Float32BufferAttribute(starPos, 3));
const starMat = new THREE.PointsMaterial({ color: 0xf8fafc, size: 1.4, transparent: true, opacity: 0.0, fog: false });
const stars = new THREE.Points(starGeo, starMat);
celestialGroup.add(sunDisc, sunHalo, moonDisc);
scene.add(celestialGroup, stars);

const GEO = new THREE.BoxGeometry(1, 1, 1);
const MATS = {};
for (const b of BLOCKS) {
  const tex = makeBlockTex(b);
  MATS[b.id] = new THREE.MeshPhongMaterial({
    map: tex,
    bumpMap: b.alpha ? null : tex,
    bumpScale: b.id === "stone" || b.id === "brick" || b.id === "log" ? 0.06 : 0.03,
    emissive: b.emissive || 0x000000,
    shininess: b.id === "diamond" || b.id === "glass" || b.id === "obsidian" ? 85 : 14,
    transparent: Boolean(b.alpha),
    opacity: b.alpha ? 0.55 : 1.0,
  });
}

// Detailed First-Person Enchanted Diamond Pickaxe + Sleeve/Hand
const handGroup = new THREE.Group();
const woodMat = new THREE.MeshPhongMaterial({ color: 0x7c4d28, shininess: 16 });
const diaMat = new THREE.MeshPhongMaterial({ color: 0x00f0ff, emissive: 0x065f73, specular: 0xffffff, shininess: 120 });
const sleeveMat = new THREE.MeshPhongMaterial({ color: 0x0ea5e9, shininess: 18 });
const skinMat = new THREE.MeshPhongMaterial({ color: 0xd9a074, shininess: 14 });

const handle = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.42, 0.048), woodMat);
const gripWrap = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.12, 0.056), new THREE.MeshPhongMaterial({ color: 0x3b2618 }));
gripWrap.position.y = -0.1;
const pickCenter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.065), diaMat);
pickCenter.position.y = 0.2;
const pickLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.055), diaMat);
pickLeft.position.set(-0.13, 0.16, 0); pickLeft.rotation.z = 0.42;
const pickRight = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.055), diaMat);
pickRight.position.set(0.13, 0.16, 0); pickRight.rotation.z = -0.42;
const handMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.12), skinMat);
handMesh.position.set(0.02, -0.14, 0.04);
const armSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.28), sleeveMat);
armSleeve.position.set(0.05, -0.22, 0.2); armSleeve.rotation.x = 0.35;

handGroup.add(handle, gripWrap, pickCenter, pickLeft, pickRight, handMesh, armSleeve);
handGroup.position.set(0.36, -0.32, -0.5);
handGroup.rotation.set(-0.32, -0.35, 0.14);
camera.add(handGroup);

// Wireframe cursor
const cursorBox = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.02, 1.02), new THREE.MeshBasicMaterial({ color: 0x000000, wireframe: true }));
cursorBox.visible = false;
scene.add(cursorBox);

// Glowing Purple End Obelisk Beacon at (46, -46)
const obeliskBeacon = new THREE.Mesh(
  new THREE.CylinderGeometry(0.7, 1.5, 50, 10, 1, true),
  new THREE.MeshBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.32, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }),
);
scene.add(obeliskBeacon);

// Chunk Streaming Storage
const CHUNK_W = 8;
const VIEW_CHUNKS = 2; // 5x5 = 40x40 active blocks streaming endlessly!
const chunks = new Map(); // "cx,cz" -> { group, blocks: Map }
const activeBlockMeshes = [];
const activeBlockMap = new Map(); // "x,y,z" -> { mesh, id, x, y, z, chunkKey }

function effectiveBlockAt(x, y, z) {
  const k = `${x},${y},${z}`;
  if (Object.prototype.hasOwnProperty.call(save.edits, k)) return save.edits[k];
  return naturalBlockAt(x, y, z);
}

function addBlockMeshToChunk(chunk, chunkKey, x, y, z, id) {
  const k = `${x},${y},${z}`;
  if (activeBlockMap.has(k) || !id) return;
  const mesh = new THREE.Mesh(GEO, MATS[id] || MATS.stone);
  mesh.position.set(x, y + 0.5, z);
  mesh.matrixAutoUpdate = false;
  mesh.updateMatrix();
  mesh.userData = { voxelKey: k, id, x, y, z };
  chunk.group.add(mesh);
  const entry = { mesh, id, x, y, z, chunkKey };
  chunk.blocks.set(k, entry);
  activeBlockMap.set(k, entry);
  activeBlockMeshes.push(mesh);
}

function buildVoxelChunk(cx, cz) {
  const chunkKey = `${cx},${cz}`;
  const chunk = { group: new THREE.Group(), blocks: new Map() };
  const x0 = cx * CHUNK_W;
  const z0 = cz * CHUNK_W;

  for (let lx = 0; lx < CHUNK_W; lx++) {
    for (let lz = 0; lz < CHUNK_W; lz++) {
      const wx = x0 + lx;
      const wz = z0 + lz;
      const sy = surfaceYAt(wx, wz);
      const biome = getBiome(wx, wz);

      // Render top 2 layers (surface + sub-surface cliff edge) for silky 60 FPS!
      const minY = Math.max(0, sy - 1);
      for (let y = minY; y <= sy; y++) {
        const id = effectiveBlockAt(wx, y, wz);
        if (id) addBlockMeshToChunk(chunk, chunkKey, wx, y, wz, id);
      }

      // Procedural Trees / Cacti / Obelisk Pillars
      if (hash2(wx, wz, 131) < 0.032 && Math.hypot(wx, wz) > 6) {
        if (biome === "desert") {
          for (let h = 1; h <= 3; h++) {
            const id = effectiveBlockAt(wx, sy + h, wz) ?? "cactus";
            if (id) addBlockMeshToChunk(chunk, chunkKey, wx, sy + h, wz, id);
          }
        } else if (biome === "plains" || biome === "tundra") {
          for (let h = 1; h <= 3; h++) {
            addBlockMeshToChunk(chunk, chunkKey, wx, sy + h, wz, "log");
          }
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (wx + dx >= x0 && wx + dx < x0 + CHUNK_W && wz + dz >= z0 && wz + dz < z0 + CHUNK_W) {
                addBlockMeshToChunk(chunk, chunkKey, wx + dx, sy + 4, wz + dz, "leaf");
              }
            }
          }
          addBlockMeshToChunk(chunk, chunkKey, wx, sy + 5, wz, "leaf");
        }
      }

      // End Obelisk structure at (46, -46)
      if (Math.abs(wx - OBELISK_POS.x) <= 1 && Math.abs(wz - OBELISK_POS.z) <= 1) {
        for (let h = 1; h <= 7; h++) {
          if (wx === OBELISK_POS.x && wz === OBELISK_POS.z) {
            addBlockMeshToChunk(chunk, chunkKey, wx, sy + h, wz, h === 7 ? "glow" : "obsidian");
          } else if (h === 1) {
            addBlockMeshToChunk(chunk, chunkKey, wx, sy + h, wz, "obsidian");
          }
        }
      }
    }
  }

  // Apply any player-placed blocks in this chunk above surface
  for (const [k, id] of Object.entries(save.edits)) {
    if (!id) continue;
    const [ex, ey, ez] = k.split(",").map(Number);
    if (Math.floor(ex / CHUNK_W) === cx && Math.floor(ez / CHUNK_W) === cz) {
      addBlockMeshToChunk(chunk, chunkKey, ex, ey, ez, id);
    }
  }

  scene.add(chunk.group);
  chunks.set(chunkKey, chunk);
}

function unloadVoxelChunk(chunkKey) {
  const ch = chunks.get(chunkKey);
  if (!ch) return;
  scene.remove(ch.group);
  for (const [k, entry] of ch.blocks) {
    activeBlockMap.delete(k);
    const idx = activeBlockMeshes.indexOf(entry.mesh);
    if (idx >= 0) activeBlockMeshes.splice(idx, 1);
  }
  chunks.delete(chunkKey);
}

function streamVoxelChunks(px, pz) {
  const pcx = Math.floor(px / CHUNK_W);
  const pcz = Math.floor(pz / CHUNK_W);
  const keep = new Set();
  for (let dx = -VIEW_CHUNKS; dx <= VIEW_CHUNKS; dx++) {
    for (let dz = -VIEW_CHUNKS; dz <= VIEW_CHUNKS; dz++) {
      const key = `${pcx + dx},${pcz + dz}`;
      keep.add(key);
      if (!chunks.has(key)) buildVoxelChunk(pcx + dx, pcz + dz);
    }
  }
  for (const key of [...chunks.keys()]) {
    if (!keep.has(key)) unloadVoxelChunk(key);
  }
}

function placePlayerBlock(x, y, z, id) {
  x = Math.round(x); y = Math.max(0, Math.min(20, Math.round(y))); z = Math.round(z);
  const k = `${x},${y},${z}`;
  if (activeBlockMap.has(k)) return false;
  const cx = Math.floor(x / CHUNK_W);
  const cz = Math.floor(z / CHUNK_W);
  const ck = `${cx},${cz}`;
  const ch = chunks.get(ck);
  if (!ch) return false;
  save.edits[k] = id;
  addBlockMeshToChunk(ch, ck, x, y, z, id);
  save.placed++;
  checkStoryProgress();
  return true;
}

function minePlayerBlock(key, isExplosion = false) {
  const entry = activeBlockMap.get(key);
  if (!entry) return null;
  const ch = chunks.get(entry.chunkKey);
  if (ch) {
    ch.group.remove(entry.mesh);
    ch.blocks.delete(key);
  }
  activeBlockMap.delete(key);
  const idx = activeBlockMeshes.indexOf(entry.mesh);
  if (idx >= 0) activeBlockMeshes.splice(idx, 1);
  save.edits[key] = null;

  // Reveal buried block directly underneath so digging mineshafts works naturally!
  const belowY = entry.y - 1;
  if (belowY >= 0 && ch) {
    const belowId = effectiveBlockAt(entry.x, belowY, entry.z);
    if (belowId) addBlockMeshToChunk(ch, entry.chunkKey, entry.x, belowY, entry.z, belowId);
  }

  if (!isExplosion) {
    save.mined++;
    if (entry.id === "stone" || entry.id === "diamond") save.oreMined++;
    if (entry.id === "diamond") {
      save.diamonds++;
      showBanner("💎 MINED DIAMOND ORE! (+1 💎)", 1.5);
    }
    checkStoryProgress();
  }
  return entry;
}

// ============================================================================
// ARTICULATED MULTI-PART MOBS & FINAL BOSS (OBSIDIAN WARDEN GOLEM)
// ============================================================================
const mobs = [];
let wardenBoss = null;

function makeMobFaceTex(type) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (type === "creeper") {
    g.fillStyle = "#22c55e";
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = i % 2 ? "rgba(255,255,255,0.14)" : "rgba(0,0,0,0.14)";
      g.fillRect((i * 17) % 56, (i * 29) % 56, 8, 8);
    }
    g.fillStyle = "#0a0a0a";
    g.fillRect(10, 14, 14, 14); g.fillRect(40, 14, 14, 14);
    g.fillRect(24, 28, 16, 14); g.fillRect(16, 36, 8, 18); g.fillRect(40, 36, 8, 18);
  } else {
    g.fillStyle = "#3f7d4d";
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = "#111";
    g.fillRect(10, 22, 14, 10); g.fillRect(40, 22, 14, 10);
    g.fillStyle = "#234a2c";
    g.fillRect(20, 42, 24, 8);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

const CREEPER_FACE_MAT = new THREE.MeshPhongMaterial({ map: makeMobFaceTex("creeper"), shininess: 18 });
const CREEPER_BODY_MAT = new THREE.MeshPhongMaterial({ color: 0x22c55e, shininess: 16 });
const ZOMBIE_FACE_MAT = new THREE.MeshPhongMaterial({ map: makeMobFaceTex("zombie"), shininess: 14 });
const ZOMBIE_SKIN_MAT = new THREE.MeshPhongMaterial({ color: 0x3f7d4d, shininess: 14 });
const ZOMBIE_SHIRT_MAT = new THREE.MeshPhongMaterial({ color: 0x0284c7, shininess: 14 });
const ZOMBIE_PANTS_MAT = new THREE.MeshPhongMaterial({ color: 0x312e81, shininess: 14 });

function createArticulatedMob(isCreeper) {
  const g = new THREE.Group();
  if (isCreeper) {
    const legGeo = new THREE.BoxGeometry(0.24, 0.48, 0.24);
    const l1 = new THREE.Mesh(legGeo, CREEPER_BODY_MAT); l1.position.set(-0.18, 0.24, 0.18);
    const l2 = new THREE.Mesh(legGeo, CREEPER_BODY_MAT); l2.position.set(0.18, 0.24, 0.18);
    const l3 = new THREE.Mesh(legGeo, CREEPER_BODY_MAT); l3.position.set(-0.18, 0.24, -0.18);
    const l4 = new THREE.Mesh(legGeo, CREEPER_BODY_MAT); l4.position.set(0.18, 0.24, -0.18);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.86, 0.34), CREEPER_BODY_MAT);
    body.position.y = 0.91;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), CREEPER_FACE_MAT);
    head.position.y = 1.62;
    g.add(l1, l2, l3, l4, body, head);
    g.userData = { limbs: [l1, l2, l3, l4] };
  } else {
    const legGeo = new THREE.BoxGeometry(0.24, 0.68, 0.24);
    const legL = new THREE.Mesh(legGeo, ZOMBIE_PANTS_MAT); legL.position.set(-0.16, 0.34, 0);
    const legR = new THREE.Mesh(legGeo, ZOMBIE_PANTS_MAT); legR.position.set(0.16, 0.34, 0);
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.72, 0.3), ZOMBIE_SHIRT_MAT); torso.position.y = 1.04;
    const armGeo = new THREE.BoxGeometry(0.22, 0.22, 0.68);
    const armL = new THREE.Mesh(armGeo, ZOMBIE_SKIN_MAT); armL.position.set(-0.42, 1.24, 0.34);
    const armR = new THREE.Mesh(armGeo, ZOMBIE_SKIN_MAT); armR.position.set(0.42, 1.24, 0.34);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.52), ZOMBIE_FACE_MAT); head.position.y = 1.66;
    g.add(legL, legR, torso, armL, armR, head);
    g.userData = { limbs: [legL, legR, armL, armR] };
  }
  return g;
}

function createWardenMesh() {
  const g = new THREE.Group();
  const obsMat = new THREE.MeshPhongMaterial({ color: 0x1a0e29, emissive: 0x2a0c4a, specular: 0xc084fc, shininess: 90 });
  const glowMat = new THREE.MeshPhongMaterial({ color: 0x38bdf8, emissive: 0x06b6d4, emissiveIntensity: 0.9, shininess: 120 });
  const hornMat = new THREE.MeshPhongMaterial({ color: 0xa855f7, emissive: 0x7e22ce, shininess: 100 });

  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.5, 0.66), obsMat); legL.position.set(-0.56, 0.75, 0);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.5, 0.66), obsMat); legR.position.set(0.56, 0.75, 0);
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.85, 1.95, 1.05), obsMat); torso.position.y = 2.45;
  const heartCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.48, 0), glowMat); heartCore.position.set(0, 2.55, 0.55);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.25, 0.58), obsMat); armL.position.set(-1.32, 2.15, 0.15);
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.58, 2.25, 0.58), obsMat); armR.position.set(1.32, 2.15, 0.15);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.95, 0.95), obsMat); head.position.set(0, 3.92, 0.08);
  const hornL = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.24), hornMat); hornL.position.set(-0.78, 4.3, 0);
  const hornR = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 0.24), hornMat); hornR.position.set(0.78, 4.3, 0);
  const mouthGlow = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.22, 0.12), glowMat); mouthGlow.position.set(0, 3.72, 0.58);
  g.add(legL, legR, torso, heartCore, armL, armR, head, hornL, hornR, mouthGlow);
  g.userData = { limbs: [legL, legR, armL, armR], heartCore };
  return g;
}

function tagMobRef(group, mobObj) {
  group.traverse((child) => { child.userData.mobObj = mobObj; });
}

function spawnMobNear(px, pz) {
  if (mobs.length >= 6) return;
  const isCreeper = Math.random() < 0.45;
  const m = createArticulatedMob(isCreeper);
  const a = Math.random() * Math.PI * 2;
  const mx = px + Math.cos(a) * 14;
  const mz = pz + Math.sin(a) * 14;
  m.position.set(mx, surfaceYAt(Math.round(mx), Math.round(mz)) + 1.0, mz);
  scene.add(m);
  const obj = { mesh: m, isCreeper, isBoss: false, hp: 60, maxHp: 60, cd: 1.2, stride: Math.random() * 6 };
  tagMobRef(m, obj);
  mobs.push(obj);
}

function spawnWardenBoss() {
  if (wardenBoss) return;
  const sy = surfaceYAt(OBELISK_POS.x, OBELISK_POS.z);
  const m = createWardenMesh();
  m.position.set(OBELISK_POS.x, sy + 1.0, OBELISK_POS.z);
  scene.add(m);
  wardenBoss = { mesh: m, isCreeper: false, isBoss: true, hp: 480, maxHp: 480, cd: 1.3, stride: 0 };
  tagMobRef(m, wardenBoss);
  mobs.push(wardenBoss);
  document.getElementById("boss-bar").classList.remove("hidden");
  showBanner("🟣 OBSIDIAN WARDEN GOLEM AWAKENED!", 2.8);
}

function explodeTnt(cx, cy, cz) {
  save.tntBlasts++;
  const victims = [];
  for (const [k, b] of activeBlockMap) {
    if (Math.hypot(b.x - cx, b.y - cy, b.z - cz) <= 3.2) victims.push(b);
  }
  for (const b of victims) {
    minePlayerBlock(`${b.x},${b.y},${b.z}`, true);
    if (b.id === "tnt" && (b.x !== cx || b.y !== cy || b.z !== cz)) {
      setTimeout(() => explodeTnt(b.x, b.y, b.z), 140);
    }
  }
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    if (m.mesh.position.distanceTo(new THREE.Vector3(cx, cy, cz)) < 6.5) {
      damageMob(m, 140);
    }
  }
  showBanner("💥 BOOM! CHAIN TNT DETONATED!", 1.5);
  checkStoryProgress();
}

function damageMob(m, dmg) {
  m.hp -= dmg;
  if (m.isBoss) {
    document.getElementById("boss-fill").style.width = `${Math.max(0, (m.hp / m.maxHp) * 100)}%`;
  }
  if (m.hp <= 0) {
    scene.remove(m.mesh);
    const idx = mobs.indexOf(m);
    if (idx >= 0) mobs.splice(idx, 1);
    if (m.isBoss) {
      wardenBoss = null;
      document.getElementById("boss-bar").classList.add("hidden");
      save.chapter = 6;
      save.diamonds += 20;
      persist({ xpGain: 450, rpDelta: 170, diamondsDelta: 20, killsAdd: 1, winsAdd: 1, matchesAdd: 1 }, true);
      showChronicle(CHRONICLES.victory);
      showBanner("👑 OBSIDIAN WARDEN DEFEATED! (+20 💎 · ☁️ +450 XP)", 3.5);
    } else {
      save.mobKills++;
      persist({ xpGain: 35, killsAdd: 1 }, false);
      checkStoryProgress();
    }
  }
}

// ============================================================================
// STORY CHAPTER ENGINE
// ============================================================================
const hotbarBlocks = BLOCKS.filter((b) => !b.hidden);
const state = { phase: "menu", creative: false, slot: 0, hp: 10, time: 0.35, swing: 0, bannerTimer: 0, chronicleOpen: false, fullMapOpen: false };
const player = { pos: new THREE.Vector3(0, 8, 2), velY: 0, yaw: 0, pitch: 0, onGround: false };
const keys = {};
const raycaster = new THREE.Raycaster();
const _dir = new THREE.Vector3();
const _norm = new THREE.Vector3();
let placeTarget = null;
let breakTarget = null;

function showChronicle(txt) {
  document.getElementById("chr-body").textContent = txt;
  document.getElementById("chronicle").classList.remove("hidden");
  state.chronicleOpen = true;
}

function closeChronicle() {
  document.getElementById("chronicle").classList.add("hidden");
  state.chronicleOpen = false;
}

function checkStoryProgress() {
  if (save.chapter === 1 && save.mined >= 6 && save.placed >= 6) {
    save.chapter = 2; persist({ xpGain: 140, rpDelta: 45 }, true); showChronicle(CHRONICLES.ch2); showBanner("⭐ CHAPTER I COMPLETE! (☁️ +140 XP)", 2.2);
  } else if (save.chapter === 2 && save.discoveredBiome && save.oreMined >= 2) {
    save.chapter = 3; persist({ xpGain: 180, rpDelta: 60 }, true); showChronicle(CHRONICLES.ch3); showBanner("⭐ CHAPTER II COMPLETE! (☁️ +180 XP)", 2.2);
  } else if (save.chapter === 3 && save.tntBlasts >= 1) {
    save.chapter = 4; persist({ xpGain: 200, rpDelta: 65 }, true); showChronicle(CHRONICLES.ch4); showBanner("⭐ CHAPTER III COMPLETE! (☁️ +200 XP)", 2.2);
  } else if (save.chapter === 4 && save.mobKills >= 4) {
    save.chapter = 5; persist({ xpGain: 240, rpDelta: 80 }, true); showChronicle(CHRONICLES.ch5); showBanner("⭐ CHAPTER IV COMPLETE! HEAD TO THE OBELISK!", 2.6);
  }
}

function getStoryHud() {
  if (save.chapter === 1) return { ch: "CHAPTER I · FIRST SHELTER", obj: `Mine (${Math.min(6, save.mined)}/6) & Place (${Math.min(6, save.placed)}/6) blocks` };
  if (save.chapter === 2) return { ch: "CHAPTER II · UNCHARTED BIOMES", obj: `Discover Biome (${save.discoveredBiome ? "✓" : "Walk 30m"}) & Mine Stone/Ore (${Math.min(2, save.oreMined)}/2)` };
  if (save.chapter === 3) return { ch: "CHAPTER III · THE POWDER KEG", obj: `Place [0] & Detonate TNT (${Math.min(1, save.tntBlasts)}/1)` };
  if (save.chapter === 4) return { ch: "CHAPTER IV · NIGHT WATCH", obj: `Defeat Night Mobs (${Math.min(4, save.mobKills)}/4)` };
  if (save.chapter === 5) return { ch: "CHAPTER V · THE END OBELISK", obj: "Reach the Purple Obelisk Beacon & defeat Warden Golem!" };
  return { ch: "👑 MASTER ARCHITECT", obj: "Story Complete! Infinite world & saves unlocked forever!" };
}

function renderHotbar() {
  document.getElementById("hotbar").innerHTML = hotbarBlocks
    .map((b, i) => `<div class="slot ${i === state.slot ? "active" : ""}"><b>${b.key}</b><i>${b.icon}</i><span>${b.name}</span></div>`)
    .join("");
}

function showBanner(txt, dur = 1.6) {
  const b = document.getElementById("banner");
  b.textContent = txt;
  b.classList.add("show");
  state.bannerTimer = dur;
}

function resetWorldFromSeed(seedStr, clearEdits = false) {
  if (clearEdits) {
    save = { ...DEFAULT_SAVE, seedStr: String(seedStr || "REALM-404").trim().toUpperCase(), edits: {} };
  } else {
    save.seedStr = String(seedStr || "REALM-404").trim().toUpperCase();
  }
  SEED = hashStr(save.seedStr);
  persist();
  for (const ck of [...chunks.keys()]) unloadVoxelChunk(ck);
  for (const m of mobs) scene.remove(m.mesh);
  mobs.length = 0;
  wardenBoss = null;
  player.pos.set(0, surfaceYAt(0, 2) + 3, 2);
  obeliskBeacon.position.set(OBELISK_POS.x, surfaceYAt(OBELISK_POS.x, OBELISK_POS.z) + 25, OBELISK_POS.z);
  streamVoxelChunks(player.pos.x, player.pos.z);
}

const seedInput = document.getElementById("seed-input");
seedInput.value = save.seedStr;
resetWorldFromSeed(save.seedStr, false);
renderHotbar();

document.getElementById("btn-rand-seed").addEventListener("click", () => {
  seedInput.value = `VOXEL-${Math.floor(100 + Math.random() * 899)}`;
});

function start(creative) {
  if (!cloud.isLoggedIn()) return;
  cloud.setPillVisible(false);
  if (seedInput.value.trim().toUpperCase() !== save.seedStr) {
    resetWorldFromSeed(seedInput.value, true);
  }
  state.creative = creative;
  state.phase = "playing";
  document.getElementById("menu").classList.add("hidden");
  document.getElementById("hud").classList.remove("hidden");
  document.getElementById("crosshair").classList.remove("hidden");
  canvas.requestPointerLock?.();
  if (save.chapter === 1 && save.mined === 0) showChronicle(CHRONICLES.ch1);
}

document.getElementById("btn-survival").addEventListener("click", () => start(false));
document.getElementById("btn-creative").addEventListener("click", () => start(true));
document.getElementById("btn-reset").addEventListener("click", () => {
  resetWorldFromSeed(seedInput.value || "REALM-404", true);
  start(false);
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
  player.pitch = THREE.MathUtils.clamp(player.pitch - e.movementY * 0.0022, -1.48, 1.48);
});

document.addEventListener("mousedown", (e) => {
  if (state.phase !== "playing") return;
  if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.(); return; }
  if (state.chronicleOpen) { closeChronicle(); return; }
  state.swing = 1.0;

  if (e.button === 0) {
    _dir.set(0, 0, -1).applyQuaternion(camera.quaternion);
    raycaster.set(camera.position, _dir);
    raycaster.far = 5.5;
    const mh = raycaster.intersectObjects(mobs.map((m) => m.mesh), true);
    if (mh.length > 0) {
      const m = mh[0].object.userData?.mobObj;
      if (m) { damageMob(m, 34); return; }
    }
    if (breakTarget) {
      const removed = minePlayerBlock(breakTarget.voxelKey, false);
      if (removed?.id === "tnt") explodeTnt(removed.x, removed.y, removed.z);
    }
  } else if (e.button === 2 && placeTarget) {
    placePlayerBlock(placeTarget.x, placeTarget.y, placeTarget.z, hotbarBlocks[state.slot].id);
  }
});

document.addEventListener("contextmenu", (e) => e.preventDefault());
document.addEventListener("wheel", (e) => {
  if (state.phase !== "playing") return;
  state.slot = (state.slot + (e.deltaY > 0 ? 1 : -1) + hotbarBlocks.length) % hotbarBlocks.length;
  renderHotbar();
});
document.addEventListener("keydown", (e) => {
  keys[e.code] = true;
  if (state.phase !== "playing") return;
  if (e.code === "KeyM") {
    state.fullMapOpen = !state.fullMapOpen;
    document.getElementById("fullmap-modal").classList.toggle("hidden", !state.fullMapOpen);
    if (state.fullMapOpen) drawFullVoxelMap();
    return;
  }
  if (state.chronicleOpen && (e.code === "KeyF" || e.code === "Enter")) { closeChronicle(); return; }
  if (e.code === "Digit0") { state.slot = 9; renderHotbar(); }
  else if (e.code.startsWith("Digit")) {
    const n = parseInt(e.code.slice(5), 10) - 1;
    if (n >= 0 && n < 9) { state.slot = n; renderHotbar(); }
  }
  if (e.code === "KeyV") {
    state.creative = !state.creative;
    showBanner(state.creative ? "🕊️ CREATIVE FLIGHT ON" : "⚔️ SURVIVAL MODE", 1.4);
  }
  if (e.code === "KeyK") {
    persist({ xpGain: 15 }, true);
    showBanner(`☁️ INFINITE WORLD SAVED TO CLOUD (${Object.keys(save.edits).length} EDITS)!`, 1.8);
  }
});
document.addEventListener("keyup", (e) => (keys[e.code] = false));
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

function groundHeightAt(x, z, curY) {
  const gx = Math.round(x), gz = Math.round(z);
  let top = 0;
  for (let y = 0; y <= 20; y++) {
    if (activeBlockMap.has(`${gx},${y},${gz}`) && y + 1 <= curY + 0.65) top = y + 1;
  }
  return top;
}

function blockedAt(x, y, z) {
  const gx = Math.round(x), gz = Math.round(z);
  return activeBlockMap.has(`${gx},${Math.floor(y + 0.55)},${gz}`) || activeBlockMap.has(`${gx},${Math.floor(y + 1.55)},${gz}`);
}

// ============================================================================
// LIVE CORNER BIOME MINIMAP + [M] FULL INFINITE VOXEL WORLD MAP
// ============================================================================
const miniCanvas = document.getElementById("minimap-canvas");
const miniCtx = miniCanvas ? miniCanvas.getContext("2d") : null;
const fullCanvas = document.getElementById("fullmap-canvas");
const fullCtx = fullCanvas ? fullCanvas.getContext("2d") : null;

const VOXEL_BIOME_COL = {
  plains: "#4ca64c",
  desert: "#e3cb81",
  tundra: "#dbeafe",
  highlands: "#7b838c",
};

function renderVoxelMap(ctx, size, centerX, centerZ, span, showLabels) {
  if (!ctx) return;
  const grid = showLabels ? 60 : 28;
  const cell = size / grid;
  const half = span * 0.5;
  for (let gx = 0; gx < grid; gx++) {
    const wx = centerX - half + ((gx + 0.5) / grid) * span;
    for (let gz = 0; gz < grid; gz++) {
      const wz = centerZ - half + ((gz + 0.5) / grid) * span;
      ctx.fillStyle = VOXEL_BIOME_COL[getBiome(wx, wz)] || "#4ca64c";
      ctx.fillRect(gx * cell, gz * cell, Math.ceil(cell), Math.ceil(cell));
    }
  }
  const toX = (wx) => ((wx - (centerX - half)) / span) * size;
  const toZ = (wz) => ((wz - (centerZ - half)) / span) * size;

  // Player-placed saved builds (sample up to 200 for speed)
  ctx.fillStyle = "#fb923c";
  let drawnEdits = 0;
  for (const [k, id] of Object.entries(save.edits)) {
    if (!id) continue;
    const [ex, , ez] = k.split(",").map(Number);
    const mx = toX(ex), mz = toZ(ez);
    if (mx >= 0 && mx <= size && mz >= 0 && mz <= size) {
      ctx.fillRect(mx - 1.5, mz - 1.5, 3, 3);
      if (++drawnEdits > 240) break;
    }
  }

  // Active Mobs
  for (const m of mobs) {
    const mx = toX(m.mesh.position.x), mz = toZ(m.mesh.position.z);
    if (mx < 0 || mx > size || mz < 0 || mz > size) continue;
    ctx.fillStyle = m.isBoss ? "#c084fc" : "#ef4444";
    ctx.beginPath(); ctx.arc(mx, mz, m.isBoss ? 5.5 : 3, 0, Math.PI * 2); ctx.fill();
  }

  // End Obelisk Landmark
  const ox = toX(OBELISK_POS.x), oz = toZ(OBELISK_POS.z);
  const px = toX(player.pos.x), pz = toZ(player.pos.z);
  ctx.strokeStyle = "rgba(192,132,252,0.75)";
  ctx.setLineDash([4, 4]);
  ctx.beginPath(); ctx.moveTo(px, pz); ctx.lineTo(ox, oz); ctx.stroke();
  ctx.setLineDash([]);
  if (ox >= -10 && ox <= size + 10 && oz >= -10 && oz <= size + 10) {
    ctx.fillStyle = "#a855f7";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(ox, oz, showLabels ? 6 : 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (showLabels) {
      ctx.font = "bold 11px monospace";
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#000";
      ctx.lineWidth = 3;
      ctx.strokeText("END OBELISK", ox + 8, oz + 4);
      ctx.fillText("END OBELISK", ox + 8, oz + 4);
    }
  }

  // Spawn Marker
  const sx = toX(0), sz = toZ(0);
  if (showLabels && sx >= 0 && sx <= size && sz >= 0 && sz <= size) {
    ctx.fillStyle = "#4ade80";
    ctx.beginPath(); ctx.arc(sx, sz, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.font = "bold 10px monospace";
    ctx.fillStyle = "#fff";
    ctx.fillText("SPAWN", sx + 7, sz + 3);
  }

  // Player Vision Cone & Arrow
  const angle = -player.yaw - Math.PI / 2;
  ctx.fillStyle = "rgba(56,189,248,0.28)";
  ctx.beginPath(); ctx.moveTo(px, pz); ctx.arc(px, pz, showLabels ? 24 : 16, angle - 0.55, angle + 0.55); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(-player.yaw);
  ctx.fillStyle = "#38bdf8";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -6); ctx.lineTo(4.5, 5.5); ctx.lineTo(0, 2.5); ctx.lineTo(-4.5, 5.5); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawFullVoxelMap() {
  const title = document.getElementById("fullmap-title");
  if (title) title.textContent = `🗺️ VOXELCRAFT WORLD MAP (SEED: ${save.seedStr}) · PRESS [M] TO CLOSE`;
  renderVoxelMap(fullCtx, 420, player.pos.x, player.pos.z, 170, true);
}

let prev = performance.now();
let fCnt = 0, fAcc = 0, streamAcc = 0, mobAcc = 3, mapAcc = 0;

function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, (now - prev) / 1000);
  prev = now;

  if (state.phase !== "playing") {
    camera.position.set(Math.cos(now * 0.0002) * 16, 12, Math.sin(now * 0.0002) * 16);
    celestialGroup.position.copy(camera.position);
    stars.position.copy(camera.position);
    camera.lookAt(0, 3, 0);
    renderer.render(scene, camera);
    return;
  }

  fCnt++; fAcc += dt;
  if (fAcc >= 0.4) {
    document.getElementById("fps-el").textContent = `FPS: ${Math.round(fCnt / fAcc)} · CHUNKS ${chunks.size}`;
    fCnt = 0; fAcc = 0;
  }

  // Dynamic Day/Night Sky + Orbiting Sun/Moon & Starfield
  state.time += dt * 0.032;
  const sunElev = Math.sin(state.time);
  const isNight = sunElev < -0.05;
  const dayT = THREE.MathUtils.clamp((sunElev + 0.25) / 0.55, 0, 1);
  const skyCol = new THREE.Color(0x0b1224).lerp(new THREE.Color(0x7cc6ff), dayT);
  scene.background.copy(skyCol);
  scene.fog.color.copy(skyCol);
  sun.intensity = 0.32 + dayT * 1.15;
  hemi.intensity = 0.45 + dayT * 0.65;
  celestialGroup.rotation.z = state.time - Math.PI / 2;
  starMat.opacity = Math.max(0, 1 - dayT * 1.4);

  // Infinite Movement
  let ix = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
  let iz = (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
  if (ix || iz) {
    const l = Math.hypot(ix, iz); ix /= l; iz /= l;
    const spd = state.creative ? 10.5 : 6.6;
    const s = Math.sin(player.yaw), c = Math.cos(player.yaw);
    const nx = player.pos.x + (-s * -iz + c * ix) * spd * dt;
    const nz = player.pos.z + (-c * -iz - s * ix) * spd * dt;
    if (state.creative || !blockedAt(nx, player.pos.y, player.pos.z)) player.pos.x = nx;
    if (state.creative || !blockedAt(player.pos.x, player.pos.y, nz)) player.pos.z = nz;
  }

  if (state.creative) {
    player.velY = 0;
    if (keys.Space) player.pos.y = Math.min(24, player.pos.y + 8.5 * dt);
    if (keys.ShiftLeft || keys.KeyC) player.pos.y = Math.max(1, player.pos.y - 8.5 * dt);
  } else {
    if (keys.Space && player.onGround) { player.velY = 7.8; player.onGround = false; }
    player.velY -= 21 * dt;
    player.pos.y += player.velY * dt;
    const gy = groundHeightAt(player.pos.x, player.pos.z, player.pos.y);
    if (player.pos.y <= gy) { player.pos.y = gy; player.velY = 0; player.onGround = true; }
  }

  camera.position.set(player.pos.x, player.pos.y + 1.62, player.pos.z);
  camera.rotation.set(player.pitch, player.yaw, 0);
  celestialGroup.position.copy(camera.position);
  stars.position.copy(camera.position);

  if (state.swing > 0) state.swing = Math.max(0, state.swing - dt * 6);
  handGroup.rotation.x = -0.35 - Math.sin(state.swing * Math.PI) * 0.85;
  if (state.bannerTimer > 0) { state.bannerTimer -= dt; if (state.bannerTimer <= 0) document.getElementById("banner").classList.remove("show"); }

  // Infinite Chunk Streaming!
  streamAcc += dt;
  if (streamAcc >= 0.25) {
    streamAcc = 0;
    streamVoxelChunks(player.pos.x, player.pos.z);
    const curBiome = getBiome(player.pos.x, player.pos.z);
    if (save.chapter === 2 && !save.discoveredBiome && curBiome !== "plains") {
      save.discoveredBiome = true;
      showBanner(`🧭 DISCOVERED ${BIOME_LABEL[curBiome]}!`, 2.0);
      checkStoryProgress();
    }
    if (save.chapter === 5 && !wardenBoss && Math.hypot(player.pos.x - OBELISK_POS.x, player.pos.z - OBELISK_POS.z) < 20) {
      spawnWardenBoss();
    }
  }

  // Block Raycast Preview
  _dir.set(0, 0, -1).applyQuaternion(camera.quaternion);
  raycaster.set(camera.position, _dir);
  raycaster.far = 6.5;
  const hits = raycaster.intersectObjects(activeBlockMeshes, false);
  if (hits.length > 0 && hits[0].face) {
    breakTarget = hits[0].object.userData;
    _norm.copy(hits[0].face.normal);
    placeTarget = {
      x: breakTarget.x + Math.round(_norm.x),
      y: breakTarget.y + Math.round(_norm.y),
      z: breakTarget.z + Math.round(_norm.z),
    };
    cursorBox.position.set(breakTarget.x, breakTarget.y + 0.5, breakTarget.z);
    cursorBox.visible = true;
  } else {
    breakTarget = null;
    placeTarget = null;
    cursorBox.visible = false;
  }

  // Mobs (Active at night or during Chapter 4 Night Watch)
  if ((isNight || save.chapter === 4) && !state.creative) {
    mobAcc -= dt;
    if (mobAcc <= 0) { mobAcc = 4.5; spawnMobNear(player.pos.x, player.pos.z); }
  }
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    const dx = player.pos.x - m.mesh.position.x;
    const dz = player.pos.z - m.mesh.position.z;
    const d = Math.hypot(dx, dz) || 1;
    if (!m.isBoss && d > 36) { scene.remove(m.mesh); mobs.splice(i, 1); continue; }
    const spd = m.isBoss ? 3.5 : 2.9;
    m.mesh.position.x += (dx / d) * spd * dt;
    m.mesh.position.z += (dz / d) * spd * dt;
    m.mesh.position.y = groundHeightAt(m.mesh.position.x, m.mesh.position.z, m.mesh.position.y);
    m.mesh.rotation.y = Math.atan2(dx, dz);
    m.stride = (m.stride || 0) + dt * (m.isBoss ? 5 : 8);
    if (m.mesh.userData?.limbs) {
      const [a, b, c, dl] = m.mesh.userData.limbs;
      const sw = Math.sin(m.stride) * 0.48;
      if (a) a.rotation.x = sw;
      if (b) b.rotation.x = -sw;
      if (m.isCreeper) {
        if (c) c.rotation.x = -sw;
        if (dl) dl.rotation.x = sw;
      } else {
        if (c) c.rotation.x = -sw * 0.55;
        if (dl) dl.rotation.x = sw * 0.55;
      }
      if (m.mesh.userData.heartCore) m.mesh.userData.heartCore.rotation.y += dt * 3;
    }
    if (d < (m.isBoss ? 3.2 : 2.1) && !state.creative) {
      if (m.isCreeper) {
        explodeTnt(Math.round(m.mesh.position.x), Math.round(m.mesh.position.y), Math.round(m.mesh.position.z));
        scene.remove(m.mesh);
        mobs.splice(i, 1);
        state.hp = Math.max(0, state.hp - 3);
      } else {
        m.cd -= dt;
        if (m.cd <= 0) { m.cd = 1.2; state.hp = Math.max(0, state.hp - (m.isBoss ? 2 : 1)); }
      }
      if (state.hp <= 0) {
        state.hp = 10;
        player.pos.set(0, surfaceYAt(0, 2) + 3, 2);
        showBanner("💀 RESPAWNED AT WORLD SPAWN!", 1.8);
      }
    }
  }

  // Sync HUD
  const sh = getStoryHud();
  document.getElementById("st-ch").textContent = sh.ch;
  document.getElementById("st-obj").textContent = sh.obj;
  document.getElementById("mode-el").textContent = state.creative ? "🕊️ FLY · [K] Save" : "⚔️ SURVIVAL · [V] Fly";
  document.getElementById("coord-el").textContent = `${Math.round(player.pos.x)}, ${Math.round(player.pos.z)}`;
  document.getElementById("dia-el").textContent = `💎 ${save.diamonds}`;
  document.getElementById("biome-el").textContent = BIOME_LABEL[getBiome(player.pos.x, player.pos.z)];
  document.getElementById("time-el").textContent = isNight ? "🌙 NIGHT" : "☀️ DAY";
  const obDist = Math.round(Math.hypot(OBELISK_POS.x - player.pos.x, OBELISK_POS.z - player.pos.z));
  document.getElementById("obelisk-el").textContent = `🟣 Obelisk: ${obDist}m`;
  document.getElementById("hearts").textContent = "❤️".repeat(Math.max(0, state.hp)) + "🖤".repeat(Math.max(0, 10 - state.hp));

  mapAcc += dt;
  if (mapAcc >= 0.16) {
    mapAcc = 0;
    renderVoxelMap(miniCtx, 148, player.pos.x, player.pos.z, 76, false);
    if (state.fullMapOpen) drawFullVoxelMap();
  }

  renderer.render(scene, camera);
}
requestAnimationFrame(loop);
