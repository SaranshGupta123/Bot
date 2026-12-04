// ============================================================================
// ALL-IN-ONE SERVER LOGGING SYSTEM (Logs EVERYTHING in Discord!)
// Categories:
//   messages | members | voice | channels | roles | bans | server | invites | commands
//
// Commands:
//   %logs setall #channel                  — Send ALL logs to one master channel
//   %logs set <category> #channel          — Send a specific category to its own channel
//   %logs toggle <category|all> <on|off>   — Enable/disable any category or all logging
//   %logs ignore #channel / unignore #ch   — Ignore spam channels from message logs
//   %logs status                           — Show full logging dashboard
//   %logs clear                            — Reset all log channels (Whitelist only)
// ============================================================================

const fs = require("fs");
const path = require("path");
const { EmbedBuilder, Events, AuditLogEvent, ChannelType } = require("discord.js");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");

const LOGS_DIR = path.join(__dirname, "..", "data", "server_logs");

const LOG_CATEGORIES = {
  messages: "Message Delete, Edit & Bulk Purge",
  members: "Join, Leave, Nickname, Role Changes & Timeouts",
  voice: "Voice Join, Leave, Move, Mute, Deaf, Stream & Cam",
  channels: "Channel Create, Delete & Rename/Update",
  roles: "Role Create, Delete & Permission/Name Update",
  bans: "Member Ban & Unban (with Moderator & Reason)",
  server: "Server Name, Vanity, Verification & Boost Changes",
  invites: "Invites, Emojis & Threads Created/Deleted",
  commands: "Bot Commands, Perms Changes & Feature Events",
};

function ensureDir() {
  try {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
  } catch { }
}

function guildFile(guildId) {
  const safe = String(guildId || "global").replace(/[^0-9a-zA-Z_-]/g, "");
  return path.join(LOGS_DIR, `${safe}.json`);
}

function defaultLogConfig(guildId) {
  const toggles = {};
  for (const k of Object.keys(LOG_CATEGORIES)) toggles[k] = true;
  return {
    guildId: String(guildId),
    enabled: false,
    masterChannelId: null,
    channels: {},
    toggles,
    ignoredChannels: [],
  };
}

function getLogConfig(guildId) {
  const fp = guildFile(guildId);
  const def = defaultLogConfig(guildId);
  try {
    if (!fs.existsSync(fp)) return def;
    const raw = JSON.parse(fs.readFileSync(fp, "utf8"));
    return {
      guildId: String(guildId),
      enabled: Boolean(raw.enabled),
      masterChannelId: raw.masterChannelId || null,
      channels: raw.channels && typeof raw.channels === "object" ? raw.channels : {},
      toggles: { ...def.toggles, ...(raw.toggles || {}) },
      ignoredChannels: Array.isArray(raw.ignoredChannels) ? raw.ignoredChannels.map(String) : [],
    };
  } catch {
    return def;
  }
}

