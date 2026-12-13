// ============================================================================
// HINATA PICS & AUTO-HINATA SCHEDULER MODULE
// Sends fresh, non-repeating high-res Hinata Hyuga artworks to a chosen channel
// on any custom timer (1m–24h), persisted in SQLite across PM2 restarts!
// Sources: Safebooru + Konachan + Wallhaven (SFW Anime-Only, zero repeats).
// ============================================================================

const path = require("path");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events,
} = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");

const UA = "HinataMidnightBot/2.0 (Discord Bot)";
const MIDNIGHT_COLORS = [0x38bdf8, 0xa855f7, 0xdc143c, 0x1d4ed8];
const DIVIDER = "❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️";

const FALLBACK_HINATA_PICS = [
  {
    url: "https://safebooru.org/images/52/cd50bf99685012229862dfe7462e5f3ca65a3093.jpg",
    source: "Curated Archive",
    width: 2048,
    height: 2048,
    quality: "4K UHD",
  },
  {
    url: "https://safebooru.org/images/33/5b766081c825c3d99fe0c2f417cbae79f1fbd65f.jpg",
    source: "Curated Archive",
    width: 2048,
    height: 2048,
    quality: "4K UHD",
  },
  {
    url: "https://s4.anilist.co/file/anilistcdn/character/large/b1555-Q41GLTV3FvYF.png",
    source: "AniList Official",
    width: 900,
    height: 1200,
    quality: "HD",
  },
];

function classifyQuality(w, h) {
  const maxDim = Math.max(w || 0, h || 0);
  const minDim = Math.min(w || 0, h || 0);
  if (maxDim >= 3600 || minDim >= 2000) return "4K UHD";
  if (maxDim >= 2000 || minDim >= 1350) return "2K QHD";
  if (maxDim >= 1200) return "Full HD";
  return "HD";
}

