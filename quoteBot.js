// ============================================================================
// "MAKE IT A QUOTE" IMAGE GENERATOR & CHANNEL ROUTER BOT (quoteBot.js)
// • Renders crisp 1200x630 "Make it a Quote" PNG cards via @napi-rs/canvas
// • 5 Themes: classic (B&W iconic), color, midnight (Red-Blue Hinata),
//   nezuko (Crimson-Pink), gold (Luxury)
// • Throws generated quote images straight into your configured Quotes Channel
// • Persistent SQLite (/root/Bot/data/quotes.sqlite) — survives PM2 restarts!
// • Dual-Bot (Rainfall#6277 + HinataCore#8076): zero duplicate server replies,
//   full DM support on BOTH bots!
// ============================================================================

require("dotenv").config();

const path = require("path");
const { createCanvas, loadImage, GlobalFonts } = require("@napi-rs/canvas");
const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField,
} = require("discord.js");

const { openSafeDatabase } = require("./modules/safeSqlite");
const botLock = require("./modules/botLock");
const perms = require("./modules/permissions");
const { initPoetryEngine } = require("./modules/poetryEngine");

const PREFIX = process.env.PREFIX || "%";
const BOT_TOKENS = Array.from(
  new Set(
    [
      process.env.QUOTE_BOT_TOKEN,
      process.env.DISCORD_TOKEN,
      process.env.DISCORD_TOKEN1,
    ].filter((t) => typeof t === "string" && t.trim().length > 20),
  ),
);

if (!BOT_TOKENS.length) {
  console.error("❌ Missing DISCORD_TOKEN / DISCORD_TOKEN1 in .env for quoteBot.js");
  process.exit(1);
}

