import "./style.css";
import * as THREE from "three";
import { sound } from "./audio";
import { buildTacticalArena, ARENA_HALF, ARENA_MAPS } from "./world";
import { WeaponSystem } from "./weapons";
import { EnemyUnit } from "./enemies";
import { CombatEffects } from "./effects";
import { AccountSystem, ELEMENTS } from "./auth";
import { OmniverseModeController, resolveElementalReaction } from "./modes";
import { MinecraftVoxelSystem, VOXEL_TYPES } from "./minecraft";
import { initOmniverseHub } from "./hubUi";
import { PerformanceGovernor } from "./performance";
import { MultiplayerClient } from "./multiplayer";

const DIFFICULTIES = {
  recruit: { hp: 0.78, speed: 0.88, damage: 0.65, label: "Recruit" },
  veteran: { hp: 1.0, speed: 1.0, damage: 1.0, label: "Veteran" },
  specops: { hp: 1.32, speed: 1.16, damage: 1.35, label: "Spec-Ops" },
};

const QUALITY_KEY = "shadow_protocol_quality_v2";

// ============================================================
// HIGH-FPS RENDERER, SCENE & HARDWARE PERFORMANCE GOVERNOR
// ============================================================
const canvas = document.getElementById("game-canvas");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false, // Zero MSAA fill-rate stall -> high 60-240 FPS on all GPUs!
  powerPreference: "high-performance",
  stencil: false,
  preserveDrawingBuffer: false,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.08, 240);
camera.rotation.order = "YXZ";
scene.add(camera);

const arena = buildTacticalArena(scene);
const weaponSys = new WeaponSystem(camera);
const fx = new CombatEffects(scene);
const perfGov = new PerformanceGovernor(renderer, camera, arena, fx);
const modeCtrl = new OmniverseModeController(scene);
const voxelSys = new MinecraftVoxelSystem(scene, arena.colliders, arena.shootableMeshes);
const accountSys = new AccountSystem();
const raycaster = new THREE.Raycaster();
const _vFloatPos = new THREE.Vector3();
const _vMpFrom = new THREE.Vector3();
const _vMpTo = new THREE.Vector3();
let chatTyping = false;

// Scratch vectors for zero per-frame GC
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
const _vProj = new THREE.Vector3();
const _targetBuf = [];

// ============================================================
// GAME STATE & PLAYER PHYSICS
// ============================================================
const state = {
  phase: "menu", // menu | playing | paused | gameover | buymenu
  mode: "survival",
  difficulty: "veteran",
  quality: localStorage.getItem(QUALITY_KEY) || "auto",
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
  deaths: 0,
  headshots: 0,
  shotsFired: 0,
  shotsHit: 0,
  blocksMined: 0,
  blocksPlaced: 0,
  reactionsTriggered: 0,
  spikesPlanted: 0,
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
  mcTimeOfDay: 0,
  mapId: "compound",
  fullMapOpen: false,
};

const player = {
  pos: new THREE.Vector3(0, 0, 2),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  camRoll: 0,
  landDip: 0,
  headBob: 0,
  onGround: true,
  crouching: false,
  eyeHeight: 1.72,
  radius: 0.45,
};

const keys = {};
let mouseDownLeft = false;
let enemies = [];

// ============================================================
// HUD REFERENCES & DIRTY-CHECKED CACHE
// ============================================================
const els = {
  hud: document.getElementById("hud"),
  menu: document.getElementById("menu-overlay"),
  pause: document.getElementById("pause-overlay"),
  gameover: document.getElementById("gameover-overlay"),
  buyOverlay: document.getElementById("val-buy-overlay"),
  tabBoard: document.getElementById("tab-scoreboard"),
  tabRows: document.getElementById("tab-sb-rows"),
  tabTitle: document.getElementById("tab-sb-title"),
  crosshair: document.getElementById("crosshair"),
  scope: document.getElementById("sniper-scope"),
  hitmarker: document.getElementById("hitmarker"),
  hsPopup: document.getElementById("headshot-popup"),
  dmgVig: document.getElementById("damage-vignette"),
  dmgDirRing: document.getElementById("damage-dir-ring"),
  banner: document.getElementById("center-banner"),
  modeStrip: document.getElementById("hud-mode-strip"),
  actionPrompt: document.getElementById("hud-action-prompt"),
  abilityBar: document.getElementById("hud-ability-bar"),
  voxelBar: document.getElementById("voxel-hotbar"),
  controlsHint: document.getElementById("hud-controls-hint"),
  floaters: document.getElementById("damage-floaters"),
  killfeed: document.getElementById("killfeed"),
  wave: document.getElementById("hud-wave"),
  enemies: document.getElementById("hud-enemies"),
  score: document.getElementById("hud-score"),
  fps: document.getElementById("hud-fps"),
  hwStat: document.getElementById("hud-hw-stat"),
  mpChatWrap: document.getElementById("mp-chat-wrap"),
  mpChatLog: document.getElementById("mp-chat-log"),
  mpChatInput: document.getElementById("mp-chat-input"),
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
  radarCanvas: document.getElementById("radar-canvas"),
  radarCtx: document.getElementById("radar-canvas").getContext("2d"),
  slots: document.querySelectorAll(".weapon-hotbar .slot[data-slot]"),
  vslots: document.querySelectorAll("#voxel-hotbar .vslot[data-vslot]"),
};

const hudCache = {};

function applyQuality(presetKey) {
  const key = presetKey || "auto";
  state.quality = key;
  localStorage.setItem(QUALITY_KEY, key);
  perfGov.applyPreset(key);

  document.querySelectorAll(".qual-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.qual === key);
  });
}

function appendMpChat(from, text, team = "blue") {
  if (!els.mpChatLog) return;
  const row = document.createElement("div");
  row.className = "mp-chat-line";
  const col = team === "red" ? "#ff4655" : team === "ffa" ? "#facc15" : "#00e5ff";
  row.innerHTML = `<b style="color:${col}">${from}:</b> ${text.replace(/</g, "&lt;")}`;
  els.mpChatLog.appendChild(row);
  while (els.mpChatLog.children.length > 6) els.mpChatLog.removeChild(els.mpChatLog.firstChild);
  setTimeout(() => row.remove(), 14000);
}

const mpClient = new MultiplayerClient(scene, {
  onRoomJoined: (msg) => {
    state.mode = msg.mode || state.mode;
    startPlaying(true);
    // Apply any existing Minecraft blocks built by peers in the room
    if (state.mode === "minecraft" && Array.isArray(msg.voxels)) {
      for (const v of msg.voxels) {
        voxelSys.placeBlockAt(v.x, v.y, v.z, v.typeId, true);
      }
    }
    showBanner(`🌐 ROOM ${msg.code} (${msg.team.toUpperCase()}) — SHARE CODE WITH FRIENDS!`, 3.4);
    appendMpChat("SYSTEM", `Joined Room ${msg.code} as ${msg.team.toUpperCase()}. Press [T] to chat.`, "blue");
  },
  onPlayerJoined: (p) => {
    appendMpChat("SYSTEM", `${p.name} joined (${p.team.toUpperCase()})!`, p.team);
    showBanner(`👤 ${p.name} JOINED THE MATCH!`, 1.8);
  },
  onPlayerLeft: (p) => {
    appendMpChat("SYSTEM", `${p.name} left the room.`, "red");
  },
  onRemoteShoot: (msg) => {
    if (!msg.from || !msg.to) return;
    _vMpFrom.set(msg.from.x, msg.from.y, msg.from.z);
    _vMpTo.set(msg.to.x, msg.to.y, msg.to.z);
    fx.spawnTracer(_vMpFrom, _vMpTo, msg.team !== mpClient.myTeam);
    sound.playEnemyShot(player.pos.distanceTo(_vMpFrom));
  },
  onTookDamage: (msg) => {
    if (msg.fromPos) _vMpFrom.set(msg.fromPos.x, msg.fromPos.y, msg.fromPos.z);
    damagePlayer(msg.damage, msg.fromPos ? _vMpFrom : null);
  },
  onPvpKill: (msg) => {
    addKillfeed(msg.killerName, msg.victimName, msg.isHeadshot);
    if (state.mode === "tdm") {
      modeCtrl.tdmBlue = msg.blueScore ?? modeCtrl.tdmBlue;
      modeCtrl.tdmRed = msg.redScore ?? modeCtrl.tdmRed;
      checkDeathmatchWin();
    }
    if (msg.killerId === mpClient.selfId) {
      state.kills++;
      if (msg.isHeadshot) state.headshots++;
      state.score += msg.isHeadshot ? 300 : 200;
      showBanner(`🔥 ELIMINATED ${msg.victimName}!`, 1.4);
    }
  },
  onVoxelSync: (msg) => {
    if (!voxelSys.active) return;
    if (msg.op === "place") voxelSys.placeBlockAt(msg.x, msg.y, msg.z, msg.typeId, true);
    else if (msg.op === "break") voxelSys.breakBlockByKey(`${msg.x},${msg.y},${msg.z}`, false);
  },
  onChat: (msg) => {
    appendMpChat(msg.from, msg.text, msg.team);
  },
  onError: (message) => {
    showBanner(`⚠️ MP: ${message}`, 2.5);
  },
  onDisconnect: () => {
    els.mpChatWrap?.classList.add("hidden");
  },
});

function applyCrosshairPrefs(ch) {
  if (!ch) return;
  const col = ch.color || "#00f0ff";
  els.crosshair.querySelectorAll(".ch-line, .ch-dot").forEach((el) => {
    el.style.background = col;
  });
  const dot = els.crosshair.querySelector(".ch-dot");
  if (dot) dot.style.display = ch.dot === false ? "none" : "block";
}

function showBanner(text, duration = 2.0) {
  els.banner.textContent = text;
  els.banner.classList.add("show");
  state.bannerTimer = duration;
}

