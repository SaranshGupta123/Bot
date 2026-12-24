const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  OverwriteType,
  PermissionsBitField,
  Events,
} = require("discord.js");
const botLock = require("./botLock");
const perms = require("./permissions");

function initTempVcModule(ctx) {
  const { client, db, prefix, isAdmin } = ctx;

  db.exec(`
    CREATE TABLE IF NOT EXISTS tempvc_config (
      guild_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0,
      creator_channel_id TEXT,
      category_id TEXT,
      default_name_tpl TEXT NOT NULL DEFAULT '🔊 {user}''s VC',
      default_user_limit INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS tempvc_channels (
      channel_id TEXT PRIMARY KEY,
      guild_id TEXT NOT NULL,
      owner_id TEXT NOT NULL,
      locked INTEGER NOT NULL DEFAULT 0,
      hidden INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);

  function getConfig(guildId) {
    let row = db.prepare("SELECT * FROM tempvc_config WHERE guild_id = ?").get(guildId);
    if (!row) {
      db.prepare("INSERT INTO tempvc_config (guild_id) VALUES (?)").run(guildId);
      row = db.prepare("SELECT * FROM tempvc_config WHERE guild_id = ?").get(guildId);
    }
    return row;
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = {
      enabled: patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : cur.enabled,
      creator_channel_id:
        patch.creatorChannelId !== undefined ? patch.creatorChannelId || null : cur.creator_channel_id,
      category_id: patch.categoryId !== undefined ? patch.categoryId || null : cur.category_id,
      default_name_tpl:
        patch.defaultNameTpl !== undefined
          ? String(patch.defaultNameTpl || "🔊 {user}'s VC").slice(0, 64)
          : cur.default_name_tpl,
      default_user_limit:
        patch.defaultUserLimit !== undefined
          ? Math.max(0, Math.min(99, Number(patch.defaultUserLimit) || 0))
          : cur.default_user_limit,
    };
    db.prepare(
      `UPDATE tempvc_config
       SET enabled = ?, creator_channel_id = ?, category_id = ?, default_name_tpl = ?, default_user_limit = ?
       WHERE guild_id = ?`,
    ).run(
      next.enabled,
      next.creator_channel_id,
      next.category_id,
      next.default_name_tpl,
      next.default_user_limit,
      guildId,
    );
    return getConfig(guildId);
  }

  function buildControlPanelMessage(guildName) {
    const embed = new EmbedBuilder()
      .setColor(0xa855f7)
      .setTitle("🎙️ VC Master — Temporary Voice Control Panel")
      .setDescription(
        "Use the buttons below while inside your temporary voice room:\n\n" +
          "✏️ **Rename** — Change your room name\n" +
          "🔒 **Lock / Unlock** — Block or allow new members from joining\n" +
          "👁️ **Hide / Show** — Toggle room visibility for `@everyone`\n" +
          "👥 **User Limit** — Set max members (`0` = unlimited)\n" +
          "👢 **Kick** — Disconnect a user from your room\n" +
          "👑 **Transfer / Claim** — Pass ownership or claim if owner left",
      )
      .setFooter({ text: `${guildName} • Temp VCs auto-delete when empty` });

    const row1 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("tvc_rename").setLabel("Rename").setEmoji("✏️").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("tvc_lock").setLabel("Lock / Unlock").setEmoji("🔒").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("tvc_hide").setLabel("Hide / Show").setEmoji("👁️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("tvc_limit").setLabel("User Limit").setEmoji("👥").setStyle(ButtonStyle.Primary),
    );

    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("tvc_kick").setLabel("Kick User").setEmoji("👢").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("tvc_transfer").setLabel("Transfer Owner").setEmoji("👑").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("tvc_claim").setLabel("Claim Room").setEmoji("✋").setStyle(ButtonStyle.Secondary),
    );

    return { embeds: [embed], components: [row1, row2] };
  }

  async function autoSetupTempVc(guild, existingCategoryId = null) {
    const botMe = guild.members.me || (await guild.members.fetchMe().catch(() => null));
    if (botMe) {
      const missing = [];
      if (!botMe.permissions.has(PermissionsBitField.Flags.ManageChannels)) missing.push("Manage Channels");
      if (!botMe.permissions.has(PermissionsBitField.Flags.MoveMembers)) missing.push("Move Members");
      if (!botMe.permissions.has(PermissionsBitField.Flags.ViewChannel)) missing.push("View Channels");
      if (!botMe.permissions.has(PermissionsBitField.Flags.Connect)) missing.push("Connect");
      if (missing.length) {
        throw new Error(`Bot is missing required server permission(s): ${missing.join(", ")}`);
      }
    }

    let category = existingCategoryId
      ? guild.channels.cache.get(existingCategoryId) || (await guild.channels.fetch(existingCategoryId).catch(() => null))
      : null;
    if (!category || category.type !== ChannelType.GuildCategory) {
      category = await guild.channels.create({
        name: "🎙️ Temp Voice Rooms",
        type: ChannelType.GuildCategory,
        reason: "VC Master Auto-Setup",
      });
    }

    const creatorVc = await guild.channels.create({
      name: "➕ Create VC",
      type: ChannelType.GuildVoice,
      parent: category.id,
      userLimit: 0, // Unlimited so simultaneous joins never get blocked
      reason: "VC Master Join-to-Create Channel",
    });

    const controlText = await guild.channels.create({
      name: "🎛️-vc-controls",
      type: ChannelType.GuildText,
      parent: category.id,
      topic: "Control your temporary voice room using the buttons below!",
      reason: "VC Master Control Panel Channel",
    });

    await controlText.send(buildControlPanelMessage(guild.name)).catch(() => { });

    return saveConfig(guild.id, {
      enabled: true,
      creatorChannelId: creatorVc.id,
      categoryId: category.id,
    });
  }

  // Delete empty temp VCs cleanly (with 2s grace delay)
  function scheduleCleanupIfEmpty(channel) {
    if (!channel) return;
    const row = db.prepare("SELECT * FROM tempvc_channels WHERE channel_id = ?").get(channel.id);
    if (!row) return;
    if (channel.members && channel.members.size > 0) return;

    setTimeout(async () => {
      try {
        const fresh =
          channel.guild.channels.cache.get(channel.id) ||
          (await channel.guild.channels.fetch(channel.id).catch(() => null));
        if (!fresh) {
          db.prepare("DELETE FROM tempvc_channels WHERE channel_id = ?").run(channel.id);
          return;
        }
        if (fresh.members.size === 0) {
          await fresh.delete("VC Master: temporary voice room empty").catch(() => { });
          db.prepare("DELETE FROM tempvc_channels WHERE channel_id = ?").run(channel.id);
        }
      } catch { }
    }, 2000);
  }

  // Startup orphan cleanup so empty temp VCs from before a restart don't linger
  client.once(Events.ClientReady, async () => {
    const rows = db.prepare("SELECT * FROM tempvc_channels").all();
    for (const r of rows) {
      const guild = client.guilds.cache.get(r.guild_id);
      if (!guild) continue;
      const ch =
        guild.channels.cache.get(r.channel_id) ||
        (await guild.channels.fetch(r.channel_id).catch(() => null));
      if (!ch) {
        db.prepare("DELETE FROM tempvc_channels WHERE channel_id = ?").run(r.channel_id);
      } else if (ch.members.size === 0) {
        ch.delete("VC Master: startup orphan cleanup").catch(() => { });
        db.prepare("DELETE FROM tempvc_channels WHERE channel_id = ?").run(r.channel_id);
      }
    }
  });

  // Guard against duplicate creations if Discord fires rapid voice events
  const creatingForUser = new Set();

  // ============================================================================
  // VOICE STATE HANDLER (Join-to-Create + Auto-Delete)
  // ============================================================================
  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    try {
      const guild = newState.guild || oldState.guild;
      if (!guild) return;

      // 1. Check if old channel was a temp VC that became empty
      if (oldState.channelId && oldState.channelId !== newState.channelId) {
        const oldCh =
          oldState.channel ||
          guild.channels.cache.get(oldState.channelId) ||
          (await guild.channels.fetch(oldState.channelId).catch(() => null));
        scheduleCleanupIfEmpty(oldCh);
      }

      // 2. Check if user joined the Join-to-Create hub channel
      if (!newState.channelId || oldState.channelId === newState.channelId) return;

      const cfg = getConfig(guild.id);
      if (!cfg.enabled || !cfg.creator_channel_id || cfg.creator_channel_id !== newState.channelId) return;

      // Only skip if a global lock (like Backup Restore or Lockdown) is active
      const conflict = botLock.checkConflict(guild.id, "tempvc", "antinuke-tempvc");
      if (conflict) {
        console.warn(`⏳ [TempVC] Skipped room create in ${guild.name}: locked by ${conflict.bot_name}`);
        return;
      }

      const member = newState.member || (await guild.members.fetch(newState.id).catch(() => null));
      if (!member || member.user.bot) return;

      const userKey = `${guild.id}:${member.id}`;
      if (creatingForUser.has(userKey)) return;
      creatingForUser.add(userKey);

      try {
        const botMe = guild.members.me || (await guild.members.fetchMe().catch(() => null));
        const hasAdmin = Boolean(botMe?.permissions.has(PermissionsBitField.Flags.Administrator));
        if (
          botMe &&
          (!botMe.permissions.has(PermissionsBitField.Flags.ManageChannels) ||
            !botMe.permissions.has(PermissionsBitField.Flags.MoveMembers))
        ) {
          console.error(
            `❌ [TempVC] Missing ManageChannels or MoveMembers permission in ${guild.name} (${guild.id}).`,
          );
          return;
        }

        const roomName = (cfg.default_name_tpl || "🔊 {user}'s VC")
          .replace(/\{user\}/gi, member.displayName || member.user.username)
          .slice(0, 90);

        const cachedCat = cfg.category_id
          ? guild.channels.cache.get(cfg.category_id) ||
            (await guild.channels.fetch(cfg.category_id).catch(() => null))
          : null;
        const parentId =
          cachedCat?.type === ChannelType.GuildCategory
            ? cachedCat.id
            : newState.channel?.parentId || null;

        // Build safe permission overwrites so non-Admin bots never hit 50013 Missing Permissions
        const ownerAllow = [
          PermissionsBitField.Flags.Connect,
          PermissionsBitField.Flags.Speak,
          PermissionsBitField.Flags.ViewChannel,
        ];
        if (hasAdmin || botMe?.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
          ownerAllow.push(PermissionsBitField.Flags.ManageChannels);
        }
        if (hasAdmin || botMe?.permissions.has(PermissionsBitField.Flags.MoveMembers)) {
          ownerAllow.push(PermissionsBitField.Flags.MoveMembers);
        }

        const baseOptions = {
          name: roomName,
          type: ChannelType.GuildVoice,
          parent: parentId,
          userLimit: cfg.default_user_limit || 0,
          reason: `VC Master temp room for ${member.user.tag}`,
        };

        let tempChannel;
        try {
          tempChannel = await guild.channels.create({
            ...baseOptions,
            permissionOverwrites: [
              { id: member.id, type: OverwriteType.Member, allow: ownerAllow },
              {
                id: client.user.id,
                type: OverwriteType.Member,
                allow: [
                  PermissionsBitField.Flags.ViewChannel,
                  PermissionsBitField.Flags.Connect,
                  PermissionsBitField.Flags.ManageChannels,
                  PermissionsBitField.Flags.MoveMembers,
                ],
              },
            ],
          });
        } catch (owErr) {
          console.warn(
            `⚠️ [TempVC] Retrying channel create without custom overwrites in ${guild.name}: ${owErr.message}`,
          );
          tempChannel = await guild.channels.create(baseOptions);
        }

        db.prepare(
          "INSERT INTO tempvc_channels (channel_id, guild_id, owner_id, locked, hidden, created_at) VALUES (?, ?, ?, 0, 0, ?)",
        ).run(tempChannel.id, guild.id, member.id, new Date().toISOString());

        // Move creator into their new temp VC (with 1 quick retry if voice state was settling)
        let moved = false;
        for (let attempt = 1; attempt <= 2; attempt++) {
          try {
            const freshVoice = guild.voiceStates.cache.get(member.id);
            if (!freshVoice?.channelId) break; // User disconnected intentionally
            await freshVoice.setChannel(tempChannel, "VC Master: moved creator to temp VC");
            moved = true;
            break;
          } catch (moveErr) {
            console.error(`❌ [TempVC] Move attempt ${attempt} failed in ${guild.name}: ${moveErr.message}`);
            if (attempt === 1) await new Promise((r) => setTimeout(r, 250));
          }
        }

        if (!moved) {
          await tempChannel.delete("VC Master: could not move creator").catch(() => { });
          db.prepare("DELETE FROM tempvc_channels WHERE channel_id = ?").run(tempChannel.id);
          return;
        }

        // Also drop the interactive panel inside the Voice Channel's built-in text chat!
        if (tempChannel.isTextBased?.()) {
          await tempChannel.send(buildControlPanelMessage(guild.name)).catch(() => { });
        }
      } finally {
        setTimeout(() => creatingForUser.delete(userKey), 1500);
      }
    } catch (err) {
      console.error("❌ TempVC VoiceStateUpdate error:", err.message);
    }
  });

  // ============================================================================
  // INTERACTIVE CONTROL PANEL HANDLERS
  // ============================================================================
  function getActiveOwnedTempVc(interaction, allowClaim = false) {
    const vc =
      interaction.guild?.voiceStates?.cache.get(interaction.user.id)?.channel ||
      interaction.member?.voice?.channel;
    if (!vc) {
      return { error: "❌ Join your temporary voice channel first to use VC Master controls." };
    }
    const row = db.prepare("SELECT * FROM tempvc_channels WHERE channel_id = ?").get(vc.id);
    if (!row) {
      return { error: "❌ You are not currently inside a **VC Master** temporary voice channel." };
    }
    if (!allowClaim && row.owner_id !== interaction.user.id && !isAdmin(interaction.member, interaction.user.id)) {
      return { error: `❌ Only the room owner (<@${row.owner_id}>) can control this VC.` };
    }
    return { vc, row };
  }

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isButton() && interaction.customId.startsWith("tvc_")) {
        const op = interaction.customId;

        if (op === "tvc_claim") {
          const { vc, row, error } = getActiveOwnedTempVc(interaction, true);
          if (error) return interaction.reply({ content: error, ephemeral: true });
          if (row.owner_id === interaction.user.id) {
            return interaction.reply({ content: "✅ You already own this voice room!", ephemeral: true });
          }
          if (vc.members.has(row.owner_id)) {
            return interaction.reply({
              content: `❌ The current owner (<@${row.owner_id}>) is still in the voice channel.`,
              ephemeral: true,
            });
          }
          db.prepare("UPDATE tempvc_channels SET owner_id = ? WHERE channel_id = ?").run(interaction.user.id, vc.id);
          await vc.permissionOverwrites.edit(interaction.user.id, {
            ManageChannels: true,
            MoveMembers: true,
            Connect: true,
            ViewChannel: true,
          }).catch(() => { });
          return interaction.reply({ content: `👑 **${interaction.user}** has claimed ownership of **${vc.name}**!`, ephemeral: true });
        }

        const { vc, row, error } = getActiveOwnedTempVc(interaction, false);
        if (error) return interaction.reply({ content: error, ephemeral: true });

        if (op === "tvc_lock") {
          const nextLocked = row.locked ? 0 : 1;
          await vc.permissionOverwrites.edit(interaction.guild.id, { Connect: nextLocked ? false : null });
          db.prepare("UPDATE tempvc_channels SET locked = ? WHERE channel_id = ?").run(nextLocked, vc.id);
          return interaction.reply({
            content: nextLocked ? "🔒 Your VC is now **LOCKED**." : "🔓 Your VC is now **UNLOCKED**.",
            ephemeral: true,
          });
        }

        if (op === "tvc_hide") {
          const nextHidden = row.hidden ? 0 : 1;
          await vc.permissionOverwrites.edit(interaction.guild.id, { ViewChannel: nextHidden ? false : null });
          db.prepare("UPDATE tempvc_channels SET hidden = ? WHERE channel_id = ?").run(nextHidden, vc.id);
          return interaction.reply({
            content: nextHidden ? "👁️ Your VC is now **HIDDEN** from `@everyone`." : "👁️ Your VC is now **VISIBLE**.",
            ephemeral: true,
          });
        }

        if (op === "tvc_rename") {
          const modal = new ModalBuilder().setCustomId("tvc_modal_rename").setTitle("Rename Voice Room");
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("new_name")
                .setLabel("New Room Name (1–80 chars)")
                .setValue(vc.name.slice(0, 80))
                .setStyle(TextInputStyle.Short)
                .setRequired(true),
            ),
          );
          return interaction.showModal(modal);
        }

        if (op === "tvc_limit") {
          const modal = new ModalBuilder().setCustomId("tvc_modal_limit").setTitle("Set User Limit");
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("new_limit")
                .setLabel("Max Users (0 = unlimited, max 99)")
                .setPlaceholder("e.g. 5")
                .setStyle(TextInputStyle.Short)
                .setRequired(true),
            ),
          );
          return interaction.showModal(modal);
        }

        if (op === "tvc_kick") {
          const modal = new ModalBuilder().setCustomId("tvc_modal_kick").setTitle("Kick User from Voice Room");
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("target_id")
                .setLabel("User ID to Disconnect & Block")
                .setPlaceholder("17–20 digit Discord User ID")
                .setStyle(TextInputStyle.Short)
                .setRequired(true),
            ),
          );
          return interaction.showModal(modal);
        }

        if (op === "tvc_transfer") {
          const modal = new ModalBuilder().setCustomId("tvc_modal_transfer").setTitle("Transfer VC Ownership");
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("target_id")
                .setLabel("New Owner User ID (must be in VC)")
                .setPlaceholder("17–20 digit Discord User ID")
                .setStyle(TextInputStyle.Short)
                .setRequired(true),
            ),
          );
          return interaction.showModal(modal);
        }
      }

      if (interaction.isModalSubmit() && interaction.customId.startsWith("tvc_modal_")) {
        const { vc, error } = getActiveOwnedTempVc(interaction, false);
        if (error) return interaction.reply({ content: error, ephemeral: true });

        if (interaction.customId === "tvc_modal_rename") {
          const newName = interaction.fields.getTextInputValue("new_name").trim().slice(0, 80);
          if (!newName) return interaction.reply({ content: "❌ Name cannot be empty.", ephemeral: true });
          await vc.setName(newName);
          return interaction.reply({ content: `✏️ Renamed your VC to **${newName}**.`, ephemeral: true });
        }

        if (interaction.customId === "tvc_modal_limit") {
          const num = parseInt(interaction.fields.getTextInputValue("new_limit"), 10);
          if (Number.isNaN(num) || num < 0 || num > 99) {
            return interaction.reply({ content: "❌ Enter a valid number between `0` and `99`.", ephemeral: true });
          }
          await vc.setUserLimit(num);
          return interaction.reply({
            content: num === 0 ? "👥 Removed user limit (unlimited)." : `👥 Set VC user limit to **${num}**.`,
            ephemeral: true,
          });
        }

        if (interaction.customId === "tvc_modal_kick") {
          const uid = interaction.fields.getTextInputValue("target_id").replace(/\D/g, "");
          if (!/^\d{17,20}$/.test(uid)) return interaction.reply({ content: "❌ Invalid User ID.", ephemeral: true });
          if (uid === interaction.user.id) return interaction.reply({ content: "❌ You can't kick yourself.", ephemeral: true });
          const targetMember = vc.members.get(uid);
          await vc.permissionOverwrites.edit(uid, { Connect: false }).catch(() => { });
          if (targetMember) await targetMember.voice.disconnect("Kicked by Temp VC owner").catch(() => { });
          return interaction.reply({ content: `👢 Disconnected & blocked <@${uid}> from your VC.`, ephemeral: true });
        }

        if (interaction.customId === "tvc_modal_transfer") {
          const uid = interaction.fields.getTextInputValue("target_id").replace(/\D/g, "");
          if (!/^\d{17,20}$/.test(uid) || !vc.members.has(uid)) {
            return interaction.reply({ content: "❌ Target user must be inside your voice channel.", ephemeral: true });
          }
          db.prepare("UPDATE tempvc_channels SET owner_id = ? WHERE channel_id = ?").run(uid, vc.id);
          await vc.permissionOverwrites.edit(uid, {
            ManageChannels: true,
            MoveMembers: true,
            Connect: true,
            ViewChannel: true,
          }).catch(() => { });
          return interaction.reply({ content: `👑 Transferred VC ownership to <@${uid}>.`, ephemeral: true });
        }
      }
    } catch (err) {
      console.error("❌ TempVC interaction error:", err.message);
      if (interaction.isRepliable() && !interaction.replied) {
        interaction.reply({ content: `❌ Error: ${err.message}`, ephemeral: true }).catch(() => { });
      }
    }
  });

  // ============================================================================
  // DISCORD COMMANDS (%vc ...)
  // ============================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const content = message.content.trim();
    if (!content.toLowerCase().startsWith(`${prefix}vc`)) return;
    const args = content.slice(prefix.length).trim().split(/\s+/);
    if (args[0].toLowerCase() !== "vc") return;

    if (!(await perms.requireTierMessage(message, "admin", "configure VC Master"))) return;

    const sub = (args[1] || "help").toLowerCase();

    if (sub === "setup") {
      try {
        const catId = args[2] && /^\d{17,20}$/.test(args[2]) ? args[2] : null;
        const cfg = await autoSetupTempVc(message.guild, catId);
        return message.reply(
          `✅ **VC Master Initialized!**\n` +
            `• Join-to-Create Channel: <#${cfg.creator_channel_id}>\n` +
            `• Category: <#${cfg.category_id}>\n` +
            `• Members who join **➕ Create VC** automatically get their own room + control panel!`,
        );
      } catch (err) {
        console.error("❌ %vc setup failed:", err.message);
        return message.reply(`❌ **VC Setup failed:** ${err.message}`);
      }
    }

    if (sub === "set") {
      const rawArg = (args[2] || "").toLowerCase();
      const chId =
        rawArg === "here"
          ? message.guild.voiceStates.cache.get(message.author.id)?.channelId ||
            message.member?.voice?.channelId ||
            ""
          : String(message.mentions.channels.first()?.id || args[2] || "").replace(/\D/g, "");
      if (!/^\d{17,20}$/.test(chId)) {
        return message.reply("Usage: `%vc set <voiceChannelId>` or join a voice channel and run `%vc set here`.");
      }
      const ch =
        message.guild.channels.cache.get(chId) ||
        (await message.guild.channels.fetch(chId).catch(() => null));
      if (!ch || ch.type !== ChannelType.GuildVoice) {
        return message.reply("❌ That channel is not a standard Voice Channel.");
      }
      const cfg = saveConfig(message.guild.id, {
        enabled: true,
        creatorChannelId: ch.id,
        categoryId: ch.parentId || null,
      });
      return message.reply(
        `✅ Bound <#${cfg.creator_channel_id}> as your **Join-to-Create VC Hub** and enabled VC Master!`,
      );
    }

    if (sub === "enable" || sub === "on") {
      const cur = getConfig(message.guild.id);
      if (!cur.creator_channel_id) {
        return message.reply("⚠️ No Join-to-Create channel is configured yet. Run `%vc setup` first!");
      }
      saveConfig(message.guild.id, { enabled: true });
      return message.reply(`🟢 VC Master Join-to-Create is now **ENABLED** on <#${cur.creator_channel_id}>.`);
    }

    if (sub === "panel") {
      try {
        const target = message.mentions.channels.first() || message.channel;
        await target.send(buildControlPanelMessage(message.guild.name));
        return message.reply(`✅ Posted VC Master control panel in ${target}.`);
      } catch (err) {
        return message.reply(`❌ Failed to post panel: ${err.message}`);
      }
    }

    if (sub === "disable" || sub === "off") {
      saveConfig(message.guild.id, { enabled: false });
      return message.reply("🔴 VC Master Join-to-Create has been **disabled**.");
    }

    if (sub === "status") {
      const cfg = getConfig(message.guild.id);
      const hubCh = cfg.creator_channel_id
        ? message.guild.channels.cache.get(cfg.creator_channel_id) ||
          (await message.guild.channels.fetch(cfg.creator_channel_id).catch(() => null))
        : null;
      const botMe = message.guild.members.me || (await message.guild.members.fetchMe().catch(() => null));
      const hasManage = Boolean(botMe?.permissions.has(PermissionsBitField.Flags.ManageChannels));
      const hasMove = Boolean(botMe?.permissions.has(PermissionsBitField.Flags.MoveMembers));
      const activeCount = db
        .prepare("SELECT COUNT(*) AS n FROM tempvc_channels WHERE guild_id = ?")
        .get(message.guild.id).n;
      return message.reply(
        `🎙️ **VC Master Diagnostics**\n` +
          `• Enabled: **${cfg.enabled ? "🟢 ON" : "🔴 OFF"}**\n` +
          `• Hub Channel: ${hubCh ? `<#${hubCh.id}> (✅ Exists)` : cfg.creator_channel_id ? `⚠️ Missing/Deleted — run \`%vc setup\`` : "Not configured — run `%vc setup`"}\n` +
          `• Bot Perms: Manage Channels ${hasManage ? "✅" : "❌ MISSING"} · Move Members ${hasMove ? "✅" : "❌ MISSING"}\n` +
          `• Active Temp VCs: **${activeCount}**`,
      );
    }

    const embed = new EmbedBuilder()
      .setColor(0xa855f7)
      .setTitle("🎙️ VC Master Commands")
      .setDescription(
        [
          "`%vc setup [categoryId]` — Auto-create `➕ Create VC` hub + `#vc-controls` panel",
          "`%vc set <voiceChannelId>` — Use an existing voice channel as the Join-to-Create hub",
          "`%vc enable` / `%vc disable` — Turn Join-to-Create VC on or off",
          "`%vc panel [#channel]` — Post the interactive VC control panel",
          "`%vc status` — Check VC hub health, bot permissions & active temp rooms",
        ].join("\n"),
      );
    return message.reply({ embeds: [embed] });
  });

  function getOverview(guildId) {
    const config = getConfig(guildId);
    const activeRooms = db
      .prepare("SELECT * FROM tempvc_channels WHERE guild_id = ? ORDER BY created_at DESC")
      .all(guildId);
    return { config, activeRooms };
  }

  return { getConfig, saveConfig, autoSetupTempVc, getOverview };
}

module.exports = { initTempVcModule };
