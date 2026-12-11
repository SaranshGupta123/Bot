// ============================================================================
// MULTI-GAME STATS & GAMER PROFILE CONNECTOR (Valorant, Genshin Impact,
// Minecraft, Call of Duty, Roblox, Steam, Clash Royale & Any Custom Game!)
//
// Free Zero-Key Live APIs Built-In:
//   • Genshin Impact  -> Enka.Network Public API (AR, World Lv, Abyss, Achievements)
//   • Minecraft       -> PlayerDB / Mojang + Minotar 3D Skin Render (+ optional Hypixel key)
//   • Roblox          -> Official Roblox Public APIs (Friends, Followers, Avatar, Created)
// Optional API Keys in .env (graceful profile + Tracker links if omitted):
//   • Valorant        -> HENRIK_API_KEY (api.henrikdev.xyz)
//   • Steam           -> STEAM_API_KEY (api.steampowered.com)
//   • Clash Royale    -> CLASH_ROYALE_API_KEY (api.clashroyale.com)
//   • Call of Duty    -> TRN_API_KEY + manual/linked profile card
// ============================================================================

const path = require("path");
const http = require("http");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  MessageFlags,
  Events,
} = require("discord.js");
const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const { safeEdit, installSafeListenerGuard } = require("./suiteGuards");
const gameIntel = require("./gameIntel");

const SUPPORTED_GAMES = [
  { key: "valorant", aliases: ["val", "valo", "valorant"], name: "Valorant", emoji: "🎯", color: 0xff4655, placeholderId: "Name#TAG (e.g. TenZ#0505)", placeholderRegion: "ap / na / eu / kr (default: ap)" },
  { key: "genshin", aliases: ["genshin", "gi", "genshinimpact"], name: "Genshin Impact", emoji: "✨", color: 0x38bdf8, placeholderId: "9-digit UID (e.g. 800000001)", placeholderRegion: "asia / na / eu / sar" },
  { key: "minecraft", aliases: ["mc", "minecraft"], name: "Minecraft", emoji: "⛏️", color: 0x22c55e, placeholderId: "Java Username (e.g. Notch)", placeholderRegion: "java / bedrock" },
  { key: "cod", aliases: ["cod", "warzone", "mw", "codm"], name: "Call of Duty", emoji: "🪖", color: 0xf59e0b, placeholderId: "Activision ID (e.g. Ghost#1234567)", placeholderRegion: "atvi / psn / xbl / mobile" },
  { key: "roblox", aliases: ["roblox", "rblx"], name: "Roblox", emoji: "🟥", color: 0xef4444, placeholderId: "Roblox Username (e.g. Builderman)", placeholderRegion: "global" },
  { key: "steam", aliases: ["steam"], name: "Steam", emoji: "🎮", color: 0x1d4ed8, placeholderId: "SteamID64 or Custom URL Name", placeholderRegion: "global" },
  { key: "clash", aliases: ["clash", "cr", "clashroyale"], name: "Clash Royale", emoji: "👑", color: 0xa855f7, placeholderId: "Player Tag (e.g. #2PP)", placeholderRegion: "global" },
  { key: "bgmi", aliases: ["bgmi", "pubg", "pubgm"], name: "BGMI / PUBG", emoji: "🔫", color: 0xeab308, placeholderId: "Character ID or IGN", placeholderRegion: "india / global" },
  { key: "fortnite", aliases: ["fn", "fortnite"], name: "Fortnite", emoji: "🌩️", color: 0x8b5cf6, placeholderId: "Epic Games Display Name", placeholderRegion: "pc / psn / xbl" },
  { key: "apex", aliases: ["apex", "apexlegends"], name: "Apex Legends", emoji: "🔥", color: 0xdc2626, placeholderId: "EA / Origin Username", placeholderRegion: "PC / PS4 / X1" },
  { key: "gta", aliases: ["gta", "gtav", "gta5", "fivem"], name: "GTA V / Online", emoji: "🚗", color: 0x10b981, placeholderId: "Rockstar Social Club / FiveM ID", placeholderRegion: "pc / ps5 / xbox" },
];

function resolveGame(input) {
  const q = String(input || "").toLowerCase().trim();
  if (!q) return null;
  for (const g of SUPPORTED_GAMES) {
    if (g.key === q || g.aliases.includes(q)) return g;
  }
  return null;
}