function spawnFloatingText(worldPos, text, color = "#ffffff", big = false) {
  _vProj.copy(worldPos).project(camera);
  if (_vProj.z > 1) return;
  const x = (_vProj.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-_vProj.y * 0.5 + 0.5) * window.innerHeight;
  const div = document.createElement("div");
  div.className = "dmg-float";
  div.textContent = text;
  div.style.left = `${x + (Math.random() - 0.5) * 26}px`;
  div.style.top = `${y - 12}px`;
  div.style.color = color;
  if (big) div.style.fontSize = "20px";
  els.floaters.appendChild(div);
  setTimeout(() => div.remove(), 860);
}

function addKillfeed(killerLabel, victimName, isHeadshot = false) {
  const row = document.createElement("div");
  row.className = `kf-item${isHeadshot ? " hs" : ""}`;
  row.innerHTML = `<span class="kf-you">${killerLabel}</span> <span class="kf-wep">${isHeadshot ? "☠ HS" : "➔"}</span> <span class="kf-vic">${victimName}</span>`;
  els.killfeed.prepend(row);
  while (els.killfeed.children.length > 5) {
    els.killfeed.removeChild(els.killfeed.lastChild);
  }
  setTimeout(() => row.remove(), 4800);
}

// Initialize Command Hub & Auth System
const hub = initOmniverseHub(accountSys, {
  hwInfo: perfGov.hw,
  defaultMpUrl: mpClient.getDefaultServerUrl(),
  onModeSelected: (m) => {
    state.mode = m;
  },
  onSkinEquipped: (skin) => {
    weaponSys.applySkin(skin);
  },
  onCrosshairChanged: (ch) => {
    applyCrosshairPrefs(ch);
  },
  onDeploy: (chosenMode) => {
    if (mpClient.inRoom) mpClient.leaveRoom();
    state.mode = chosenMode || "survival";
    startPlaying(true);
  },
  onMultiplayerAction: async (action) => {
    const acc = accountSys.currentUser;
    const playerName = acc?.username || "Operative";
    const skin = acc?.equippedSkin || "tactical";
    if (!mpClient.connected) {
      await mpClient.connect(action.url);
    }
    if (action.op === "create") {
      mpClient.createRoom({ mode: action.mode, name: playerName, skin, fillBots: action.fillBots });
    } else if (action.op === "join") {
      mpClient.joinRoom({ code: action.code, name: playerName, skin });
    }
  },
});

applyQuality(state.quality);

