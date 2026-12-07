const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events,
} = require("discord.js");
const botLock = require("./botLock");
const perms = require("./permissions");
const rolePolicy = require("./rolePolicy");

const STYLE_MAP = {
  primary: ButtonStyle.Primary,
  secondary: ButtonStyle.Secondary,
  success: ButtonStyle.Success,
  danger: ButtonStyle.Danger,
};

function parseColor(hex) {
  if (typeof hex === "number" && Number.isFinite(hex)) return hex;
  const cleaned = String(hex || "#00e5ff").replace(/^#/, "").trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) return parseInt(cleaned, 16);
  return 0x00e5ff;
}

function buildEmbedFromPayload(payload = {}) {
  const embed = new EmbedBuilder().setColor(parseColor(payload.color));

  if (payload.title) embed.setTitle(String(payload.title).slice(0, 256));
  if (payload.description) embed.setDescription(String(payload.description).slice(0, 4000));
  if (payload.authorName) {
    embed.setAuthor({
      name: String(payload.authorName).slice(0, 256),
      ...(payload.authorIcon && /^https?:\/\//i.test(payload.authorIcon)
        ? { iconURL: payload.authorIcon }
        : {}),
    });
  }
  if (payload.thumbnail && /^https?:\/\//i.test(payload.thumbnail)) {
    embed.setThumbnail(payload.thumbnail);
  }
  if (payload.image && /^https?:\/\//i.test(payload.image)) {
    embed.setImage(payload.image);
  }
  if (payload.footerText) {
    embed.setFooter({ text: String(payload.footerText).slice(0, 2048) });
  }
  if (Array.isArray(payload.fields)) {
    const validFields = payload.fields
      .filter((f) => f && String(f.name || "").trim() && String(f.value || "").trim())
      .slice(0, 15)
      .map((f) => ({
        name: String(f.name).slice(0, 256),
        value: String(f.value).slice(0, 1024),
        inline: Boolean(f.inline),
      }));
    if (validFields.length) embed.addFields(validFields);
  }
  if (payload.timestamp !== false) embed.setTimestamp();
  return embed;
}

function initAutomationModule(ctx) {
  const { client, db, prefix, isAdmin, recordSecurityLog } = ctx;

  db.exec(`
    CREATE TABLE IF NOT EXISTS auto_responders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      trigger_text TEXT NOT NULL,
      match_type TEXT NOT NULL DEFAULT 'contains',
      response_text TEXT NOT NULL,
      use_embed INTEGER NOT NULL DEFAULT 0,
      embed_color TEXT DEFAULT '#00e5ff',
      cooldown_sec INTEGER NOT NULL DEFAULT 5,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_ar_guild ON auto_responders (guild_id, enabled);

    CREATE TABLE IF NOT EXISTS scheduled_announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      title TEXT,
      message_text TEXT NOT NULL,
      embed_color TEXT DEFAULT '#00e5ff',
      use_embed INTEGER NOT NULL DEFAULT 1,
      interval_minutes INTEGER NOT NULL DEFAULT 0,
      next_run_at TEXT NOT NULL,
      enabled INTEGER NOT NULL DEFAULT 1,
      created_by TEXT,
      created_at TEXT NOT NULL
    );
  `);

  const arCooldowns = new Map(); // `${guildId}:${ruleId}` -> ts

  async function sendRichEmbed(guild, channelId, payload, sentByTag = "Web Panel") {
    const ch = guild.channels.cache.get(channelId);
    if (!ch || !ch.isTextBased()) throw new Error("Target channel not found or not text-based.");
    if (!payload.title && !payload.description && !payload.content) {
      throw new Error("Provide at least a title, description, or plain message content.");
    }

    const msgOpts = {};
    if (payload.content) msgOpts.content = String(payload.content).slice(0, 2000);
    if (payload.title || payload.description || payload.image || (payload.fields && payload.fields.length)) {
      msgOpts.embeds = [buildEmbedFromPayload(payload)];
    }

    const sent = await ch.send(msgOpts);
    recordSecurityLog(
      guild.id,
      "Web Embed Sent",
      { id: sentByTag, username: sentByTag },
      `Sent custom embed "${(payload.title || "Untitled").slice(0, 60)}" to #${ch.name}.`,
      "📨 Sent",
    );
    return { messageId: sent.id, channelId: ch.id, url: sent.url };
  }

  async function sendSelfRoleMenu(guild, channelId, payload, sentByTag = "Web Panel") {
    const ch = guild.channels.cache.get(channelId);
    if (!ch || !ch.isTextBased()) throw new Error("Target channel not found or not text-based.");

    const rawRoles = Array.isArray(payload.buttons) ? payload.buttons : [];
    const validButtons = rawRoles
      .filter((b) => b && /^\d{17,20}$/.test(String(b.roleId || "")) && guild.roles.cache.has(String(b.roleId)))
      .slice(0, 15);

    if (!validButtons.length) {
      throw new Error("Select at least one valid server role for the Self-Role Menu.");
    }

    const embed = new EmbedBuilder()
      .setColor(parseColor(payload.color || "#a855f7"))
      .setTitle(String(payload.title || "🎭 Self-Assignable Roles").slice(0, 256))
      .setDescription(
        String(
          payload.description ||
            "Click any button below to add or remove a role from your profile!",
        ).slice(0, 3800),
      )
      .setFooter({ text: `${guild.name} • Click a button again to remove the role` })
      .setTimestamp();

    const rows = [];
    for (let i = 0; i < validButtons.length; i += 5) {
      const slice = validButtons.slice(i, i + 5);
      const row = new ActionRowBuilder();
      for (const b of slice) {
        const roleObj = guild.roles.cache.get(String(b.roleId));
        const btn = new ButtonBuilder()
          .setCustomId(`selfrole:${b.roleId}`)
          .setLabel(String(b.label || roleObj?.name || "Role").slice(0, 70))
          .setStyle(STYLE_MAP[(b.style || "primary").toLowerCase()] || ButtonStyle.Primary);
        if (b.emoji && String(b.emoji).trim()) {
          try {
            btn.setEmoji(String(b.emoji).trim());
          } catch { }
        }
        row.addComponents(btn);
      }
      rows.push(row);
    }

    const sent = await ch.send({ embeds: [embed], components: rows });
    recordSecurityLog(
      guild.id,
      "Self-Role Menu Deployed",
      { id: sentByTag, username: sentByTag },
      `Deployed ${validButtons.length}-button self-role menu in #${ch.name}.`,
      "🎭 Live",
    );
    return { messageId: sent.id, channelId: ch.id, buttonCount: validButtons.length };
  }

  // Self-Role Button Toggle Handler
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton() || !interaction.customId.startsWith("selfrole:")) return;
    try {
      const roleId = interaction.customId.split(":")[1];
      const role = interaction.guild?.roles.cache.get(roleId);
      if (!role) {
        return interaction.reply({ content: "❌ That role no longer exists in this server.", ephemeral: true });
      }
      const botMe = interaction.guild.members.me;
      if (botMe && role.position >= botMe.roles.highest.position) {
        return interaction.reply({
          content: "❌ I cannot manage that role because it is higher than or equal to my top role.",
          ephemeral: true,
        });
      }

      const member = interaction.member;
      if (member.roles.cache.has(roleId)) {
        await member.roles.remove(roleId, "Self-Role Menu toggle");
        return interaction.reply({ content: `➖ Removed **${role.name}** role.`, ephemeral: true });
      } else {
        if (!rolePolicy.isAutoRoleAllowed(interaction.guild.id, "selfroles")) {
          return interaction.reply({
            content: "🔒 **Self-Roles Locked:** Automatic role grants are disabled. Only a **Whitelisted** user can give roles (`%role give`) or unlock self-roles (`%rolepolicy unlock selfroles`).",
            ephemeral: true,
          });
        }
        await member.roles.add(roleId, "Self-Role Menu toggle");
        return interaction.reply({ content: `✅ Added **${role.name}** role!`, ephemeral: true });
      }
    } catch (err) {
      if (interaction.isRepliable() && !interaction.replied) {
        interaction.reply({ content: `❌ Failed to update role: ${err.message}`, ephemeral: true }).catch(() => { });
      }
    }
  });

  // ============================================================================
  // AUTO-RESPONDER CRUD & LISTENER
  // ============================================================================
  function listAutoResponders(guildId) {
    return db
      .prepare("SELECT * FROM auto_responders WHERE guild_id = ? ORDER BY id DESC LIMIT 50")
      .all(guildId);
  }

  function addAutoResponder(guildId, data) {
    const trigger = String(data.trigger || "").trim().slice(0, 120);
    const response = String(data.response || "").trim().slice(0, 1800);
    const matchType = ["exact", "contains", "startswith"].includes(data.matchType)
      ? data.matchType
      : "contains";
    if (!trigger || !response) throw new Error("Trigger and response text are required.");

    const info = db
      .prepare(
        `INSERT INTO auto_responders (guild_id, trigger_text, match_type, response_text, use_embed, embed_color, cooldown_sec, enabled, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      )
      .run(
        guildId,
        trigger,
        matchType,
        response,
        data.useEmbed ? 1 : 0,
        String(data.embedColor || "#00e5ff").slice(0, 16),
        Math.max(1, Math.min(300, Number(data.cooldownSec) || 5)),
        new Date().toISOString(),
      );
    return db.prepare("SELECT * FROM auto_responders WHERE id = ?").get(info.lastInsertRowid);
  }

  function deleteAutoResponder(guildId, id) {
    return db.prepare("DELETE FROM auto_responders WHERE guild_id = ? AND id = ?").run(guildId, id).changes > 0;
  }

  function toggleAutoResponder(guildId, id, enabled) {
    db.prepare("UPDATE auto_responders SET enabled = ? WHERE guild_id = ? AND id = ?").run(
      enabled ? 1 : 0,
      guildId,
      id,
    );
  }

  // ============================================================================
  // SCHEDULED ANNOUNCEMENTS CRUD & 30s SCHEDULER LOOP
  // ============================================================================
  function listSchedules(guildId) {
    return db
      .prepare("SELECT * FROM scheduled_announcements WHERE guild_id = ? ORDER BY next_run_at ASC LIMIT 30")
      .all(guildId);
  }

  function addSchedule(guildId, data, createdBy = "Web Panel") {
    const channelId = String(data.channelId || "").replace(/\D/g, "");
    const messageText = String(data.messageText || "").trim().slice(0, 2000);
    if (!/^\d{17,20}$/.test(channelId) || !messageText) {
      throw new Error("Valid channelId and message text are required.");
    }
    const intervalMinutes = Math.max(0, Math.min(43200, Number(data.intervalMinutes) || 0));
    const parsedTime = data.nextRunAt ? new Date(data.nextRunAt) : new Date(Date.now() + 60_000);
    const nextRunIso = Number.isNaN(parsedTime.getTime())
      ? new Date(Date.now() + 60_000).toISOString()
      : parsedTime.toISOString();

    const info = db
      .prepare(
        `INSERT INTO scheduled_announcements
         (guild_id, channel_id, title, message_text, embed_color, use_embed, interval_minutes, next_run_at, enabled, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`,
      )
      .run(
        guildId,
        channelId,
        String(data.title || "").trim().slice(0, 200) || null,
        messageText,
        String(data.embedColor || "#00e5ff").slice(0, 16),
        data.useEmbed !== false ? 1 : 0,
        intervalMinutes,
        nextRunIso,
        createdBy,
        new Date().toISOString(),
      );
    return db.prepare("SELECT * FROM scheduled_announcements WHERE id = ?").get(info.lastInsertRowid);
  }

  function deleteSchedule(guildId, id) {
    return (
      db.prepare("DELETE FROM scheduled_announcements WHERE guild_id = ? AND id = ?").run(guildId, id).changes > 0
    );
  }

  // Run due scheduled announcements every 30s
  setInterval(async () => {
    try {
      const nowIso = new Date().toISOString();
      const due = db
        .prepare("SELECT * FROM scheduled_announcements WHERE enabled = 1 AND next_run_at <= ?")
        .all(nowIso);

      for (const job of due) {
        const guild = client.guilds.cache.get(job.guild_id);
        const ch = guild?.channels.cache.get(job.channel_id);
        if (ch?.isTextBased?.()) {
          if (job.use_embed) {
            const embed = new EmbedBuilder()
              .setColor(parseColor(job.embed_color))
              .setDescription(job.message_text)
              .setTimestamp();
            if (job.title) embed.setTitle(job.title);
            await ch.send({ embeds: [embed] }).catch(() => { });
          } else {
            await ch.send(job.message_text).catch(() => { });
          }
        }

        if (job.interval_minutes > 0) {
          const nextIso = new Date(Date.now() + job.interval_minutes * 60_000).toISOString();
          db.prepare("UPDATE scheduled_announcements SET next_run_at = ? WHERE id = ?").run(nextIso, job.id);
        } else {
          db.prepare("UPDATE scheduled_announcements SET enabled = 0 WHERE id = ?").run(job.id);
        }
      }
    } catch (err) {
      console.error("⚠️ Announcement scheduler error:", err.message);
    }
  }, 30_000);

  // ============================================================================
  // DISCORD LISTENER (Auto-Responders + %ar command)
  // ============================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    if (botLock.checkConflict(message.guild.id, "messages", "antinuke-automation")) return;
    const raw = message.content.trim();
    const lower = raw.toLowerCase();

    // Command: %ar add|list|del
    if (lower.startsWith(`${prefix}ar `) || lower === `${prefix}ar`) {
      if (!(await perms.requireTierMessage(message, "admin", "manage auto-responders"))) return;
      const parts = raw.slice(prefix.length + 2).trim();
      if (!parts || parts.toLowerCase() === "list") {
        const rules = listAutoResponders(message.guild.id);
        if (!rules.length) {
          return message.reply(
            "📭 No auto-responders yet. Use `%ar add trigger | response` or manage them in `battamizdill.com`!",
          );
        }
        const embed = new EmbedBuilder()
          .setColor(0x00e5ff)
          .setTitle(`🤖 Auto-Responders (${rules.length})`)
          .setDescription(
            rules
              .map(
                (r) =>
                  `${r.enabled ? "🟢" : "🔴"} **#${r.id}** [\`${r.match_type}\`] \`${r.trigger_text}\` ➔ ${r.response_text.slice(0, 90)}`,
              )
              .join("\n")
              .slice(0, 3900),
          );
        return message.reply({ embeds: [embed] });
      }

      if (parts.toLowerCase().startsWith("add ")) {
        const body = parts.slice(4);
        const sep = body.indexOf("|");
        if (sep < 1) {
          return message.reply("Usage: `%ar add <trigger keyword> | <reply message>`");
        }
        const trigger = body.slice(0, sep).trim();
        const response = body.slice(sep + 1).trim();
        const rule = addAutoResponder(message.guild.id, { trigger, response, matchType: "contains" });
        return message.reply(`✅ Added Auto-Responder **#${rule.id}**: \`${rule.trigger_text}\` ➔ ${rule.response_text}`);
      }

      if (parts.toLowerCase().startsWith("del ") || parts.toLowerCase().startsWith("delete ")) {
        const id = parseInt(parts.split(/\s+/)[1], 10);
        const ok = !Number.isNaN(id) && deleteAutoResponder(message.guild.id, id);
        return message.reply(ok ? `🗑️ Deleted Auto-Responder **#${id}**.` : "❌ Auto-Responder ID not found.");
      }
      return;
    }

    // Evaluate enabled auto-responders (skip prefix commands)
    if (raw.startsWith(prefix)) return;
    const rules = db
      .prepare("SELECT * FROM auto_responders WHERE guild_id = ? AND enabled = 1")
      .all(message.guild.id);
    if (!rules.length) return;

    const now = Date.now();
    for (const r of rules) {
      const trig = r.trigger_text.toLowerCase();
      const matched =
        r.match_type === "exact"
          ? lower === trig
          : r.match_type === "startswith"
            ? lower.startsWith(trig)
            : lower.includes(trig);

      if (!matched) continue;

      const ck = `${message.guild.id}:${r.id}`;
      const last = arCooldowns.get(ck) || 0;
      if (now - last < (r.cooldown_sec || 5) * 1000) continue;
      arCooldowns.set(ck, now);

      const formatted = r.response_text
        .replace(/\{user\}/gi, `${message.author}`)
        .replace(/\{username\}/gi, message.author.username)
        .replace(/\{server\}/gi, message.guild.name);

      if (r.use_embed) {
        const embed = new EmbedBuilder().setColor(parseColor(r.embed_color)).setDescription(formatted);
        await message.reply({ embeds: [embed], allowedMentions: { repliedUser: false } }).catch(() => { });
      } else {
        await message.reply({ content: formatted, allowedMentions: { repliedUser: false } }).catch(() => { });
      }
      break; // Trigger at most 1 auto-responder per message
    }
  });

  function getOverview(guildId) {
    return {
      autoResponders: listAutoResponders(guildId),
      schedules: listSchedules(guildId),
    };
  }

  return {
    sendRichEmbed,
    sendSelfRoleMenu,
    listAutoResponders,
    addAutoResponder,
    deleteAutoResponder,
    toggleAutoResponder,
    listSchedules,
    addSchedule,
    deleteSchedule,
    getOverview,
  };
}

module.exports = { initAutomationModule };
