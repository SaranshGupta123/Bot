// ============================================================================
// MIDNIGHT × INO × HINATA × ELSA — DUAL-BOT PERSISTENT AFK SYSTEM
// - Persists across PM2 restarts in /root/Bot/data/afk.sqlite
// - Runs on BOTH Rainfall#6277 + HinataCore#8076 (zero duplicate server replies)
// - Works in all servers + DMs (global AFK status)
// - Auto [AFK] nickname prefix & restore, mention/reply alerts, missed-pings inbox
// - Slash command: /afk [reason] [global]
// - Prefix commands: %afk [reason], %gafk [reason], %unafk, %afklist,
//                    %afkclear [@user], %afkignore [#channel]
// ============================================================================
"use strict";

const fs = require("fs");
const path = require("path");
const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  AttachmentBuilder,
  Events,
  PermissionFlagsBits,
  REST,
  Routes,
  SlashCommandBuilder,
} = require("discord.js");
const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");

const THEME = {
  PURPLE: 0xa855f7,
  ICE: 0x38bdf8,
  CRIMSON: 0xdc143c,
  BLUE: 0x1d4ed8,
  DIVIDER: "❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️",
  FOOTER: "Midnight × Ino × Hinata × Elsa · AFK System",
  THUMB_NAME: "hinata-midnight-thumb.jpg",
  THUMB_PATH: path.join(__dirname, "..", "assets", "hinata-midnight-thumb.jpg"),
};

const THUMB_BUFFER = fs.existsSync(THEME.THUMB_PATH) ? fs.readFileSync(THEME.THUMB_PATH) : null;

function withThumb(embed, extra = {}) {
  if (THUMB_BUFFER) {
    embed.setThumbnail(`attachment://${THEME.THUMB_NAME}`);
    return {
      ...extra,
      embeds: [embed],
      files: [new AttachmentBuilder(THUMB_BUFFER, { name: THEME.THUMB_NAME })],
    };
  }
  return { ...extra, embeds: [embed] };
}

// ============================================================================
// SQLITE PERSISTENCE (/root/Bot/data/afk.sqlite)
// ============================================================================
const DATA_DIR = path.join(__dirname, "..", "data");
fs.mkdirSync(DATA_DIR, { recursive: true });

const db = openSafeDatabase(path.join(DATA_DIR, "afk.sqlite"), { label: "AFKBot" });

db.exec(`
  CREATE TABLE IF NOT EXISTS afk_users (
    scope_id TEXT NOT NULL,      -- guildId or 'GLOBAL'
    user_id TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT 'AFK',
    original_nick TEXT DEFAULT NULL,
    set_at INTEGER NOT NULL,
    PRIMARY KEY (scope_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS afk_mentions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    target_user_id TEXT NOT NULL,
    author_id TEXT NOT NULL,
    author_tag TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    message_url TEXT NOT NULL,
    snippet TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_afk_mentions_target
    ON afk_mentions (target_user_id, guild_id, created_at);

  CREATE TABLE IF NOT EXISTS afk_ignored_channels (
    guild_id TEXT NOT NULL,
    channel_id TEXT NOT NULL,
    PRIMARY KEY (guild_id, channel_id)
  );
`);

const stmts = {
  setAfk: db.prepare(`
    INSERT INTO afk_users (scope_id, user_id, reason, original_nick, set_at)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(scope_id, user_id) DO UPDATE SET
      reason = excluded.reason,
      original_nick = COALESCE(afk_users.original_nick, excluded.original_nick),
      set_at = excluded.set_at
  `),
  getAfkScoped: db.prepare(`SELECT * FROM afk_users WHERE scope_id = ? AND user_id = ?`),
  deleteAfk: db.prepare(`DELETE FROM afk_users WHERE scope_id = ? AND user_id = ?`),
  deleteAllUserInGuild: db.prepare(`DELETE FROM afk_users WHERE (scope_id = ? OR scope_id = 'GLOBAL') AND user_id = ?`),
  listGuildAfk: db.prepare(`SELECT * FROM afk_users WHERE scope_id = ? OR scope_id = 'GLOBAL' ORDER BY set_at DESC LIMIT 25`),
  addMention: db.prepare(`
    INSERT INTO afk_mentions (guild_id, target_user_id, author_id, author_tag, channel_id, message_url, snippet, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `),
  getMentions: db.prepare(`
    SELECT * FROM afk_mentions
    WHERE target_user_id = ? AND (guild_id = ? OR ? = 'GLOBAL')
    ORDER BY created_at DESC LIMIT 6
  `),
  clearMentions: db.prepare(`
    DELETE FROM afk_mentions WHERE target_user_id = ? AND (guild_id = ? OR ? = 'GLOBAL')
  `),
  isIgnored: db.prepare(`SELECT 1 FROM afk_ignored_channels WHERE guild_id = ? AND channel_id = ?`),
  addIgnored: db.prepare(`INSERT OR IGNORE INTO afk_ignored_channels (guild_id, channel_id) VALUES (?, ?)`),
  delIgnored: db.prepare(`DELETE FROM afk_ignored_channels WHERE guild_id = ? AND channel_id = ?`),
  countActive: db.prepare(`SELECT COUNT(*) AS c FROM afk_users`),
};