// ============================================================
// HUD SYNC (ZERO DOM THRASHING)
// ============================================================
function syncHud() {
  const hp = Math.ceil(state.hp);
  if (hp !== hudCache.hp) {
    hudCache.hp = hp;
    els.hpNum.textContent = hp;
    els.hpBar.style.width = `${Math.max(0, (state.hp / state.maxHp) * 100)}%`;
  }

  const arm = Math.ceil(state.armor);
  if (arm !== hudCache.armor) {
    hudCache.armor = arm;
    els.armorNum.textContent = arm;
    els.armorBar.style.width = `${Math.max(0, (state.armor / state.maxArmor) * 100)}%`;
  }

  const stam = Math.round(state.stamina);
  if (stam !== hudCache.stam) {
    hudCache.stam = stam;
    els.stamBar.style.width = `${stam}%`;
  }

  const w = weaponSys.current;
  if (weaponSys.currentIndex !== hudCache.wIdx) {
    hudCache.wIdx = weaponSys.currentIndex;
    els.weaponName.textContent = w.def.name;
    els.slots.forEach((el) => el.classList.toggle("active", Number(el.dataset.slot) === weaponSys.currentIndex));
  }

  if (w.mag !== hudCache.mag) {
    hudCache.mag = w.mag;
    els.ammoMag.textContent = w.mag;
    els.ammoMag.classList.toggle("low", w.mag <= Math.ceil(w.def.magSize * 0.25));
  }
  if (w.reserve !== hudCache.res) {
    hudCache.res = w.reserve;
    els.ammoRes.textContent = w.reserve;
  }
  if (state.grenades !== hudCache.nades) {
    hudCache.nades = state.grenades;
    els.nades.textContent = `FRAG ×${state.grenades}`;
  }

  const waveLabel =
    state.mode === "valorant"
      ? `ROUND ${modeCtrl.valRound}`
      : state.mode === "tdm"
        ? `TDM · BLUE ${modeCtrl.tdmBlue}`
        : state.mode === "ffa"
          ? `FFA · ${modeCtrl.ffaKills}/${modeCtrl.ffaTarget}`
          : state.mode === "minecraft"
            ? `MC DAY ${state.wave}`
            : state.mode === "genshin"
              ? `${modeCtrl.element.icon} ${modeCtrl.element.name}`
              : `WAVE ${state.wave}`;

  if (waveLabel !== hudCache.waveLabel) {
    hudCache.waveLabel = waveLabel;
    els.wave.textContent = waveLabel;
  }

  let hostileCount = state.pendingSpawns.length;
  for (let i = 0; i < enemies.length; i++) {
    if (enemies[i].alive && enemies[i].team !== "blue") hostileCount++;
  }
  if (hostileCount !== hudCache.alive) {
    hudCache.alive = hostileCount;
    els.enemies.textContent = `HOSTILES: ${hostileCount}`;
  }

  if (state.score !== hudCache.score) {
    hudCache.score = state.score;
    els.score.textContent = `SCORE: ${state.score.toLocaleString()}`;
  }

  // Show/Hide Multiplayer Chat HUD
  els.mpChatWrap?.classList.toggle("hidden", !mpClient.inRoom || state.phase !== "playing");

  // Mode Top Strip
  let stripText = "";
  const mpTag = mpClient.inRoom ? `🌐 ROOM ${mpClient.roomCode} (${mpClient.remotePlayers.size + 1}P) · ` : "";
  if (state.mode === "valorant") {
    stripText =
      mpTag +
      (modeCtrl.spikePlanted
        ? `⚡ SITE ${modeCtrl.spikeSite} SPIKE: ${modeCtrl.spikeTimer.toFixed(1)}s · BLUE ${modeCtrl.valScoreBlue}-${modeCtrl.valScoreRed} RED · ${modeCtrl.valCredits} CR [B]`
        : `⚡ VALORANT R${modeCtrl.valRound} · BLUE ${modeCtrl.valScoreBlue}-${modeCtrl.valScoreRed} RED · ${modeCtrl.valCredits} CR [B]`);
  } else if (state.mode === "genshin") {
    stripText = `${mpTag}${modeCtrl.element.icon} GENSHIN ${modeCtrl.element.name} · REACTIONS: ${state.reactionsTriggered} · ENERGY: ${Math.round(modeCtrl.ultPoints)}% · ${modeCtrl.isGliding ? "🪂 GLIDING" : "HOLD SPACE GLIDE"}`;
  } else if (state.mode === "tdm") {
    stripText = `${mpTag}🔵 BLUE ${modeCtrl.tdmBlue} — ${modeCtrl.tdmRed} RED 🔴 (TO ${modeCtrl.tdmTarget})`;
  } else if (state.mode === "ffa") {
    stripText = `${mpTag}💀 FFA · KILLS: ${modeCtrl.ffaKills}/${modeCtrl.ffaTarget} · K/D: ${state.kills}/${state.deaths}`;
  } else if (state.mode === "minecraft") {
    const isNight = Math.sin(state.mcTimeOfDay) < 0;
    stripText = `${mpTag}⛏️ MC ${isNight ? "🌙 NIGHT" : "☀️ DAY"} · BLOCKS: ${voxelSys.blocks.size} · ${voxelSys.creativeFly ? "🕊️ FLY" : "⚔️ SURVIVAL"}`;
  } else if (mpClient.inRoom) {
    stripText = `🌐 CO-OP ROOM ${mpClient.roomCode} (${mpClient.remotePlayers.size + 1} PLAYERS) · WAVE ${state.wave}`;
  }
  els.modeStrip.classList.toggle("hidden", !stripText);
  if (stripText && stripText !== hudCache.stripText) {
    hudCache.stripText = stripText;
    els.modeStrip.textContent = stripText;
  }

  // Ability Bar (Valorant & Genshin)
  const showAbilities = state.mode === "valorant" || state.mode === "genshin";
  els.abilityBar.classList.toggle("hidden", !showAbilities);
  if (showAbilities) {
    const qSlot = document.getElementById("ab-q");
    const eSlot = document.getElementById("ab-e");
    const xSlot = document.getElementById("ab-x");
    if (state.mode === "valorant") {
      document.getElementById("ab-q-name").textContent = "FLASH";
      document.getElementById("ab-q-cd").textContent = modeCtrl.qCooldown > 0 ? `${modeCtrl.qCooldown.toFixed(1)}s` : "READY";
      qSlot.classList.toggle("cd", modeCtrl.qCooldown > 0);

      document.getElementById("ab-e-name").textContent = "SMOKE";
      document.getElementById("ab-e-cd").textContent = modeCtrl.eCooldown > 0 ? `${modeCtrl.eCooldown.toFixed(1)}s` : "READY";
      eSlot.classList.toggle("cd", modeCtrl.eCooldown > 0);

      xSlot.style.display = "block";
      document.getElementById("ab-x-name").textContent = modeCtrl.overdriveTimer > 0 ? "ACTIVE!" : "OVERDRIVE";
      document.getElementById("ab-x-cd").textContent =
        modeCtrl.overdriveTimer > 0 ? `${modeCtrl.overdriveTimer.toFixed(1)}s` : `${modeCtrl.ultPoints}/${modeCtrl.ultMax}`;
      xSlot.classList.toggle("cd", modeCtrl.ultPoints < modeCtrl.ultMax && modeCtrl.overdriveTimer <= 0);
    } else {
      document.getElementById("ab-q-name").textContent = "BURST";
      document.getElementById("ab-q-cd").textContent =
        modeCtrl.ultPoints >= 100 && modeCtrl.qCooldown <= 0 ? "READY!" : `${Math.round(modeCtrl.ultPoints)}%`;
      qSlot.classList.toggle("cd", modeCtrl.ultPoints < 100 || modeCtrl.qCooldown > 0);

      document.getElementById("ab-e-name").textContent = modeCtrl.element.name;
      document.getElementById("ab-e-cd").textContent = modeCtrl.eCooldown > 0 ? `${modeCtrl.eCooldown.toFixed(1)}s` : "READY";
      eSlot.classList.toggle("cd", modeCtrl.eCooldown > 0);

      xSlot.style.display = "none";
    }
  }

  // Minecraft Voxel Hotbar
  const isMc = state.mode === "minecraft";
  els.voxelBar.classList.toggle("hidden", !isMc);
  if (isMc) {
    els.vslots.forEach((el) => el.classList.toggle("active", Number(el.dataset.vslot) === voxelSys.selectedIndex));
    for (const v of VOXEL_TYPES) {
      const qEl = document.getElementById(`vqty-${v.id}`);
      if (qEl) qEl.textContent = voxelSys.creativeFly ? "∞" : String(voxelSys.inventory[v.id] || 0);
    }
    const flyEl = document.getElementById("vslot-fly");
    if (flyEl) {
      flyEl.classList.toggle("on", voxelSys.creativeFly);
      flyEl.querySelector("span").textContent = voxelSys.creativeFly ? "FLY: ON" : "FLY: OFF";
    }
  }

  // Action Prompt (Plant Spike in Valorant / Respawn countdown in TDM/FFA)
  let promptText = "";
  if (modeCtrl.respawnTimer > 0) {
    promptText = `💀 ELIMINATED — RESPAWNING IN ${modeCtrl.respawnTimer.toFixed(1)}s...`;
  } else if (state.mode === "valorant") {
    const site = modeCtrl.canPlantSpike(player.pos);
    if (site) promptText = `⚡ PRESS [F] TO PLANT SPIKE AT SITE ${site.label}`;
  }
  els.actionPrompt.classList.toggle("hidden", !promptText);
  if (promptText) els.actionPrompt.textContent = promptText;

  // Reload / Scope / Crosshair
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

  const scoped = weaponSys.isAds && w.def.isSniper && state.phase === "playing" && state.mode !== "minecraft";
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

function updateTabScoreboard() {
  if (!keys.Tab || state.phase !== "playing") {
    els.tabBoard.classList.add("hidden");
    return;
  }
  els.tabBoard.classList.remove("hidden");
  const accName = accountSys.currentUser?.username || "YOU";
  els.tabTitle.textContent = `${state.mode.toUpperCase()} — LIVE MATCH SCOREBOARD`;

  const rows = [
    `<div class="sb-row blue"><strong>⭐ ${accName} (YOU)</strong><span>${state.kills}K / ${state.deaths}D · ${state.headshots} HS · ${state.score.toLocaleString()} pts</span></div>`,
  ];

  // Remote Human Multiplayer Players
  for (const rp of mpClient.remotePlayers.values()) {
    const cls = rp.team === "blue" ? "blue" : "red";
    rows.push(
      `<div class="sb-row ${cls}"><strong>🌐 ${rp.name} (${rp.team.toUpperCase()})</strong><span>${rp.kills}K / ${rp.deaths}D · HP ${Math.max(0, Math.ceil(rp.hp))}</span></div>`,
    );
  }

  for (const u of enemies) {
    const cls = u.team === "blue" ? "blue" : "red";
    const tag = u.team === "blue" ? "🔵 ALLY" : u.team === "ffa" ? "💀 RIVAL" : "🔴 HOSTILE";
    rows.push(
      `<div class="sb-row ${cls}"><span>${tag} ${u.displayName} ${u.alive ? "" : "(DEAD)"}</span><span>${u.botKills} Kills · HP ${Math.max(0, Math.ceil(u.hp))}</span></div>`,
    );
  }
  els.tabRows.innerHTML = rows.slice(0, 11).join("");
}

// ============================================================
// SPAWNING & MODE INITIALIZATION
// ============================================================
function pickSpawnPoint(preferNear = false) {
  const sorted = [...arena.spawnPoints].sort((a, b) =>
    preferNear
      ? a.distanceToSquared(player.pos) - b.distanceToSquared(player.pos)
      : b.distanceToSquared(player.pos) - a.distanceToSquared(player.pos),
  );
  const pick = sorted[Math.floor(Math.random() * Math.min(4, sorted.length))];
  const pos = pick.clone();
  pos.x += (Math.random() - 0.5) * 3;
  pos.z += (Math.random() - 0.5) * 3;
  return pos;
}

function getWaveScale(mult = 1) {
  const diffMult = DIFFICULTIES[state.difficulty] || DIFFICULTIES.veteran;
  return {
    hp: diffMult.hp * mult * (1 + (state.wave - 1) * 0.08),
    speed: diffMult.speed * (1 + Math.min(0.25, (state.wave - 1) * 0.025)),
    damage: diffMult.damage * (1 + (state.wave - 1) * 0.05),
  };
}

function spawnUnit(typeKey, team = "red", nameOverride = null) {
  const pos = pickSpawnPoint(team === "blue");
  const u = new EnemyUnit(typeKey, pos, getWaveScale(), scene, { team, displayName: nameOverride });
  // In Genshin Mode, 60% of enemies start infused with a random opposing element so combos feel awesome!
  if (state.mode === "genshin" && team !== "blue" && Math.random() < 0.65) {
    const others = ELEMENTS.filter((e) => e.id !== modeCtrl.element.id);
    const chosen = others[Math.floor(Math.random() * others.length)];
    u.setElementalAura(chosen.id, 18);
  }
  enemies.push(u);
  return u;
}

function queueWave(waveNum) {
  state.wave = waveNum;
  const queue = [];

  if (state.mode === "valorant") {
    queue.push("trooper", "trooper", "breacher", "marksman", waveNum >= 3 ? "juggernaut" : "trooper");
    showBanner(`⚡ VALORANT ROUND ${waveNum} — PLANT SPIKE [F] OR ELIMINATE DEFENDERS!`, 2.8);
  } else if (state.mode === "minecraft") {
    const count = 4 + waveNum * 2;
    for (let i = 0; i < count; i++) queue.push(i % 3 === 0 ? "creeper" : "zombie");
    showBanner(`⛏️ MINECRAFT NIGHT ${waveNum} — BUILD YOUR FORT [RMB] & DEFEND!`, 2.6);
  } else {
    const total = 5 + waveNum * 2;
    for (let i = 0; i < total; i++) {
      if (waveNum >= 3 && i === total - 1) queue.push("juggernaut");
      else if (waveNum >= 2 && i % 4 === 0) queue.push("marksman");
      else if (i % 3 === 0) queue.push("breacher");
      else queue.push("trooper");
    }
    showBanner(
      state.mode === "genshin"
        ? `✨ GENSHIN WAVE ${waveNum} — TRIGGER ELEMENTAL REACTIONS [E] & [Q]!`
        : waveNum % 3 === 0
          ? `⚠️ WAVE ${waveNum} — HEAVY JUGGERNAUT INBOUND`
          : `WAVE ${waveNum} — HOSTILES DETECTED`,
      2.4,
    );
  }
  state.pendingSpawns = queue;
  state.spawnTimer = 0.5;
}

function populateDeathmatchBots() {
  if (state.mode === "tdm") {
    const allyNames = ["BLUE-VANGUARD", "BLUE-SNIPER", "BLUE-GHOST", "BLUE-MEDIC"];
    const redNames = ["RED-VIPER", "RED-REAPER", "RED-BREACHER", "RED-SPECTRE", "RED-TITAN"];
    let blueAlive = enemies.filter((e) => e.alive && e.team === "blue").length;
    let redAlive = enemies.filter((e) => e.alive && e.team === "red").length;
    while (blueAlive < 4) {
      spawnUnit(blueAlive === 1 ? "marksman" : "trooper", "blue", allyNames[blueAlive % allyNames.length]);
      blueAlive++;
    }
    while (redAlive < 5) {
      spawnUnit(redAlive === 2 ? "breacher" : "trooper", "red", redNames[redAlive % redNames.length]);
      redAlive++;
    }
  } else if (state.mode === "ffa") {
    const names = ["APEX-1", "NOVA-7", "KAZUHA", "REYNA", "STEVE", "PHANTOM", "VEX"];
    let alive = enemies.filter((e) => e.alive).length;
    while (alive < 7) {
      const types = ["trooper", "breacher", "marksman"];
      spawnUnit(types[alive % types.length], "ffa", names[alive % names.length]);
      alive++;
    }
  }
}

function resetGame() {
  for (const e of enemies) e.dispose(scene);
  enemies = [];
  fx.clearAll();
  voxelSys.stopMinecraftMode();

  for (const b of arena.explosiveBarrels) {
    b.hp = 45;
    b.alive = true;
    b.mesh.visible = true;
    if (!arena.colliders.includes(b.collider)) arena.colliders.push(b.collider);
  }

  const acc = accountSys.currentUser;
  modeCtrl.setupMode(state.mode, acc?.selectedElement || "pyro", acc?.selectedAgent || "jett");

  if (state.mode === "minecraft") {
    voxelSys.startMinecraftMode();
    els.controlsHint.textContent = "LMB Fire/Mine · RMB Place Block · 5-0 Select Block · V Creative Fly · ESC Pause";
  } else if (state.mode === "valorant") {
    els.controlsHint.textContent = "Q Flash · E Smoke · X Overdrive · F Plant Spike · B Buy Menu · TAB Board";
  } else if (state.mode === "genshin") {
    els.controlsHint.textContent = "E Elemental Skill · Q Elemental Burst · Hold Space Wind Glider · G Frag";
  } else {
    els.controlsHint.textContent = "LMB Fire · RMB Aim · 1-4 Weapons · R Reload · G Frag · TAB Board · ESC Pause";
  }

  state.hp = 100;
  state.armor = 100;
  state.stamina = 100;
  state.grenades = 3;
  state.wave = 1;
  state.score = 0;
  state.kills = 0;
  state.deaths = 0;
  state.headshots = 0;
  state.shotsFired = 0;
  state.shotsHit = 0;
  state.blocksMined = 0;
  state.blocksPlaced = 0;
  state.reactionsTriggered = 0;
  state.spikesPlanted = 0;
  state.streakCount = 0;
  state.streakTimer = 0;
  state.waveDelayTimer = 0;
  state.cameraShake = 0;
  state.damageFlash = 0;
  state.mcTimeOfDay = 0.2;

  player.pos.set(0, 0, 12);
  player.vel.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = 0;
  player.camRoll = 0;
  player.landDip = 0;
  player.headBob = 0;
  player.onGround = true;
  player.crouching = false;

  weaponSys.resetAll();
  els.killfeed.innerHTML = "";

  if (state.mode === "tdm") {
    state.pendingSpawns = [];
    populateDeathmatchBots();
    showBanner("🔵 TEAM DEATHMATCH — FIRST SQUAD TO 30 KILLS WINS!", 2.8);
  } else if (state.mode === "ffa") {
    state.pendingSpawns = [];
    populateDeathmatchBots();
    showBanner("💀 FREE-FOR-ALL — FIRST TO 20 KILLS WINS!", 2.8);
  } else {
    queueWave(1);
  }
  syncHud();
}

// ============================================================
// FAST AABB LINE OF SIGHT
// ============================================================
function hasLineOfSight(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  if (dx * dx + dy * dy + dz * dz < 0.04) return true;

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

    if (tmax > 0.01 && tmin < 0.98) return false;
  }
  return true;
}