async function fetchJson(url, headers = {}, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "RainfallGamingStatsBot/2.0", ...headers },
      signal: ctrl.signal,
    });
    const text = await res.text();
    let json = null;
    try { json = JSON.parse(text); } catch { }
    return { ok: res.ok, status: res.status, json, text };
  } catch (err) {
    return { ok: false, status: 0, json: null, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

// ============================================================================
// LIVE GAME API FETCHERS
// ============================================================================

async function fetchGenshinStats(uidRaw) {
  const uid = String(uidRaw || "").replace(/\D/g, "");
  if (!/^\d{9,10}$/.test(uid)) {
    return { error: "Invalid Genshin UID. Must be 9–10 digits (e.g. `800000001`)." };
  }
  const regionMap = { "6": "America (NA)", "7": "Europe (EU)", "8": "Asia", "9": "TW/HK/MO", "1": "China", "2": "China" };
  const serverRegion = regionMap[uid[0]] || "Global";

  const res = await fetchJson(`https://enka.network/api/uid/${uid}/?info`);
  if (!res.ok || !res.json?.playerInfo) {
    const reason =
      res.status === 404
        ? "UID not found on Genshin servers."
        : res.status === 424
          ? "Genshin game servers are under maintenance."
          : `Enka API unavailable (HTTP ${res.status || "timeout"}).`;
    return {
      embed: new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle(`✨ Genshin Impact — UID ${uid}`)
        .setDescription(`⚠️ Could not fetch live data right now (${reason}).\n\n🔗 **Profile:** https://enka.network/u/${uid}/`)
        .addFields({ name: "Region", value: serverRegion, inline: true }),
    };
  }

  const p = res.json.playerInfo;
  const abyss = p.towerFloorIndex
    ? `Floor **${p.towerFloorIndex}** — Chamber **${p.towerLevelIndex || 1}**`
    : "_Not cleared this cycle_";
  const theater = p.theaterActIndex ? `Act **${p.theaterActIndex}** (${p.theaterStarIndex || 0} ⭐)` : "_N/A_";
  const showcaseCount = Array.isArray(p.showAvatarInfoList) ? p.showAvatarInfoList.length : 0;

  return {
    embed: new EmbedBuilder()
      .setColor(0x38bdf8)
      .setTitle(`✨ Genshin Impact — ${p.nickname || `UID ${uid}`}`)
      .setDescription(p.signature ? `*"${p.signature}"*` : "_No in-game signature set_")
      .addFields(
        { name: "🆔 UID / Server", value: `\`${uid}\` (${serverRegion})`, inline: true },
        { name: "⭐ Adventure Rank", value: `**AR ${p.level || "?"}**`, inline: true },
        { name: "🌍 World Level", value: `**WL ${p.worldLevel ?? "?"}**`, inline: true },
        { name: "🏆 Achievements", value: `**${Number(p.finishAchievementNum || 0).toLocaleString()}**`, inline: true },
        { name: "🌀 Spiral Abyss", value: abyss, inline: true },
        { name: "🎭 Imaginarium Theater", value: theater, inline: true },
        { name: "👥 Character Showcase", value: `${showcaseCount} character(s) public`, inline: true },
        { name: "🔗 Full Build Card", value: `[Open on Enka.Network](https://enka.network/u/${uid}/)`, inline: true },
      )
      .setFooter({ text: "Live data via Enka.Network • Link yours: %link genshin <UID>" })
      .setTimestamp(),
  };
}

async function fetchMinecraftStats(usernameRaw) {
  const uname = String(usernameRaw || "").trim();
  if (!/^[a-zA-Z0-9_]{3,16}$/.test(uname)) {
    return { error: "Invalid Minecraft Java username (3–16 letters, numbers, or `_`)." };
  }
  const res = await fetchJson(`https://playerdb.co/api/player/minecraft/${encodeURIComponent(uname)}`);
  if (!res.ok || !res.json?.success || !res.json?.data?.player) {
    return { error: `Minecraft player \`${uname}\` not found on Mojang servers.` };
  }
  const pl = res.json.data.player;
  const uuid = pl.id;
  const rawUuid = pl.raw_id;
  const headUrl = `https://minotar.net/helm/${encodeURIComponent(pl.username)}/128.png`;
  const bodyUrl = `https://minotar.net/armor/body/${encodeURIComponent(pl.username)}/180.png`;

  const fields = [
    { name: "⛏️ Username", value: `**${pl.username}**`, inline: true },
    { name: "🆔 Mojang UUID", value: `\`${uuid}\``, inline: true },
    { name: "🔗 NameMC Profile", value: `[View Skin & History](https://namemc.com/profile/${rawUuid})`, inline: true },
  ];

  // Optional live Hypixel stats if HYPIXEL_API_KEY is configured in .env
  const hypixelKey = process.env.HYPIXEL_API_KEY;
  if (hypixelKey) {
    const hRes = await fetchJson(`https://api.hypixel.net/v2/player?uuid=${rawUuid}`, { "API-Key": hypixelKey });
    if (hRes.ok && hRes.json?.player) {
      const hp = hRes.json.player;
      const exp = Number(hp.networkExp || 0);
      const netLevel = Math.floor((Math.sqrt(2 * exp + 30625) / 50) - 2.5);
      const bw = hp.stats?.Bedwars || {};
      const sw = hp.stats?.SkyWars || {};
      fields.push(
        { name: "🌐 Hypixel Level", value: `**Lv.${Math.max(1, netLevel)}** (${Number(hp.karma || 0).toLocaleString()} Karma)`, inline: true },
        { name: "🛏️ BedWars", value: `Wins: **${bw.wins_bedwars || 0}** • Final Kills: **${bw.final_kills_bedwars || 0}**`, inline: true },
        { name: "☁️ SkyWars", value: `Wins: **${sw.wins || 0}** • Kills: **${sw.kills || 0}**`, inline: true },
      );
    }
  }

  return {
    embed: new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle(`⛏️ Minecraft Profile — ${pl.username}`)
      .setThumbnail(headUrl)
      .setImage(bodyUrl)
      .addFields(fields)
      .setFooter({ text: "Live Mojang + 3D Skin Render • Link yours: %link mc <username>" })
      .setTimestamp(),
  };
}

async function fetchRobloxStats(usernameRaw) {
  const uname = String(usernameRaw || "").trim();
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(uname)) {
    return { error: "Invalid Roblox username (3–20 characters)." };
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  let userId = null;
  try {
    const r = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "RainfallGamingStatsBot/2.0" },
      body: JSON.stringify({ usernames: [uname], excludeBannedUsers: false }),
      signal: ctrl.signal,
    });
    const j = await r.json();
    userId = j?.data?.[0]?.id || null;
  } catch { } finally {
    clearTimeout(timer);
  }
  if (!userId) return { error: `Roblox user \`${uname}\` not found.` };

  const [profileRes, friendsRes, followersRes, followingRes, thumbRes] = await Promise.all([
    fetchJson(`https://users.roblox.com/v1/users/${userId}`),
    fetchJson(`https://friends.roblox.com/v1/users/${userId}/friends/count`),
    fetchJson(`https://friends.roblox.com/v1/users/${userId}/followers/count`),
    fetchJson(`https://friends.roblox.com/v1/users/${userId}/followings/count`),
    fetchJson(`https://thumbnails.roblox.com/v1/users/avatar-headshot?userIds=${userId}&size=420x420&format=Png&isCircular=false`),
  ]);

  const p = profileRes.json || {};
  const avatarUrl = thumbRes.json?.data?.[0]?.imageUrl || null;
  const created = p.created ? `<t:${Math.floor(new Date(p.created).getTime() / 1000)}:D>` : "Unknown";

  return {
    embed: new EmbedBuilder()
      .setColor(0xef4444)
      .setTitle(`🟥 Roblox Profile — ${p.displayName || uname} (@${p.name || uname})${p.hasVerifiedBadge ? " ✅" : ""}`)
      .setThumbnail(avatarUrl)
      .setDescription(p.description ? p.description.slice(0, 300) : "_No bio set_")
      .addFields(
        { name: "🆔 User ID", value: `\`${userId}\``, inline: true },
        { name: "📅 Created", value: created, inline: true },
        { name: "🛡️ Status", value: p.isBanned ? "🔴 Banned" : "🟢 Active", inline: true },
        { name: "👥 Friends", value: `**${Number(friendsRes.json?.count || 0).toLocaleString()}**`, inline: true },
        { name: "⭐ Followers", value: `**${Number(followersRes.json?.count || 0).toLocaleString()}**`, inline: true },
        { name: "➡️ Following", value: `**${Number(followingRes.json?.count || 0).toLocaleString()}**`, inline: true },
        { name: "🔗 Profile Link", value: `[Open on Roblox.com](https://www.roblox.com/users/${userId}/profile)`, inline: false },
      )
      .setFooter({ text: "Live Official Roblox API • Link yours: %link roblox <username>" })
      .setTimestamp(),
  };
}

async function fetchValorantStats(riotIdRaw, regionRaw = "ap") {
  const clean = String(riotIdRaw || "").trim();
  if (!clean.includes("#")) {
    return { error: "Provide Riot ID as `Name#TAG` (e.g. `%val TenZ#0505 na`)." };
  }
  const [name, tag] = clean.split("#");
  const region = ["ap", "na", "eu", "kr", "latam", "br"].includes(String(regionRaw || "").toLowerCase())
    ? String(regionRaw).toLowerCase()
    : "ap";
  const trackerUrl = `https://tracker.gg/valorant/profile/riot/${encodeURIComponent(`${name}#${tag}`)}/overview`;

  const headers = {};
  if (process.env.HENRIK_API_KEY) headers.Authorization = process.env.HENRIK_API_KEY;

  const accRes = await fetchJson(
    `https://api.henrikdev.xyz/valorant/v1/account/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`,
    headers,
  );

  if (!accRes.ok || !accRes.json?.data) {
    const note =
      accRes.status === 401 || accRes.status === 403
        ? "Add a free `HENRIK_API_KEY` from https://docs.henrikdev.xyz to `.env` for live in-Discord Valorant rank & match stats."
        : accRes.status === 404
          ? `Riot account \`${name}#${tag}\` was not found.`
          : `Valorant stats API returned HTTP ${accRes.status || "timeout"}.`;
    return {
      embed: new EmbedBuilder()
        .setColor(0xff4655)
        .setTitle(`🎯 Valorant — ${name}#${tag}`)
        .setDescription(
          `🔗 **[View Full Live Stats on Tracker.gg](${trackerUrl})**\n\n` +
            `ℹ️ ${note}`,
        )
        .addFields(
          { name: "Riot ID", value: `\`${name}#${tag}\``, inline: true },
          { name: "Region", value: region.toUpperCase(), inline: true },
        )
        .setFooter({ text: "Link your Riot ID: %link val Name#TAG ap" }),
    };
  }

  const acc = accRes.json.data;
  const accRegion = acc.region || region;
  const mmrRes = await fetchJson(
    `https://api.henrikdev.xyz/valorant/v2/mmr/${encodeURIComponent(accRegion)}/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`,
    headers,
  );
  const mmr = mmrRes.json?.data || {};
  const cur = mmr.current_data || {};
  const peak = mmr.highest_rank || {};

  return {
    embed: new EmbedBuilder()
      .setColor(0xff4655)
      .setTitle(`🎯 Valorant Stats — ${acc.name}#${acc.tag}`)
      .setThumbnail(cur.images?.large || acc.card?.small || null)
      .setImage(acc.card?.wide || null)
      .addFields(
        { name: "🏅 Current Rank", value: `**${cur.currenttierpatched || "Unranked"}** (${cur.ranking_in_tier ?? 0} RR)`, inline: true },
        { name: "👑 Peak Rank", value: `**${peak.patched_tier || "N/A"}** (${peak.season || "-"})`, inline: true },
        { name: "⚡ Account Level", value: `**Lv.${acc.account_level || "?"}** (${accRegion.toUpperCase()})`, inline: true },
        { name: "📈 Last Match RR", value: cur.mmr_change_to_last_game !== undefined ? `${cur.mmr_change_to_last_game >= 0 ? "+" : ""}${cur.mmr_change_to_last_game} RR` : "N/A", inline: true },
        { name: "📊 Total ELO", value: `**${cur.elo ?? "N/A"}**`, inline: true },
        { name: "🔗 Full Match History", value: `[Open Tracker.gg](${trackerUrl})`, inline: true },
      )
      .setFooter({ text: "Live HenrikDev Valorant API • Link yours: %link val Name#TAG ap" })
      .setTimestamp(),
  };
}