function sanitizeReason(raw) {
  const clean = String(raw || "")
    .replace(/@everyone/gi, "@\u200beveryone")
    .replace(/@here/gi, "@\u200bhere")
    .replace(/<@&\d+>/g, "[role]")
    .trim();
  return clean ? clean.slice(0, 200) : "AFK";
}

function formatDuration(ms) {
  const sec = Math.max(1, Math.floor(ms / 1000));
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (!d && !h && (s || !parts.length)) parts.push(`${s}s`);
  return parts.join(" ");
}

function getActiveAfk(guildId, userId) {
  if (guildId) {
    const local = stmts.getAfkScoped.get(guildId, userId);
    if (local) return local;
  }
  return stmts.getAfkScoped.get("GLOBAL", userId) || null;
}

async function applyAfkNickname(member) {
  if (!member || !member.manageable) return null;
  const current = member.nickname || member.user.username;
  if (current.startsWith("[AFK] ")) return member.nickname;
  const original = member.nickname || null;
  const nextNick = `[AFK] ${current}`.slice(0, 32);
  try {
    await member.setNickname(nextNick, "User set AFK status");
    return original;
  } catch {
    return null;
  }
}

async function restoreAfkNickname(member, originalNick) {
  if (!member || !member.manageable) return;
  if (!member.nickname || !member.nickname.startsWith("[AFK] ")) return;
  try {
    const fallback = member.nickname.replace(/^\[AFK\]\s*/i, "") || null;
    await member.setNickname(originalNick !== undefined ? originalNick : fallback, "User returned from AFK");
  } catch {
    // Ignore permission errors
  }
}

// Per-channel mention alert cooldown so rapid mentions don't spam chat
const alertCooldowns = new Map();
function canAlert(channelId, targetUserId) {
  const key = `${channelId}:${targetUserId}`;
  const now = Date.now();
  const prev = alertCooldowns.get(key) || 0;
  if (now - prev < 10_000) return false;
  alertCooldowns.set(key, now);
  if (alertCooldowns.size > 500) {
    for (const [k, ts] of alertCooldowns) {
      if (now - ts > 60_000) alertCooldowns.delete(k);
    }
  }
  return true;
}

const SLASH_COMMANDS = [
  new SlashCommandBuilder()
    .setName("afk")
    .setDescription("Set your AFK status with an optional reason (persists across restarts)")
    .addStringOption((opt) =>
      opt.setName("reason").setDescription("Why are you going AFK?").setMaxLength(200).setRequired(false),
    )
    .addBooleanOption((opt) =>
      opt.setName("global").setDescription("Apply AFK globally across all shared servers").setRequired(false),
    )
    .toJSON(),
];

