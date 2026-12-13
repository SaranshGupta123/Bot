require("dotenv").config();

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const net = require("net");
const dns = require("dns").promises;
const { PassThrough } = require("stream");
const { spawn, execFile } = require("child_process");
const { promisify } = require("util");
const {
  Client,
  GatewayIntentBits,
  ChannelType,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ComponentType,
} = require("discord.js");
const {
  joinVoiceChannel,
  createAudioPlayer,
  createAudioResource,
  AudioPlayerStatus,
  VoiceConnectionStatus,
  NoSubscriberBehavior,
  StreamType,
  entersState,
  getVoiceConnection,
} = require("@discordjs/voice");

const execFileAsync = promisify(execFile);
const botLock = require("./modules/botLock");
const perms = require("./modules/permissions");
const channelRouter = require("./modules/channelRouter");
botLock.registerBotProcess("music.js", { installExitHooks: false });

// ============================================================
// PERSISTENT 24/7 MULTI-SONG ROTATION STORE (data/music_247.json)
// ============================================================
const MUSIC_247_DIR = path.join(__dirname, "data");
const MUSIC_247_FILE = path.join(MUSIC_247_DIR, "music_247.json");

const DEFAULT_247_SONGS = [
  "Kesariya Arijit Singh",
  "Apna Bana Le Arijit Singh",
  "Lofi Hip Hop Chill Study Beats",
  "Blinding Lights The Weeknd",
  "Tum Hi Ho Arijit Singh",
  "Starboy The Weeknd",
  "Raataan Lambiyan Jubin Nautiyal",
  "Night Changes One Direction",
];