async function fetchSteamStats(steamInput) {
  const raw = String(steamInput || "").trim();
  const key = process.env.STEAM_API_KEY;
  const profileUrl = /^\d{17}$/.test(raw)
    ? `https://steamcommunity.com/profiles/${raw}`
    : `https://steamcommunity.com/id/${encodeURIComponent(raw)}`;

  if (!key) {
    return {
      embed: new EmbedBuilder()
        .setColor(0x1d4ed8)
        .setTitle(`🎮 Steam Profile — ${raw}`)
        .setDescription(
          `🔗 **[Open Steam Community Profile](${profileUrl})**\n\n` +
            "ℹ️ Add a free `STEAM_API_KEY` (from `steamcommunity.com/dev/apikey`) to `.env` to display live playtime, owned games & online status right inside Discord!",
        ),
    };
  }

  let steamId = raw;
  if (!/^\d{17}$/.test(steamId)) {
    const van = await fetchJson(`https://api.steampowered.com/ISteamUser/ResolveVanityURL/v1/?key=${key}&vanityurl=${encodeURIComponent(steamId)}`);
    steamId = van.json?.response?.steamid || null;
    if (!steamId) return { error: `Steam vanity profile \`${raw}\` not found.` };
  }

  const [sumRes, gamesRes] = await Promise.all([
    fetchJson(`https://api.steampowered.com/ISteamUser/GetPlayerSummaries/v2/?key=${key}&steamids=${steamId}`),
    fetchJson(`https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?key=${key}&steamid=${steamId}&include_appinfo=1`),
  ]);
  const pl = sumRes.json?.response?.players?.[0];
  if (!pl) return { error: `SteamID \`${steamId}\` not found.` };

  const states = ["⚫ Offline", "🟢 Online", "🔴 Busy", "🟡 Away", "💤 Snooze", "🛒 Looking to Trade", "🎮 Looking to Play"];
  const owned = gamesRes.json?.response?.games || [];
  const topGames = [...owned]
    .sort((a, b) => (b.playtime_forever || 0) - (a.playtime_forever || 0))
    .slice(0, 5)
    .map((g, i) => `\`${i + 1}.\` **${g.name}** — ${Math.round((g.playtime_forever || 0) / 60).toLocaleString()}h`)
    .join("\n") || "_Game library is private_";

  return {
    embed: new EmbedBuilder()
      .setColor(0x1d4ed8)
      .setTitle(`🎮 Steam — ${pl.personaname}`)
      .setThumbnail(pl.avatarfull || null)
      .addFields(
        { name: "Status", value: pl.gameextrainfo ? `🎮 Playing **${pl.gameextrainfo}**` : (states[pl.personastate] || "Unknown"), inline: true },
        { name: "Owned Games", value: `**${gamesRes.json?.response?.game_count ?? "Private"}**`, inline: true },
        { name: "Profile", value: `[Steam Community](${pl.profileurl})`, inline: true },
        { name: "🏆 Most Played Games", value: topGames },
      )
      .setFooter({ text: "Live Official Steam Web API • %link steam <SteamID64|Vanity>" })
      .setTimestamp(),
  };
}