// ============================================================
// COMBAT, ABILITIES, ELEMENTAL REACTIONS & EXPLOSIONS
// ============================================================
function detonateAt(center, radius, maxDamage, sourceLabel = "EXPLOSION", destroyVoxels = false) {
  sound.playExplosion();
  const distPlayer = player.pos.distanceTo(center);
  if (distPlayer < radius * 2.5) {
    state.cameraShake = Math.max(state.cameraShake, Math.min(0.45, (1 - distPlayer / (radius * 2.5)) * 0.45));
  }

  if (destroyVoxels && voxelSys.active) {
    const broken = voxelSys.destroyBlocksInRadius(center, radius * 0.55);
    for (const item of broken) {
      if (item.entry.typeId === "tnt") {
        // Chain TNT detonation!
        const tPos = new THREE.Vector3(item.entry.x, item.entry.y + 0.5, item.entry.z);
        setTimeout(() => {
          fx.spawnExplosion(tPos, 7.5);
          detonateAt(tPos, 7.5, 160, "TNT CHAIN", true);
        }, 160);
      }
    }
  }

  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (!enemy.alive || enemy.team === "blue") continue;
    const d = enemy.root.position.distanceTo(center);
    if (d <= radius) {
      const dmg = Math.round(maxDamage * (1 - d / (radius * 1.15)));
      spawnFloatingText(enemy.root.position.clone().add(new THREE.Vector3(0, 1.9, 0)), `-${dmg}`, "#ff9900");
      if (enemy.takeDamage(dmg)) onEnemyKilled(enemy, sourceLabel, false, "player");
    }
  }

  for (let i = 0; i < arena.explosiveBarrels.length; i++) {
    const barrel = arena.explosiveBarrels[i];
    if (!barrel.alive) continue;
    if (barrel.position.distanceTo(center) < radius * 0.85) explodeBarrel(barrel);
  }

  if (distPlayer < radius * 0.68 && !voxelSys.creativeFly) {
    const selfDmg = Math.round(40 * (1 - distPlayer / (radius * 0.8)));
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
  detonateAt(pos, 8.5, 175, "BARREL BLAST", state.mode === "minecraft");
}

function applyGenshinElementHit(enemy, incomingElem, baseDamage) {
  if (state.mode !== "genshin" || !enemy.alive) return baseDamage;

  const reaction = resolveElementalReaction(enemy.element, incomingElem, baseDamage);
  if (reaction) {
    state.reactionsTriggered++;
    state.score += 120;
    enemy.setElementalAura(null, 0);
    spawnFloatingText(
      enemy.root.position.clone().add(new THREE.Vector3(0, 2.35, 0)),
      reaction.name,
      reaction.color,
      true,
    );
    modeCtrl.spawnNovaRing(enemy.root.position, new THREE.Color(reaction.color).getHex(), reaction.aoe || 5);

    if (reaction.freeze) enemy.freeze(reaction.freeze);
    if (reaction.shred) enemy.armorShredTimer = reaction.shred;
    if (reaction.aoe > 0) {
      for (const other of enemies) {
        if (!other.alive || other === enemy || other.team === "blue") continue;
        if (other.root.position.distanceTo(enemy.root.position) <= reaction.aoe) {
          if (other.takeDamage(reaction.bonusDmg)) {
            onEnemyKilled(other, reaction.name, false, "player");
          }
        }
      }
    }
    return Math.round(baseDamage * reaction.mult + reaction.bonusDmg);
  }

  enemy.setElementalAura(incomingElem, 8.0);
  return baseDamage;
}

function triggerAbilityKey(keyCode) {
  if (state.phase !== "playing" || modeCtrl.respawnTimer > 0) return;

  // VALORANT ABILITIES: Q Flash | E Smoke | X Overdrive | F Plant Spike
  if (state.mode === "valorant") {
    if (keyCode === "KeyQ" && modeCtrl.qCooldown <= 0) {
      modeCtrl.qCooldown = modeCtrl.qMaxCd;
      modeCtrl.spawnNovaRing(player.pos, 0xfff3c4, 14);
      let blinded = 0;
      for (const e of enemies) {
        if (!e.alive || e.team === "blue") continue;
        if (e.root.position.distanceTo(player.pos) <= 22) {
          e.blind(3.4);
          blinded++;
          spawnFloatingText(e.root.position.clone().add(new THREE.Vector3(0, 2.2, 0)), "⚡ BLINDED!", "#fde047", true);
        }
      }
      showBanner(`⚡ FLASH RECON — BLINDED ${blinded} HOSTILE(S)!`, 1.6);
    } else if (keyCode === "KeyE" && modeCtrl.eCooldown <= 0) {
      modeCtrl.eCooldown = modeCtrl.eMaxCd;
      _vFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      modeCtrl.spawnSmokeOrb(camera.position, _vFwd);
      showBanner("💨 TACTICAL SMOKE DEPLOYED (BLOCKS ENEMY LOS)", 1.6);
    } else if (keyCode === "KeyX" && modeCtrl.ultPoints >= modeCtrl.ultMax) {
      modeCtrl.ultPoints = 0;
      modeCtrl.overdriveTimer = 7.0;
      state.hp = Math.min(100, state.hp + 35);
      modeCtrl.spawnNovaRing(player.pos, 0xff4655, 16);
      showBanner(`🔥 ULTIMATE: ${modeCtrl.agent.xName.toUpperCase()} (2× FIRE RATE!)`, 2.4);
    } else if (keyCode === "KeyF") {
      const site = modeCtrl.plantSpike(player.pos);
      if (site) {
        state.spikesPlanted++;
        state.score += 350;
        modeCtrl.valCredits += 300;
        showBanner(`💣 SPIKE PLANTED AT SITE ${site}! DEFEND FOR 18s!`, 2.5);
      }
    }
  }

  // GENSHIN ABILITIES: E Elemental Skill | Q Elemental Burst
  if (state.mode === "genshin") {
    const el = modeCtrl.element;
    if (keyCode === "KeyE" && modeCtrl.eCooldown <= 0) {
      modeCtrl.eCooldown = modeCtrl.eMaxCd;
      modeCtrl.ultPoints = Math.min(100, modeCtrl.ultPoints + 25);
      _vFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      const blastPos = player.pos.clone().addScaledVector(_vFwd, 6);
      modeCtrl.spawnNovaRing(blastPos, el.hexNum, 10);
      sound.playExplosion();
      if (el.id === "hydro") state.hp = Math.min(100, state.hp + 20);
      for (const e of enemies) {
        if (!e.alive || e.team === "blue") continue;
        if (e.root.position.distanceTo(blastPos) <= 10.5) {
          const dmg = applyGenshinElementHit(e, el.id, 65);
          spawnFloatingText(e.root.position.clone().add(new THREE.Vector3(0, 2, 0)), `-${dmg}`, el.color, true);
          if (e.takeDamage(dmg)) onEnemyKilled(e, `${el.icon} ${el.skill}`, false, "player");
        }
      }
      showBanner(`${el.icon} ${el.skill.toUpperCase()}!`, 1.3);
    } else if (keyCode === "KeyQ" && modeCtrl.ultPoints >= 100 && modeCtrl.qCooldown <= 0) {
      modeCtrl.ultPoints = 0;
      modeCtrl.qCooldown = modeCtrl.qMaxCd;
      modeCtrl.spawnNovaRing(player.pos, el.hexNum, 22);
      sound.playExplosion();
      state.cameraShake = 0.28;
      if (el.id === "hydro") state.hp = 100;
      for (const e of enemies) {
        if (!e.alive || e.team === "blue") continue;
        if (e.root.position.distanceTo(player.pos) <= 22) {
          const dmg = applyGenshinElementHit(e, el.id, 135);
          spawnFloatingText(e.root.position.clone().add(new THREE.Vector3(0, 2.1, 0)), `-${dmg}`, el.color, true);
          if (e.takeDamage(dmg)) onEnemyKilled(e, `${el.icon} ${el.burst}`, false, "player");
        }
      }
      showBanner(`✨ ELEMENTAL BURST: ${el.burst.toUpperCase()}!`, 2.2);
    }
  }
}