function parseIntervalToMins(raw) {
  if (!raw) return null;
  const str = String(raw).trim().toLowerCase();
  const m = str.match(/^(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours)?$/);
  if (!m) return null;
  const val = parseFloat(m[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  const unit = m[2] || "m";
  const mins = unit.startsWith("h") ? Math.round(val * 60) : Math.round(val);
  return Math.max(1, Math.min(1440, mins));
}

function formatIntervalLabel(mins) {
  const n = Number(mins) || 30;
  if (n >= 60 && n % 60 === 0) {
    const h = n / 60;
    return `${h} hour${h === 1 ? "" : "s"}`;
  }
  if (n > 60) {
    const h = Math.floor(n / 60);
    const rem = n % 60;
    return `${h}h ${rem}m`;
  }
  return `${n} min${n === 1 ? "" : "s"}`;
}

async function fetchJsonSafe(url, timeoutMs = 7000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchFromSafebooru(page) {
  const qs = new URLSearchParams({
    page: "dapi",
    s: "post",
    q: "index",
    json: "1",
    limit: "25",
    pid: String(page),
    tags: "hyuuga_hinata -animated -video -webm -mp4 -comic -4koma",
  });
  const posts = await fetchJsonSafe(`https://safebooru.org/index.php?${qs.toString()}`);
  if (!Array.isArray(posts)) return [];
  return posts
    .filter((p) => p?.id && (p.sample_url || p.file_url) && /\.(jpg|jpeg|png|webp)$/i.test(p.file_url || p.sample_url))
    .map((p) => {
      const w = Number(p.width) || 1280;
      const h = Number(p.height) || 1280;
      return {
        url: p.sample_url || p.file_url,
        fullUrl: p.file_url || p.sample_url,
        width: w,
        height: h,
        quality: classifyQuality(w, h),
        source: "Safebooru",
      };
    });
}

async function fetchFromKonachan(page) {
  const qs = new URLSearchParams({
    tags: "hyuuga_hinata rating:safe",
    limit: "20",
    page: String(page),
  });
  const posts = await fetchJsonSafe(`https://konachan.net/post.json?${qs.toString()}`);
  if (!Array.isArray(posts)) return [];
  return posts
    .filter((p) => p?.id && p.sample_url && p.file_url && /\.(jpg|jpeg|png|webp)$/i.test(p.file_url))
    .map((p) => {
      const w = Number(p.width) || 1920;
      const h = Number(p.height) || 1080;
      return {
        url: p.sample_url,
        fullUrl: p.file_url,
        width: w,
        height: h,
        quality: classifyQuality(w, h),
        source: "Konachan",
      };
    });
}

async function fetchFromWallhaven(page) {
  const qs = new URLSearchParams({
    q: '"hinata hyuga"',
    purity: "100",
    categories: "010",
    sorting: "random",
    page: String(page),
  });
  const json = await fetchJsonSafe(`https://wallhaven.cc/api/v1/search?${qs.toString()}`);
  const list = Array.isArray(json?.data) ? json.data : [];
  return list
    .filter((w) => w?.path && w?.thumbs?.large)
    .map((w) => {
      const width = Number(w.dimension_x) || 1920;
      const height = Number(w.dimension_y) || 1080;
      return {
        url: w.path,
        fullUrl: w.path,
        width,
        height,
        quality: classifyQuality(width, height),
        source: "Wallhaven",
      };
    });
}

function initHinataPicsModule({
  client,
  dataDir = path.join(__dirname, "..", "data"),
  prefix = "%",
  isAdmin = null,
  dmOnly = false,
  standalone = false,
  shouldSkipGuild = null,
}) {
  const dbPath = path.join(dataDir, "hinatapics.sqlite");
  const hdb = openSafeDatabase(dbPath, { label: "HinataPics" });

  hdb.exec(`
    CREATE TABLE IF NOT EXISTS autohinata_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      interval_mins INTEGER NOT NULL DEFAULT 30,
      last_sent_at INTEGER NOT NULL DEFAULT 0,
      total_sent INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS hinata_sent_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      url TEXT NOT NULL,
      sent_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_hinata_hist_guild ON hinata_sent_history(guild_id, id DESC);
  `);

  function getConfig(guildId) {
    return hdb.prepare("SELECT * FROM autohinata_config WHERE guild_id = ?").get(String(guildId)) || null;
  }

  function setConfig(guildId, channelId, intervalMins) {
    const safeMins = Math.max(1, Math.min(1440, Number(intervalMins) || 30));
    hdb
      .prepare(
        `INSERT INTO autohinata_config (guild_id, channel_id, interval_mins, last_sent_at, total_sent, enabled)
         VALUES (?, ?, ?, 0, 0, 1)
         ON CONFLICT(guild_id) DO UPDATE SET
           channel_id = excluded.channel_id,
           interval_mins = excluded.interval_mins,
           enabled = 1`,
      )
      .run(String(guildId), String(channelId), safeMins);
    return getConfig(guildId);
  }

  function updateInterval(guildId, intervalMins) {
    const safeMins = Math.max(1, Math.min(1440, Number(intervalMins) || 30));
    hdb
      .prepare("UPDATE autohinata_config SET interval_mins = ?, enabled = 1 WHERE guild_id = ?")
      .run(safeMins, String(guildId));
    return getConfig(guildId);
  }

  function disableConfig(guildId) {
    return hdb
      .prepare("UPDATE autohinata_config SET enabled = 0 WHERE guild_id = ?")
      .run(String(guildId)).changes;
  }

  function getRecentUrls(guildId) {
    const rows = hdb
      .prepare("SELECT url FROM hinata_sent_history WHERE guild_id = ? ORDER BY id DESC LIMIT 500")
      .all(String(guildId));
    return new Set(rows.map((r) => r.url));
  }

  function markUrlSent(guildId, url) {
    const g = String(guildId);
    hdb
      .prepare("INSERT INTO hinata_sent_history (guild_id, url, sent_at) VALUES (?, ?, ?)")
      .run(g, String(url), Date.now());
    // Trim history beyond 500 entries per guild so SQLite stays tiny
    hdb
      .prepare(
        `DELETE FROM hinata_sent_history
         WHERE guild_id = ? AND id NOT IN (
           SELECT id FROM hinata_sent_history WHERE guild_id = ? ORDER BY id DESC LIMIT 500
         )`,
      )
      .run(g, g);
  }

  async function fetchUniqueHinataPic(guildId) {
    const seen = getRecentUrls(guildId);

    // Randomize source order & pages so every drop feels genuinely different!
    const safePage = Math.floor(Math.random() * 28);
    const konaPage = 1 + Math.floor(Math.random() * 14);
    const whPage = 1 + Math.floor(Math.random() * 4);

    const fetchers = [
      () => fetchFromSafebooru(safePage),
      () => fetchFromKonachan(konaPage),
      () => fetchFromWallhaven(whPage),
    ];
    // Shuffle fetchers
    for (let i = fetchers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [fetchers[i], fetchers[j]] = [fetchers[j], fetchers[i]];
    }

    const candidates = [];
    for (const fn of fetchers) {
      const batch = await fn().catch(() => []);
      for (const item of batch) {
        const key = item.fullUrl || item.url;
        if (!seen.has(key)) candidates.push(item);
      }
      if (candidates.length >= 6) break;
    }

    let picked;
    if (candidates.length > 0) {
      picked = candidates[Math.floor(Math.random() * candidates.length)];
    } else {
      // Fallback: pick another random Safebooru page or curated fallback
      const extra = await fetchFromSafebooru(Math.floor(Math.random() * 40)).catch(() => []);
      const freshExtra = extra.filter((x) => !seen.has(x.fullUrl || x.url));
      const pool = freshExtra.length ? freshExtra : extra.length ? extra : FALLBACK_HINATA_PICS;
      picked = pool[Math.floor(Math.random() * pool.length)];
    }

    markUrlSent(guildId, picked.fullUrl || picked.url);
    return picked;
  }

  const TITLES = [
    "🌙 Hinata Hyuga • Midnight Eclipse",
    "🌸 Hinata Hyuga • Byakugan Glow",
    "🔴🔵 Hinata Midnight Drop",
    "✨ Hinata Hyuga • Moonlit Frame",
    "💜 Hinata Hyuga • Collector's Art",
    "🌙 Hinata • Crimson × Sapphire Edition",
  ];

  function buildHinataEmbed(pic, footerNote = null) {
    const color = MIDNIGHT_COLORS[Math.floor(Math.random() * MIDNIGHT_COLORS.length)];
    const title = TITLES[Math.floor(Math.random() * TITLES.length)];
    const resText = pic.width && pic.height ? `${pic.width} × ${pic.height}` : "High-Res";
    const fullLink = pic.fullUrl || pic.url;

    const embed = new EmbedBuilder()
      .setColor(color)
      .setAuthor({
        name: "🌙 Hinata Midnight Gallery • Auto-Drop",
        iconURL: client.user?.displayAvatarURL?.(),
      })
      .setTitle(title)
      .setURL(fullLink)
      .setDescription(
        `${DIVIDER}\n` +
          `⚡ **${pic.quality || "HD"}** · 📐 \`${resText}\` · 📡 **${pic.source}** · 🔗 **[Open Full Res ↗](${fullLink})**`,
      )
      .setImage(pic.url)
      .setFooter({
        text: footerNote || "🌙 Hinata Midnight Red-Blue Edition • Unique Auto-Drop",
        iconURL: client.user?.displayAvatarURL?.(),
      })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("hinatapic_next")
        .setLabel("Next Hinata Pic")
        .setEmoji("🌸")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setLabel("Open Full Res")
        .setEmoji("🔗")
        .setStyle(ButtonStyle.Link)
        .setURL(fullLink),
    );

    return { embeds: [embed], components: [row] };
  }

  async function canManage(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can configure Auto-Hinata pics.");
    return false;
  }

  // ── Background Auto-Hinata Scheduler (ticks 15s after startup + every 30s) ──
  let tickBusy = false;
  async function runAutoHinataTick() {
    if (tickBusy || !client.isReady()) return;
    tickBusy = true;
    try {
      const now = Date.now();
      const rows = hdb.prepare("SELECT * FROM autohinata_config WHERE enabled = 1").all();
      for (const row of rows) {
        if (typeof shouldSkipGuild === "function" && shouldSkipGuild(row.guild_id)) continue;
        if (!client.guilds.cache.has(row.guild_id)) continue;
        const intervalMs = Math.max(1, row.interval_mins) * 60 * 1000;
        if (now - (row.last_sent_at || 0) < intervalMs) continue;
        try {
          const channel = await client.channels.fetch(row.channel_id).catch(() => null);
          if (!channel || !channel.isTextBased()) continue;
          const pic = await fetchUniqueHinataPic(row.guild_id);
          const nextTotal = (row.total_sent || 0) + 1;
          await channel.send(
            buildHinataEmbed(
              pic,
              `🌙 Auto-Hinata #${nextTotal} • Every ${formatIntervalLabel(row.interval_mins)}`,
            ),
          );
          hdb
            .prepare("UPDATE autohinata_config SET last_sent_at = ?, total_sent = ? WHERE guild_id = ?")
            .run(now, nextTotal, row.guild_id);
        } catch {
          // Ignore individual guild permission/network hiccup
        }
      }
    } catch {
      // Ignore DB closed during shutdown
    } finally {
      tickBusy = false;
    }
  }

  let schedulerTimer = null;
  if (!dmOnly) {
    setTimeout(runAutoHinataTick, 15 * 1000).unref?.();
    schedulerTimer = setInterval(runAutoHinataTick, 30 * 1000);
    if (typeof schedulerTimer.unref === "function") schedulerTimer.unref();
  }

  // ── Message Commands ─────────────────────────────────────────────────────
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    if (dmOnly && message.guild) return;
    if (message.guild && typeof shouldSkipGuild === "function" && shouldSkipGuild(message.guild.id)) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = args[0].toLowerCase();
    const scopeGuildId = message.guild?.id || "dm";

    // 1) %hinata / %hinatapic — instant unique Hinata drop
    if (cmd === "hinata" || cmd === "hinatapic" || cmd === "hinatapics") {
      if (!standalone && message.guild && botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
      const loading = await message.reply("🌸 Fetching a fresh **Hinata** artwork...");
      try {
        const pic = await fetchUniqueHinataPic(scopeGuildId);
        await loading.edit({
          content: null,
          ...buildHinataEmbed(pic, `🌙 Requested by ${message.author.username} • Hinata Midnight Edition`),
        });
      } catch (err) {
        await loading.edit(`❌ Could not fetch Hinata pic right now: \`${err.message}\``).catch(() => {});
      }
      return;
    }

    // 2) %autohinata <set #channel <timer> [force] | interval <timer> | now | off | status>
    if (cmd === "autohinata" || cmd === "hinatatimer") {
      if (!message.guild) {
        return message.reply(`ℹ️ \`${prefix}autohinata\` schedules drops inside a server channel! In DMs, use \`${prefix}hinata\` anytime for instant unique Hinata artwork.`);
      }
      if (!standalone && botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
      if (!(await canManage(message))) return;

      const sub = (args[1] || "status").toLowerCase();

      if (sub === "set" || sub === "setup" || sub === "start") {
        const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
        const existing = getConfig(message.guild.id);
        if (
          existing?.enabled &&
          existing?.channel_id &&
          message.guild.channels.cache.has(existing.channel_id) &&
          !isForce
        ) {
          return message.reply(
            `✅ **Auto-Hinata Pics is already set up!** (Survives PM2 restarts automatically)\n` +
              `📺 Channel: <#${existing.channel_id}>\n` +
              `⏱️ Timer: Every **${formatIntervalLabel(existing.interval_mins)}**\n` +
              `🌸 Pics Sent: **${existing.total_sent || 0}**\n` +
              `*(Change timer with \`${prefix}autohinata interval 15m\`, drop one now with \`${prefix}autohinata now\`, or add \`force\` to move channels: \`${prefix}autohinata set #channel 30m force\`.)*`,
          );
        }

        const ch = message.mentions.channels.first() || message.channel;
        const cleanArgs = args
          .slice(2)
          .filter((a) => !/^(force|--force|update|reset)$/i.test(a) && !/^<#\d+>$/.test(a));
        const mins = parseIntervalToMins(cleanArgs[0]) || 30;
        const saved = setConfig(message.guild.id, ch.id, mins);

        // Immediately drop the first fresh Hinata pic so the user sees it working right away!
        try {
          const pic = await fetchUniqueHinataPic(message.guild.id);
          const nextTotal = (saved.total_sent || 0) + 1;
          await ch.send(
            buildHinataEmbed(pic, `🌙 Auto-Hinata #${nextTotal} • Every ${formatIntervalLabel(saved.interval_mins)}`),
          );
          hdb
            .prepare("UPDATE autohinata_config SET last_sent_at = ?, total_sent = ? WHERE guild_id = ?")
            .run(Date.now(), nextTotal, message.guild.id);
        } catch { }

        return message.reply(
          `✅ **Auto-Hinata Pics Enabled!**\n` +
            `📺 Channel: ${ch}\n` +
            `⏱️ Timer: Every **${formatIntervalLabel(saved.interval_mins)}** *(different unique pic every time!)*\n` +
            `💾 Saved permanently — survives PM2 restarts!\n` +
            `*(Commands: \`${prefix}autohinata interval 15m\` · \`${prefix}autohinata now\` · \`${prefix}autohinata off\`)*`,
        );
      }

      if (sub === "interval" || sub === "timer" || sub === "time") {
        const existing = getConfig(message.guild.id);
        if (!existing?.channel_id) {
          return message.reply(
            `⚠️ Set a channel first: \`${prefix}autohinata set #channel 30m\``,
          );
        }
        const mins = parseIntervalToMins(args[2]);
        if (!mins) {
          return message.reply(
            `Usage: \`${prefix}autohinata interval <timer>\` (e.g. \`5m\`, \`15m\`, \`30m\`, \`1h\`, \`6h\`, \`24h\`)`,
          );
        }
        const updated = updateInterval(message.guild.id, mins);
        return message.reply(
          `⏱️ **Auto-Hinata timer updated!** Now sending a different Hinata pic to <#${updated.channel_id}> every **${formatIntervalLabel(updated.interval_mins)}**.`,
        );
      }

      if (sub === "off" || sub === "disable" || sub === "stop") {
        disableConfig(message.guild.id);
        return message.reply("🛑 **Auto-Hinata Pics disabled** for this server.");
      }

      if (sub === "now" || sub === "drop" || sub === "test") {
        const cfg = getConfig(message.guild.id);
        const targetCh = cfg
          ? await client.channels.fetch(cfg.channel_id).catch(() => message.channel)
          : message.channel;
        const pic = await fetchUniqueHinataPic(message.guild.id);
        const nextTotal = (cfg?.total_sent || 0) + 1;
        await targetCh.send(
          buildHinataEmbed(
            pic,
            `🌙 Auto-Hinata Drop #${nextTotal} • Triggered by ${message.author.username}`,
          ),
        );
        if (cfg) {
          hdb
            .prepare("UPDATE autohinata_config SET last_sent_at = ?, total_sent = ? WHERE guild_id = ?")
            .run(Date.now(), nextTotal, message.guild.id);
        }
        if (targetCh.id !== message.channel.id) {
          return message.reply(`🌸 Dropped a fresh Hinata pic in ${targetCh}!`);
        }
        return;
      }

      // Default: status
      const cfg = getConfig(message.guild.id);
      if (!cfg || !cfg.enabled) {
        return message.reply(
          `ℹ️ **Auto-Hinata Pics is currently OFF.**\n` +
            `Start it with: \`${prefix}autohinata set #channel 30m\` *(supports \`1m\` up to \`24h\`, e.g. \`5m\`, \`15m\`, \`1h\`, \`6h\`)*`,
        );
      }
      const nextAtMs = (cfg.last_sent_at || 0) + Math.max(1, cfg.interval_mins) * 60 * 1000;
      const minsLeft = Math.max(0, Math.ceil((nextAtMs - Date.now()) / 60000));
      return message.reply(
        `🌸 **Auto-Hinata Pics Status: ON**\n` +
          `📺 Channel: <#${cfg.channel_id}>\n` +
          `⏱️ Timer: Every **${formatIntervalLabel(cfg.interval_mins)}** *(next drop in ~${minsLeft} min)*\n` +
          `🖼️ Unique Pics Sent: **${cfg.total_sent || 0}**`,
      );
    }
  });

  // ── Interactive "🌸 Next Hinata Pic" Button ──────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    if (dmOnly && interaction.guildId) return;
    if (!interaction.isButton() || interaction.customId !== "hinatapic_next") return;
    try {
      await interaction.deferReply();
      const pic = await fetchUniqueHinataPic(interaction.guildId || "dm");
      await interaction.editReply(
        buildHinataEmbed(pic, `🌙 Fresh Hinata pic requested by ${interaction.user.username}`),
      );
    } catch (err) {
      console.error("[HinataPics] Button error:", err.message);
    }
  });

  function shutdown() {
    if (schedulerTimer) clearInterval(schedulerTimer);
    try {
      hdb.close();
    } catch { }
  }

  return {
    db: hdb,
    getConfig,
    setConfig,
    updateInterval,
    disableConfig,
    fetchUniqueHinataPic,
    shutdown,
  };
}

module.exports = {
  initHinataPicsModule,
};

// ============================================================================
// STANDALONE DUAL-BOT RUNNER (`node modules/hinataPics.js` / PM2 `bot-hinatapics`)
// • Runs BOTH Rainfall#6277 + HinataCore#8076 simultaneously
// • Works in ALL servers (zero duplicate replies!) + DMs on BOTH bots
// ============================================================================
function startStandalone() {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits, Partials } = require("discord.js");

  const prefix = process.env.PREFIX || "%";
  const tokens = Array.from(
    new Set(
      [
        process.env.HINATA_BOT_TOKEN,
        process.env.DISCORD_TOKEN,
        process.env.DISCORD_TOKEN1,
      ].filter((t) => typeof t === "string" && t.trim().length > 20),
    ),
  );

  if (!tokens.length) {
    console.error("❌ Missing DISCORD_TOKEN / DISCORD_TOKEN1 in .env for hinataPics.js");
    return;
  }

  const workers = [];
  const mods = [];

  tokens.forEach((tok, idx) => {
    const client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.DirectMessages,
        GatewayIntentBits.MessageContent,
      ],
      partials: [Partials.Channel, Partials.Message],
      allowedMentions: { parse: [] },
    });

    const worker = { idx, client, ready: false };
    workers.push(worker);

    const mod = initHinataPicsModule({
      client,
      prefix,
      standalone: true,
      shouldSkipGuild: (guildId) => {
        if (idx === 0) return false;
        return workers.some(
          (w) => w.idx < idx && w.ready && w.client.guilds.cache.has(guildId),
        );
      },
    });
    mods.push(mod);

    client.once(Events.ClientReady, (c) => {
      worker.ready = true;
      console.log(`🌸 [HinataPics Bot #${idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers | DMs ENABLED)`);
      if (idx === 0) {
        const activeCount = mod.db.prepare("SELECT COUNT(*) AS c FROM autohinata_config WHERE enabled = 1").get()?.c || 0;
        console.log(`💾 Persisted Auto-Hinata Timers: ${activeCount} server(s) | Prefix: ${prefix}`);
      }
    });

    botLock.attachClientLockGuard(client, `hinataPics.js#${idx + 1}`, {
      scope: idx === 0 ? "hinatapics" : `hinatapics_b${idx + 1}`,
    });

    client.login(tok).catch((err) => {
      console.error(`❌ [HinataPics Bot #${idx + 1}] Login failed:`, err.message);
    });
  });

  function shutdown(sig) {
    console.log(`🛑 [HinataPics] Shutting down (${sig})...`);
    for (const m of mods) {
      try { m.shutdown(); } catch { }
    }
    for (const w of workers) {
      try { w.client.destroy(); } catch { }
    }
    if (require.main === module) process.exit(0);
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports.startStandalone = startStandalone;

if (require.main === module) {
  startStandalone();
}