async function fetchClashStats(tagRaw) {
  const tag = String(tagRaw || "").trim().toUpperCase().replace(/^#?/, "#");
  const cleanTag = tag.slice(1);
  const royaleUrl = `https://royaleapi.com/player/${encodeURIComponent(cleanTag)}`;
  const key = process.env.CLASH_ROYALE_API_KEY;
  if (!key) {
    return {
      embed: new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle(`👑 Clash Royale — ${tag}`)
        .setDescription(
          `🔗 **[View Full Deck & Battle Log on RoyaleAPI](${royaleUrl})**\n\n` +
            "ℹ️ Add a free `CLASH_ROYALE_API_KEY` (from `developer.clashroyale.com`) to `.env` for live trophies, arena & clan stats inside Discord!",
        ),
    };
  }
  const res = await fetchJson(`https://api.clashroyale.com/v1/players/${encodeURIComponent(tag)}`, { Authorization: `Bearer ${key}` });
  if (!res.ok || !res.json?.name) return { error: `Clash Royale tag \`${tag}\` not found (HTTP ${res.status}).` };
  const p = res.json;
  return {
    embed: new EmbedBuilder()
      .setColor(0xa855f7)
      .setTitle(`👑 Clash Royale — ${p.name} (${p.tag})`)
      .addFields(
        { name: "🏆 Trophies", value: `**${p.trophies}** (Best: **${p.bestTrophies}**)`, inline: true },
        { name: "⚔️ Arena", value: p.arena?.name || "Unknown", inline: true },
        { name: "🛡️ Clan", value: p.clan?.name || "_No Clan_", inline: true },
        { name: "📊 Record", value: `Wins: **${p.wins}** • Losses: **${p.losses}** • 3-Crowns: **${p.threeCrownWins}**`, inline: false },
        { name: "🔗 RoyaleAPI", value: `[Full Profile](${royaleUrl})`, inline: true },
      )
      .setTimestamp(),
  };
}

async function fetchCodCard(activisionId, platform = "atvi", customStats = null) {
  const clean = String(activisionId || "").trim();
  const trackerUrl = `https://cod.tracker.gg/warzone/profile/${encodeURIComponent(platform || "atvi")}/${encodeURIComponent(clean)}/overview`;
  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle(`🪖 Call of Duty — ${clean}`)
    .setDescription(
      `🔗 **[Open Live Stats on COD Tracker](${trackerUrl})**\n` +
        `*(Activision closed public unauthenticated COD APIs — update your in-Discord rank/K/D anytime with \`%gset cod Rank | KD | Wins\`!)*`,
    )
    .addFields(
      { name: "Activision ID", value: `\`${clean}\``, inline: true },
      { name: "Platform", value: String(platform || "ATVI").toUpperCase(), inline: true },
    )
    .setFooter({ text: "Link COD: %link cod Name#1234567 atvi" })
    .setTimestamp();

  if (customStats && (customStats.rank || customStats.kd || customStats.notes)) {
    embed.addFields(
      { name: "🏅 Rank / Tier", value: customStats.rank || "-", inline: true },
      { name: "🎯 K/D / Win Rate", value: customStats.kd || "-", inline: true },
      { name: "📝 Loadout / Notes", value: customStats.notes || "-", inline: false },
    );
  }
  return { embed };
}

// ============================================================================
// MAIN MODULE INITIALIZER
// ============================================================================

function initGameStatsModule(ctx) {
  const { client, prefix = "%" } = ctx;
  const dbPath = path.join(__dirname, "..", "gamestats.sqlite");
  const sdb = openSafeDatabase(dbPath, { label: "gamestats.sqlite" });

  sdb.exec(`
    CREATE TABLE IF NOT EXISTS gamer_links (
      user_id TEXT NOT NULL,
      game_key TEXT NOT NULL,
      game_name TEXT NOT NULL,
      handle TEXT NOT NULL,
      region TEXT DEFAULT '',
      custom_rank TEXT DEFAULT '',
      custom_kd TEXT DEFAULT '',
      custom_notes TEXT DEFAULT '',
      updated_at TEXT,
      PRIMARY KEY (user_id, game_key)
    );
    CREATE INDEX IF NOT EXISTS idx_gamer_game ON gamer_links(game_key);
    CREATE TABLE IF NOT EXISTS price_watchlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      game_query TEXT NOT NULL,
      game_title TEXT NOT NULL,
      target_usd REAL NOT NULL,
      last_notified_price REAL DEFAULT 9999,
      created_at TEXT NOT NULL
    );
  `);

  // Background Price-Drop Watcher (checks watchlist every 30 minutes)
  const watchTimer = setInterval(async () => {
    if (!client?.isReady?.()) return;
    let items = [];
    try {
      items = sdb.prepare("SELECT * FROM price_watchlist").all();
    } catch {
      return;
    }
    for (const w of items) {
      const cmp = await gameIntel.compareGamePrices(w.game_query).catch(() => null);
      if (!cmp?.ok || !cmp.currentBest) continue;
      const curPrice = cmp.currentBest.priceUsd;
      if (curPrice <= w.target_usd && curPrice < (w.last_notified_price ?? 9999)) {
        const guild = client.guilds.cache.get(w.guild_id);
        const ch =
          (guild ? channelRouter.resolveRouteChannel(guild, "gamestats", null) : null) ||
          (await client.channels.fetch(w.channel_id).catch(() => null));
        if (ch?.isTextBased?.()) {
          const alertEmbed = new EmbedBuilder()
            .setColor(0x22c55e)
            .setTitle(`📉 PRICE DROP ALERT — ${cmp.title}!`)
            .setDescription(
              `<@${w.user_id}> your watched game just dropped below your target!\n\n` +
                `🏷️ **Best Store:** **${cmp.currentBest.storeName}**\n` +
                `💰 **Now:** ${gameIntel.fmtUsdInr(curPrice)} *(was $${cmp.currentBest.retailUsd.toFixed(2)}, **-${cmp.currentBest.savings}%**)*\n` +
                `📊 **Historical Low:** ${gameIntel.fmtUsdInr(cmp.cheapestEverUsd)} (${cmp.cheapestEverDate})\n` +
                `🔗 **[Open Store Deal](${cmp.currentBest.dealUrl})**`,
            )
            .setThumbnail(cmp.thumb || null)
            .setTimestamp();
          await ch.send({ content: `🔔 <@${w.user_id}>`, embeds: [alertEmbed] }).catch(() => {});
          sdb.prepare("UPDATE price_watchlist SET last_notified_price = ? WHERE id = ?").run(curPrice, w.id);
        }
      }
    }
  }, 30 * 60 * 1000);
  if (typeof watchTimer.unref === "function") watchTimer.unref();

  function saveLink(userId, gameKey, gameName, handle, region = "") {
    sdb.prepare(
      `INSERT INTO gamer_links (user_id, game_key, game_name, handle, region, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, game_key) DO UPDATE SET
         game_name = excluded.game_name,
         handle = excluded.handle,
         region = excluded.region,
         updated_at = excluded.updated_at`,
    ).run(String(userId), String(gameKey).toLowerCase(), gameName, String(handle).trim(), String(region || "").trim(), new Date().toISOString());
  }

  function updateCustomStats(userId, gameKey, rank, kd, notes) {
    const info = sdb.prepare(
      `UPDATE gamer_links SET custom_rank = ?, custom_kd = ?, custom_notes = ?, updated_at = ?
       WHERE user_id = ? AND game_key = ?`,
    ).run(rank || "", kd || "", notes || "", new Date().toISOString(), String(userId), String(gameKey).toLowerCase());
    return info.changes > 0;
  }

  function getUserLinks(userId) {
    return sdb.prepare("SELECT * FROM gamer_links WHERE user_id = ? ORDER BY game_name ASC").all(String(userId));
  }

  function getUserGame(userId, gameKey) {
    return sdb.prepare("SELECT * FROM gamer_links WHERE user_id = ? AND game_key = ?").get(String(userId), String(gameKey).toLowerCase());
  }

  function removeLink(userId, gameKey) {
    if (gameKey === "all") {
      return sdb.prepare("DELETE FROM gamer_links WHERE user_id = ?").run(String(userId)).changes;
    }
    return sdb.prepare("DELETE FROM gamer_links WHERE user_id = ? AND game_key = ?").run(String(userId), String(gameKey).toLowerCase()).changes;
  }

  async function fetchLiveForGame(gameKey, handle, region, row = null) {
    if (gameKey === "genshin") return fetchGenshinStats(handle);
    if (gameKey === "minecraft") return fetchMinecraftStats(handle);
    if (gameKey === "roblox") return fetchRobloxStats(handle);
    if (gameKey === "valorant") return fetchValorantStats(handle, region || "ap");
    if (gameKey === "steam") return fetchSteamStats(handle);
    if (gameKey === "clash") return fetchClashStats(handle);
    if (gameKey === "cod") {
      return fetchCodCard(handle, region || "atvi", row ? { rank: row.custom_rank, kd: row.custom_kd, notes: row.custom_notes } : null);
    }

    const gMeta = resolveGame(gameKey) || { name: row?.game_name || gameKey.toUpperCase(), emoji: "🎮", color: 0x6366f1 };
    const embed = new EmbedBuilder()
      .setColor(gMeta.color)
      .setTitle(`${gMeta.emoji} ${gMeta.name} — ${handle}`)
      .addFields(
        { name: "Player ID / IGN", value: `\`${handle}\``, inline: true },
        { name: "Region / Platform", value: region || "Global", inline: true },
      )
      .setFooter({ text: `Update custom rank/KD: ${prefix}gset ${gameKey} <Rank> | <KD> | <Notes>` })
      .setTimestamp();
    if (row && (row.custom_rank || row.custom_kd || row.custom_notes)) {
      embed.addFields(
        { name: "🏅 Rank / Tier", value: row.custom_rank || "-", inline: true },
        { name: "📊 Stats / K/D", value: row.custom_kd || "-", inline: true },
        { name: "📝 Notes", value: row.custom_notes || "-", inline: false },
      );
    }
    return { embed };
  }

  function buildGamerProfilePayload(targetUser) {
    const links = getUserLinks(targetUser.id);
    const lines = links.length
      ? links.map((l) => {
          const meta = resolveGame(l.game_key);
          const em = meta?.emoji || "🎮";
          const extra = l.custom_rank ? ` — 🏅 **${l.custom_rank}**${l.custom_kd ? ` (${l.custom_kd})` : ""}` : "";
          return `${em} **${l.game_name}:** \`${l.handle}\`${l.region ? ` *(${l.region})*` : ""}${extra}`;
        })
      : [`_No games connected yet! Run \`${prefix}gconnect\` or \`${prefix}link val Name#TAG\` to connect your games!_`];

    const embed = new EmbedBuilder()
      .setColor(0xec4899)
      .setAuthor({
        name: `${targetUser.username} — Connected Gaming Profile`,
        iconURL: targetUser.displayAvatarURL?.({ size: 128 }) || undefined,
      })
      .setThumbnail(targetUser.displayAvatarURL?.({ size: 256 }) || null)
      .setDescription(lines.join("\n"))
      .setFooter({ text: `Connect a game: ${prefix}gconnect • Quick fetch: ${prefix}val · ${prefix}genshin · ${prefix}mc · ${prefix}cod · ${prefix}roblox` })
      .setTimestamp();

    const components = [];
    if (links.length) {
      const btnRow = new ActionRowBuilder();
      for (const l of links.slice(0, 5)) {
        const meta = resolveGame(l.game_key);
        btnRow.addComponents(
          new ButtonBuilder()
            .setCustomId(`gstat:fetch:${targetUser.id}:${l.game_key}`)
            .setLabel(`Live ${l.game_name}`.slice(0, 40))
            .setEmoji(meta?.emoji || "🎮")
            .setStyle(ButtonStyle.Primary),
        );
      }
      components.push(btnRow);
    }
    return { embeds: [embed], components };
  }

  // ============================================================================
  // INTERACTIVE CONNECT MENU + MODAL + LIVE FETCH BUTTONS
  // ============================================================================

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      // 1) Select menu from %gconnect -> open Modal for that game
      if (interaction.isStringSelectMenu() && interaction.customId === "gstat:connect_menu") {
        const gKey = interaction.values[0];
        const meta = resolveGame(gKey) || { key: gKey, name: "Custom Game", placeholderId: "Username / UID / Tag", placeholderRegion: "Region / Platform" };

        const modal = new ModalBuilder()
          .setCustomId(`gstat:modal:${meta.key}`)
          .setTitle(`Connect ${meta.name} Account`);

        const idInput = new TextInputBuilder()
          .setCustomId("handle")
          .setLabel(`${meta.name} Username / Tag / UID`)
          .setPlaceholder(meta.placeholderId)
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(64);

        const regInput = new TextInputBuilder()
          .setCustomId("region")
          .setLabel("Region / Platform (Optional)")
          .setPlaceholder(meta.placeholderRegion)
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(24);

        const rankInput = new TextInputBuilder()
          .setCustomId("rank")
          .setLabel("Current Rank / AR / Level (Optional)")
          .setPlaceholder("e.g. Diamond 2 / AR 60 / Level 150")
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(40);

        modal.addComponents(
          new ActionRowBuilder().addComponents(idInput),
          new ActionRowBuilder().addComponents(regInput),
          new ActionRowBuilder().addComponents(rankInput),
        );
        return await interaction.showModal(modal);
      }

      // 2) Modal submit -> save linked game + show live stats immediately!
      if (interaction.isModalSubmit() && interaction.customId.startsWith("gstat:modal:")) {
        await interaction.deferReply();
        const gKey = interaction.customId.split(":")[2];
        const meta = resolveGame(gKey) || { key: gKey, name: gKey.toUpperCase() };
        const handle = interaction.fields.getTextInputValue("handle").trim();
        const region = (interaction.fields.getTextInputValue("region") || "").trim();
        const rank = (interaction.fields.getTextInputValue("rank") || "").trim();

        saveLink(interaction.user.id, meta.key, meta.name, handle, region);
        if (rank) updateCustomStats(interaction.user.id, meta.key, rank, "", "");

        const row = getUserGame(interaction.user.id, meta.key);
        const res = await fetchLiveForGame(meta.key, handle, region, row);
        if (res.error) {
          return await interaction.editReply(`✅ Linked **${meta.name}** (\`${handle}\`), though live lookup noted: ${res.error}`);
        }
        return await interaction.editReply({
          content: `✅ **Connected ${meta.name}** (\`${handle}\`) to ${interaction.user}!`,
          embeds: [res.embed],
        });
      }

      // 3) Quick live-fetch button on %gamer profile card
      if (interaction.isButton() && interaction.customId.startsWith("gstat:fetch:")) {
        const [, , targetId, gKey] = interaction.customId.split(":");
        const row = getUserGame(targetId, gKey);
        if (!row) {
          return await interaction.reply({ content: "❌ That game is no longer linked.", flags: MessageFlags.Ephemeral });
        }
        await interaction.deferReply();
        const res = await fetchLiveForGame(row.game_key, row.handle, row.region, row);
        if (res.error) return await interaction.editReply(`⚠️ ${res.error}`);
        return await interaction.editReply({ embeds: [res.embed] });
      }
    } catch (err) {
      if (err?.code !== 10062) console.error("[GameStats] Interaction error:", err.message);
    }
  });

  // ============================================================================
  // PREFIX COMMANDS
  // ============================================================================

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    const content = message.content.trim();
    if (!content.startsWith(prefix)) return;

    const args = content.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    const handledCmds = [
      "gconnect", "linkgame", "link", "unlink", "gset",
      "gamer", "gprofile", "gamers", "gadmin",
      "coach", "gcoach", "gconfig", "edpi", "gbudget", "budget",
      "freegames", "free", "deals", "pricedrop", "price", "pricewatch", "whattoplay", "recommend",
      "val", "valorant", "genshin", "gi", "mc", "minecraft", "cod", "warzone", "roblox", "rblx", "steam", "clash", "cr",
    ];
    if (!handledCmds.includes(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    if (cmd !== "gadmin") {
      message = await channelRouter.prepareFeatureMessage(message, "gamestats");
      if (!message) return;
    }

    // 1) Interactive Game Connector Menu (%gconnect / %linkgame)
    if (cmd === "gconnect" || cmd === "linkgame") {
      const menu = new StringSelectMenuBuilder()
        .setCustomId("gstat:connect_menu")
        .setPlaceholder("Choose a game to connect to your Discord profile...")
        .addOptions(
          SUPPORTED_GAMES.map((g) => ({
            label: g.name,
            value: g.key,
            description: g.placeholderId.slice(0, 90),
            emoji: g.emoji,
          })),
        );
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle("🎮 Connect Your Gaming Accounts")
            .setDescription(
              "Pick any game from the dropdown below to link your ID/Tag/UID — then check live stats anytime with `%val`, `%genshin`, `%mc`, `%cod`, `%roblox`, `%steam`, `%clash`, or `%gamer`!\n\n" +
                "**Or link in 1 line:**\n" +
                "`%link val Name#TAG ap` · `%link genshin 800000001` · `%link mc Notch`\n" +
                "`%link cod Ghost#1234567 atvi` · `%link roblox Builderman` · `%link custom FreeFire 123456789`",
            ),
        ],
        components: [new ActionRowBuilder().addComponents(menu)],
      });
    }

    // 2) Fast 1-line link: %link <game> <handle> [region]  OR  %link custom <GameName> <Handle> [region]
    if (cmd === "link") {
      const gArg = (args[1] || "").toLowerCase();
      if (!gArg) {
        return message.reply(
          `Usage: \`${prefix}link <val|genshin|mc|cod|roblox|steam|clash|bgmi|fortnite|apex|gta|custom> <ID/Tag> [region]\`\nOr run \`${prefix}gconnect\` for the interactive menu!`,
        );
      }
      if (gArg === "custom") {
        const customName = args[2];
        const customHandle = args[3];
        const customReg = args.slice(4).join(" ");
        if (!customName || !customHandle) {
          return message.reply(`Usage: \`${prefix}link custom <GameName> <Username/ID> [region]\` (e.g. \`${prefix}link custom FreeFire 99887766 India\`)`);
        }
        const safeKey = customName.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20) || "custom";
        saveLink(message.author.id, safeKey, customName, customHandle, customReg);
        return message.reply(`✅ Connected **${customName}** (\`${customHandle}\`) to your gaming profile! View anytime with \`${prefix}gamer\`.`);
      }

      const meta = resolveGame(gArg);
      if (!meta) {
        return message.reply(`⚠️ Unknown game \`${gArg}\`. Supported: ${SUPPORTED_GAMES.map((g) => `\`${g.key}\``).join(", ")} — or use \`${prefix}link custom <GameName> <ID>\`!`);
      }
      const handle = args[2];
      const region = args.slice(3).join(" ");
      if (!handle) {
        return message.reply(`Usage: \`${prefix}link ${meta.key} <${meta.placeholderId}> [region]\``);
      }
      saveLink(message.author.id, meta.key, meta.name, handle, region);
      return message.reply(`✅ Linked ${meta.emoji} **${meta.name}** (\`${handle}\`${region ? ` • ${region}` : ""}) to your profile! Run \`${prefix}${meta.key === "valorant" ? "val" : meta.key === "minecraft" ? "mc" : meta.key}\` or \`${prefix}gamer\` now!`);
    }

    // 3) Unlink a game: %unlink <game|all>
    if (cmd === "unlink") {
      const gArg = (args[1] || "").toLowerCase();
      if (!gArg) return message.reply(`Usage: \`${prefix}unlink <game|all>\``);
      const key = gArg === "all" ? "all" : (resolveGame(gArg)?.key || gArg);
      const removed = removeLink(message.author.id, key);
      return message.reply(removed > 0 ? `🗑️ Unlinked **${key}** from your gaming profile.` : `ℹ️ You didn't have **${key}** linked.`);
    }

    // 4) Custom rank / KD update: %gset <game> <Rank> | <KD/Stat> | <Notes>
    if (cmd === "gset") {
      const gArg = (args[1] || "").toLowerCase();
      const rest = content.slice(prefix.length).trim().replace(/^gset\s+\S+\s*/i, "");
      const key = resolveGame(gArg)?.key || gArg;
      if (!key || !rest) {
        return message.reply(`Usage: \`${prefix}gset <game> <Rank> | <K/D or Stat> | <Notes>\`\nExample: \`${prefix}gset cod Crimson II | 2.4 K/D | Warzone Sniper\``);
      }
      const [rank = "", kd = "", notes = ""] = rest.split("|").map((s) => s.trim());
      const ok = updateCustomStats(message.author.id, key, rank, kd, notes);
      if (!ok) return message.reply(`⚠️ Connect **${key}** first using \`${prefix}link ${key} <YourID>\` or \`${prefix}gconnect\`.`);
      return message.reply(`✅ Updated your **${key.toUpperCase()}** stats card (**${rank || "-"}** | **${kd || "-"}**). View with \`${prefix}gamer\`!`);
    }

    // 5) Gamer Profile Card: %gamer [@user]
    if (cmd === "gamer" || cmd === "gprofile") {
      const target = message.mentions.users.first() || message.author;
      return message.reply(buildGamerProfilePayload(target));
    }

    // 6) Server Gamers Directory / LFG: %gamers [game]
    if (cmd === "gamers") {
      const gArg = (args[1] || "").toLowerCase();
      const memberIds = new Set(message.guild.members.cache.keys());
      let rows;
      let title;
      if (gArg) {
        const meta = resolveGame(gArg);
        const key = meta?.key || gArg;
        rows = sdb.prepare("SELECT * FROM gamer_links WHERE game_key = ? ORDER BY updated_at DESC LIMIT 50").all(key);
        title = `${meta?.emoji || "🎮"} Server Players — ${meta?.name || gArg.toUpperCase()}`;
      } else {
        rows = sdb.prepare("SELECT * FROM gamer_links ORDER BY updated_at DESC LIMIT 50").all();
        title = `🎮 ${message.guild.name} — Connected Gamers Directory`;
      }
      const inGuild = rows.filter((r) => memberIds.size === 0 || memberIds.has(r.user_id)).slice(0, 18);
      const lines = inGuild.length
        ? inGuild.map((r) => `• <@${r.user_id}> — **${r.game_name}:** \`${r.handle}\`${r.custom_rank ? ` (${r.custom_rank})` : ""}`).join("\n")
        : `_No members have linked ${gArg || "any games"} yet! Run \`${prefix}gconnect\` to appear here._`;
      return message.reply({
        embeds: [new EmbedBuilder().setColor(0x6366f1).setTitle(title).setDescription(lines).setTimestamp()],
      });
    }

    // 7) Admin / Whitelist API Status & Unlink (%gadmin)
    if (cmd === "gadmin") {
      const sub = (args[1] || "status").toLowerCase();
      if (sub === "status") {
        if (!(await perms.requireTierMessage(message, "admin", "view gaming API status"))) return;
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(0x38bdf8)
              .setTitle("🎮 Gaming Stats API Status")
              .setDescription(
                [
                  "✨ **Genshin Impact (Enka.Network):** 🟢 Live (Free — No key needed)",
                  "⛏️ **Minecraft (Mojang + 3D Skin):** 🟢 Live (Free — No key needed)" + (process.env.HYPIXEL_API_KEY ? " + 🟢 Hypixel Key" : " *(optional `HYPIXEL_API_KEY`)*"),
                  "🟥 **Roblox (Official API):** 🟢 Live (Free — No key needed)",
                  `🎯 **Valorant (HenrikDev API):** ${process.env.HENRIK_API_KEY ? "🟢 Live (`HENRIK_API_KEY` set)" : "🟡 Link + Tracker.gg (add free `HENRIK_API_KEY` in `.env` for live rank)"}`,
                  `🎮 **Steam Web API:** ${process.env.STEAM_API_KEY ? "🟢 Live (`STEAM_API_KEY` set)" : "🟡 Link Card (add free `STEAM_API_KEY` in `.env` for live hours)"}`,
                  `👑 **Clash Royale API:** ${process.env.CLASH_ROYALE_API_KEY ? "🟢 Live" : "🟡 RoyaleAPI Card (add free `CLASH_ROYALE_API_KEY` in `.env`)"}`,
                  "🪖 **Call of Duty / BGMI / Fortnite / Custom:** 🟢 Linked Profile + Custom Stats (`%gset`)",
                ].join("\n"),
              ),
          ],
        });
      }
      if (sub === "unlink") {
        if (!(await perms.requireTierMessage(message, "whitelist", "unlink another member's gaming profile"))) return;
        const target = message.mentions.users.first();
        const key = (args[3] || "all").toLowerCase();
        if (!target) return message.reply(`Usage: \`${prefix}gadmin unlink @user <game|all>\``);
        const cnt = removeLink(target.id, key === "all" ? "all" : (resolveGame(key)?.key || key));
        return message.reply(`🗑️ Removed **${cnt}** linked game(s) for ${target}.`);
      }
      return message.reply(`Usage: \`${prefix}gadmin status\` or \`${prefix}gadmin unlink @user <game|all>\``);
    }

    // 7b) Pro Gaming Coach (%coach <game> [Rank | KD | HS% | DPI | Sens])
    if (cmd === "coach" || cmd === "gcoach") {
      const gameArg = args[1] || "valorant";
      const rest = content.slice(prefix.length).trim().split(/\s+/).slice(2).join(" ");
      const parts = rest ? rest.split("|").map((s) => s.trim()) : [];
      const linked = getUserGame(message.author.id, resolveGame(gameArg)?.key || gameArg.toLowerCase());
      const rank = parts[0] || linked?.custom_rank || "";
      const kd = parts[1] || linked?.custom_kd || "";
      const hsPct = parts[2] || "";
      const dpi = parts[3] || "";
      const sens = parts[4] || "";

      const loading = await message.reply(`🧠 Building your **${gameArg.toUpperCase()} Pro Coach Report**...`);
      const rep = await gameIntel.generateCoachingReport({ game: gameArg, rank, kd, hsPct, dpi, sens, useAi: true });
      const embed = new EmbedBuilder()
        .setColor(0x6366f1)
        .setTitle(`${rep.emoji} Pro Coaching Report — ${rep.game}${rank ? ` (${rank})` : ""}`)
        .addFields(
          { name: "🎯 What You Need to Improve", value: rep.improvements.map((x) => `• ${x}`).join("\n").slice(0, 1020), inline: false },
          {
            name: "⚙️ Optimal Pro Game Config",
            value:
              `• **DPI:** ${rep.proConfig.dpi}\n` +
              `• **Sens:** ${rep.proConfig.sens}\n` +
              `• **Crosshair:** \`${rep.proConfig.crosshair}\`\n` +
              `• **Graphics:** ${rep.proConfig.graphics}\n` +
              `• **Audio:** ${rep.proConfig.audio}`,
            inline: false,
          },
          { name: "🧠 Proper Thinking & Game Sense", value: rep.thinking.map((x) => `• ${x}`).join("\n").slice(0, 1020), inline: false },
          { name: "🏋️ Daily Proper Training Routine", value: rep.training.map((x) => `• ${x}`).join("\n").slice(0, 1020), inline: false },
        )
        .setFooter({ text: `Also try: ${prefix}gconfig ${gameArg} 800 0.35 • ${prefix}gbudget ${gameArg} 1000inr` })
        .setTimestamp();
      if (rep.aiTip) {
        embed.addFields({ name: "✨ Personalized AI Coach Notes", value: rep.aiTip.slice(0, 1020), inline: false });
      }
      return safeEdit(loading, { content: "", embeds: [embed] });
    }

    // 7c) Game Config & eDPI Calculator (%gconfig <game> [dpi] [sens])
    if (cmd === "gconfig" || cmd === "edpi") {
      const gameArg = args[1] || "valorant";
      const dpi = args[2] || "";
      const sens = args[3] || "";
      const prof = gameIntel.resolveCoachProfile(gameArg);
      const edpi = gameIntel.analyzeEdpi(prof, dpi, sens);
      const embed = new EmbedBuilder()
        .setColor(0x0ea5e9)
        .setTitle(`⚙️ ${prof.emoji} ${prof.name} — Pro Config & Aim Settings`)
        .addFields(
          { name: "🖱️ Mouse DPI", value: prof.proConfig.dpi, inline: true },
          { name: "🎯 Pro Sensitivity", value: prof.proConfig.sens, inline: true },
          { name: "➕ Crosshair", value: `\`${prof.proConfig.crosshair}\``, inline: false },
          { name: "🖥️ Competitive Graphics", value: prof.proConfig.graphics, inline: false },
          { name: "🎧 Audio Setup", value: prof.proConfig.audio, inline: false },
        )
        .setFooter({ text: `Check your eDPI: ${prefix}gconfig ${gameArg} <DPI> <Sens> (e.g. ${prefix}gconfig val 800 0.35)` });
      if (edpi) {
        embed.addFields({
          name: `📏 Your eDPI Analysis (${edpi.dpi} × ${edpi.sens} = ${edpi.edpi})`,
          value: `Pro Sweet Spot: **${edpi.sweetSpot}**\n${edpi.verdict}`,
          inline: false,
        });
      }
      return message.reply({ embeds: [embed] });
    }

    // 7d) Smart Budget Buying Guide (%gbudget <game> <budget e.g. 500inr | 15usd | 0>)
    if (cmd === "gbudget" || cmd === "budget") {
      const gameArg = args[1] || "valorant";
      const budgetRaw = args[2] || "1000inr";
      const rep = await gameIntel.generateCoachingReport({ game: gameArg, budget: budgetRaw, useAi: false });
      const embed = new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle(`💰 Smart Budget Buying Guide — ${rep.emoji} ${rep.game}`)
        .setDescription(`Your Budget: **₹${rep.budget.inr.toLocaleString("en-IN")}** (~**$${rep.budget.usd.toFixed(2)} USD**) · Tier: **${rep.budget.tier.toUpperCase()}**`)
        .addFields(
          { name: "✅ Best Things to Buy on Your Budget (BP, Skins, Gear)", value: rep.budget.advice.map((x) => `• ${x}`).join("\n").slice(0, 1020), inline: false },
          { name: "🚫 Traps to AVOID (Don't Waste Money)", value: rep.budget.avoid.map((x) => `• ${x}`).join("\n").slice(0, 1020), inline: false },
        )
        .setFooter({ text: `Compare live game store prices: ${prefix}price <game> • Free games: ${prefix}freegames` })
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    // 7e) Live Free Games & Giveaways (%freegames [all|epic|giveaways|shooter|rpg])
    if (cmd === "freegames" || cmd === "free") {
      const cat = args[1] || "all";
      const loading = await message.reply("🎁 Fetching live **100% FREE Games & Giveaways** (Epic, Steam, GOG, PC)...");
      const data = await gameIntel.fetchFreeGames({ category: cat });

      const epicLines = data.epicFreeNow.length
        ? data.epicFreeNow.map((g) => `• **[${g.title}](${g.url})** ~~${g.originalPrice}~~ → **FREE!**`).join("\n")
        : "_No active Epic freebies parsed right now._";
      const upcomingLines = data.epicUpcoming.length
        ? data.epicUpcoming.map((g) => `• **${g.title}** (Coming Soon — Free!)`).join("\n")
        : "";
      const gpLines = data.giveaways
        .slice(0, 6)
        .map((g) => `• **[${g.title}](${g.url})** (${g.worth} · ${g.platforms})`)
        .join("\n");
      const f2pLines = data.freeToPlay
        .slice(0, 5)
        .map((g) => `• **[${g.title}](${g.url})** — \`${g.genre}\``)
        .join("\n");

      const embed = new EmbedBuilder()
        .setColor(0x10b981)
        .setTitle("🎁 Live Free Games & Giveaways Right Now")
        .addFields(
          { name: "🟣 Epic Games Store — FREE NOW", value: epicLines.slice(0, 1020), inline: false },
          ...(upcomingLines ? [{ name: "⏳ Epic Games — Upcoming Freebies", value: upcomingLines.slice(0, 1020), inline: false }] : []),
          { name: "🔥 Active PC/Steam/Console Giveaways (GamerPower)", value: (gpLines || "_None active_").slice(0, 1020), inline: false },
          { name: `🎮 Top Free-to-Play PC Games (${cat})`, value: (f2pLines || "_None_").slice(0, 1020), inline: false },
        )
        .setFooter({ text: `Check store price drops: ${prefix}deals • Compare prices: ${prefix}price <game>` })
        .setTimestamp();
      return safeEdit(loading, { content: "", embeds: [embed] });
    }

    // 7f) Live Hottest Price Drops (%deals [maxPriceUSD] [Savings|Price|Deal Rating])
    if (cmd === "deals" || cmd === "pricedrop") {
      const maxPrice = parseFloat(args[1]) || 25;
      const loading = await message.reply(`📉 Scanning 25+ stores (Steam, Epic, GOG, Humble, GMG, Fanatical) for **Hot Price Drops under $${maxPrice}**...`);
      const res = await gameIntel.getHotPriceDrops({ maxPrice, sortBy: "Savings", limit: 10 });
      if (!res.ok || !res.deals.length) return safeEdit(loading, `❌ ${res.error || "No live deals found."}`);
      const lines = res.deals.map(
        (d, i) =>
          `**${i + 1}. [${d.title}](${d.dealUrl})** — **-$${(d.normalUsd - d.saleUsd).toFixed(2)} (-${d.savings}%)**\n` +
          `   ${d.status} · **${d.storeName}**: ${gameIntel.fmtUsdInr(d.saleUsd)} ~~$${d.normalUsd.toFixed(2)}~~`,
      );
      const embed = new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle(`📉 Hottest Live Game Price Drops (Under $${maxPrice})`)
        .setDescription(lines.join("\n\n").slice(0, 3950))
        .setFooter({ text: `Compare any specific game across all stores: ${prefix}price Cyberpunk 2077` })
        .setTimestamp();
      return safeEdit(loading, { content: "", embeds: [embed] });
    }

    // 7g) Cross-Website Price Comparison + Historical Low (%price <game title>)
    if (cmd === "price") {
      const q = args.slice(1).join(" ").trim();
      if (!q) return message.reply(`💰 **Usage:** \`${prefix}price <game title>\` (e.g. \`${prefix}price Cyberpunk 2077\` or \`${prefix}price Elden Ring\`)`);
      const loading = await message.reply(`🔍 Comparing **${q}** prices across Steam, Epic, GOG, Humble, GMG, Fanatical & 20+ stores...`);
      const cmp = await gameIntel.compareGamePrices(q);
      if (!cmp.ok) return safeEdit(loading, `❌ ${cmp.error}`);

      const offerLines = cmp.offers
        .slice(0, 8)
        .map(
          (o, i) =>
            `${i === 0 ? "🏆" : "•"} **[${o.storeName}](${o.dealUrl})** — ${gameIntel.fmtUsdInr(o.priceUsd)}` +
            (o.savings > 0 ? ` *(~~$${o.retailUsd.toFixed(2)}~~ · **-${o.savings}%**)*` : " *(Full Price)*"),
        )
        .join("\n");

      const embed = new EmbedBuilder()
        .setColor(cmp.trendBadge === "ALL-TIME LOW" || cmp.trendBadge === "FREE" ? 0x22c55e : cmp.trendBadge === "PRICE DROP" ? 0xf59e0b : 0x6366f1)
        .setTitle(`💰 Price Stats & Cross-Store Compare — ${cmp.title}`)
        .setThumbnail(cmp.thumb || null)
        .setDescription(`**Price Verdict (${cmp.trendBadge}):**\n${cmp.trendVerdict}`)
        .addFields(
          { name: "🏷️ Best Price Right Now", value: cmp.currentBest ? `${cmp.currentBest.storeName}: ${gameIntel.fmtUsdInr(cmp.currentBest.priceUsd)}` : "N/A", inline: true },
          { name: "📉 All-Time Lowest Ever", value: `${gameIntel.fmtUsdInr(cmp.cheapestEverUsd)} (${cmp.cheapestEverDate})`, inline: true },
          { name: "🛒 Prices Across Websites / Stores", value: (offerLines || "_No active store offers_").slice(0, 1020), inline: false },
        )
        .setFooter({ text: `Set price-drop alert: ${prefix}pricewatch add ${cmp.title} ${Math.max(1, Math.floor(cmp.cheapestEverUsd || 10))}` })
        .setTimestamp();
      return safeEdit(loading, { content: "", embeds: [embed] });
    }

    // 7h) Price-Drop Watchlist (%pricewatch add <game> <targetUSD> | list | del <id>)
    if (cmd === "pricewatch") {
      const sub = (args[1] || "list").toLowerCase();
      if (sub === "add") {
        const targetUsd = parseFloat(args[args.length - 1]);
        const query = args.slice(2, -1).join(" ").trim();
        if (!query || Number.isNaN(targetUsd) || targetUsd <= 0) {
          return message.reply(`🔔 **Usage:** \`${prefix}pricewatch add <Game Name> <TargetPriceUSD>\`\nExample: \`${prefix}pricewatch add Cyberpunk 2077 20\``);
        }
        const cmp = await gameIntel.compareGamePrices(query);
        const title = cmp.ok ? cmp.title : query;
        const info = sdb
          .prepare(
            "INSERT INTO price_watchlist (guild_id, channel_id, user_id, game_query, game_title, target_usd, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
          )
          .run(message.guild.id, message.channelId, message.author.id, query, title, targetUsd, new Date().toISOString());
        return message.reply(
          `🔔 Watching **#${info.lastInsertRowid} ${title}**! I'll ping you here whenever any store drops it to **$${targetUsd.toFixed(2)}** (~₹${Math.round(targetUsd * gameIntel.USD_TO_INR)}) or lower.` +
            (cmp.ok && cmp.currentBest ? `\n*(Current best: **${cmp.currentBest.storeName}** at ${gameIntel.fmtUsdInr(cmp.currentBest.priceUsd)})*` : ""),
        );
      }
      if (sub === "del" || sub === "remove") {
        const id = parseInt(args[2], 10);
        const cnt = sdb.prepare("DELETE FROM price_watchlist WHERE id = ? AND user_id = ?").run(id, message.author.id).changes;
        return message.reply(cnt ? `🗑️ Removed price alert **#${id}**.` : "❌ Watchlist ID not found.");
      }
      const rows = sdb.prepare("SELECT * FROM price_watchlist WHERE guild_id = ? ORDER BY id DESC LIMIT 15").all(message.guild.id);
      if (!rows.length) {
        return message.reply(`🔔 No price alerts yet! Add one with \`${prefix}pricewatch add Elden Ring 30\`.`);
      }
      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle(`🔔 ${message.guild.name} — Active Price-Drop Watchlist`)
        .setDescription(
          rows
            .map((r) => `**#${r.id}** · **${r.game_title}** — Alert ≤ **$${r.target_usd.toFixed(2)}** (~₹${Math.round(r.target_usd * gameIntel.USD_TO_INR)}) *(by <@${r.user_id}>)*`)
            .join("\n"),
        )
        .setFooter({ text: `Checked automatically every 30 mins • Remove: ${prefix}pricewatch del <id>` });
      return message.reply({ embeds: [embed] });
    }

    // 7i) What Game Should I Play? (%whattoplay [free|lowpc|budget|fps|story|coop|chill|openworld])
    if (cmd === "whattoplay" || cmd === "recommend") {
      const filter = args.slice(1).join(" ").trim() || "all";
      const picks = gameIntel.recommendGames({ filter });
      const embed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle(`🎮 What Should You Play? (Filter: ${filter.toUpperCase()})`)
        .setDescription(
          picks
            .map((g) => `• **${g.title}** — \`${g.price}\` · \`${g.specs}\`\n  *${g.why}*`)
            .join("\n\n")
            .slice(0, 3950),
        )
        .setFooter({ text: `Filters: free · lowpc · budget · fps · story · coop · chill · openworld | Live freebies: ${prefix}freegames` });
      return message.reply({ embeds: [embed] });
    }

    // 8) Direct Live Game Fetch Commands (%val, %genshin, %mc, %cod, %roblox, %steam, %clash)
    const meta = resolveGame(cmd);
    if (!meta) return;

    const mentioned = message.mentions.users.first();
    let handle = null;
    let region = "";
    let linkedRow = null;

    if (mentioned || !args[1]) {
      const targetUser = mentioned || message.author;
      linkedRow = getUserGame(targetUser.id, meta.key);
      if (!linkedRow) {
        return message.reply(
          targetUser.id === message.author.id
            ? `ℹ️ You haven't connected **${meta.name}** yet!\n• Connect interactively: \`${prefix}gconnect\`\n• Quick link: \`${prefix}link ${meta.key} <${meta.placeholderId}>\`\n• Or check directly: \`${prefix}${cmd} <${meta.placeholderId}>\``
            : `ℹ️ ${targetUser} hasn't connected their **${meta.name}** account yet.`,
        );
      }
      handle = linkedRow.handle;
      region = linkedRow.region;
    } else {
      handle = args[1];
      region = args.slice(2).join(" ");
    }

    const loading = await message.reply(`🔄 Fetching live ${meta.emoji} **${meta.name}** stats for \`${handle}\`...`);
    const res = await fetchLiveForGame(meta.key, handle, region, linkedRow);
    if (res.error) return safeEdit(loading, `❌ ${res.error}`);
    return safeEdit(loading, { content: "", embeds: [res.embed] });
  });

  // ============================================================================
  // CROSS-PLATFORM HTTP REST API HANDLER (Used by antinuke.js on VPS & Windows!)
  // ============================================================================
  async function handleApiRequest(req, res, pathname, url, readJsonBodyFn, sendJsonFn) {
    if (!pathname.startsWith("/api/gamestats")) return false;

    if (pathname === "/api/gamestats/free-games" && req.method === "GET") {
      const cat = url.searchParams.get("category") || "all";
      const data = await gameIntel.fetchFreeGames({ category: cat });
      sendJsonFn(res, 200, data);
      return true;
    }

    if (pathname === "/api/gamestats/deals" && req.method === "GET") {
      const maxPrice = Number(url.searchParams.get("maxPrice") || 30);
      const sortBy = url.searchParams.get("sort") || "Savings";
      const limit = Number(url.searchParams.get("limit") || 15);
      const data = await gameIntel.getHotPriceDrops({ maxPrice, sortBy, limit });
      sendJsonFn(res, 200, data);
      return true;
    }

    if (pathname === "/api/gamestats/price" && req.method === "GET") {
      const q = url.searchParams.get("q") || "";
      const data = await gameIntel.compareGamePrices(q);
      sendJsonFn(res, data.ok ? 200 : 400, data);
      return true;
    }

    if (pathname === "/api/gamestats/recommend" && req.method === "GET") {
      const filter = url.searchParams.get("filter") || "all";
      sendJsonFn(res, 200, { ok: true, filter, games: gameIntel.recommendGames({ filter }) });
      return true;
    }

    if (pathname === "/api/gamestats/coach" && (req.method === "GET" || req.method === "POST")) {
      let body = {};
      if (req.method === "POST" && readJsonBodyFn) {
        body = await readJsonBodyFn(req).catch(() => ({}));
      } else {
        body = {
          game: url.searchParams.get("game") || "valorant",
          rank: url.searchParams.get("rank") || "",
          kd: url.searchParams.get("kd") || "",
          hsPct: url.searchParams.get("hsPct") || "",
          dpi: url.searchParams.get("dpi") || "",
          sens: url.searchParams.get("sens") || "",
          budget: url.searchParams.get("budget") || "1000inr",
          notes: url.searchParams.get("notes") || "",
        };
      }
      const rep = await gameIntel.generateCoachingReport(body);
      sendJsonFn(res, 200, rep);
      return true;
    }

    if (pathname === "/api/gamestats/lookup" && req.method === "GET") {
      const game = url.searchParams.get("game") || "";
      const handle = url.searchParams.get("handle") || "";
      const region = url.searchParams.get("region") || "";
      const meta = resolveGame(game);
      if (!meta || !handle) {
        sendJsonFn(res, 400, { ok: false, error: "Provide valid game (val, genshin, mc, roblox, steam, clash, cod) and handle." });
        return true;
      }
      const resObj = await fetchLiveForGame(meta.key, handle, region, null);
      if (resObj.error) {
        sendJsonFn(res, 400, { ok: false, error: resObj.error });
        return true;
      }
      sendJsonFn(res, 200, { ok: true, game: meta.name, embed: resObj.embed?.toJSON?.() || null });
      return true;
    }

    return false;
  }

  function shutdown() {
    clearInterval(watchTimer);
    try { sdb.close(); } catch { }
  }

  return {
    db: sdb,
    SUPPORTED_GAMES,
    gameIntel,
    saveLink,
    getUserLinks,
    fetchGenshinStats,
    fetchMinecraftStats,
    fetchRobloxStats,
    fetchValorantStats,
    handleApiRequest,
    shutdown,
  };
}