function onEnemyKilled(victim, weaponShort, isHeadshot, killer = "player") {
  // Handle AI-caused kills in TDM & FFA
  if (killer !== "player") {
    killer.botKills++;
    addKillfeed(killer.displayName, victim.displayName, false);
    if (state.mode === "tdm") {
      if (killer.team === "blue") modeCtrl.tdmBlue++;
      else modeCtrl.tdmRed++;
      checkDeathmatchWin();
    }
    return;
  }

  state.kills++;
  if (isHeadshot) state.headshots++;
  state.streakCount++;
  state.streakTimer = 4.5;

  const bonus = isHeadshot ? 75 : 0;
  const streakBonus = state.streakCount >= 2 ? state.streakCount * 50 : 0;
  state.score += victim.def.score + bonus + streakBonus;

  if (state.mode === "valorant") {
    modeCtrl.valCredits += 250;
    modeCtrl.ultPoints = Math.min(modeCtrl.ultMax, modeCtrl.ultPoints + 1);
  } else if (state.mode === "genshin") {
    modeCtrl.ultPoints = Math.min(100, modeCtrl.ultPoints + 24);
  } else if (state.mode === "tdm") {
    modeCtrl.tdmBlue++;
    checkDeathmatchWin();
  } else if (state.mode === "ffa") {
    modeCtrl.ffaKills++;
    checkDeathmatchWin();
  }

  addKillfeed(accountSys.currentUser?.username || "YOU", victim.displayName, isHeadshot);

  if (state.streakCount === 2) showBanner("DOUBLE KILL!", 1.3);
  else if (state.streakCount === 3) showBanner("TRIPLE KILL!", 1.4);
  else if (state.streakCount >= 4) showBanner(`UNSTOPPABLE ×${state.streakCount}!`, 1.5);

  if (Math.random() < 0.42) {
    const roll = Math.random();
    const type = roll < 0.4 ? "medkit" : roll < 0.7 ? "armor" : "ammo";
    fx.spawnPickup(type, victim.root.position);
  }
}

function checkDeathmatchWin() {
  if (state.mode === "tdm") {
    if (modeCtrl.tdmBlue >= modeCtrl.tdmTarget) triggerMatchEnd(true, "🔵 BLUE SQUAD VICTORY!");
    else if (modeCtrl.tdmRed >= modeCtrl.tdmTarget) triggerMatchEnd(false, "🔴 RED SQUAD WINS");
  } else if (state.mode === "ffa") {
    if (modeCtrl.ffaKills >= modeCtrl.ffaTarget) triggerMatchEnd(true, "👑 FFA CHAMPION!");
  }
}

function damagePlayer(amount, attackerPos) {
  if (state.phase !== "playing" || amount <= 0 || modeCtrl.respawnTimer > 0) return;
  if (state.mode === "minecraft" && voxelSys.creativeFly) return;
  sound.playPlayerHurt();

  let remaining = amount;
  if (state.armor > 0) {
    const absorbed = Math.min(state.armor, Math.ceil(amount * 0.65));
    state.armor -= absorbed;
    remaining -= absorbed;
  }
  state.hp = Math.max(0, state.hp - remaining);
  state.damageFlash = Math.min(1, state.damageFlash + 0.62);
  state.cameraShake = Math.max(state.cameraShake, 0.14);

  if (attackerPos) {
    const toAttacker = Math.atan2(attackerPos.x - player.pos.x, attackerPos.z - player.pos.z);
    const rel = -(toAttacker - player.yaw) + Math.PI;
    els.dmgDirRing.style.transform = `translate(-50%, -50%) rotate(${rel}rad)`;
    els.dmgDirRing.style.opacity = "1";
    state.damageDirTimer = 0.65;
  }

  if (state.hp <= 0) {
    state.deaths++;
    if (state.mode === "tdm" || state.mode === "ffa") {
      if (state.mode === "tdm") {
        modeCtrl.tdmRed++;
        checkDeathmatchWin();
      }
      modeCtrl.respawnTimer = 2.6;
      showBanner("💀 ELIMINATED — RESPAWNING...", 2.4);
    } else if (state.mode === "valorant") {
      modeCtrl.valScoreRed++;
      if (modeCtrl.valScoreRed >= 5) {
        triggerMatchEnd(false, "VALORANT MATCH DEFEAT");
      } else {
        modeCtrl.valRound++;
        modeCtrl.valCredits += 500;
        modeCtrl.resetValorantRound();
        for (const e of enemies) e.dispose(scene);
        enemies = [];
        state.hp = 100;
        state.armor = 50;
        player.pos.set(0, 0, 14);
        queueWave(modeCtrl.valRound);
        showBanner(`🔴 DEFENDERS WIN ROUND — STARTING ROUND ${modeCtrl.valRound}`, 2.5);
      }
    } else {
      triggerMatchEnd(false, "OPERATOR KIA");
    }
  }
}

