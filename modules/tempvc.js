const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionsBitField,
  Events,
} = require("discord.js");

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
    let category = existingCategoryId ? guild.channels.cache.get(existingCategoryId) : null;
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
      userLimit: 1,
      reason: "VC Master Join-to-Create Channel",
    });

    const controlText = await guild.channels.create({
      name: "🎛️-vc-controls",
      type: ChannelType.GuildText,
      parent: category.id,
      topic: "Control your temporary voice room using the buttons below!",
      reason: "VC Master Control Panel Channel",
    });

    await controlText.send(buildControlPanelMessage(guild.name));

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
    if (channel.members.size > 0) return;

    setTimeout(async () => {
      try {
        const fresh = channel.guild.channels.cache.get(channel.id);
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
  client.once(Events.ClientReady, () => {
    const rows = db.prepare("SELECT * FROM tempvc_channels").all();
    for (const r of rows) {
      const guild = client.guilds.cache.get(r.guild_id);
      const ch = guild?.channels.cache.get(r.channel_id);
      if (!ch) {
        db.prepare("DELETE FROM tempvc_channels WHERE channel_id = ?").run(r.channel_id);
      } else if (ch.members.size === 0) {
        ch.delete("VC Master: startup orphan cleanup").catch(() => { });
        db.prepare("DELETE FROM tempvc_channels WHERE channel_id = ?").run(r.channel_id);
      }
    }
  });

  // ============================================================================
  // VOICE STATE HANDLER (Join-to-Create + Auto-Delete)
  // ============================================================================
  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    try {
      const guild = newState.guild || oldState.guild;
      if (!guild) return;

      // 1. Check if old channel was a temp VC that became empty
      if (oldState.channelId && oldState.channelId !== newState.channelId) {
        scheduleCleanupIfEmpty(oldState.channel);
      }

      // 2. Check if user joined the Join-to-Create hub channel
      if (!newState.channelId || oldState.channelId === newState.channelId) return;
      const member = newState.member;
      if (!member || member.user.bot) return;

      const cfg = getConfig(guild.id);
      if (!cfg.enabled || cfg.creator_channel_id !== newState.channelId) return;

      const roomName = (cfg.default_name_tpl || "🔊 {user}'s VC")
        .replace(/\{user\}/gi, member.displayName)
        .slice(0, 90);

      const parentId =
        cfg.category_id && guild.channels.cache.get(cfg.category_id)?.type === ChannelType.GuildCategory
          ? cfg.category_id
          : newState.channel?.parentId || null;

      const tempChannel = await guild.channels.create({
        name: roomName,
        type: ChannelType.GuildVoice,
        parent: parentId,
        userLimit: cfg.default_user_limit || 0,
        permissionOverwrites: [
          {
            id: member.id,
            allow: [
              PermissionsBitField.Flags.ManageChannels,
              PermissionsBitField.Flags.MoveMembers,
              PermissionsBitField.Flags.Connect,
              PermissionsBitField.Flags.Speak,
              PermissionsBitField.Flags.ViewChannel,
            ],
          },
          {
            id: client.user.id,
            allow: [
              PermissionsBitField.Flags.ManageChannels,
              PermissionsBitField.Flags.MoveMembers,
              PermissionsBitField.Flags.Connect,
              PermissionsBitField.Flags.ViewChannel,
            ],
          },
        ],
        reason: `VC Master temp room for ${member.user.tag}`,
      });

      db.prepare(
        "INSERT INTO tempvc_channels (channel_id, guild_id, owner_id, locked, hidden, created_at) VALUES (?, ?, ?, 0, 0, ?)",
      ).run(tempChannel.id, guild.id, member.id, new Date().toISOString());

      await member.voice.setChannel(tempChannel).catch(async () => {
        // User disconnected before move finished -> clean up immediately
        await tempChannel.delete("VC Master: creator disconnected early").catch(() => { });
        db.prepare("DELETE FROM tempvc_channels WHERE channel_id = ?").run(tempChannel.id);
      });

      // Also drop the interactive panel inside the Voice Channel's built-in text chat!
      if (tempChannel.isTextBased?.()) {
        await tempChannel.send(buildControlPanelMessage(guild.name)).catch(() => { });
      }
    } catch (err) {
      console.error("❌ TempVC VoiceStateUpdate error:", err.message);
    }
  });

  // ============================================================================
  // INTERACTIVE CONTROL PANEL HANDLERS
  // ============================================================================
  function getActiveOwnedTempVc(interaction, allowClaim = false) {
    const vc = interaction.member?.voice?.channel;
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

    if (!isAdmin(message.member, message.author.id)) {
      return message.reply("❌ Administrator permission required to configure VC Master.");
    }

    const sub = (args[1] || "help").toLowerCase();

    if (sub === "setup") {
      const catId = args[2] && /^\d{17,20}$/.test(args[2]) ? args[2] : null;
      const cfg = await autoSetupTempVc(message.guild, catId);
      return message.reply(
        `✅ **VC Master Initialized!**\n` +
          `• Join-to-Create Channel: <#${cfg.creator_channel_id}>\n` +
          `• Category: <#${cfg.category_id}>\n` +
          `• Members who join **➕ Create VC** automatically get their own room + control panel!`,
      );
    }

    if (sub === "panel") {
      const target = message.mentions.channels.first() || message.channel;
      await target.send(buildControlPanelMessage(message.guild.name));
      return message.reply(`✅ Posted VC Master control panel in ${target}.`);
    }

    if (sub === "disable" || sub === "off") {
      saveConfig(message.guild.id, { enabled: false });
      return message.reply("🔴 VC Master Join-to-Create has been **disabled**.");
    }

    if (sub === "status") {
      const cfg = getConfig(message.guild.id);
      const activeCount = db
        .prepare("SELECT COUNT(*) AS n FROM tempvc_channels WHERE guild_id = ?")
        .get(message.guild.id).n;
      return message.reply(
        `🎙️ **VC Master Status**\n` +
          `• Enabled: **${cfg.enabled ? "🟢 ON" : "🔴 OFF"}**\n` +
          `• Hub Channel: ${cfg.creator_channel_id ? `<#${cfg.creator_channel_id}>` : "Not set"}\n` +
          `• Active Temp VCs: **${activeCount}**`,
      );
    }

    const embed = new EmbedBuilder()
      .setColor(0xa855f7)
      .setTitle("🎙️ VC Master Commands")
      .setDescription(
        [
          "`%vc setup [categoryId]` — Auto-create `➕ Create VC` hub + `#vc-controls` panel",
          "`%vc panel [#channel]` — Post the interactive VC control panel",
          "`%vc status` — View active temp VC rooms & settings",
          "`%vc disable` — Disable Join-to-Create VC system",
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