function attachAfkHandlers({ client, prefix = "%", shouldSkipGuild }) {
  const skipGuild = typeof shouldSkipGuild === "function" ? shouldSkipGuild : () => false;

  // Slash command: /afk
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isChatInputCommand() || interaction.commandName !== "afk") return;
    if (interaction.guildId && skipGuild(interaction.guildId)) return;

    const reason = sanitizeReason(interaction.options.getString("reason"));
    const isGlobal = Boolean(interaction.options.getBoolean("global")) || !interaction.guildId;
    const scopeId = isGlobal ? "GLOBAL" : interaction.guildId;

    let originalNick = null;
    if (interaction.member && interaction.guild) {
      originalNick = await applyAfkNickname(interaction.member);
    }

    const now = Date.now();
    stmts.setAfk.run(scopeId, interaction.user.id, reason, originalNick, now);

    const embed = new EmbedBuilder()
      .setColor(THEME.PURPLE)
      .setAuthor({
        name: `${interaction.user.username} is now AFK`,
        iconURL: interaction.user.displayAvatarURL({ size: 64 }),
      })
      .setDescription(
        `${THEME.DIVIDER}\n` +
          `🌙 **Status:** ${isGlobal ? "Global AFK (All Servers)" : "Server AFK"}\n` +
          `📝 **Reason:** ${reason}\n` +
          `🕒 **Since:** <t:${Math.floor(now / 1000)}:R>\n\n` +
          `*I'll notify anyone who pings you and save your missed mentions until you return.*`,
      )
      .setFooter({ text: THEME.FOOTER })
      .setTimestamp();

    await interaction.reply(withThumb(embed)).catch(() => {});
  });

  // Prefix commands + AFK auto-clear + Mention/Reply alerts
  client.on(Events.MessageCreate, async (message) => {
    if (!message || message.author?.bot) return;
    if (message.guildId && skipGuild(message.guildId)) return;

    const guildId = message.guildId || null;
    const content = (message.content || "").trim();
    const lower = content.toLowerCase();

    const isAfkCmd =
      lower === `${prefix}afk` ||
      lower.startsWith(`${prefix}afk `) ||
      lower === `${prefix}gafk` ||
      lower.startsWith(`${prefix}gafk `);

    const isUnafkCmd =
      lower === `${prefix}unafk` ||
      lower === `${prefix}afkclear` ||
      lower.startsWith(`${prefix}afkclear `);

    const isAfkListCmd = lower === `${prefix}afklist`;
    const isAfkIgnoreCmd = lower === `${prefix}afkignore` || lower.startsWith(`${prefix}afkignore `);

    // 1) Handle %afkignore #channel (Admin only)
    if (isAfkIgnoreCmd && guildId) {
      const ok = await perms.requireTierMessage(message, "admin", "configure AFK ignored channels");
      if (!ok) return;
      const ch = message.mentions.channels.first() || message.channel;
      const exists = stmts.isIgnored.get(guildId, ch.id);
      if (exists) {
        stmts.delIgnored.run(guildId, ch.id);
        return message.reply(`✅ AFK notices and auto-clear are now **enabled** again in ${ch}.`).catch(() => {});
      }
      stmts.addIgnored.run(guildId, ch.id);
      return message.reply(`🔕 AFK notices and auto-clear are now **ignored** in ${ch}.`).catch(() => {});
    }

    // 2) Handle %afklist
    if (isAfkListCmd && guildId) {
      const rows = stmts.listGuildAfk.all(guildId);
      const embed = new EmbedBuilder()
        .setColor(THEME.ICE)
        .setTitle("🌙 Currently AFK Members")
        .setDescription(
          rows.length
            ? `${THEME.DIVIDER}\n` +
                rows
                  .map(
                    (r, i) =>
                      `**${i + 1}.** <@${r.user_id}> ${r.scope_id === "GLOBAL" ? "`Global`" : ""} — *${r.reason}* (<t:${Math.floor(r.set_at / 1000)}:R>)`,
                  )
                  .join("\n")
            : `${THEME.DIVIDER}\n✨ Nobody is currently AFK in this server.`,
        )
        .setFooter({ text: `${THEME.FOOTER} · ${rows.length} AFK` })
        .setTimestamp();
      return message.reply(withThumb(embed)).catch(() => {});
    }

    // 3) Handle %unafk / %afkclear [@user]
    if (isUnafkCmd) {
      const target = message.mentions.users.first();
      if (target && target.id !== message.author.id && guildId) {
        const isMod =
          message.member?.permissions?.has(PermissionFlagsBits.ManageMessages) ||
          perms.isOwner(message.author.id);
        if (!isMod) {
          return message.reply("❌ You need **Manage Messages** permission to clear someone else's AFK.").catch(() => {});
        }
        const existing = getActiveAfk(guildId, target.id);
        if (!existing) return message.reply(`ℹ️ ${target} is not currently AFK.`).catch(() => {});
        stmts.deleteAllUserInGuild.run(guildId, target.id);
        stmts.clearMentions.run(target.id, guildId, existing.scope_id);
        const targetMember = await message.guild.members.fetch(target.id).catch(() => null);
        if (targetMember) await restoreAfkNickname(targetMember, existing.original_nick);
        return message.reply(`✅ Cleared AFK status for **${target.username}**.`).catch(() => {});
      }

      const existing = getActiveAfk(guildId, message.author.id);
      if (!existing) return message.reply("ℹ️ You are not currently marked as AFK.").catch(() => {});
      stmts.deleteAllUserInGuild.run(guildId || "GLOBAL", message.author.id);
      stmts.clearMentions.run(message.author.id, guildId || "GLOBAL", existing.scope_id);
      if (message.member) await restoreAfkNickname(message.member, existing.original_nick);
      return message.reply(`👋 Welcome back, **${message.author.username}**! Your AFK status has been removed.`).catch(() => {});
    }

    // 4) Handle %afk [reason] / %gafk [reason]
    if (isAfkCmd) {
      const isGafk = lower.startsWith(`${prefix}gafk`);
      let rawArgs = content.slice(isGafk ? `${prefix}gafk`.length : `${prefix}afk`.length).trim();
      let isGlobal = isGafk || !guildId;
      if (!isGafk && /^global(\s|$)/i.test(rawArgs)) {
        isGlobal = true;
        rawArgs = rawArgs.replace(/^global\s*/i, "").trim();
      }
      const reason = sanitizeReason(rawArgs);
      const scopeId = isGlobal ? "GLOBAL" : guildId;

      let originalNick = null;
      if (message.member && message.guild) {
        originalNick = await applyAfkNickname(message.member);
      }

      const now = Date.now();
      stmts.setAfk.run(scopeId, message.author.id, reason, originalNick, now);

      const embed = new EmbedBuilder()
        .setColor(THEME.PURPLE)
        .setAuthor({
          name: `${message.author.username} is now AFK`,
          iconURL: message.author.displayAvatarURL({ size: 64 }),
        })
        .setDescription(
          `${THEME.DIVIDER}\n` +
            `🌙 **Mode:** ${isGlobal ? "Global AFK (All Servers)" : "Server AFK"}\n` +
            `📝 **Reason:** ${reason}\n` +
            `🕒 **Started:** <t:${Math.floor(now / 1000)}:R>\n\n` +
            `*Just send any message when you're back — I'll show you who pinged you!*`,
        )
        .setFooter({ text: THEME.FOOTER })
        .setTimestamp();

      return message.reply(withThumb(embed)).catch(() => {});
    }

    // Skip ignored channels for auto-clear & mention notices
    if (guildId && stmts.isIgnored.get(guildId, message.channelId)) return;

    // 5) Auto-clear author's AFK if they speak again (after 3s grace period)
    const selfAfk = getActiveAfk(guildId, message.author.id);
    if (selfAfk && Date.now() - selfAfk.set_at > 3000) {
      const awayFor = formatDuration(Date.now() - selfAfk.set_at);
      const missed = stmts.getMentions.all(message.author.id, guildId || "GLOBAL", selfAfk.scope_id);

      stmts.deleteAllUserInGuild.run(guildId || "GLOBAL", message.author.id);
      stmts.clearMentions.run(message.author.id, guildId || "GLOBAL", selfAfk.scope_id);
      if (message.member) await restoreAfkNickname(message.member, selfAfk.original_nick);

      let desc =
        `${THEME.DIVIDER}\n` +
        `✨ Welcome back, ${message.author}! Your AFK status has been removed.\n` +
        `⏱️ **Away for:** \`${awayFor}\``;

      if (missed.length > 0) {
        const lines = missed.slice(0, 5).map(
          (m) => `• **${m.author_tag}** (<t:${Math.floor(m.created_at / 1000)}:R>): "${m.snippet}" — [Jump](${m.message_url})`,
        );
        desc += `\n\n📬 **Missed Mentions (${missed.length}):**\n${lines.join("\n")}`;
      }

      const backEmbed = new EmbedBuilder()
        .setColor(THEME.ICE)
        .setAuthor({
          name: `Welcome back, ${message.author.username}!`,
          iconURL: message.author.displayAvatarURL({ size: 64 }),
        })
        .setDescription(desc)
        .setFooter({ text: THEME.FOOTER })
        .setTimestamp();

      message
        .reply({ embeds: [backEmbed], allowedMentions: { repliedUser: false } })
        .then((sent) => {
          // Auto-delete welcome back notice after 30s if no missed mentions to keep chat clean
          if (missed.length === 0) {
            setTimeout(() => sent.delete().catch(() => {}), 30_000).unref?.();
          }
        })
        .catch(() => {});
    }

    // 6) Check mentions + replied user for AFK alerts (guild messages only)
    if (!guildId) return;
    const targetIds = new Set();
    for (const u of message.mentions.users.values()) {
      if (!u.bot && u.id !== message.author.id) targetIds.add(u.id);
    }
    if (message.reference?.messageId && message.mentions.repliedUser) {
      const ru = message.mentions.repliedUser;
      if (!ru.bot && ru.id !== message.author.id) targetIds.add(ru.id);
    }
    if (!targetIds.size) return;

    const alertedLines = [];
    const snippet = (content || "[Attachment/Embed]").replace(/\s+/g, " ").slice(0, 90);

    for (const uid of targetIds) {
      const rec = getActiveAfk(guildId, uid);
      if (!rec) continue;

      // Record missed mention for when they return
      try {
        stmts.addMention.run(
          guildId,
          uid,
          message.author.id,
          message.author.username,
          message.channelId,
          message.url,
          snippet,
          Date.now(),
        );
      } catch { }

      if (canAlert(message.channelId, uid)) {
        alertedLines.push(
          `🌙 <@${uid}> is **AFK** (<t:${Math.floor(rec.set_at / 1000)}:R>)\n> **Reason:** ${rec.reason}`,
        );
      }
    }

    if (alertedLines.length) {
      const alertEmbed = new EmbedBuilder()
        .setColor(THEME.CRIMSON)
        .setDescription(`${THEME.DIVIDER}\n${alertedLines.join("\n\n")}`)
        .setFooter({ text: THEME.FOOTER });

      message
        .reply({ embeds: [alertEmbed], allowedMentions: { parse: [] } })
        .then((sent) => {
          setTimeout(() => sent.delete().catch(() => {}), 20_000).unref?.();
        })
        .catch(() => {});
    }
  });
}

