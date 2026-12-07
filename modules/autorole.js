// ============================================================================
// AUTO-ROLE ON SERVER JOIN MODULE (Human Roles + Optional Bot Roles + Toggle)
// Lets Admins automatically assign role(s) when members join — and turn it
// ON or OFF anytime!
//
// Commands:
//   %autorole add @Role           — Add role given to new human members
//   %autorole remove @Role        — Remove a human auto-role
//   %autorole bot add|remove @Role — Optional auto-roles for new bots
//   %autorole on | off            — Enable or disable Auto-Role completely
//   %autorole delay <0-300>       — Optional delay (seconds) before assigning
//   %autorole status              — Show configured roles & ON/OFF status
//   %autorole clear               — Wipe all configured auto-roles (Whitelist)
// ============================================================================

const fs = require("fs");
const path = require("path");
const { EmbedBuilder, Events, PermissionsBitField } = require("discord.js");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const rolePolicy = require("./rolePolicy");

const AUTOROLE_DIR = path.join(__dirname, "..", "data", "autoroles");

const DANGEROUS_AUTOROLE_PERMS = [
  PermissionsBitField.Flags.Administrator,
  PermissionsBitField.Flags.BanMembers,
  PermissionsBitField.Flags.KickMembers,
  PermissionsBitField.Flags.ManageGuild,
  PermissionsBitField.Flags.ManageRoles,
  PermissionsBitField.Flags.ManageChannels,
];

function ensureDir() {
  try {
    fs.mkdirSync(AUTOROLE_DIR, { recursive: true });
  } catch { }
}

function guildFile(guildId) {
  const safe = String(guildId || "global").replace(/[^0-9a-zA-Z_-]/g, "");
  return path.join(AUTOROLE_DIR, `${safe}.json`);
}

function getAutoRoleConfig(guildId) {
  const fp = guildFile(guildId);
  try {
    if (!fs.existsSync(fp)) {
      return {
        guildId: String(guildId),
        enabled: false,
        humanRoles: [],
        botRoles: [],
        delaySeconds: 0,
      };
    }
    const raw = JSON.parse(fs.readFileSync(fp, "utf8"));
    return {
      guildId: String(guildId),
      enabled: Boolean(raw.enabled),
      humanRoles: Array.isArray(raw.humanRoles) ? raw.humanRoles.map(String) : [],
      botRoles: Array.isArray(raw.botRoles) ? raw.botRoles.map(String) : [],
      delaySeconds: Math.max(0, Math.min(300, Number(raw.delaySeconds) || 0)),
    };
  } catch {
    return { guildId: String(guildId), enabled: false, humanRoles: [], botRoles: [], delaySeconds: 0 };
  }
}

