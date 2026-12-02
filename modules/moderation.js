const ms = require("ms");
const { EmbedBuilder, PermissionsBitField, Events } = require("discord.js");
const botLock = require("./botLock");

const DEFAULT_ESCALATIONS = [
  { warns: 3, action: "timeout_1h", label: "1 Hour Timeout" },
  { warns: 5, action: "kick", label: "Server Kick" },
];

function initModerationModule(ctx) {
  const { client, db, prefix, isAdmin, recordSecurityLog } = ctx;

  db.exec(`
    CREATE TABLE IF NOT EXISTS mod_config (
      guild_id TEXT PRIMARY KEY,
      log_channel_id TEXT,
      log_deletes INTEGER NOT NULL DEFAULT 1,
      log_edits INTEGER NOT NULL DEFAULT 1,
      log_ghost_pings INTEGER NOT NULL DEFAULT 1,
      log_voice INTEGER NOT NULL DEFAULT 1,
      escalations_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS mod_cases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      case_number INTEGER NOT NULL,
      target_id TEXT NOT NULL,
      target_tag TEXT,
      moderator_id TEXT NOT NULL,
      moderator_tag TEXT,
      action TEXT NOT NULL,
      reason TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_mod_cases_guild_target
      ON mod_cases (guild_id, target_id, active);
  `);

  function getConfig(guildId) {
    let row = db.prepare("SELECT * FROM mod_config WHERE guild_id = ?").get(guildId);
    if (!row) {
      db.prepare(
        `INSERT INTO mod_config (guild_id, log_channel_id, log_deletes, log_edits, log_ghost_pings, log_voice, escalations_json)
         VALUES (?, NULL, 1, 1, 1, 1, ?)`,
      ).run(guildId, JSON.stringify(DEFAULT_ESCALATIONS));
      row = db.prepare("SELECT * FROM mod_config WHERE guild_id = ?").get(guildId);
    }
    let escalations = DEFAULT_ESCALATIONS;
    try {
      const parsed = JSON.parse(row.escalations_json);
      if (Array.isArray(parsed)) escalations = parsed;
    } catch { }
    return {
      guildId,
      logChannelId: row.log_channel_id || null,
      logDeletes: Boolean(row.log_deletes),
      logEdits: Boolean(row.log_edits),
      logGhostPings: Boolean(row.log_ghost_pings),
      logVoice: Boolean(row.log_voice),
      escalations,
    };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = {
      logChannelId: patch.logChannelId !== undefined ? patch.logChannelId || null : cur.logChannelId,
      logDeletes: patch.logDeletes !== undefined ? Boolean(patch.logDeletes) : cur.logDeletes,
      logEdits: patch.logEdits !== undefined ? Boolean(patch.logEdits) : cur.logEdits,
      logGhostPings: patch.logGhostPings !== undefined ? Boolean(patch.logGhostPings) : cur.logGhostPings,
      logVoice: patch.logVoice !== undefined ? Boolean(patch.logVoice) : cur.logVoice,
      escalations: Array.isArray(patch.escalations) ? patch.escalations : cur.escalations,
    };
    db.prepare(
      `UPDATE mod_config
       SET log_channel_id = ?, log_deletes = ?, log_edits = ?, log_ghost_pings = ?, log_voice = ?, escalations_json = ?
       WHERE guild_id = ?`,
    ).run(
      next.logChannelId,
      next.logDeletes ? 1 : 0,
      next.logEdits ? 1 : 0,
      next.logGhostPings ? 1 : 0,
      next.logVoice ? 1 : 0,
      JSON.stringify(next.escalations),
      guildId,
    );
    return getConfig(guildId);
  }

  function sendModLog(guild, embed) {
    const cfg = getConfig(guild.id);
    if (!cfg.logChannelId) return;
    const ch = guild.channels.cache.get(cfg.logChannelId);
    if (ch?.isTextBased()) {
      ch.send({ embeds: [embed] }).catch(() => { });
    }
  }

  function nextCaseNumber(guildId) {
    const row = db
      .prepare("SELECT MAX(case_number) AS maxNum FROM mod_cases WHERE guild_id = ?")
      .get(guildId);
    return (row?.maxNum || 0) + 1;
  }

  function createCase(guildId, targetUser, moderatorUser, action, reason) {
    const caseNum = nextCaseNumber(guildId);
    const createdAt = new Date().toISOString();
    db.prepare(
      `INSERT INTO mod_cases
       (guild_id, case_number, target_id, target_tag, moderator_id, moderator_tag, action, reason, active, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    ).run(
      guildId,
      caseNum,
      targetUser.id,
      targetUser.tag || targetUser.username || targetUser.id,
      moderatorUser.id,
      moderatorUser.tag || moderatorUser.username || moderatorUser.id,
      action,
      String(reason || "No reason provided").slice(0, 400),
      createdAt,
    );
    return caseNum;
  }

  function getActiveWarnCount(guildId, userId) {
    return db
      .prepare(
        "SELECT COUNT(*) AS n FROM mod_cases WHERE guild_id = ? AND target_id = ? AND action = 'WARN' AND active = 1",
      )
      .get(guildId, userId).n;
  }

  async function applyAutoEscalation(guild, member, activeWarns, moderatorUser) {
    const cfg = getConfig(guild.id);
    const rule = cfg.escalations
      .slice()
      .sort((a, b) => b.warns - a.warns)
      .find((r) => activeWarns === Number(r.warns));
    if (!rule || !member) return null;

    const reason = `Auto-escalation: reached ${activeWarns} active warnings`;
    try {
      if (rule.action.startsWith("timeout_")) {
        const durStr = rule.action.replace("timeout_", "");
        const durMs = ms(durStr) || 60 * 60 * 1000;
        if (member.moderatable) {
          await member.timeout(durMs, reason);
          const caseNum = createCase(guild.id, member.user, moderatorUser, `AUTO-TIMEOUT (${durStr})`, reason);
          return `⏱️ Auto-Escalated: **${durStr} Timeout** (Case #${caseNum})`;
        }
      } else if (rule.action === "kick") {
        if (member.kickable) {
          await member.kick(reason);
          const caseNum = createCase(guild.id, member.user, moderatorUser, "AUTO-KICK", reason);
          return `👢 Auto-Escalated: **Kicked** (Case #${caseNum})`;
        }
      } else if (rule.action === "ban") {
        if (member.bannable) {
          await member.ban({ reason });
          const caseNum = createCase(guild.id, member.user, moderatorUser, "AUTO-BAN", reason);
          return `🔨 Auto-Escalated: **Banned** (Case #${caseNum})`;
        }
      }
    } catch {
      return `⚠️ Auto-escalation (${rule.action}) skipped — missing role hierarchy permission.`;
    }
    return null;
  }

  function canModerate(member, userId) {
    if (isAdmin(member, userId)) return true;
    return Boolean(
      member?.permissions.has(PermissionsBitField.Flags.ModerateMembers) ||
        member?.permissions.has(PermissionsBitField.Flags.KickMembers),
    );
  }

  // ============================================================================
  // EVENT LOGGERS: DELETES + GHOST-PINGS + EDITS + VOICE MOVEMENTS
  // ============================================================================
  client.on(Events.MessageDelete, async (message) => {
    try {
      if (!message.guild || message.author?.bot) return;
      const cfg = getConfig(message.guild.id);
      if (!cfg.logChannelId) return;

      const content = message.content || "";
      const attachments = [...(message.attachments?.values() || [])].map((a) => a.url);
      const authorLabel = message.author
        ? `${message.author} (\`${message.author.tag}\`)`
        : "Unknown (uncached message)";

      // 1. Ghost-Ping Detection (deleted within 60s of sending AND had mentions)
      const ageMs = Date.now() - (message.createdTimestamp || 0);
      const mentionedUsers = [...(message.mentions?.users?.values() || [])].filter(
        (u) => !u.bot && u.id !== message.author?.id,
      );
      const mentionedRoles = [...(message.mentions?.roles?.values() || [])];
      const hasEveryone = Boolean(message.mentions?.everyone);

      if (
        cfg.logGhostPings &&
        ageMs < 60_000 &&
        (mentionedUsers.length > 0 || mentionedRoles.length > 0 || hasEveryone)
      ) {
        const targets = [
          ...mentionedUsers.map((u) => `${u}`),
          ...mentionedRoles.map((r) => `${r}`),
          ...(hasEveryone ? ["`@everyone/@here`"] : []),
        ].join(", ");

        const gpEmbed = new EmbedBuilder()
          .setColor(0xff1e4b)
          .setTitle("👻 Ghost-Ping Detected!")
          .setDescription(
            `${authorLabel} pinged ${targets} in ${message.channel} and deleted the message after **${Math.max(1, Math.round(ageMs / 1000))}s**.`,
          )
          .addFields({
            name: "Deleted Message",
            value: content ? content.slice(0, 1000) : "*[No text content]*",
          })
          .setTimestamp();

        sendModLog(message.guild, gpEmbed);

        // Also drop a clean anti-ghost-ping alert in the channel itself
        if (message.channel?.isTextBased?.()) {
          message.channel
            .send({
              embeds: [
                new EmbedBuilder()
                  .setColor(0xff4d6d)
                  .setDescription(
                    `👻 **Ghost-Ping Caught:** ${message.author} pinged ${targets} and deleted it!`,
                  ),
              ],
            })
            .then((m) => setTimeout(() => m.delete().catch(() => { }), 15000))
            .catch(() => { });
        }
      }

      // 2. Standard Deleted Message Log
      if (cfg.logDeletes && (content || attachments.length > 0)) {
        const delEmbed = new EmbedBuilder()
          .setColor(0xf97316)
          .setTitle("🗑️ Message Deleted")
          .addFields(
            { name: "Author", value: authorLabel, inline: true },
            { name: "Channel", value: `${message.channel}`, inline: true },
            { name: "Content", value: content ? content.slice(0, 1020) : "*[Attachment only]*" },
          )
          .setTimestamp();
        if (attachments.length) {
          delEmbed.addFields({ name: "Attachments", value: attachments.slice(0, 3).join("\n").slice(0, 1000) });
        }
        sendModLog(message.guild, delEmbed);
      }
    } catch { }
  });

  client.on(Events.MessageUpdate, async (oldMsg, newMsg) => {
    try {
      if (!newMsg.guild || newMsg.author?.bot) return;
      if (oldMsg.content === newMsg.content) return;
      const cfg = getConfig(newMsg.guild.id);
      if (!cfg.logEdits || !cfg.logChannelId) return;

      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle("✏️ Message Edited")
        .setDescription(`[Jump to Message](${newMsg.url})`)
        .addFields(
          { name: "Author", value: `${newMsg.author} (\`${newMsg.author.tag}\`)`, inline: true },
          { name: "Channel", value: `${newMsg.channel}`, inline: true },
          { name: "Before", value: (oldMsg.content || "*[Uncached]*").slice(0, 1000) },
          { name: "After", value: (newMsg.content || "*[Empty]*").slice(0, 1000) },
        )
        .setTimestamp();
      sendModLog(newMsg.guild, embed);
    } catch { }
  });

  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    try {
      const guild = newState.guild || oldState.guild;
      const member = newState.member || oldState.member;
      if (!guild || !member || member.user.bot) return;
      const cfg = getConfig(guild.id);
      if (!cfg.logVoice || !cfg.logChannelId) return;

      let title = null;
      let desc = null;
      let color = 0x00e5ff;

      if (!oldState.channelId && newState.channelId) {
        title = "🔊 Joined Voice Channel";
        desc = `${member} joined **${newState.channel?.name || newState.channelId}**`;
        color = 0x22c55e;
      } else if (oldState.channelId && !newState.channelId) {
        title = "🔇 Left Voice Channel";
        desc = `${member} left **${oldState.channel?.name || oldState.channelId}**`;
        color = 0xef4444;
      } else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
        title = "🔀 Moved Voice Channel";
        desc = `${member} moved from **${oldState.channel?.name}** ➔ **${newState.channel?.name}**`;
        color = 0xa855f7;
      } else if (oldState.serverMute !== newState.serverMute) {
        title = newState.serverMute ? "🎙️ Server Muted" : "🎙️ Server Unmuted";
        desc = `${member} in **${newState.channel?.name}**`;
        color = 0xfacc15;
      } else if (oldState.serverDeaf !== newState.serverDeaf) {
        title = newState.serverDeaf ? "🎧 Server Deafened" : "🎧 Server Undeafened";
        desc = `${member} in **${newState.channel?.name}**`;
        color = 0xfacc15;
      }

      if (title) {
        const embed = new EmbedBuilder()
          .setColor(color)
          .setTitle(title)
          .setDescription(desc)
          .setFooter({ text: `User ID: ${member.id}` })
          .setTimestamp();
        sendModLog(guild, embed);
      }
    } catch { }
  });

  // ============================================================================
  // COMMANDS: %warn, %cases, %clearwarn, %modlog, %modconfig
  // ============================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const content = message.content.trim();
    if (!content.startsWith(prefix)) return;
    const args = content.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    if (cmd === "warn") {
      if (!canModerate(message.member, message.author.id)) {
        return message.reply("❌ You need **Moderate Members** or **Administrator** permission to warn users.");
      }
      const targetId = (message.mentions.users.first()?.id || args[1] || "").replace(/\D/g, "");
      if (!/^\d{17,20}$/.test(targetId)) {
        return message.reply("Usage: `%warn @user <reason>`");
      }
      const targetMember = await message.guild.members.fetch(targetId).catch(() => null);
      const targetUser = targetMember?.user || (await client.users.fetch(targetId).catch(() => null));
      if (!targetUser) return message.reply("❌ User not found.");
      if (targetUser.id === message.guild.ownerId || targetUser.bot) {
        return message.reply("❌ Cannot warn the Server Owner or bots.");
      }

      const reason = args.slice(2).join(" ") || "Violation of server rules";
      const modLock = botLock.acquireServerLock({
        guildId: message.guild.id,
        scope: "moderation",
        botName: "antinuke-moderation",
        taskName: `Warning ${targetUser.tag}`,
        ttlMs: 25_000,
      });
      if (!modLock.ok) return message.reply(modLock.message);
      setTimeout(() => modLock.release(), 4000);
      const caseNum = createCase(message.guild.id, targetUser, message.author, "WARN", reason);
      const activeWarns = getActiveWarnCount(message.guild.id, targetUser.id);

      const escalationNote = await applyAutoEscalation(
        message.guild,
        targetMember,
        activeWarns,
        message.author,
      );

      const embed = new EmbedBuilder()
        .setColor(0xfacc15)
        .setTitle(`⚠️ Warning Issued — Case #${caseNum}`)
        .addFields(
          { name: "Member", value: `${targetUser} (\`${targetUser.id}\`)`, inline: true },
          { name: "Moderator", value: `${message.author}`, inline: true },
          { name: "Active Warns", value: `**${activeWarns}**`, inline: true },
          { name: "Reason", value: reason },
        )
        .setTimestamp();

      if (escalationNote) {
        embed.addFields({ name: "Auto-Escalation Triggered", value: escalationNote });
      }

      targetUser
        .send(
          `⚠️ You received a warning in **${message.guild.name}** (Case #${caseNum}).\n**Reason:** ${reason}\n**Active Warnings:** ${activeWarns}`,
        )
        .catch(() => { });

      sendModLog(message.guild, embed);
      recordSecurityLog(
        message.guild.id,
        `Warn Case #${caseNum}`,
        message.author,
        `Warned ${targetUser.tag} (${activeWarns} active): ${reason}`,
        escalationNote ? "⚡ Escalated" : "⚠️ Warned",
      );

      return message.reply({ embeds: [embed] });
    }

    if (cmd === "cases" || cmd === "warnings") {
      const targetId = (
        message.mentions.users.first()?.id ||
        args[1] ||
        message.author.id
      ).replace(/\D/g, "");
      if (targetId !== message.author.id && !canModerate(message.member, message.author.id)) {
        return message.reply("❌ Moderators only can view other users' cases.");
      }
      const rows = db
        .prepare(
          "SELECT * FROM mod_cases WHERE guild_id = ? AND target_id = ? ORDER BY case_number DESC LIMIT 15",
        )
        .all(message.guild.id, targetId);

      if (!rows.length) {
        return message.reply(`✅ <@${targetId}> has a completely clean moderation record!`);
      }

      const activeWarns = rows.filter((r) => r.action === "WARN" && r.active).length;
      const lines = rows.map(
        (r) =>
          `${r.active ? "🔴" : "⚪"} **Case #${r.case_number}** [\`${r.action}\`] — ${r.reason}\n` +
          `└ By <@${r.moderator_id}> · <t:${Math.floor(new Date(r.created_at).getTime() / 1000)}:R>`,
      );

      const embed = new EmbedBuilder()
        .setColor(0x00e5ff)
        .setTitle(`📋 Moderation Cases for User`)
        .setDescription(`Target: <@${targetId}> · Active Warnings: **${activeWarns}**\n\n${lines.join("\n\n").slice(0, 3800)}`)
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    if (cmd === "clearwarn" || cmd === "clearwarns") {
      if (!canModerate(message.member, message.author.id)) {
        return message.reply("❌ Moderate Members / Admin permission required.");
      }
      const targetId = (message.mentions.users.first()?.id || args[1] || "").replace(/\D/g, "");
      if (!/^\d{17,20}$/.test(targetId)) {
        return message.reply("Usage: `%clearwarn @user [caseNumber|all]`");
      }
      const scope = (args[2] || "all").toLowerCase();
      let changes = 0;
      if (scope === "all") {
        changes = db
          .prepare(
            "UPDATE mod_cases SET active = 0 WHERE guild_id = ? AND target_id = ? AND action = 'WARN' AND active = 1",
          )
          .run(message.guild.id, targetId).changes;
      } else {
        const num = parseInt(scope, 10);
        if (Number.isNaN(num)) return message.reply("❌ Specify a valid case number or `all`.");
        changes = db
          .prepare(
            "UPDATE mod_cases SET active = 0 WHERE guild_id = ? AND target_id = ? AND case_number = ? AND active = 1",
          )
          .run(message.guild.id, targetId, num).changes;
      }
      return message.reply(
        changes > 0
          ? `✅ Cleared **${changes}** active warning(s) for <@${targetId}>.`
          : `⚠️ No matching active warnings found for <@${targetId}>.`,
      );
    }

    if (cmd === "modlog") {
      if (!isAdmin(message.member, message.author.id)) {
        return message.reply("❌ Administrator permission required.");
      }
      const sub = (args[1] || "status").toLowerCase();
      if (sub === "set") {
        const ch = message.mentions.channels.first();
        if (!ch) return message.reply("Usage: `%modlog set #mod-logs`");
        saveConfig(message.guild.id, { logChannelId: ch.id });
        return message.reply(`✅ Moderation, Ghost-Ping & Voice logs set to ${ch}.`);
      }
      if (sub === "toggle") {
        const keyMap = {
          deletes: "logDeletes",
          edits: "logEdits",
          ghostpings: "logGhostPings",
          voice: "logVoice",
        };
        const field = keyMap[(args[2] || "").toLowerCase()];
        const val = (args[3] || "").toLowerCase();
        if (!field || !["on", "off"].includes(val)) {
          return message.reply("Usage: `%modlog toggle <deletes|edits|ghostpings|voice> <on|off>`");
        }
        saveConfig(message.guild.id, { [field]: val === "on" });
        return message.reply(`✅ Mod log **${args[2]}** is now **${val.toUpperCase()}**.`);
      }
      const cfg = getConfig(message.guild.id);
      return message.reply(
        `📋 **Mod & Event Logger Status**\n` +
          `• Channel: ${cfg.logChannelId ? `<#${cfg.logChannelId}>` : "Not set (`%modlog set #channel`)"}\n` +
          `• Deletes: ${cfg.logDeletes ? "🟢" : "🔴"} · Edits: ${cfg.logEdits ? "🟢" : "🔴"} · Ghost-Pings: ${cfg.logGhostPings ? "🟢" : "🔴"} · Voice: ${cfg.logVoice ? "🟢" : "🔴"}`,
      );
    }
  });

  function getOverview(guildId) {
    const config = getConfig(guildId);
    const recentCases = db
      .prepare("SELECT * FROM mod_cases WHERE guild_id = ? ORDER BY case_number DESC LIMIT 30")
      .all(guildId);
    return { config, recentCases };
  }

  return { getConfig, saveConfig, getOverview, createCase };
}

module.exports = { initModerationModule };
