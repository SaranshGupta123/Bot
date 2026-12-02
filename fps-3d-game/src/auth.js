// ============================================================================
// SHADOW PROTOCOL: OMNIVERSE — AUTH, 6-DIGIT OTP, PERSISTENT PROFILES & GACHA
// ============================================================================

const ACCOUNTS_KEY = "shadow_omniverse_accounts_v2";
const SESSION_KEY = "shadow_omniverse_session_v2";
const CLOUD_TOKEN_KEY = "battamizdill_cloud_token_v1";
const CLOUD_API_KEY = "battamizdill_cloud_api_v1";
const DEFAULT_CLOUD_API = "https://battamizdill.com";
const OTP_TTL_MS = 180_000;

export function getCloudApiBase() {
  const override = localStorage.getItem(CLOUD_API_KEY);
  if (override && /^https?:\/\//i.test(override.trim())) {
    return override.trim().replace(/\/+$/, "");
  }
  const h = window.location.hostname || "";
  const isLocal = !h || h === "localhost" || h === "127.0.0.1" || window.location.protocol === "file:";
  return isLocal ? DEFAULT_CLOUD_API : window.location.origin.replace(/\/+$/, "");
}

export function setCloudApiBase(url) {
  const clean = String(url || "").trim().replace(/\/+$/, "");
  if (!clean || clean === DEFAULT_CLOUD_API) localStorage.removeItem(CLOUD_API_KEY);
  else localStorage.setItem(CLOUD_API_KEY, clean);
}