// Register system DejaVu fonts for crisp Serif & Sans rendering
try {
  GlobalFonts.registerFromPath("/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf", "QuoteSerif");
  GlobalFonts.registerFromPath("/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf", "QuoteSerifBold");
  GlobalFonts.registerFromPath("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", "QuoteSans");
  GlobalFonts.registerFromPath("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "QuoteSansBold");
} catch (err) {
  console.warn("⚠️ Font registration warning:", err.message);
}

// ============================================================================
// SQLITE PERSISTENCE (/root/Bot/data/quotes.sqlite) — SURVIVES PM2 RESTARTS
// ============================================================================
const DATA_DIR = path.join(__dirname, "data");
const qdb = openSafeDatabase(path.join(DATA_DIR, "quotes.sqlite"), { label: "QuoteBot" });

qdb.exec(`
  CREATE TABLE IF NOT EXISTS quote_config (
    guild_id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL DEFAULT '',
    default_theme TEXT NOT NULL DEFAULT 'classic',
    enabled INTEGER NOT NULL DEFAULT 1,
    total_quotes INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS quote_archive (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    author_id TEXT NOT NULL DEFAULT '',
    author_name TEXT NOT NULL,
    author_tag TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    quote_text TEXT NOT NULL,
    quoted_by_id TEXT NOT NULL,
    quoted_by_name TEXT NOT NULL,
    theme TEXT NOT NULL DEFAULT 'classic',
    source_url TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_quote_archive_guild ON quote_archive(guild_id, id DESC);
`);

function getQuoteConfig(guildId) {
  if (!guildId) return { guild_id: "dm", channel_id: "", default_theme: "classic", enabled: 1, total_quotes: 0 };
  const row = qdb.prepare("SELECT * FROM quote_config WHERE guild_id = ?").get(String(guildId));
  return row || { guild_id: String(guildId), channel_id: "", default_theme: "classic", enabled: 1, total_quotes: 0 };
}

function setQuoteChannel(guildId, channelId, defaultTheme = null) {
  const existing = getQuoteConfig(guildId);
  const theme = defaultTheme || existing.default_theme || "classic";
  qdb
    .prepare(
      `INSERT INTO quote_config (guild_id, channel_id, default_theme, enabled, total_quotes)
       VALUES (?, ?, ?, 1, 0)
       ON CONFLICT(guild_id) DO UPDATE SET
         channel_id = excluded.channel_id,
         default_theme = excluded.default_theme,
         enabled = 1`,
    )
    .run(String(guildId), String(channelId), String(theme));
  return getQuoteConfig(guildId);
}

function setQuoteTheme(guildId, theme) {
  const existing = getQuoteConfig(guildId);
  qdb
    .prepare(
      `INSERT INTO quote_config (guild_id, channel_id, default_theme, enabled, total_quotes)
       VALUES (?, ?, ?, ?, 0)
       ON CONFLICT(guild_id) DO UPDATE SET default_theme = excluded.default_theme`,
    )
    .run(String(guildId), existing.channel_id || "", String(theme), existing.enabled ? 1 : 0);
  return getQuoteConfig(guildId);
}

function clearQuoteChannel(guildId) {
  qdb.prepare("UPDATE quote_config SET channel_id = '', enabled = 0 WHERE guild_id = ?").run(String(guildId));
}

function saveQuoteRecord(data) {
  const info = qdb
    .prepare(
      `INSERT INTO quote_archive
       (guild_id, author_id, author_name, author_tag, avatar_url, quote_text, quoted_by_id, quoted_by_name, theme, source_url, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      String(data.guildId || "dm"),
      String(data.authorId || ""),
      String(data.authorName || "Unknown").slice(0, 64),
      String(data.authorTag || "").slice(0, 64),
      String(data.avatarUrl || ""),
      String(data.quoteText || "").slice(0, 500),
      String(data.quotedById || ""),
      String(data.quotedByName || "Unknown").slice(0, 64),
      String(data.theme || "classic"),
      String(data.sourceUrl || ""),
      Date.now(),
    );
  if (data.guildId && data.guildId !== "dm") {
    qdb
      .prepare(
        `INSERT INTO quote_config (guild_id, channel_id, default_theme, enabled, total_quotes)
         VALUES (?, '', 'classic', 1, 1)
         ON CONFLICT(guild_id) DO UPDATE SET total_quotes = total_quotes + 1`,
      )
      .run(String(data.guildId));
  }
  return Number(info.lastInsertRowid);
}

// ============================================================================
// THEMES & HIGH-RES CANVAS QUOTE CARD RENDERER (1200x630 PNG)
// ============================================================================
const QUOTE_THEMES = {
  classic: {
    label: "Classic B&W",
    emoji: "🖤",
    grayscale: true,
    bgHex: "#060608",
    bgRgb: [6, 6, 8],
    accent1: "#ffffff",
    accent2: "#71717a",
    quoteColor: "#f8fafc",
    authorColor: "#e2e8f0",
    handleColor: "#94a3b8",
    markColor: "rgba(255,255,255,0.12)",
    embedColor: 0x18181b,
  },
  color: {
    label: "Full Color",
    emoji: "🌈",
    grayscale: false,
    bgHex: "#0b0f19",
    bgRgb: [11, 15, 25],
    accent1: "#38bdf8",
    accent2: "#818cf8",
    quoteColor: "#f8fafc",
    authorColor: "#e0f2fe",
    handleColor: "#94a3b8",
    markColor: "rgba(56,189,248,0.16)",
    embedColor: 0x38bdf8,
  },
  midnight: {
    label: "Midnight × Ino × Hinata × Elsa",
    emoji: "❄️",
    grayscale: false,
    bgHex: "#06081a",
    bgRgb: [6, 8, 26],
    accent1: "#7dd3fc",
    accent2: "#a855f7",
    quoteColor: "#f0f9ff",
    authorColor: "#d8b4fe",
    handleColor: "#fda4af",
    markColor: "rgba(168,85,247,0.24)",
    embedColor: 0xa855f7,
  },
  nezuko: {
    label: "Nezuko Crimson",
    emoji: "🌸",
    grayscale: false,
    bgHex: "#120710",
    bgRgb: [18, 7, 16],
    accent1: "#ff4d8d",
    accent2: "#dc143c",
    quoteColor: "#fff1f2",
    authorColor: "#ff7eb3",
    handleColor: "#fda4af",
    markColor: "rgba(255,77,141,0.22)",
    embedColor: 0xff4d8d,
  },
  gold: {
    label: "Royal Gold",
    emoji: "👑",
    grayscale: true,
    bgHex: "#0b0906",
    bgRgb: [11, 9, 6],
    accent1: "#f59e0b",
    accent2: "#fde047",
    quoteColor: "#fefce8",
    authorColor: "#fbbf24",
    handleColor: "#d6d3d1",
    markColor: "rgba(245,158,11,0.20)",
    embedColor: 0xf59e0b,
  },
};

function resolveThemeKey(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return null;
  if (["classic", "bw", "b&w", "black", "white", "mono", "gray", "grey"].includes(s)) return "classic";
  if (["color", "colour", "vibrant", "rgb"].includes(s)) return "color";
  if (["midnight", "hinata", "redblue", "blue", "red"].includes(s)) return "midnight";
  if (["nezuko", "pink", "crimson", "demon"].includes(s)) return "nezuko";
  if (["gold", "royal", "luxury", "yellow"].includes(s)) return "gold";
  return null;
}

function cleanQuoteText(message, rawText) {
  let txt = String(rawText || "").trim();
  if (message?.mentions?.users?.size) {
    for (const [id, u] of message.mentions.users) {
      txt = txt.replace(new RegExp(`<@!?${id}>`, "g"), `@${u.username}`);
    }
  }
  if (message?.guild) {
    txt = txt.replace(/<#(\d+)>/g, (_, cid) => {
      const ch = message.guild.channels.cache.get(cid);
      return ch ? `#${ch.name}` : "#channel";
    });
    txt = txt.replace(/<@&(\d+)>/g, (_, rid) => {
      const role = message.guild.roles.cache.get(rid);
      return role ? `@${role.name}` : "@role";
    });
  }
  // Convert custom Discord emojis <:name:id> to :name:
  txt = txt.replace(/<a?:([a-zA-Z0-9_]+):\d+>/g, ":$1:");
  // Normalize whitespace & limit length cleanly
  txt = txt.replace(/\s+/g, " ").trim();
  if (txt.length > 320) txt = `${txt.slice(0, 317)}...`;
  return txt;
}