module.exports = {
  SUPPORTED_GAMES,
  initGameStatsModule,
  fetchGenshinStats,
  fetchMinecraftStats,
  fetchRobloxStats,
  fetchValorantStats,
  gameIntel,
};

// ============================================================================
// STANDALONE RUNNER (`node modules/gameStats.js`) — Works on Windows & Linux VPS!
// Runs BOTH the Discord Bot AND a local HTTP API (`http://localhost:3005/api/gamestats/*`)
// ============================================================================
if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.GAMESTATS_BOT_TOKEN || process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN1;
  const apiPort = Number(process.env.GAMESTATS_PORT || 3005);

  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });
  installSafeListenerGuard(client);
  client.on("error", (err) => console.error("[GameStats] Client error:", err.message));
  const mod = initGameStatsModule({ client, prefix: process.env.PREFIX || "%" });

  // Standalone Cross-Platform Web API Server (works on Windows & VPS even without antinuke.js!)
  const standaloneServer = http.createServer(async (req, res) => {
    const corsHeaders = {
      "Content-Type": "application/json; charset=utf-8",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };
    if (req.method === "OPTIONS") {
      res.writeHead(204, corsHeaders);
      return res.end();
    }
    const url = new URL(req.url, `http://localhost:${apiPort}`);
    const sendJson = (r, status, body) => {
      r.writeHead(status, corsHeaders);
      r.end(JSON.stringify(body));
    };
    const readBody = (r) =>
      new Promise((resolve) => {
        let raw = "";
        r.on("data", (c) => { raw += c; });
        r.on("end", () => { try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); } });
      });

    if (url.pathname === "/api/gamestats/health") {
      return sendJson(res, 200, { ok: true, mode: "standalone", platform: process.platform });
    }
    const handled = await mod.handleApiRequest(req, res, url.pathname, url, readBody, sendJson);
    if (!handled) sendJson(res, 404, { error: "Not found" });
  });

  standaloneServer.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.log(`ℹ️ GameStats API port ${apiPort} already in use (another instance or antinuke.js is running).`);
    }
  });
  standaloneServer.listen(apiPort, () => {
    console.log(`🌐 GameStats Cross-Platform API running on http://localhost:${apiPort}/api/gamestats/* (${process.platform})`);
  });

  if (token) {
    client.once(Events.ClientReady, (c) => {
      console.log(`🎯 Standalone Gaming Stats Bot online as ${c.user.tag} (${c.guilds.cache.size} servers)`);
    });
    client.login(token);
  } else {
    console.log("ℹ️ No DISCORD_TOKEN set — running GameStats in Web/Windows API-Only mode.");
  }

  process.on("SIGINT", () => {
    try { standaloneServer.close(); } catch { }
    mod.shutdown();
    process.exit(0);
  });
}
