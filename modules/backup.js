const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  OverwriteType,
  PermissionsBitField,
  Events,
} = require("discord.js");
const botLock = require("./botLock");
const perms = require("./permissions");

const MAX_BACKUPS_PER_GUILD = 15;
const AUTO_BACKUP_INTERVAL_MS = 12 * 60 * 60 * 1000; // 12 hours

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function generateBackupId() {
  return `bkp_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;
}

function serializeOverwrites(channel, guild) {
  const list = [];
  if (!channel.permissionOverwrites?.cache) return list;

  for (const ow of channel.permissionOverwrites.cache.values()) {
    if (ow.type === OverwriteType.Role) {
      const role = guild.roles.cache.get(ow.id);
      if (!role) continue;
      list.push({
        type: "role",
        isEveryone: role.id === guild.id,
        roleName: role.name,
        allow: ow.allow.bitfield.toString(),
        deny: ow.deny.bitfield.toString(),
      });
    } else if (ow.type === OverwriteType.Member) {
      list.push({
        type: "member",
        memberId: ow.id,
        allow: ow.allow.bitfield.toString(),
        deny: ow.deny.bitfield.toString(),
      });
    }
  }
  return list;
}

function buildGuildSnapshot(guild, label = "Manual Snapshot", createdBy = "system") {
  const roles = [...guild.roles.cache.values()]
    .filter((r) => r.id !== guild.id && !r.managed)
    .sort((a, b) => b.position - a.position)
    .map((r) => ({
      name: r.name,
      color: r.color,
      hoist: r.hoist,
      mentionable: r.mentionable,
      permissions: r.permissions.bitfield.toString(),
      position: r.position,
      unicodeEmoji: r.unicodeEmoji || null,
    }));

  const categories = [...guild.channels.cache.values()]
    .filter((c) => c.type === ChannelType.GuildCategory)
    .sort((a, b) => a.rawPosition - b.rawPosition)
    .map((c) => ({
      id: c.id,
      name: c.name,
      position: c.rawPosition,
      overwrites: serializeOverwrites(c, guild),
    }));

  const supportedTypes = new Set([
    ChannelType.GuildText,
    ChannelType.GuildVoice,
    ChannelType.GuildAnnouncement,
    ChannelType.GuildStageVoice,
    ChannelType.GuildForum,
  ]);

  const channels = [...guild.channels.cache.values()]
    .filter((c) => supportedTypes.has(c.type))
    .sort((a, b) => a.rawPosition - b.rawPosition)
    .map((c) => ({
      name: c.name,
      type: c.type,
      parentName: c.parent?.name || null,
      position: c.rawPosition,
      topic: c.topic || null,
      nsfw: Boolean(c.nsfw),
      rateLimitPerUser: Number(c.rateLimitPerUser || 0),
      bitrate: c.bitrate ? Math.min(c.bitrate, 96000) : null,
      userLimit: typeof c.userLimit === "number" ? c.userLimit : 0,
      overwrites: serializeOverwrites(c, guild),
    }));

  return {
    version: 2,
    label: String(label || "Manual Snapshot").slice(0, 80),
    createdBy: String(createdBy),
    createdAt: new Date().toISOString(),
    guild: {
      id: guild.id,
      name: guild.name,
      verificationLevel: guild.verificationLevel,
      explicitContentFilter: guild.explicitContentFilter,
      defaultMessageNotifications: guild.defaultMessageNotifications,
      afkTimeout: guild.afkTimeout,
      memberCount: guild.memberCount,
    },
    roles,
    categories,
    channels,
  };
}

function initBackupModule(ctx) {
  const {
    client,
    db,
    dataDir,
    prefix,
    isOwner,
    isAdmin,
    recordSecurityLog,
    setRestoreBypass,
  } = ctx;

  const BACKUPS_DIR = path.join(dataDir, "backups");
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });

  db.exec(`
    CREATE TABLE IF NOT EXISTS server_backups (
      backup_id TEXT PRIMARY KEY,
      guild_id TEXT NOT NULL,
      label TEXT NOT NULL,
      created_by TEXT NOT NULL,
      roles_count INTEGER NOT NULL DEFAULT 0,
      categories_count INTEGER NOT NULL DEFAULT 0,
      channels_count INTEGER NOT NULL DEFAULT 0,
      snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_server_backups_guild
      ON server_backups (guild_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS backup_settings (
      guild_id TEXT PRIMARY KEY,
      auto_backup INTEGER NOT NULL DEFAULT 0,
      last_auto_at TEXT
    );
  `);

  const activeRestores = new Set();
  const pendingConfirms = new Map(); // confirmId -> { guildId, backupId, clearExisting, userId, expiresAt }

  function writeJsonMirror(guildId, backupId, snapshot) {
    try {
      const dir = path.join(BACKUPS_DIR, guildId);
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `${backupId}.json`);
      const tmp = `${file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(snapshot, null, 2), "utf8");
      fs.renameSync(tmp, file);
    } catch (err) {
      console.error("⚠️ Backup JSON mirror error:", err.message);
    }
  }

  function removeJsonMirror(guildId, backupId) {
    try {
      const file = path.join(BACKUPS_DIR, guildId, `${backupId}.json`);
      if (fs.existsSync(file)) fs.unlinkSync(file);
    } catch { }
  }

  function pruneOldBackups(guildId) {
    const rows = db
      .prepare(
        "SELECT backup_id FROM server_backups WHERE guild_id = ? ORDER BY created_at DESC",
      )
      .all(guildId);
    if (rows.length <= MAX_BACKUPS_PER_GUILD) return;
    const toDelete = rows.slice(MAX_BACKUPS_PER_GUILD);
    const delStmt = db.prepare("DELETE FROM server_backups WHERE backup_id = ?");
    for (const r of toDelete) {
      delStmt.run(r.backup_id);
      removeJsonMirror(guildId, r.backup_id);
    }
  }

  async function createBackup(guild, label = "Manual Snapshot", createdBy = "system") {
    await guild.roles.fetch().catch(() => { });
    await guild.channels.fetch().catch(() => { });

    const backupId = generateBackupId();
    const snapshot = buildGuildSnapshot(guild, label, createdBy);

    db.prepare(
      `INSERT INTO server_backups
       (backup_id, guild_id, label, created_by, roles_count, categories_count, channels_count, snapshot_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      backupId,
      guild.id,
      snapshot.label,
      snapshot.createdBy,
      snapshot.roles.length,
      snapshot.categories.length,
      snapshot.channels.length,
      JSON.stringify(snapshot),
      snapshot.createdAt,
    );

    writeJsonMirror(guild.id, backupId, snapshot);
    pruneOldBackups(guild.id);

    recordSecurityLog(
      guild.id,
      "Server Backup Created",
      { id: createdBy, username: createdBy },
      `Saved snapshot \`${backupId}\` (${snapshot.roles.length} roles, ${snapshot.categories.length} categories, ${snapshot.channels.length} channels) — "${snapshot.label}".`,
      "💾 Saved",
    );

    return {
      backup_id: backupId,
      guild_id: guild.id,
      label: snapshot.label,
      created_by: snapshot.createdBy,
      roles_count: snapshot.roles.length,
      categories_count: snapshot.categories.length,
      channels_count: snapshot.channels.length,
      created_at: snapshot.createdAt,
    };
  }

  function listBackups(guildId) {
    return db
      .prepare(
        `SELECT backup_id, guild_id, label, created_by, roles_count, categories_count, channels_count, created_at
         FROM server_backups
         WHERE guild_id = ?
         ORDER BY created_at DESC
         LIMIT 20`,
      )
      .all(guildId);
  }

  function getBackupRow(guildId, backupId) {
    let row = db
      .prepare("SELECT * FROM server_backups WHERE guild_id = ? AND backup_id = ?")
      .get(guildId, backupId);
    if (row) return row;

    // Fallback to JSON mirror on disk if DB was recreated
    try {
      const file = path.join(BACKUPS_DIR, guildId, `${backupId}.json`);
      if (fs.existsSync(file)) {
        const snapshot = JSON.parse(fs.readFileSync(file, "utf8"));
        return {
          backup_id: backupId,
          guild_id: guildId,
          label: snapshot.label || "Disk Backup",
          created_by: snapshot.createdBy || "disk",
          roles_count: snapshot.roles?.length || 0,
          categories_count: snapshot.categories?.length || 0,
          channels_count: snapshot.channels?.length || 0,
          snapshot_json: JSON.stringify(snapshot),
          created_at: snapshot.createdAt || new Date().toISOString(),
        };
      }
    } catch { }
    return null;
  }

  function deleteBackup(guildId, backupId) {
    const res = db
      .prepare("DELETE FROM server_backups WHERE guild_id = ? AND backup_id = ?")
      .run(guildId, backupId);
    removeJsonMirror(guildId, backupId);
    return res.changes > 0;
  }

  function getBackupSettings(guildId) {
    const row = db
      .prepare("SELECT * FROM backup_settings WHERE guild_id = ?")
      .get(guildId);
    return {
      autoBackup: Boolean(row?.auto_backup),
      lastAutoAt: row?.last_auto_at || null,
    };
  }

  function setAutoBackup(guildId, enabled) {
    db.prepare(
      `INSERT INTO backup_settings (guild_id, auto_backup, last_auto_at)
       VALUES (?, ?, NULL)
       ON CONFLICT(guild_id) DO UPDATE SET auto_backup = excluded.auto_backup`,
    ).run(guildId, enabled ? 1 : 0);
  }

  function resolveOverwritesForRestore(overwrites, guild, roleMap) {
    const resolved = [];
    for (const ow of overwrites || []) {
      try {
        if (ow.type === "role") {
          const targetId = ow.isEveryone
            ? guild.id
            : roleMap.get(ow.roleName.toLowerCase())?.id;
          if (!targetId) continue;
          resolved.push({
            id: targetId,
            type: OverwriteType.Role,
            allow: BigInt(ow.allow || "0"),
            deny: BigInt(ow.deny || "0"),
          });
        } else if (ow.type === "member" && /^\d{17,20}$/.test(ow.memberId || "")) {
          if (guild.members.cache.has(ow.memberId)) {
            resolved.push({
              id: ow.memberId,
              type: OverwriteType.Member,
              allow: BigInt(ow.allow || "0"),
              deny: BigInt(ow.deny || "0"),
            });
          }
        }
      } catch { }
    }
    return resolved;
  }

  async function restoreBackup(guild, backupId, options = {}) {
    const { clearExisting = false, requestedBy = "system", skipChannelId = null } = options;

    if (activeRestores.has(guild.id)) {
      throw new Error("A restore operation is already in progress for this server.");
    }

    const row = getBackupRow(guild.id, backupId);
    if (!row) {
      throw new Error(`Backup \`${backupId}\` not found for this server.`);
    }

    const snapshot = JSON.parse(row.snapshot_json);
    const botMember = guild.members.me || (await guild.members.fetchMe().catch(() => null));
    if (!botMember) throw new Error("Could not fetch bot member permissions.");

    const stats = {
      rolesCreated: 0,
      rolesExisting: 0,
      categoriesCreated: 0,
      channelsCreated: 0,
      channelsExisting: 0,
      clearedChannels: 0,
      errors: 0,
    };

    const srvLock = botLock.acquireServerLock({
      guildId: guild.id,
      scope: "global",
      botName: "antinuke-backup",
      taskName: `Restoring backup ${backupId}`,
      ttlMs: 5 * 60 * 1000,
    });
    if (!srvLock.ok) {
      throw new Error(srvLock.message);
    }

    activeRestores.add(guild.id);
    setRestoreBypass(guild.id, true);

    try {
      await guild.roles.fetch().catch(() => { });
      await guild.channels.fetch().catch(() => { });

      // 1. Optional clear of existing non-protected channels when --clear requested
      if (clearExisting) {
        for (const ch of guild.channels.cache.values()) {
          if (ch.id === skipChannelId) continue;
          if (ch.id === guild.rulesChannelId || ch.id === guild.publicUpdatesChannelId) continue;
          if (!ch.deletable) continue;
          await ch.delete("Shadow Backup Restore (--clear)").catch(() => {
            stats.errors++;
          });
          stats.clearedChannels++;
          await sleep(220);
        }
      }

      // 2. Restore Roles (skip duplicates by lowercase name)
      const roleMap = new Map();
      for (const existing of guild.roles.cache.values()) {
        roleMap.set(existing.name.toLowerCase(), existing);
      }

      // Create lowest-to-highest so hierarchy naturally builds upward
      const orderedRoles = [...(snapshot.roles || [])].reverse();
      for (const r of orderedRoles) {
        const key = r.name.toLowerCase();
        if (roleMap.has(key)) {
          stats.rolesExisting++;
          continue;
        }
        try {
          const safePerms =
            BigInt(r.permissions || "0") & botMember.permissions.bitfield;
          const created = await guild.roles.create({
            name: r.name,
            color: r.color || 0,
            hoist: Boolean(r.hoist),
            mentionable: Boolean(r.mentionable),
            permissions: safePerms,
            reason: `Server Backup Restore (${backupId})`,
          });
          roleMap.set(key, created);
          stats.rolesCreated++;
          await sleep(280);
        } catch {
          stats.errors++;
        }
      }

      // 3. Restore Categories
      const categoryMap = new Map();
      for (const ch of guild.channels.cache.values()) {
        if (ch.type === ChannelType.GuildCategory) {
          categoryMap.set(ch.name.toLowerCase(), ch);
        }
      }

      for (const cat of snapshot.categories || []) {
        const key = cat.name.toLowerCase();
        if (categoryMap.has(key)) continue;
        try {
          const created = await guild.channels.create({
            name: cat.name,
            type: ChannelType.GuildCategory,
            permissionOverwrites: resolveOverwritesForRestore(cat.overwrites, guild, roleMap),
            reason: `Server Backup Restore (${backupId})`,
          });
          categoryMap.set(key, created);
          stats.categoriesCreated++;
          await sleep(280);
        } catch {
          stats.errors++;
        }
      }

      // 4. Restore Channels
      const existingChannelKeys = new Set(
        [...guild.channels.cache.values()]
          .filter((c) => c.type !== ChannelType.GuildCategory)
          .map((c) => `${c.type}:${(c.parent?.name || "").toLowerCase()}:${c.name.toLowerCase()}`),
      );

      for (const ch of snapshot.channels || []) {
        const parentObj = ch.parentName
          ? categoryMap.get(ch.parentName.toLowerCase()) || null
          : null;
        const chKey = `${ch.type}:${(parentObj?.name || "").toLowerCase()}:${ch.name.toLowerCase()}`;
        if (existingChannelKeys.has(chKey)) {
          stats.channelsExisting++;
          continue;
        }

        try {
          // Downgrade Announcement/Forum cleanly if server lost Community feature
          let targetType = ch.type;
          const hasCommunity = guild.features?.includes("COMMUNITY");
          if (
            !hasCommunity &&
            (targetType === ChannelType.GuildAnnouncement ||
              targetType === ChannelType.GuildForum)
          ) {
            targetType = ChannelType.GuildText;
          }

          const payload = {
            name: ch.name,
            type: targetType,
            parent: parentObj?.id || null,
            permissionOverwrites: resolveOverwritesForRestore(ch.overwrites, guild, roleMap),
            reason: `Server Backup Restore (${backupId})`,
          };

          if (targetType === ChannelType.GuildText || targetType === ChannelType.GuildAnnouncement) {
            if (ch.topic) payload.topic = ch.topic.slice(0, 1024);
            payload.nsfw = Boolean(ch.nsfw);
            if (ch.rateLimitPerUser > 0) payload.rateLimitPerUser = ch.rateLimitPerUser;
          } else if (targetType === ChannelType.GuildVoice || targetType === ChannelType.GuildStageVoice) {
            if (ch.bitrate) payload.bitrate = Math.min(ch.bitrate, 96000);
            if (ch.userLimit > 0) payload.userLimit = Math.min(ch.userLimit, 99);
          }

          await guild.channels.create(payload);
          existingChannelKeys.add(chKey);
          stats.channelsCreated++;
          await sleep(320);
        } catch {
          stats.errors++;
        }
      }

      // 5. Restore Server Name if it was vandalized
      if (snapshot.guild?.name && guild.name !== snapshot.guild.name) {
        await guild.setName(snapshot.guild.name, `Backup Restore (${backupId})`).catch(() => { });
      }

      recordSecurityLog(
        guild.id,
        "Server Backup Restored",
        { id: requestedBy, username: requestedBy },
        `Restored \`${backupId}\`: +${stats.rolesCreated} roles, +${stats.categoriesCreated} categories, +${stats.channelsCreated} channels (${stats.errors} skipped).`,
        "♻️ Restored",
      );

      return stats;
    } finally {
      // Hold Anti-Nuke bypass for 3 seconds after final API call to absorb delayed audit events
      setTimeout(() => {
        setRestoreBypass(guild.id, false);
        activeRestores.delete(guild.id);
        srvLock.release();
      }, 3000);
    }
  }

  // Periodic Auto-Backup Scheduler (runs every 30 min, snapshots guilds with auto_backup=1 every 12h)
  setInterval(async () => {
    try {
      const enabledRows = db
        .prepare("SELECT guild_id, last_auto_at FROM backup_settings WHERE auto_backup = 1")
        .all();
      const now = Date.now();
      for (const row of enabledRows) {
        const lastTs = row.last_auto_at ? new Date(row.last_auto_at).getTime() : 0;
        if (now - lastTs < AUTO_BACKUP_INTERVAL_MS) continue;
        const guild = client.guilds.cache.get(row.guild_id);
        if (!guild) continue;
        await createBackup(guild, "Auto-Backup (12h)", "auto-scheduler");
        db.prepare("UPDATE backup_settings SET last_auto_at = ? WHERE guild_id = ?").run(
          new Date().toISOString(),
          row.guild_id,
        );
      }
    } catch (err) {
      console.error("⚠️ Auto-backup scheduler error:", err.message);
    }
  }, 30 * 60 * 1000);

  // ============================================================================
  // DISCORD COMMANDS (%backup ...)
  // ============================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const content = message.content.trim();
    if (!content.toLowerCase().startsWith(`${prefix}backup`)) return;

    const args = content.slice(prefix.length).trim().split(/\s+/);
    if (args[0].toLowerCase() !== "backup") return;

    const sub = (args[1] || "help").toLowerCase();
    // Viewing list/info allowed for Admins; creating/restoring/deleting/auto backups is SENSITIVE -> Whitelisted Roles & Owner ONLY!
    const requiredTier = sub === "list" || sub === "info" || sub === "help" ? "admin" : "whitelist";
    if (!(await perms.requireTierMessage(message, requiredTier, "manage server backups & restores"))) {
      return;
    }

    if (sub === "create" || sub === "save") {
      const label = args.slice(2).join(" ") || "Manual Snapshot";
      const statusMsg = await message.reply("💾 Capturing server roles, categories, channels & permissions...");
      try {
        const bkp = await createBackup(message.guild, label, message.author.tag);
        const embed = new EmbedBuilder()
          .setColor(0x00e5ff)
          .setTitle("💾 Server Backup Snapshot Saved")
          .setDescription(`Saved safely to atomic SQLite + JSON mirror.`)
          .addFields(
            { name: "Backup ID", value: `\`${bkp.backup_id}\``, inline: true },
            { name: "Label", value: bkp.label, inline: true },
            {
              name: "Captured Structure",
              value: `**${bkp.roles_count}** Roles · **${bkp.categories_count}** Categories · **${bkp.channels_count}** Channels`,
            },
            {
              name: "Instant Nuke Recovery",
              value: `Run \`%backup restore ${bkp.backup_id}\` to rebuild missing items, or \`%backup restore ${bkp.backup_id} --clear\` for a clean rebuild.`,
            },
          )
          .setTimestamp();
        return statusMsg.edit({ content: null, embeds: [embed] });
      } catch (err) {
        return statusMsg.edit(`❌ Backup failed: \`${err.message}\``);
      }
    }

    if (sub === "list") {
      const rows = listBackups(message.guild.id);
      const settings = getBackupSettings(message.guild.id);
      if (!rows.length) {
        return message.reply(
          "📭 No backups saved for this server yet. Run `%backup create` to save your first snapshot!",
        );
      }
      const lines = rows.map(
        (r, i) =>
          `**${i + 1}.** \`${r.backup_id}\` — **${r.label}**\n` +
          `└ ${r.roles_count} roles · ${r.categories_count} cats · ${r.channels_count} channels · <t:${Math.floor(new Date(r.created_at).getTime() / 1000)}:R>`,
      );
      const embed = new EmbedBuilder()
        .setColor(0x00e5ff)
        .setTitle(`💾 Server Backups (${rows.length}/${MAX_BACKUPS_PER_GUILD})`)
        .setDescription(lines.join("\n\n").slice(0, 4000))
        .setFooter({
          text: `Auto-Backup (12h): ${settings.autoBackup ? "ENABLED" : "OFF"} • Use %backup auto on`,
        });
      return message.reply({ embeds: [embed] });
    }

    if (sub === "info") {
      const backupId = args[2];
      if (!backupId) return message.reply("Usage: `%backup info <backupId>`");
      const row = getBackupRow(message.guild.id, backupId);
      if (!row) return message.reply(`❌ Backup \`${backupId}\` not found.`);
      const snap = JSON.parse(row.snapshot_json);
      const rolePreview = snap.roles.slice(0, 12).map((r) => `\`${r.name}\``).join(", ") || "None";
      const chPreview = snap.channels.slice(0, 15).map((c) => `#${c.name}`).join(", ") || "None";
      const embed = new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle(`📦 Backup Details — ${row.backup_id}`)
        .addFields(
          { name: "Label", value: row.label, inline: true },
          { name: "Created By", value: row.created_by, inline: true },
          { name: "Saved", value: `<t:${Math.floor(new Date(row.created_at).getTime() / 1000)}:F>`, inline: true },
          { name: `Roles (${snap.roles.length})`, value: rolePreview.slice(0, 1000) },
          { name: `Channels (${snap.channels.length})`, value: chPreview.slice(0, 1000) },
        );
      return message.reply({ embeds: [embed] });
    }

    if (sub === "delete" || sub === "del") {
      if (!isOwner(message.guild, message.author.id)) {
        return message.reply("❌ Only the **Server Owner** can delete backups.");
      }
      const backupId = args[2];
      if (!backupId) return message.reply("Usage: `%backup delete <backupId>`");
      const deleted = deleteBackup(message.guild.id, backupId);
      return message.reply(
        deleted
          ? `🗑️ Deleted backup \`${backupId}\`.`
          : `❌ Backup \`${backupId}\` was not found.`,
      );
    }

    if (sub === "auto") {
      const mode = (args[2] || "").toLowerCase();
      if (!["on", "off"].includes(mode)) {
        const s = getBackupSettings(message.guild.id);
        return message.reply(
          `⚙️ Auto-Backup (every 12h) is currently **${s.autoBackup ? "ON" : "OFF"}**.\nUsage: \`%backup auto on\` or \`%backup auto off\``,
        );
      }
      setAutoBackup(message.guild.id, mode === "on");
      return message.reply(
        `✅ 12-hour Automatic Server Backups are now **${mode.toUpperCase()}**.`,
      );
    }

    if (sub === "restore") {
      if (!isOwner(message.guild, message.author.id)) {
        return message.reply("❌ Only the **Server Owner** can restore a server backup.");
      }
      const backupId = args[2];
      if (!backupId) return message.reply("Usage: `%backup restore <backupId> [--clear]`");
      const clearExisting = args.includes("--clear");
      const row = getBackupRow(message.guild.id, backupId);
      if (!row) return message.reply(`❌ Backup \`${backupId}\` not found.`);

      const confirmId = crypto.randomBytes(6).toString("hex");
      pendingConfirms.set(confirmId, {
        guildId: message.guild.id,
        backupId,
        clearExisting,
        userId: message.author.id,
        channelId: message.channel.id,
        expiresAt: Date.now() + 60_000,
      });

      const embed = new EmbedBuilder()
        .setColor(clearExisting ? 0xff1e4b : 0xfacc15)
        .setTitle("⚠️ Confirm Server Backup Restore")
        .setDescription(
          `You are about to restore **${row.label}** (\`${backupId}\`).\n\n` +
            `• **Mode:** ${
              clearExisting
                ? "🔴 **FULL REBUILD (`--clear`)** — Deletes existing channels (except this one) and recreates everything from the snapshot."
                : "🟢 **SAFE RECOVERY** — Keeps existing channels/roles and recreates any deleted/missing ones."
            }\n` +
            `• **Snapshot:** ${row.roles_count} roles · ${row.categories_count} categories · ${row.channels_count} channels\n` +
            `• Anti-Nuke shield will temporarily pause during restoration and re-arm automatically.`,
        )
        .setFooter({ text: "Confirmation expires in 60 seconds" });

      const btnRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`bkp_confirm:${confirmId}`)
          .setLabel(clearExisting ? "Confirm Full Rebuild" : "Confirm Safe Restore")
          .setStyle(clearExisting ? ButtonStyle.Danger : ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`bkp_cancel:${confirmId}`)
          .setLabel("Cancel")
          .setStyle(ButtonStyle.Secondary),
      );

      return message.reply({ embeds: [embed], components: [btnRow] });
    }

    const helpEmbed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setTitle("💾 Server Backup & Nuke Recovery Commands")
      .setDescription(
        [
          "`%backup create [label]` — Snapshot roles, categories, channels & permissions",
          "`%backup list` — List all saved server snapshots",
          "`%backup info <backupId>` — Inspect snapshot contents",
          "`%backup restore <backupId>` — Safely rebuild missing channels/roles",
          "`%backup restore <backupId> --clear` — Full clean rebuild from snapshot",
          "`%backup delete <backupId>` — Delete a snapshot (Owner only)",
          "`%backup auto <on|off>` — Toggle automatic 12-hour scheduled backups",
        ].join("\n"),
      );
    return message.reply({ embeds: [helpEmbed] });
  });

  // Restore confirmation buttons
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton()) return;
    if (!interaction.customId.startsWith("bkp_")) return;

    const [action, confirmId] = interaction.customId.split(":");
    const pending = pendingConfirms.get(confirmId);
    if (!pending || Date.now() > pending.expiresAt) {
      pendingConfirms.delete(confirmId);
      return interaction.reply({ content: "⏱️ This backup confirmation has expired.", ephemeral: true });
    }
    if (interaction.user.id !== pending.userId) {
      return interaction.reply({ content: "❌ Only the command initiator can confirm this restore.", ephemeral: true });
    }

    pendingConfirms.delete(confirmId);

    if (action === "bkp_cancel") {
      return interaction.update({
        content: "❎ Backup restoration cancelled.",
        embeds: [],
        components: [],
      });
    }

    await interaction.update({
      content: "♻️ **Restoring server structure...** Please wait (rate-limited safely to prevent API bans).",
      embeds: [],
      components: [],
    });

    try {
      const stats = await restoreBackup(interaction.guild, pending.backupId, {
        clearExisting: pending.clearExisting,
        requestedBy: interaction.user.tag,
        skipChannelId: pending.channelId,
      });

      const doneEmbed = new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle("✅ Server Backup Restored Successfully")
        .addFields(
          { name: "Roles Restored", value: `+${stats.rolesCreated} created (${stats.rolesExisting} kept)`, inline: true },
          { name: "Categories", value: `+${stats.categoriesCreated} created`, inline: true },
          { name: "Channels", value: `+${stats.channelsCreated} created (${stats.channelsExisting} kept)`, inline: true },
          { name: "Cleared / Skipped", value: `${stats.clearedChannels} cleared · ${stats.errors} skipped`, inline: true },
        )
        .setTimestamp();

      await interaction.followUp({ embeds: [doneEmbed] }).catch(() => { });
    } catch (err) {
      await interaction.followUp({ content: `❌ Restore failed: \`${err.message}\`` }).catch(() => { });
    }
  });

  return {
    createBackup,
    listBackups,
    deleteBackup,
    restoreBackup,
    getBackupSettings,
    setAutoBackup,
  };
}

module.exports = { initBackupModule };