function startStandalone() {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const prefix = process.env.PREFIX || "%";
  const tokens = Array.from(
    new Set(
      [process.env.DISCORD_TOKEN, process.env.DISCORD_TOKEN1].filter(
        (t) => typeof t === "string" && t.trim().length > 20,
      ),
    ),
  );
  if (!tokens.length) {
    console.error("❌ [AFKBot] Missing DISCORD_TOKEN / DISCORD_TOKEN1 in .env");
    return;
  }

  const workers = [];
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

    attachAfkHandlers({
      client,
      prefix,
      shouldSkipGuild: (guildId) => {
        if (idx === 0) return false;
        return workers.some(
          (w) => w.idx < idx && w.ready && w.client.guilds.cache.has(guildId),
        );
      },
    });

    client.once(Events.ClientReady, async (c) => {
      worker.ready = true;
      const active = stmts.countActive.get()?.c || 0;
      console.log(
        `🌙 [AFK Bot #${idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers | DMs ENABLED | ${active} persisted AFK)`,
      );

      // Register /afk slash command safely per bot
      try {
        const rest = new REST({ version: "10" }).setToken(tok);
        const existing = await rest.get(Routes.applicationCommands(c.user.id));
        const hasAfk = Array.isArray(existing) && existing.some((cmd) => cmd.name === "afk");
        if (!hasAfk) {
          await rest.post(Routes.applicationCommands(c.user.id), { body: SLASH_COMMANDS[0] });
          console.log(`✅ [AFK Bot #${idx + 1}] Registered /afk slash command`);
        }
      } catch (err) {
        console.warn(`⚠️ [AFK Bot #${idx + 1}] /afk slash upsert skipped:`, err.message);
      }
    });

    botLock.attachClientLockGuard(client, `afk.js#${idx + 1}`, {
      scope: idx === 0 ? "afk" : `afk_b${idx + 1}`,
    });

    client.login(tok).catch((err) => {
      console.error(`❌ [AFK Bot #${idx + 1}] Login failed:`, err.message);
    });
  });

  function shutdown(sig) {
    console.log(`🛑 [AFKBot] Shutting down (${sig})...`);
    for (const w of workers) {
      try { w.client.destroy(); } catch { }
    }
    try { db.close(); } catch { }
    if (require.main === module) process.exit(0);
  }
  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

module.exports = { attachAfkHandlers, startStandalone };

if (require.main === module) {
  startStandalone();
}