function load247Store() {
  try {
    if (!fs.existsSync(MUSIC_247_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(MUSIC_247_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function save247Store(store) {
  try {
    fs.mkdirSync(MUSIC_247_DIR, { recursive: true });
    const tmp = `${MUSIC_247_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
    fs.renameSync(tmp, MUSIC_247_FILE);
  } catch { }
}

function getGuild247(guildId) {
  const store = load247Store();
  const cur = store[guildId] || {};
  const songs = Array.isArray(cur.songs) && cur.songs.length ? cur.songs : [...DEFAULT_247_SONGS];
  return {
    enabled: Boolean(cur.enabled),
    voiceChannelId: cur.voiceChannelId || null,
    textChannelId: cur.textChannelId || null,
    shuffle: cur.shuffle !== undefined ? Boolean(cur.shuffle) : true,
    cursor: Number(cur.cursor || 0),
    songs,
    isCustom: Boolean(Array.isArray(cur.songs) && cur.songs.length),
  };
}

function updateGuild247(guildId, patch) {
  const store = load247Store();
  const cur = getGuild247(guildId);
  store[guildId] = {
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
    voiceChannelId: patch.voiceChannelId !== undefined ? patch.voiceChannelId : cur.voiceChannelId,
    textChannelId: patch.textChannelId !== undefined ? patch.textChannelId : cur.textChannelId,
    shuffle: patch.shuffle !== undefined ? Boolean(patch.shuffle) : cur.shuffle,
    cursor: patch.cursor !== undefined ? Number(patch.cursor) : cur.cursor,
    songs: Array.isArray(patch.songs) ? patch.songs : (cur.isCustom ? cur.songs : []),
  };
  save247Store(store);
  return getGuild247(guildId);
}

function pickNext247Query(guildId, lastTitle = "") {
  const cfg = getGuild247(guildId);
  if (!cfg.songs.length) return null;
  let idx;
  if (cfg.shuffle && cfg.songs.length > 1) {
    idx = Math.floor(Math.random() * cfg.songs.length);
    if (lastTitle && cfg.songs[idx].toLowerCase().includes(lastTitle.toLowerCase().slice(0, 12))) {
      idx = (idx + 1) % cfg.songs.length;
    }
  } else {
    idx = cfg.cursor % cfg.songs.length;
  }
  updateGuild247(guildId, { cursor: (idx + 1) % cfg.songs.length });
  return cfg.songs[idx];
}

// ============================================================
// CONFIGURATION (AUTO-FETCHES TOKEN FROM .env / config.js)
// ============================================================
let fallbackConfigToken = "";
try {
  const cfg = require("./config.js");
  if (cfg && typeof cfg.token === "string") fallbackConfigToken = cfg.token;
} catch {
  // config.js optional
}

const RAW_BOT_TOKENS = [
  process.env.MUSIC_BOT_TOKEN || process.env.DISCORD_TOKEN || fallbackConfigToken,
  process.env.DISCORD_TOKEN1,
]
  .map((t) => String(t || "").trim())
  .filter(Boolean);
const UNIQUE_BOT_TOKENS = Array.from(new Set(RAW_BOT_TOKENS));

const CONFIG = {
  PREFIX: process.env.MUSIC_PREFIX || "%",
  TOKEN: UNIQUE_BOT_TOKENS[0] || process.env.BOT_TOKEN || "",
  TOKENS: UNIQUE_BOT_TOKENS,
  SPOTIFY_CLIENT_ID: process.env.SPOTIFY_CLIENT_ID || "",
  SPOTIFY_CLIENT_SECRET: process.env.SPOTIFY_CLIENT_SECRET || "",
  COOKIES_FILE:
    process.env.YT_COOKIES_FILE ||
    (fs.existsSync(path.join(__dirname, "cookies.txt"))
      ? path.join(__dirname, "cookies.txt")
      : ""),
  DEFAULT_VOLUME: 80,
  MAX_VOLUME: 200,
  MAX_PLAYLIST_TRACKS: 100,
  MAX_QUEUE_SIZE: 250,
  MAX_QUERY_LENGTH: 250,
  MAX_URL_LENGTH: 500,
  MAX_FETCH_BYTES: 5 * 1024 * 1024, // 5MB max HTTP metadata response (anti-OOM)
  MAX_TRACK_DURATION_SEC: 3 * 60 * 60, // 3 hours max non-live duration
  SEARCH_CACHE_TTL_MS: 30 * 60 * 1000, // 30m in-memory search/meta cache
  SEARCH_CACHE_MAX: 300,
  AUDIO_CACHE_DIR: path.join(__dirname, "data", "music_cache"),
  AUDIO_CACHE_MAX_BYTES: 200 * 1024 * 1024, // 200MB bounded LRU SSD audio cache
  AUDIO_CACHE_MAX_FILE_BYTES: 35 * 1024 * 1024, // Skip caching >35MB hour-long streams
  IDLE_DISCONNECT_MS: 3 * 60 * 1000, // 3 minutes idle auto-leave (disabled when %247 is on)
  USER_AGENT:
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
};

if (!CONFIG.TOKEN) {
  console.error(
    "❌ Missing Discord bot token! Set MUSIC_BOT_TOKEN or DISCORD_TOKEN in .env.",
  );
  process.exit(1);
}

// ============================================================
// CROSS-PLATFORM BINARY RESOLUTION (WINDOWS + UBUNTU VPS)
// ============================================================
function resolveBinary(envVar, candidates) {
  if (process.env[envVar] && fs.existsSync(process.env[envVar])) {
    return process.env[envVar];
  }
  for (const candidate of candidates) {
    if (path.isAbsolute(candidate) && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[candidates.length - 1];
}

const IS_WIN = process.platform === "win32";
const YTDLP_BIN = resolveBinary("YTDLP_PATH", IS_WIN
  ? ["yt-dlp.exe", "yt-dlp"]
  : ["/usr/local/bin/yt-dlp", "/usr/bin/yt-dlp", "yt-dlp"]);
const FFMPEG_BIN = resolveBinary("FFMPEG_PATH", IS_WIN
  ? ["ffmpeg.exe", "ffmpeg"]
  : ["/usr/bin/ffmpeg", "/usr/local/bin/ffmpeg", "ffmpeg"]);

// ============================================================
// AUDIO FILTERS (REAL-TIME FFMPEG -af FILTERS)
// ============================================================
const AUDIO_FILTERS = {
  off: { label: "Off", af: null },
  "8d": {
    label: "8D Audio (360° Spatial)",
    af: "apulsator=mode=sine:hz=0.125:amount=0.85:width=1,aecho=0.8:0.88:45|90:0.22|0.12,extrastereo=m=1.35,equalizer=f=60:width_type=h:width=60:g=3",
  },
  "8d-slow": {
    label: "8D Audio (Slow)",
    af: "apulsator=mode=sine:hz=0.07:amount=0.85:width=1,aecho=0.8:0.88:50|100:0.22|0.12,extrastereo=m=1.35,equalizer=f=60:width_type=h:width=60:g=3",
  },
  "8d-fast": {
    label: "8D Audio (Fast)",
    af: "apulsator=mode=sine:hz=0.22:amount=0.85:width=1,aecho=0.8:0.88:40|80:0.22|0.12,extrastereo=m=1.35,equalizer=f=60:width_type=h:width=60:g=3",
  },
  bassboost: {
    label: "Bass Boost",
    af: "equalizer=f=40:width_type=h:width=50:g=10,equalizer=f=90:width_type=h:width=80:g=7",
  },
  nightcore: {
    label: "Nightcore",
    af: "asetrate=48000*1.25,aresample=48000,atempo=1.0",
  },
  slowed: {
    label: "Slowed + Reverb",
    af: "asetrate=48000*0.86,aresample=48000,aecho=0.8:0.88:60:0.4",
  },
  vaporwave: {
    label: "Vaporwave",
    af: "asetrate=48000*0.8,aresample=48000",
  },
  treble: {
    label: "Treble Boost",
    af: "treble=g=6",
  },
  karaoke: {
    label: "Karaoke",
    af: "stereotools=mlev=0.03",
  },
};

// ============================================================
// MIDNIGHT × INO × HINATA × ELSA — BLUE · ICE · PURPLE · CRIMSON THEME
// ============================================================
const HINATA_THEME = {
  BRAND: "Midnight × Ino × Hinata × Elsa • Audio",
  CRIMSON: 0xdc143c,      // Crimson Red (Now Playing / Active)
  SAPPHIRE: 0xa855f7,     // Royal Purple (Queue / Search / Paused)
  ROYAL_BLUE: 0x1d4ed8,   // Deep Midnight Blue (Queued / Info)
  ELECTRIC_BLUE: 0x38bdf8,// Elsa Frost Ice Cyan (24/7 / 8D / Filters)
  BLOOD_RED: 0xbe123c,    // Deep Crimson (Errors / Stopped)
  DIVIDER: "❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️",
  THUMB_NAME: "hinata-midnight-thumb.jpg",
  THUMB_PATH: path.join(__dirname, "assets", "hinata-midnight-thumb.jpg"),
};

const HINATA_THUMB_URI = `attachment://${HINATA_THEME.THUMB_NAME}`;
const HINATA_THUMB_BUFFER = fs.existsSync(HINATA_THEME.THUMB_PATH)
  ? fs.readFileSync(HINATA_THEME.THUMB_PATH)
  : null;

function withHinataThumb(embed, extraPayload = {}) {
  if (HINATA_THUMB_BUFFER) {
    embed.setThumbnail(HINATA_THUMB_URI);
    return {
      ...extraPayload,
      embeds: [embed],
      files: [new AttachmentBuilder(HINATA_THUMB_BUFFER, { name: HINATA_THEME.THUMB_NAME })],
    };
  }
  return { ...extraPayload, embeds: [embed] };
}

const SOURCE_META = {
  youtube: { name: "YouTube", emoji: "🔴", color: HINATA_THEME.CRIMSON },
  spotify: { name: "Spotify", emoji: "🔵", color: HINATA_THEME.SAPPHIRE },
  apple: { name: "Apple Music", emoji: "🔴", color: HINATA_THEME.CRIMSON },
  deezer: { name: "Deezer", emoji: "🔵", color: HINATA_THEME.ELECTRIC_BLUE },
  soundcloud: { name: "SoundCloud", emoji: "🔴", color: HINATA_THEME.CRIMSON },
  direct: { name: "Direct Stream", emoji: "🔵", color: HINATA_THEME.ROYAL_BLUE },
  other: { name: "Web Audio", emoji: "🌙", color: HINATA_THEME.SAPPHIRE },
};

// ============================================================
// HELPERS & SECURITY GUARDS (SSRF, RATE LIMIT, SANITIZATION)
// ============================================================
function safeText(str, maxLen = 200) {
  return String(str || "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/@(everyone|here)/gi, "@\u200b$1")
    .replace(/<@&\d+>/g, "[role]")
    .trim()
    .slice(0, maxLen);
}

function sanitizePublicError(err) {
  const raw = String(err?.message || err || "Unknown error");
  return raw
    .replace(/\/root\/[^\s'"`]+/g, "[path]")
    .replace(/[A-Za-z]:\\[^\s'"`]+/g, "[path]")
    .replace(/(token|secret|authorization|cookie)[=:\s]+\S+/gi, "$1=[redacted]")
    .replace(/[\r\n]+/g, " ")
    .trim()
    .slice(0, 180);
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return "LIVE";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function parseTimestampToSeconds(input) {
  const str = String(input || "").trim();
  if (/^\d+$/.test(str)) return parseInt(str, 10);
  const parts = str.split(":").map((n) => parseInt(n, 10));
  if (parts.some((n) => Number.isNaN(n) || n < 0)) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function buildProgressBar(currentSec, totalSec, size = 14) {
  if (!totalSec || totalSec <= 0) return "🔴 `LIVE MIDNIGHT STREAM` 🔵";
  const ratio = Math.max(0, Math.min(1, currentSec / totalSec));
  const pos = Math.round(ratio * size);
  const filled = "━".repeat(Math.max(0, pos));
  const empty = "─".repeat(Math.max(0, size - pos));
  return `\`${formatDuration(currentSec)}\` 🔵${filled}🔴${empty}🔵 \`${formatDuration(totalSec)}\``;
}

function isHttpUrl(str) {
  if (!str || typeof str !== "string") return false;
  const trimmed = str.trim();
  if (trimmed.length > CONFIG.MAX_URL_LENGTH || /[\s\u0000-\u001f]/.test(trimmed)) return false;
  try {
    const u = new URL(trimmed);
    return (u.protocol === "http:" || u.protocol === "https:") && !u.username && !u.password;
  } catch {
    return false;
  }
}

function isPrivateOrReservedIp(ip) {
  if (!ip) return true;
  const clean = ip.toLowerCase().replace(/^\[|\]$/g, "");

  // Handle IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1)
  if (clean.startsWith("::ffff:")) {
    return isPrivateOrReservedIp(clean.slice(7));
  }

  const ver = net.isIP(clean);
  if (ver === 4) {
    const [a, b] = clean.split(".").map(Number);
    if (a === 0) return true;                            // 0.0.0.0/8
    if (a === 10) return true;                           // 10.0.0.0/8 (RFC1918)
    if (a === 100 && b >= 64 && b <= 127) return true;   // 100.64.0.0/10 (CGNAT)
    if (a === 127) return true;                          // 127.0.0.0/8 (Loopback)
    if (a === 169 && b === 254) return true;             // 169.254.0.0/16 (Link-local / Cloud metadata)
    if (a === 172 && b >= 16 && b <= 31) return true;    // 172.16.0.0/12 (RFC1918)
    if (a === 192 && b === 168) return true;             // 192.168.0.0/16 (RFC1918)
    if (a === 192 && b === 0) return true;               // 192.0.0.0/24
    if (a === 198 && (b === 18 || b === 19)) return true;// Benchmarking
    if (a >= 224) return true;                           // Multicast & Reserved
    return false;
  }

  if (ver === 6) {
    if (clean === "::" || clean === "::1") return true;
    if (/^(fc|fd|fe8|fe9|fea|feb|ff)/i.test(clean)) return true; // ULA, Link-local, Multicast
    return false;
  }

  return true;
}

const SAFE_HOST_CACHE = new Map(); // hostname -> { safe, exp }

async function assertSafeExternalUrl(rawUrl) {
  if (!isHttpUrl(rawUrl)) {
    throw new Error("Only clean HTTP/HTTPS URLs are allowed.");
  }
  const u = new URL(rawUrl.trim());
  const host = u.hostname.toLowerCase();

  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  ) {
    throw new Error("Blocked internal or private network URL.");
  }

  if (net.isIP(host.replace(/^\[|\]$/g, ""))) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error("Blocked private or reserved IP address.");
    }
    return u.toString();
  }

  const cached = SAFE_HOST_CACHE.get(host);
  if (cached && cached.exp > Date.now()) {
    if (!cached.safe) throw new Error("Blocked private or unsafe destination host.");
    return u.toString();
  }

  const records = await dns.lookup(host, { all: true }).catch(() => []);
  if (!records.length) {
    throw new Error(`Could not resolve host "${host}".`);
  }
  const unsafe = records.some((r) => isPrivateOrReservedIp(r.address));
  if (SAFE_HOST_CACHE.size > 400) SAFE_HOST_CACHE.clear();
  SAFE_HOST_CACHE.set(host, { safe: !unsafe, exp: Date.now() + 10 * 60 * 1000 });
  if (unsafe) {
    throw new Error("Blocked private or internal network destination.");
  }
  return u.toString();
}

// Per-user command rate limiter (anti-spam / anti-DoS)
const USER_RATE_LIMITS = new Map(); // userId -> { lastAt, hits[] }
function checkUserRateLimit(userId) {
  const now = Date.now();
  const rec = USER_RATE_LIMITS.get(userId) || { lastAt: 0, hits: [] };
  rec.hits = rec.hits.filter((t) => now - t < 30000);
  if (now - rec.lastAt < 1200) {
    return "⏳ Slow down a second before requesting another track!";
  }
  if (rec.hits.length >= 8) {
    return "🛡️ Rate limit reached (max 8 music requests per 30s). Please wait a few seconds.";
  }
  rec.lastAt = now;
  rec.hits.push(now);
  if (USER_RATE_LIMITS.size > 500) USER_RATE_LIMITS.clear();
  USER_RATE_LIMITS.set(userId, rec);
  return null;
}

function isDirectAudioUrl(url) {
  return /\.(mp3|ogg|opus|wav|flac|aac|m4a|webm|m3u8|pls)(\?.*)?$/i.test(url);
}

function detectSourceFromUrl(url) {
  const lower = url.toLowerCase();
  if (/(youtube\.com|youtu\.be|music\.youtube\.com)/.test(lower)) return "youtube";
  if (/(open\.spotify\.com|spotify\.link|spoti\.fi|play\.spotify\.com)/.test(lower)) return "spotify";
  if (/(music\.apple\.com|itunes\.apple\.com)/.test(lower)) return "apple";
  if (/(deezer\.com|deezer\.page\.link|dzr\.page\.link)/.test(lower)) return "deezer";
  if (/(soundcloud\.com|on\.soundcloud\.com)/.test(lower)) return "soundcloud";
  if (isDirectAudioUrl(lower)) return "direct";
  return "other";
}

function decodeHtmlEntities(str) {
  if (!str) return "";
  return String(str)
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'");
}

function safeKill(proc) {
  if (!proc || proc.killed) return;
  try {
    proc.kill("SIGKILL");
  } catch {
    // Process already terminated
  }
}

// SSRF-protected fetch with validated redirects & response byte cap
async function safeFetch(url, options = {}) {
  let currentUrl = await assertSafeExternalUrl(url);
  const maxRedirects = 5;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const res = await fetch(currentUrl, {
      method: options.method || "GET",
      headers: { "User-Agent": CONFIG.USER_AGENT, ...(options.headers || {}) },
      body: options.body,
      signal: AbortSignal.timeout(options.timeout || 10000),
      redirect: "manual",
    });
    if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
      const nextUrl = new URL(res.headers.get("location"), currentUrl).toString();
      currentUrl = await assertSafeExternalUrl(nextUrl);
      continue;
    }
    return { res, finalUrl: currentUrl };
  }
  throw new Error("Too many redirects while fetching URL.");
}

async function readBoundedText(res, maxBytes = CONFIG.MAX_FETCH_BYTES) {
  const lenHeader = Number(res.headers.get("content-length") || 0);
  if (lenHeader > maxBytes) throw new Error("Remote response exceeded size limit.");
  const reader = res.body?.getReader?.();
  if (!reader) return res.text();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new Error("Remote response exceeded size limit.");
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function fetchJson(url, options = {}) {
  const { res } = await safeFetch(url, options);
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  const text = await readBoundedText(res);
  return JSON.parse(text);
}

async function fetchText(url, options = {}) {
  const { res, finalUrl } = await safeFetch(url, {
    ...options,
    headers: {
      "Accept-Language": "en-US,en;q=0.9",
      ...(options.headers || {}),
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  return { text: await readBoundedText(res), finalUrl };
}

// ============================================================
// FAST IN-MEMORY METADATA CACHE + BOUNDED LOCAL SSD AUDIO CACHE
// ============================================================
const SEARCH_CACHE = new Map(); // key -> { value, exp }

function getSearchCache(key) {
  const hit = SEARCH_CACHE.get(key);
  if (!hit) return null;
  if (hit.exp < Date.now()) {
    SEARCH_CACHE.delete(key);
    return null;
  }
  return hit.value;
}

function setSearchCache(key, value, ttlMs = CONFIG.SEARCH_CACHE_TTL_MS) {
  if (SEARCH_CACHE.size >= CONFIG.SEARCH_CACHE_MAX) {
    const firstKey = SEARCH_CACHE.keys().next().value;
    if (firstKey) SEARCH_CACHE.delete(firstKey);
  }
  SEARCH_CACHE.set(key, { value, exp: Date.now() + ttlMs });
}

function ensureAudioCacheDir() {
  try {
    fs.mkdirSync(CONFIG.AUDIO_CACHE_DIR, { recursive: true });
  } catch { }
}

function audioCachePathForUrl(streamUrl) {
  const hash = crypto.createHash("sha256").update(String(streamUrl)).digest("hex").slice(0, 32);
  return path.join(CONFIG.AUDIO_CACHE_DIR, `${hash}.audio`);
}

function getCachedAudioPath(streamUrl) {
  if (!streamUrl) return null;
  try {
    const filePath = audioCachePathForUrl(streamUrl);
    if (!fs.existsSync(filePath)) return null;
    const st = fs.statSync(filePath);
    if (st.size < 8192) return null;
    // Touch mtime for LRU tracking
    const now = new Date();
    fs.utimes(filePath, now, now, () => {});
    return filePath;
  } catch {
    return null;
  }
}

let lastCachePruneAt = 0;
function pruneAudioCache(force = false) {
  const now = Date.now();
  if (!force && now - lastCachePruneAt < 60000) return;
  lastCachePruneAt = now;
  try {
    ensureAudioCacheDir();
    const files = fs
      .readdirSync(CONFIG.AUDIO_CACHE_DIR)
      .filter((f) => f.endsWith(".audio") || f.endsWith(".part"))
      .map((f) => {
        const full = path.join(CONFIG.AUDIO_CACHE_DIR, f);
        try {
          const st = fs.statSync(full);
          return { full, name: f, size: st.size, mtime: st.mtimeMs };
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    // Clean stale .part files older than 2 minutes
    for (const f of files) {
      if (f.name.endsWith(".part") && now - f.mtime > 120000) {
        fs.unlink(f.full, () => {});
      }
    }

    const cached = files.filter((f) => f.name.endsWith(".audio")).sort((a, b) => a.mtime - b.mtime);
    let totalBytes = cached.reduce((acc, f) => acc + f.size, 0);
    for (const f of cached) {
      if (totalBytes <= CONFIG.AUDIO_CACHE_MAX_BYTES && now - f.mtime < 24 * 60 * 60 * 1000) {
        break;
      }
      try {
        fs.unlinkSync(f.full);
        totalBytes -= f.size;
      } catch { }
    }
  } catch { }
}

// ============================================================
// ULTRA-FAST NATIVE YOUTUBE INNERTUBE SEARCH & OEMBED (~0.3–0.6s!)
// ============================================================
function extractYouTubeVideoId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace(/^\//, "").split("/")[0];
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (u.searchParams.has("list")) return null; // Let playlist resolver handle playlists
    const v = u.searchParams.get("v");
    if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
    const shorts = u.pathname.match(/^\/(?:shorts|live|embed)\/([a-zA-Z0-9_-]{11})/);
    return shorts ? shorts[1] : null;
  } catch {
    return null;
  }
}

async function fastYouTubeSearch(query, requestedBy, limit = 5) {
  const cacheKey = `yt:${query.toLowerCase()}:${limit}`;
  const cached = getSearchCache(cacheKey);
  if (cached) {
    return cached.map((t) => ({ ...t, requestedBy }));
  }

  const { res } = await safeFetch("https://www.youtube.com/youtubei/v1/search?prettyPrint=false", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      context: {
        client: {
          clientName: "WEB",
          clientVersion: "2.20250101.00.00",
          hl: "en",
          gl: "US",
        },
      },
      query,
      params: "EgIQAQ%3D%3D", // Filter: Videos only
    }),
    timeout: 6000,
  });
  if (!res.ok) throw new Error(`YouTube search HTTP ${res.status}`);
  const data = JSON.parse(await readBoundedText(res));

  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];
  const results = [];
  for (const sec of sections) {
    const items = sec?.itemSectionRenderer?.contents || [];
    for (const item of items) {
      const v = item?.videoRenderer;
      if (!v?.videoId) continue;
      const title =
        v.title?.runs?.map((r) => r.text).join("") ||
        v.title?.simpleText ||
        "YouTube Track";
      const artist =
        v.ownerText?.runs?.[0]?.text ||
        v.longBylineText?.runs?.[0]?.text ||
        "YouTube";
      const durText = v.lengthText?.simpleText || "";
      const duration = durText ? parseTimestampToSeconds(durText) || 0 : 0;
      const url = `https://www.youtube.com/watch?v=${v.videoId}`;
      const thumb = `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`;
      results.push({
        title: safeText(title, 200),
        artist: safeText(artist, 100),
        url,
        streamUrl: url,
        duration,
        thumbnail: thumb,
        source: "youtube",
        requestedBy,
        needsResolve: false,
        searchQuery: `${title} ${artist}`.trim(),
      });
      if (results.length >= limit) break;
    }
    if (results.length >= limit) break;
  }

  if (results.length > 0) {
    setSearchCache(cacheKey, results);
  }
  return results;
}

async function fastYouTubeVideoMeta(rawUrl, requestedBy) {
  const videoId = extractYouTubeVideoId(rawUrl);
  if (!videoId) return null;
  const canonicalUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const cacheKey = `ytv:${videoId}`;
  const cached = getSearchCache(cacheKey);
  if (cached) return { ...cached, requestedBy };

  const oembed = await fetchJson(
    `https://www.youtube.com/oembed?url=${encodeURIComponent(canonicalUrl)}&format=json`,
    { timeout: 5000 },
  );
  const track = {
    title: safeText(oembed.title || "YouTube Track", 200),
    artist: safeText(oembed.author_name || "YouTube", 100),
    url: canonicalUrl,
    streamUrl: canonicalUrl,
    duration: 0,
    thumbnail: oembed.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    source: "youtube",
    requestedBy,
    needsResolve: false,
    searchQuery: `${oembed.title || ""} ${oembed.author_name || ""}`.trim(),
  };
  setSearchCache(cacheKey, track);
  return track;
}

// ============================================================
// YT-DLP WRAPPER (SECURED TLS + ARGUMENT INJECTION GUARD)
// ============================================================
function buildYtDlpBaseArgs() {
  const args = [
    "--no-warnings",
    "--force-ipv4",
    "--geo-bypass",
    "--socket-timeout",
    "15",
    "--js-runtimes",
    "node",
  ];
  if (CONFIG.COOKIES_FILE && fs.existsSync(CONFIG.COOKIES_FILE)) {
    args.push("--cookies", CONFIG.COOKIES_FILE);
  }
  if (process.env.YTDLP_EXTRACTOR_ARGS) {
    args.push("--extractor-args", process.env.YTDLP_EXTRACTOR_ARGS);
  }
  return args;
}

async function runYtDlpJson(target, extraArgs = []) {
  const args = [
    ...buildYtDlpBaseArgs(),
    "--dump-single-json",
    "--skip-download",
    ...extraArgs,
    "--",
    target,
  ];
  const { stdout } = await execFileAsync(YTDLP_BIN, args, {
    maxBuffer: 25 * 1024 * 1024,
    timeout: 35000,
    windowsHide: true,
  });
  return JSON.parse(stdout);
}

function mapYtDlpEntryToTrack(entry, requestedBy, fallbackSource = "youtube") {
  const webpage = entry.webpage_url || entry.url || "";
  const isYtId = entry.id && !webpage.startsWith("http") && fallbackSource === "youtube";
  const finalUrl = isYtId
    ? `https://www.youtube.com/watch?v=${entry.id}`
    : webpage;
  const thumb =
    entry.thumbnail ||
    (Array.isArray(entry.thumbnails) && entry.thumbnails.length > 0
      ? entry.thumbnails[entry.thumbnails.length - 1].url
      : null);

  return {
    title: entry.title || "Unknown Title",
    artist: entry.artist || entry.uploader || entry.channel || "Unknown Artist",
    url: finalUrl,
    streamUrl: finalUrl,
    duration: Number(entry.duration) || 0,
    thumbnail: thumb,
    source: finalUrl ? detectSourceFromUrl(finalUrl) : fallbackSource,
    requestedBy,
    needsResolve: false,
    searchQuery: `${entry.title || ""} ${entry.artist || entry.uploader || ""}`.trim(),
  };
}

// ============================================================
// MULTI-PLATFORM RESOLVERS (SPOTIFY, APPLE MUSIC, DEEZER, YT, SC)
// ============================================================
let spotifyTokenCache = { token: null, exp: 0 };

async function getSpotifyApiToken() {
  if (!CONFIG.SPOTIFY_CLIENT_ID || !CONFIG.SPOTIFY_CLIENT_SECRET) return null;
  if (spotifyTokenCache.token && spotifyTokenCache.exp > Date.now() + 30000) {
    return spotifyTokenCache.token;
  }
  const basic = Buffer.from(
    `${CONFIG.SPOTIFY_CLIENT_ID}:${CONFIG.SPOTIFY_CLIENT_SECRET}`,
  ).toString("base64");
  const res = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) return null;
  const data = await res.json();
  spotifyTokenCache = {
    token: data.access_token,
    exp: Date.now() + (data.expires_in || 3600) * 1000,
  };
  return spotifyTokenCache.token;
}

async function resolveSpotifyUrl(rawUrl, requestedBy) {
  let finalUrl = await assertSafeExternalUrl(rawUrl);
  if (/spotify\.link|spoti\.fi/i.test(rawUrl)) {
    const { finalUrl: resolved } = await safeFetch(rawUrl, { timeout: 10000 });
    finalUrl = resolved;
  }

  const match = finalUrl.match(
    /spotify\.com\/(?:intl-[a-z]{2}\/)?(track|album|playlist|artist)\/([a-zA-Z0-9]+)/i,
  );
  if (!match) {
    throw new Error("Unsupported Spotify link format.");
  }

  const type = match[1].toLowerCase();
  const id = match[2];

  // 1. Optional official Spotify Web API if credentials exist in .env
  const apiToken = await getSpotifyApiToken().catch(() => null);
  if (apiToken) {
    try {
      const headers = { Authorization: `Bearer ${apiToken}` };
      if (type === "track") {
        const t = await fetchJson(`https://api.spotify.com/v1/tracks/${id}`, { headers });
        const artist = (t.artists || []).map((a) => a.name).join(", ");
        return {
          playlistTitle: null,
          tracks: [
            {
              title: t.name,
              artist: artist || "Spotify Artist",
              url: finalUrl,
              streamUrl: null,
              duration: Math.round((t.duration_ms || 0) / 1000),
              thumbnail: t.album?.images?.[0]?.url || null,
              source: "spotify",
              requestedBy,
              needsResolve: true,
              searchQuery: `${t.name} ${artist}`,
            },
          ],
        };
      }
      if (type === "album") {
        const alb = await fetchJson(`https://api.spotify.com/v1/albums/${id}`, { headers });
        const thumb = alb.images?.[0]?.url || null;
        const tracks = (alb.tracks?.items || [])
          .slice(0, CONFIG.MAX_PLAYLIST_TRACKS)
          .map((t) => {
            const artist = (t.artists || []).map((a) => a.name).join(", ");
            return {
              title: t.name,
              artist: artist || "Spotify Artist",
              url: t.external_urls?.spotify || finalUrl,
              streamUrl: null,
              duration: Math.round((t.duration_ms || 0) / 1000),
              thumbnail: thumb,
              source: "spotify",
              requestedBy,
              needsResolve: true,
              searchQuery: `${t.name} ${artist}`,
            };
          });
        if (tracks.length > 0) return { playlistTitle: alb.name, tracks };
      }
      if (type === "playlist") {
        const pl = await fetchJson(
          `https://api.spotify.com/v1/playlists/${id}?fields=name,images,tracks.items(track(name,duration_ms,external_urls,artists(name),album(images)))`,
          { headers },
        );
        const tracks = (pl.tracks?.items || [])
          .map((i) => i.track)
          .filter(Boolean)
          .slice(0, CONFIG.MAX_PLAYLIST_TRACKS)
          .map((t) => {
            const artist = (t.artists || []).map((a) => a.name).join(", ");
            return {
              title: t.name,
              artist: artist || "Spotify Artist",
              url: t.external_urls?.spotify || finalUrl,
              streamUrl: null,
              duration: Math.round((t.duration_ms || 0) / 1000),
              thumbnail: t.album?.images?.[0]?.url || pl.images?.[0]?.url || null,
              source: "spotify",
              requestedBy,
              needsResolve: true,
              searchQuery: `${t.name} ${artist}`,
            };
          });
        if (tracks.length > 0) return { playlistTitle: pl.name, tracks };
      }
    } catch {
      // Fall through to zero-key Spotify Embed parser
    }
  }

  // 2. Zero-Key Spotify Embed __NEXT_DATA__ parser (works for tracks, albums, playlists & artists!)
  try {
    const embedUrl = `https://open.spotify.com/embed/${type}/${id}`;
    const { text: html } = await fetchText(embedUrl);
    const nextDataMatch = html.match(
      /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/i,
    );
    if (nextDataMatch) {
      const json = JSON.parse(nextDataMatch[1]);
      const entity = json?.props?.pageProps?.state?.data?.entity;
      if (entity) {
        const cover =
          entity.coverArt?.sources?.[0]?.url ||
          entity.visualIdentity?.image?.[0]?.url ||
          null;

        if (type === "track") {
          const title = entity.name || entity.title || "Spotify Track";
          const artist = Array.isArray(entity.artists)
            ? entity.artists.map((a) => a.name).join(", ")
            : entity.subtitle || "";
          return {
            playlistTitle: null,
            tracks: [
              {
                title,
                artist: artist || "Spotify",
                url: finalUrl,
                streamUrl: null,
                duration: Math.round((entity.duration || 0) / 1000),
                thumbnail: cover,
                source: "spotify",
                requestedBy,
                needsResolve: true,
                searchQuery: `${title} ${artist}`.trim(),
              },
            ],
          };
        }

        const list = entity.trackList || [];
        if (list.length > 0) {
          const tracks = list
            .slice(0, CONFIG.MAX_PLAYLIST_TRACKS)
            .map((item) => {
              const title = item.title || "Spotify Track";
              const artist = (item.subtitle || "").replace(/\u00a0/g, " ").trim();
              return {
                title,
                artist: artist || "Spotify",
                url: item.uri
                  ? `https://open.spotify.com/track/${item.uri.split(":").pop()}`
                  : finalUrl,
                streamUrl: null,
                duration: Math.round((item.duration || 0) / 1000),
                thumbnail: cover,
                source: "spotify",
                requestedBy,
                needsResolve: true,
                searchQuery: `${title} ${artist}`.trim(),
              };
            });
          return {
            playlistTitle: entity.name || entity.title || `Spotify ${type}`,
            tracks,
          };
        }
      }
    }
  } catch {
    // Fall through to Spotify oEmbed
  }

  // 3. Fallback: Spotify oEmbed (always returns title & thumbnail for single tracks)
  const oembed = await fetchJson(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(finalUrl)}`,
  );
  return {
    playlistTitle: null,
    tracks: [
      {
        title: oembed.title || "Spotify Track",
        artist: "Spotify",
        url: finalUrl,
        streamUrl: null,
        duration: 0,
        thumbnail: oembed.thumbnail_url || null,
        source: "spotify",
        requestedBy,
        needsResolve: true,
        searchQuery: oembed.title,
      },
    ],
  };
}

async function resolveAppleMusicUrl(rawUrl, requestedBy) {
  const parsed = new URL(rawUrl);
  const trackParam = parsed.searchParams.get("i");
  const countryMatch = parsed.pathname.match(/^\/([a-z]{2})\//i);
  const country = (countryMatch ? countryMatch[1] : "US").toUpperCase();
  const pathMatch = parsed.pathname.match(
    /\/(album|song|playlist)\/[^/]+\/([^/?#]+)/i,
  );
  const kind = pathMatch ? pathMatch[1].toLowerCase() : null;
  const rawId = pathMatch ? pathMatch[2] : null;
  const lookupId = trackParam || (rawId && /^\d+$/.test(rawId) ? rawId : null);

  // 1. Official Apple iTunes Lookup API (fast, free, zero key, works on every VPS!)
  if (lookupId && kind !== "playlist") {
    try {
      let data = await fetchJson(
        `https://itunes.apple.com/lookup?id=${encodeURIComponent(lookupId)}&country=${country}&entity=song`,
      );
      if (!data.results?.length && country !== "US") {
        data = await fetchJson(
          `https://itunes.apple.com/lookup?id=${encodeURIComponent(lookupId)}&country=US&entity=song`,
        );
      }
      const songs = (data.results || []).filter(
        (r) => r.wrapperType === "track" && r.trackName,
      );
      if (songs.length > 0) {
        const collection = (data.results || []).find(
          (r) => r.wrapperType === "collection",
        );
        const tracks = songs.slice(0, CONFIG.MAX_PLAYLIST_TRACKS).map((s) => ({
          title: s.trackName,
          artist: s.artistName || "Apple Music",
          url: s.trackViewUrl || rawUrl,
          streamUrl: null,
          duration: Math.round((s.trackTimeMillis || 0) / 1000),
          thumbnail: (s.artworkUrl100 || "").replace("100x100bb", "512x512bb") || null,
          source: "apple",
          requestedBy,
          needsResolve: true,
          searchQuery: `${s.trackName} ${s.artistName || ""}`.trim(),
        }));
        return {
          playlistTitle:
            tracks.length > 1 ? collection?.collectionName || "Apple Music Album" : null,
          tracks,
        };
      }
    } catch {
      // Fall through to HTML JSON-LD parser
    }
  }

  // 2. Apple Music HTML JSON-LD & meta parser (supports playlists & regional links!)
  const { text: html } = await fetchText(rawUrl);
  const tracks = [];
  let playlistTitle = null;

  const ldScripts = html.matchAll(
    /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  );
  for (const m of ldScripts) {
    try {
      const ld = JSON.parse(m[1].trim());
      if (ld.name && !playlistTitle) playlistTitle = decodeHtmlEntities(ld.name);
      const items = Array.isArray(ld.track)
        ? ld.track
        : ld["@type"] === "MusicRecording"
          ? [ld]
          : [];
      for (const item of items.slice(0, CONFIG.MAX_PLAYLIST_TRACKS)) {
        const title = decodeHtmlEntities(item.name || "");
        const artist = decodeHtmlEntities(
          Array.isArray(item.byArtist)
            ? item.byArtist.map((a) => a.name).join(", ")
            : item.byArtist?.name || "",
        );
        if (title) {
          tracks.push({
            title,
            artist: artist || "Apple Music",
            url: item.url || rawUrl,
            streamUrl: null,
            duration: 0,
            thumbnail: ld.image || null,
            source: "apple",
            requestedBy,
            needsResolve: true,
            searchQuery: `${title} ${artist}`.trim(),
          });
        }
      }
    } catch {
      // Ignore malformed ld+json block
    }
  }

  if (tracks.length > 0) {
    return {
      playlistTitle: tracks.length > 1 ? playlistTitle || "Apple Music Playlist" : null,
      tracks,
    };
  }

  // 3. Fallback: OpenGraph title
  const ogTitle = html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i)?.[1];
  const ogImage = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1];
  if (ogTitle) {
    const clean = decodeHtmlEntities(ogTitle)
      .replace(/\s+on\s+Apple\s+Music$/i, "")
      .replace(/\s+by\s+/i, " - ")
      .trim();
    return {
      playlistTitle: null,
      tracks: [
        {
          title: clean,
          artist: "Apple Music",
          url: rawUrl,
          streamUrl: null,
          duration: 0,
          thumbnail: ogImage || null,
          source: "apple",
          requestedBy,
          needsResolve: true,
          searchQuery: clean,
        },
      ],
    };
  }

  throw new Error("Could not extract track metadata from Apple Music link.");
}

async function resolveDeezerUrl(rawUrl, requestedBy) {
  let finalUrl = await assertSafeExternalUrl(rawUrl);
  if (/page\.link/i.test(rawUrl)) {
    const { finalUrl: resolved } = await safeFetch(rawUrl, { timeout: 10000 });
    finalUrl = resolved;
  }

  const match = finalUrl.match(/deezer\.com\/(?:[a-z]{2}\/)?(track|album|playlist|artist)\/(\d+)/i);
  if (!match) throw new Error("Unsupported Deezer link format.");

  const type = match[1].toLowerCase();
  const id = match[2];

  if (type === "track") {
    const t = await fetchJson(`https://api.deezer.com/track/${id}`);
    return {
      playlistTitle: null,
      tracks: [
        {
          title: t.title,
          artist: t.artist?.name || "Deezer",
          url: t.link || finalUrl,
          streamUrl: null,
          duration: Number(t.duration) || 0,
          thumbnail: t.album?.cover_big || t.album?.cover_medium || null,
          source: "deezer",
          requestedBy,
          needsResolve: true,
          searchQuery: `${t.title} ${t.artist?.name || ""}`.trim(),
        },
      ],
    };
  }

  const endpoint =
    type === "artist"
      ? `https://api.deezer.com/artist/${id}/top?limit=25`
      : `https://api.deezer.com/${type}/${id}`;
  const data = await fetchJson(endpoint);
  const rawList = data.tracks?.data || data.data || [];
  const tracks = rawList.slice(0, CONFIG.MAX_PLAYLIST_TRACKS).map((t) => ({
    title: t.title,
    artist: t.artist?.name || "Deezer",
    url: t.link || finalUrl,
    streamUrl: null,
    duration: Number(t.duration) || 0,
    thumbnail: t.album?.cover_big || data.cover_big || data.picture_big || null,
    source: "deezer",
    requestedBy,
    needsResolve: true,
    searchQuery: `${t.title} ${t.artist?.name || ""}`.trim(),
  }));

  if (tracks.length === 0) throw new Error("No tracks found in Deezer link.");
  return {
    playlistTitle: data.title || data.name || `Deezer ${type}`,
    tracks,
  };
}

async function resolveYtDlpUrl(rawUrl, requestedBy) {
  const safeUrl = await assertSafeExternalUrl(rawUrl);
  const source = detectSourceFromUrl(safeUrl);

  // Ultra-fast path (~200ms) for single YouTube videos (skips spawning Python yt-dlp!)
  if (source === "youtube" && extractYouTubeVideoId(safeUrl)) {
    try {
      const fastTrack = await fastYouTubeVideoMeta(safeUrl, requestedBy);
      if (fastTrack) {
        return { playlistTitle: null, tracks: [fastTrack] };
      }
    } catch {
      // Fall through to yt-dlp metadata resolver
    }
  }

  const cacheKey = `url:${safeUrl}`;
  const cached = getSearchCache(cacheKey);
  if (cached) {
    return {
      playlistTitle: cached.playlistTitle,
      tracks: cached.tracks.map((t) => ({ ...t, requestedBy })),
    };
  }

  const data = await runYtDlpJson(safeUrl, [
    "--flat-playlist",
    "--playlist-end",
    String(CONFIG.MAX_PLAYLIST_TRACKS),
  ]);

  let result;
  if (Array.isArray(data.entries) && data.entries.length > 0) {
    const tracks = data.entries
      .filter(Boolean)
      .slice(0, CONFIG.MAX_PLAYLIST_TRACKS)
      .map((entry) => mapYtDlpEntryToTrack(entry, requestedBy, source));
    result = {
      playlistTitle: safeText(data.title || "Playlist", 150),
      tracks,
    };
  } else {
    result = {
      playlistTitle: null,
      tracks: [mapYtDlpEntryToTrack(data, requestedBy, source)],
    };
  }

  setSearchCache(cacheKey, result);
  return result;
}

async function searchTracks(rawQuery, requestedBy, limit = 1) {
  let query = safeText(rawQuery, CONFIG.MAX_QUERY_LENGTH);
  let mode = "auto";

  const prefixMatch = query.match(/^(yt|sc|am|dz|sp)\s*:\s*(.+)$/i);
  if (prefixMatch) {
    mode = prefixMatch[1].toLowerCase();
    query = prefixMatch[2].trim();
  }
  if (!query) return [];

  // Apple Music (iTunes Search API)
  if (mode === "am" || mode === "sp") {
    const fetchLimit = Math.max(5, limit);
    const data = await fetchJson(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=US&media=music&entity=song&limit=${fetchLimit}`,
    );
    const results = (data.results || []).slice(0, limit).map((s) => ({
      title: safeText(s.trackName, 200),
      artist: safeText(s.artistName || "Unknown Artist", 100),
      url: s.trackViewUrl || "https://music.apple.com",
      streamUrl: null,
      duration: Math.round((s.trackTimeMillis || 0) / 1000),
      thumbnail: (s.artworkUrl100 || "").replace("100x100bb", "512x512bb") || null,
      source: mode === "sp" ? "spotify" : "apple",
      requestedBy,
      needsResolve: true,
      searchQuery: `${s.trackName} ${s.artistName || ""}`.trim(),
    }));
    if (results.length > 0) return results;
  }

  // Deezer Search API (automatically falls through to YouTube/SoundCloud if geo-restricted)
  if (mode === "dz") {
    const fetchLimit = Math.max(10, limit);
    const data = await fetchJson(
      `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=${fetchLimit}`,
    ).catch(() => ({ data: [] }));
    const results = (data.data || []).slice(0, limit).map((t) => ({
      title: safeText(t.title, 200),
      artist: safeText(t.artist?.name || "Deezer", 100),
      url: t.link || "https://www.deezer.com",
      streamUrl: null,
      duration: Number(t.duration) || 0,
      thumbnail: t.album?.cover_big || t.album?.cover_medium || null,
      source: "deezer",
      requestedBy,
      needsResolve: true,
      searchQuery: `${t.title} ${t.artist?.name || ""}`.trim(),
    }));
    if (results.length > 0) return results;
  }

  // SoundCloud Search
  if (mode === "sc") {
    const scKey = `sc:${query.toLowerCase()}:${limit}`;
    const scCached = getSearchCache(scKey);
    if (scCached) return scCached.map((t) => ({ ...t, requestedBy }));
    const data = await runYtDlpJson(`scsearch${limit}:${query}`, ["--flat-playlist"]);
    const entries = Array.isArray(data.entries) ? data.entries : [data];
    const mapped = entries
      .filter(Boolean)
      .map((e) => mapYtDlpEntryToTrack(e, requestedBy, "soundcloud"));
    if (mapped.length > 0) setSearchCache(scKey, mapped);
    return mapped;
  }

  // 1) Ultra-fast Native YouTube Innertube Search (~0.4–0.7s vs 5s yt-dlp!)
  try {
    const fastResults = await fastYouTubeSearch(query, requestedBy, limit);
    if (fastResults.length > 0) return fastResults;
  } catch (fastErr) {
    console.warn(`⚠️ Fast YT search fallback (${fastErr.message}), trying yt-dlp...`);
  }

  // 2) Fallback: yt-dlp YouTube search
  try {
    const data = await runYtDlpJson(`ytsearch${limit}:${query}`, ["--flat-playlist"]);
    const entries = Array.isArray(data.entries) ? data.entries : [data];
    const mapped = entries
      .filter(Boolean)
      .map((e) => mapYtDlpEntryToTrack(e, requestedBy, "youtube"));
    if (mapped.length > 0) return mapped;
  } catch (ytErr) {
    console.warn(`⚠️ YouTube search failed (${ytErr.message}), falling back to SoundCloud...`);
  }

  // 3) Fallback: SoundCloud search
  const scData = await runYtDlpJson(`scsearch${limit}:${query}`, ["--flat-playlist"]);
  const scEntries = Array.isArray(scData.entries) ? scData.entries : [scData];
  return scEntries
    .filter(Boolean)
    .map((e) => mapYtDlpEntryToTrack(e, requestedBy, "soundcloud"));
}

async function resolveInput(input, requestedBy) {
  const clean = String(input || "").trim();
  if (!clean) throw new Error("Empty query.");

  // Reject suspicious non-HTTP URI schemes (file://, ftp://, data:, javascript:, etc.)
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(clean) && !/^https?:\/\//i.test(clean)) {
    throw new Error("Only HTTP and HTTPS audio URLs are permitted.");
  }

  if (!isHttpUrl(clean)) {
    const tracks = await searchTracks(clean, requestedBy, 1);
    if (!tracks.length) throw new Error(`No songs found for "${safeText(clean, 80)}".`);
    return { playlistTitle: null, tracks: [tracks[0]] };
  }

  // SSRF security validation before any remote fetch
  const safeUrl = await assertSafeExternalUrl(clean);
  const source = detectSourceFromUrl(safeUrl);
  if (source === "spotify") return resolveSpotifyUrl(safeUrl, requestedBy);
  if (source === "apple") return resolveAppleMusicUrl(safeUrl, requestedBy);
  if (source === "deezer") return resolveDeezerUrl(safeUrl, requestedBy);
  if (source === "direct") {
    const parsed = new URL(safeUrl);
    const fileName = safeText(
      decodeURIComponent(parsed.pathname.split("/").pop() || "Audio Stream"),
      180,
    );
    return {
      playlistTitle: null,
      tracks: [
        {
          title: fileName,
          artist: parsed.hostname,
          url: safeUrl,
          streamUrl: safeUrl,
          duration: 0,
          thumbnail: null,
          source: "direct",
          requestedBy,
          needsResolve: false,
          searchQuery: fileName,
        },
      ],
    };
  }

  return resolveYtDlpUrl(safeUrl, requestedBy);
}

// Lazy-resolve Spotify / Apple Music / Deezer tracks right before playback (uses fast Innertube first!)
async function resolvePlayableStreamTarget(track) {
  if (!track.needsResolve && track.streamUrl) return track.streamUrl;

  const query = `${track.title} ${track.artist} audio`.trim();

  // 1) Ultra-fast native Innertube match (~0.4s)
  try {
    const fast = await fastYouTubeSearch(query, track.requestedBy, 1);
    if (fast[0]?.streamUrl) {
      track.streamUrl = fast[0].streamUrl;
      track.needsResolve = false;
      if (!track.duration && fast[0].duration) track.duration = fast[0].duration;
      if (!track.thumbnail && fast[0].thumbnail) track.thumbnail = fast[0].thumbnail;
      return track.streamUrl;
    }
  } catch {
    // Fall through to yt-dlp
  }

  // 2) yt-dlp YouTube fallback
  try {
    const data = await runYtDlpJson(`ytsearch1:${query}`, ["--flat-playlist"]);
    const first = Array.isArray(data.entries) ? data.entries[0] : data;
    if (first?.id || first?.webpage_url || first?.url) {
      const resolvedUrl =
        first.webpage_url ||
        (first.url?.startsWith("http")
          ? first.url
          : `https://www.youtube.com/watch?v=${first.id}`);
      track.streamUrl = resolvedUrl;
      track.needsResolve = false;
      if (!track.duration && first.duration) track.duration = Number(first.duration);
      if (!track.thumbnail && first.thumbnail) track.thumbnail = first.thumbnail;
      return resolvedUrl;
    }
  } catch (err) {
    console.warn(`⚠️ YT stream match failed for "${track.title}", trying SoundCloud... (${err.message})`);
  }

  // 3) SoundCloud fallback
  const scData = await runYtDlpJson(`scsearch1:${track.title} ${track.artist}`, [
    "--flat-playlist",
  ]);
  const scFirst = Array.isArray(scData.entries) ? scData.entries[0] : scData;
  if (scFirst?.webpage_url || scFirst?.url) {
    track.streamUrl = scFirst.webpage_url || scFirst.url;
    track.needsResolve = false;
    return track.streamUrl;
  }

  throw new Error(`Could not find playable audio source for "${track.title}".`);
}

// ============================================================
// BACKGROUND PREFETCHER + ULTRA-FAST SSD-CACHED OPUS PIPELINE
// • Cached/Prefetched tracks start in ~80ms (ZERO yt-dlp wait!)
// • Live streams tee into bounded 200MB LRU SSD cache while playing
// • Strict FFmpeg protocol_whitelist + yt-dlp `--` arg guard
// ============================================================
const PREBUFFER_BYTES = 12 * 1024; // ~0.75s prebuffer for snappy startup + zero stutter
const inflightPrefetches = new Set();

function prefetchTrackToCache(track) {
  if (!track || track.source === "direct") return;
  if (track.duration && track.duration > 1800) return; // Don't prefetch >30m mixes

  (async () => {
    try {
      await resolvePlayableStreamTarget(track);
      const streamUrl = track.streamUrl;
      if (!streamUrl || getCachedAudioPath(streamUrl)) return;
      if (inflightPrefetches.has(streamUrl)) return;
      inflightPrefetches.add(streamUrl);

      ensureAudioCacheDir();
      const targetPath = audioCachePathForUrl(streamUrl);
      const tmpPath = `${targetPath}.${process.pid}.${Date.now()}.part`;
      const out = fs.createWriteStream(tmpPath);
      let bytes = 0;
      let aborted = false;

      const dl = spawn(
        YTDLP_BIN,
        [
          ...buildYtDlpBaseArgs(),
          "--no-playlist",
          "--buffer-size",
          "64K",
          "--http-chunk-size",
          "2M",
          "-f",
          "bestaudio[acodec=opus]/bestaudio/best",
          "-o",
          "-",
          "--",
          streamUrl,
        ],
        { stdio: ["ignore", "pipe", "ignore"], windowsHide: true },
      );

      const killTimer = setTimeout(() => {
        aborted = true;
        safeKill(dl);
      }, 30000);

      dl.stdout.on("data", (chunk) => {
        bytes += chunk.length;
        if (bytes > CONFIG.AUDIO_CACHE_MAX_FILE_BYTES) {
          aborted = true;
          safeKill(dl);
          return;
        }
        if (!out.destroyed) out.write(chunk);
      });

      dl.on("close", (code) => {
        clearTimeout(killTimer);
        out.end(() => {
          inflightPrefetches.delete(streamUrl);
          if (!aborted && code === 0 && bytes >= 8192) {
            try {
              fs.renameSync(tmpPath, targetPath);
              pruneAudioCache();
            } catch {
              fs.unlink(tmpPath, () => {});
            }
          } else {
            fs.unlink(tmpPath, () => {});
          }
        });
      });

      dl.on("error", () => {
        clearTimeout(killTimer);
        out.destroy();
        fs.unlink(tmpPath, () => {});
        inflightPrefetches.delete(streamUrl);
      });
    } catch {
      if (track.streamUrl) inflightPrefetches.delete(track.streamUrl);
    }
  })();
}

function createTrackAudioPipeline(
  track,
  { filterKey = "off", seekSec = 0, volume = CONFIG.DEFAULT_VOLUME } = {},
) {
  return new Promise(async (resolve, reject) => {
    const filterDef = AUDIO_FILTERS[filterKey] || AUDIO_FILTERS.off;
    const isDirect = track.source === "direct";
    const cachedFile = !isDirect ? getCachedAudioPath(track.streamUrl) : null;

    if (isDirect) {
      try {
        await assertSafeExternalUrl(track.streamUrl);
      } catch (secErr) {
        return reject(secErr);
      }
    }

    const ffmpegArgs = [
      "-hide_banner",
      "-loglevel",
      "error",
      "-thread_queue_size",
      "4096",
      "-probesize",
      "512K",
      "-analyzeduration",
      "500000",
    ];

    if (cachedFile) {
      // INSTANT SSD CACHE PLAYBACK (~80ms startup, zero yt-dlp wait!)
      ffmpegArgs.push("-protocol_whitelist", "file,pipe");
      if (seekSec > 0) ffmpegArgs.push("-ss", String(seekSec));
      ffmpegArgs.push("-i", cachedFile);
    } else if (isDirect) {
      ffmpegArgs.push(
        "-protocol_whitelist",
        "http,https,tcp,tls,crypto,pipe",
        "-reconnect",
        "1",
        "-reconnect_streamed",
        "1",
        "-reconnect_delay_max",
        "5",
      );
      if (seekSec > 0) ffmpegArgs.push("-ss", String(seekSec));
      ffmpegArgs.push("-i", track.streamUrl);
    } else {
      ffmpegArgs.push("-protocol_whitelist", "pipe,file");
      ffmpegArgs.push("-i", "pipe:0");
      if (seekSec > 0) ffmpegArgs.push("-ss", String(seekSec));
    }

    // Build unified native FFmpeg audio filter chain (8D / filters + native volume + soft limiter)
    const afParts = [];
    if (filterDef.af) afParts.push(filterDef.af);
    const volRatio = Math.max(0, Math.min(2, (Number(volume) || 80) / 100));
    if (Math.abs(volRatio - 1) > 0.01) {
      afParts.push(`volume=${volRatio.toFixed(2)}`);
    }
    if (afParts.length > 0) {
      afParts.push("alimiter=limit=0.95");
      ffmpegArgs.push("-af", afParts.join(","));
    }

    // Encode directly to OggOpus in C (skips slow JS opusscript & prevents VPS stuttering!)
    ffmpegArgs.push(
      "-vn",
      "-ar",
      "48000",
      "-ac",
      "2",
      "-threads",
      "1",
      "-c:a",
      "libopus",
      "-b:a",
      "96k",
      "-vbr",
      "on",
      "-compression_level",
      "0",
      "-frame_duration",
      "20",
      "-application",
      "audio",
      "-f",
      "ogg",
      "pipe:1",
    );

    const needsPipe = !cachedFile && !isDirect;
    const ffmpeg = spawn(FFMPEG_BIN, ffmpegArgs, {
      stdio: [needsPipe ? "pipe" : "ignore", "pipe", "pipe"],
      windowsHide: true,
    });

    // Large 2MB jitter buffer with real Node stream backpressure
    const outputStream = new PassThrough({ highWaterMark: 2 * 1024 * 1024 });
    let ytdlp = null;
    let cacheWriteStream = null;
    let cacheTmpPath = null;
    let cacheBytes = 0;
    let cacheAborted = false;
    let settled = false;
    let lastErr = "";
    let prebufferChunks = [];
    let prebufferBytes = 0;

    const cleanupCacheTmp = () => {
      if (cacheWriteStream) {
        try { cacheWriteStream.destroy(); } catch {}
        cacheWriteStream = null;
      }
      if (cacheTmpPath) {
        fs.unlink(cacheTmpPath, () => {});
        cacheTmpPath = null;
      }
    };

    const cleanup = () => {
      cacheAborted = true;
      safeKill(ytdlp);
      safeKill(ffmpeg);
      cleanupCacheTmp();
      if (!outputStream.destroyed) outputStream.destroy();
    };

    const failEarly = (reason) => {
      if (settled) return;
      settled = true;
      clearTimeout(startupTimer);
      cleanup();
      reject(new Error(reason || lastErr || "Audio stream failed to start"));
    };

    const startPlaybackNow = () => {
      if (settled) return;
      settled = true;
      clearTimeout(startupTimer);

      for (const c of prebufferChunks) {
        if (!outputStream.destroyed) outputStream.write(c);
      }
      prebufferChunks = [];

      ffmpeg.stdout.removeListener("data", onPrebufferData);
      ffmpeg.stdout.pipe(outputStream);

      const resource = createAudioResource(outputStream, {
        inputType: StreamType.OggOpus,
        inlineVolume: false,
        metadata: track,
      });
      resolve({ resource, cleanup, fromCache: Boolean(cachedFile) });
    };

    const startupTimer = setTimeout(() => {
      if (prebufferBytes > 0) {
        startPlaybackNow();
      } else {
        failEarly("Audio stream timed out while buffering");
      }
    }, 25000);

    if (needsPipe) {
      const ytdlpArgs = [
        ...buildYtDlpBaseArgs(),
        "--no-playlist",
        "--buffer-size",
        "64K",
        "--http-chunk-size",
        "2M",
        "-f",
        "bestaudio[acodec=opus]/bestaudio/best",
        "-o",
        "-",
        "--",
        track.streamUrl,
      ];
      ytdlp = spawn(YTDLP_BIN, ytdlpArgs, {
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
      });

      // Simultaneously tee raw audio into local SSD cache while streaming live
      if (!track.duration || track.duration <= 1800) {
        try {
          ensureAudioCacheDir();
          const finalCachePath = audioCachePathForUrl(track.streamUrl);
          cacheTmpPath = `${finalCachePath}.${process.pid}.${Date.now()}.part`;
          cacheWriteStream = fs.createWriteStream(cacheTmpPath);
          cacheWriteStream.on("error", () => {
            cacheAborted = true;
            cleanupCacheTmp();
          });
        } catch {
          cacheWriteStream = null;
          cacheTmpPath = null;
        }
      }

      ytdlp.stdout.on("data", (chunk) => {
        if (cacheWriteStream && !cacheAborted) {
          cacheBytes += chunk.length;
          if (cacheBytes > CONFIG.AUDIO_CACHE_MAX_FILE_BYTES) {
            cacheAborted = true;
            cleanupCacheTmp();
          } else if (!cacheWriteStream.destroyed) {
            cacheWriteStream.write(chunk);
          }
        }
      });

      ytdlp.stdout.pipe(ffmpeg.stdin);
      ffmpeg.stdin.on("error", () => {});
      ytdlp.stdout.on("error", () => {});
      ytdlp.stderr.on("data", (chunk) => {
        const msg = chunk.toString().trim();
        if (msg && /error/i.test(msg)) {
          lastErr = msg;
          console.error(`[yt-dlp] ${msg}`);
        }
      });
      ytdlp.on("error", (err) => failEarly(`yt-dlp spawn error: ${err.message}`));
      ytdlp.on("close", (code) => {
        if (!ffmpeg.stdin.destroyed) ffmpeg.stdin.end();
        if (cacheWriteStream && cacheTmpPath) {
          const finishedTmp = cacheTmpPath;
          const ws = cacheWriteStream;
          cacheWriteStream = null;
          cacheTmpPath = null;
          ws.end(() => {
            if (!cacheAborted && code === 0 && cacheBytes >= 8192) {
              try {
                fs.renameSync(finishedTmp, audioCachePathForUrl(track.streamUrl));
                pruneAudioCache();
              } catch {
                fs.unlink(finishedTmp, () => {});
              }
            } else {
              fs.unlink(finishedTmp, () => {});
            }
          });
        }
        if (!settled && code !== 0 && prebufferBytes === 0) {
          failEarly(lastErr || `yt-dlp exited with code ${code}`);
        }
      });
    }

    ffmpeg.stderr.on("data", (chunk) => {
      const msg = chunk.toString().trim();
      if (msg) {
        if (!lastErr) lastErr = msg;
        console.error(`[ffmpeg] ${msg}`);
      }
    });
    ffmpeg.on("error", (err) => failEarly(`ffmpeg spawn error: ${err.message}`));

    function onPrebufferData(chunk) {
      prebufferChunks.push(chunk);
      prebufferBytes += chunk.length;
      if (prebufferBytes >= PREBUFFER_BYTES) {
        startPlaybackNow();
      }
    }

    ffmpeg.stdout.on("data", onPrebufferData);

    ffmpeg.stdout.on("end", () => {
      if (!settled) {
        if (prebufferBytes > 0) {
          startPlaybackNow();
          if (!outputStream.destroyed) outputStream.end();
        } else {
          failEarly(lastErr || "No audio data received from source");
        }
      }
    });

    ffmpeg.on("close", (code) => {
      if (!settled) {
        if (prebufferBytes > 0) {
          startPlaybackNow();
          if (!outputStream.destroyed) outputStream.end();
        } else {
          failEarly(lastErr || `ffmpeg exited with code ${code}`);
        }
      }
    });
  });
}

// ============================================================
// DUAL-BOT SIMULTANEOUS MUSIC QUEUE CONTROLLER (Bot 1 + Bot 2)
// Both DISCORD_TOKEN (Rainfall) & DISCORD_TOKEN1 (HinataCore)
// run simultaneously with isolated @discordjs/voice groups!
// ============================================================
const botWorkers = []; // Populated below when Discord clients initialize

function findQueueByVc(guildId, vcId) {
  if (!vcId) return null;
  for (const w of botWorkers) {
    const q = w.queues.get(guildId);
    if (q && !q.destroyed && q.voiceChannel?.id === vcId) return q;
  }
  return null;
}

function findAnyActiveQueue(guildId) {
  for (const w of botWorkers) {
    const q = w.queues.get(guildId);
    if (q && !q.destroyed) return q;
  }
  return null;
}

function allocateWorkerForVc(guildId, vcId, preferIdx = null) {
  // 1) Reuse whichever bot is already inside this voice channel
  const existing = findQueueByVc(guildId, vcId);
  if (existing) return { worker: existing.worker, queue: existing };

  // 2) Pick an idle bot worker present in this guild
  const ordered =
    preferIdx !== null && botWorkers[preferIdx]
      ? [botWorkers[preferIdx], ...botWorkers.filter((_, i) => i !== preferIdx)]
      : [...botWorkers];

  for (const w of ordered) {
    if (!w.ready) continue;
    if (!w.client.guilds.cache.has(guildId)) continue;
    const activeQ = w.queues.get(guildId);
    if (!activeQ || activeQ.destroyed) {
      return { worker: w, queue: null };
    }
  }

  const busyList = botWorkers
    .map((w) => {
      const q = w.queues.get(guildId);
      return q && !q.destroyed ? `**${w.name}** in <#${q.voiceChannel.id}>` : null;
    })
    .filter(Boolean);

  return {
    error:
      busyList.length > 0
        ? `⚠️ All music bots are currently busy (${busyList.join(" · ")}). Join one of those channels!`
        : "⚠️ No music bot is available in this server right now.",
  };
}

async function createQueueOnWorker(worker, guildId, textChannelId, voiceChannelId) {
  const wGuild =
    worker.client.guilds.cache.get(guildId) ||
    (await worker.client.guilds.fetch(guildId).catch(() => null));
  if (!wGuild) throw new Error(`${worker.name} is not in this server.`);
  const wVc =
    wGuild.channels.cache.get(voiceChannelId) ||
    (await wGuild.channels.fetch(voiceChannelId).catch(() => null));
  if (!wVc || wVc.type !== ChannelType.GuildVoice) {
    throw new Error(`${worker.name} cannot access that voice channel.`);
  }
  const wTc =
    wGuild.channels.cache.get(textChannelId) ||
    (await wGuild.channels.fetch(textChannelId).catch(() => null));

  const q = new GuildMusicQueue(worker, wGuild, wTc, wVc);
  worker.queues.set(guildId, q);
  return q;
}

class GuildMusicQueue {
  constructor(worker, guild, textChannel, voiceChannel) {
    this.worker = worker;
    this.botClient = worker.client;
    this.guild = guild;
    this.guildId = guild.id;
    this.textChannel = textChannel;
    this.voiceChannel = voiceChannel;
    this.tracks = [];
    this.current = null;
    this.history = [];
    this.volume = CONFIG.DEFAULT_VOLUME;
    this.loopMode = "off"; // "off" | "track" | "queue"
    this.filter = "off";
    this.stay247 = false;
    this.autoplay = true; // Automatic smart related-song playback enabled by default!
    this.seekOffsetSec = 0;
    this.startedAt = 0;
    this.pausedAt = 0;
    this.nowPlayingMsg = null;
    this.pendingLoadingMsg = null;
    this.progressTimer = null;
    this.autoPausedByEmptyVc = false;
    this.activeCleanup = null;
    this.idleTimer = null;
    this.suppressNextIdle = false;
    this.lastFromCache = false;
    this.lastFetchMs = 0;
    this.destroyed = false;

    this.player = createAudioPlayer({
      behaviors: {
        noSubscriber: NoSubscriberBehavior.Pause,
        maxMissedFrames: 100, // 2s jitter tolerance to prevent cutting on VPS
      },
    });

    this.lockScope = `voice_b${worker.idx}`;
    this.voiceLock = botLock.acquireServerLock({
      guildId: guild.id,
      scope: this.lockScope,
      botName: `music.js:${worker.name}`,
      taskName: `${worker.name} Music in #${voiceChannel.name}`,
      ttlMs: 3 * 60 * 60 * 1000,
    });

    this.connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
      group: `bot_${worker.idx}`, // CRITICAL: isolates Bot 1 & Bot 2 voice sessions in @discordjs/voice!
    });

    this.connection.subscribe(this.player);
    this.bindEvents();
  }

  bindEvents() {
    this.connection.on(VoiceConnectionStatus.Disconnected, async () => {
      if (this.destroyed) return;
      try {
        await Promise.race([
          entersState(this.connection, VoiceConnectionStatus.Signalling, 5000),
          entersState(this.connection, VoiceConnectionStatus.Connecting, 5000),
        ]);
      } catch {
        if (this.destroyed) return;
        // Automatic 24/7 self-healing reconnect if voice connection drops
        if (this.stay247 && this.voiceChannel) {
          try {
            this.connection.rejoin({
              channelId: this.voiceChannel.id,
              selfDeaf: true,
              selfMute: false,
            });
            return;
          } catch {}
        }
        this.destroy();
      }
    });

    this.player.on(AudioPlayerStatus.Idle, async () => {
      if (this.destroyed) return;
      if (this.suppressNextIdle) {
        this.suppressNextIdle = false;
        return;
      }
      this.stopProgressUpdater();
      this.cleanupStream();

      const finished = this.current;
      if (finished) {
        if (this.loopMode === "track") {
          this.tracks.unshift(finished);
        } else if (this.loopMode === "queue") {
          this.tracks.push(finished);
        } else {
          this.history.unshift(finished);
          if (this.history.length > 25) this.history.pop();
        }
      }

      this.current = null;
      await this.playNext();
    });

    this.player.on("error", async (err) => {
      console.error(`❌ [${this.guild.name}] AudioPlayer error:`, err.message);
      this.cleanupStream();
      this.textChannel
        ?.send(`⚠️ Skipped **${this.current?.title || "track"}** due to stream error: \`${err.message}\``)
        .catch(() => {});
      this.current = null;
      await this.playNext();
    });
  }

  cleanupStream() {
    if (this.activeCleanup) {
      this.activeCleanup();
      this.activeCleanup = null;
    }
  }

  clearIdleTimer() {
    if (this.idleTimer) {
      clearTimeout(this.idleTimer);
      this.idleTimer = null;
    }
  }

  stopProgressUpdater() {
    if (this.progressTimer) {
      clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }

  startProgressUpdater() {
    this.stopProgressUpdater();
    this.progressTimer = setInterval(async () => {
      if (this.destroyed || !this.current || !this.nowPlayingMsg) {
        this.stopProgressUpdater();
        return;
      }
      if (this.player.state.status !== AudioPlayerStatus.Playing) return;
      if (!this.current.duration || this.current.duration <= 0) return;
      try {
        await this.nowPlayingMsg.edit(this.buildNowPlayingPayload({ includeFile: false }));
      } catch {
        this.stopProgressUpdater();
      }
    }, 15000);
    this.progressTimer.unref?.();
  }

  scheduleIdleDisconnect() {
    this.clearIdleTimer();
    if (this.stay247) return;
    this.idleTimer = setTimeout(() => {
      if (this.destroyed || this.stay247) return;
      const vc = this.guild.channels.cache.get(this.voiceChannel.id);
      const humans = vc ? vc.members.filter((m) => !m.user.bot).size : 0;
      if ((!this.current && this.tracks.length === 0) || humans === 0) {
        this.textChannel
          ?.send(
            withHinataThumb(
              new EmbedBuilder()
                .setColor(HINATA_THEME.SAPPHIRE)
                .setAuthor({
                  name: `🌙 ${HINATA_THEME.BRAND} • Auto-Leave`,
                  iconURL: client.user?.displayAvatarURL?.(),
                })
                .setDescription("💤 Voice channel inactive for 3 minutes — automatically disconnecting."),
            ),
          )
          .catch(() => {});
        this.destroy();
      }
    }, CONFIG.IDLE_DISCONNECT_MS);
  }

  getElapsedSeconds() {
    if (!this.current || !this.startedAt) return 0;
    const ref = this.pausedAt || Date.now();
    return Math.max(0, this.seekOffsetSec + Math.floor((ref - this.startedAt) / 1000));
  }

  async playNext(seekSec = 0) {
    if (this.destroyed) return;
    this.clearIdleTimer();

    if (this.tracks.length === 0) {
      // 24/7 MULTI-SONG CONTINUOUS ROTATION: keep music playing endlessly when 24/7 is ON!
      if (this.stay247) {
        for (let tries = 0; tries < 3; tries++) {
          const nextQuery = pickNext247Query(this.guildId, this.history[0]?.title || "");
          if (!nextQuery) break;
          try {
            const { tracks: resolved } = await resolveInput(nextQuery, "24/7 Radio");
            if (resolved && resolved.length > 0) {
              this.tracks.push(resolved[0]);
              break;
            }
          } catch {
            // Try next song in 24/7 rotation
          }
        }
      }

      if (this.tracks.length === 0 && this.autoplay && this.history.length > 0) {
        const seed = this.history[0];
        try {
          const suggestions = await searchTracks(
            `${seed.artist} ${seed.title} mix`,
            "Autoplay",
            5,
          );
          const recentTitles = new Set(
            this.history.slice(0, 8).map((t) => t.title.toLowerCase()),
          );
          const pick =
            suggestions.find((s) => !recentTitles.has(s.title.toLowerCase())) ||
            suggestions[0];
          if (pick) {
            this.tracks.push(pick);
          }
        } catch {
          // Ignore autoplay failure
        }
      }
    }

    if (this.tracks.length === 0) {
      if (this.stay247) {
        // Retry 24/7 rotation cleanly after 4 seconds so it NEVER goes silent!
        setTimeout(() => {
          if (!this.destroyed && this.stay247 && !this.current && this.tracks.length === 0) {
            this.playNext().catch(() => { });
          }
        }, 4000);
        return;
      }
      this.scheduleIdleDisconnect();
      return;
    }

    const nextTrack = this.tracks.shift();
    this.current = nextTrack;
    this.seekOffsetSec = seekSec;
    this.pausedAt = 0;
    const tStart = Date.now();

    try {
      await Promise.all([
        entersState(this.connection, VoiceConnectionStatus.Ready, 15000),
        resolvePlayableStreamTarget(nextTrack),
      ]);

      this.cleanupStream();
      let pipeline;
      try {
        pipeline = await createTrackAudioPipeline(nextTrack, {
          filterKey: this.filter,
          seekSec,
          volume: this.volume,
        });
      } catch (primaryErr) {
        // Automatic self-healing: if a cached file failed, purge it and retry streaming fresh!
        const badCache = getCachedAudioPath(nextTrack.streamUrl);
        if (badCache) {
          try { fs.unlinkSync(badCache); } catch {}
          try {
            pipeline = await createTrackAudioPipeline(nextTrack, {
              filterKey: this.filter,
              seekSec,
              volume: this.volume,
            });
          } catch {
            pipeline = null;
          }
        }
        // Automatic SoundCloud fallback if YouTube requires sign-in / returns 403 on VPS IP
        if (!pipeline && nextTrack.source !== "soundcloud" && nextTrack.source !== "direct") {
          console.warn(
            `⚠️ Primary stream failed for "${nextTrack.title}" (${primaryErr.message}). Trying SoundCloud fallback...`,
          );
          const cleanTitle = String(nextTrack.title || "")
            .replace(/\((official\s*(music\s*)?(video|audio|lyric(s)?|visualizer|mv)|lyrics?|hd|4k|full\s*(song|video|audio)|prod\.?[^)]*)\)/gi, " ")
            .replace(/\[(official\s*(music\s*)?(video|audio|lyric(s)?|mv)|lyrics?|hd|4k)[^\]]*\]/gi, " ")
            .replace(/\|.*$/g, " ")
            .replace(/[^\p{L}\p{N}\s'-]/gu, " ")
            .replace(/\s+/g, " ")
            .trim();
          const cleanArtist = nextTrack.artist && nextTrack.artist !== "Unknown Artist"
            ? String(nextTrack.artist).replace(/\s*-\s*Topic$/i, "").trim()
            : "";
          const queries = Array.from(
            new Set([
              `${cleanTitle} ${cleanArtist}`.trim(),
              cleanTitle,
              `${nextTrack.title}`.trim(),
            ].filter(Boolean)),
          );
          let scEntry = null;
          for (const q of queries) {
            try {
              const scData = await runYtDlpJson(`scsearch3:${q}`, ["--flat-playlist"]);
              const entries = Array.isArray(scData.entries) ? scData.entries : [scData];
              scEntry = entries.find((e) => e && (e.webpage_url || e.url));
              if (scEntry) break;
            } catch {
              // try next cleaned query
            }
          }
          if (!scEntry?.webpage_url && !scEntry?.url) throw primaryErr;
          nextTrack.streamUrl = scEntry.webpage_url || scEntry.url;
          pipeline = await createTrackAudioPipeline(nextTrack, {
            filterKey: this.filter,
            seekSec,
            volume: this.volume,
          });
        } else if (!pipeline) {
          throw primaryErr;
        }
      }

      const { resource, cleanup, fromCache } = pipeline;
      this.activeCleanup = cleanup;
      this.resource = resource;
      this.lastFromCache = Boolean(fromCache);
      this.lastFetchMs = Date.now() - tStart;

      this.startedAt = Date.now();
      this.player.play(resource);
      await this.sendNowPlayingMessage();
      this.startProgressUpdater();

      // Auto-clean temporary "Loading..." status message once Now Playing card is posted
      if (this.pendingLoadingMsg) {
        const tmpMsg = this.pendingLoadingMsg;
        this.pendingLoadingMsg = null;
        tmpMsg.delete().catch(() => {});
      }

      // Background prefetch next track (or auto-queue a related track if Autoplay/247 is active!)
      this.prefetchNext();
    } catch (err) {
      console.error(`❌ Failed playing "${nextTrack.title}":`, err.message);
      this.textChannel
        ?.send(
          withHinataThumb(
            new EmbedBuilder()
              .setColor(HINATA_THEME.BLOOD_RED)
              .setAuthor({
                name: `🌙 ${HINATA_THEME.BRAND} • Playback Error`,
                iconURL: client.user?.displayAvatarURL?.(),
              })
              .setDescription(
                `❌ Could not play **${safeText(nextTrack.title, 120)}**\n` +
                  `\`${sanitizePublicError(err)}\``,
              ),
          ),
        )
        .catch(() => {});
      this.current = null;
      await this.playNext();
    }
  }

  prefetchNext() {
    if (this.destroyed) return;
    if (this.tracks.length > 0) {
      prefetchTrackToCache(this.tracks[0]);
      return;
    }
    // Proactively auto-queue & prefetch next related song when Autoplay is ON (zero silence gap!)
    if (this.autoplay && !this.stay247 && this.current && this.loopMode === "off") {
      const seed = this.current;
      (async () => {
        try {
          const suggestions = await searchTracks(`${seed.artist} ${seed.title} songs`, "Autoplay", 5);
          if (this.destroyed || this.tracks.length > 0 || !this.autoplay) return;
          const seen = new Set([
            seed.title.toLowerCase(),
            ...this.history.slice(0, 10).map((t) => t.title.toLowerCase()),
          ]);
          const pick = suggestions.find((s) => !seen.has(s.title.toLowerCase())) || suggestions[0];
          if (pick) {
            this.tracks.push(pick);
            prefetchTrackToCache(pick);
          }
        } catch { }
      })();
    }
  }

  async replayWithOptions(seekSec = 0) {
    if (!this.current) return;
    const track = this.current;
    this.tracks.unshift(track);
    this.current = null;
    this.stopProgressUpdater();
    this.cleanupStream();
    if (this.player.state.status !== AudioPlayerStatus.Idle) {
      this.suppressNextIdle = true;
      this.player.stop(true);
    }
    await this.playNext(seekSec);
  }

  buildNowPlayingPayload({ includeFile = true } = {}) {
    const t = this.current;
    const meta = SOURCE_META[t.source] || SOURCE_META.other;
    const isPaused = this.player.state.status === AudioPlayerStatus.Paused;
    const filterLabel = (AUDIO_FILTERS[this.filter] || AUDIO_FILTERS.off).label;
    const loopLabel =
      this.loopMode === "track"
        ? "🔂 Track"
        : this.loopMode === "queue"
          ? "🔁 Queue"
          : "Off";

    // Dynamic Midnight Red-Blue palette (Crimson when live/playing, Sapphire when paused, Electric Blue on 8D/filter)
    const embedColor = isPaused
      ? HINATA_THEME.SAPPHIRE
      : this.filter !== "off"
        ? HINATA_THEME.ELECTRIC_BLUE
        : HINATA_THEME.CRIMSON;

    const statusBadge = isPaused ? "🔵 PAUSED" : "🔴 NOW PLAYING";
    const speedBadge = this.lastFromCache
      ? `⚡ SSD Cache (${this.lastFetchMs}ms)`
      : `🚀 Fast Stream (${(this.lastFetchMs / 1000).toFixed(1)}s)`;
    const linkLine = isHttpUrl(t.url)
      ? `🔗 **[Open on ${meta.name} ↗](${t.url})**`
      : `🎵 **${meta.name}**`;
    const nextUp = this.tracks[0]
      ? `\`${safeText(this.tracks[0].title, 58)}\``
      : "*Queue empty*";

    const modeTags = [];
    if (this.stay247) modeTags.push("♾️ `24/7`");
    if (this.autoplay) modeTags.push("📻 `Autoplay`");
    modeTags.push("🔒 `Secured`");

    const embed = new EmbedBuilder()
      .setColor(embedColor)
      .setAuthor({
        name: `🌙 ${this.botClient?.user?.username || HINATA_THEME.BRAND} • ${statusBadge}`,
        iconURL: this.botClient?.user?.displayAvatarURL?.(),
      })
      .setTitle(`✦ ${safeText(t.title, 240)}`)
      .setURL(isHttpUrl(t.url) ? t.url : null)
      .setDescription(
        `${HINATA_THEME.DIVIDER}\n` +
          `${linkLine} · ${modeTags.join(" · ")}\n\n` +
          `${buildProgressBar(this.getElapsedSeconds(), t.duration)}\n` +
          `${HINATA_THEME.DIVIDER}`,
      )
      .addFields(
        { name: "🎤 Artist", value: safeText(t.artist, 80) || "Unknown", inline: true },
        { name: "🔊 Volume", value: `**${this.volume}%**`, inline: true },
        { name: "🔁 Loop", value: `**${loopLabel}**`, inline: true },
        { name: "🎛️ Audio FX", value: `**${filterLabel}**`, inline: true },
        { name: "⚡ Engine", value: `**${speedBadge}**`, inline: true },
        { name: "⏭️ Up Next", value: nextUp, inline: true },
      )
      .setFooter({
        text: `🌙 Hinata Midnight Edition • Requested by ${safeText(t.requestedBy, 50)} • ${this.tracks.length} queued`,
        iconURL: t.requesterAvatar || client.user?.displayAvatarURL?.(),
      })
      .setTimestamp();

    if (HINATA_THUMB_BUFFER) {
      embed.setThumbnail(HINATA_THUMB_URI);
    } else if (t.thumbnail && isHttpUrl(t.thumbnail)) {
      embed.setThumbnail(t.thumbnail);
    }

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("music_replay")
        .setEmoji("⏮️")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_pause")
        .setEmoji(isPaused ? "▶️" : "⏸️")
        .setLabel(isPaused ? "Resume" : "Pause")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("music_skip")
        .setEmoji("⏭️")
        .setLabel("Skip")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_loop")
        .setEmoji("🔁")
        .setLabel(this.loopMode === "off" ? "Loop" : `Loop: ${this.loopMode}`)
        .setStyle(this.loopMode === "off" ? ButtonStyle.Secondary : ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("music_stop")
        .setEmoji("⏹️")
        .setStyle(ButtonStyle.Danger),
    );

    const is8dActive = this.filter.startsWith("8d");
    const isBassActive = this.filter === "bassboost";

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("music_8d")
        .setEmoji("🎧")
        .setLabel(is8dActive ? "8D: ON" : "8D Sound")
        .setStyle(is8dActive ? ButtonStyle.Primary : ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_bass")
        .setEmoji("🔊")
        .setLabel(isBassActive ? "Bass: ON" : "Bass Boost")
        .setStyle(isBassActive ? ButtonStyle.Danger : ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_autoplay")
        .setEmoji("📻")
        .setLabel(this.autoplay ? "Auto: ON" : "Auto: OFF")
        .setStyle(this.autoplay ? ButtonStyle.Primary : ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_shuffle")
        .setEmoji("🔀")
        .setLabel("Shuffle")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_queue")
        .setEmoji("📜")
        .setLabel(`Queue (${this.tracks.length})`)
        .setStyle(ButtonStyle.Primary),
    );

    if (!includeFile) {
      if (HINATA_THUMB_BUFFER) embed.setThumbnail(HINATA_THUMB_URI);
      return { embeds: [embed], components: [row, row2] };
    }
    return withHinataThumb(embed, { components: [row, row2] });
  }

  async sendNowPlayingMessage() {
    if (!this.textChannel || !this.current) return;
    try {
      if (this.nowPlayingMsg) {
        await this.nowPlayingMsg.edit({ components: [] }).catch(() => {});
      }
      this.nowPlayingMsg = await this.textChannel.send(this.buildNowPlayingPayload({ includeFile: true }));
    } catch {
      // Ignore missing permission
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    this.stopProgressUpdater();
    this.clearIdleTimer();
    this.cleanupStream();
    this.tracks = [];
    this.current = null;
    try {
      this.player.stop(true);
    } catch {}
    try {
      this.connection.destroy();
    } catch {}
    if (this.voiceLock?.ok) {
      this.voiceLock.release();
    } else {
      botLock.releaseServerLock(this.guildId, this.lockScope || "voice", `music.js:${this.worker?.name || ""}`);
    }
    this.worker?.queues?.delete(this.guildId);
  }
}

// ============================================================
// DISCORD CLIENTS (DUAL-BOT SIMULTANEOUS ENGINE) & INTERACTIONS
// ============================================================
function createMusicDiscordClient() {
  return new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
    allowedMentions: { parse: [] },
  });
}

for (let i = 0; i < CONFIG.TOKENS.length; i++) {
  const c = createMusicDiscordClient();
  const worker = {
    idx: i,
    token: CONFIG.TOKENS[i],
    client: c,
    queues: new Map(),
    ready: false,
    name: i === 0 ? "Bot-1" : `Bot-${i + 1}`,
  };
  botWorkers.push(worker);
}

const client = botWorkers[0].client; // Primary command listener

function bindWorkerLifecycle(worker) {
  const wc = worker.client;

  wc.once("clientReady", async () => {
    worker.ready = true;
    worker.name = wc.user?.username || worker.name;
    console.log(
      `🎵 [Dual-Bot #${worker.idx + 1}] Logged in as ${wc.user.tag} (${wc.guilds.cache.size} servers)`,
    );
    if (worker.idx === 0) {
      console.log(`⚡ Prefix: ${CONFIG.PREFIX} (Dual-Bot Active: ${botWorkers.length} bots) | Platform: ${process.platform}`);
      console.log(`🔧 yt-dlp: ${YTDLP_BIN} | ffmpeg: ${FFMPEG_BIN}`);
      if (CONFIG.COOKIES_FILE) {
        console.log(`🍪 YouTube cookies loaded from: ${CONFIG.COOKIES_FILE}`);
      }

      // Auto-rejoin & resume saved 24/7 Multi-Song servers on primary worker
      const store = load247Store();
      for (const [gid, cfg] of Object.entries(store)) {
        if (!cfg?.enabled || !cfg.voiceChannelId) continue;
        try {
          const guild = wc.guilds.cache.get(gid) || (await wc.guilds.fetch(gid).catch(() => null));
          if (!guild) continue;
          const vc = guild.channels.cache.get(cfg.voiceChannelId) || (await guild.channels.fetch(cfg.voiceChannelId).catch(() => null));
          if (!vc || vc.type !== ChannelType.GuildVoice) continue;
          const tc =
            (cfg.textChannelId && (guild.channels.cache.get(cfg.textChannelId) || (await guild.channels.fetch(cfg.textChannelId).catch(() => null)))) ||
            channelRouter.resolveRouteChannel(guild, "botembeds", null) ||
            guild.channels.cache.find((ch) => ch.isTextBased?.());
          if (!tc) continue;

          const queue = new GuildMusicQueue(worker, guild, tc, vc);
          queue.stay247 = true;
          queue.autoplay = true;
          worker.queues.set(gid, queue);
          console.log(`♾️ Auto-resumed 24/7 Multi-Song Radio on ${worker.name} in ${guild.name} (#${vc.name})`);
          queue.playNext().catch(() => {});
        } catch (err) {
          console.warn(`⚠️ Could not auto-resume 24/7 for guild ${gid}:`, err.message);
        }
      }
    }
  });

  // Each bot handles button interactions on its OWN Now Playing messages!
  wc.on("interactionCreate", async (interaction) => {
    if (!interaction.isButton()) return;
    if (!interaction.customId.startsWith("music_")) return;

    const queue = worker.queues.get(interaction.guildId);
    if (!queue || !queue.current) {
      return interaction.reply({
        content: "❌ Nothing is currently playing on this bot.",
        ephemeral: true,
      });
    }

    const memberVc = interaction.member?.voice?.channel;
    if (!memberVc || memberVc.id !== queue.voiceChannel.id) {
      return interaction.reply({
        content: `⚠️ Join <#${queue.voiceChannel.id}> to control **${worker.name}**!`,
        ephemeral: true,
      });
    }

    switch (interaction.customId) {
      case "music_replay":
        await interaction.deferUpdate();
        await queue.replayWithOptions(0);
        break;
      case "music_pause":
        if (queue.player.state.status === AudioPlayerStatus.Paused) {
          queue.player.unpause();
          queue.autoPausedByEmptyVc = false;
          if (queue.pausedAt) {
            queue.startedAt += Date.now() - queue.pausedAt;
            queue.pausedAt = 0;
          }
        } else {
          queue.player.pause();
          queue.autoPausedByEmptyVc = false;
          queue.pausedAt = Date.now();
        }
        await interaction.update(queue.buildNowPlayingPayload({ includeFile: false }));
        break;
      case "music_skip":
        await interaction.reply({
          content: `⏭️ **${safeText(interaction.user.username, 50)}** skipped **${safeText(queue.current.title, 100)}**.`,
        });
        setTimeout(() => interaction.deleteReply().catch(() => {}), 12000);
        queue.player.stop(true);
        break;
      case "music_loop": {
        const order = ["off", "track", "queue"];
        queue.loopMode = order[(order.indexOf(queue.loopMode) + 1) % order.length];
        await interaction.update(queue.buildNowPlayingPayload({ includeFile: false }));
        break;
      }
      case "music_autoplay": {
        queue.autoplay = !queue.autoplay;
        if (queue.autoplay) queue.prefetchNext();
        await interaction.update(queue.buildNowPlayingPayload({ includeFile: false }));
        break;
      }
      case "music_8d": {
        const elapsed = queue.getElapsedSeconds();
        queue.filter = queue.filter.startsWith("8d") ? "off" : "8d";
        await interaction.deferUpdate();
        await queue.replayWithOptions(elapsed);
        break;
      }
      case "music_bass": {
        const elapsed = queue.getElapsedSeconds();
        queue.filter = queue.filter === "bassboost" ? "off" : "bassboost";
        await interaction.deferUpdate();
        await queue.replayWithOptions(elapsed);
        break;
      }
      case "music_shuffle": {
        if (queue.tracks.length < 2) {
          return interaction.reply({
            content: "⚠️ Need at least 2 upcoming tracks in the queue to shuffle.",
            ephemeral: true,
          });
        }
        for (let i = queue.tracks.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [queue.tracks[i], queue.tracks[j]] = [queue.tracks[j], queue.tracks[i]];
        }
        await interaction.reply({
          content: `🔀 **${safeText(interaction.user.username, 50)}** shuffled **${queue.tracks.length}** tracks in queue!`,
        });
        break;
      }
      case "music_queue": {
        const slice = queue.tracks.slice(0, 10);
        const listText =
          slice.length > 0
            ? slice
                .map(
                  (t, i) =>
                    `**${i + 1}.** [${safeText(t.title, 70)}](${isHttpUrl(t.url) ? t.url : "https://youtube.com"}) \`[${formatDuration(t.duration)}]\``,
                )
                .join("\n")
            : "*No upcoming tracks in queue.*";
        const qEmbed = new EmbedBuilder()
          .setColor(HINATA_THEME.SAPPHIRE)
          .setAuthor({
            name: `🌙 ${worker.name} • Live Queue`,
            iconURL: wc.user?.displayAvatarURL?.(),
          })
          .setDescription(
            `${HINATA_THEME.DIVIDER}\n` +
              `🔴 **Now Playing:** ${safeText(queue.current.title, 90)}\n\n` +
              `🔵 **Up Next (${queue.tracks.length}):**\n${listText}`,
          )
          .setFooter({ text: `🌙 Hinata Midnight Edition • Loop: ${queue.loopMode}` });
        return interaction.reply(withHinataThumb(qEmbed, { ephemeral: true }));
      }
      case "music_stop":
        queue.destroy();
        await interaction.update(
          withHinataThumb(
            new EmbedBuilder()
              .setColor(HINATA_THEME.BLOOD_RED)
              .setAuthor({
                name: `🌙 ${worker.name} • Stopped`,
                iconURL: wc.user?.displayAvatarURL?.(),
              })
              .setDescription(`🛑 Playback stopped by **${safeText(interaction.user.username, 50)}**.`),
            { content: null, components: [] },
          ),
        );
        break;
    }
  });

  // Per-worker automatic VC move tracking + auto-pause/resume on empty VC
  wc.on("voiceStateUpdate", (oldState, newState) => {
    const guildId = (newState || oldState).guild.id;
    const queue = worker.queues.get(guildId);
    if (!queue || queue.destroyed) return;

    if (newState.id === wc.user?.id) {
      if (!newState.channelId) {
        if (queue.stay247 && queue.voiceChannel) {
          setTimeout(() => {
            if (!queue.destroyed && queue.stay247) {
              try {
                queue.connection.rejoin({ channelId: queue.voiceChannel.id, selfDeaf: true, selfMute: false });
              } catch {}
            }
          }, 3000);
        } else {
          queue.destroy();
        }
        return;
      }
      if (newState.channel && newState.channelId !== queue.voiceChannel.id) {
        queue.voiceChannel = newState.channel;
        if (queue.stay247 && worker.idx === 0) {
          updateGuild247(guildId, { voiceChannelId: newState.channelId });
        }
      }
      return;
    }

    if (queue.stay247) return;

    const vc = (newState || oldState).guild.channels.cache.get(queue.voiceChannel.id);
    if (!vc) return;
    const humans = vc.members.filter((m) => !m.user.bot).size;
    if (humans === 0) {
      if (queue.player.state.status === AudioPlayerStatus.Playing) {
        queue.player.pause();
        queue.pausedAt = Date.now();
        queue.autoPausedByEmptyVc = true;
        queue.nowPlayingMsg?.edit(queue.buildNowPlayingPayload({ includeFile: false })).catch(() => {});
      }
      queue.scheduleIdleDisconnect();
    } else {
      queue.clearIdleTimer();
      if (queue.autoPausedByEmptyVc && queue.player.state.status === AudioPlayerStatus.Paused) {
        queue.player.unpause();
        queue.autoPausedByEmptyVc = false;
        if (queue.pausedAt) {
          queue.startedAt += Date.now() - queue.pausedAt;
          queue.pausedAt = 0;
        }
        queue.nowPlayingMsg?.edit(queue.buildNowPlayingPayload({ includeFile: false })).catch(() => {});
      }
    }
  });
}

for (const w of botWorkers) {
  bindWorkerLifecycle(w);
}

// ============================================================
// PREFIX COMMAND HANDLER (%) — DUAL-BOT SIMULTANEOUS ROUTING
// ============================================================
async function handleMusicMessage(message, receiverWorker) {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(CONFIG.PREFIX)) return;

  // Prevent duplicate replies: if Bot 1 is in this server, ONLY Bot 1 parses prefix commands (and dispatches to Bot 1 or Bot 2!)
  if (receiverWorker.idx > 0 && botWorkers[0]?.ready && botWorkers[0].client.guilds.cache.has(message.guild.id)) {
    return;
  }

  const args = message.content.slice(CONFIG.PREFIX.length).trim().split(/\s+/);
  const cmd = (args.shift() || "").toLowerCase();
  const query = args.join(" ").trim();
  const guildId = message.guild.id;

  // %musichelp / %mhelp
  if (cmd === "musichelp" || cmd === "mhelp") {
    const p = CONFIG.PREFIX;
    const embed = new EmbedBuilder()
      .setColor(HINATA_THEME.CRIMSON)
      .setAuthor({
        name: `🌙 ${HINATA_THEME.BRAND} • Command Deck`,
        iconURL: client.user?.displayAvatarURL?.(),
      })
      .setTitle("🔴🔵 Midnight Red-Blue Music Suite")
      .setDescription(
        `${HINATA_THEME.DIVIDER}\n` +
          "Ultra-fast secured streaming from **YouTube, Spotify, Apple Music, Deezer, SoundCloud, Direct HTTPS Audio**, with **SSD Caching & Prefetch**!",
      )
      .addFields(
        {
          name: "🔴 Playback",
          value:
            `\`${p}play <song or URL>\` (\`${p}p\`) — Fast fetch & auto-pick free bot\n` +
            `\`${p}play2 <song or URL>\` (\`${p}p2\`) — Play specifically on Bot 2 (HinataCore)\n` +
            `\`${p}search <query>\` (\`${p}ms\`) — Pick from top 5 results\n` +
            `\`${p}pause\` / \`${p}resume\` — Pause or resume\n` +
            `\`${p}skip [count]\` (\`${p}s\`) — Skip track(s)\n` +
            `\`${p}stop\` (\`${p}dc\`, \`${p}leave\`) — Stop & leave VC\n` +
            `\`${p}seek <mm:ss>\` — Jump to timestamp`,
          inline: false,
        },
        {
          name: "🔵 Queue & Controls",
          value:
            `\`${p}queue [page]\` (\`${p}q\`) — View queue\n` +
            `\`${p}nowplaying\` (\`${p}np\`) — Current song + Midnight card\n` +
            `\`${p}volume <0-200>\` (\`${p}vol\`) — Adjust volume\n` +
            `\`${p}loop <off|track|queue>\` — Repeat mode\n` +
            `\`${p}shuffle\` / \`${p}clear\` / \`${p}remove <#>\` / \`${p}move <from> <to>\``,
          inline: false,
        },
        {
          name: "🌙 24/7 Radio & Audio FX",
          value:
            `\`${p}247 [on|off]\` — Continuous 24/7 multi-song radio\n` +
            `\`${p}247add <song or URL>\` · \`${p}247list\` · \`${p}247remove <#>\` · \`${p}247shuffle\` · \`${p}247clear\`\n` +
            `\`${p}8d [on|off|slow|fast]\` · \`${p}filter <name>\` · \`${p}autoplay\``,
          inline: false,
        },
      )
      .setFooter({
        text: "🌙 Hinata Midnight Edition • ⚡ SSD Cache + Innertube • 🔒 SSRF & TLS Protected",
        iconURL: client.user?.displayAvatarURL?.(),
      })
      .setTimestamp();
    return message.reply(withHinataThumb(embed));
  }

  // %musicbots / %mbots — live status of both music bots
  if (cmd === "musicbots" || cmd === "mbots") {
    const lines = botWorkers.map((w, i) => {
      const q = w.queues.get(guildId);
      const status = !w.ready
        ? "⚫ Offline"
        : !w.client.guilds.cache.has(guildId)
          ? "⚪ Not in this server"
          : q && !q.destroyed
            ? `🔴 Playing **${safeText(q.current?.title || "Loading...", 60)}** in <#${q.voiceChannel.id}>`
            : "🔵 Idle & Ready";
      return `**Bot #${i + 1} (${w.name})** — ${status}`;
    });
    const embed = new EmbedBuilder()
      .setColor(HINATA_THEME.CRIMSON)
      .setAuthor({
        name: `🌙 ${HINATA_THEME.BRAND} • Dual-Bot Status`,
        iconURL: client.user?.displayAvatarURL?.(),
      })
      .setDescription(
        `${HINATA_THEME.DIVIDER}\n` +
          `${lines.join("\n")}\n\n` +
          `Use \`${CONFIG.PREFIX}play <song>\` (auto-picks free bot), \`${CONFIG.PREFIX}p1 <song>\` (Bot 1), or \`${CONFIG.PREFIX}p2 <song>\` (Bot 2)!`,
      )
      .setFooter({ text: "🌙 Hinata Midnight Edition • Dual-Bot Simultaneous Engine" });
    return message.reply(withHinataThumb(embed));
  }

  // %play / %p / %play1 / %p1 / %play2 / %p2 (Dual-Bot Automatic Simultaneous Dispatch!)
  if (
    cmd === "play" ||
    cmd === "p" ||
    cmd === "play1" ||
    cmd === "p1" ||
    cmd === "play2" ||
    cmd === "p2"
  ) {
    if (!query) {
      return message.reply(
        `Usage: \`${CONFIG.PREFIX}play <song name | YouTube / Spotify / Apple Music / Deezer / SoundCloud URL>\``,
      );
    }
    if (query.length > CONFIG.MAX_URL_LENGTH) {
      return message.reply(`⚠️ Query/URL is too long (max ${CONFIG.MAX_URL_LENGTH} characters).`);
    }

    const rateErr = checkUserRateLimit(message.author.id);
    if (rateErr) return message.reply(rateErr);

    const voiceChannel = message.member?.voice?.channel;
    if (!voiceChannel) {
      return message.reply("⚠️ Join a **Voice Channel** first!");
    }
    if (voiceChannel.type !== ChannelType.GuildVoice) {
      return message.reply("❌ Please join a standard Voice Channel (not a Stage Channel).");
    }

    const preferBotIdx =
      cmd === "play2" || cmd === "p2"
        ? 1
        : cmd === "play1" || cmd === "p1"
          ? 0
          : null;
    const alloc = allocateWorkerForVc(guildId, voiceChannel.id, preferBotIdx);
    if (alloc.error) {
      return message.reply(alloc.error);
    }

    const { worker } = alloc;
    let queue = alloc.queue;

    if (queue && queue.tracks.length >= CONFIG.MAX_QUEUE_SIZE) {
      return message.reply(`⚠️ Queue is full (max **${CONFIG.MAX_QUEUE_SIZE}** tracks).`);
    }

    if (!queue) {
      const scope = `voice_b${worker.idx}`;
      const conflict = botLock.checkConflict(guildId, scope, `music.js:${worker.name}`);
      if (conflict) {
        return message.reply(
          `🔒 **${conflict.bot_name}** is currently busy in this server (\`${conflict.task_name}\`, scope: \`${conflict.scope}\`). Please wait or run \`%botlock clear\`.`,
        );
      }
      // Join voice channel IMMEDIATELY in parallel with song resolution!
      queue = await createQueueOnWorker(worker, guildId, message.channel.id, voiceChannel.id);
    } else {
      const wTc =
        worker.client.channels.cache.get(message.channel.id) ||
        (await worker.client.channels.fetch(message.channel.id).catch(() => null));
      if (wTc) queue.textChannel = wTc;
    }

    const loadingEmbed = new EmbedBuilder()
      .setColor(HINATA_THEME.SAPPHIRE)
      .setAuthor({
        name: `🌙 ${worker.name} • Fast Fetch`,
        iconURL: worker.client.user?.displayAvatarURL?.(),
      })
      .setDescription(`🔵🔎 Fetching **${safeText(query, 110)}** on **${worker.name}**...`);

    const loadingMsg = await message.reply(withHinataThumb(loadingEmbed));
    const reqAvatar = message.author.displayAvatarURL?.({ size: 64 });

    try {
      const { playlistTitle, tracks } = await resolveInput(query, message.author.tag);

      // Attach requester avatar & enforce queue cap + duration guard
      const remainingSlots = Math.max(1, CONFIG.MAX_QUEUE_SIZE - queue.tracks.length);
      const safeTracks = tracks
        .filter((t) => !t.duration || t.duration <= CONFIG.MAX_TRACK_DURATION_SEC)
        .slice(0, remainingSlots)
        .map((t) => ({ ...t, requesterAvatar: reqAvatar }));

      if (!safeTracks.length) {
        throw new Error("Track exceeded maximum duration limit (3 hours).");
      }

      const wasIdle = !queue.current && queue.tracks.length === 0;
      queue.tracks.push(...safeTracks);

      const first = safeTracks[0];
      const meta = SOURCE_META[first.source] || SOURCE_META.other;

      if (playlistTitle && safeTracks.length > 1) {
        const plEmbed = new EmbedBuilder()
          .setColor(HINATA_THEME.ROYAL_BLUE)
          .setAuthor({
            name: `🌙 ${HINATA_THEME.BRAND} • Playlist Queued`,
            iconURL: client.user?.displayAvatarURL?.(),
          })
          .setTitle(`🔴🔵 ${safeText(playlistTitle, 200)}`)
          .setURL(isHttpUrl(query) ? query : null)
          .setDescription(
            `${HINATA_THEME.DIVIDER}\n` +
              `Queued **${safeTracks.length} tracks** from **${meta.name}** · 🔒 Verified`,
          )
          .setFooter({ text: `Requested by ${message.author.tag}`, iconURL: reqAvatar });
        await loadingMsg.edit(withHinataThumb(plEmbed, { content: null }));
      } else if (wasIdle) {
        const startEmbed = new EmbedBuilder()
          .setColor(HINATA_THEME.CRIMSON)
          .setAuthor({
            name: `🌙 ${HINATA_THEME.BRAND} • Starting`,
            iconURL: client.user?.displayAvatarURL?.(),
          })
          .setDescription(
            `🔴⚡ Loading **[${safeText(first.title, 120)}](${isHttpUrl(first.url) ? first.url : "https://youtube.com"})** (${meta.name})...`,
          );
        await loadingMsg.edit(withHinataThumb(startEmbed, { content: null }));
        queue.pendingLoadingMsg = loadingMsg;
      } else {
        const queuedEmbed = new EmbedBuilder()
          .setColor(HINATA_THEME.SAPPHIRE)
          .setAuthor({
            name: `🌙 ${HINATA_THEME.BRAND} • Added to Queue (#${queue.tracks.length})`,
            iconURL: client.user?.displayAvatarURL?.(),
          })
          .setTitle(`✦ ${safeText(first.title, 200)}`)
          .setURL(isHttpUrl(first.url) ? first.url : null)
          .setDescription(
            `${HINATA_THEME.DIVIDER}\n` +
              `🎤 **${safeText(first.artist, 80)}** · ⏱️ \`${formatDuration(first.duration)}\` · ${meta.emoji} **${meta.name}**`,
          )
          .setFooter({ text: `Requested by ${message.author.tag} • Prefetching in background`, iconURL: reqAvatar });
        await loadingMsg.edit(withHinataThumb(queuedEmbed, { content: null }));
        if (queue.tracks.length === 1) queue.prefetchNext();
      }

      if (wasIdle) {
        await queue.playNext();
      }
    } catch (err) {
      console.error("❌ Play command error:", err.message || err);
      if (!queue.current && queue.tracks.length === 0 && !queue.stay247) {
        queue.destroy();
      }
      const errEmbed = new EmbedBuilder()
        .setColor(HINATA_THEME.BLOOD_RED)
        .setAuthor({
          name: `🌙 ${HINATA_THEME.BRAND} • Fetch Blocked / Failed`,
          iconURL: client.user?.displayAvatarURL?.(),
        })
        .setDescription(`❌ \`${sanitizePublicError(err)}\``);
      await loadingMsg.edit(withHinataThumb(errEmbed, { content: null })).catch(() => {});
    }
    return;
  }

  // %search / %ms — interactive 5-result selector (does not collide with channel.js %find)
  if (cmd === "search" || cmd === "ms") {
    if (!query) {
      return message.reply(`Usage: \`${CONFIG.PREFIX}search <song name>\` (also supports \`sc:\`, \`am:\`, \`dz:\`)`);
    }
    const rateErr = checkUserRateLimit(message.author.id);
    if (rateErr) return message.reply(rateErr);

    const voiceChannel = message.member?.voice?.channel;
    if (!voiceChannel || voiceChannel.type !== ChannelType.GuildVoice) {
      return message.reply("⚠️ Join a standard Voice Channel first!");
    }

    const statusMsg = await message.reply(
      withHinataThumb(
        new EmbedBuilder()
          .setColor(HINATA_THEME.SAPPHIRE)
          .setAuthor({
            name: `🌙 ${HINATA_THEME.BRAND} • Fast Search`,
            iconURL: client.user?.displayAvatarURL?.(),
          })
          .setDescription(`🔵🔎 Searching **${safeText(query, 100)}**...`),
      ),
    );
    try {
      const results = await searchTracks(query, message.author.tag, 5);
      if (!results.length) {
        return statusMsg.edit(
          withHinataThumb(
            new EmbedBuilder()
              .setColor(HINATA_THEME.BLOOD_RED)
              .setDescription(`❌ No results found for \`${safeText(query, 80)}\`.`),
          ),
        );
      }

      const desc = results
        .map(
          (r, i) =>
            `**${i + 1}.** 🔴 [${safeText(r.title, 85)}](${isHttpUrl(r.url) ? r.url : "https://youtube.com"}) — ${safeText(r.artist, 45)} \`[${formatDuration(r.duration)}]\``,
        )
        .join("\n");

      const embed = new EmbedBuilder()
        .setColor(HINATA_THEME.SAPPHIRE)
        .setAuthor({
          name: `🌙 ${HINATA_THEME.BRAND} • Search Results`,
          iconURL: client.user?.displayAvatarURL?.(),
        })
        .setTitle(`🔵 Results for "${safeText(query, 100)}"`)
        .setDescription(`${HINATA_THEME.DIVIDER}\n${desc}`)
        .setFooter({ text: "🌙 Hinata Midnight Edition • Pick a track within 30s" });

      const row = new ActionRowBuilder().addComponents(
        results.map((_, i) =>
          new ButtonBuilder()
            .setCustomId(`pick_${i}`)
            .setLabel(`${i + 1}`)
            .setStyle(i % 2 === 0 ? ButtonStyle.Danger : ButtonStyle.Primary),
        ),
      );

      await statusMsg.edit(withHinataThumb(embed, { content: null, components: [row] }));

      const collector = statusMsg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 30000,
        filter: (i) => i.user.id === message.author.id,
      });

      collector.on("collect", async (btn) => {
        const idx = parseInt(btn.customId.split("_")[1], 10);
        const chosen = { ...results[idx], requesterAvatar: message.author.displayAvatarURL?.({ size: 64 }) };
        collector.stop("selected");

        const alloc = allocateWorkerForVc(guildId, voiceChannel.id);
        if (alloc.error) {
          return btn.reply({ content: alloc.error, ephemeral: true });
        }
        let queue = alloc.queue;
        if (!queue) {
          queue = await createQueueOnWorker(alloc.worker, guildId, message.channel.id, voiceChannel.id);
        }
        const wasIdle = !queue.current && queue.tracks.length === 0;
        queue.tracks.push(chosen);

        await btn.update(
          withHinataThumb(
            new EmbedBuilder()
              .setColor(HINATA_THEME.CRIMSON)
              .setAuthor({
                name: `🌙 ${HINATA_THEME.BRAND} • Selected`,
                iconURL: client.user?.displayAvatarURL?.(),
              })
              .setDescription(
                `🔴 **[${safeText(chosen.title, 110)}](${isHttpUrl(chosen.url) ? chosen.url : "https://youtube.com"})** \`[${formatDuration(chosen.duration)}]\``,
              ),
            { content: null, components: [] },
          ),
        );

        if (wasIdle) await queue.playNext();
        else if (queue.tracks.length === 1) queue.prefetchNext();
      });

      collector.on("end", (_, reason) => {
        if (reason !== "selected") {
          statusMsg.edit({ components: [] }).catch(() => {});
        }
      });
    } catch (err) {
      await statusMsg
        .edit(
          withHinataThumb(
            new EmbedBuilder()
              .setColor(HINATA_THEME.BLOOD_RED)
              .setDescription(`❌ Search failed: \`${sanitizePublicError(err)}\``),
          ),
        )
        .catch(() => {});
    }
    return;
  }

  // ============================================================
  // 24/7 MULTI-SONG CONTINUOUS PLAYBACK COMMANDS (Work even when idle!)
  // ============================================================
  if (cmd === "247list" || cmd === "247playlist") {
    const cfg247 = getGuild247(guildId);
    const lines = cfg247.songs.slice(0, 25).map((s, i) => `**${i + 1}.** ${safeText(s, 95)}`);
    return message.reply(
      withHinataThumb(
        new EmbedBuilder()
          .setColor(cfg247.enabled ? HINATA_THEME.CRIMSON : HINATA_THEME.SAPPHIRE)
          .setAuthor({
            name: `🌙 ${HINATA_THEME.BRAND} • 24/7 Radio`,
            iconURL: client.user?.displayAvatarURL?.(),
          })
          .setTitle(`♾️ 24/7 Multi-Song Playlist (${cfg247.songs.length} songs)`)
          .setDescription(
            `${HINATA_THEME.DIVIDER}\n` +
            `**Status:** ${cfg247.enabled ? `🔴 LIVE in <#${cfg247.voiceChannelId}>` : "🔵 OFF"} · **Shuffle:** ${cfg247.shuffle ? "ON" : "OFF"} · **Mode:** ${cfg247.isCustom ? "Custom" : "Default Curated"}\n\n` +
            lines.join("\n") +
            (cfg247.songs.length > 25 ? `\n*...and ${cfg247.songs.length - 25} more*` : ""),
          )
          .setFooter({ text: `🌙 Hinata Midnight Edition • Add: ${CONFIG.PREFIX}247add <song or URL>` }),
      ),
    );
  }

  if (cmd === "247add") {
    if (!(await perms.requireTierMessage(message, "mod", "add songs to the 24/7 playlist"))) return;
    if (!query) return message.reply(`Usage: \`${CONFIG.PREFIX}247add <song name or YouTube/Spotify URL>\``);
    const cfg247 = getGuild247(guildId);
    const list = cfg247.isCustom ? [...cfg247.songs] : [];

    // If user pasted a playlist URL, expand all tracks into the 24/7 rotation!
    if (/^https?:\/\//i.test(query) && /list=|playlist|album/i.test(query)) {
      const statusMsg = await message.reply("🔎 Importing playlist tracks into your 24/7 rotation...");
      try {
        const { playlistTitle, tracks } = await resolveInput(query, message.author.tag);
        for (const t of tracks.slice(0, 60)) {
          list.push(t.url || `${t.title} ${t.artist}`);
        }
        updateGuild247(guildId, { songs: list });
        return statusMsg.edit(`✅ Added **${Math.min(60, tracks.length)} songs** from **${playlistTitle || "Playlist"}** to the 24/7 multi-song rotation! (Total: **${list.length}**)`);
      } catch (err) {
        return statusMsg.edit(`❌ Could not import playlist: \`${err.message}\``);
      }
    }

    list.push(query);
    updateGuild247(guildId, { songs: list });
    return message.reply(`✅ Added **${query}** to the 24/7 multi-song playlist! (Total: **${list.length} songs** — view with \`${CONFIG.PREFIX}247list\`)`);
  }

  if (cmd === "247remove" || cmd === "247rm") {
    if (!(await perms.requireTierMessage(message, "mod", "remove songs from the 24/7 playlist"))) return;
    const cfg247 = getGuild247(guildId);
    if (!cfg247.isCustom) return message.reply(`ℹ️ Using default curated songs. Add custom songs first with \`${CONFIG.PREFIX}247add <song>\`.`);
    const idx = parseInt(args[0], 10) - 1;
    if (Number.isNaN(idx) || idx < 0 || idx >= cfg247.songs.length) {
      return message.reply(`Usage: \`${CONFIG.PREFIX}247remove <1-${cfg247.songs.length}>\``);
    }
    const list = [...cfg247.songs];
    const [removed] = list.splice(idx, 1);
    updateGuild247(guildId, { songs: list });
    return message.reply(`🗑️ Removed **${removed}** from the 24/7 playlist.`);
  }

  if (cmd === "247shuffle") {
    if (!(await perms.requireTierMessage(message, "mod", "toggle 24/7 shuffle"))) return;
    const cfg247 = getGuild247(guildId);
    const next = updateGuild247(guildId, { shuffle: !cfg247.shuffle });
    return message.reply(`🔀 24/7 Multi-Song Shuffle is now **${next.shuffle ? "ON" : "OFF"}**.`);
  }

  if (cmd === "247clear") {
    if (!(await perms.requireTierMessage(message, "admin", "reset the 24/7 playlist"))) return;
    updateGuild247(guildId, { songs: [], cursor: 0 });
    return message.reply("🧹 Cleared custom 24/7 songs (reverted to built-in curated multi-song rotation).");
  }

  if (cmd === "247" || cmd === "247start" || cmd === "247stop") {
    if (!(await perms.requireTierMessage(message, "mod", "control 24/7 continuous music mode"))) return;
    const modeArg = cmd === "247start" ? "on" : cmd === "247stop" ? "off" : (args[0] || "").toLowerCase();
    const curCfg = getGuild247(guildId);
    const callerVc = message.member?.voice?.channel;
    let q = findQueueByVc(guildId, callerVc?.id) || findAnyActiveQueue(guildId);
    const turnOn = modeArg === "on" ? true : modeArg === "off" ? false : !(q?.stay247 || curCfg.enabled);

    if (!turnOn) {
      updateGuild247(guildId, { enabled: false });
      if (q) {
        q.stay247 = false;
        if (cmd === "247stop") q.destroy();
      }
      return message.reply("⏱️ **24/7 Multi-Song Mode DISABLED** — I will no longer auto-loop 24/7.");
    }

    const vc = callerVc || q?.voiceChannel;
    if (!vc || vc.type !== ChannelType.GuildVoice) {
      return message.reply("⚠️ Join a standard **Voice Channel** first, then run `%247 on`!");
    }

    if (!q) {
      const alloc = allocateWorkerForVc(guildId, vc.id);
      if (alloc.error) return message.reply(alloc.error);
      q = alloc.queue || (await createQueueOnWorker(alloc.worker, guildId, message.channel.id, vc.id));
    }
    q.stay247 = true;
    q.autoplay = true;
    q.clearIdleTimer();
    const saved = updateGuild247(guildId, {
      enabled: true,
      voiceChannelId: vc.id,
      textChannelId: message.channel.id,
    });

    await message.reply(
      `♾️ **24/7 Multi-Song Radio ENABLED on ${q.worker.name} in <#${vc.id}>!**\n` +
      `• Rotating **${saved.songs.length} songs** non-stop (Shuffle: **${saved.shuffle ? "ON" : "OFF"}**)\n` +
      `• Auto-rejoins & resumes after bot restarts!\n` +
      `• Add your own songs/playlists anytime with \`${CONFIG.PREFIX}247add <song or URL>\` · View with \`${CONFIG.PREFIX}247list\``,
    );

    if (!q.current && q.tracks.length === 0) {
      q.playNext().catch(() => { });
    }
    return;
  }

  // Remaining commands require an active queue (auto-routed to whichever bot is in caller's VC!)
  const callerVcId = message.member?.voice?.channel?.id;
  const queue = findQueueByVc(guildId, callerVcId) || findAnyActiveQueue(guildId);
  const musicCommands = new Set([
    "pause",
    "resume",
    "skip",
    "s",
    "next",
    "stop",
    "leave",
    "dc",
    "queue",
    "q",
    "nowplaying",
    "np",
    "volume",
    "vol",
    "loop",
    "repeat",
    "shuffle",
    "clear",
    "remove",
    "rm",
    "move",
    "seek",
    "filter",
    "8d",
    "autoplay",
  ]);
  if (!musicCommands.has(cmd)) return;

  if (!queue) {
    return message.reply("❌ Nothing is currently playing in this server.");
  }

  // %queue / %q
  if (cmd === "queue" || cmd === "q") {
    const page = Math.max(1, parseInt(args[0], 10) || 1);
    const perPage = 10;
    const totalPages = Math.max(1, Math.ceil(queue.tracks.length / perPage));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * perPage;
    const slice = queue.tracks.slice(start, start + perPage);

    const totalSec =
      (queue.current?.duration || 0) +
      queue.tracks.reduce((acc, t) => acc + (t.duration || 0), 0);

    const listText =
      slice.length > 0
        ? slice
            .map((t, i) => {
              const m = SOURCE_META[t.source] || SOURCE_META.other;
              const titleLink = isHttpUrl(t.url)
                ? `[${safeText(t.title, 70)}](${t.url})`
                : `**${safeText(t.title, 70)}**`;
              return `**${start + i + 1}.** ${m.emoji} ${titleLink} — ${safeText(t.artist, 40)} \`[${formatDuration(t.duration)}]\``;
            })
            .join("\n")
        : "*No upcoming tracks in queue.*";

    const embed = new EmbedBuilder()
      .setColor(HINATA_THEME.SAPPHIRE)
      .setAuthor({
        name: `🌙 ${HINATA_THEME.BRAND} • Queue`,
        iconURL: client.user?.displayAvatarURL?.(),
      })
      .setTitle(`🔴🔵 Music Queue — ${safeText(message.guild.name, 80)}`)
      .setDescription(
        `${HINATA_THEME.DIVIDER}\n` +
          `🔴 **Now Playing:** ${queue.current ? `[${safeText(queue.current.title, 90)}](${isHttpUrl(queue.current.url) ? queue.current.url : "https://youtube.com"}) \`[${formatDuration(queue.current.duration)}]\`` : "Nothing"}\n\n` +
          `🔵 **Up Next:**\n${listText}`,
      )
      .setFooter({
        text: `🌙 Hinata Midnight Edition • Page ${safePage}/${totalPages} • ${queue.tracks.length} queued • Total: ${formatDuration(totalSec)} • Loop: ${queue.loopMode}`,
        iconURL: client.user?.displayAvatarURL?.(),
      });
    return message.reply(withHinataThumb(embed));
  }

  // %nowplaying / %np
  if (cmd === "nowplaying" || cmd === "np") {
    if (!queue.current) return message.reply("❌ Nothing is playing right now.");
    return message.reply(queue.buildNowPlayingPayload());
  }

  // Require caller in same VC for state-changing controls
  const userVc = message.member?.voice?.channel;
  if (!userVc || userVc.id !== queue.voiceChannel.id) {
    return message.reply(`⚠️ Join **${queue.voiceChannel.name}** to control playback!`);
  }

  // %pause
  if (cmd === "pause") {
    if (queue.player.state.status === AudioPlayerStatus.Paused) {
      return message.reply("⏸️ Already paused.");
    }
    queue.player.pause();
    queue.pausedAt = Date.now();
    return message.reply("⏸️ Paused playback.");
  }

  // %resume
  if (cmd === "resume") {
    if (queue.player.state.status !== AudioPlayerStatus.Paused) {
      return message.reply("▶️ Playback is not paused.");
    }
    queue.player.unpause();
    if (queue.pausedAt) {
      queue.startedAt += Date.now() - queue.pausedAt;
      queue.pausedAt = 0;
    }
    return message.reply("▶️ Resumed playback.");
  }

  // %skip / %s / %next
  if (cmd === "skip" || cmd === "s" || cmd === "next") {
    if (!queue.current) return message.reply("❌ Nothing to skip.");
    const count = Math.max(1, parseInt(args[0], 10) || 1);
    if (count > 1 && queue.tracks.length > 0) {
      queue.tracks.splice(0, Math.min(count - 1, queue.tracks.length));
    }
    const skippedTitle = queue.current.title;
    queue.player.stop(true);
    return message.reply(
      count > 1
        ? `⏭️ Skipped **${count}** tracks (starting from **${skippedTitle}**).`
        : `⏭️ Skipped **${skippedTitle}**.`,
    );
  }

  // %stop / %leave / %dc
  if (cmd === "stop" || cmd === "leave" || cmd === "dc") {
    queue.destroy();
    return message.reply("🛑 Stopped music, cleared queue, and left the voice channel.");
  }

  // %volume / %vol
  if (cmd === "volume" || cmd === "vol") {
    if (!args[0]) return message.reply(`🔊 Current volume: **${queue.volume}%**`);
    const vol = parseInt(args[0], 10);
    if (Number.isNaN(vol) || vol < 0 || vol > CONFIG.MAX_VOLUME) {
      return message.reply(`⚠️ Please enter a volume between **0** and **${CONFIG.MAX_VOLUME}**.`);
    }
    queue.volume = vol;
    const elapsed = queue.getElapsedSeconds();
    await message.reply(`🔊 Volume set to **${vol}%**.`);
    if (queue.current) {
      await queue.replayWithOptions(elapsed);
    }
    return;
  }

  // %loop / %repeat
  if (cmd === "loop" || cmd === "repeat") {
    const mode = (args[0] || "").toLowerCase();
    if (["off", "track", "queue"].includes(mode)) {
      queue.loopMode = mode;
    } else {
      const order = ["off", "track", "queue"];
      queue.loopMode = order[(order.indexOf(queue.loopMode) + 1) % order.length];
    }
    return message.reply(`🔁 Loop mode set to **${queue.loopMode}**.`);
  }

  // %shuffle
  if (cmd === "shuffle") {
    if (queue.tracks.length < 2) {
      return message.reply("⚠️ Need at least 2 tracks in queue to shuffle.");
    }
    for (let i = queue.tracks.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [queue.tracks[i], queue.tracks[j]] = [queue.tracks[j], queue.tracks[i]];
    }
    return message.reply(`🔀 Shuffled **${queue.tracks.length}** tracks in queue!`);
  }

  // %clear
  if (cmd === "clear") {
    const count = queue.tracks.length;
    queue.tracks = [];
    return message.reply(`🧹 Cleared **${count}** upcoming track(s) from the queue.`);
  }

  // %remove / %rm
  if (cmd === "remove" || cmd === "rm") {
    const idx = parseInt(args[0], 10) - 1;
    if (Number.isNaN(idx) || idx < 0 || idx >= queue.tracks.length) {
      return message.reply(`⚠️ Enter a valid queue position (1–${queue.tracks.length}).`);
    }
    const [removed] = queue.tracks.splice(idx, 1);
    return message.reply(`🗑️ Removed **${removed.title}** from the queue.`);
  }

  // %move <from> <to>
  if (cmd === "move") {
    const from = parseInt(args[0], 10) - 1;
    const to = parseInt(args[1], 10) - 1;
    if (
      Number.isNaN(from) ||
      Number.isNaN(to) ||
      from < 0 ||
      to < 0 ||
      from >= queue.tracks.length ||
      to >= queue.tracks.length
    ) {
      return message.reply(`Usage: \`${CONFIG.PREFIX}move <from> <to>\` (1–${queue.tracks.length})`);
    }
    const [item] = queue.tracks.splice(from, 1);
    queue.tracks.splice(to, 0, item);
    return message.reply(`↕️ Moved **${item.title}** to position **#${to + 1}**.`);
  }

  // %seek <mm:ss>
  if (cmd === "seek") {
    if (!queue.current) return message.reply("❌ Nothing is currently playing.");
    const sec = parseTimestampToSeconds(args[0]);
    if (sec === null || (queue.current.duration > 0 && sec >= queue.current.duration)) {
      return message.reply(`Usage: \`${CONFIG.PREFIX}seek 1:30\` or \`${CONFIG.PREFIX}seek 90\``);
    }
    await message.reply(`⏩ Seeking to **${formatDuration(sec)}**...`);
    await queue.replayWithOptions(sec);
    return;
  }

  // %8d [on|off|slow|fast] — dedicated 360° Spatial 8D Sound toggle
  if (cmd === "8d") {
    const mode = (args[0] || "").toLowerCase();
    if (mode === "off") {
      queue.filter = "off";
    } else if (mode === "slow") {
      queue.filter = "8d-slow";
    } else if (mode === "fast") {
      queue.filter = "8d-fast";
    } else if (mode === "on" || mode === "normal") {
      queue.filter = "8d";
    } else {
      queue.filter = queue.filter.startsWith("8d") ? "off" : "8d";
    }
    const elapsed = queue.getElapsedSeconds();
    await message.reply(
      queue.filter === "off"
        ? "🎧 **8D Sound DISABLED** — returning to normal stereo."
        : `🎧 **${AUDIO_FILTERS[queue.filter].label} ENABLED!** Put on headphones for the best 360° effect.`,
    );
    if (queue.current) {
      await queue.replayWithOptions(elapsed);
    }
    return;
  }

  // %filter <name>
  if (cmd === "filter") {
    const key = (args[0] || "").toLowerCase();
    const valid = Object.keys(AUDIO_FILTERS);
    if (!key || !AUDIO_FILTERS[key]) {
      return message.reply(
        `🎛️ Active filter: **${AUDIO_FILTERS[queue.filter].label}**\nAvailable: ${valid.map((k) => `\`${k}\``).join(", ")}`,
      );
    }
    queue.filter = key;
    const elapsed = queue.getElapsedSeconds();
    await message.reply(`🎛️ Applying filter **${AUDIO_FILTERS[key].label}**...`);
    if (queue.current) {
      await queue.replayWithOptions(elapsed);
    }
    return;
  }

  // %autoplay
  if (cmd === "autoplay") {
    queue.autoplay = !queue.autoplay;
    return message.reply(
      queue.autoplay
        ? "📻 **Autoplay ENABLED** — I will automatically queue related songs when the queue ends."
        : "📻 **Autoplay DISABLED**.",
    );
  }
}

for (const w of botWorkers) {
  w.client.on("messageCreate", (message) => {
    handleMusicMessage(message, w).catch((err) => {
      console.error(`❌ [${w.name}] Command error:`, err.message || err);
    });
  });
}

// Periodic automatic SSD audio cache maintenance (every 30 min + startup)
pruneAudioCache(true);
setInterval(() => pruneAudioCache(true), 30 * 60 * 1000).unref();

// ============================================================
// GRACEFUL SHUTDOWN (PM2 / SYSTEMD / CTRL+C)
// ============================================================
function shutdown(signal) {
  console.log(`\n🛑 Received ${signal}. Cleaning up dual-bot voice sessions & server locks...`);
  for (const w of botWorkers) {
    for (const queue of w.queues.values()) {
      queue.destroy();
    }
  }
  const cleared = botLock.releaseAllForCurrentProcess();
  if (cleared > 0) console.log(`🔓 Released ${cleared} voice lock(s) on ${signal}.`);
  for (const w of botWorkers) {
    try { w.client.destroy(); } catch {}
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("unhandledRejection", (err) => {
  console.error("❌ Unhandled rejection:", err);
});

// Warm up libsodium before logging in ALL bots from .env simultaneously!
(async () => {
  try {
    const sodium = require("libsodium-wrappers");
    await sodium.ready;
  } catch {
    // Fallback to other installed voice crypto
  }
  await Promise.all(
    botWorkers.map((w) =>
      w.client.login(w.token).catch((err) => {
        console.error(`❌ Failed to log in Music Bot #${w.idx + 1}:`, err.message || err);
      }),
    ),
  );
})().catch((err) => {
  console.error("❌ Failed to start Music Bot:", err.message || err);
  process.exit(1);
});
