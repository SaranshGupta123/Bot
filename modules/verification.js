const crypto = require("crypto");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  Events,
} = require("discord.js");
const botLock = require("./botLock");
const perms = require("./permissions");
const rolePolicy = require("./rolePolicy");

function initVerificationModule(ctx) {
  const { client, db, prefix, isAdmin, recordSecurityLog, getGuildConfig } = ctx;

  db.exec(`
    CREATE TABLE IF NOT EXISTS verify_config (
      guild_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0,
      verify_channel_id TEXT,
      verified_role_id TEXT,
      quarantine_role_id TEXT,
      min_account_age_days INTEGER NOT NULL DEFAULT 7,
      alt_action TEXT NOT NULL DEFAULT 'quarantine',
      raid_join_threshold INTEGER NOT NULL DEFAULT 8,
      raid_window_sec INTEGER NOT NULL DEFAULT 15,
      raid_mode INTEGER NOT NULL DEFAULT 0,
      require_math_captcha INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS quarantined_members (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      account_age_days REAL NOT NULL,
      created_at TEXT NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );
  `);

  const joinTracker = new Map(); // guildId -> timestamps[]
  const pendingMathChallenges = new Map(); // `${guildId}:${userId}` -> { answer, expiresAt }

  function getConfig(guildId) {
    let row = db.prepare("SELECT * FROM verify_config WHERE guild_id = ?").get(guildId);
    if (!row) {
      db.prepare("INSERT INTO verify_config (guild_id) VALUES (?)").run(guildId);
      row = db.prepare("SELECT * FROM verify_config WHERE guild_id = ?").get(guildId);
    }
    return {
      guildId,
      enabled: Boolean(row.enabled),
      verifyChannelId: row.verify_channel_id || null,
      verifiedRoleId: row.verified_role_id || null,
      quarantineRoleId: row.quarantine_role_id || null,
      minAccountAgeDays: Number(row.min_account_age_days ?? 7),
      altAction: row.alt_action || "quarantine", // quarantine | flag | kick
      raidJoinThreshold: Number(row.raid_join_threshold ?? 8),
      raidWindowSec: Number(row.raid_window_sec ?? 15),
      raidMode: Boolean(row.raid_mode),
      requireMathCaptcha: Boolean(row.require_math_captcha),
    };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = {
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
      verifyChannelId:
        patch.verifyChannelId !== undefined ? patch.verifyChannelId || null : cur.verifyChannelId,
      verifiedRoleId:
        patch.verifiedRoleId !== undefined ? patch.verifiedRoleId || null : cur.verifiedRoleId,
      quarantineRoleId:
        patch.quarantineRoleId !== undefined ? patch.quarantineRoleId || null : cur.quarantineRoleId,
      minAccountAgeDays:
        patch.minAccountAgeDays !== undefined
          ? Math.max(0, Math.min(365, Number(patch.minAccountAgeDays) || 0))
          : cur.minAccountAgeDays,
      altAction:
        patch.altAction && ["quarantine", "flag", "kick"].includes(patch.altAction)
          ? patch.altAction
          : cur.altAction,
      raidJoinThreshold:
        patch.raidJoinThreshold !== undefined
          ? Math.max(3, Math.min(50, Number(patch.raidJoinThreshold) || 8))
          : cur.raidJoinThreshold,
      raidWindowSec:
        patch.raidWindowSec !== undefined
          ? Math.max(5, Math.min(120, Number(patch.raidWindowSec) || 15))
          : cur.raidWindowSec,
      raidMode: patch.raidMode !== undefined ? Boolean(patch.raidMode) : cur.raidMode,
      requireMathCaptcha:
        patch.requireMathCaptcha !== undefined
          ? Boolean(patch.requireMathCaptcha)
          : cur.requireMathCaptcha,
    };

    db.prepare(
      `UPDATE verify_config
       SET enabled = ?, verify_channel_id = ?, verified_role_id = ?, quarantine_role_id = ?,
           min_account_age_days = ?, alt_action = ?, raid_join_threshold = ?, raid_window_sec = ?,
           raid_mode = ?, require_math_captcha = ?
       WHERE guild_id = ?`,
    ).run(
      next.enabled ? 1 : 0,
      next.verifyChannelId,
      next.verifiedRoleId,
      next.quarantineRoleId,
      next.minAccountAgeDays,
      next.altAction,
      next.raidJoinThreshold,
      next.raidWindowSec,
      next.raidMode ? 1 : 0,
      next.requireMathCaptcha ? 1 : 0,
      guildId,
    );
    return getConfig(guildId);
  }

  async function sendVerifyPanel(guild, channelId) {
    const ch = guild.channels.cache.get(channelId);
    if (!ch || !ch.isTextBased()) throw new Error("Verification channel not found.");

    const cfg = getConfig(guild.id);
    const embed = new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle(`🛡️ ${guild.name} — Member Verification Gate`)
      .setDescription(
        "Welcome! To protect our community from spam raids and automated alt accounts, please click the button below to verify your account and unlock all channels.\n\n" +
          `• **Verified Role:** ${cfg.verifiedRoleId ? `<@&${cfg.verifiedRoleId}>` : "Configured by Admin"}\n` +
          `• **Alt-Account Guard:** Accounts younger than **${cfg.minAccountAgeDays} day(s)** are checked automatically\n` +
          `• **Raid Shield:** ${cfg.raidMode ? "🔴 Active (Enhanced Verification)" : "🟢 Monitoring"}`,
      )
      .setFooter({ text: "BattamizDill Anti-Raid Verification Gate" })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("vfy_start")
        .setLabel("Verify & Unlock Server")
        .setEmoji("✅")
        .setStyle(ButtonStyle.Success),
    );

    return ch.send({ embeds: [embed], components: [row] });
  }

  function alertSecurityChannel(guild, embed) {
    const anCfg = getGuildConfig(guild.id);
    if (!anCfg?.logChannelId) return;
    const ch = guild.channels.cache.get(anCfg.logChannelId);
    if (ch?.isTextBased()) ch.send({ embeds: [embed] }).catch(() => { });
  }

  // ============================================================================
  // MEMBER JOIN INSPECTOR (Alt-Account Age + Join-Flood Raid Detector)
  // ============================================================================
  client.on(Events.GuildMemberAdd, async (member) => {
    try {
      if (member.user.bot) return;
      const guild = member.guild;
      const cfg = getConfig(guild.id);
      if (!cfg.enabled) return;

      const now = Date.now();
      const accountAgeDays = (now - member.user.createdTimestamp) / (1000 * 60 * 60 * 24);
      const isYoungAlt = cfg.minAccountAgeDays > 0 && accountAgeDays < cfg.minAccountAgeDays;

      // Sliding-window join flood tracker
      const windowMs = (cfg.raidWindowSec || 15) * 1000;
      const recentJoins = (joinTracker.get(guild.id) || []).filter((ts) => now - ts <= windowMs);
      recentJoins.push(now);
      joinTracker.set(guild.id, recentJoins);

      let raidTriggeredNow = false;
      if (recentJoins.length >= cfg.raidJoinThreshold && !cfg.raidMode) {
        saveConfig(guild.id, { raidMode: true });
        raidTriggeredNow = true;
        const raidEmbed = new EmbedBuilder()
          .setColor(0xff1e4b)
          .setTitle("🚨 JOIN-FLOOD RAID DETECTED — RAID MODE ENGAGED!")
          .setDescription(
            `**${recentJoins.length} accounts** joined within **${cfg.raidWindowSec}s**!\n` +
              `Incoming joins are now quarantined & require math verification until an admin runs \`%verify raidmode off\`.`,
          )
          .setTimestamp();
        alertSecurityChannel(guild, raidEmbed);
        recordSecurityLog(
          guild.id,
          "Join-Flood Raid Detected",
          member.user,
          `${recentJoins.length} joins in ${cfg.raidWindowSec}s triggered Raid Mode.`,
          "🚨 Raid Mode ON",
        );
      }

      const freshCfg = raidTriggeredNow ? getConfig(guild.id) : cfg;

      if (isYoungAlt || freshCfg.raidMode) {
        const reason = freshCfg.raidMode
          ? "Joined during active Raid Mode"
          : `New account (${accountAgeDays.toFixed(1)}d old < ${freshCfg.minAccountAgeDays}d threshold)`;

        db.prepare(
          `INSERT INTO quarantined_members (guild_id, user_id, reason, account_age_days, created_at)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(guild_id, user_id) DO UPDATE SET reason = excluded.reason, created_at = excluded.created_at`,
        ).run(guild.id, member.id, reason, Number(accountAgeDays.toFixed(2)), new Date().toISOString());

        let outcome = "⚠️ Flagged";
        if (freshCfg.altAction === "kick" && !freshCfg.raidMode && member.kickable) {
          await member
            .send(
              `🛡️ Your account is too new to join **${guild.name}** (minimum age: ${freshCfg.minAccountAgeDays} days).`,
            )
            .catch(() => { });
          await member.kick(`Alt-Account Gate: ${reason}`).catch(() => { });
          outcome = "👢 Kicked (Alt)";
        } else if (
          rolePolicy.isAutoRoleAllowed(guild.id, "verification") &&
          freshCfg.quarantineRoleId &&
          guild.roles.cache.has(freshCfg.quarantineRoleId)
        ) {
          await member.roles.add(freshCfg.quarantineRoleId, `Verification Gate: ${reason}`).catch(() => { });
          outcome = "🔒 Quarantined";
        }

        const alertEmbed = new EmbedBuilder()
          .setColor(0xf97316)
          .setTitle("🕵️ Alt-Account / Raid Gate Triggered")
          .addFields(
            { name: "Account", value: `${member} (\`${member.id}\`)`, inline: true },
            { name: "Account Age", value: `**${accountAgeDays.toFixed(1)} days**`, inline: true },
            { name: "Action", value: outcome, inline: true },
            { name: "Reason", value: reason },
          )
          .setThumbnail(member.user.displayAvatarURL({ size: 128 }))
          .setTimestamp();
        alertSecurityChannel(guild, alertEmbed);
        recordSecurityLog(guild.id, "Alt/Raid Gate", member.user, reason, outcome);
      }
    } catch (err) {
      console.error("❌ Verification GuildMemberAdd error:", err.message);
    }
  });

  // ============================================================================
  // 1-CLICK VERIFY & MATH CHALLENGE INTERACTIONS
  // ============================================================================
  async function completeVerification(interaction, cfg) {
    const member = interaction.member;
    if (
      rolePolicy.isAutoRoleAllowed(interaction.guild.id, "verification") &&
      cfg.verifiedRoleId &&
      interaction.guild.roles.cache.has(cfg.verifiedRoleId)
    ) {
      await member.roles.add(cfg.verifiedRoleId, "Passed Verification Gate");
    }
    if (cfg.quarantineRoleId && member.roles.cache.has(cfg.quarantineRoleId)) {
      await member.roles.remove(cfg.quarantineRoleId, "Passed Verification Gate").catch(() => { });
    }
    db.prepare("DELETE FROM quarantined_members WHERE guild_id = ? AND user_id = ?").run(
      interaction.guild.id,
      member.id,
    );
    return interaction.reply({
      content: "✅ **You are verified!** Welcome to the server — channels are now unlocked.",
      ephemeral: true,
    });
  }

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isButton() && interaction.customId === "vfy_start") {
        const cfg = getConfig(interaction.guild.id);
        if (!cfg.verifiedRoleId) {
          return interaction.reply({
            content: "⚠️ Verification role is not configured yet. Ask an admin to run `%verify setup`.",
            ephemeral: true,
          });
        }
        if (interaction.member.roles.cache.has(cfg.verifiedRoleId)) {
          return interaction.reply({ content: "✅ You are already verified!", ephemeral: true });
        }

        // If Raid Mode or Math Captcha is active, present a quick human verification modal
        if (cfg.raidMode || cfg.requireMathCaptcha) {
          const a = 3 + crypto.randomInt(12);
          const b = 2 + crypto.randomInt(11);
          const key = `${interaction.guild.id}:${interaction.user.id}`;
          pendingMathChallenges.set(key, { answer: a + b, expiresAt: Date.now() + 120_000 });

          const modal = new ModalBuilder()
            .setCustomId("vfy_math_modal")
            .setTitle("Quick Human Verification");
          modal.addComponents(
            new ActionRowBuilder().addComponents(
              new TextInputBuilder()
                .setCustomId("math_answer")
                .setLabel(`Security Check: What is ${a} + ${b}?`)
                .setPlaceholder("Enter the number...")
                .setStyle(TextInputStyle.Short)
                .setRequired(true),
            ),
          );
          return interaction.showModal(modal);
        }

        return completeVerification(interaction, cfg);
      }

      if (interaction.isModalSubmit() && interaction.customId === "vfy_math_modal") {
        const key = `${interaction.guild.id}:${interaction.user.id}`;
        const challenge = pendingMathChallenges.get(key);
        pendingMathChallenges.delete(key);
        if (!challenge || Date.now() > challenge.expiresAt) {
          return interaction.reply({ content: "⏱️ Challenge expired. Click Verify again.", ephemeral: true });
        }
        const val = parseInt(interaction.fields.getTextInputValue("math_answer").trim(), 10);
        if (val !== challenge.answer) {
          return interaction.reply({
            content: "❌ Incorrect answer. Please click **Verify** to try again.",
            ephemeral: true,
          });
        }
        const cfg = getConfig(interaction.guild.id);
        return completeVerification(interaction, cfg);
      }
    } catch (err) {
      console.error("❌ Verification interaction error:", err.message);
      if (interaction.isRepliable() && !interaction.replied) {
        interaction.reply({ content: `❌ Verification error: ${err.message}`, ephemeral: true }).catch(() => { });
      }
    }
  });

  // ============================================================================
  // DISCORD COMMANDS (%verify ...)
  // ============================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const content = message.content.trim();
    if (!content.toLowerCase().startsWith(`${prefix}verify`)) return;
    const args = content.slice(prefix.length).trim().split(/\s+/);
    if (args[0].toLowerCase() !== "verify") return;

    const sub = (args[1] || "status").toLowerCase();
    // Raid Mode is sensitive (locks new joins server-wide) -> Whitelist tier; setup/altage/status -> Admin tier!
    const reqTier = sub === "raidmode" ? "whitelist" : "admin";
    if (!(await perms.requireTierMessage(message, reqTier, sub === "raidmode" ? "toggle Raid Mode lockdown" : "configure verification gate"))) {
      return;
    }

    if (sub === "setup") {
      const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
      const existing = getConfig(message.guild.id);
      if (
        existing?.enabled &&
        existing?.verify_channel_id &&
        existing?.verified_role_id &&
        message.guild.channels.cache.has(existing.verify_channel_id) &&
        !isForce
      ) {
        return message.reply(
          `✅ **Verification Gate is already set up!** (Persists automatically across restarts)\n` +
            `• Channel: <#${existing.verify_channel_id}>\n` +
            `• Verified Role: <@&${existing.verified_role_id}>\n` +
            `*(Add \`force\` to update/redeploy: \`${prefix}verify setup #channel @VerifiedRole force\`.)*`,
        );
      }
      const vLock = botLock.acquireServerLock({
        guildId: message.guild.id,
        scope: "roles",
        botName: "antinuke-verification",
        taskName: "Configuring verification gate",
        ttlMs: 25_000,
      });
      if (!vLock.ok) return message.reply(vLock.message);
      setTimeout(() => vLock.release(), 4000);
      const ch = message.mentions.channels.first() || message.channel;
      const roles = [...message.mentions.roles.values()];
      const verifiedRole = roles[0];
      const quarantineRole = roles[1] || null;
      if (!verifiedRole) {
        return message.reply("Usage: `%verify setup #verify-channel @VerifiedRole [@QuarantineRole]`");
      }
      saveConfig(message.guild.id, {
        enabled: true,
        verifyChannelId: ch.id,
        verifiedRoleId: verifiedRole.id,
        ...(quarantineRole ? { quarantineRoleId: quarantineRole.id } : {}),
      });
      await sendVerifyPanel(message.guild, ch.id);
      return message.reply(
        `✅ **Verification Gate Live in ${ch}!**\n• Verified Role: ${verifiedRole}\n• Quarantine Role: ${quarantineRole || "Optional (configure in Dashboard)"}`,
      );
    }

    if (sub === "altage") {
      const days = parseInt(args[2], 10);
      if (Number.isNaN(days) || days < 0 || days > 365) {
        return message.reply("Usage: `%verify altage <days>` (e.g. `%verify altage 7`)");
      }
      saveConfig(message.guild.id, { minAccountAgeDays: days });
      return message.reply(`✅ Alt-Account minimum age set to **${days} day(s)**.`);
    }

    if (sub === "raidmode") {
      const mode = (args[2] || "").toLowerCase();
      if (!["on", "off"].includes(mode)) {
        return message.reply("Usage: `%verify raidmode <on|off>`");
      }
      saveConfig(message.guild.id, { raidMode: mode === "on" });
      return message.reply(
        mode === "on"
          ? "🚨 **Raid Mode ENABLED** — New joins are quarantined and require math challenge verification."
          : "🟢 **Raid Mode DISABLED** — Normal verification restored.",
      );
    }

    const cfg = getConfig(message.guild.id);
    const qCount = db
      .prepare("SELECT COUNT(*) AS n FROM quarantined_members WHERE guild_id = ?")
      .get(message.guild.id).n;

    return message.reply(
      `🛡️ **Alt-Account & Raid Verification Gate**\n` +
        `• Enabled: **${cfg.enabled ? "🟢 ON" : "🔴 OFF"}**\n` +
        `• Channel: ${cfg.verifyChannelId ? `<#${cfg.verifyChannelId}>` : "Not set"}\n` +
        `• Verified Role: ${cfg.verifiedRoleId ? `<@&${cfg.verifiedRoleId}>` : "Not set"}\n` +
        `• Min Account Age: **${cfg.minAccountAgeDays} day(s)** (Action: \`${cfg.altAction}\`)\n` +
        `• Raid Mode: **${cfg.raidMode ? "🚨 ACTIVE" : "🟢 Standby"}** (Trigger: ${cfg.raidJoinThreshold} joins / ${cfg.raidWindowSec}s)\n` +
        `• Currently Quarantined: **${qCount}**`,
    );
  });

  function getOverview(guildId) {
    const config = getConfig(guildId);
    const quarantined = db
      .prepare("SELECT * FROM quarantined_members WHERE guild_id = ? ORDER BY created_at DESC LIMIT 20")
      .all(guildId);
    return { config, quarantined };
  }

  return { getConfig, saveConfig, sendVerifyPanel, getOverview };
}

module.exports = { initVerificationModule };
