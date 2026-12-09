// ============================================================================
// INTERACTIVE GRANULAR WHITELIST & IMPORTANT PANEL ACCESS MANAGER
// Commands:
//   %whitelist panel @user              -> Grant Important Panel Access (Dashboard + Role/Security Panels)
//   %whitelist panel remove @user       -> Revoke Panel Access
//   %whitelist panel list               -> View all Panel-Whitelisted users
//   %whitelist add @user                -> Open Interactive Tick-Box Module Whitelist Panel + [Done] button
//   %whitelist remove @user             -> Remove all granular module whitelists for a user
//   %whitelist show @user / list        -> View user's or server's granular whitelists
//   %nick @user <newNick|reset>         -> Change nickname (allowed for users with 'nickname' ticked!)
//   %timeout @user <dur> [reason]       -> Timeout member (allowed for users with 'timeout' ticked!)
//
// Default Global Owner (644230438746980355) & Server Owner ALWAYS have full access & cannot be removed.
// ============================================================================

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const ms = require("ms");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  Events,
} = require("discord.js");
const perms = require("./permissions");
const botLock = require("./botLock");

const WL_JSON_DIR = path.join(__dirname, "..", "data", "whitelist_modules");

const WHITELIST_MODULES = [
  { key: "ban", label: "Ban", desc: "Bypass Anti-Nuke Ban shield & use Ban actions" },
  { key: "kick", label: "Kick", desc: "Bypass Anti-Nuke Kick shield & use Kick actions" },
  { key: "timeout", label: "Timeout", desc: "Timeout members (%timeout / %t) & bypass timeout shield" },
  { key: "nickname", label: "Change Nickname", desc: "Change member nicknames (%nick) & bypass nick guard" },
  { key: "prune", label: "Prune", desc: "Bypass Anti-Nuke Member Prune protection" },
  { key: "bot_add", label: "Bot Add", desc: "Add bots to the server without Anti-Nuke quarantine" },
  { key: "server_update", label: "Server Update", desc: "Edit server name, icon, vanity & settings" },
  { key: "channel_create", label: "Channel Create", desc: "Create channels/categories without triggering Anti-Nuke" },
  { key: "channel_delete", label: "Channel Delete", desc: "Delete channels/categories without triggering Anti-Nuke" },
  { key: "channel_update", label: "Channel Update", desc: "Edit channel names, perms & topics freely" },
  { key: "role_create", label: "Role Create", desc: "Create roles without triggering Anti-Nuke" },
  { key: "role_delete", label: "Role Delete", desc: "Delete roles without triggering Anti-Nuke" },
  { key: "role_update", label: "Role Update", desc: "Modify role permissions & settings freely" },
  { key: "webhook", label: "Webhook Management", desc: "Create, edit or delete webhooks freely" },
  { key: "emoji_sticker", label: "Manage Sticker/Emoji", desc: "Add, edit or remove emojis and stickers" },
  { key: "mention_everyone", label: "Mention Everyone/Here", desc: "Mention @everyone / @here without Anti-Spam block" },
  { key: "ping_whitelist", label: "Ping Whitelist", desc: "Bypass mass-ping & anti-spam flood filters" },
  { key: "member_update", label: "Member Update", desc: "Modify member roles & profile attributes freely" },
];

const ALL_MODULE_KEYS = WHITELIST_MODULES.map((m) => m.key);

function ensureDir() {
  try { fs.mkdirSync(WL_JSON_DIR, { recursive: true }); } catch { }
}