function wrapLines(ctx, text, maxWidth, maxLines = 8) {
  const words = text.split(/\s+/);
  const lines = [];
  let current = "";

  for (const rawWord of words) {
    // Break overly long single words so they never overflow
    let word = rawWord;
    if (ctx.measureText(word).width > maxWidth) {
      if (current) {
        lines.push(current);
        current = "";
      }
      let chunk = "";
      for (const ch of word) {
        if (ctx.measureText(chunk + ch).width > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      current = chunk;
      continue;
    }

    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  if (lines.length > maxLines) {
    const trimmed = lines.slice(0, maxLines);
    trimmed[maxLines - 1] = `${trimmed[maxLines - 1].replace(/\s*\S*$/, "")}...`;
    return trimmed;
  }
  return lines;
}

async function fetchSafeAvatarBuffer(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    if (!["https:", "http:"].includes(parsed.protocol)) return null;
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith("discordapp.com") && !host.endsWith("discordapp.net") && !host.endsWith("discord.com")) {
      return null;
    }
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    if (arr.byteLength > 8 * 1024 * 1024) return null;
    return Buffer.from(arr);
  } catch {
    return null;
  }
}

async function renderQuoteCardPng({ quoteText, authorName, authorTag, avatarUrl, themeKey = "classic", footerLabel = "Make it a Quote" }) {
  const theme = QUOTE_THEMES[themeKey] || QUOTE_THEMES.classic;
  const W = 1200;
  const H = 630;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // 1) Base background fill
  ctx.fillStyle = theme.bgHex;
  ctx.fillRect(0, 0, W, H);

  // 2) Left-side avatar (full height 630x630 cover-fit) with optional crisp grayscale
  const avatarWidth = 600;
  const avatarBuf = await fetchSafeAvatarBuffer(avatarUrl);
  if (avatarBuf) {
    try {
      const img = await loadImage(avatarBuf);
      // Draw onto an offscreen canvas so we can apply clean grayscale + contrast
      const avCanvas = createCanvas(avatarWidth, H);
      const avCtx = avCanvas.getContext("2d");
      const scale = Math.max(avatarWidth / img.width, H / img.height);
      const dw = img.width * scale;
      const dh = img.height * scale;
      const dx = (avatarWidth - dw) / 2;
      const dy = (H - dh) / 2;
      avCtx.drawImage(img, dx, dy, dw, dh);

      if (theme.grayscale) {
        const imgData = avCtx.getImageData(0, 0, avatarWidth, H);
        const d = imgData.data;
        for (let i = 0; i < d.length; i += 4) {
          // Rec.709 luminance + subtle contrast boost for iconic Make-it-a-Quote look
          let lum = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
          lum = Math.max(0, Math.min(255, (lum - 128) * 1.18 + 122));
          d[i] = lum;
          d[i + 1] = lum;
          d[i + 2] = lum;
        }
        avCtx.putImageData(imgData, 0, 0);
      }
      ctx.drawImage(avCanvas, 0, 0);
    } catch {
      // ignore avatar decode error
    }
  } else {
    // Stylized fallback gradient portrait block if no avatar
    const fbGrad = ctx.createLinearGradient(0, 0, avatarWidth, H);
    fbGrad.addColorStop(0, theme.accent1);
    fbGrad.addColorStop(1, theme.bgHex);
    ctx.fillStyle = fbGrad;
    ctx.fillRect(0, 0, avatarWidth, H);
  }

  // 3) Iconic smooth horizontal fade from avatar into dark quote panel
  const [r, g, b] = theme.bgRgb;
  const fadeGrad = ctx.createLinearGradient(avatarWidth * 0.25, 0, avatarWidth + 30, 0);
  fadeGrad.addColorStop(0.0, `rgba(${r},${g},${b},0.0)`);
  fadeGrad.addColorStop(0.45, `rgba(${r},${g},${b},0.48)`);
  fadeGrad.addColorStop(0.78, `rgba(${r},${g},${b},0.92)`);
  fadeGrad.addColorStop(1.0, `rgba(${r},${g},${b},1.0)`);
  ctx.fillStyle = fadeGrad;
  ctx.fillRect(0, 0, avatarWidth + 40, H);

  // Subtle top/bottom vignette on avatar side
  const vig = ctx.createLinearGradient(0, 0, 0, H);
  vig.addColorStop(0, `rgba(${r},${g},${b},0.28)`);
  vig.addColorStop(0.2, `rgba(${r},${g},${b},0.0)`);
  vig.addColorStop(0.8, `rgba(${r},${g},${b},0.0)`);
  vig.addColorStop(1, `rgba(${r},${g},${b},0.42)`);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, avatarWidth, H);

  // 4) Ambient glow + accent bar on the right panel (for colored/Midnight/Nezuko/Gold themes)
  if (themeKey !== "classic") {
    const glow = ctx.createRadialGradient(W - 140, 120, 20, W - 140, 120, 420);
    glow.addColorStop(0, theme.markColor);
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(460, 0, W - 460, H);
  }

  // Sleek gradient top & bottom hairline accent
  const barGrad = ctx.createLinearGradient(0, 0, W, 0);
  barGrad.addColorStop(0, theme.accent1);
  barGrad.addColorStop(1, theme.accent2);
  ctx.fillStyle = barGrad;
  ctx.fillRect(0, 0, W, 5);
  ctx.fillRect(0, H - 5, W, 5);

  // 5) Right-side Quote Text Layout (auto-scaled typography)
  const textCenterX = 855;
  const textMaxWidth = 570;

  // Giant subtle decorative quotation mark behind text
  ctx.save();
  ctx.fillStyle = theme.markColor;
  ctx.font = "bold 170px QuoteSerifBold, serif";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("“", 540, 46);
  ctx.restore();

  // Pick ideal font size based on quote length
  const len = quoteText.length;
  let fontSize = 44;
  if (len > 220) fontSize = 27;
  else if (len > 150) fontSize = 31;
  else if (len > 95) fontSize = 35;
  else if (len > 50) fontSize = 39;

  ctx.font = `${fontSize}px QuoteSerif, serif`;
  let lines = wrapLines(ctx, `“${quoteText}”`, textMaxWidth, 8);
  while (lines.length > 7 && fontSize > 24) {
    fontSize -= 3;
    ctx.font = `${fontSize}px QuoteSerif, serif`;
    lines = wrapLines(ctx, `“${quoteText}”`, textMaxWidth, 8);
  }

  const lineHeight = Math.round(fontSize * 1.36);
  const blockHeight = lines.length * lineHeight;
  const authorBlockHeight = 96;
  const totalHeight = blockHeight + authorBlockHeight;
  let startY = Math.max(72, Math.round((H - totalHeight) / 2));

  // Draw wrapped quote lines
  ctx.fillStyle = theme.quoteColor;
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `${fontSize}px QuoteSerif, serif`;
  for (let i = 0; i < lines.length; i++) {
    ctx.fillText(lines[i], textCenterX, startY + i * lineHeight);
  }

  // Divider accent line below quote
  const afterQuoteY = startY + blockHeight + 24;
  const divGrad = ctx.createLinearGradient(textCenterX - 70, 0, textCenterX + 70, 0);
  divGrad.addColorStop(0, theme.accent1);
  divGrad.addColorStop(1, theme.accent2);
  ctx.fillStyle = divGrad;
  ctx.fillRect(textCenterX - 60, afterQuoteY, 120, 3);

  // Author display name (italic/bold serif)
  ctx.fillStyle = theme.authorColor;
  ctx.font = "italic 30px QuoteSerif, serif";
  ctx.fillText(`— ${authorName}`, textCenterX, afterQuoteY + 20);

  // Handle underneath
  if (authorTag) {
    ctx.fillStyle = theme.handleColor;
    ctx.font = "20px QuoteSans, sans-serif";
    ctx.fillText(authorTag.startsWith("@") ? authorTag : `@${authorTag}`, textCenterX, afterQuoteY + 60);
  }

  // Subtle bottom-right watermark
  ctx.fillStyle = "rgba(255,255,255,0.30)";
  ctx.font = "16px QuoteSans, sans-serif";
  ctx.textAlign = "right";
  ctx.textBaseline = "bottom";
  ctx.fillText(footerLabel, W - 26, H - 18);

  return canvas.toBuffer("image/png");
}