async function cloudFetch(action, { method = "GET", body = null, token = null, timeoutMs = 9000 } = {}) {
  const base = getCloudApiBase();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const headers = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  const auth = token || localStorage.getItem(CLOUD_TOKEN_KEY) || "";
  if (auth) headers.Authorization = `Bearer ${auth}`;
  try {
    const res = await fetch(`${base}/api/game/${action}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok || data.ok === false) {
      throw new Error(data.error || `Backend error (${res.status})`);
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError" || err instanceof TypeError) {
      throw new Error(`Internet connection required — cannot reach ${base}`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const RANK_TIERS = [
  { name: "IRON", minRp: 0, color: "#9ca3af", icon: "🪨" },
  { name: "BRONZE", minRp: 300, color: "#cd7f32", icon: "🥉" },
  { name: "SILVER", minRp: 700, color: "#cbd5e1", icon: "🥈" },
  { name: "GOLD", minRp: 1200, color: "#facc15", icon: "🥇" },
  { name: "PLATINUM", minRp: 1900, color: "#38bdf8", icon: "💎" },
  { name: "DIAMOND", minRp: 2800, color: "#a855f7", icon: "💠" },
  { name: "IMMORTAL", minRp: 4000, color: "#ff1e4b", icon: "🔥" },
  { name: "RADIANT", minRp: 5500, color: "#fef08a", icon: "👑" },
];

export const WEAPON_SKINS = [
  { id: "tactical", name: "Spec-Ops Matte", rarity: "Common", price: 0, primary: 0x222730, accent: 0x3b4454, emissive: 0x000000, hex: "#475569" },
  { id: "cyberneon", name: "Cyber Neon Pulse", rarity: "Rare", price: 450, primary: 0x10182b, accent: 0x00e5ff, emissive: 0x003344, hex: "#00e5ff" },
  { id: "crimson", name: "Crimson Reaver", rarity: "Rare", price: 550, primary: 0x220c14, accent: 0xff1e4b, emissive: 0x3a0511, hex: "#ff1e4b" },
  { id: "frostbite", name: "Cryo Obsidian", rarity: "Epic", price: 900, primary: 0x0f1f2e, accent: 0x7dd3fc, emissive: 0x0c344c, hex: "#7dd3fc" },
  { id: "dragonflame", name: "Elderflame Pyro", rarity: "Legendary", price: 1400, primary: 0x2b1208, accent: 0xff6b21, emissive: 0x4d1804, hex: "#ff6b21" },
  { id: "celestial", name: "Celestial Sovereign", rarity: "5★ Mythic", price: 2200, primary: 0x1f192d, accent: 0xfacc15, emissive: 0x3f2e06, hex: "#facc15" },
];

export const ELEMENTS = [
  { id: "pyro", name: "PYRO", icon: "🔥", color: "#ff5722", hexNum: 0xff5722, skill: "Blazing Nova", burst: "Solar Cataclysm", desc: "High burst damage · Melt (2x) & Vaporize (1.8x)" },
  { id: "hydro", name: "HYDRO", icon: "💧", color: "#00b4ff", hexNum: 0x00b4ff, skill: "Tidal Surge", burst: "Abyssal Monsoon", desc: "Healing pulse + Freeze & Vaporize enabler" },
  { id: "electro", name: "ELECTRO", icon: "⚡", color: "#b366ff", hexNum: 0xb366ff, skill: "Arc Lightning", burst: "Stormbreaker", desc: "Fast energy recharge · Overloaded explosions" },
  { id: "cryo", name: "CRYO", icon: "❄️", color: "#7dd3fc", hexNum: 0x7dd3fc, skill: "Frost Lance", burst: "Absolute Zero", desc: "Freezes enemies solid · Superconduct shred" },
  { id: "anemo", name: "ANEMO", icon: "🌪️", color: "#34d399", hexNum: 0x34d399, skill: "Gale Vortex", burst: "Tempest Eye", desc: "High speed + Swirl spreads elemental AoE" },
];

export const VALORANT_AGENTS = [
  { id: "jett", name: "JETT-X", role: "Duelist", color: "#38bdf8", qName: "Flash Bang", eName: "Cloudburst Smoke", xName: "Bladestorm Overdrive" },
  { id: "phoenix", name: "PYRO-V", role: "Duelist", color: "#ff6b21", qName: "Curveball Flash", eName: "Blaze Smoke", xName: "Run It Back Overdrive" },
  { id: "omen", name: "PHANTOM", role: "Controller", color: "#a855f7", qName: "Paranoia Blind", eName: "Dark Cover Smoke", xName: "Shadow Overdrive" },
  { id: "sova", name: "RECON-7", role: "Initiator", color: "#22c55e", qName: "Shock Recon", eName: "Tactical Smoke", xName: "Hunter's Fury" },
];

export const MISSION_DEFS = [
  { id: "m_kills_10", title: "First Blood Squad", desc: "Eliminate 10 hostiles across any mode", stat: "kills", target: 10, rewardCredits: 250, rewardPrimos: 160 },
  { id: "m_hs_5", title: "Precision Sharpshooter", desc: "Land 5 headshots", stat: "headshots", target: 5, rewardCredits: 300, rewardPrimos: 160 },
  { id: "m_react_5", title: "Elemental Archon", desc: "Trigger 5 Genshin Elemental Reactions", stat: "reactionsTriggered", target: 5, rewardCredits: 350, rewardPrimos: 320 },
  { id: "m_blocks_15", title: "Master Voxel Builder", desc: "Mine or place 15 Minecraft blocks", stat: "blocksTotal", target: 15, rewardCredits: 300, rewardPrimos: 240 },
  { id: "m_spike_1", title: "Radiant Tactician", desc: "Plant a Spike or win a Valorant round", stat: "spikesPlanted", target: 1, rewardCredits: 400, rewardPrimos: 240 },
  { id: "m_matches_3", title: "Omniverse Veteran", desc: "Complete 3 matches in any mode", stat: "matches", target: 3, rewardCredits: 450, rewardPrimos: 320 },
  { id: "m_kills_50", title: "Apex Predator", desc: "Reach 50 total career eliminations", stat: "kills", target: 50, rewardCredits: 800, rewardPrimos: 480 },
];

export const WISH_POOL = [
  { id: "celestial", kind: "skin", name: "5★ Celestial Sovereign Skin", rarity: 5, color: "#facc15" },
  { id: "dragonflame", kind: "skin", name: "5★ Elderflame Pyro Skin", rarity: 5, color: "#ff6b21" },
  { id: "frostbite", kind: "skin", name: "4★ Cryo Obsidian Skin", rarity: 4, color: "#7dd3fc" },
  { id: "crimson", kind: "skin", name: "4★ Crimson Reaver Skin", rarity: 4, color: "#ff1e4b" },
  { id: "cyberneon", kind: "skin", name: "4★ Cyber Neon Skin", rarity: 4, color: "#00e5ff" },
  { id: "title_archon", kind: "title", name: "4★ Title: Elemental Archon", rarity: 4, color: "#c084fc" },
  { id: "title_radiant", kind: "title", name: "5★ Title: Radiant Overlord", rarity: 5, color: "#fde047" },
  { id: "credits_350", kind: "credits", name: "3★ Tactical Supply (+350 Credits)", amount: 350, rarity: 3, color: "#38bdf8" },
  { id: "credits_600", kind: "credits", name: "4★ Vault Drop (+600 Credits)", amount: 600, rarity: 4, color: "#a855f7" },
  { id: "rp_150", kind: "rp", name: "3★ Rank Boost (+150 RP)", amount: 150, rarity: 3, color: "#4ade80" },
];

export function getRankForRp(rp = 0) {
  let current = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (rp >= tier.minRp) current = tier;
  }
  return current;
}

// Fast WebCrypto SHA-256 with pure-JS deterministic fallback for non-secure origins
async function sha256Hex(str) {
  try {
    if (globalThis.crypto?.subtle) {
      const buf = new TextEncoder().encode(str);
      const digest = await globalThis.crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
    }
  } catch { }
  // Fallback FNV-1a double-mix hash
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 0x01000193);
    h2 = Math.imul(h2 ^ (ch + i), 0x85ebca6b);
  }
  return (h1 >>> 0).toString(16).padStart(8, "0") + (h2 >>> 0).toString(16).padStart(8, "0");
}

function makeSalt() {
  const arr = new Uint8Array(8);
  if (globalThis.crypto?.getRandomValues) {
    globalThis.crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < 8; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

function generateSixDigitOtp() {
  if (globalThis.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    globalThis.crypto.getRandomValues(arr);
    return String(100000 + (arr[0] % 900000));
  }
  return String(100000 + Math.floor(Math.random() * 900000));
}

function createDefaultProfile(username, email, passwordHash, salt, isGuest = false) {
  return {
    id: `usr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    username,
    email: email.toLowerCase(),
    passwordHash,
    salt,
    isGuest,
    verified: !isGuest,
    title: isGuest ? "Recruit Guest" : "Shadow Operative",
    avatarEmoji: isGuest ? "🎯" : "⚡",
    createdAt: new Date().toISOString(),
    passwordUpdatedAt: new Date().toISOString(),
    level: 1,
    xp: 0,
    rankPoints: 120,
    credits: 600,
    primogems: 480, // Start with 3 Genshin Wishes!
    wishPity: 0,
    equippedSkin: "tactical",
    unlockedSkins: ["tactical"],
    unlockedTitles: ["Shadow Operative"],
    selectedElement: "pyro",
    selectedAgent: "jett",
    crosshair: { color: "#00f0ff", size: 1, dot: true },
    claimedMissions: [],
    stats: {
      kills: 0,
      deaths: 0,
      headshots: 0,
      shotsFired: 0,
      shotsHit: 0,
      wins: 0,
      matches: 0,
      bestWave: 0,
      blocksMined: 0,
      blocksPlaced: 0,
      reactionsTriggered: 0,
      spikesPlanted: 0,
    },
    modeBest: {
      survival: 0,
      valorant: 0,
      genshin: 0,
      tdm: 0,
      ffa: 0,
      minecraft: 0,
    },
    history: [],
  };
}

export class AccountSystem {
  constructor() {
    this.accounts = this._loadAccounts();
    this.currentUserId = null;
    this.cloudUser = null;
    this.cloudLeaderboard = [];
    this.online = false;
    this.pendingOtps = new Map();
    this.onOtpGenerated = null;
  }

  _loadAccounts() {
    try {
      const raw = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch {
      return {};
    }
  }

  _saveAccounts() {
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(this.accounts));
    } catch { }
  }

  _hydrateFromCloud(cloudUser) {
    this.cloudUser = cloudUser;
    const sp = cloudUser.games?.["shadow-protocol"] || {};
    const prog = cloudUser.progression || {};
    const base = createDefaultProfile(cloudUser.username, cloudUser.email, "", "", false);
    const merged = {
      ...base,
      ...sp,
      id: cloudUser.id,
      username: cloudUser.username,
      email: cloudUser.email,
      isGuest: false,
      title: cloudUser.title || sp.title || "Cloud Operative",
      avatarEmoji: cloudUser.avatarEmoji || "⚡",
      level: prog.level || sp.level || 1,
      xp: prog.xp ?? sp.xp ?? 0,
      xpToNext: prog.xpToNext || 250,
      rankPoints: prog.rankPoints ?? sp.rankPoints ?? 120,
      battlePassTier: prog.battlePassTier || 1,
      battlePassXp: prog.battlePassXp || 0,
      credits: prog.credits ?? sp.credits ?? 600,
      primogems: prog.primogems ?? sp.primogems ?? 480,
      stats: { ...base.stats, ...(sp.stats || {}) },
      modeBest: { ...base.modeBest, ...(sp.modeBest || {}) },
      crosshair: { ...base.crosshair, ...(sp.crosshair || {}) },
      unlockedSkins: Array.isArray(sp.unlockedSkins) ? sp.unlockedSkins : ["tactical"],
      unlockedTitles: Array.isArray(sp.unlockedTitles) ? sp.unlockedTitles : ["Cloud Operative"],
      claimedMissions: Array.isArray(sp.claimedMissions) ? sp.claimedMissions : [],
      history: Array.isArray(sp.history) ? sp.history : [],
    };
    this.accounts[merged.id] = merged;
    this.currentUserId = merged.id;
    this._saveAccounts();
    return merged;
  }

  async _pushCloudSync(progressionDelta = {}) {
    const acc = this.currentUser;
    if (!acc || !localStorage.getItem(CLOUD_TOKEN_KEY)) return null;
    try {
      const payload = {
        level: acc.level,
        xp: acc.xp,
        rankPoints: acc.rankPoints,
        credits: acc.credits,
        primogems: acc.primogems,
        wishPity: acc.wishPity || 0,
        equippedSkin: acc.equippedSkin,
        unlockedSkins: acc.unlockedSkins,
        unlockedTitles: acc.unlockedTitles,
        selectedElement: acc.selectedElement,
        selectedAgent: acc.selectedAgent,
        crosshair: acc.crosshair,
        claimedMissions: acc.claimedMissions,
        stats: acc.stats,
        modeBest: acc.modeBest,
        history: acc.history,
      };
      const res = await cloudFetch("save", {
        method: "POST",
        body: { gameId: "shadow-protocol", gameData: payload, progressionDelta },
      });
      if (res.user) this._hydrateFromCloud(res.user);
      return res;
    } catch {
      return null;
    }
  }

  async checkOnlineAndRestoreSession() {
    const health = await cloudFetch("health");
    this.online = Boolean(health.ok);
    const token = localStorage.getItem(CLOUD_TOKEN_KEY);
    if (token) {
      try {
        const prof = await cloudFetch("profile", { token });
        if (prof.user) {
          this._hydrateFromCloud(prof.user);
          await this.fetchGlobalLeaderboard().catch(() => {});
          return { online: true, restored: true, user: this.currentUser, storage: health.storage };
        }
      } catch {
        localStorage.removeItem(CLOUD_TOKEN_KEY);
      }
    }
    return { online: true, restored: false, user: null, storage: health.storage };
  }

  async fetchGlobalLeaderboard() {
    const res = await cloudFetch("leaderboard");
    if (Array.isArray(res.leaderboard)) {
      this.cloudLeaderboard = res.leaderboard;
    }
    return this.cloudLeaderboard;
  }

  get currentUser() {
    return this.currentUserId ? this.accounts[this.currentUserId] || null : null;
  }

  findByEmailOrUsername(identifier) {
    const clean = String(identifier || "").trim().toLowerCase();
    return Object.values(this.accounts).find(
      (a) => a.email.toLowerCase() === clean || a.username.toLowerCase() === clean,
    );
  }

  // ==================== 6-DIGIT CLOUD OTP ENGINE ====================
  async requestOtp(purpose, targetEmailOrUser) {
    const keyTarget = String(targetEmailOrUser || "").trim().toLowerCase();
    if (!keyTarget) throw new Error("Enter your email or username first.");
    const backendPurpose = purpose === "changepass" ? "reset" : purpose;
    const res = await cloudFetch("otp", {
      method: "POST",
      body: { purpose: backendPurpose, target: keyTarget },
    });
    if (typeof this.onOtpGenerated === "function") {
      this.onOtpGenerated({ purpose, target: keyTarget, code: res.code, expiresAt: res.expiresAt });
    }
    return { code: res.code, expiresAt: res.expiresAt };
  }

  // ==================== CLOUD SIGN UP / LOGIN / PASSWORD ====================
  async signUp({ username, email, password, otpCode }) {
    const res = await cloudFetch("register", {
      method: "POST",
      body: { username, email, password, otpCode },
    });
    localStorage.setItem(CLOUD_TOKEN_KEY, res.token);
    localStorage.setItem(SESSION_KEY, res.user.id);
    const merged = this._hydrateFromCloud(res.user);
    this.fetchGlobalLeaderboard().catch(() => {});
    return merged;
  }

  async login({ identifier, password }) {
    const res = await cloudFetch("login", {
      method: "POST",
      body: { identifier, password },
    });
    localStorage.setItem(CLOUD_TOKEN_KEY, res.token);
    localStorage.setItem(SESSION_KEY, res.user.id);
    const merged = this._hydrateFromCloud(res.user);
    this.fetchGlobalLeaderboard().catch(() => {});
    return merged;
  }

  async changePassword({ newPassword, otpCode }) {
    const acc = this.currentUser;
    if (!acc) throw new Error("Sign in first.");
    await cloudFetch("reset-password", {
      method: "POST",
      body: { identifier: acc.email, otpCode, newPassword },
    });
    return true;
  }

  async resetPasswordWithOtp({ identifier, otpCode, newPassword }) {
    await cloudFetch("reset-password", {
      method: "POST",
      body: { identifier, otpCode, newPassword },
    });
    return true;
  }

  logout() {
    this.currentUserId = null;
    this.cloudUser = null;
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem(CLOUD_TOKEN_KEY);
  }

  // ==================== PROFILE UPDATES, SKINS, MISSIONS, GACHA ====================
  updatePreferences(patch) {
    const acc = this.currentUser;
    if (!acc) return;
    if (patch.title) acc.title = String(patch.title).slice(0, 28);
    if (patch.avatarEmoji) acc.avatarEmoji = String(patch.avatarEmoji).slice(0, 4);
    if (patch.selectedElement) acc.selectedElement = patch.selectedElement;
    if (patch.selectedAgent) acc.selectedAgent = patch.selectedAgent;
    if (patch.equippedSkin && acc.unlockedSkins.includes(patch.equippedSkin)) {
      acc.equippedSkin = patch.equippedSkin;
    }
    if (patch.crosshair) {
      acc.crosshair = { ...acc.crosshair, ...patch.crosshair };
    }
    this._saveAccounts();
    this._pushCloudSync({});
  }

  buySkin(skinId) {
    const acc = this.currentUser;
    if (!acc) throw new Error("Sign in first.");
    const skin = WEAPON_SKINS.find((s) => s.id === skinId);
    if (!skin) throw new Error("Skin not found.");
    if (acc.unlockedSkins.includes(skinId)) {
      acc.equippedSkin = skinId;
      this._saveAccounts();
      this._pushCloudSync({});
      return { action: "equipped", skin };
    }
    if (acc.credits < skin.price) {
      throw new Error(`Need ${skin.price} Credits (you have ${acc.credits}).`);
    }
    acc.credits -= skin.price;
    acc.unlockedSkins.push(skinId);
    acc.equippedSkin = skinId;
    this._saveAccounts();
    this._pushCloudSync({ creditsDelta: -skin.price });
    return { action: "purchased", skin };
  }

  rollGenshinWish() {
    const acc = this.currentUser;
    if (!acc) throw new Error("Sign in first.");
    const COST = 160;
    if (acc.primogems < COST) {
      throw new Error(`Need ${COST} Primogems per Wish (you have ${acc.primogems}). Play Genshin Mode or claim Missions!`);
    }
    acc.primogems -= COST;
    acc.wishPity = (acc.wishPity || 0) + 1;

    // Guaranteed 5★ at 10 pity, or 15% chance; 4★ at 45%; 3★ otherwise
    let targetRarity = 3;
    if (acc.wishPity >= 10 || Math.random() < 0.15) {
      targetRarity = 5;
      acc.wishPity = 0;
    } else if (Math.random() < 0.45) {
      targetRarity = 4;
    }

    const candidates = WISH_POOL.filter((item) => item.rarity === targetRarity);
    const drop = candidates[Math.floor(Math.random() * candidates.length)] || WISH_POOL[0];
    let duplicateBonus = 0;

    if (drop.kind === "skin") {
      if (!acc.unlockedSkins.includes(drop.id)) {
        acc.unlockedSkins.push(drop.id);
      } else {
        duplicateBonus = drop.rarity === 5 ? 500 : 250;
        acc.credits += duplicateBonus;
      }
    } else if (drop.kind === "title") {
      const titleName = drop.name.replace(/^[345]★ Title:\s*/i, "");
      if (!acc.unlockedTitles.includes(titleName)) acc.unlockedTitles.push(titleName);
      acc.title = titleName;
    } else if (drop.kind === "credits") {
      acc.credits += drop.amount;
    } else if (drop.kind === "rp") {
      acc.rankPoints += drop.amount;
    }

    this._saveAccounts();
    this._pushCloudSync({
      primosDelta: -COST,
      creditsDelta: (drop.kind === "credits" ? drop.amount : 0) + duplicateBonus,
      rpDelta: drop.kind === "rp" ? drop.amount : 0,
      xpGain: 40,
    });
    return { drop, duplicateBonus, pity: acc.wishPity };
  }

  getMissionProgress(mission) {
    const s = this.currentUser?.stats;
    if (!s) return 0;
    if (mission.stat === "blocksTotal") return (s.blocksMined || 0) + (s.blocksPlaced || 0);
    return s[mission.stat] || 0;
  }

  claimMission(missionId) {
    const acc = this.currentUser;
    if (!acc) throw new Error("Sign in first.");
    const m = MISSION_DEFS.find((x) => x.id === missionId);
    if (!m) throw new Error("Mission not found.");
    if (acc.claimedMissions.includes(missionId)) throw new Error("Already claimed.");
    if (this.getMissionProgress(m) < m.target) throw new Error("Mission not completed yet.");

    acc.claimedMissions.push(missionId);
    acc.credits += m.rewardCredits;
    acc.primogems += m.rewardPrimos;
    this._saveAccounts();
    this._pushCloudSync({ creditsDelta: m.rewardCredits, primosDelta: m.rewardPrimos, xpGain: 120 });
    return m;
  }

  recordMatchResult(summary) {
    const acc = this.currentUser;
    if (!acc) return null;

    const {
      mode = "survival",
      won = false,
      score = 0,
      kills = 0,
      deaths = 0,
      headshots = 0,
      shotsFired = 0,
      shotsHit = 0,
      wave = 1,
      blocksMined = 0,
      blocksPlaced = 0,
      reactionsTriggered = 0,
      spikesPlanted = 0,
    } = summary;

    acc.stats.kills += kills;
    acc.stats.deaths += deaths;
    acc.stats.headshots += headshots;
    acc.stats.shotsFired += shotsFired;
    acc.stats.shotsHit += shotsHit;
    acc.stats.matches += 1;
    if (won) acc.stats.wins += 1;
    if (wave > acc.stats.bestWave) acc.stats.bestWave = wave;
    acc.stats.blocksMined += blocksMined;
    acc.stats.blocksPlaced += blocksPlaced;
    acc.stats.reactionsTriggered += reactionsTriggered;
    acc.stats.spikesPlanted += spikesPlanted;

    if (score > (acc.modeBest[mode] || 0)) {
      acc.modeBest[mode] = score;
    }

    // Rewards & Progression
    const xpGain = Math.max(40, Math.round(score * 0.14 + kills * 22 + (won ? 200 : 40)));
    const creditsGain = Math.max(35, Math.round(kills * 18 + headshots * 15 + (won ? 180 : 30) + blocksPlaced * 4));
    const primosGain = Math.max(
      20,
      Math.round(reactionsTriggered * 20 + kills * 8 + (won ? 120 : 25) + (mode === "genshin" ? 60 : 0)),
    );
    const rpGain = won ? 110 + kills * 5 : Math.max(-25, kills * 4 - deaths * 8);

    acc.xp += xpGain;
    while (acc.xp >= acc.level * 250 + 200) {
      acc.xp -= acc.level * 250 + 200;
      acc.level += 1;
      acc.credits += 150;
      acc.primogems += 80;
    }

    acc.credits += creditsGain;
    acc.primogems += primosGain;
    acc.rankPoints = Math.max(0, (acc.rankPoints || 0) + rpGain);

    acc.history.unshift({
      mode,
      won,
      score,
      kills,
      deaths,
      headshots,
      xpGain,
      creditsGain,
      primosGain,
      rpGain,
      at: new Date().toISOString(),
    });
    acc.history = acc.history.slice(0, 20);

    this._saveAccounts();
    this._pushCloudSync({
      xpGain,
      creditsDelta: creditsGain,
      primosDelta: primosGain,
      rpDelta: rpGain,
      killsAdd: kills,
      winsAdd: won ? 1 : 0,
      matchesAdd: 1,
    }).then(() => this.fetchGlobalLeaderboard().catch(() => {}));
    return { xpGain, creditsGain, primosGain, rpGain, level: acc.level, rank: getRankForRp(acc.rankPoints) };
  }

  getLeaderboard() {
    if (this.cloudLeaderboard.length > 0) {
      return this.cloudLeaderboard.slice(0, 15).map((a) => ({
        username: a.username,
        title: `BP Tier ${a.battlePassTier || 1}/30`,
        level: a.level || 1,
        rankPoints: a.rankPoints || 0,
        kills: a.totalKills || 0,
        bestScore: (a.totalWins || 0) * 1000 + (a.totalKills || 0) * 100,
        isMe: a.id === this.currentUserId,
      }));
    }
    const locals = Object.values(this.accounts).map((a) => ({
      username: a.username,
      title: a.title,
      level: a.level,
      rankPoints: a.rankPoints || 0,
      kills: a.stats?.kills || 0,
      bestScore: Math.max(0, ...Object.values(a.modeBest || {})),
      isMe: a.id === this.currentUserId,
    }));
    return locals.sort((a, b) => b.rankPoints - a.rankPoints).slice(0, 12);
  }

  exportCurrentProfileJson() {
    const acc = this.currentUser;
    if (!acc) return null;
    const { passwordHash, salt, ...safeData } = acc;
    return JSON.stringify(safeData, null, 2);
  }

  importProfileStatsJson(jsonText) {
    const acc = this.currentUser;
    if (!acc) throw new Error("Sign in first to import save data.");
    const data = JSON.parse(jsonText);
    if (!data || typeof data !== "object" || !data.stats) {
      throw new Error("Invalid Shadow Protocol save file.");
    }
    acc.level = Math.max(acc.level, Number(data.level) || 1);
    acc.rankPoints = Math.max(acc.rankPoints, Number(data.rankPoints) || 0);
    acc.credits = Math.max(acc.credits, Number(data.credits) || 0);
    acc.primogems = Math.max(acc.primogems, Number(data.primogems) || 0);
    if (Array.isArray(data.unlockedSkins)) {
      acc.unlockedSkins = Array.from(new Set([...acc.unlockedSkins, ...data.unlockedSkins]));
    }
    acc.stats = { ...acc.stats, ...data.stats };
    acc.modeBest = { ...acc.modeBest, ...(data.modeBest || {}) };
    this._saveAccounts();
    return acc;
  }
}