function mirrorGuildJson(guildId, db) {
  try {
    ensureDir();
    const rows = db
      .prepare("SELECT user_id, modules_json, updated_by, updated_at FROM antinuke_module_whitelist WHERE guild_id = ?")
      .all(guildId);
    const out = {};
    for (const r of rows) {
      try { out[r.user_id] = JSON.parse(r.modules_json || "[]"); } catch { out[r.user_id] = []; }
    }
    const safe = String(guildId).replace(/[^0-9a-zA-Z_-]/g, "");
    const fp = path.join(WL_JSON_DIR, `${safe}.json`);
    const tmp = `${fp}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ guildId, users: out, updatedAt: new Date().toISOString() }, null, 2), "utf8");
    fs.renameSync(tmp, fp);
  } catch { }
}

// Standalone helper so other bots (ban.js, etc.) can read granular module whitelist without SQLite locking!
function hasModuleWhitelistFromDisk(guildId, userId, moduleKey) {
  if (!guildId || !userId) return false;
  if (perms.isBotOwner(userId)) return true;
  try {
    const safe = String(guildId).replace(/[^0-9a-zA-Z_-]/g, "");
    const fp = path.join(WL_JSON_DIR, `${safe}.json`);
    if (!fs.existsSync(fp)) return false;
    const raw = JSON.parse(fs.readFileSync(fp, "utf8"));
    const list = raw?.users?.[String(userId)];
    return Array.isArray(list) && list.includes(moduleKey);
  } catch {
    return false;
  }
}

function initWhitelistManager(ctx) {
  const {
    client,
    db,
    prefix = "%",
    addPanelWhitelist,
    removePanelWhitelist,
    getPanelWhitelist,
    isPanelWhitelisted,
    addAntinukeWhitelist,
    removeAntinukeWhitelist,
  } = ctx;

  db.exec(`
    CREATE TABLE IF NOT EXISTS antinuke_module_whitelist (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      modules_json TEXT NOT NULL DEFAULT '[]',
      updated_by TEXT,
      updated_at TEXT,
      PRIMARY KEY (guild_id, user_id)
    );
  `);

  // Pending interactive tick-box sessions (only saved when user clicks Done!)
  // sessionId -> { guildId, executorId, targetId, targetTag, selected: Set<string>, createdAt }
  const sessions = new Map();

  // Sweep abandoned sessions every 2 mins
  const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [id, s] of sessions.entries()) {
      if (now - s.createdAt > 10 * 60 * 1000) sessions.delete(id);
    }
  }, 120 * 1000);
  if (typeof sweeper.unref === "function") sweeper.unref();

  function getUserModules(guildId, userId) {
    if (!guildId || !userId) return [];
    const row = db
      .prepare("SELECT modules_json FROM antinuke_module_whitelist WHERE guild_id = ? AND user_id = ?")
      .get(guildId, String(userId));
    if (!row) return [];
    try {
      const parsed = JSON.parse(row.modules_json || "[]");
      return Array.isArray(parsed) ? parsed.filter((k) => ALL_MODULE_KEYS.includes(k)) : [];
    } catch {
      return [];
    }
  }

  function setUserModules(guildId, userId, moduleKeys, updatedBy) {
    const clean = Array.from(new Set((moduleKeys || []).filter((k) => ALL_MODULE_KEYS.includes(k))));
    if (clean.length === 0) {
      db.prepare("DELETE FROM antinuke_module_whitelist WHERE guild_id = ? AND user_id = ?")
        .run(guildId, String(userId));
    } else {
      db.prepare(
        `INSERT INTO antinuke_module_whitelist (guild_id, user_id, modules_json, updated_by, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(guild_id, user_id) DO UPDATE SET
           modules_json = excluded.modules_json,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at`,
      ).run(guildId, String(userId), JSON.stringify(clean), String(updatedBy || ""), new Date().toISOString());
    }
    // Sync full antinuke_whitelist only when ALL 18 modules are ticked; otherwise rely on granular checks
    if (clean.length === ALL_MODULE_KEYS.length && typeof addAntinukeWhitelist === "function") {
      addAntinukeWhitelist(guildId, String(userId), String(updatedBy || ""));
    } else if (clean.length === 0 && typeof removeAntinukeWhitelist === "function") {
      removeAntinukeWhitelist(guildId, String(userId));
    }
    mirrorGuildJson(guildId, db);
    return clean;
  }

  function hasModuleWhitelist(guild, userId, moduleKey) {
    if (!guild || !userId) return false;
    if (perms.isOwner(guild, userId)) return true;
    const mods = getUserModules(guild.id, userId);
    if (!moduleKey) return mods.length === ALL_MODULE_KEYS.length;
    return mods.includes(moduleKey);
  }

  function buildWhitelistEmbed(guild, executorUser, targetUser, selectedSet, statusTitle = "Whitelist Updated", saved = false) {
    const lines = WHITELIST_MODULES.map((m) => {
      const ticked = selectedSet.has(m.key);
      return `${ticked ? "✅" : "❌"} : **${m.label}**`;
    });

    const footerNote = saved
      ? `✅ Saved & Applied (${selectedSet.size}/${WHITELIST_MODULES.length} modules active)`
      : `Select modules below, then click ✅ Done to apply (${selectedSet.size}/${WHITELIST_MODULES.length} ticked)`;

    const embed = new EmbedBuilder()
      .setColor(saved ? 0x22c55e : 0x7c2d48)
      .setAuthor({
        name: executorUser.username || "Owner",
        iconURL: executorUser.displayAvatarURL?.({ size: 128 }) || undefined,
      })
      .setTitle(statusTitle)
      .setThumbnail(guild.iconURL?.({ size: 256 }) || null)
      .setDescription(
        `${lines.join("\n")}\n\n` +
          `**Executor** ➔ <@${executorUser.id}>\n` +
          `**Target** ➔ <@${targetUser.id}>\n\n` +
          `${saved ? "✅ Whitelist Saved Successfully" : "☑️ Tick modules from the dropdown below and press **Done**"}`,
      )
      .setFooter({ text: footerNote })
      .setTimestamp();
    return embed;
  }

  function buildWhitelistComponents(sessionId, selectedSet, disabled = false) {
    const select = new StringSelectMenuBuilder()
      .setCustomId(`wlm:sel:${sessionId}`)
      .setPlaceholder("Select Module From Here (Tick Multiple)")
      .setMinValues(0)
      .setMaxValues(WHITELIST_MODULES.length)
      .setDisabled(disabled)
      .addOptions(
        WHITELIST_MODULES.map((m) => ({
          label: m.label,
          value: m.key,
          description: m.desc.slice(0, 95),
          emoji: selectedSet.has(m.key) ? "✅" : "❌",
          default: selectedSet.has(m.key),
        })),
      );

    const row1 = new ActionRowBuilder().addComponents(select);
    const row2 = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`wlm:all:${sessionId}`)
        .setLabel("Whitelist All")
        .setStyle(ButtonStyle.Success)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`wlm:none:${sessionId}`)
        .setLabel("Unwhitelist All")
        .setStyle(ButtonStyle.Danger)
        .setDisabled(disabled),
      new ButtonBuilder()
        .setCustomId(`wlm:done:${sessionId}`)
        .setLabel("Done")
        .setEmoji("✅")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(disabled),
    );
    return [row1, row2];
  }

  // ============================================================================
  // INTERACTIVE DROPDOWN & BUTTON HANDLER (Tick -> Done!)
  // ============================================================================

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.guild) return;
    if (!interaction.isStringSelectMenu() && !interaction.isButton()) return;
    if (!interaction.customId.startsWith("wlm:")) return;

    const [, op, sessionId] = interaction.customId.split(":");
    const sess = sessions.get(sessionId);
    if (!sess) {
      return interaction.reply({
        content: "⏳ This whitelist panel has expired or was already saved. Run `%whitelist add @user` again.",
        ephemeral: true,
      }).catch(() => {});
    }

    // Only the Executor who opened the panel (or Server Owner / Global Owner 644230438746980355) can edit
    if (interaction.user.id !== sess.executorId && !perms.isOwner(interaction.guild, interaction.user.id)) {
      return interaction.reply({
        content: "🔒 Only the **Server Owner / Global Owner** who opened this panel can modify it.",
        ephemeral: true,
      }).catch(() => {});
    }

    const targetUser = await client.users.fetch(sess.targetId).catch(() => ({ id: sess.targetId, username: sess.targetTag }));

    if (op === "sel" && interaction.isStringSelectMenu()) {
      sess.selected = new Set(interaction.values.filter((k) => ALL_MODULE_KEYS.includes(k)));
      const embed = buildWhitelistEmbed(interaction.guild, interaction.user, targetUser, sess.selected, "Whitelist Updated (Pending Done)", false);
      const comps = buildWhitelistComponents(sessionId, sess.selected, false);
      return interaction.update({ embeds: [embed], components: comps }).catch(() => {});
    }

    if (op === "all" && interaction.isButton()) {
      sess.selected = new Set(ALL_MODULE_KEYS);
      const embed = buildWhitelistEmbed(interaction.guild, interaction.user, targetUser, sess.selected, "Whitelist Updated — All Selected (Click Done)", false);
      const comps = buildWhitelistComponents(sessionId, sess.selected, false);
      return interaction.update({ embeds: [embed], components: comps }).catch(() => {});
    }

    if (op === "none" && interaction.isButton()) {
      sess.selected = new Set();
      const embed = buildWhitelistEmbed(interaction.guild, interaction.user, targetUser, sess.selected, "Whitelist Updated — All Unticked (Click Done)", false);
      const comps = buildWhitelistComponents(sessionId, sess.selected, false);
      return interaction.update({ embeds: [embed], components: comps }).catch(() => {});
    }

    if (op === "done" && interaction.isButton()) {
      const savedList = setUserModules(interaction.guild.id, sess.targetId, Array.from(sess.selected), interaction.user.id);
      sessions.delete(sessionId);
      const embed = buildWhitelistEmbed(
        interaction.guild,
        interaction.user,
        targetUser,
        new Set(savedList),
        "✅ Whitelist Updated & Saved",
        true,
      );
      const comps = buildWhitelistComponents(sessionId, new Set(savedList), true);
      return interaction.update({ embeds: [embed], components: comps }).catch(() => {});
    }
  });

  // ============================================================================
  // PREFIX COMMANDS: %whitelist / %wl + Granular %nick & %timeout
  // ============================================================================

  async function resolveUser(guild, message, rawArg) {
    const mentioned = message.mentions.users.first();
    if (mentioned) return mentioned;
    const id = String(rawArg || "").replace(/\D/g, "");
    if (/^\d{17,20}$/.test(id)) {
      return await client.users.fetch(id).catch(() => null);
    }
    return null;
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    const content = message.content.trim();
    if (!content.startsWith(prefix)) return;

    const args = content.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    // ---------------- GRANULAR %nick / %setnick ----------------
    if (cmd === "nick" || cmd === "setnick" || cmd === "nickname") {
      const allowed =
        perms.isOwner(message.guild, message.author.id) ||
        hasModuleWhitelist(message.guild, message.author.id, "nickname") ||
        perms.isWhitelisted(message.member, message.author.id, message.guild);
      if (!allowed) {
        return message.reply("🔒 You need the **Change Nickname** whitelist permission (`%whitelist add @user` → tick `Change Nickname` → **Done**).");
      }
      const targetUser = await resolveUser(message.guild, message, args[1]);
      if (!targetUser) return message.reply(`Usage: \`${prefix}nick @user <new nickname | reset>\``);
      const targetMember = await message.guild.members.fetch(targetUser.id).catch(() => null);
      if (!targetMember) return message.reply("❌ Member not found in this server.");
      const newNick = args.slice(2).join(" ").trim();
      if (!newNick) return message.reply(`Usage: \`${prefix}nick @user <new nickname | reset>\``);
      try {
        const finalNick = newNick.toLowerCase() === "reset" ? null : newNick.slice(0, 32);
        await targetMember.setNickname(finalNick, `Changed by ${message.author.tag} (Whitelist: nickname)`);
        return message.reply(finalNick ? `✅ Changed ${targetMember}'s nickname to **${finalNick}**.` : `✅ Reset ${targetMember}'s nickname.`);
      } catch (err) {
        return message.reply(`❌ Could not change nickname: ${err.message}`);
      }
    }

    // ---------------- GRANULAR %timeout ----------------
    if (cmd === "timeout" || cmd === "mute") {
      const allowed =
        perms.isOwner(message.guild, message.author.id) ||
        hasModuleWhitelist(message.guild, message.author.id, "timeout") ||
        perms.isWhitelisted(message.member, message.author.id, message.guild);
      if (!allowed) {
        return message.reply("🔒 You need the **Timeout** whitelist permission (`%whitelist add @user` → tick `Timeout` → **Done**).");
      }
      const targetUser = await resolveUser(message.guild, message, args[1]);
      if (!targetUser) return message.reply(`Usage: \`${prefix}timeout @user <10m|1h|off> [reason]\``);
      if (perms.isOwner(message.guild, targetUser.id)) return message.reply("❌ Cannot timeout the Server Owner or Global Bot Owner.");
      const targetMember = await message.guild.members.fetch(targetUser.id).catch(() => null);
      if (!targetMember) return message.reply("❌ Member not found.");
      const durArg = (args[2] || "10m").toLowerCase();
      const reason = args.slice(3).join(" ") || `Timed out by ${message.author.tag}`;
      try {
        if (durArg === "off" || durArg === "remove" || durArg === "0") {
          await targetMember.timeout(null, reason);
          return message.reply(`✅ Removed timeout from ${targetMember}.`);
        }
        const durMs = ms(durArg);
        if (!durMs || durMs < 5000 || durMs > 28 * 24 * 3600 * 1000) {
          return message.reply("⚠️ Invalid duration. Examples: `5m`, `1h`, `1d`, or `off`.");
        }
        await targetMember.timeout(durMs, reason);
        return message.reply(`⏱️ Timed out ${targetMember} for **${durArg}**.\nReason: ${reason}`);
      } catch (err) {
        return message.reply(`❌ Could not timeout member: ${err.message}`);
      }
    }

    // ---------------- MAIN %whitelist / %wl COMMANDS ----------------
    if (cmd !== "whitelist" && cmd !== "wl") return;

    const lock = botLock.checkLock(message.guild.id, "antinuke");
    if (lock.locked) return;

    const sub = (args[1] || "help").toLowerCase();

    // Help overview (visible to everyone)
    if (sub === "help") {
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x7c2d48)
            .setTitle("🛡️ Interactive Whitelist & Panel Access Commands")
            .setDescription(
              [
                "**Important Panels Whitelist (Owner / Global Owner `644230438746980355`):**",
                `• \`${prefix}whitelist panel @user\` — Grant access to **Important Panels** (Web Anti-Nuke Dashboard + Sensitive Panels)`,
                `• \`${prefix}whitelist panel remove @user\` — Revoke Important Panel access`,
                `• \`${prefix}whitelist panel list\` — View all Panel-Whitelisted users`,
                "",
                "**Interactive Per-Module Whitelist Panel (Tick What You Want + Press Done):**",
                `• \`${prefix}whitelist add @user\` — Open tick-box menu for all **18 modules** (Ban, Kick, Timeout, Change Nickname, Prune, Bot Add, Server/Channel/Role/Webhook/Emoji/Ping/Member Update) → click **✅ Done** to apply!`,
                `• \`${prefix}whitelist remove @user\` — Remove all granular whitelists for a user`,
                `• \`${prefix}whitelist show @user\` — Inspect exact ticked modules for a user`,
                `• \`${prefix}whitelist list\` — View all whitelisted users & panels in this server`,
              ].join("\n"),
            )
            .setTimestamp(),
        ],
      });
    }

    // %whitelist list / show @user (readable by Admins/Whitelist/Owner)
    if (sub === "list" || sub === "show") {
      if (!(await perms.requireTierMessage(message, "admin", "view server whitelist status"))) return;
      if (sub === "show") {
        const target = await resolveUser(message.guild, message, args[2]);
        if (!target) return message.reply(`Usage: \`${prefix}whitelist show @user\``);
        const mods = getUserModules(message.guild.id, target.id);
        const isGlobalOrOwner = perms.isOwner(message.guild, target.id);
        const hasPanel = isPanelWhitelisted(message.guild.id, message.guild.ownerId, target.id);
        const set = new Set(isGlobalOrOwner ? ALL_MODULE_KEYS : mods);
        const embed = buildWhitelistEmbed(
          message.guild,
          message.author,
          target,
          set,
          `Whitelist Profile — ${target.username}`,
          true,
        );
        embed.addFields({
          name: "🖥️ Important Panels Access",
          value: hasPanel ? "✅ **GRANTED** (Web Dashboard & Sensitive Panels)" : "❌ Not granted (`%whitelist panel @user`)",
        });
        return message.reply({ embeds: [embed] });
      }

      const panelList = getPanelWhitelist(message.guild.id);
      const modRows = db
        .prepare("SELECT user_id, modules_json FROM antinuke_module_whitelist WHERE guild_id = ?")
        .all(message.guild.id);
      const panelText = panelList.length
        ? panelList.map((r) => `• <@${r.user_id}>`).join("\n")
        : "_Server Owner & Global Owner (`644230438746980355`) only_";
      const modText = modRows.length
        ? modRows
            .map((r) => {
              let arr = [];
              try { arr = JSON.parse(r.modules_json || "[]"); } catch { }
              return `• <@${r.user_id}> — **${arr.length}/${WHITELIST_MODULES.length}** modules (${arr.slice(0, 5).join(", ")}${arr.length > 5 ? "..." : ""})`;
            })
            .join("\n")
        : "_No custom module whitelists set yet. Run `%whitelist add @user`._";

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x6366f1)
            .setTitle(`🛡️ ${message.guild.name} — Whitelist Directory`)
            .addFields(
              { name: "🖥️ Important Panel Whitelist (`%whitelist panel @user`)", value: panelText },
              { name: "☑️ Granular Module Whitelists (`%whitelist add @user`)", value: modText },
            )
            .setFooter({ text: "Default Global Owner (644230438746980355) & Server Owner always have full access." }),
        ],
      });
    }

    // ALL mutations below require Server Owner or Global Owner (644230438746980355)!
    if (!perms.isOwner(message.guild, message.author.id)) {
      return message.reply(perms.denyMessage("owner", "manage `%whitelist panel` or `%whitelist add` permissions"));
    }

    // ---------------- %whitelist panel [@user | add @user | remove @user | list] ----------------
    if (sub === "panel" || sub === "panels") {
      const pSub = (args[2] || "").toLowerCase();
      if (pSub === "list" || !pSub) {
        const list = getPanelWhitelist(message.guild.id);
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(0x38bdf8)
              .setTitle("🖥️ Important Panels Whitelist")
              .setDescription(
                (list.length ? list.map((r) => `• <@${r.user_id}>`).join("\n") : "_Only Server Owner & Global Owner (`644230438746980355`)_") +
                  `\n\nGrant: \`${prefix}whitelist panel @user\`\nRevoke: \`${prefix}whitelist panel remove @user\``,
              ),
          ],
        });
      }

      if (pSub === "remove" || pSub === "del" || pSub === "rm") {
        const target = await resolveUser(message.guild, message, args[3]);
        if (!target) return message.reply(`Usage: \`${prefix}whitelist panel remove @user\``);
        if (perms.isOwner(message.guild, target.id)) {
          return message.reply("🔒 Cannot remove the Server Owner or Global Bot Owner (`644230438746980355`) from Panel Whitelist.");
        }
        removePanelWhitelist(message.guild.id, target.id);
        perms.mutateList(message.guild.id, "whitelistUsers", target.id, "remove");
        return message.reply(`🗑️ Revoked **Important Panel Access** from ${target}.`);
      }

      // Grant Important Panel Access: `%whitelist panel @user` OR `%whitelist panel add @user`
      const targetArg = pSub === "add" ? args[3] : args[2];
      const target = await resolveUser(message.guild, message, targetArg);
      if (!target) return message.reply(`Usage: \`${prefix}whitelist panel @user\``);

      addPanelWhitelist(message.guild.id, target.id, message.author.id);
      perms.mutateList(message.guild.id, "whitelistUsers", target.id, "add");
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x22c55e)
            .setTitle("✅ Important Panels Whitelist Granted")
            .setDescription(
              `${target} has been whitelisted for **Important Panels**:\n` +
                `• 🖥️ **Web Anti-Nuke Control Panel** (Dashboard access)\n` +
                `• 🛡️ **Sensitive Security & Role Panels** (\`/panel\`, \`%antinuke\`, \`%backup\`)\n\n` +
                `To also customize individual Discord moderation/anti-nuke modules (Ban, Kick, Timeout, Nickname, etc.), run:\n` +
                `\`${prefix}whitelist add <@${target.id}>\``,
            )
            .setTimestamp(),
        ],
      });
    }

    // ---------------- %whitelist remove @user ----------------
    if (sub === "remove" || sub === "rm" || sub === "del") {
      const target = await resolveUser(message.guild, message, args[2]);
      if (!target) return message.reply(`Usage: \`${prefix}whitelist remove @user\``);
      if (perms.isOwner(message.guild, target.id)) {
        return message.reply("🔒 Cannot remove the Server Owner or Global Bot Owner (`644230438746980355`).");
      }
      setUserModules(message.guild.id, target.id, [], message.author.id);
      return message.reply(`🗑️ Removed all granular module whitelists for ${target}.`);
    }

    // ---------------- %whitelist add @user (or %whitelist @user / %whitelist edit @user) ----------------
    const targetArg = ["add", "edit", "config", "set"].includes(sub) ? args[2] : args[1];
    const target = await resolveUser(message.guild, message, targetArg);
    if (!target) {
      return message.reply(
        `⚠️ Mention a user to configure their whitelist.\n` +
          `• **Interactive Module Panel:** \`${prefix}whitelist add @user\`\n` +
          `• **Important Panels Access:** \`${prefix}whitelist panel @user\``,
      );
    }

    const existing = getUserModules(message.guild.id, target.id);
    const selectedSet = new Set(existing);
    const sessionId = crypto.randomBytes(5).toString("hex");
    sessions.set(sessionId, {
      guildId: message.guild.id,
      executorId: message.author.id,
      targetId: target.id,
      targetTag: target.username,
      selected: selectedSet,
      createdAt: Date.now(),
    });

    const embed = buildWhitelistEmbed(message.guild, message.author, target, selectedSet, "Whitelist Updated", false);
    const components = buildWhitelistComponents(sessionId, selectedSet, false);
    return message.reply({ embeds: [embed], components });
  });

  function shutdown() {
    clearInterval(sweeper);
  }

  return {
    WHITELIST_MODULES,
    getUserModules,
    setUserModules,
    hasModuleWhitelist,
    shutdown,
  };
}

module.exports = {
  WHITELIST_MODULES,
  ALL_MODULE_KEYS,
  hasModuleWhitelistFromDisk,
  initWhitelistManager,
};