// ============================================================================
// INTERACTIVE BUTTONS & HELPERS
// ============================================================================
function buildQuoteActionRow(quoteId, activeTheme, sourceUrl = "") {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`qt_theme_${quoteId}_classic`)
      .setLabel("B&W")
      .setEmoji("🖤")
      .setStyle(activeTheme === "classic" ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`qt_theme_${quoteId}_color`)
      .setLabel("Color")
      .setEmoji("🌈")
      .setStyle(activeTheme === "color" ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`qt_theme_${quoteId}_midnight`)
      .setLabel("Midnight")
      .setEmoji("🌙")
      .setStyle(activeTheme === "midnight" ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`qt_theme_${quoteId}_nezuko`)
      .setLabel("Nezuko")
      .setEmoji("🌸")
      .setStyle(activeTheme === "nezuko" ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`qt_del_${quoteId}`)
      .setLabel("Delete")
      .setEmoji("🗑️")
      .setStyle(ButtonStyle.Danger),
  );
  if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
    const linkRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setLabel("Jump to Original Message").setEmoji("💬").setStyle(ButtonStyle.Link).setURL(sourceUrl),
    );
    return [row, linkRow];
  }
  return [row];
}

// ============================================================================
// DUAL-BOT DISCORD WORKERS (BOTH BOTS IN DMs + ZERO DUPLICATE SERVER REPLIES!)
// ============================================================================
const quoteWorkers = [];
const poetryEngine = initPoetryEngine({ db: qdb, workers: quoteWorkers, prefix: PREFIX });

