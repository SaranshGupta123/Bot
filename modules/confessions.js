// ============================================================================
// ANONYMOUS CONFESSION BOT MODULE — 100% Anonymous Modals, Anonymous Thread
// Replies, Optional Staff Approval Queue, Anti-Ping & Word Filters, Ban-by-ID,
// Relate Counter & Self-Healing SQLite Storage (`confessions.sqlite`)
// Works inside antinuke.js suite AND standalone (`node modules/confessions.js`).
// ============================================================================

const path = require("path");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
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
const { BoundedMap, installSafeListenerGuard } = require("./suiteGuards");

const PASTEL_COLORS = [
  0xec4899,
  0x8b5cf6,
  0x6366f1,
  0x3b82f6,
  0x14b8a6,
  0xf59e0b,
  0xf43f5e,
  0xa855f7,
];

function pickColor(num) {
  return PASTEL_COLORS[Math.abs(Number(num) || 0) % PASTEL_COLORS.length];
}

function sanitizeConfessionText(text) {
  return String(text || "")
    .replace(/@everyone/gi, "@\u200beveryone")
    .replace(/@here/gi, "@\u200bhere")
    .replace(/<@&\d+>/g, "@\u200brole")
    .trim();
}

function isValidImageUrl(url) {
  const s = String(url || "").trim();
  if (!s) return false;
  return /^https?:\/\/.+\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(s);
}

function initConfessionsModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "confessions.sqlite");
  const cdb = openSafeDatabase(dbPath, { label: "ConfessionsBot" });

  cdb.exec(`
    CREATE TABLE IF NOT EXISTS confession_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL DEFAULT '',
      log_channel_id TEXT NOT NULL DEFAULT '',
      approval_mode INTEGER NOT NULL DEFAULT 0,
      cooldown_sec INTEGER NOT NULL DEFAULT 30,
      next_number INTEGER NOT NULL DEFAULT 1,
      allow_replies INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS confessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      confession_num INTEGER NOT NULL,
      author_id TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL,
      image_url TEXT NOT NULL DEFAULT '',
      message_id TEXT NOT NULL DEFAULT '',
      channel_id TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'posted',
      relates INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS confession_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      confession_num INTEGER NOT NULL,
      author_id TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS confession_bans (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      reason TEXT NOT NULL DEFAULT 'Abuse of confessions',
      banned_by TEXT NOT NULL,
      banned_at TEXT NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS confession_filters (
      guild_id TEXT NOT NULL,
      word TEXT NOT NULL,
      PRIMARY KEY (guild_id, word)
    );
    CREATE TABLE IF NOT EXISTS confession_relates (
      guild_id TEXT NOT NULL,
      confession_num INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, confession_num, user_id)
    );
  `);

  const cooldowns = new BoundedMap(1000, 60 * 60 * 1000); // `${guildId}:${userId}` -> timestamp

  function getConfig(guildId) {
    const row = cdb.prepare("SELECT * FROM confession_config WHERE guild_id = ?").get(String(guildId));
    const routedCh = channelRouter.getRouteChannelId(guildId, "confessions") || "";
    if (row) {
      return { ...row, channel_id: row.channel_id || routedCh };
    }
    return {
      guild_id: String(guildId),
      channel_id: routedCh,
      log_channel_id: "",
      approval_mode: 0,
      cooldown_sec: 30,
      next_number: 1,
      allow_replies: 1,
    };
  }

  function upsertConfig(guildId, patch = {}) {
    const cur = getConfig(guildId);
    const next = { ...cur, ...patch };
    cdb
      .prepare(
        `INSERT INTO confession_config (guild_id, channel_id, log_channel_id, approval_mode, cooldown_sec, next_number, allow_replies)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET
           channel_id = excluded.channel_id,
           log_channel_id = excluded.log_channel_id,
           approval_mode = excluded.approval_mode,
           cooldown_sec = excluded.cooldown_sec,
           next_number = excluded.next_number,
           allow_replies = excluded.allow_replies`,
      )
      .run(
        String(guildId),
        String(next.channel_id || ""),
        String(next.log_channel_id || ""),
        next.approval_mode ? 1 : 0,
        Math.max(0, Math.min(3600, Number(next.cooldown_sec) || 0)),
        Math.max(1, Number(next.next_number) || 1),
        next.allow_replies ? 1 : 0,
      );
    return getConfig(guildId);
  }

  function reserveConfessionNumber(guildId) {
    const cfg = getConfig(guildId);
    const num = cfg.next_number || 1;
    upsertConfig(guildId, { next_number: num + 1 });
    return num;
  }

  function isBanned(guildId, userId) {
    return Boolean(
      cdb.prepare("SELECT 1 FROM confession_bans WHERE guild_id = ? AND user_id = ?").get(String(guildId), String(userId)),
    );
  }

  function banUser(guildId, userId, bannedBy, reason = "Abuse of confessions") {
    cdb
      .prepare(
        `INSERT OR REPLACE INTO confession_bans (guild_id, user_id, reason, banned_by, banned_at)
         VALUES (?, ?, ?, ?, ?)`,
      )
      .run(String(guildId), String(userId), reason, String(bannedBy), new Date().toISOString());
  }

  function unbanUser(guildId, userId) {
    return cdb
      .prepare("DELETE FROM confession_bans WHERE guild_id = ? AND user_id = ?")
      .run(String(guildId), String(userId)).changes;
  }

  function getFilters(guildId) {
    return cdb
      .prepare("SELECT word FROM confession_filters WHERE guild_id = ? ORDER BY word ASC")
      .all(String(guildId))
      .map((r) => r.word);
  }

  function addFilterWord(guildId, word) {
    const clean = String(word || "").toLowerCase().trim().slice(0, 64);
    if (!clean) return false;
    cdb.prepare("INSERT OR IGNORE INTO confession_filters (guild_id, word) VALUES (?, ?)").run(String(guildId), clean);
    return true;
  }

  function removeFilterWord(guildId, word) {
    return cdb
      .prepare("DELETE FROM confession_filters WHERE guild_id = ? AND word = ?")
      .run(String(guildId), String(word || "").toLowerCase().trim()).changes;
  }

  function checkBlockedContent(guildId, text) {
    const low = String(text || "").toLowerCase();
    if (/(discord\.gg\/|discord\.com\/invite\/)/i.test(low)) {
      return "Discord invite links are not allowed in anonymous confessions.";
    }
    const words = getFilters(guildId);
    for (const w of words) {
      if (w && low.includes(w)) {
        return `Your confession contains a filtered word/phrase in this server.`;
      }
    }
    return null;
  }

  function checkCooldown(guildId, userId, cooldownSec) {
    if (!cooldownSec || cooldownSec <= 0) return 0;
    const key = `${guildId}:${userId}`;
    const last = cooldowns.get(key) || 0;
    const diff = Date.now() - last;
    if (diff < cooldownSec * 1000) {
      return Math.ceil((cooldownSec * 1000 - diff) / 1000);
    }
    return 0;
  }

  function markCooldown(guildId, userId) {
    cooldowns.set(`${guildId}:${userId}`, Date.now());
  }

  function buildPanelEmbed(guildName) {
    return new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle(`🤫 ${guildName} — Anonymous Confessions`)
      .setDescription(
        "Got a secret, crush, hot take, or something on your chest?\n" +
          "Click **🤫 Submit Anonymous Confession** below to open a private form.\n\n" +
          "• **100% Anonymous** — Your username & avatar are NEVER shown publicly.\n" +
          "• **Anonymous Replies** — Click **💬 Reply Anonymously** on any confession.\n" +
          "• **Keep it respectful** — Follow server rules & Discord ToS.",
      )
      .setFooter({ text: "Powered by Anonymous Confession Bot • Click below to confess" });
  }

  function buildPanelRow() {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("confess_open_modal")
        .setLabel("Submit Anonymous Confession")
        .setEmoji("🤫")
        .setStyle(ButtonStyle.Primary),
    );
  }

  function buildConfessionEmbed(num, title, content, imageUrl = "", relates = 0) {
    const embed = new EmbedBuilder()
      .setColor(pickColor(num))
      .setTitle(`🤫 Anonymous Confession #${num}${title ? ` — ${title}` : ""}`)
      .setDescription(`"${content}"`)
      .setFooter({ text: `Confession #${num} • ❤️ ${relates} relate(s) • Click below to confess or reply anonymously` })
      .setTimestamp();
    if (imageUrl && isValidImageUrl(imageUrl)) {
      embed.setImage(imageUrl);
    }
    return embed;
  }

  function buildConfessionRow(num, allowReplies = true, relates = 0) {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("confess_open_modal")
        .setLabel("Submit Confession")
        .setEmoji("🤫")
        .setStyle(ButtonStyle.Primary),
    );
    if (allowReplies) {
      row.addComponents(
        new ButtonBuilder()
          .setCustomId(`confess_reply_${num}`)
          .setLabel("Reply Anonymously")
          .setEmoji("💬")
          .setStyle(ButtonStyle.Secondary),
      );
    }
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`confess_relate_${num}`)
        .setLabel(`Relate (${relates})`)
        .setEmoji("❤️")
        .setStyle(ButtonStyle.Success),
    );
    return row;
  }

  async function postConfessionToGuild(guild, authorId, title, rawContent, imageUrl = "") {
    const cfg = getConfig(guild.id);
    if (!cfg.channel_id) {
      return { ok: false, error: `Confessions channel is not configured yet! An Admin must run \`${prefix}confess setup #channel\`.` };
    }
    if (isBanned(guild.id, authorId)) {
      return { ok: false, error: "🚫 You have been restricted from submitting confessions in this server." };
    }
    const wait = checkCooldown(guild.id, authorId, cfg.cooldown_sec);
    if (wait > 0) {
      return { ok: false, error: `⏳ Please wait **${wait}s** before submitting another confession.` };
    }

    const cleanContent = sanitizeConfessionText(rawContent).slice(0, 1900);
    const cleanTitle = sanitizeConfessionText(title).slice(0, 80);
    if (cleanContent.length < 3) {
      return { ok: false, error: "Please write at least 3 characters for your confession." };
    }

    const blockedMsg = checkBlockedContent(guild.id, `${cleanTitle} ${cleanContent}`);
    if (blockedMsg) {
      return { ok: false, error: `🚫 ${blockedMsg}` };
    }

    const safeImg = isValidImageUrl(imageUrl) ? String(imageUrl).trim() : "";
    markCooldown(guild.id, authorId);

    // Optional Staff Approval Queue
    if (cfg.approval_mode && cfg.log_channel_id) {
      const logCh = await client.channels.fetch(cfg.log_channel_id).catch(() => null);
      if (logCh && logCh.isTextBased()) {
        const info = cdb
          .prepare(
            `INSERT INTO confessions (guild_id, confession_num, author_id, title, content, image_url, status, created_at)
             VALUES (?, 0, ?, ?, ?, ?, 'pending', ?)`,
          )
          .run(guild.id, String(authorId), cleanTitle, cleanContent, safeImg, new Date().toISOString());
        const pendingId = info.lastInsertRowid;

        const reviewEmbed = new EmbedBuilder()
          .setColor(0xf59e0b)
          .setTitle(`🕵️ Pending Confession Review (Queue #${pendingId})`)
          .setDescription(cleanTitle ? `**${cleanTitle}**\n\n"${cleanContent}"` : `"${cleanContent}"`)
          .setFooter({ text: "Approve to post anonymously, or Reject to discard." })
          .setTimestamp();
        if (safeImg) reviewEmbed.setImage(safeImg);

        const reviewRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`confess_approve_${pendingId}`).setLabel("Approve & Post").setEmoji("✅").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`confess_reject_${pendingId}`).setLabel("Reject").setEmoji("❌").setStyle(ButtonStyle.Danger),
        );
        await logCh.send({ embeds: [reviewEmbed], components: [reviewRow] });
        return { ok: true, pending: true };
      }
    }

    return publishApprovedConfession(guild, authorId, cleanTitle, cleanContent, safeImg);
  }

  async function sendConfessionStaffLog(
    guild,
    { type = "confession", num, replyNum = 0, authorId, title = "", content = "", imageUrl = "", messageUrl = "", channelId = "" },
  ) {
    const cfg = getConfig(guild.id);
    if (!cfg.log_channel_id) return false;
    const logCh = await client.channels.fetch(cfg.log_channel_id).catch(() => null);
    if (!logCh || !logCh.isTextBased()) return false;

    const isReply = type === "reply";
    const embed = new EmbedBuilder()
      .setColor(isReply ? 0x38bdf8 : 0x8b5cf6)
      .setTitle(isReply ? `🕵️ Confession Reply Log — #${num} (Reply #${replyNum})` : `🕵️ Confession Log — #${num}`)
      .addFields(
        { name: "👤 Author (Private Log)", value: `<@${authorId}> (\`${authorId}\`)`, inline: true },
        { name: "📺 Posted In", value: channelId ? `<#${channelId}>` : "*Unknown*", inline: true },
        ...(messageUrl ? [{ name: "🔗 Link", value: `[Jump to Message](${messageUrl})`, inline: true }] : []),
        ...(title ? [{ name: "📌 Title", value: title.slice(0, 250), inline: false }] : []),
        { name: "💬 Content", value: String(content || "").slice(0, 1020) || "*Empty*", inline: false },
      )
      .setFooter({ text: `Ban sender anonymously: ${prefix}confess ban #${num}` })
      .setTimestamp();
    if (imageUrl && isValidImageUrl(imageUrl)) embed.setImage(imageUrl);

    await logCh.send({ embeds: [embed] }).catch((err) => {
      console.warn(`[ConfessionsBot] Failed to send confession log to ${cfg.log_channel_id}: ${err.message}`);
    });
    return true;
  }

  async function publishApprovedConfession(guild, authorId, title, content, imageUrl = "", existingRowId = null) {
    const cfg = getConfig(guild.id);
    const ch = await client.channels.fetch(cfg.channel_id).catch(() => null);
    if (!ch || !ch.isTextBased()) {
      return { ok: false, error: "Could not access the configured confessions channel." };
    }

    const num = reserveConfessionNumber(guild.id);
    const sent = await ch.send({
      embeds: [buildConfessionEmbed(num, title, content, imageUrl, 0)],
      components: [buildConfessionRow(num, Boolean(cfg.allow_replies), 0)],
    });

    if (existingRowId) {
      cdb
        .prepare(
          `UPDATE confessions SET confession_num = ?, message_id = ?, channel_id = ?, status = 'posted'
           WHERE id = ?`,
        )
        .run(num, sent.id, ch.id, Number(existingRowId));
    } else {
      cdb
        .prepare(
          `INSERT INTO confessions (guild_id, confession_num, author_id, title, content, image_url, message_id, channel_id, status, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'posted', ?)`,
        )
        .run(guild.id, num, String(authorId), title, content, imageUrl, sent.id, ch.id, new Date().toISOString());
    }

    // Automatically log every posted confession to the configured #mod-log channel
    await sendConfessionStaffLog(guild, {
      type: "confession",
      num,
      authorId,
      title,
      content,
      imageUrl,
      messageUrl: sent.url || "",
      channelId: ch.id,
    });

    return { ok: true, pending: false, num, channelId: ch.id, messageId: sent.id };
  }

  async function canAdminConfessions(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can manage Confession Bot settings.");
    return false;
  }

  // ── Message Commands ─────────────────────────────────────────────────────
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = args[0].toLowerCase();

    if (cmd !== "confess" && cmd !== "confessions") return;
    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;

    const sub = (args[1] || "").toLowerCase();

    // 1) %confess setup #confessions [#mod-log] [force]
    if (sub === "setup") {
      if (!(await canAdminConfessions(message))) return;
      const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
      const existing = getConfig(message.guild.id);
      if (existing?.channel_id && message.guild.channels.cache.has(existing.channel_id) && !isForce) {
        return message.reply(
          `✅ **Confessions is already set up!** (Persists automatically across restarts)\n` +
            `📺 Confessions Channel: <#${existing.channel_id}>\n` +
            `🕵️ Staff Log Channel: ${existing.log_channel_id ? `<#${existing.log_channel_id}>` : "*None*"}\n` +
            `*(No need to re-run setup! Add \`force\` if you want to change channel or repost the panel: \`${prefix}confess setup #channel force\`.)*`,
        );
      }
      // Parse channels in exact typed order (not Discord's Snowflake-ID-sorted Collection!)
      const resolveChArg = (tok) => {
        if (!tok) return null;
        const id = tok.replace(/\D/g, "");
        if (!id) return null;
        const found = message.guild.channels.cache.get(id);
        return found && found.isTextBased() ? found : null;
      };
      const orderedChs = args.slice(2).map(resolveChArg).filter(Boolean);
      const confCh = orderedChs[0] || message.channel;
      const logCh = orderedChs[1] || null;
      upsertConfig(message.guild.id, {
        channel_id: confCh.id,
        ...(logCh ? { log_channel_id: logCh.id } : {}),
      });
      channelRouter.setRoute(message.guild.id, "confessions", confCh.id);
      // Automatically drop the persistent Confess button panel into the channel!
      await confCh.send({ embeds: [buildPanelEmbed(message.guild.name)], components: [buildPanelRow()] }).catch(() => {});
      return message.reply(
        `✅ **Anonymous Confessions Configured!**\n` +
          `📺 Confessions Channel: ${confCh}\n` +
          `🕵️ Staff Log Channel: ${logCh ? `${logCh} *(all confessions & anonymous replies will be logged here!)*` : `*None — set anytime with \`${prefix}confess log #mod-log\`*`}\n` +
          `*(Posted the interactive **🤫 Submit Anonymous Confession** panel in ${confCh}!)*`,
      );
    }

    // 1b) %confess log <#channel | off>
    if (sub === "log" || sub === "logs") {
      if (!(await canAdminConfessions(message))) return;
      if ((args[2] || "").toLowerCase() === "off" || (args[2] || "").toLowerCase() === "none") {
        upsertConfig(message.guild.id, { log_channel_id: "", approval_mode: 0 });
        return message.reply("🛑 Confession staff logging disabled.");
      }
      const logCh = message.mentions.channels.first() || message.guild.channels.cache.get((args[2] || "").replace(/\D/g, "")) || message.channel;
      if (!logCh || !logCh.isTextBased()) {
        return message.reply(`Usage: \`${prefix}confess log #mod-log\` or \`${prefix}confess log off\``);
      }
      upsertConfig(message.guild.id, { log_channel_id: logCh.id });
      return message.reply(`✅ All anonymous confessions & replies will now be logged privately in ${logCh}!`);
    }

    // 2) %confess panel [#channel]
    if (sub === "panel") {
      if (!(await canAdminConfessions(message))) return;
      const targetCh = message.mentions.channels.first() || message.channel;
      await targetCh.send({ embeds: [buildPanelEmbed(message.guild.name)], components: [buildPanelRow()] });
      if (targetCh.id !== message.channel.id) {
        return message.reply(`✅ Posted the Anonymous Confession panel in ${targetCh}!`);
      }
      return;
    }

    // 3) %confess approval <on|off> [#review-channel]
    if (sub === "approval") {
      if (!(await canAdminConfessions(message))) return;
      const toggle = (args[2] || "").toLowerCase();
      if (!["on", "off"].includes(toggle)) {
        return message.reply(`Usage: \`${prefix}confess approval on #mod-review\` or \`${prefix}confess approval off\``);
      }
      const reviewCh = message.mentions.channels.first();
      const cur = getConfig(message.guild.id);
      const logId = reviewCh?.id || cur.log_channel_id;
      if (toggle === "on" && !logId) {
        return message.reply(`❌ Mention a staff review channel first: \`${prefix}confess approval on #mod-log\``);
      }
      upsertConfig(message.guild.id, { approval_mode: toggle === "on" ? 1 : 0, log_channel_id: logId });
      return message.reply(
        toggle === "on"
          ? `✅ **Approval Queue ON** — Confessions will be sent to <#${logId}> for Approve/Reject before posting.`
          : "✅ **Approval Queue OFF** — Confessions will post immediately.",
      );
    }

    // 4) %confess cooldown <seconds>
    if (sub === "cooldown") {
      if (!(await canAdminConfessions(message))) return;
      const secs = parseInt(args[2], 10);
      if (Number.isNaN(secs) || secs < 0 || secs > 3600) {
        return message.reply(`Usage: \`${prefix}confess cooldown <0-3600>\` (in seconds)`);
      }
      upsertConfig(message.guild.id, { cooldown_sec: secs });
      return message.reply(`✅ Confession cooldown set to **${secs} seconds**.`);
    }

    // 5) %confess filter <add|remove|list> [word]
    if (sub === "filter") {
      if (!(await canAdminConfessions(message))) return;
      const act = (args[2] || "list").toLowerCase();
      const word = args.slice(3).join(" ").trim();
      if (act === "add" && word) {
        addFilterWord(message.guild.id, word);
        return message.reply(`✅ Added \`${word.toLowerCase()}\` to the confession blocklist.`);
      }
      if ((act === "remove" || act === "del") && word) {
        const cnt = removeFilterWord(message.guild.id, word);
        return message.reply(cnt ? `🗑️ Removed \`${word.toLowerCase()}\` from the blocklist.` : "❌ Word not found.");
      }
      const list = getFilters(message.guild.id);
      return message.reply(
        list.length
          ? `🛡️ **Filtered Words (${list.length}):** ${list.map((w) => `\`${w}\``).join(", ")}`
          : `ℹ️ No custom filtered words yet. Add one with \`${prefix}confess filter add <word>\`.`,
      );
    }

    // 6) %confess ban <#num | @user>  |  %confess unban <@user>
    if (sub === "ban") {
      if (!(await canAdminConfessions(message))) return;
      const mentioned = message.mentions.users.first();
      let targetId = mentioned?.id || null;
      if (!targetId && args[2]) {
        const num = parseInt(args[2].replace(/^#/, ""), 10);
        if (num) {
          const row = cdb
            .prepare("SELECT author_id FROM confessions WHERE guild_id = ? AND confession_num = ?")
            .get(message.guild.id, num);
          targetId = row?.author_id || null;
        }
      }
      if (!targetId) {
        return message.reply(`Usage: \`${prefix}confess ban #12\` (ban author anonymously by ID) or \`${prefix}confess ban @User\``);
      }
      banUser(message.guild.id, targetId, message.author.id);
      return message.reply("🚫 Successfully restricted that user from submitting anonymous confessions (identity kept private).");
    }

    if (sub === "unban") {
      if (!(await canAdminConfessions(message))) return;
      const target = message.mentions.users.first();
      const targetId = target?.id || args[2];
      if (!targetId) return message.reply(`Usage: \`${prefix}confess unban @User\``);
      const cnt = unbanUser(message.guild.id, targetId);
      return message.reply(cnt ? "✅ Unbanned user from submitting confessions." : "ℹ️ That user was not banned from confessions.");
    }

    // 7) %confess del <#num>
    if (sub === "del" || sub === "delete") {
      if (!(await canAdminConfessions(message))) return;
      const num = parseInt((args[2] || "").replace(/^#/, ""), 10);
      if (!num) return message.reply(`Usage: \`${prefix}confess del <number>\``);
      const row = cdb
        .prepare("SELECT * FROM confessions WHERE guild_id = ? AND confession_num = ?")
        .get(message.guild.id, num);
      if (!row) return message.reply(`❌ Confession **#${num}** not found.`);
      if (row.channel_id && row.message_id) {
        const ch = await client.channels.fetch(row.channel_id).catch(() => null);
        if (ch && ch.isTextBased()) {
          const msg = await ch.messages.fetch(row.message_id).catch(() => null);
          if (msg) await msg.delete().catch(() => {});
        }
      }
      cdb.prepare("UPDATE confessions SET status = 'deleted' WHERE id = ?").run(row.id);
      return message.reply(`🗑️ Deleted Confession **#${num}**.`);
    }

    // 8) %confess audit <#num> — WHITELIST / OWNER ONLY (sends privately via DM!)
    if (sub === "audit") {
      if (!(await perms.requireTierMessage(message, "whitelist", "audit a confession author for ToS safety"))) return;
      const num = parseInt((args[2] || "").replace(/^#/, ""), 10);
      if (!num) return message.reply(`Usage: \`${prefix}confess audit <number>\``);
      const row = cdb
        .prepare("SELECT * FROM confessions WHERE guild_id = ? AND confession_num = ?")
        .get(message.guild.id, num);
      if (!row) return message.reply(`❌ Confession **#${num}** not found.`);
      try {
        await message.author.send(
          `🔐 **Private Audit — ${message.guild.name} Confession #${num}**\n` +
            `• Author: <@${row.author_id}> (\`${row.author_id}\`)\n` +
            `• Status: \`${row.status}\`\n` +
            `• Submitted: ${row.created_at}\n` +
            `• Content: ${row.content.slice(0, 1500)}`,
        );
        return message.reply("🔐 Sent private audit details to your **DMs**.");
      } catch {
        return message.reply("❌ Could not DM you! Please enable Server DMs to view private audits.");
      }
    }

    // 9) %confess status / config
    if (sub === "status" || sub === "config") {
      const cfg = getConfig(message.guild.id);
      const total = cdb
        .prepare("SELECT COUNT(*) AS n FROM confessions WHERE guild_id = ? AND status = 'posted'")
        .get(message.guild.id).n;
      const embed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle("🤫 Anonymous Confession Bot Status")
        .addFields(
          { name: "📺 Channel", value: cfg.channel_id ? `<#${cfg.channel_id}>` : "*Not set*", inline: true },
          { name: "🕵️ Review Log", value: cfg.log_channel_id ? `<#${cfg.log_channel_id}>` : "*None*", inline: true },
          { name: "✅ Approval Mode", value: cfg.approval_mode ? "**ON**" : "**OFF**", inline: true },
          { name: "⏳ Cooldown", value: `**${cfg.cooldown_sec}s**`, inline: true },
          { name: "📊 Total Posted", value: `**${total}**`, inline: true },
          { name: "🛡️ Filtered Words", value: `**${getFilters(message.guild.id).length}**`, inline: true },
        )
        .setFooter({ text: `Setup: ${prefix}confess setup #channel [#mod-log]` });
      return message.reply({ embeds: [embed] });
    }

    // 10) %confess (no args -> button to open private modal) OR %confess <text> (instant delete + post)
    if (!sub) {
      message = await channelRouter.prepareFeatureMessage(message, "confessions");
      if (!message) return;
      return message.reply({
        embeds: [buildPanelEmbed(message.guild.name)],
        components: [buildPanelRow()],
      });
    }

    const confessionText = raw.slice(args[0].length).trim();
    // Delete user's message immediately so nobody sees who typed it!
    await message.delete().catch(() => {});
    const res = await postConfessionToGuild(message.guild, message.author.id, "", confessionText);
    if (!res.ok) {
      try {
        await message.author.send(`❌ Confession could not be posted in **${message.guild.name}**: ${res.error}`);
      } catch { }
    }
  });

  // ── Buttons & Private Modals ─────────────────────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      // Open Anonymous Confession Modal
      if (interaction.isButton() && interaction.customId === "confess_open_modal") {
        const modal = new ModalBuilder()
          .setCustomId("confess_modal_submit")
          .setTitle("🤫 Submit Anonymous Confession");

        const titleInput = new TextInputBuilder()
          .setCustomId("confess_title")
          .setLabel("Short Title / Topic (Optional)")
          .setPlaceholder("e.g. Late night thought, Server crush, Hot take...")
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(80);

        const bodyInput = new TextInputBuilder()
          .setCustomId("confess_body")
          .setLabel("Your Anonymous Confession")
          .setPlaceholder("Write your confession here — your identity is NEVER shown publicly!")
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMinLength(3)
          .setMaxLength(1800);

        const imgInput = new TextInputBuilder()
          .setCustomId("confess_img")
          .setLabel("Image / GIF URL (Optional)")
          .setPlaceholder("https://... (.png, .jpg, .gif, .webp)")
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(300);

        modal.addComponents(
          new ActionRowBuilder().addComponents(titleInput),
          new ActionRowBuilder().addComponents(bodyInput),
          new ActionRowBuilder().addComponents(imgInput),
        );
        return await interaction.showModal(modal);
      }

      // Handle Anonymous Confession Modal Submit
      if (interaction.isModalSubmit() && interaction.customId === "confess_modal_submit") {
        // Acknowledge immediately (<3s Discord timeout!) before fetching channels & sending embeds
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const title = interaction.fields.getTextInputValue("confess_title").trim();
        const body = interaction.fields.getTextInputValue("confess_body").trim();
        const img = interaction.fields.getTextInputValue("confess_img").trim();

        const res = await postConfessionToGuild(interaction.guild, interaction.user.id, title, body, img);
        if (!res.ok) {
          return await interaction.editReply({ content: res.error });
        }
        if (res.pending) {
          return await interaction.editReply({
            content: "🕵️ Your anonymous confession has been sent to the staff review queue and will appear once approved!",
          });
        }
        return await interaction.editReply({
          content: `✅ Your **Anonymous Confession #${res.num}** was posted in <#${res.channelId}>!`,
        });
      }

      // Open Anonymous Reply Modal
      if (interaction.isButton() && interaction.customId.startsWith("confess_reply_")) {
        const num = interaction.customId.replace("confess_reply_", "");
        const modal = new ModalBuilder()
          .setCustomId(`confess_reply_modal_${num}`)
          .setTitle(`💬 Anonymous Reply to #${num}`);

        const replyInput = new TextInputBuilder()
          .setCustomId("reply_body")
          .setLabel("Your Anonymous Reply")
          .setPlaceholder("Your reply will be posted anonymously inside this confession's thread!")
          .setStyle(TextInputStyle.Paragraph)
          .setRequired(true)
          .setMinLength(2)
          .setMaxLength(1200);

        modal.addComponents(new ActionRowBuilder().addComponents(replyInput));
        return await interaction.showModal(modal);
      }

      // Handle Anonymous Reply Modal Submit
      if (interaction.isModalSubmit() && interaction.customId.startsWith("confess_reply_modal_")) {
        // Defer IMMEDIATELY so creating threads / fetching messages never hits Discord's 3s 10062 timeout!
        await interaction.deferReply({ flags: MessageFlags.Ephemeral });

        const num = parseInt(interaction.customId.replace("confess_reply_modal_", ""), 10);
        if (isBanned(interaction.guildId, interaction.user.id)) {
          return await interaction.editReply({ content: "🚫 You are restricted from using anonymous confessions." });
        }
        const replyBody = sanitizeConfessionText(interaction.fields.getTextInputValue("reply_body"));
        const blocked = checkBlockedContent(interaction.guildId, replyBody);
        if (blocked) {
          return await interaction.editReply({ content: `🚫 ${blocked}` });
        }

        const row = cdb
          .prepare("SELECT * FROM confessions WHERE guild_id = ? AND confession_num = ?")
          .get(interaction.guildId, num);
        if (!row) {
          return await interaction.editReply({ content: `❌ Confession #${num} was not found.` });
        }

        cdb
          .prepare(
            "INSERT INTO confession_replies (guild_id, confession_num, author_id, content, created_at) VALUES (?, ?, ?, ?, ?)",
          )
          .run(interaction.guildId, num, interaction.user.id, replyBody, new Date().toISOString());

        const replyCount = cdb
          .prepare("SELECT COUNT(*) AS n FROM confession_replies WHERE guild_id = ? AND confession_num = ?")
          .get(interaction.guildId, num).n;

        const replyEmbed = new EmbedBuilder()
          .setColor(pickColor(num + replyCount))
          .setTitle(`💬 Anonymous Reply #${replyCount} to Confession #${num}`)
          .setDescription(`"${replyBody}"`)
          .setTimestamp();

        const ch = await client.channels.fetch(row.channel_id).catch(() => interaction.channel);
        const origMsg = ch?.isTextBased() && row.message_id ? await ch.messages.fetch(row.message_id).catch(() => null) : null;

        let posted = false;
        let postedMsg = null;
        if (origMsg) {
          try {
            let thread = origMsg.thread;
            if (!thread && typeof origMsg.startThread === "function") {
              thread = await origMsg.startThread({
                name: `Confession #${num} Replies`,
                autoArchiveDuration: 1440,
              });
            }
            if (thread) {
              postedMsg = await thread.send({ embeds: [replyEmbed] });
              posted = true;
            }
          } catch { }
          if (!posted) {
            postedMsg = await origMsg.reply({ embeds: [replyEmbed] }).catch(() => null);
            posted = Boolean(postedMsg);
          }
        }
        if (!posted && ch?.isTextBased()) {
          postedMsg = await ch.send({ embeds: [replyEmbed] }).catch(() => null);
        }

        // Automatically log anonymous reply to #mod-log as well
        await sendConfessionStaffLog(interaction.guild, {
          type: "reply",
          num,
          replyNum: replyCount,
          authorId: interaction.user.id,
          content: replyBody,
          messageUrl: postedMsg?.url || "",
          channelId: postedMsg?.channelId || ch?.id || "",
        });

        return await interaction.editReply({ content: `✅ Your anonymous reply to **Confession #${num}** has been posted!` });
      }

      // Relate Button Toggle
      if (interaction.isButton() && interaction.customId.startsWith("confess_relate_")) {
        const num = parseInt(interaction.customId.replace("confess_relate_", ""), 10);
        const row = cdb
          .prepare("SELECT * FROM confessions WHERE guild_id = ? AND confession_num = ?")
          .get(interaction.guildId, num);
        if (!row) return await interaction.reply({ content: "ℹ️ Confession not found.", flags: MessageFlags.Ephemeral });

        const exists = cdb
          .prepare("SELECT 1 FROM confession_relates WHERE guild_id = ? AND confession_num = ? AND user_id = ?")
          .get(interaction.guildId, num, interaction.user.id);
        if (exists) {
          cdb
            .prepare("DELETE FROM confession_relates WHERE guild_id = ? AND confession_num = ? AND user_id = ?")
            .run(interaction.guildId, num, interaction.user.id);
        } else {
          cdb
            .prepare("INSERT INTO confession_relates (guild_id, confession_num, user_id) VALUES (?, ?, ?)")
            .run(interaction.guildId, num, interaction.user.id);
        }
        const totalRelates = cdb
          .prepare("SELECT COUNT(*) AS n FROM confession_relates WHERE guild_id = ? AND confession_num = ?")
          .get(interaction.guildId, num).n;
        cdb.prepare("UPDATE confessions SET relates = ? WHERE id = ?").run(totalRelates, row.id);

        const cfg = getConfig(interaction.guildId);
        return await interaction.update({
          embeds: [buildConfessionEmbed(num, row.title, row.content, row.image_url, totalRelates)],
          components: [buildConfessionRow(num, Boolean(cfg.allow_replies), totalRelates)],
        });
      }

      // Staff Approve / Reject buttons in Approval Queue
      if (
        interaction.isButton() &&
        (interaction.customId.startsWith("confess_approve_") || interaction.customId.startsWith("confess_reject_"))
      ) {
        if (!perms.isMod(interaction.member, interaction.user.id)) {
          return await interaction.reply({ content: "🔒 Only staff (Mod/Admin/Whitelist) can review confessions.", flags: MessageFlags.Ephemeral });
        }
        const isApprove = interaction.customId.startsWith("confess_approve_");
        const pendingId = parseInt(interaction.customId.replace(/^confess_(approve|reject)_/, ""), 10);
        const row = cdb.prepare("SELECT * FROM confessions WHERE id = ? AND status = 'pending'").get(pendingId);
        if (!row) {
          return await interaction.reply({ content: "ℹ️ This confession has already been reviewed.", flags: MessageFlags.Ephemeral });
        }

        await interaction.deferUpdate();

        if (!isApprove) {
          cdb.prepare("UPDATE confessions SET status = 'rejected' WHERE id = ?").run(pendingId);
          return await interaction.editReply({
            content: `❌ **Rejected** by ${interaction.user}.`,
            components: [],
          });
        }

        const pub = await publishApprovedConfession(
          interaction.guild,
          row.author_id,
          row.title,
          row.content,
          row.image_url,
          pendingId,
        );
        if (!pub.ok) {
          return await interaction.followUp({ content: `❌ Failed to publish: ${pub.error}`, flags: MessageFlags.Ephemeral });
        }
        return await interaction.editReply({
          content: `✅ **Approved & Posted** as **Confession #${pub.num}** in <#${pub.channelId}> by ${interaction.user}.`,
          components: [],
        });
      }
    } catch (err) {
      if (err?.code === 10062) {
        console.warn("[ConfessionsBot] Interaction expired or handled by another running instance (10062).");
        return;
      }
      console.error("[ConfessionsBot] Interaction error:", err.message);
    }
  });

  function shutdown() {
    try {
      cdb.close();
    } catch { }
  }

  return {
    db: cdb,
    getConfig,
    upsertConfig,
    banUser,
    unbanUser,
    isBanned,
    addFilterWord,
    removeFilterWord,
    getFilters,
    checkBlockedContent,
    sanitizeConfessionText,
    shutdown,
  };
}

module.exports = {
  initConfessionsModule,
  sanitizeConfessionText,
  isValidImageUrl,
};

// ============================================================================
// STANDALONE RUNNER (`node modules/confessions.js`)
// ============================================================================
if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.CONFESS_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) {
    console.error("❌ Set DISCORD_TOKEN or CONFESS_BOT_TOKEN in .env to run Confession Bot standalone.");
    process.exit(1);
  }
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });
  installSafeListenerGuard(client);
  client.on("error", (err) => console.error("[ConfessionsBot] Client error:", err.message));
  const mod = initConfessionsModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => {
    console.log(`🤫 Standalone Anonymous Confession Bot online as ${c.user.tag} (${c.guilds.cache.size} servers)`);
  });
  process.on("SIGINT", () => {
    mod.shutdown();
    process.exit(0);
  });
  client.login(token);
}