function saveAutoRoleConfig(guildId, patch) {
  ensureDir();
  const cur = getAutoRoleConfig(guildId);
  const next = {
    guildId: String(guildId),
    enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
    humanRoles: Array.isArray(patch.humanRoles) ? Array.from(new Set(patch.humanRoles.map(String))) : cur.humanRoles,
    botRoles: Array.isArray(patch.botRoles) ? Array.from(new Set(patch.botRoles.map(String))) : cur.botRoles,
    delaySeconds: patch.delaySeconds !== undefined ? Math.max(0, Math.min(300, Number(patch.delaySeconds) || 0)) : cur.delaySeconds,
    updatedAt: new Date().toISOString(),
  };
  const fp = guildFile(guildId);
  const tmp = `${fp}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), "utf8");
  fs.renameSync(tmp, fp);
  return next;
}

function initAutoRoleModule(ctx) {
  const { client, prefix = "%", logEvent } = ctx;

  // Assign roles automatically when a member joins!
  client.on(Events.GuildMemberAdd, async (member) => {
    try {
      if (!rolePolicy.isAutoRoleAllowed(member.guild.id, "autorole")) return;
      const cfg = getAutoRoleConfig(member.guild.id);
      if (!cfg.enabled) return;

      const targetRoleIds = member.user.bot ? cfg.botRoles : cfg.humanRoles;
      if (!targetRoleIds.length) return;

      const assignNow = async () => {
        // Re-fetch member in case they left during delay
        const fresh = await member.guild.members.fetch(member.id).catch(() => null);
        if (!fresh) return;
        const botMe = member.guild.members.me;
        if (!botMe?.permissions.has(PermissionsBitField.Flags.ManageRoles)) return;

        const added = [];
        for (const roleId of targetRoleIds) {
          const role = member.guild.roles.cache.get(roleId);
          if (!role) continue;
          if (role.position >= botMe.roles.highest.position) continue;
          if (fresh.roles.cache.has(roleId)) continue;
          const ok = await fresh.roles.add(role, "Auto-Role on server join").then(() => true).catch(() => false);
          if (ok) added.push(role);
        }

        if (added.length) {
          const roleText = added.map((r) => `<@&${r.id}>`).join(", ");
          // Log to dedicated autorole channel if routed, AND to master server logger!
          const routedCh = channelRouter.resolveRouteChannel(member.guild, "autorole", null);
          if (routedCh?.isTextBased?.()) {
            routedCh.send({
              embeds: [
                new EmbedBuilder()
                  .setColor(0x22c55e)
                  .setTitle("🎭 Auto-Role Assigned")
                  .setDescription(`${fresh} joined and received: ${roleText}`)
                  .setTimestamp(),
              ],
            }).catch(() => { });
          }
          if (typeof logEvent === "function") {
            logEvent(member.guild, "members", new EmbedBuilder()
              .setColor(0x22c55e)
              .setTitle("🎭 Auto-Role Given on Join")
              .setDescription(`**Member:** ${fresh} (\`${fresh.id}\`)\n**Roles Added:** ${roleText}`)
              .setTimestamp());
          }
        }
      };

      if (cfg.delaySeconds > 0) {
        setTimeout(() => assignNow().catch(() => { }), cfg.delaySeconds * 1000);
      } else {
        await assignNow();
      }
    } catch { }
  });

  // Commands: %autorole ...
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const raw = message.content.trim();
    const lower = raw.toLowerCase();
    if (lower !== `${prefix}autorole` && !lower.startsWith(`${prefix}autorole `)) return;

    const args = raw.slice(prefix.length).trim().split(/\s+/);
    const sub = (args[1] || "status").toLowerCase();

    if (sub === "status" || sub === "list" || sub === "help") {
      const cfg = getAutoRoleConfig(message.guild.id);
      const embed = new EmbedBuilder()
        .setColor(cfg.enabled ? 0x22c55e : 0xef4444)
        .setTitle(`🎭 ${message.guild.name} — Auto-Role on Join`)
        .addFields(
          { name: "Status", value: cfg.enabled ? "🟢 **ENABLED**" : "🔴 **DISABLED**", inline: true },
          { name: "Assign Delay", value: `**${cfg.delaySeconds}s**`, inline: true },
          {
            name: "👤 Human Auto-Roles",
            value: cfg.humanRoles.length ? cfg.humanRoles.map((id) => `<@&${id}>`).join(", ") : "_None configured_",
          },
          {
            name: "🤖 Bot Auto-Roles",
            value: cfg.botRoles.length ? cfg.botRoles.map((id) => `<@&${id}>`).join(", ") : "_None configured_",
          },
          {
            name: "📌 Commands (Admin)",
            value:
              `\`${prefix}autorole add @Role\` / \`${prefix}autorole remove @Role\`\n` +
              `\`${prefix}autorole bot add @Role\` / \`${prefix}autorole bot remove @Role\`\n` +
              `\`${prefix}autorole on\` / \`${prefix}autorole off\` · \`${prefix}autorole delay <0-300>\`\n` +
              `\`${prefix}autorole clear\` *(Whitelist only)*`,
          },
        )
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    if (sub === "clear" || sub === "reset") {
      if (!(await perms.requireTierMessage(message, "whitelist", "clear all Auto-Role settings"))) return;
      saveAutoRoleConfig(message.guild.id, { enabled: false, humanRoles: [], botRoles: [], delaySeconds: 0 });
      return message.reply("🗑️ Cleared all Auto-Roles and disabled Auto-Role on join.");
    }

    if (!(await perms.requireTierMessage(message, "admin", "configure Auto-Role on join"))) return;

    if (sub === "on" || sub === "enable") {
      const cfg = saveAutoRoleConfig(message.guild.id, { enabled: true });
      return message.reply(
        `🟢 **Auto-Role ENABLED!** New joins will automatically receive ${cfg.humanRoles.length ? cfg.humanRoles.map((id) => `<@&${id}>`).join(", ") : "_(add a role with `%autorole add @Role`)_"}.`,
      );
    }

    if (sub === "off" || sub === "disable") {
      saveAutoRoleConfig(message.guild.id, { enabled: false });
      return message.reply("🔴 **Auto-Role DISABLED.** Saved roles are kept in case you re-enable later (`%autorole on`).");
    }

    if (sub === "delay") {
      const sec = parseInt(args[2], 10);
      if (Number.isNaN(sec) || sec < 0 || sec > 300) {
        return message.reply(`Usage: \`${prefix}autorole delay <0-300>\` (seconds)`);
      }
      saveAutoRoleConfig(message.guild.id, { delaySeconds: sec });
      return message.reply(`⏱️ Auto-Role assignment delay set to **${sec} second(s)**.`);
    }

    if (sub === "add" || sub === "remove" || sub === "bot") {
      const isBotTarget = sub === "bot";
      const op = isBotTarget ? (args[2] || "").toLowerCase() : sub;
      if (!["add", "remove"].includes(op)) {
        return message.reply(`Usage: \`${prefix}autorole ${isBotTarget ? "bot " : ""}<add|remove> @Role\``);
      }
      const role =
        message.mentions.roles.first() ||
        message.guild.roles.cache.get((args[isBotTarget ? 3 : 2] || "").replace(/\D/g, ""));
      if (!role || role.id === message.guild.id || role.managed) {
        return message.reply("⚠️ Mention a valid assignable server role (not `@everyone` or a managed bot role).");
      }

      // Security safeguard: block adding dangerous Admin/Ban/ManageRoles auto-roles!
      if (op === "add" && DANGEROUS_AUTOROLE_PERMS.some((p) => role.permissions.has(p))) {
        return message.reply("🛡️ **Security Block:** Refusing to set a role with dangerous Admin/Moderation permissions as an automatic join role!");
      }

      const cfg = getAutoRoleConfig(message.guild.id);
      const field = isBotTarget ? "botRoles" : "humanRoles";
      const set = new Set(cfg[field]);
      if (op === "add") {
        set.add(role.id);
        saveAutoRoleConfig(message.guild.id, { [field]: Array.from(set), enabled: true });
        return message.reply(
          `✅ Added ${role} to **${isBotTarget ? "Bot" : "Member"} Auto-Roles** (Auto-Role is now **ON**! Disable anytime with \`${prefix}autorole off\`).`,
        );
      } else {
        set.delete(role.id);
        saveAutoRoleConfig(message.guild.id, { [field]: Array.from(set) });
        return message.reply(`🗑️ Removed ${role} from **${isBotTarget ? "Bot" : "Member"} Auto-Roles**.`);
      }
    }

    return message.reply(`Usage: \`${prefix}autorole <add|remove|bot|on|off|delay|status|clear>\``);
  });

  return { getAutoRoleConfig, saveAutoRoleConfig };
}

module.exports = { initAutoRoleModule, getAutoRoleConfig, saveAutoRoleConfig };