function createQuoteWorker(token, idx) {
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

  client.once(Events.ClientReady, (c) => {
    worker.ready = true;
    console.log(`💬 [Quote Bot #${idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers | DMs ENABLED)`);
    if (idx === 0) {
      const cfgCount = qdb.prepare("SELECT COUNT(*) AS c FROM quote_config WHERE enabled = 1 AND channel_id != ''").get()?.c || 0;
      const totalSaved = qdb.prepare("SELECT COUNT(*) AS c FROM quote_archive").get()?.c || 0;
      const poetryCount = qdb.prepare("SELECT COUNT(*) AS c FROM autopoetry_config WHERE enabled = 1").get()?.c || 0;
      console.log(`🖼️ Persisted Config: ${cfgCount} quote channel(s), ${totalSaved} quote(s), ${poetryCount} auto-poetry timer(s)`);
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    if (!message.content.startsWith(PREFIX)) return;

    // Zero duplicate replies inside shared servers — BOTH bots reply in DMs!
    if (message.guild && idx > 0) {
      const primaryInGuild = quoteWorkers.some(
        (w) => w.idx < idx && w.ready && w.client.guilds.cache.has(message.guild.id),
      );
      if (primaryInGuild) return;
    }

    const raw = message.content.slice(PREFIX.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    const isDM = !message.guild;
    const scopeGuildId = message.guild?.id || "dm";

    // ── 1) %quotesetup / %qsetup / %quote setup ───────────────────────────
    const isQuoteSetupCmd =
      cmd === "quotesetup" ||
      cmd === "qsetup" ||
      ((cmd === "quote" || cmd === "q" || cmd === "miq" || cmd === "makequote") &&
        ["setup", "set", "channel", "theme", "status", "off", "disable"].includes((args[1] || "").toLowerCase()) &&
        !message.reference);

    if (isQuoteSetupCmd) {
      if (isDM) {
        return message.reply(
          `ℹ️ \`${PREFIX}quotesetup\` routes quote images to a server channel! In DMs, just run \`${PREFIX}quote Your text | Author\` and I'll send the quote image right here.`,
        );
      }

      const subRaw = cmd === "quotesetup" || cmd === "qsetup" ? (args[1] || "status").toLowerCase() : (args[1] || "status").toLowerCase();
      const argOffset = cmd === "quotesetup" || cmd === "qsetup" ? 1 : 2;
      const mentionedCh = message.mentions.channels.first();

      // Allow `%quotesetup #channel [theme] [force]` directly without typing "set"
      const isDirectChannel = Boolean(mentionedCh) && !["off", "disable", "status", "theme"].includes(subRaw);

      const canManage =
        perms.isAdmin(message.member, message.author.id) ||
        message.member?.permissions?.has(PermissionsBitField.Flags.ManageGuild);

      if (subRaw === "status" && !isDirectChannel) {
        const cfg = getQuoteConfig(message.guild.id);
        const chValid = cfg.enabled && cfg.channel_id && message.guild.channels.cache.has(cfg.channel_id);
        return message.reply(
          `🖼️ **Make it a Quote — Server Status**\n` +
            `• Quotes Channel: ${chValid ? `<#${cfg.channel_id}> *(active — throws all quote images here!)*` : "**Inline** *(posts in same channel)*"}\n` +
            `• Default Theme: **${QUOTE_THEMES[cfg.default_theme]?.emoji || "🖤"} ${QUOTE_THEMES[cfg.default_theme]?.label || "Classic B&W"}**\n` +
            `• Total Quotes Made: **${cfg.total_quotes || 0}**\n` +
            `• Persistence: **Saved in SQLite** *(stays active after \`pm2 restart\`)*\n\n` +
            `**Setup:** \`${PREFIX}quotesetup #quotes [classic|color|midnight|nezuko|gold]\` · \`${PREFIX}quotesetup off\``,
        );
      }

      if (!canManage) {
        return message.reply("🔒 Only **Admins** or **Manage Server** staff can configure the Quotes Channel.");
      }

      if (subRaw === "off" || subRaw === "disable") {
        clearQuoteChannel(message.guild.id);
        return message.reply(
          `🛑 Dedicated Quotes Channel cleared — \`${PREFIX}quote\` will now post quote images inline in the channel where it's used.`,
        );
      }

      if (subRaw === "theme") {
        const tKey = resolveThemeKey(args[argOffset + 1] || args[2]);
        if (!tKey) {
          return message.reply(
            `🎨 Usage: \`${PREFIX}quote theme <classic|color|midnight|nezuko|gold>\``,
          );
        }
        setQuoteTheme(message.guild.id, tKey);
        const t = QUOTE_THEMES[tKey];
        return message.reply(`✅ Default Quote Image theme set to **${t.emoji} ${t.label}** *(saved across restarts)*.`);
      }

      // Setup / Set target channel (with already-configured guard!)
      const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
      const existing = getQuoteConfig(message.guild.id);
      const existingValid = existing.enabled && existing.channel_id && message.guild.channels.cache.has(existing.channel_id);
      const targetCh = mentionedCh || message.channel;

      if (existingValid && !isForce && (!mentionedCh || mentionedCh.id === existing.channel_id)) {
        return message.reply(
          `✅ **Quotes Channel is already set up!** *(Stays saved automatically after \`pm2 restart\`)*\n` +
            `📺 Target Channel: <#${existing.channel_id}>\n` +
            `🎨 Default Theme: **${QUOTE_THEMES[existing.default_theme]?.emoji || "🖤"} ${QUOTE_THEMES[existing.default_theme]?.label || "Classic B&W"}**\n` +
            `*(To change channels, run \`${PREFIX}quotesetup #new-channel force\` or \`${PREFIX}quotesetup off\`.)*`,
        );
      }

      const maybeTheme = args.slice(argOffset).map(resolveThemeKey).find(Boolean) || existing.default_theme || "classic";
      const saved = setQuoteChannel(message.guild.id, targetCh.id, maybeTheme);
      const tMeta = QUOTE_THEMES[saved.default_theme] || QUOTE_THEMES.classic;

      return message.reply(
        `✅ **Make it a Quote Channel Set Up!**\n` +
          `📺 All Quote Images will now be thrown to: ${targetCh}\n` +
          `🎨 Default Theme: **${tMeta.emoji} ${tMeta.label}**\n` +
          `💾 **Saved permanently** — will NOT reset on \`pm2 restart\`!\n\n` +
          `**Try it now:** Reply to any message with \`${PREFIX}quote\` *(or \`${PREFIX}quote midnight\`, \`${PREFIX}quote nezuko\`, \`${PREFIX}quote color\`, \`${PREFIX}quote gold\`)*!`,
      );
    }

    // ── 2) %quote / %q / %miq / %makequote — Create & Throw Quote Image! ──
    if (cmd === "quote" || cmd === "q" || cmd === "miq" || cmd === "makequote") {
      const cfg = getQuoteConfig(scopeGuildId);
      let themeKey = cfg.default_theme || "classic";
      let quoteText = "";
      let authorUser = null;
      let authorName = "";
      let authorTag = "";
      let avatarUrl = "";
      let sourceUrl = "";

      const argList = args.slice(1);
      // Optional leading theme keyword (`%quote midnight ...` or reply with `%quote nezuko`)
      if (argList.length > 0 && resolveThemeKey(argList[0])) {
        themeKey = resolveThemeKey(argList.shift());
      }

      // Mode A: Reply to a Discord message (Classic "Make it a Quote"!)
      if (message.reference?.messageId) {
        try {
          const refMsg = await message.channel.messages.fetch(message.reference.messageId);
          quoteText = cleanQuoteText(refMsg, refMsg.content || refMsg.embeds?.[0]?.description || "");
          if (!quoteText) {
            return message.reply("⚠️ That message has no text to quote! Reply to a message with text, or type `%quote Your text | Author`.");
          }
          authorUser = refMsg.author;
          authorName = refMsg.member?.displayName || refMsg.author.globalName || refMsg.author.username;
          authorTag = `@${refMsg.author.username}`;
          avatarUrl = refMsg.author.displayAvatarURL({ extension: "png", size: 512, forceStatic: true });
          sourceUrl = refMsg.url;
        } catch {
          return message.reply("❌ Could not fetch the replied message.");
        }
      } else {
        // Mode B: Custom text `%quote [@user] Some quote text` or `%quote Some quote text | Author`
        let body = argList.join(" ").trim();
        if (!body) {
          return message.reply(
            `🖼️ **Make it a Quote — How to Use:**\n` +
              `• **Reply to any message** with \`${PREFIX}quote\` *(or \`${PREFIX}quote midnight\`, \`${PREFIX}quote nezuko\`, \`${PREFIX}quote color\`, \`${PREFIX}quote gold\`)*\n` +
              `• **Custom Quote:** \`${PREFIX}quote @User Something legendary\` or \`${PREFIX}quote Stay hungry, stay foolish | Steve Jobs\`\n` +
              `• **Setup Quotes Channel:** \`${PREFIX}quotesetup #quotes\` *(throws all quote images there & survives restarts!)*\n` +
              `• **Random Hall of Fame Quote:** \`${PREFIX}randomquote\` · \`${PREFIX}quotelb\``,
          );
        }

        const mentioned = message.mentions.users.first();
        if (mentioned) {
          body = body.replace(new RegExp(`<@!?${mentioned.id}>`, "g"), "").trim();
          const member = message.guild ? await message.guild.members.fetch(mentioned.id).catch(() => null) : null;
          authorUser = mentioned;
          authorName = member?.displayName || mentioned.globalName || mentioned.username;
          authorTag = `@${mentioned.username}`;
          avatarUrl = mentioned.displayAvatarURL({ extension: "png", size: 512, forceStatic: true });
        } else if (body.includes("|")) {
          const idxPipe = body.lastIndexOf("|");
          const left = body.slice(0, idxPipe).trim();
          const right = body.slice(idxPipe + 1).trim();
          body = left;
          authorName = right || message.author.globalName || message.author.username;
          authorTag = `Quoted by @${message.author.username}`;
          avatarUrl = message.author.displayAvatarURL({ extension: "png", size: 512, forceStatic: true });
        } else {
          authorUser = message.author;
          authorName = message.member?.displayName || message.author.globalName || message.author.username;
          authorTag = `@${message.author.username}`;
          avatarUrl = message.author.displayAvatarURL({ extension: "png", size: 512, forceStatic: true });
        }

        quoteText = cleanQuoteText(message, body);
        if (!quoteText) {
          return message.reply(`⚠️ Please provide quote text! Example: \`${PREFIX}quote @Friend I never miss\``);
        }
        sourceUrl = message.url;
      }

      const loading = await message.reply("🖼️ Rendering your **Quote Card**...");
      try {
        const pngBuffer = await renderQuoteCardPng({
          quoteText,
          authorName,
          authorTag,
          avatarUrl,
          themeKey,
          footerLabel: message.guild ? `${message.guild.name} • Quotes` : "Midnight Quotes",
        });

        const quoteId = saveQuoteRecord({
          guildId: scopeGuildId,
          authorId: authorUser?.id || "",
          authorName,
          authorTag,
          avatarUrl,
          quoteText,
          quotedById: message.author.id,
          quotedByName: message.author.username,
          theme: themeKey,
          sourceUrl,
        });

        const file = new AttachmentBuilder(pngBuffer, { name: `quote_${quoteId}.png` });
        const tMeta = QUOTE_THEMES[themeKey] || QUOTE_THEMES.classic;
        const caption = `💬 **Quote #${quoteId}** — *${authorName}* *(Quoted by ${message.author.username} · ${tMeta.emoji} ${tMeta.label})*`;
        const components = buildQuoteActionRow(quoteId, themeKey, sourceUrl);

        // Route to configured Quotes Channel if set up & accessible!
        let targetChannel = null;
        if (!isDM && cfg.enabled && cfg.channel_id) {
          targetChannel = await client.channels.fetch(cfg.channel_id).catch(() => null);
        }

        if (targetChannel && targetChannel.isTextBased() && targetChannel.id !== message.channel.id) {
          const posted = await targetChannel.send({
            content: caption,
            files: [file],
            components,
          });
          const jumpRow = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setLabel(`View Quote #${quoteId} in #${targetChannel.name}`).setEmoji("🖼️").setStyle(ButtonStyle.Link).setURL(posted.url),
          );
          await loading.edit({
            content: `✅ **Quote #${quoteId}** thrown to ${targetChannel}!`,
            components: [jumpRow],
          });
        } else {
          await loading.edit({
            content: caption,
            files: [file],
            components,
          });
        }
      } catch (err) {
        console.error("[QuoteBot] Render error:", err);
        await loading.edit(`❌ Failed to generate quote image: \`${err.message}\``).catch(() => {});
      }
      return;
    }

    // ── 3) %randomquote / %rq — Pull a Random Saved Quote from Archive! ───
    if (cmd === "randomquote" || cmd === "rq") {
      const targetUser = message.mentions.users.first();
      const row = targetUser
        ? qdb
            .prepare("SELECT * FROM quote_archive WHERE guild_id = ? AND author_id = ? ORDER BY RANDOM() LIMIT 1")
            .get(scopeGuildId, targetUser.id)
        : qdb.prepare("SELECT * FROM quote_archive WHERE guild_id = ? ORDER BY RANDOM() LIMIT 1").get(scopeGuildId);

      if (!row) {
        return message.reply(
          `📭 No saved quotes yet! Reply to any message with \`${PREFIX}quote\` to save your first quote card.`,
        );
      }

      const loading = await message.reply("🎲 Pulling a classic quote from the Hall of Fame...");
      const pngBuffer = await renderQuoteCardPng({
        quoteText: row.quote_text,
        authorName: row.author_name,
        authorTag: row.author_tag,
        avatarUrl: row.avatar_url,
        themeKey: row.theme || "classic",
        footerLabel: message.guild ? `${message.guild.name} • Quote #${row.id}` : `Quote #${row.id}`,
      });
      const file = new AttachmentBuilder(pngBuffer, { name: `quote_${row.id}.png` });
      return loading.edit({
        content: `🎲 **Hall of Fame — Quote #${row.id}** — *${row.author_name}*`,
        files: [file],
        components: buildQuoteActionRow(row.id, row.theme || "classic", row.source_url),
      });
    }

    // ── 4) %quotelb / %quotes — Top Quoted Members Leaderboard ────────────
    if (cmd === "quotelb" || cmd === "quotes") {
      const rows = qdb
        .prepare(
          `SELECT author_id, author_name, COUNT(*) AS cnt
           FROM quote_archive WHERE guild_id = ?
           GROUP BY author_name ORDER BY cnt DESC LIMIT 10`,
        )
        .all(scopeGuildId);
      if (!rows.length) {
        return message.reply(`🏆 No quotes archived yet! Reply to a funny message with \`${PREFIX}quote\` to start the Hall of Fame.`);
      }
      const medals = ["🥇", "🥈", "🥉"];
      const desc = rows
        .map((r, i) => `${medals[i] || `**#${i + 1}**`} ${r.author_id ? `<@${r.author_id}>` : `**${r.author_name}**`} — **${r.cnt}** quote(s)`)
        .join("\n");
      const embed = new EmbedBuilder()
        .setColor(0xdc143c)
        .setTitle(`🏆 ${message.guild ? message.guild.name : "DM"} — Most Quoted Hall of Fame`)
        .setDescription(desc)
        .setFooter({ text: `Pull a random classic anytime with ${PREFIX}randomquote` })
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }
  });

  // ── Interactive Theme Switch & Delete Buttons ────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton()) return;
    const id = interaction.customId;
    if (!id.startsWith("qt_")) return;

    try {
      // Delete button
      if (id.startsWith("qt_del_")) {
        const quoteId = parseInt(id.replace("qt_del_", ""), 10);
        const row = qdb.prepare("SELECT * FROM quote_archive WHERE id = ?").get(quoteId);
        const isAllowed =
          !row ||
          row.quoted_by_id === interaction.user.id ||
          row.author_id === interaction.user.id ||
          perms.isAdmin(interaction.member, interaction.user.id);
        if (!isAllowed) {
          return interaction.reply({ content: "🔒 Only the quoter, quoted author, or an Admin can delete this quote.", ephemeral: true });
        }
        await interaction.message.delete().catch(() => {});
        return;
      }

      // Live Theme Re-Render button (`qt_theme_<quoteId>_<themeKey>`)
      if (id.startsWith("qt_theme_")) {
        const parts = id.split("_");
        const quoteId = parseInt(parts[2], 10);
        const newTheme = parts[3];
        if (!QUOTE_THEMES[newTheme]) return;
        const row = qdb.prepare("SELECT * FROM quote_archive WHERE id = ?").get(quoteId);
        if (!row) {
          return interaction.reply({ content: "ℹ️ Quote record no longer found.", ephemeral: true });
        }
        await interaction.deferUpdate();
        qdb.prepare("UPDATE quote_archive SET theme = ? WHERE id = ?").run(newTheme, quoteId);
        const pngBuffer = await renderQuoteCardPng({
          quoteText: row.quote_text,
          authorName: row.author_name,
          authorTag: row.author_tag,
          avatarUrl: row.avatar_url,
          themeKey: newTheme,
          footerLabel: interaction.guild ? `${interaction.guild.name} • Quotes` : "Midnight Quotes",
        });
        const tMeta = QUOTE_THEMES[newTheme];
        const file = new AttachmentBuilder(pngBuffer, { name: `quote_${quoteId}_${newTheme}.png` });
        await interaction.editReply({
          content: `💬 **Quote #${quoteId}** — *${row.author_name}* *(Quoted by ${row.quoted_by_name} · ${tMeta.emoji} ${tMeta.label})*`,
          files: [file],
          attachments: [],
          components: buildQuoteActionRow(quoteId, newTheme, row.source_url),
        });
      }
    } catch (err) {
      console.error("[QuoteBot] Interaction error:", err.message);
    }
  });

  botLock.attachClientLockGuard(client, `quoteBot.js#${idx + 1}`, {
    scope: idx === 0 ? "quote" : `quote_b${idx + 1}`,
  });
  quoteWorkers.push(worker);
  poetryEngine.attachToWorker(worker);
  client.login(token).catch((err) => {
    console.error(`❌ [Quote Bot #${idx + 1}] Login failed:`, err.message);
  });
}

BOT_TOKENS.forEach((tok, i) => createQuoteWorker(tok, i));

function shutdown(sig) {
  console.log(`🛑 [QuoteBot] Shutting down (${sig})...`);
  try { poetryEngine.shutdown(); } catch { }
  try { qdb.close(); } catch { }
  for (const w of quoteWorkers) {
    try { w.client.destroy(); } catch { }
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