function saveLogConfig(guildId, patch) {
  ensureDir();
  const cur = getLogConfig(guildId);
  const next = {
    guildId: String(guildId),
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
    masterChannelId: patch.masterChannelId !== undefined ? patch.masterChannelId || null : cur.masterChannelId,
    channels: patch.channels ? { ...patch.channels } : cur.channels,
    toggles: patch.toggles ? { ...cur.toggles, ...patch.toggles } : cur.toggles,
    ignoredChannels: Array.isArray(patch.ignoredChannels)
      ? Array.from(new Set(patch.ignoredChannels.map(String)))
      : cur.ignoredChannels,
    updatedAt: new Date().toISOString(),
  };
  const fp = guildFile(guildId);
  const tmp = `${fp}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), "utf8");
  fs.renameSync(tmp, fp);
  return next;
}

async function fetchAuditExecutor(guild, actionType, targetId) {
  try {
    const logs = await guild.fetchAuditLogs({ type: actionType, limit: 3 });
    const entry = logs.entries.find(
      (e) => (!targetId || e.target?.id === targetId) && Date.now() - e.createdTimestamp < 8000,
    );
    return entry ? { executor: entry.executor, reason: entry.reason || null } : null;
  } catch {
    return null;
  }
}

function initLoggerModule(ctx) {
  const { client, prefix = "%" } = ctx;

  function resolveLogChannel(guild, category) {
    if (!guild) return null;
    const cfg = getLogConfig(guild.id);
    if (!cfg.enabled) return null;
    if (cfg.toggles[category] === false) return null;

    const targetId =
      cfg.channels[category] ||
      cfg.masterChannelId ||
      channelRouter.getRouteChannelId(guild.id, "alllogs");
    if (!targetId) return null;
    const ch = guild.channels.cache.get(targetId);
    return ch?.isTextBased?.() ? ch : null;
  }

  function logEvent(guild, category, embed) {
    try {
      const ch = resolveLogChannel(guild, category);
      if (!ch) return false;
      ch.send({ embeds: [embed] }).catch(() => { });
      return true;
    } catch {
      return false;
    }
  }

  function isIgnoredChannel(guildId, channelId) {
    if (!channelId) return false;
    const cfg = getLogConfig(guildId);
    return cfg.ignoredChannels.includes(String(channelId));
  }

  // ==========================================================================
  // 1. MESSAGE LOGS (Delete, Edit, Bulk Purge)
  // ==========================================================================
  client.on(Events.MessageDelete, async (message) => {
    try {
      if (!message.guild || message.author?.bot) return;
      if (isIgnoredChannel(message.guild.id, message.channelId)) return;
      if (!resolveLogChannel(message.guild, "messages")) return;

      const content = message.content?.trim() ? message.content.slice(0, 1000) : "_(No text content / partial cache)_";
      const files = message.attachments?.size
        ? `\n📎 Attachments: ${[...message.attachments.values()].map((a) => a.name || a.url).join(", ").slice(0, 300)}`
        : "";

      const embed = new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle("🗑️ Message Deleted")
        .addFields(
          { name: "Author", value: message.author ? `${message.author} (\`${message.author.id}\`)` : "_Unknown_", inline: true },
          { name: "Channel", value: `<#${message.channelId}>`, inline: true },
          { name: "Content", value: `${content}${files}`.slice(0, 1024) },
        )
        .setTimestamp();
      logEvent(message.guild, "messages", embed);
    } catch { }
  });

  client.on(Events.MessageUpdate, async (oldMsg, newMsg) => {
    try {
      if (!newMsg.guild || newMsg.author?.bot) return;
      if (isIgnoredChannel(newMsg.guild.id, newMsg.channelId)) return;
      if (!oldMsg.content && !newMsg.content) return;
      if (oldMsg.content === newMsg.content) return;
      if (!resolveLogChannel(newMsg.guild, "messages")) return;

      const embed = new EmbedBuilder()
        .setColor(0xfacc15)
        .setTitle("✏️ Message Edited")
        .setDescription(`[Jump to Message](${newMsg.url})`)
        .addFields(
          { name: "Author", value: `${newMsg.author} (\`${newMsg.author.id}\`)`, inline: true },
          { name: "Channel", value: `<#${newMsg.channelId}>`, inline: true },
          { name: "Before", value: (oldMsg.content || "_Empty_").slice(0, 1000) },
          { name: "After", value: (newMsg.content || "_Empty_").slice(0, 1000) },
        )
        .setTimestamp();
      logEvent(newMsg.guild, "messages", embed);
    } catch { }
  });

  client.on(Events.MessageBulkDelete, async (messages, channel) => {
    try {
      const guild = channel?.guild || messages.first()?.guild;
      if (!guild || isIgnoredChannel(guild.id, channel?.id)) return;
      if (!resolveLogChannel(guild, "messages")) return;

      const audit = await fetchAuditExecutor(guild, AuditLogEvent.MessageBulkDelete, channel?.id);
      const embed = new EmbedBuilder()
        .setColor(0xf97316)
        .setTitle("🧹 Bulk Messages Purged")
        .addFields(
          { name: "Channel", value: channel ? `<#${channel.id}>` : "_Unknown_", inline: true },
          { name: "Messages Deleted", value: `**${messages.size}**`, inline: true },
          { name: "Cleared By", value: audit?.executor ? `${audit.executor}` : "_Unknown / Bot_", inline: true },
        )
        .setTimestamp();
      logEvent(guild, "messages", embed);
    } catch { }
  });

  // ==========================================================================
  // 2. MEMBER LOGS (Join, Leave, Nickname, Roles, Timeouts)
  // ==========================================================================
  client.on(Events.GuildMemberAdd, (member) => {
    try {
      if (!resolveLogChannel(member.guild, "members")) return;
      const ageDays = Math.floor((Date.now() - member.user.createdTimestamp) / 86400000);
      const embed = new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle("📥 Member Joined")
        .setThumbnail(member.user.displayAvatarURL({ size: 128 }))
        .addFields(
          { name: "User", value: `${member} (\`${member.user.tag}\`)`, inline: true },
          { name: "User ID", value: `\`${member.id}\``, inline: true },
          { name: "Account Created", value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R> (${ageDays}d old)${ageDays < 7 ? " ⚠️ New Account" : ""}` },
          { name: "Member Count", value: `**${member.guild.memberCount}**`, inline: true },
        )
        .setTimestamp();
      logEvent(member.guild, "members", embed);
    } catch { }
  });

  client.on(Events.GuildMemberRemove, (member) => {
    try {
      if (!resolveLogChannel(member.guild, "members")) return;
      const roles = member.roles?.cache
        ?.filter((r) => r.id !== member.guild.id)
        ?.map((r) => `<@&${r.id}>`)
        ?.slice(0, 15);
      const embed = new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle("📤 Member Left / Kicked")
        .setThumbnail(member.user?.displayAvatarURL?.({ size: 128 }) || null)
        .addFields(
          { name: "User", value: `${member.user?.tag || member.id} (\`${member.id}\`)`, inline: true },
          { name: "Member Count", value: `**${member.guild.memberCount}**`, inline: true },
          { name: "Roles", value: roles?.length ? roles.join(", ") : "_None_" },
        )
        .setTimestamp();
      logEvent(member.guild, "members", embed);
    } catch { }
  });

  client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
    try {
      if (!resolveLogChannel(newMember.guild, "members")) return;

      // Nickname change
      if (oldMember.nickname !== newMember.nickname) {
        logEvent(
          newMember.guild,
          "members",
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle("🏷️ Nickname Changed")
            .addFields(
              { name: "Member", value: `${newMember} (\`${newMember.id}\`)` },
              { name: "Before", value: oldMember.nickname || "_None_", inline: true },
              { name: "After", value: newMember.nickname || "_None_", inline: true },
            )
            .setTimestamp(),
        );
      }

      // Role changes
      const addedRoles = newMember.roles.cache.filter((r) => !oldMember.roles.cache.has(r.id));
      const removedRoles = oldMember.roles.cache.filter((r) => !newMember.roles.cache.has(r.id));
      if (addedRoles.size || removedRoles.size) {
        const audit = await fetchAuditExecutor(newMember.guild, AuditLogEvent.MemberRoleUpdate, newMember.id);
        const fields = [{ name: "Member", value: `${newMember} (\`${newMember.id}\`)`, inline: true }];
        if (audit?.executor) fields.push({ name: "Updated By", value: `${audit.executor}`, inline: true });
        if (addedRoles.size) fields.push({ name: "➕ Roles Added", value: [...addedRoles.values()].map((r) => `<@&${r.id}>`).join(", ") });
        if (removedRoles.size) fields.push({ name: "➖ Roles Removed", value: [...removedRoles.values()].map((r) => `<@&${r.id}>`).join(", ") });

        logEvent(
          newMember.guild,
          "members",
          new EmbedBuilder().setColor(0xa855f7).setTitle("🎭 Member Roles Updated").addFields(fields).setTimestamp(),
        );
      }

      // Timeout change
      const oldTo = oldMember.communicationDisabledUntilTimestamp || 0;
      const newTo = newMember.communicationDisabledUntilTimestamp || 0;
      if (oldTo !== newTo) {
        const active = newTo > Date.now();
        logEvent(
          newMember.guild,
          "members",
          new EmbedBuilder()
            .setColor(active ? 0xf97316 : 0x22c55e)
            .setTitle(active ? "🔇 Member Timed Out" : "🔊 Timeout Removed")
            .setDescription(
              active
                ? `${newMember} timed out until <t:${Math.floor(newTo / 1000)}:F>`
                : `${newMember}'s timeout was lifted.`,
            )
            .setTimestamp(),
        );
      }
    } catch { }
  });

  // ==========================================================================
  // 3. BAN / UNBAN LOGS
  // ==========================================================================
  client.on(Events.GuildBanAdd, async (ban) => {
    try {
      if (!resolveLogChannel(ban.guild, "bans")) return;
      const audit = await fetchAuditExecutor(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
      logEvent(
        ban.guild,
        "bans",
        new EmbedBuilder()
          .setColor(0xdc2626)
          .setTitle("🔨 Member Banned")
          .addFields(
            { name: "User", value: `${ban.user.tag} (\`${ban.user.id}\`)`, inline: true },
            { name: "Moderator", value: audit?.executor ? `${audit.executor}` : "_Unknown_", inline: true },
            { name: "Reason", value: audit?.reason || ban.reason || "_No reason provided_" },
          )
          .setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.GuildBanRemove, async (ban) => {
    try {
      if (!resolveLogChannel(ban.guild, "bans")) return;
      const audit = await fetchAuditExecutor(ban.guild, AuditLogEvent.MemberBanRemove, ban.user.id);
      logEvent(
        ban.guild,
        "bans",
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("🔓 Member Unbanned")
          .addFields(
            { name: "User", value: `${ban.user.tag} (\`${ban.user.id}\`)`, inline: true },
            { name: "Moderator", value: audit?.executor ? `${audit.executor}` : "_Unknown_", inline: true },
          )
          .setTimestamp(),
      );
    } catch { }
  });

  // ==========================================================================
  // 4. VOICE LOGS (Join, Leave, Move, Mute, Deaf, Stream, Camera)
  // ==========================================================================
  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    try {
      const guild = newState.guild || oldState.guild;
      const member = newState.member || oldState.member;
      if (!guild || !member || member.user.bot) return;
      if (!resolveLogChannel(guild, "voice")) return;

      let title = "";
      let desc = "";
      let color = 0x38bdf8;

      if (!oldState.channelId && newState.channelId) {
        title = "🎙️ Joined Voice Channel";
        desc = `${member} joined **${newState.channel?.name}**`;
        color = 0x22c55e;
      } else if (oldState.channelId && !newState.channelId) {
        title = "🔇 Left Voice Channel";
        desc = `${member} left **${oldState.channel?.name}**`;
        color = 0xef4444;
      } else if (oldState.channelId !== newState.channelId) {
        title = "🔀 Switched Voice Channel";
        desc = `${member} moved **${oldState.channel?.name}** ➔ **${newState.channel?.name}**`;
        color = 0xa855f7;
      } else if (oldState.serverMute !== newState.serverMute) {
        title = newState.serverMute ? "🔇 Server Muted" : "🔊 Server Unmuted";
        desc = `${member} in **${newState.channel?.name}**`;
        color = 0xfacc15;
      } else if (oldState.serverDeaf !== newState.serverDeaf) {
        title = newState.serverDeaf ? "🎧 Server Deafened" : "🎧 Server Undeafened";
        desc = `${member} in **${newState.channel?.name}**`;
        color = 0xfacc15;
      } else if (oldState.streaming !== newState.streaming) {
        title = newState.streaming ? "🖥️ Started Screen Share" : "🖥️ Stopped Screen Share";
        desc = `${member} in **${newState.channel?.name}**`;
        color = 0x6366f1;
      } else if (oldState.selfVideo !== newState.selfVideo) {
        title = newState.selfVideo ? "📹 Turned Camera ON" : "📹 Turned Camera OFF";
        desc = `${member} in **${newState.channel?.name}**`;
        color = 0x6366f1;
      }

      if (title) {
        logEvent(
          guild,
          "voice",
          new EmbedBuilder().setColor(color).setTitle(title).setDescription(desc).setFooter({ text: `User ID: ${member.id}` }).setTimestamp(),
        );
      }
    } catch { }
  });

  // ==========================================================================
  // 5. CHANNEL LOGS (Create, Delete, Update)
  // ==========================================================================
  client.on(Events.ChannelCreate, async (ch) => {
    try {
      if (!ch.guild || !resolveLogChannel(ch.guild, "channels")) return;
      const audit = await fetchAuditExecutor(ch.guild, AuditLogEvent.ChannelCreate, ch.id);
      logEvent(
        ch.guild,
        "channels",
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("📁 Channel Created")
          .addFields(
            { name: "Channel", value: `${ch} (\`${ch.name}\`)`, inline: true },
            { name: "Type", value: `\`${ChannelType[ch.type] || ch.type}\``, inline: true },
            { name: "Created By", value: audit?.executor ? `${audit.executor}` : "_Unknown_", inline: true },
          )
          .setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.ChannelDelete, async (ch) => {
    try {
      if (!ch.guild || !resolveLogChannel(ch.guild, "channels")) return;
      const audit = await fetchAuditExecutor(ch.guild, AuditLogEvent.ChannelDelete, ch.id);
      logEvent(
        ch.guild,
        "channels",
        new EmbedBuilder()
          .setColor(0xef4444)
          .setTitle("🗑️ Channel Deleted")
          .addFields(
            { name: "Name", value: `\`${ch.name}\` (\`${ch.id}\`)`, inline: true },
            { name: "Deleted By", value: audit?.executor ? `${audit.executor}` : "_Unknown_", inline: true },
          )
          .setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.ChannelUpdate, async (oldCh, newCh) => {
    try {
      if (!newCh.guild || !resolveLogChannel(newCh.guild, "channels")) return;
      const changes = [];
      if (oldCh.name !== newCh.name) changes.push(`**Name:** \`${oldCh.name}\` ➔ \`${newCh.name}\``);
      if (oldCh.topic !== newCh.topic) changes.push(`**Topic:** \`${oldCh.topic || "None"}\` ➔ \`${newCh.topic || "None"}\``);
      if (oldCh.rateLimitPerUser !== newCh.rateLimitPerUser) changes.push(`**Slowmode:** ${oldCh.rateLimitPerUser || 0}s ➔ ${newCh.rateLimitPerUser || 0}s`);
      if (oldCh.nsfw !== newCh.nsfw) changes.push(`**NSFW:** ${oldCh.nsfw} ➔ ${newCh.nsfw}`);
      if (!changes.length) return;

      const audit = await fetchAuditExecutor(newCh.guild, AuditLogEvent.ChannelUpdate, newCh.id);
      logEvent(
        newCh.guild,
        "channels",
        new EmbedBuilder()
          .setColor(0xfacc15)
          .setTitle("⚙️ Channel Updated")
          .setDescription(`**Channel:** ${newCh}\n${audit?.executor ? `**By:** ${audit.executor}\n` : ""}\n${changes.join("\n")}`)
          .setTimestamp(),
      );
    } catch { }
  });

  // ==========================================================================
  // 6. ROLE LOGS (Create, Delete, Update)
  // ==========================================================================
  client.on(Events.GuildRoleCreate, async (role) => {
    try {
      if (!resolveLogChannel(role.guild, "roles")) return;
      const audit = await fetchAuditExecutor(role.guild, AuditLogEvent.RoleCreate, role.id);
      logEvent(
        role.guild,
        "roles",
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("🏷️ Role Created")
          .addFields(
            { name: "Role", value: `${role} (\`${role.name}\`)`, inline: true },
            { name: "Created By", value: audit?.executor ? `${audit.executor}` : "_Unknown_", inline: true },
          )
          .setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.GuildRoleDelete, async (role) => {
    try {
      if (!resolveLogChannel(role.guild, "roles")) return;
      const audit = await fetchAuditExecutor(role.guild, AuditLogEvent.RoleDelete, role.id);
      logEvent(
        role.guild,
        "roles",
        new EmbedBuilder()
          .setColor(0xef4444)
          .setTitle("🗑️ Role Deleted")
          .addFields(
            { name: "Role", value: `\`${role.name}\` (\`${role.id}\`)`, inline: true },
            { name: "Deleted By", value: audit?.executor ? `${audit.executor}` : "_Unknown_", inline: true },
          )
          .setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.GuildRoleUpdate, async (oldRole, newRole) => {
    try {
      if (!resolveLogChannel(newRole.guild, "roles")) return;
      const changes = [];
      if (oldRole.name !== newRole.name) changes.push(`**Name:** \`${oldRole.name}\` ➔ \`${newRole.name}\``);
      if (oldRole.hexColor !== newRole.hexColor) changes.push(`**Color:** \`${oldRole.hexColor}\` ➔ \`${newRole.hexColor}\``);
      if (oldRole.permissions.bitfield !== newRole.permissions.bitfield) changes.push("**Permissions:** Modified");
      if (!changes.length) return;

      const audit = await fetchAuditExecutor(newRole.guild, AuditLogEvent.RoleUpdate, newRole.id);
      logEvent(
        newRole.guild,
        "roles",
        new EmbedBuilder()
          .setColor(0xfacc15)
          .setTitle("🎭 Role Updated")
          .setDescription(`**Role:** ${newRole}\n${audit?.executor ? `**By:** ${audit.executor}\n` : ""}\n${changes.join("\n")}`)
          .setTimestamp(),
      );
    } catch { }
  });

  // ==========================================================================
  // 7. SERVER, INVITE, EMOJI & THREAD LOGS
  // ==========================================================================
  client.on(Events.GuildUpdate, (oldG, newG) => {
    try {
      if (!resolveLogChannel(newG, "server")) return;
      const changes = [];
      if (oldG.name !== newG.name) changes.push(`**Server Name:** \`${oldG.name}\` ➔ \`${newG.name}\``);
      if (oldG.vanityURLCode !== newG.vanityURLCode) changes.push(`**Vanity URL:** \`${oldG.vanityURLCode || "None"}\` ➔ \`${newG.vanityURLCode || "None"}\``);
      if (oldG.verificationLevel !== newG.verificationLevel) changes.push(`**Verification Level:** ${oldG.verificationLevel} ➔ ${newG.verificationLevel}`);
      if (oldG.premiumTier !== newG.premiumTier) changes.push(`**Boost Level:** ${oldG.premiumTier} ➔ ${newG.premiumTier}`);
      if (!changes.length) return;

      logEvent(
        newG,
        "server",
        new EmbedBuilder().setColor(0x6366f1).setTitle("🏛️ Server Settings Updated").setDescription(changes.join("\n")).setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.InviteCreate, (inv) => {
    try {
      if (!inv.guild || !resolveLogChannel(inv.guild, "invites")) return;
      logEvent(
        inv.guild,
        "invites",
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("🔗 Invite Created")
          .setDescription(`Code: \`${inv.code}\` · Channel: ${inv.channel} · By: ${inv.inviter || "_Unknown_"} · Max Uses: ${inv.maxUses || "∞"}`)
          .setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.InviteDelete, (inv) => {
    try {
      if (!inv.guild || !resolveLogChannel(inv.guild, "invites")) return;
      logEvent(
        inv.guild,
        "invites",
        new EmbedBuilder()
          .setColor(0xef4444)
          .setTitle("🔗 Invite Deleted")
          .setDescription(`Code: \`${inv.code}\` · Channel: ${inv.channel || "_Unknown_"}`)
          .setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.GuildEmojiCreate, (emoji) => {
    try {
      if (!resolveLogChannel(emoji.guild, "invites")) return;
      logEvent(
        emoji.guild,
        "invites",
        new EmbedBuilder().setColor(0x22c55e).setTitle("😀 Emoji Added").setDescription(`${emoji} \`:${emoji.name}:\` (\`${emoji.id}\`)`).setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.GuildEmojiDelete, (emoji) => {
    try {
      if (!resolveLogChannel(emoji.guild, "invites")) return;
      logEvent(
        emoji.guild,
        "invites",
        new EmbedBuilder().setColor(0xef4444).setTitle("🗑️ Emoji Deleted").setDescription(`\`:${emoji.name}:\` (\`${emoji.id}\`)`).setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.ThreadCreate, (thread) => {
    try {
      if (!thread.guild || !resolveLogChannel(thread.guild, "invites")) return;
      logEvent(
        thread.guild,
        "invites",
        new EmbedBuilder().setColor(0x38bdf8).setTitle("🧵 Thread Created").setDescription(`${thread} (\`${thread.name}\`) in <#${thread.parentId}>`).setTimestamp(),
      );
    } catch { }
  });

  client.on(Events.ThreadDelete, (thread) => {
    try {
      if (!thread.guild || !resolveLogChannel(thread.guild, "invites")) return;
      logEvent(
        thread.guild,
        "invites",
        new EmbedBuilder().setColor(0xef4444).setTitle("🧵 Thread Deleted").setDescription(`\`${thread.name}\` (\`${thread.id}\`)`).setTimestamp(),
      );
    } catch { }
  });

  // ==========================================================================
  // 8. COMMAND EXECUTION LOGGER + `%logs` MANAGEMENT COMMANDS
  // ==========================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const raw = message.content.trim();
    if (!raw.startsWith(prefix)) return;

    const args = raw.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    // Log executed bot commands into `commands` log channel (skipping `%logs` spam itself)
    if (cmd && cmd !== "logs" && resolveLogChannel(message.guild, "commands")) {
      logEvent(
        message.guild,
        "commands",
        new EmbedBuilder()
          .setColor(0x64748b)
          .setTitle("⌨️ Bot Command Executed")
          .setDescription(`**User:** ${message.author} (\`${message.author.id}\`)\n**Channel:** <#${message.channelId}>\n**Command:** \`${raw.slice(0, 220)}\``)
          .setTimestamp(),
      );
    }

    if (cmd !== "logs" && cmd !== "auditlog") return;
    const sub = (args[1] || "status").toLowerCase();

    if (sub === "clear" || sub === "reset") {
      if (!(await perms.requireTierMessage(message, "whitelist", "reset all server logging channels"))) return;
      saveLogConfig(message.guild.id, defaultLogConfig(message.guild.id));
      channelRouter.setRoute(message.guild.id, "alllogs", null);
      return message.reply("🗑️ Cleared all logging channels and turned server logging **OFF**.");
    }

    if (!(await perms.requireTierMessage(message, "admin", "configure server logging"))) return;

    if (sub === "setall" || sub === "setup") {
      const ch = message.mentions.channels.first() || message.channel;
      if (!ch || !ch.isTextBased()) return message.reply(`Usage: \`${prefix}logs setall #all-logs\``);
      saveLogConfig(message.guild.id, { enabled: true, masterChannelId: ch.id });
      channelRouter.setRoute(message.guild.id, "alllogs", ch.id);
      return message.reply(
        `✅ **All-in-One Server Logging ENABLED in ${ch}!**\nEvery event (Messages, Members, Voice, Channels, Roles, Bans, Server, Invites & Commands) will now be logged there.\n*(You can override individual categories with \`${prefix}logs set voice #vc-logs\` or toggle off with \`${prefix}logs toggle commands off\`.)*`,
      );
    }

    if (sub === "set") {
      const cat = (args[2] || "").toLowerCase();
      if (!LOG_CATEGORIES[cat]) {
        return message.reply(
          `⚠️ Unknown log category \`${cat || "?"}\`.\nCategories: ${Object.keys(LOG_CATEGORIES).map((k) => `\`${k}\``).join(", ")}`,
        );
      }
      const ch = message.mentions.channels.first() || message.channel;
      if (!ch || !ch.isTextBased()) return message.reply(`Usage: \`${prefix}logs set ${cat} #channel\``);
      const cfg = getLogConfig(message.guild.id);
      cfg.channels[cat] = ch.id;
      cfg.toggles[cat] = true;
      saveLogConfig(message.guild.id, { enabled: true, channels: cfg.channels, toggles: cfg.toggles });
      return message.reply(`✅ **\`${cat}\`** logs will now be sent to ${ch}!`);
    }

    if (sub === "toggle") {
      const cat = (args[2] || "").toLowerCase();
      const val = (args[3] || "").toLowerCase();
      if (!["on", "off"].includes(val)) {
        return message.reply(`Usage: \`${prefix}logs toggle <all|messages|members|voice|channels|roles|bans|server|invites|commands> <on|off>\``);
      }
      if (cat === "all") {
        saveLogConfig(message.guild.id, { enabled: val === "on" });
        return message.reply(`✅ Master Server Logging is now **${val === "on" ? "🟢 ON" : "🔴 OFF"}**.`);
      }
      if (!LOG_CATEGORIES[cat]) {
        return message.reply(`⚠️ Unknown category. Valid: \`all\`, ${Object.keys(LOG_CATEGORIES).map((k) => `\`${k}\``).join(", ")}`);
      }
      const cfg = getLogConfig(message.guild.id);
      cfg.toggles[cat] = val === "on";
      saveLogConfig(message.guild.id, { toggles: cfg.toggles });
      return message.reply(`✅ **\`${cat}\`** logging is now **${val === "on" ? "🟢 ON" : "🔴 OFF"}**.`);
    }

    if (sub === "ignore" || sub === "unignore") {
      const ch = message.mentions.channels.first() || message.channel;
      const cfg = getLogConfig(message.guild.id);
      const set = new Set(cfg.ignoredChannels);
      if (sub === "ignore") set.add(ch.id);
      else set.delete(ch.id);
      saveLogConfig(message.guild.id, { ignoredChannels: Array.from(set) });
      return message.reply(sub === "ignore" ? `🔇 Ignoring ${ch} from message delete/edit logs.` : `🔊 Resumed logging messages in ${ch}.`);
    }

    // Status dashboard
    const cfg = getLogConfig(message.guild.id);
    const lines = Object.entries(LOG_CATEGORIES).map(([k, desc]) => {
      const chId = cfg.channels[k] || cfg.masterChannelId;
      const on = cfg.enabled && cfg.toggles[k] !== false && Boolean(chId);
      return `${on ? "🟢" : "🔴"} **\`${k}\`** — ${chId ? `<#${chId}>` : "_Not set_"} *(${desc})*`;
    });

    return message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(cfg.enabled ? 0x22c55e : 0xef4444)
          .setTitle(`📋 ${message.guild.name} — All-in-One Server Logging`)
          .setDescription(
            `**Master Switch:** ${cfg.enabled ? "🟢 ON" : "🔴 OFF"} · **Master Channel:** ${cfg.masterChannelId ? `<#${cfg.masterChannelId}>` : "_Not set_"}\n` +
            `**Ignored Channels:** ${cfg.ignoredChannels.length ? cfg.ignoredChannels.map((id) => `<#${id}>`).join(", ") : "_None_"}\n\n` +
            lines.join("\n"),
          )
          .addFields({
            name: "📌 Quick Setup",
            value:
              `\`${prefix}logs setall #all-logs\` — Turn ON logging for everything in 1 command\n` +
              `\`${prefix}logs set <category> #channel\` — Route a category to its own channel\n` +
              `\`${prefix}logs toggle <category|all> <on|off>\` · \`${prefix}logs ignore #channel\` · \`${prefix}logs clear\``,
          })
          .setTimestamp(),
      ],
    });
  });

  return { getLogConfig, saveLogConfig, logEvent, LOG_CATEGORIES };
}

module.exports = { initLoggerModule, getLogConfig, saveLogConfig, LOG_CATEGORIES };
