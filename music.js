require("dotenv").config();

const fs = require("fs");
const path = require("path");
const { PassThrough } = require("stream");
const { spawn, execFile } = require("child_process");
const { promisify } = require("util");
const {
  Client,
  GatewayIntentBits,
  ChannelType,
  EmbedBuilder,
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

const CONFIG = {
  PREFIX: process.env.MUSIC_PREFIX || "%",
  TOKEN:
    process.env.MUSIC_BOT_TOKEN ||
    process.env.DISCORD_TOKEN ||
    process.env.DISCORD_TOKEN1 ||
    process.env.BOT_TOKEN ||
    fallbackConfigToken,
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

const SOURCE_META = {
  youtube: { name: "YouTube", emoji: "🔴", color: 0xff0033 },
  spotify: { name: "Spotify", emoji: "🟢", color: 0x1db954 },
  apple: { name: "Apple Music", emoji: "🍎", color: 0xfa243c },
  deezer: { name: "Deezer", emoji: "💜", color: 0xa238ff },
  soundcloud: { name: "SoundCloud", emoji: "🟠", color: 0xff5500 },
  direct: { name: "Direct Stream", emoji: "📡", color: 0x00d4ff },
  other: { name: "Web Audio", emoji: "🎵", color: 0x5865f2 },
};

// ============================================================
// HELPERS
// ============================================================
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

function buildProgressBar(currentSec, totalSec, size = 16) {
  if (!totalSec || totalSec <= 0) return "🔴 `LIVE STREAM`";
  const ratio = Math.max(0, Math.min(1, currentSec / totalSec));
  const pos = Math.round(ratio * size);
  const bar =
    "▬".repeat(Math.max(0, pos)) +
    "🔘" +
    "▬".repeat(Math.max(0, size - pos));
  return `\`${formatDuration(currentSec)}\` ${bar} \`${formatDuration(totalSec)}\``;
}

function isHttpUrl(str) {
  return /^https?:\/\/\S+$/i.test(str.trim());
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

async function fetchJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { "User-Agent": CONFIG.USER_AGENT, ...(options.headers || {}) },
    signal: AbortSignal.timeout(options.timeout || 15000),
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  return res.json();
}

async function fetchText(url, options = {}) {
  const res = await fetch(url, {
    headers: {
      "User-Agent": CONFIG.USER_AGENT,
      "Accept-Language": "en-US,en;q=0.9",
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(options.timeout || 15000),
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}`);
  return { text: await res.text(), finalUrl: res.url };
}

// ============================================================
// YT-DLP WRAPPER (UBUNTU VPS + WINDOWS RESILIENT)
// ============================================================
function buildYtDlpBaseArgs(urlOrQuery) {
  const args = [
    "--no-warnings",
    "--no-check-certificates",
    "--force-ipv4",
    "--geo-bypass",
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
    ...buildYtDlpBaseArgs(target),
    "--dump-single-json",
    "--skip-download",
    ...extraArgs,
    target,
  ];
  const { stdout } = await execFileAsync(YTDLP_BIN, args, {
    maxBuffer: 25 * 1024 * 1024,
    timeout: 45000,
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
  let finalUrl = rawUrl;
  if (/spotify\.link|spoti\.fi/i.test(rawUrl)) {
    const res = await fetch(rawUrl, {
      redirect: "follow",
      headers: { "User-Agent": CONFIG.USER_AGENT },
      signal: AbortSignal.timeout(12000),
    });
    finalUrl = res.url;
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
  let finalUrl = rawUrl;
  if (/page\.link/i.test(rawUrl)) {
    const res = await fetch(rawUrl, {
      redirect: "follow",
      headers: { "User-Agent": CONFIG.USER_AGENT },
      signal: AbortSignal.timeout(12000),
    });
    finalUrl = res.url;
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
  const source = detectSourceFromUrl(rawUrl);
  const data = await runYtDlpJson(rawUrl, [
    "--flat-playlist",
    "--playlist-end",
    String(CONFIG.MAX_PLAYLIST_TRACKS),
  ]);

  if (Array.isArray(data.entries) && data.entries.length > 0) {
    const tracks = data.entries
      .filter(Boolean)
      .slice(0, CONFIG.MAX_PLAYLIST_TRACKS)
      .map((entry) => mapYtDlpEntryToTrack(entry, requestedBy, source));
    return {
      playlistTitle: data.title || "Playlist",
      tracks,
    };
  }

  return {
    playlistTitle: null,
    tracks: [mapYtDlpEntryToTrack(data, requestedBy, source)],
  };
}

async function searchTracks(rawQuery, requestedBy, limit = 1) {
  let query = rawQuery.trim();
  let mode = "auto";

  const prefixMatch = query.match(/^(yt|sc|am|dz|sp)\s*:\s*(.+)$/i);
  if (prefixMatch) {
    mode = prefixMatch[1].toLowerCase();
    query = prefixMatch[2].trim();
  }

  // Apple Music (iTunes Search API)
  if (mode === "am" || mode === "sp") {
    const fetchLimit = Math.max(5, limit);
    const data = await fetchJson(
      `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&country=US&media=music&entity=song&limit=${fetchLimit}`,
    );
    const results = (data.results || []).slice(0, limit).map((s) => ({
      title: s.trackName,
      artist: s.artistName || "Unknown Artist",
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
      title: t.title,
      artist: t.artist?.name || "Deezer",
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
    const data = await runYtDlpJson(`scsearch${limit}:${query}`, ["--flat-playlist"]);
    const entries = Array.isArray(data.entries) ? data.entries : [data];
    return entries
      .filter(Boolean)
      .map((e) => mapYtDlpEntryToTrack(e, requestedBy, "soundcloud"));
  }

  // Default: YouTube search with automatic SoundCloud fallback (ideal for VPS!)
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

  const scData = await runYtDlpJson(`scsearch${limit}:${query}`, ["--flat-playlist"]);
  const scEntries = Array.isArray(scData.entries) ? scData.entries : [scData];
  return scEntries
    .filter(Boolean)
    .map((e) => mapYtDlpEntryToTrack(e, requestedBy, "soundcloud"));
}

async function resolveInput(input, requestedBy) {
  const clean = input.trim();
  if (!isHttpUrl(clean)) {
    const tracks = await searchTracks(clean, requestedBy, 1);
    if (!tracks.length) throw new Error(`No songs found for "${clean}".`);
    return { playlistTitle: null, tracks: [tracks[0]] };
  }

  const source = detectSourceFromUrl(clean);
  if (source === "spotify") return resolveSpotifyUrl(clean, requestedBy);
  if (source === "apple") return resolveAppleMusicUrl(clean, requestedBy);
  if (source === "deezer") return resolveDeezerUrl(clean, requestedBy);
  if (source === "direct") {
    const fileName = decodeURIComponent(new URL(clean).pathname.split("/").pop() || "Audio Stream");
    return {
      playlistTitle: null,
      tracks: [
        {
          title: fileName,
          artist: new URL(clean).hostname,
          url: clean,
          streamUrl: clean,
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

  return resolveYtDlpUrl(clean, requestedBy);
}

// Lazy-resolve Spotify / Apple Music / Deezer tracks right before playback
async function resolvePlayableStreamTarget(track) {
  if (!track.needsResolve && track.streamUrl) return track.streamUrl;

  const query = `${track.title} ${track.artist} audio`.trim();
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
// ANTI-STUTTER NATIVE OPUS STREAMING PIPELINE (YT-DLP → FFMPEG OggOpus)
// Uses FFmpeg C libopus + 2MB jitter buffer + 24KB pre-buffer so audio
// NEVER cuts or stutters even on busy Ubuntu VPS machines!
// ============================================================
const PREBUFFER_BYTES = 24 * 1024; // ~1.5s of 128kbps Opus audio pre-buffered before playback starts

function createTrackAudioPipeline(
  track,
  { filterKey = "off", seekSec = 0, volume = CONFIG.DEFAULT_VOLUME } = {},
) {
  return new Promise((resolve, reject) => {
    const filterDef = AUDIO_FILTERS[filterKey] || AUDIO_FILTERS.off;
    const isDirect = track.source === "direct";

    const ffmpegArgs = [
      "-hide_banner",
      "-loglevel",
      "error",
      "-thread_queue_size",
      "4096",
      "-probesize",
      "1M",
      "-analyzeduration",
      "1M",
    ];

    if (isDirect) {
      ffmpegArgs.push(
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
      // Soft limiter prevents clipping/crackling when 8D or bassboost is active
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
      "-c:a",
      "libopus",
      "-b:a",
      "128k",
      "-vbr",
      "on",
      "-compression_level",
      "5",
      "-frame_duration",
      "20",
      "-application",
      "audio",
      "-f",
      "ogg",
      "pipe:1",
    );

    const ffmpeg = spawn(FFMPEG_BIN, ffmpegArgs, {
      stdio: [isDirect ? "ignore" : "pipe", "pipe", "pipe"],
      windowsHide: true,
    });

    // Large 2MB jitter buffer with real Node stream backpressure
    const outputStream = new PassThrough({ highWaterMark: 2 * 1024 * 1024 });
    let ytdlp = null;
    let settled = false;
    let lastErr = "";
    let prebufferChunks = [];
    let prebufferBytes = 0;

    const cleanup = () => {
      safeKill(ytdlp);
      safeKill(ffmpeg);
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

      // Flush pre-buffered chunks into the PassThrough, then pipe with proper backpressure!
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
      resolve({ resource, cleanup });
    };

    const startupTimer = setTimeout(() => {
      if (prebufferBytes > 0) {
        startPlaybackNow();
      } else {
        failEarly("Audio stream timed out while buffering");
      }
    }, 25000);

    if (!isDirect) {
      const ytdlpArgs = [
        ...buildYtDlpBaseArgs(track.streamUrl),
        "--no-playlist",
        "--buffer-size",
        "64K",
        "--http-chunk-size",
        "1M",
        "-f",
        "bestaudio[acodec=opus]/bestaudio/best",
        "-o",
        "-",
        track.streamUrl,
      ];
      ytdlp = spawn(YTDLP_BIN, ytdlpArgs, {
        stdio: ["ignore", "pipe", "pipe"],
        windowsHide: true,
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
// PER-GUILD MUSIC QUEUE CONTROLLER
// ============================================================
const queues = new Map();

class GuildMusicQueue {
  constructor(guild, textChannel, voiceChannel) {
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
    this.autoplay = false;
    this.seekOffsetSec = 0;
    this.startedAt = 0;
    this.pausedAt = 0;
    this.nowPlayingMsg = null;
    this.activeCleanup = null;
    this.idleTimer = null;
    this.suppressNextIdle = false;
    this.destroyed = false;

    this.player = createAudioPlayer({
      behaviors: {
        noSubscriber: NoSubscriberBehavior.Pause,
        maxMissedFrames: 100, // 2s jitter tolerance to prevent cutting on VPS
      },
    });

    this.voiceLock = botLock.acquireServerLock({
      guildId: guild.id,
      scope: "voice",
      botName: "music.js",
      taskName: `Voice Music Session in #${voiceChannel.name}`,
      ttlMs: 3 * 60 * 60 * 1000,
    });

    this.connection = joinVoiceChannel({
      channelId: voiceChannel.id,
      guildId: guild.id,
      adapterCreator: guild.voiceAdapterCreator,
      selfDeaf: true,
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
        if (!this.destroyed) {
          this.destroy();
        }
      }
    });

    this.player.on(AudioPlayerStatus.Idle, async () => {
      if (this.destroyed) return;
      if (this.suppressNextIdle) {
        this.suppressNextIdle = false;
        return;
      }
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

  scheduleIdleDisconnect() {
    this.clearIdleTimer();
    if (this.stay247) return;
    this.idleTimer = setTimeout(() => {
      if (!this.current && this.tracks.length === 0 && !this.stay247) {
        this.textChannel
          ?.send("💤 Queue ended and inactive for 3 minutes — leaving voice channel.")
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

    try {
      await entersState(this.connection, VoiceConnectionStatus.Ready, 15000);
      await resolvePlayableStreamTarget(nextTrack);

      this.cleanupStream();
      let pipeline;
      try {
        pipeline = await createTrackAudioPipeline(nextTrack, {
          filterKey: this.filter,
          seekSec,
          volume: this.volume,
        });
      } catch (primaryErr) {
        // Automatic SoundCloud fallback if YouTube returns 403 / age-block on VPS IP!
        if (nextTrack.source !== "soundcloud" && nextTrack.source !== "direct") {
          console.warn(
            `⚠️ Primary stream failed for "${nextTrack.title}" (${primaryErr.message}). Trying SoundCloud fallback...`,
          );
          const scQuery = `${nextTrack.title} ${nextTrack.artist !== "Unknown Artist" ? nextTrack.artist : ""}`.trim();
          const scData = await runYtDlpJson(`scsearch1:${scQuery}`, ["--flat-playlist"]);
          const scFirst = Array.isArray(scData.entries) ? scData.entries[0] : scData;
          if (!scFirst?.webpage_url && !scFirst?.url) throw primaryErr;
          nextTrack.streamUrl = scFirst.webpage_url || scFirst.url;
          pipeline = await createTrackAudioPipeline(nextTrack, {
            filterKey: this.filter,
            seekSec,
            volume: this.volume,
          });
        } else {
          throw primaryErr;
        }
      }

      const { resource, cleanup } = pipeline;
      this.activeCleanup = cleanup;
      this.resource = resource;

      this.startedAt = Date.now();
      this.player.play(resource);
      await this.sendNowPlayingMessage();
    } catch (err) {
      console.error(`❌ Failed playing "${nextTrack.title}":`, err.message);
      this.textChannel
        ?.send(`❌ Could not play **${nextTrack.title}**: \`${err.message}\``)
        .catch(() => {});
      this.current = null;
      await this.playNext();
    }
  }

  async replayWithOptions(seekSec = 0) {
    if (!this.current) return;
    const track = this.current;
    this.tracks.unshift(track);
    this.current = null;
    this.cleanupStream();
    if (this.player.state.status !== AudioPlayerStatus.Idle) {
      this.suppressNextIdle = true;
      this.player.stop(true);
    }
    await this.playNext(seekSec);
  }

  buildNowPlayingPayload() {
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

    const embed = new EmbedBuilder()
      .setColor(meta.color)
      .setAuthor({
        name: `${meta.emoji} Now Playing • ${meta.name}`,
      })
      .setTitle(t.title.slice(0, 256))
      .setURL(isHttpUrl(t.url) ? t.url : null)
      .setDescription(
        `👤 **Artist:** ${t.artist}\n` +
          `⏱️ ${buildProgressBar(this.getElapsedSeconds(), t.duration)}\n` +
          `🔊 Volume: **${this.volume}%** · Loop: **${loopLabel}** · Filter: **${filterLabel}**` +
          (this.stay247 ? " · **24/7 ON**" : "") +
          (this.autoplay ? " · **Autoplay ON**" : ""),
      )
      .setFooter({
        text: `Requested by ${t.requestedBy} • Up next: ${this.tracks.length} track(s)`,
      })
      .setTimestamp();

    if (t.thumbnail && isHttpUrl(t.thumbnail)) {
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
        .setStyle(isPaused ? ButtonStyle.Success : ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("music_skip")
        .setEmoji("⏭️")
        .setLabel("Skip")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_loop")
        .setEmoji("🔁")
        .setLabel(this.loopMode === "off" ? "Loop" : `Loop: ${this.loopMode}`)
        .setStyle(this.loopMode === "off" ? ButtonStyle.Secondary : ButtonStyle.Success),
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
        .setLabel(is8dActive ? "8D Sound: ON" : "8D Sound")
        .setStyle(is8dActive ? ButtonStyle.Success : ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_bass")
        .setEmoji("🔊")
        .setLabel(isBassActive ? "Bass Boost: ON" : "Bass Boost")
        .setStyle(isBassActive ? ButtonStyle.Success : ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("music_shuffle")
        .setEmoji("🔀")
        .setLabel("Shuffle")
        .setStyle(ButtonStyle.Secondary),
    );

    return { embeds: [embed], components: [row, row2] };
  }

  async sendNowPlayingMessage() {
    if (!this.textChannel || !this.current) return;
    try {
      if (this.nowPlayingMsg) {
        await this.nowPlayingMsg.edit({ components: [] }).catch(() => {});
      }
      this.nowPlayingMsg = await this.textChannel.send(this.buildNowPlayingPayload());
    } catch {
      // Ignore missing permission
    }
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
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
      botLock.releaseServerLock(this.guildId, "voice", "music.js");
    }
    queues.delete(this.guildId);
  }
}

// ============================================================
// DISCORD CLIENT & INTERACTIONS
// ============================================================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once("clientReady", async () => {
  console.log(`🎵 Multi-Platform Music Bot logged in as ${client.user.tag}`);
  console.log(`⚡ Prefix: ${CONFIG.PREFIX} | Platform: ${process.platform}`);
  console.log(`🔧 yt-dlp: ${YTDLP_BIN} | ffmpeg: ${FFMPEG_BIN}`);
  if (CONFIG.COOKIES_FILE) {
    console.log(`🍪 YouTube cookies loaded from: ${CONFIG.COOKIES_FILE}`);
  }

  // Auto-rejoin & resume all saved 24/7 Multi-Song servers on bot startup/PM2 restart!
  const store = load247Store();
  for (const [gid, cfg] of Object.entries(store)) {
    if (!cfg?.enabled || !cfg.voiceChannelId) continue;
    try {
      const guild = client.guilds.cache.get(gid) || (await client.guilds.fetch(gid).catch(() => null));
      if (!guild) continue;
      const vc = guild.channels.cache.get(cfg.voiceChannelId) || (await guild.channels.fetch(cfg.voiceChannelId).catch(() => null));
      if (!vc || vc.type !== ChannelType.GuildVoice) continue;
      const tc =
        (cfg.textChannelId && (guild.channels.cache.get(cfg.textChannelId) || (await guild.channels.fetch(cfg.textChannelId).catch(() => null)))) ||
        channelRouter.resolveRouteChannel(guild, "botembeds", null) ||
        guild.channels.cache.find((c) => c.isTextBased?.());
      if (!tc) continue;

      const queue = new GuildMusicQueue(guild, tc, vc);
      queue.stay247 = true;
      queue.autoplay = true;
      queues.set(gid, queue);
      console.log(`♾️ Auto-resumed 24/7 Multi-Song Radio in ${guild.name} (#${vc.name})`);
      queue.playNext().catch(() => { });
    } catch (err) {
      console.warn(`⚠️ Could not auto-resume 24/7 for guild ${gid}:`, err.message);
    }
  }
});

// Handle Interactive Player Control Buttons
client.on("interactionCreate", async (interaction) => {
  if (!interaction.isButton()) return;
  if (!interaction.customId.startsWith("music_")) return;

  const queue = queues.get(interaction.guildId);
  if (!queue || !queue.current) {
    return interaction.reply({
      content: "❌ Nothing is currently playing.",
      ephemeral: true,
    });
  }

  const memberVc = interaction.member?.voice?.channel;
  if (!memberVc || memberVc.id !== queue.voiceChannel.id) {
    return interaction.reply({
      content: "⚠️ Join my voice channel to use player controls!",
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
        if (queue.pausedAt) {
          queue.startedAt += Date.now() - queue.pausedAt;
          queue.pausedAt = 0;
        }
      } else {
        queue.player.pause();
        queue.pausedAt = Date.now();
      }
      await interaction.update(queue.buildNowPlayingPayload());
      break;
    case "music_skip":
      await interaction.reply({
        content: `⏭️ **${interaction.user.username}** skipped **${queue.current.title}**.`,
      });
      queue.player.stop(true);
      break;
    case "music_loop": {
      const order = ["off", "track", "queue"];
      queue.loopMode = order[(order.indexOf(queue.loopMode) + 1) % order.length];
      await interaction.update(queue.buildNowPlayingPayload());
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
        content: `🔀 **${interaction.user.username}** shuffled **${queue.tracks.length}** tracks in queue!`,
      });
      break;
    }
    case "music_stop":
      queue.destroy();
      await interaction.update({
        content: `🛑 Playback stopped by **${interaction.user.username}**.`,
        embeds: [],
        components: [],
      });
      break;
  }
});

// ============================================================
// PREFIX COMMAND HANDLER (%)
// ============================================================
client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(CONFIG.PREFIX)) return;

  const args = message.content.slice(CONFIG.PREFIX.length).trim().split(/\s+/);
  const cmd = (args.shift() || "").toLowerCase();
  const query = args.join(" ").trim();
  const guildId = message.guild.id;

  // %musichelp / %mhelp
  if (cmd === "musichelp" || cmd === "mhelp") {
    const p = CONFIG.PREFIX;
    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle("🎵 Multi-Platform Music Bot — Commands")
      .setDescription(
        "Stream songs & playlists from **YouTube, YouTube Music, Spotify, Apple Music, Deezer, SoundCloud, Bandcamp, Twitch, Direct Audio URLs**, and more!",
      )
      .addFields(
        {
          name: "▶️ Playback",
          value:
            `\`${p}play <song or URL>\` (\`${p}p\`) — Play song/playlist\n` +
            `\`${p}search <query>\` (\`${p}ms\`) — Pick from top 5 results\n` +
            `\`${p}pause\` / \`${p}resume\` — Pause or resume\n` +
            `\`${p}skip [count]\` (\`${p}s\`) — Skip track(s)\n` +
            `\`${p}stop\` (\`${p}dc\`, \`${p}leave\`) — Stop & leave VC\n` +
            `\`${p}seek <mm:ss>\` — Jump to timestamp`,
          inline: false,
        },
        {
          name: "📜 Queue & Controls",
          value:
            `\`${p}queue [page]\` (\`${p}q\`) — View queue\n` +
            `\`${p}nowplaying\` (\`${p}np\`) — Current song + progress bar\n` +
            `\`${p}volume <0-200>\` (\`${p}vol\`) — Adjust volume\n` +
            `\`${p}loop <off|track|queue>\` — Repeat mode\n` +
            `\`${p}shuffle\` / \`${p}clear\` / \`${p}remove <#>\` / \`${p}move <from> <to>\``,
          inline: false,
        },
        {
          name: "♾️ 24/7 Multi-Song Radio & Filters",
          value:
            `\`${p}247 [on|off]\` — Start/stop continuous 24/7 multi-song music in your VC (auto-resumes after restarts!)\n` +
            `\`${p}247add <song or playlist URL>\` — Add song(s) to the 24/7 playlist\n` +
            `\`${p}247list\` · \`${p}247remove <#>\` · \`${p}247shuffle\` · \`${p}247clear\`\n` +
            `\`${p}8d [on|off|slow|fast]\` · \`${p}filter <name>\` · \`${p}autoplay\``,
          inline: false,
        },
      )
      .setFooter({ text: "Ubuntu VPS & Windows Ready • Zero-Key Spotify/Apple/Deezer" });
    return message.reply({ embeds: [embed] });
  }

  // %play / %p
  if (cmd === "play" || cmd === "p") {
    if (!query) {
      return message.reply(
        `Usage: \`${CONFIG.PREFIX}play <song name | YouTube / Spotify / Apple Music / Deezer / SoundCloud URL>\``,
      );
    }

    const voiceChannel = message.member?.voice?.channel;
    if (!voiceChannel) {
      return message.reply("⚠️ Join a **Voice Channel** first!");
    }
    if (voiceChannel.type !== ChannelType.GuildVoice) {
      return message.reply("❌ Please join a standard Voice Channel (not a Stage Channel).");
    }

    let queue = queues.get(guildId);
    if (queue && queue.voiceChannel.id !== voiceChannel.id) {
      return message.reply(
        `⚠️ I am already playing in **${queue.voiceChannel.name}**. Join that channel first!`,
      );
    }

    if (!queue) {
      const conflict = botLock.checkConflict(guildId, "voice", "music.js");
      if (conflict) {
        return message.reply(
          `🔒 **${conflict.bot_name}** is currently busy in this server (\`${conflict.task_name}\`, scope: \`${conflict.scope}\`). Please wait or run \`%botlock clear\`.`,
        );
      }
    }

    const loadingMsg = await message.reply(`🔎 Fetching \`${query.slice(0, 120)}\`...`);

    try {
      const { playlistTitle, tracks } = await resolveInput(query, message.author.tag);

      if (!queue) {
        queue = new GuildMusicQueue(message.guild, message.channel, voiceChannel);
        queues.set(guildId, queue);
      } else {
        queue.textChannel = message.channel;
      }

      const wasIdle = !queue.current && queue.tracks.length === 0;
      queue.tracks.push(...tracks);

      const first = tracks[0];
      const meta = SOURCE_META[first.source] || SOURCE_META.other;

      if (playlistTitle && tracks.length > 1) {
        await loadingMsg.edit(
          `${meta.emoji} Queued **${tracks.length} tracks** from **${playlistTitle}** (${meta.name})!`,
        );
      } else if (wasIdle) {
        await loadingMsg.edit(
          `${meta.emoji} Loading **${first.title}** (${meta.name})...`,
        );
      } else {
        await loadingMsg.edit(
          `${meta.emoji} Added to queue (#${queue.tracks.length}): **${first.title}** \`[${formatDuration(first.duration)}]\` (${meta.name})`,
        );
      }

      if (wasIdle) {
        await queue.playNext();
      }
    } catch (err) {
      console.error("❌ Play command error:", err);
      await loadingMsg.edit(`❌ Failed to fetch song: \`${err.message}\``).catch(() => {});
    }
    return;
  }

  // %search / %ms — interactive 5-result selector (does not collide with channel.js %find)
  if (cmd === "search" || cmd === "ms") {
    if (!query) {
      return message.reply(`Usage: \`${CONFIG.PREFIX}search <song name>\` (also supports \`sc:\`, \`am:\`, \`dz:\`)`);
    }
    const voiceChannel = message.member?.voice?.channel;
    if (!voiceChannel || voiceChannel.type !== ChannelType.GuildVoice) {
      return message.reply("⚠️ Join a standard Voice Channel first!");
    }

    const statusMsg = await message.reply(`🔎 Searching for \`${query}\`...`);
    try {
      const results = await searchTracks(query, message.author.tag, 5);
      if (!results.length) {
        return statusMsg.edit(`❌ No results found for \`${query}\`.`);
      }

      const desc = results
        .map(
          (r, i) =>
            `**${i + 1}.** [${r.title}](${isHttpUrl(r.url) ? r.url : "https://youtube.com"}) — ${r.artist} \`[${formatDuration(r.duration)}]\``,
        )
        .join("\n");

      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(`🔎 Search Results for "${query}"`)
        .setDescription(desc)
        .setFooter({ text: "Click a button below within 30 seconds to play" });

      const row = new ActionRowBuilder().addComponents(
        results.map((_, i) =>
          new ButtonBuilder()
            .setCustomId(`pick_${i}`)
            .setLabel(`${i + 1}`)
            .setStyle(ButtonStyle.Primary),
        ),
      );

      await statusMsg.edit({ content: null, embeds: [embed], components: [row] });

      const collector = statusMsg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        time: 30000,
        filter: (i) => i.user.id === message.author.id,
      });

      collector.on("collect", async (btn) => {
        const idx = parseInt(btn.customId.split("_")[1], 10);
        const chosen = results[idx];
        collector.stop("selected");

        let queue = queues.get(guildId);
        if (!queue) {
          queue = new GuildMusicQueue(message.guild, message.channel, voiceChannel);
          queues.set(guildId, queue);
        }
        const wasIdle = !queue.current && queue.tracks.length === 0;
        queue.tracks.push(chosen);

        await btn.update({
          content: `✅ Selected **${chosen.title}** \`[${formatDuration(chosen.duration)}]\`!`,
          embeds: [],
          components: [],
        });

        if (wasIdle) await queue.playNext();
      });

      collector.on("end", (_, reason) => {
        if (reason !== "selected") {
          statusMsg.edit({ components: [] }).catch(() => {});
        }
      });
    } catch (err) {
      await statusMsg.edit(`❌ Search failed: \`${err.message}\``).catch(() => {});
    }
    return;
  }

  // ============================================================
  // 24/7 MULTI-SONG CONTINUOUS PLAYBACK COMMANDS (Work even when idle!)
  // ============================================================
  if (cmd === "247list" || cmd === "247playlist") {
    const cfg247 = getGuild247(guildId);
    const lines = cfg247.songs.slice(0, 25).map((s, i) => `**${i + 1}.** ${s}`);
    return message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(cfg247.enabled ? 0x22c55e : 0x5865f2)
          .setTitle(`♾️ 24/7 Multi-Song Playlist (${cfg247.songs.length} songs)`)
          .setDescription(
            `**Status:** ${cfg247.enabled ? `🟢 LIVE in <#${cfg247.voiceChannelId}>` : "🔴 OFF"} · **Shuffle:** ${cfg247.shuffle ? "ON" : "OFF"} · **Mode:** ${cfg247.isCustom ? "Custom" : "Default Curated"}\n\n` +
            lines.join("\n") +
            (cfg247.songs.length > 25 ? `\n*...and ${cfg247.songs.length - 25} more*` : ""),
          )
          .setFooter({ text: `Add songs: ${CONFIG.PREFIX}247add <song or URL> • Start: ${CONFIG.PREFIX}247 on` }),
      ],
    });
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
    let q = queues.get(guildId);
    const turnOn = modeArg === "on" ? true : modeArg === "off" ? false : !(q?.stay247 || curCfg.enabled);

    if (!turnOn) {
      updateGuild247(guildId, { enabled: false });
      if (q) {
        q.stay247 = false;
        if (cmd === "247stop") q.destroy();
      }
      return message.reply("⏱️ **24/7 Multi-Song Mode DISABLED** — I will no longer auto-loop 24/7.");
    }

    const vc = message.member?.voice?.channel || q?.voiceChannel;
    if (!vc || vc.type !== ChannelType.GuildVoice) {
      return message.reply("⚠️ Join a standard **Voice Channel** first, then run `%247 on`!");
    }

    if (!q) {
      q = new GuildMusicQueue(message.guild, message.channel, vc);
      queues.set(guildId, q);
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
      `♾️ **24/7 Multi-Song Radio ENABLED in <#${vc.id}>!**\n` +
      `• Rotating **${saved.songs.length} songs** non-stop (Shuffle: **${saved.shuffle ? "ON" : "OFF"}**)\n` +
      `• Auto-rejoins & resumes after bot restarts!\n` +
      `• Add your own songs/playlists anytime with \`${CONFIG.PREFIX}247add <song or URL>\` · View with \`${CONFIG.PREFIX}247list\``,
    );

    if (!q.current && q.tracks.length === 0) {
      q.playNext().catch(() => { });
    }
    return;
  }

  // Remaining commands require an active queue
  const queue = queues.get(guildId);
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
              return `**${start + i + 1}.** ${m.emoji} **${t.title}** — ${t.artist} \`[${formatDuration(t.duration)}]\``;
            })
            .join("\n")
        : "*No upcoming tracks in queue.*";

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`📜 Music Queue — ${message.guild.name}`)
      .setDescription(
        `**Now Playing:** ${queue.current ? `**${queue.current.title}** \`[${formatDuration(queue.current.duration)}]\`` : "Nothing"}\n\n${listText}`,
      )
      .setFooter({
        text: `Page ${safePage}/${totalPages} • ${queue.tracks.length} queued • Total: ${formatDuration(totalSec)} • Loop: ${queue.loopMode}`,
      });
    return message.reply({ embeds: [embed] });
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
});

// Auto-leave if everyone leaves the voice channel (unless %247 is on)
client.on("voiceStateUpdate", (oldState) => {
  const guildId = oldState.guild.id;
  const queue = queues.get(guildId);
  if (!queue || queue.stay247) return;

  const vc = oldState.guild.channels.cache.get(queue.voiceChannel.id);
  if (!vc) return;
  const humans = vc.members.filter((m) => !m.user.bot).size;
  if (humans === 0) {
    queue.scheduleIdleDisconnect();
  } else {
    queue.clearIdleTimer();
  }
});

// ============================================================
// GRACEFUL SHUTDOWN (PM2 / SYSTEMD / CTRL+C)
// ============================================================
function shutdown(signal) {
  console.log(`\n🛑 Received ${signal}. Cleaning up voice sessions & server locks...`);
  for (const queue of queues.values()) {
    queue.destroy();
  }
  const cleared = botLock.releaseAllForCurrentProcess();
  if (cleared > 0) console.log(`🔓 Released ${cleared} voice lock(s) on ${signal}.`);
  client.destroy();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("unhandledRejection", (err) => {
  console.error("❌ Unhandled rejection:", err);
});

// Warm up libsodium before logging in
(async () => {
  try {
    const sodium = require("libsodium-wrappers");
    await sodium.ready;
  } catch {
    // Fallback to other installed voice crypto
  }
  await client.login(CONFIG.TOKEN);
})().catch((err) => {
  console.error("❌ Failed to start Music Bot:", err.message || err);
  process.exit(1);
});