function fireWeapon() {
  if (state.phase !== "playing" || weaponSys.isReloading || modeCtrl.respawnTimer > 0) return;
  const now = performance.now();
  const w = weaponSys.current;
  const def = w.def;

  const fireDelay = modeCtrl.overdriveTimer > 0 ? def.fireRateMs * 0.52 : def.fireRateMs;
  if (now - weaponSys.lastFireTime < fireDelay) return;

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
    player.pitch + def.recoilPitch * (weaponSys.isAds ? 0.65 : 1.0),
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
  fx.spawnMuzzleSmoke(_vMuzzle, _vFwd);

  _targetBuf.length = 0;
  if (mpClient.inRoom) mpClient.collectHitMeshes(_targetBuf);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive || e.team === "blue") continue;
    for (let j = 0; j < e.hitMeshes.length; j++) _targetBuf.push(e.hitMeshes[j]);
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
      if (p === 0 && mpClient.inRoom) mpClient.sendShoot(_vMuzzle, hit.point);

      const ud = hit.object.userData || {};
      const hasNormal = Boolean(hit.face);
      if (hasNormal) _vNormal.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);

      if (ud.type === "remotePlayer" && ud.remotePlayer) {
        const isHead = ud.hitbox === "head";
        const dmg = Math.round(def.damage * (isHead ? def.headshotMult : 1));
        anyHit = true;
        if (isHead) anyHeadshot = true;
        fx.spawnImpact(hit.point, hasNormal ? _vNormal : null, true, isHead);
        spawnFloatingText(hit.point, isHead ? `☠ ${dmg}` : `${dmg}`, isHead ? "#ff2a55" : "#00e5ff", isHead);
        mpClient.sendHit(ud.remotePlayer.id, dmg, isHead, def.shortName);
      } else if (ud.type === "enemy" && ud.enemy?.alive) {
        const isHead = ud.hitbox === "head";
        let dmg = Math.round(def.damage * (isHead ? def.headshotMult : 1));
        if (state.mode === "genshin") {
          dmg = applyGenshinElementHit(ud.enemy, modeCtrl.element.id, dmg);
        }
        anyHit = true;
        if (isHead) anyHeadshot = true;

        fx.spawnImpact(hit.point, hasNormal ? _vNormal : null, true, isHead);
        spawnFloatingText(
          hit.point,
          isHead ? `☠ ${dmg}` : `${dmg}`,
          isHead ? "#ff2a55" : state.mode === "genshin" ? modeCtrl.element.color : "#ffffff",
          isHead,
        );
        if (ud.enemy.takeDamage(dmg)) onEnemyKilled(ud.enemy, def.shortName, isHead, "player");
      } else if (ud.type === "voxel" && voxelSys.active && p === 0) {
        fx.spawnImpact(hit.point, hasNormal ? _vNormal : null, false, false);
        const broken = voxelSys.breakBlockByKey(ud.voxelKey, true);
        if (broken) {
          state.blocksMined++;
          state.score += 15;
          if (mpClient.inRoom) mpClient.sendVoxel("break", broken.x, broken.y, broken.z);
          if (broken.typeId === "tnt") {
            const tPos = new THREE.Vector3(broken.x, broken.y + 0.5, broken.z);
            fx.spawnExplosion(tPos, 8.0);
            detonateAt(tPos, 8.0, 175, "MINECRAFT TNT", true);
          }
        }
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
// PLAYER PHYSICS (GLIDING + CREATIVE FLY + REALISTIC CAMERA)
// ============================================================
function updatePlayer(dt) {
  player.crouching = Boolean(keys.KeyC || keys.ControlLeft);
  let inX = 0;
  let inZ = 0;
  if (keys.KeyW) inZ -= 1;
  if (keys.KeyS) inZ += 1;
  if (keys.KeyA) inX -= 1;
  if (keys.KeyD) inX += 1;

  const rawStrafe = inX;
  const isMoving = inX !== 0 || inZ !== 0;
  const wantsSprint = Boolean(keys.ShiftLeft && keys.KeyW && !player.crouching && !weaponSys.isAds && state.stamina > 5);

  if (wantsSprint && isMoving) state.stamina = Math.max(0, state.stamina - 22 * dt);
  else state.stamina = Math.min(100, state.stamina + 20 * dt);

  const anemoBoost = state.mode === "genshin" && modeCtrl.element.id === "anemo" ? 1.22 : 1.0;
  const speed = (player.crouching ? 4.0 : weaponSys.isAds ? 4.4 : wantsSprint ? 10.4 : 6.9) * anemoBoost;

  if (isMoving) {
    const invLen = 1 / Math.hypot(inX, inZ);
    inX *= invLen;
    inZ *= invLen;

    const sinY = Math.sin(player.yaw);
    const cosY = Math.cos(player.yaw);
    _vMoveWish.set(-sinY * -inZ + cosY * inX, 0, -cosY * -inZ - sinY * inX);

    const nextX = THREE.MathUtils.clamp(player.pos.x + _vMoveWish.x * speed * dt, -ARENA_HALF + 1, ARENA_HALF - 1);
    if (!collidesPlayer(nextX, player.pos.y, player.pos.z)) player.pos.x = nextX;

    const nextZ = THREE.MathUtils.clamp(player.pos.z + _vMoveWish.z * speed * dt, -ARENA_HALF + 1, ARENA_HALF - 1);
    if (!collidesPlayer(player.pos.x, player.pos.y, nextZ)) player.pos.z = nextZ;

    if (player.onGround) {
      state.footstepTimer -= dt;
      if (state.footstepTimer <= 0) {
        sound.playFootstep(wantsSprint);
        state.footstepTimer = wantsSprint ? 0.31 : player.crouching ? 0.62 : 0.45;
      }
    }
  }

  // Creative Flight (Minecraft Mode [V]) vs Genshin Wind Glider vs Normal Gravity
  if (state.mode === "minecraft" && voxelSys.creativeFly) {
    player.vel.y = 0;
    if (keys.Space) player.pos.y = Math.min(20, player.pos.y + 8.5 * dt);
    if (keys.KeyC || keys.ControlLeft) player.pos.y = Math.max(0, player.pos.y - 8.5 * dt);
    player.onGround = player.pos.y <= 0.05;
    modeCtrl.isGliding = false;
  } else {
    if (keys.Space && player.onGround) {
      player.vel.y = state.mode === "genshin" ? 9.4 : 7.4;
      player.onGround = false;
    }

    // Genshin Wind Glider (Hold Space while falling!)
    modeCtrl.isGliding = state.mode === "genshin" && !player.onGround && player.vel.y < -0.5 && Boolean(keys.Space);
    const gravity = modeCtrl.isGliding ? 3.5 : 20;
    const wasOnGround = player.onGround;
    const fallSpeed = player.vel.y;

    player.vel.y -= gravity * dt;
    if (modeCtrl.isGliding) player.vel.y = Math.max(player.vel.y, -2.4);
    player.pos.y += player.vel.y * dt;

    const floorY = getFloorHeightAt(player.pos.x, player.pos.z, player.pos.y);
    if (player.pos.y <= floorY) {
      player.pos.y = floorY;
      player.vel.y = 0;
      player.onGround = true;
      modeCtrl.isGliding = false;
      if (!wasOnGround && fallSpeed < -3.8) {
        player.landDip = Math.min(0.18, Math.abs(fallSpeed) * 0.018);
        sound.playLandThud();
      }
    } else {
      player.onGround = false;
    }
  }

  const targetEye = player.crouching && !voxelSys.creativeFly ? 1.12 : 1.72;
  player.eyeHeight = THREE.MathUtils.lerp(player.eyeHeight, targetEye, Math.min(1, dt * 12));
  player.landDip = THREE.MathUtils.lerp(player.landDip, 0, Math.min(1, dt * 11));

  if (isMoving && player.onGround) {
    player.headBob += dt * (wantsSprint ? 12.2 : player.crouching ? 5.8 : 8.8);
  } else {
    player.headBob = THREE.MathUtils.lerp(player.headBob, 0, Math.min(1, dt * 6));
  }
  const bobAmp = isMoving && player.onGround ? (weaponSys.isAds ? 0.006 : wantsSprint ? 0.04 : 0.02) : 0;
  const bobOffsetY = Math.sin(player.headBob) * bobAmp;

  const targetRoll = weaponSys.isAds ? 0 : -rawStrafe * (wantsSprint ? 0.024 : 0.016);
  player.camRoll = THREE.MathUtils.lerp(player.camRoll, targetRoll, Math.min(1, dt * 9));

  const shakeX = state.cameraShake > 0 ? (Math.random() - 0.5) * state.cameraShake : 0;
  const shakeY = state.cameraShake > 0 ? (Math.random() - 0.5) * state.cameraShake : 0;
  if (state.cameraShake > 0) state.cameraShake = Math.max(0, state.cameraShake - dt * 1.4);

  camera.position.set(
    player.pos.x + shakeX,
    player.pos.y + player.eyeHeight - player.landDip + bobOffsetY + shakeY,
    player.pos.z,
  );
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
  camera.rotation.z = player.camRoll;

  const spreadPx = (weaponSys.isAds ? 4 : wantsSprint ? 18 : isMoving ? 12 : 7) + Math.round(weaponSys.recoilZ * 80);
  if (spreadPx !== hudCache.spreadPx) {
    hudCache.spreadPx = spreadPx;
    els.crosshair.style.setProperty("--spread", `${spreadPx}px`);
  }

  return { isMoving, isSprinting: wantsSprint && isMoving, strafeInput: rawStrafe };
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
      if (c.maxY <= currentY + 0.55 && c.maxY > highest) highest = c.maxY;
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

const fullMapOverlay = document.getElementById("fullmap-overlay");
const fullMapCanvas = document.getElementById("fullmap-canvas");
const fullMapCtx = fullMapCanvas ? fullMapCanvas.getContext("2d") : null;

function drawFullTacticalMap() {
  if (!fullMapCtx) return;
  const W = 440;
  const ctx = fullMapCtx;
  const span = ARENA_HALF * 2 + 4;
  const toX = (wx) => ((wx + span * 0.5) / span) * W;
  const toZ = (wz) => ((wz + span * 0.5) / span) * W;
  const pxScale = W / span;

  const titleEl = document.getElementById("fullmap-title");
  if (titleEl) {
    const mInfo = ARENA_MAPS[state.mapId] || ARENA_MAPS.compound;
    titleEl.textContent = `🗺️ ${mInfo.name.toUpperCase()} — FULL TACTICAL MAP`;
  }

  // Background & tactical grid
  ctx.fillStyle = state.mapId === "desert" ? "#261f16" : state.mapId === "arctic" ? "#132230" : "#0a111e";
  ctx.fillRect(0, 0, W, W);
  ctx.strokeStyle = "rgba(0, 229, 255, 0.12)";
  ctx.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    const p = (W / 8) * i;
    ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, W); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(W, p); ctx.stroke();
  }

  // Arena perimeter & Central Helipad
  ctx.strokeStyle = "rgba(0, 229, 255, 0.45)";
  ctx.lineWidth = 2;
  ctx.strokeRect(toX(-ARENA_HALF), toZ(-ARENA_HALF), ARENA_HALF * 2 * pxScale, ARENA_HALF * 2 * pxScale);
  ctx.strokeStyle = "rgba(250, 204, 21, 0.35)";
  ctx.beginPath(); ctx.arc(toX(0), toZ(0), 5.2 * pxScale, 0, Math.PI * 2); ctx.stroke();

  // All Walls, Containers & Tactical Cover Colliders
  ctx.fillStyle = state.mapId === "desert" ? "rgba(215, 180, 125, 0.45)" : state.mapId === "arctic" ? "rgba(170, 210, 238, 0.42)" : "rgba(130, 158, 192, 0.42)";
  ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
  ctx.lineWidth = 1;
  for (let i = 0; i < arena.colliders.length; i++) {
    const c = arena.colliders[i];
    if (c.maxY < 0.7) continue;
    const rx = toX(c.minX), rz = toZ(c.minZ);
    const rw = (c.maxX - c.minX) * pxScale, rh = (c.maxZ - c.minZ) * pxScale;
    ctx.fillRect(rx, rz, rw, rh);
    ctx.strokeRect(rx, rz, rw, rh);
  }

  // Valorant Bomb Sites A & B if in Valorant mode
  if (state.mode === "valorant" && modeCtrl.valSites) {
    for (const s of modeCtrl.valSites) {
      const sx = toX(s.pos.x), sz = toZ(s.pos.z);
      ctx.fillStyle = "rgba(250, 204, 21, 0.22)";
      ctx.strokeStyle = "#facc15";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(sx, sz, 4.5 * pxScale, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.font = "bold 14px Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`SITE ${s.label}`, sx, sz + 5);
    }
    ctx.textAlign = "left";
  }

  // Explosive Barrels
  ctx.fillStyle = "#fb923c";
  for (const b of arena.explosiveBarrels) {
    if (b.exploded) continue;
    ctx.beginPath(); ctx.arc(toX(b.mesh.position.x), toZ(b.mesh.position.z), 3.2, 0, Math.PI * 2); ctx.fill();
  }

  // AI Units
  for (const e of enemies) {
    if (!e.alive) continue;
    ctx.fillStyle = e.team === "blue" ? "#38bdf8" : e.typeKey === "juggernaut" ? "#ff0044" : "#ff4d6d";
    ctx.beginPath();
    ctx.arc(toX(e.root.position.x), toZ(e.root.position.z), e.typeKey === "juggernaut" ? 6 : 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Remote Human Multiplayer Players
  for (const rp of mpClient.remotePlayers.values()) {
    ctx.fillStyle = rp.team === "blue" ? "#00f0ff" : "#fde047";
    ctx.beginPath(); ctx.arc(toX(rp.root.position.x), toZ(rp.root.position.z), 5, 0, Math.PI * 2); ctx.fill();
  }

  // Player Vision Cone & Arrow
  const px = toX(player.pos.x), pz = toZ(player.pos.z);
  const angle = -player.yaw - Math.PI / 2;
  ctx.fillStyle = "rgba(0, 229, 255, 0.24)";
  ctx.beginPath(); ctx.moveTo(px, pz); ctx.arc(px, pz, 34, angle - 0.55, angle + 0.55); ctx.closePath(); ctx.fill();
  ctx.save();
  ctx.translate(px, pz);
  ctx.rotate(-player.yaw);
  ctx.fillStyle = "#00f0ff";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -8); ctx.lineTo(5.5, 6); ctx.lineTo(0, 3); ctx.lineTo(-5.5, 6); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

// ============================================================
// LIVE TACTICAL MINIMAP RADAR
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

  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.alive) continue;
    ctx.fillStyle = e.team === "blue" ? "#38bdf8" : e.typeKey === "juggernaut" ? "#ff0044" : "#ff4d6d";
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
  for (const rp of mpClient.remotePlayers.values()) {
    ctx.fillStyle = rp.team === "blue" ? "#00f0ff" : "#fde047";
    ctx.beginPath();
    ctx.arc(
      (rp.root.position.x - player.pos.x) * scale,
      (rp.root.position.z - player.pos.z) * scale,
      4.2,
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = "#00f0ff";
  ctx.beginPath();
  ctx.moveTo(cx, cy - 6);
  ctx.lineTo(cx - 4.5, cy + 5);
  ctx.lineTo(cx + 4.5, cy + 5);
  ctx.closePath();
  ctx.fill();
}

// ============================================================
// PHASE TRANSITIONS & BUY MENU
// ============================================================
function startPlaying(shouldReset = false) {
  sound.init();
  if (shouldReset) resetGame();
  state.phase = "playing";
  els.menu.classList.remove("visible");
  els.pause.classList.remove("visible");
  els.gameover.classList.remove("visible");
  els.buyOverlay.classList.remove("visible");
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

function toggleBuyMenu() {
  if (state.mode !== "valorant") return;
  if (state.phase === "playing") {
    state.phase = "buymenu";
    mouseDownLeft = false;
    weaponSys.isAds = false;
    document.exitPointerLock?.();
    document.getElementById("val-buy-credits").textContent = `${modeCtrl.valCredits} CR`;
    els.buyOverlay.classList.add("visible");
  } else if (state.phase === "buymenu") {
    startPlaying(false);
  }
}

function returnToHub() {
  if (mpClient.inRoom) mpClient.leaveRoom();
  chatTyping = false;
  els.mpChatInput?.classList.add("hidden");
  state.phase = "menu";
  mouseDownLeft = false;
  weaponSys.isAds = false;
  document.exitPointerLock?.();
  els.hud.classList.add("hidden");
  els.pause.classList.remove("visible");
  els.gameover.classList.remove("visible");
  els.buyOverlay.classList.remove("visible");
  state.fullMapOpen = false;
  fullMapOverlay?.classList.add("hidden");
  hub.openHub();
}

function triggerMatchEnd(won = false, headline = "MATCH COMPLETE") {
  state.phase = "gameover";
  mouseDownLeft = false;
  weaponSys.isAds = false;
  document.exitPointerLock?.();
  els.hud.classList.add("hidden");
  els.gameover.classList.add("visible");

  const rewards = accountSys.recordMatchResult({
    mode: state.mode,
    won,
    score: state.score,
    kills: state.kills,
    deaths: state.deaths,
    headshots: state.headshots,
    shotsFired: state.shotsFired,
    shotsHit: state.shotsHit,
    wave: state.mode === "valorant" ? modeCtrl.valRound : state.wave,
    blocksMined: state.blocksMined,
    blocksPlaced: state.blocksPlaced,
    reactionsTriggered: state.reactionsTriggered,
    spikesPlanted: state.spikesPlanted,
  });

  const acc = state.shotsFired > 0 ? Math.round((state.shotsHit / state.shotsFired) * 100) : 0;
  document.getElementById("aar-badge").textContent = `${state.mode.toUpperCase()} · AFTER ACTION REPORT`;
  const titleEl = document.getElementById("aar-title");
  titleEl.textContent = headline;
  titleEl.style.color = won ? "#4ade80" : "#ff3b5c";

  const rewEl = document.getElementById("aar-rewards");
  if (rewards) {
    rewEl.innerHTML = `
      <span>+${rewards.xpGain} XP</span>
      <span>+${rewards.creditsGain} CREDITS</span>
      <span>+${rewards.primosGain} ✨ PRIMOGEMS</span>
      <span>${rewards.rpGain >= 0 ? "+" : ""}${rewards.rpGain} RP (${rewards.rank.icon} ${rewards.rank.name})</span>
    `;
  }

  document.getElementById("aar-score").textContent = state.score.toLocaleString();
  document.getElementById("aar-wave").textContent = state.mode === "valorant" ? modeCtrl.valRound : state.wave;
  document.getElementById("aar-kills").textContent = state.kills;
  document.getElementById("aar-hs").textContent = state.headshots;
  document.getElementById("aar-acc").textContent = `${acc}%`;
  document.getElementById("aar-best").textContent = (accountSys.currentUser?.modeBest?.[state.mode] || state.score).toLocaleString();
  syncHud();
}

// ============================================================
// UI & INPUT LISTENERS
// ============================================================
document.getElementById("btn-resume")?.addEventListener("click", () => startPlaying(false));
document.getElementById("btn-restart")?.addEventListener("click", () => startPlaying(true));
document.getElementById("btn-play-again")?.addEventListener("click", () => startPlaying(true));
document.getElementById("btn-back-hub")?.addEventListener("click", () => returnToHub());
document.getElementById("btn-aar-hub")?.addEventListener("click", () => returnToHub());
document.getElementById("btn-close-buy")?.addEventListener("click", () => startPlaying(false));

document.querySelectorAll(".buy-item").forEach((btn) => {
  btn.addEventListener("click", () => {
    const id = btn.dataset.buy;
    const prices = { armor_light: 400, armor_heavy: 700, med_full: 500, ammo_full: 350, ult_orb: 600 };
    const cost = prices[id] || 0;
    if (modeCtrl.valCredits < cost) return;
    modeCtrl.valCredits -= cost;
    if (id === "armor_light") state.armor = Math.min(100, state.armor + 50);
    else if (id === "armor_heavy") state.armor = 100;
    else if (id === "med_full") state.hp = 100;
    else if (id === "ammo_full") {
      weaponSys.refillAmmo();
      state.grenades = Math.min(5, state.grenades + 2);
    } else if (id === "ult_orb") {
      modeCtrl.ultPoints = Math.min(modeCtrl.ultMax, modeCtrl.ultPoints + 2);
    }
    sound.playPickup();
    document.getElementById("val-buy-credits").textContent = `${modeCtrl.valCredits} CR`;
    syncHud();
  });
});

document.querySelectorAll(".map-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".map-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.mapId = btn.dataset.map;
    arena.setMapTheme(state.mapId);
  });
});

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
  if (!sA || !sB) return;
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
    // In Minecraft Mode, Right-Click places the selected 3D Voxel Block!
    if (state.mode === "minecraft" && voxelSys.lastPlacementTarget) {
      const { x, y, z } = voxelSys.lastPlacementTarget;
      const placed = voxelSys.placeBlockAt(x, y, z, voxelSys.selectedBlock.id, false);
      if (placed) {
        state.blocksPlaced++;
        state.score += 15;
        if (mpClient.inRoom) mpClient.sendVoxel("place", x, y, z, voxelSys.selectedBlock.id);
        sound.playLandThud();
        syncHud();
      }
    } else {
      weaponSys.isAds = true;
    }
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
  if (chatTyping) {
    if (e.code === "Enter") {
      const txt = els.mpChatInput.value.trim();
      if (txt) mpClient.sendChat(txt);
      els.mpChatInput.value = "";
      els.mpChatInput.classList.add("hidden");
      chatTyping = false;
      canvas.requestPointerLock?.();
    } else if (e.code === "Escape") {
      els.mpChatInput.value = "";
      els.mpChatInput.classList.add("hidden");
      chatTyping = false;
    }
    return;
  }

  if (e.code === "Tab" && state.phase === "playing") e.preventDefault();
  keys[e.code] = true;

  if (e.code === "KeyT" && state.phase === "playing" && mpClient.inRoom) {
    e.preventDefault();
    chatTyping = true;
    document.exitPointerLock?.();
    els.mpChatInput.classList.remove("hidden");
    els.mpChatInput.focus();
    return;
  }

  if (e.code === "KeyB" && (state.phase === "playing" || state.phase === "buymenu")) {
    toggleBuyMenu();
    return;
  }
  if (state.phase !== "playing") return;

  if (e.code === "KeyM") {
    state.fullMapOpen = !state.fullMapOpen;
    fullMapOverlay?.classList.toggle("hidden", !state.fullMapOpen);
    if (state.fullMapOpen) drawFullTacticalMap();
    return;
  }

  if (e.code === "Digit1") weaponSys.selectWeapon(0);
  else if (e.code === "Digit2") weaponSys.selectWeapon(1);
  else if (e.code === "Digit3") weaponSys.selectWeapon(2);
  else if (e.code === "Digit4") weaponSys.selectWeapon(3);
  else if (state.mode === "minecraft" && e.code === "Digit5") voxelSys.selectBlock(0);
  else if (state.mode === "minecraft" && e.code === "Digit6") voxelSys.selectBlock(1);
  else if (state.mode === "minecraft" && e.code === "Digit7") voxelSys.selectBlock(2);
  else if (state.mode === "minecraft" && e.code === "Digit8") voxelSys.selectBlock(3);
  else if (state.mode === "minecraft" && e.code === "Digit9") voxelSys.selectBlock(4);
  else if (state.mode === "minecraft" && e.code === "Digit0") voxelSys.selectBlock(5);
  else if (state.mode === "minecraft" && e.code === "KeyV") {
    voxelSys.creativeFly = !voxelSys.creativeFly;
    showBanner(voxelSys.creativeFly ? "🕊️ CREATIVE FLIGHT & UNLIMITED BLOCKS ON" : "⚔️ SURVIVAL MODE ACTIVE", 1.8);
  } else if (e.code === "KeyR") weaponSys.startReload(() => sound.playReload());
  else if (e.code === "KeyG" && state.grenades > 0) {
    state.grenades--;
    _vFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _vShellOrigin.copy(camera.position).addScaledVector(_vFwd, 0.7);
    fx.throwGrenade(_vShellOrigin, _vFwd);
    syncHud();
  } else if (["KeyQ", "KeyE", "KeyX", "KeyF"].includes(e.code)) {
    triggerAbilityKey(e.code);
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
// MAIN GAME LOOP
// ============================================================
let prevTime = performance.now();
let menuRenderAccum = 0;
let radarAccum = 0;
let fpsFrames = 0;
let fpsAccum = 0;

function onUnitFire(shooter, dist, target) {
  sound.playEnemyShot(dist);
  shooter.getMuzzleWorldPos(_vEnemyMuzzle);

  if (target.isPlayer) {
    const accuracy = Math.max(0.16, 0.48 - dist * 0.008);
    const hitPlayer = Math.random() < accuracy;
    const spread = hitPlayer ? 0.3 : 2.2;
    _vEnemyTarget.set(
      camera.position.x + (Math.random() - 0.5) * spread,
      camera.position.y + (Math.random() - 0.5) * 0.6,
      camera.position.z + (Math.random() - 0.5) * spread,
    );
    if (!shooter.def.meleeOnly) fx.spawnTracer(_vEnemyMuzzle, _vEnemyTarget, true);
    if (hitPlayer) damagePlayer(shooter.damage, shooter.root.position);
  } else if (target.unit?.alive) {
    // AI vs AI combat (TDM Blue vs Red & FFA Rivals!)
    _vEnemyTarget.set(target.pos.x, target.pos.y + 1.35, target.pos.z);
    fx.spawnTracer(_vEnemyMuzzle, _vEnemyTarget, shooter.team !== "blue");
    if (Math.random() < 0.45) {
      if (target.unit.takeDamage(shooter.damage)) {
        onEnemyKilled(target.unit, shooter.displayName, false, shooter);
      }
    }
  }
}

function onCreeperExplode(creeper) {
  const pos = creeper.root.position.clone().add(new THREE.Vector3(0, 1, 0));
  fx.spawnExplosion(pos, 7.0);
  detonateAt(pos, 7.0, 95, "CREEPER BLAST", true);
  showBanner("💥 HISS... CREEPER EXPLODED!", 1.5);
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
  detonateAt(pos, rad, dmg, "FRAG GRENADE", state.mode === "minecraft");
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
      if (arena.dustPoints) arena.dustPoints.rotation.y += 0.0008;
      renderer.render(scene, camera);
    }
    return;
  }

  if (state.phase !== "playing") return;

  // Hardware-Adaptive Performance Governor + Live Telemetry (FPS / ms / DRS / Ping)
  if (perfGov.tick(rawDt)) {
    const t = perfGov.getTelemetrySummary();
    els.fps.textContent = `FPS: ${t.fps} (${t.frameMs}ms)`;
    els.fps.style.color = t.fps >= 55 ? "#4ade80" : t.fps >= 35 ? "#facc15" : "#ff4d6d";
    if (els.hwStat) {
      const pingPart = mpClient.inRoom ? ` · PING ${mpClient.pingMs}ms` : "";
      const memPart = t.heapMb ? ` · ${t.heapMb}MB` : "";
      els.hwStat.textContent = `${t.preset} · DRS ${t.dprPct}% · ${t.drawCalls} DC${memPart}${pingPart}`;
    }
  }

  // Sync Multiplayer 20Hz position & interpolate remote players
  mpClient.update(dt, player.pos, player.yaw, player.pitch, weaponSys.currentIndex, state.hp, player.crouching);

  // Handle TDM/FFA Respawn timer
  if (modeCtrl.respawnTimer > 0) {
    modeCtrl.respawnTimer -= dt;
    if (modeCtrl.respawnTimer <= 0) {
      modeCtrl.respawnTimer = 0;
      state.hp = 100;
      state.armor = 100;
      player.pos.copy(pickSpawnPoint(false));
      player.pos.y = 0;
      showBanner("⚡ RESPAWNED — BACK IN ACTION!", 1.3);
    }
  } else {
    if (mouseDownLeft && weaponSys.current.def.auto) fireWeapon();
    const { isMoving, isSprinting, strafeInput } = updatePlayer(dt);
    weaponSys.update(dt, isMoving, isSprinting, null, strafeInput);
  }

  if (arena.dustPoints) {
    arena.dustPoints.rotation.y += dt * 0.016;
    arena.dustPoints.position.y = Math.sin(now * 0.0005) * 0.35;
  }

  // Minecraft Day/Night atmosphere + Placement Preview
  if (state.mode === "minecraft") {
    state.mcTimeOfDay += dt * 0.06;
    const sunElev = Math.sin(state.mcTimeOfDay);
    arena.sun.intensity = 1.15 + Math.max(0, sunElev) * 1.15;
    voxelSys.updatePreview(camera, raycaster, player.pos);
  }

  // Mode Controller tick (Smokes, Spike Detonation, Genshin Chests)
  modeCtrl.update(
    dt,
    player.pos,
    (detPos) => {
      // Valorant Spike Detonated -> Blue wins round!
      fx.spawnExplosion(detPos, 16);
      detonateAt(detPos, 16, 400, "SPIKE DETONATION", false);
      modeCtrl.valScoreBlue++;
      modeCtrl.valCredits += 700;
      if (modeCtrl.valScoreBlue >= 5) {
        triggerMatchEnd(true, "⚡ VALORANT VICTORY (5 ROUNDS)!");
      } else {
        modeCtrl.valRound++;
        modeCtrl.resetValorantRound();
        for (const e of enemies) e.dispose(scene);
        enemies = [];
        queueWave(modeCtrl.valRound);
      }
    },
    (chestPos) => {
      sound.playPickup();
      state.score += 300;
      modeCtrl.ultPoints = Math.min(100, modeCtrl.ultPoints + 35);
      if (accountSys.currentUser) {
        accountSys.currentUser.primogems += 40;
      }
      spawnFloatingText(chestPos, "+40 ✨ PRIMOGEMS!", "#facc15", true);
      showBanner("✨ ELEMENTAL CHEST OPENED (+40 PRIMOGEMS!)", 1.8);
    },
  );

  // Spawners (respect hardware CPU/RAM maxEnemies cap & Multiplayer fillBots flag!)
  const botsAllowed = !mpClient.inRoom || mpClient.fillBots;
  const maxActiveBots = perfGov.config.maxEnemies || 7;
  if (!botsAllowed) {
    // Pure Human PvP Multiplayer room (no AI bots)
  } else if (state.mode === "tdm" || state.mode === "ffa") {
    populateDeathmatchBots();
  } else if (state.pendingSpawns.length > 0) {
    state.spawnTimer -= dt;
    let aliveNow = 0;
    for (let i = 0; i < enemies.length; i++) if (enemies[i].alive) aliveNow++;
    if (state.spawnTimer <= 0 && aliveNow < maxActiveBots) {
      const nextType = state.pendingSpawns.shift();
      spawnUnit(nextType, "red");
      state.spawnTimer = Math.max(0.75, 2.0 - state.wave * 0.1);
    }
  } else {
    let anyHostile = false;
    for (let i = 0; i < enemies.length; i++) {
      if (enemies[i].alive && enemies[i].team !== "blue") {
        anyHostile = true;
        break;
      }
    }
    if (!anyHostile) {
      state.waveDelayTimer += dt;
      if (state.waveDelayTimer >= 2.6) {
        state.waveDelayTimer = 0;
        if (state.mode === "valorant") {
          modeCtrl.valScoreBlue++;
          modeCtrl.valCredits += 650;
          if (modeCtrl.valScoreBlue >= 5) {
            triggerMatchEnd(true, "⚡ VALORANT VICTORY (5 ROUNDS)!");
          } else {
            modeCtrl.valRound++;
            modeCtrl.resetValorantRound();
            state.hp = 100;
            weaponSys.refillAmmo();
            queueWave(modeCtrl.valRound);
          }
        } else {
          state.grenades = Math.min(5, state.grenades + 1);
          state.armor = Math.min(state.maxArmor, state.armor + 25);
          weaponSys.refillAmmo();
          queueWave(state.wave + 1);
        }
      }
    }
  }

  // Update All AI Units (Allies + Hostiles + FFA Rivals + MC Mobs)
  const unitOpts = {
    playerAlive: modeCtrl.respawnTimer <= 0,
    allUnits: state.mode === "tdm" || state.mode === "ffa" ? enemies : null,
    smokeZones: modeCtrl.smokeZones.length > 0 ? modeCtrl.smokeZones : null,
    onCreeperExplode,
  };
  for (let i = enemies.length - 1; i >= 0; i--) {
    const unit = enemies[i];
    const keep = unit.update(dt, player.pos, camera.position, arena.colliders, hasLineOfSight, onUnitFire, unitOpts);
    if (!keep) {
      unit.dispose(scene);
      enemies.splice(i, 1);
    }
  }

  fx.update(dt, arena.colliders, player.pos, onGrenadeExplode, onPickupCollect);

  // Timers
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

  radarAccum += dt;
  if (radarAccum >= (perfGov.config.radarInterval || 0.08)) {
    radarAccum = 0;
    drawRadar();
    if (state.fullMapOpen) drawFullTacticalMap();
    updateTabScoreboard();
  }

  syncHud();
  renderer.render(scene, camera);
}

requestAnimationFrame(animate);
