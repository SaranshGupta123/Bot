// ============================================================================
// SHARED DUAL-BOT ROLE MANAGER MODULE (Bot 1: Rainfall & Bot 2: HinataCore)
// Allows anyone with Role-Giving power to give/remove/toggle/bulk-assign roles:
//   - Default Full Power: Global Bot Owner (644230438746980355) & Server Owner
//   - Discord Permission: Any member with ManageRoles or Administrator
//   - Unified Tiers: Any Admin or Whitelisted role/user (`%perms`)
//   - Custom Delegation: Any role/user added via `%role allow @Role/@User`
// Enforces role hierarchy for non-owners to prevent privilege escalation.
// ============================================================================

const fs = require("fs");
const path = require("path");
const {
  EmbedBuilder,
  PermissionsBitField,
  SlashCommandBuilder,
  Events,
  MessageFlags,
} = require("discord.js");
const perms = require("./permissions");
const rolePolicy = require("./rolePolicy");

const DATA_FILE = path.join(__dirname, "..", "data", "role_givers.json");
const DEFAULT_GLOBAL_ROLE_OWNERS = new Set(["644230438746980355", "693808757112569877"]);

function loadAllowStore() {
  try {
    if (!fs.existsSync(DATA_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveAllowStore(store) {
  try {
    fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
    const tmp = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(store, null, 2), "utf8");
    fs.renameSync(tmp, DATA_FILE);
  } catch (err) {
    console.error("❌ [RoleManager] Failed saving role_givers.json:", err.message);
  }
}

function getGuildAllow(guildId) {
  const store = loadAllowStore();
  const rec = store[String(guildId)] || {};
  return {
    roles: Array.isArray(rec.roles) ? rec.roles.map(String) : [],
    users: Array.isArray(rec.users) ? rec.users.map(String) : [],
  };
}

function mutateGuildAllow(guildId, kind, targetId, mode) {
  const store = loadAllowStore();
  const gid = String(guildId);
  const cur = getGuildAllow(gid);
  const set = new Set(cur[kind] || []);
  const tid = String(targetId);
  const existed = set.has(tid);
  if (mode === "add") set.add(tid);
  else set.delete(tid);
  store[gid] = {
    roles: kind === "roles" ? Array.from(set) : cur.roles,
    users: kind === "users" ? Array.from(set) : cur.users,
    updatedAt: new Date().toISOString(),
  };
  saveAllowStore(store);
  return { changed: mode === "add" ? !existed : existed, data: store[gid] };
}

function isSuperRoleOwner(guild, userId) {
  const uid = String(userId || "");
  if (!uid) return false;
  if (DEFAULT_GLOBAL_ROLE_OWNERS.has(uid)) return true;
  if (perms.isOwner(guild, uid)) return true;
  return false;
}

/**
 * STRICT WHITELIST-ONLY ROLE GIVING:
 * ONLY returns true for:
 * - Global Bot Owner (`644230438746980355` / `693808757112569877`)
 * - Server Owner (`guild.ownerId`)
 * - Whitelisted Users or Whitelisted Roles (`%perms add whitelist @User/@Role`)
 * - Explicitly Whitelisted Role-Givers (`%role allow @Role/@User`)
 * Ordinary Discord Admins / ManageRoles members WITHOUT whitelist are BLOCKED!
 */
function canGiveRoles(guild, member, userId) {
  const uid = String(userId || member?.id || member?.user?.id || "");
  if (isSuperRoleOwner(guild, uid)) return true;
  if (perms.isWhitelisted(member, uid, guild)) return true;
  if (!guild) return false;
  const allow = getGuildAllow(guild.id);
  if (allow.users.includes(uid)) return true;
  if (member?.roles?.cache) {
    for (const rid of allow.roles) {
      if (member.roles.cache.has(rid)) return true;
    }
  }
  return false;
}

function validateRoleAction({ guild, actorMember, actorId, targetRole }) {
  if (!targetRole) return { ok: false, reason: "❌ Role not found. Mention a `@Role`, provide its Role ID, or type its exact name." };
  if (targetRole.id === guild.id) return { ok: false, reason: "❌ You cannot assign or remove the `@everyone` role." };
  if (targetRole.managed) return { ok: false, reason: `❌ **${targetRole.name}** is a managed integration/booster role and cannot be manually assigned.` };

  const botMe = guild.members.me;
  if (!botMe?.permissions?.has?.(PermissionsBitField.Flags.ManageRoles)) {
    return { ok: false, reason: "❌ I need the **Manage Roles** permission in this server to give/remove roles." };
  }
  if (targetRole.position >= botMe.roles.highest.position) {
    return {
      ok: false,
      reason: `❌ I cannot manage **${targetRole.name}** because it is at or above my highest role (**${botMe.roles.highest.name}**). Drag my role higher in Server Settings → Roles.`,
    };
  }

  // Global Owner (644230438746980355) & Server Owner bypass user-hierarchy checks!
  if (isSuperRoleOwner(guild, actorId)) {
    return { ok: true };
  }

  // Non-owners cannot assign/remove roles at or above their own highest role
  const actorTop = actorMember?.roles?.highest?.position ?? 0;
  if (targetRole.position >= actorTop) {
    return {
      ok: false,
      reason: `⛔ You cannot manage **${targetRole.name}** because it is at or above your highest role (**${actorMember?.roles?.highest?.name || "None"}**).`,
    };
  }

  // Prevent non-Admin/non-Whitelist ManageRoles users from handing out Administrator roles
  const isDangerousAdmin = targetRole.permissions?.has?.(PermissionsBitField.Flags.Administrator);
  if (isDangerousAdmin && !perms.isWhitelisted(actorMember, actorId, guild) && !actorMember?.permissions?.has?.(PermissionsBitField.Flags.Administrator)) {
    return {
      ok: false,
      reason: `🛡️ Only the **Server Owner**, **Global Owner**, or an **Administrator/Whitelisted** staff member can assign roles with **Administrator** permission.`,
    };
  }

  return { ok: true };
}

function resolveRole(guild, token) {
  if (!token) return null;
  const cleanId = String(token).replace(/[^0-9]/g, "");
  if (/^\d{17,20}$/.test(cleanId)) {
    const byId = guild.roles.cache.get(cleanId);
    if (byId) return byId;
  }
  const q = String(token).replace(/^@/, "").trim().toLowerCase();
  if (!q) return null;
  return (
    guild.roles.cache.find((r) => r.name.toLowerCase() === q) ||
    guild.roles.cache.find((r) => r.name.toLowerCase().startsWith(q)) ||
    guild.roles.cache.find((r) => r.name.toLowerCase().includes(q)) ||
    null
  );
}

async function resolveMember(guild, token) {
  if (!token) return null;
  const cleanId = String(token).replace(/[^0-9]/g, "");
  if (/^\d{17,20}$/.test(cleanId)) {
    return (
      guild.members.cache.get(cleanId) ||
      (await guild.members.fetch(cleanId).catch(() => null))
    );
  }
  return null;
}

function buildRoleSlashCommand() {
  return new SlashCommandBuilder()
    .setName("role")
    .setDescription("Give, remove, toggle, inspect, or bulk-assign server roles")
    .setDMPermission(false)
    .addSubcommand((sub) =>
      sub
        .setName("give")
        .setDescription("Give a role to a member")
        .addUserOption((o) => o.setName("user").setDescription("Member to give the role to").setRequired(true))
        .addRoleOption((o) => o.setName("role").setDescription("Role to assign").setRequired(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName("remove")
        .setDescription("Remove a role from a member")
        .addUserOption((o) => o.setName("user").setDescription("Member to remove the role from").setRequired(true))
        .addRoleOption((o) => o.setName("role").setDescription("Role to remove").setRequired(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName("toggle")
        .setDescription("Give a role if missing, or remove it if the member already has it")
        .addUserOption((o) => o.setName("user").setDescription("Target member").setRequired(true))
        .addRoleOption((o) => o.setName("role").setDescription("Role to toggle").setRequired(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName("list")
        .setDescription("List all roles a member currently holds")
        .addUserOption((o) => o.setName("user").setDescription("Member to inspect (defaults to you)")),
    )
    .addSubcommand((sub) =>
      sub
        .setName("info")
        .setDescription("Show details about a role")
        .addRoleOption((o) => o.setName("role").setDescription("Role to inspect").setRequired(true)),
    )
    .addSubcommand((sub) =>
      sub
        .setName("all")
        .setDescription("Give a role to all humans, bots, or members (Admin / Owner)")
        .addRoleOption((o) => o.setName("role").setDescription("Role to assign to everyone").setRequired(true))
        .addStringOption((o) =>
          o
            .setName("filter")
            .setDescription("Who should receive the role")
            .addChoices(
              { name: "Humans Only (Recommended)", value: "humans" },
              { name: "Bots Only", value: "bots" },
              { name: "Everyone (Humans + Bots)", value: "all" },
            ),
        ),
    )
    .addSubcommand((sub) =>
      sub
        .setName("access")
        .setDescription("Show who has permission to give roles in this server"),
    );
}

function buildRoleInfoEmbed(role) {
  const important = role.permissions
    .toArray()
    .filter((p) =>
      ["Administrator", "ManageGuild", "ManageRoles", "ManageChannels", "BanMembers", "KickMembers", "ModerateMembers", "ManageMessages"].includes(p),
    );
  return new EmbedBuilder()
    .setColor(role.color || 0x5865f2)
    .setTitle(`🎭 Role Info — ${role.name}`)
    .addFields(
      { name: "Role", value: `${role}`, inline: true },
      { name: "Role ID", value: `\`${role.id}\``, inline: true },
      { name: "Members", value: `**${role.members.size}**`, inline: true },
      { name: "Position", value: `#${role.position}`, inline: true },
      { name: "Color", value: `\`${role.hexColor}\``, inline: true },
      { name: "Mentionable / Hoisted", value: `${role.mentionable ? "Yes" : "No"} / ${role.hoist ? "Yes" : "No"}`, inline: true },
      { name: "Key Permissions", value: important.length ? important.map((p) => `\`${p}\``).join(", ") : "_Standard Member_" },
    )
    .setTimestamp();
}

function buildAccessEmbed(guild) {
  const allow = getGuildAllow(guild.id);
  const fmtRoles = allow.roles.length ? allow.roles.map((id) => `<@&${id}>`).join(", ") : "_None added_";
  const fmtUsers = allow.users.length ? allow.users.map((id) => `<@${id}>`).join(", ") : "_None added_";

  return new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`🎭 Strict Whitelist-Only Role Powers — ${guild.name}`)
    .setDescription(
      "**Strict Mode Active:** No bot gives roles automatically (`%rolepolicy status`). Only explicit commands from **Whitelisted** users can give/remove roles:\n" +
      "1. **Server Owner** & **Global Bot Owner (`644230438746980355`)** *(default full powers)*\n" +
      "2. **Whitelisted Users / Whitelisted Roles** (`%perms add whitelist @User/@Role`)\n" +
      "3. **Delegated Role-Givers** added below via `%role allow @Role/@User`",
    )
    .addFields(
      { name: "🎭 Delegated Role-Giver Roles", value: fmtRoles },
      { name: "👤 Delegated Role-Giver Users", value: fmtUsers },
    )
    .setTimestamp();
}

async function runBulkRole({ guild, actorMember, actorId, role, filter = "humans", mode = "give" }) {
  const check = validateRoleAction({ guild, actorMember, actorId, targetRole: role });
  if (!check.ok) return { ok: false, message: check.reason };

  await guild.members.fetch().catch(() => { });
  const targets = guild.members.cache.filter((m) => {
    if (filter === "humans" && m.user.bot) return false;
    if (filter === "bots" && !m.user.bot) return false;
    return mode === "give" ? !m.roles.cache.has(role.id) : m.roles.cache.has(role.id);
  });

  let updated = 0;
  let failed = 0;
  for (const m of targets.values()) {
    try {
      if (mode === "give") {
        await m.roles.add(role.id, `Bulk role give by ${actorMember?.user?.tag || actorId}`);
      } else {
        await m.roles.remove(role.id, `Bulk role remove by ${actorMember?.user?.tag || actorId}`);
      }
      updated++;
    } catch {
      failed++;
    }
  }
  return {
    ok: true,
    updated,
    failed,
    totalMatched: targets.size,
  };
}

/**
 * Mounts Role Manager onto either Bot 1 (`mode: "primary"`) or Bot 2 (`mode: "secondary"`).
 * - Bot 1 ("primary"): handles `%role`, `%giverole`, `%takerole`, `%roleall`
 * - Bot 2 ("secondary"): handles `/role` slash command + `%hrole`, `%role2`, `%giverole2`, `%takerole2`
 *   AND automatically handles `%role` / `%giverole` / `%takerole` / `%roleall` if Bot 1 is NOT in the guild!
 */
function initRoleManagerModule(ctx) {
  const {
    client,
    prefix = "%",
    mode = "primary",
    botLabel = mode === "primary" ? "Rainfall" : "HinataCore",
    primaryBotId = process.env.CLIENT_ID1 || null,
  } = ctx;

  // Prefix commands
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    const raw = message.content.trim();
    if (!raw.startsWith(prefix)) return;

    // Handle `%rolepolicy` on Bot 1 (or Bot 2 if Bot 1 isn't in the server)
    if (raw.toLowerCase() === `${prefix}rolepolicy` || raw.toLowerCase().startsWith(`${prefix}rolepolicy `)) {
      if (mode === "primary" || !primaryBotId || !message.guild.members.cache.has(primaryBotId)) {
        if (await rolePolicy.handleRolePolicyCommand(message, prefix)) return;
      }
      return;
    }

    const args = raw.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args.shift() || "").toLowerCase();

    const PRIMARY_CMDS = new Set(["role", "giverole", "takerole", "roleall"]);
    const SECONDARY_CMDS = new Set(["hrole", "role2", "giverole2", "takerole2"]);

    if (mode === "primary") {
      if (!PRIMARY_CMDS.has(cmd)) return;
    } else {
      if (!SECONDARY_CMDS.has(cmd) && !PRIMARY_CMDS.has(cmd)) return;
      // Avoid duplicate reply if Bot 1 (primary) is ALSO in this server!
      if (PRIMARY_CMDS.has(cmd) && primaryBotId && message.guild.members.cache.has(primaryBotId)) {
        return;
      }
    }

    const guild = message.guild;
    const actor = message.member;
    const actorId = message.author.id;

    // Normalize shortcut aliases into (sub, restArgs)
    let sub = "";
    let rest = args;
    if (cmd === "giverole" || cmd === "giverole2") {
      sub = "give";
    } else if (cmd === "takerole" || cmd === "takerole2") {
      sub = "remove";
    } else if (cmd === "roleall") {
      sub = "all";
    } else {
      sub = (args.shift() || "help").toLowerCase();
      rest = args;
    }

    const pCmd = mode === "primary" ? `${prefix}role` : `${prefix}hrole`;

    if (sub === "help") {
      const embed = new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(`🎭 Role Giving Commands (${botLabel})`)
        .setDescription(
          "Available to **Server Owner**, **Global Owner (`644230438746980355`)**, anyone with **Manage Roles / Admin**, `%perms` Admins/Whitelist, or delegated Role-Givers:",
        )
        .addFields(
          {
            name: "Give / Remove / Toggle Roles",
            value:
              `\`${pCmd} give @User @Role [@Role2]\` *(or \`${prefix}giverole @User @Role\`)*\n` +
              `\`${pCmd} remove @User @Role [@Role2]\` *(or \`${prefix}takerole @User @Role\`)*\n` +
              `\`${pCmd} toggle @User @Role\``,
          },
          {
            name: "Bulk & Inspection",
            value:
              `\`${pCmd} all @Role [humans|bots|all]\` *(Admin/Owner)*\n` +
              `\`${pCmd} removeall @Role [humans|bots|all]\` *(Admin/Owner)*\n` +
              `\`${pCmd} list [@User]\` · \`${pCmd} info @Role\``,
          },
          {
            name: "Delegate Role-Giving Powers (Owner / Whitelist)",
            value:
              `\`${pCmd} allow @Role/@User\` · \`${pCmd} disallow @Role/@User\` · \`${pCmd} access\``,
          },
        );
      return message.reply({ embeds: [embed] });
    }

    if (sub === "access") {
      return message.reply({ embeds: [buildAccessEmbed(guild)] });
    }

    if (sub === "list") {
      const target =
        message.mentions.members.first() ||
        (rest[0] ? await resolveMember(guild, rest[0]) : null) ||
        actor;
      const roles = target.roles.cache
        .filter((r) => r.id !== guild.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => `${r}`);
      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle(`🎭 Roles for ${target.user.tag} (${roles.length})`)
        .setDescription(roles.length ? roles.join(" ").slice(0, 4000) : "_No roles assigned._");
      return message.reply({ embeds: [embed] });
    }

    if (sub === "info") {
      const role = message.mentions.roles.first() || resolveRole(guild, rest.join(" "));
      if (!role) return message.reply(`⚠️ Usage: \`${pCmd} info @Role\``);
      return message.reply({ embeds: [buildRoleInfoEmbed(role)] });
    }

    // Delegate role-giving permissions (Owner / Whitelist / 644230438746980355)
    if (sub === "allow" || sub === "disallow") {
      if (!isSuperRoleOwner(guild, actorId) && !perms.isWhitelisted(actor, actorId, guild)) {
        return message.reply(perms.denyMessage("whitelist", "manage delegated Role-Givers"));
      }
      const modeOp = sub === "allow" ? "add" : "remove";
      const roleMention = message.mentions.roles.first();
      const userMention = message.mentions.users.first();
      if (!roleMention && !userMention) {
        return message.reply(`⚠️ Mention a \`@Role\` or \`@User\`. Example: \`${pCmd} ${sub} @Staff\``);
      }
      const kind = roleMention ? "roles" : "users";
      const tid = roleMention ? roleMention.id : userMention.id;
      const { changed } = mutateGuildAllow(guild.id, kind, tid, modeOp);
      const label = roleMention ? `<@&${tid}>` : `<@${tid}>`;
      return message.reply(
        changed
          ? `✅ ${modeOp === "add" ? "Granted" : "Revoked"} Role-Giving power ${modeOp === "add" ? "to" : "from"} ${label} across **both bots**!`
          : `ℹ️ ${label} was ${modeOp === "add" ? "already" : "not"} in the Role-Givers list.`,
      );
    }

    // All remaining subcommands require strict Whitelisted / Owner power!
    if (!canGiveRoles(guild, actor, actorId)) {
      return message.reply(
        "🛡️ **Whitelisted Access Required:** Only the **Server Owner**, **Global Owner (`644230438746980355`)**, or a **Whitelisted** person (`%perms add whitelist @User` or `%role allow @User`) can give or remove roles.",
      );
    }

    if (sub === "give" || sub === "add" || sub === "remove" || sub === "take" || sub === "toggle") {
      const target =
        message.mentions.members.first() ||
        (rest[0] ? await resolveMember(guild, rest[0]) : null);
      if (!target) {
        return message.reply(`⚠️ Mention a valid member or User ID. Example: \`${pCmd} ${sub} @User @Role\``);
      }

      // Collect 1 or more roles (mentioned roles first, or fallback by ID/name after user arg)
      const mentionedRoles = Array.from(message.mentions.roles.values());
      let rolesToProcess = mentionedRoles;
      if (!rolesToProcess.length && rest.length >= 2) {
        const byNameOrId = resolveRole(guild, rest.slice(1).join(" "));
        if (byNameOrId) rolesToProcess = [byNameOrId];
      }
      if (!rolesToProcess.length) {
        return message.reply(`⚠️ Mention at least one \`@Role\` (or provide Role ID/name). Example: \`${pCmd} ${sub} @User @VIP\``);
      }

      const succeeded = [];
      const errors = [];

      for (const role of rolesToProcess) {
        const check = validateRoleAction({ guild, actorMember: actor, actorId, targetRole: role });
        if (!check.ok) {
          errors.push(check.reason);
          continue;
        }
        const alreadyHas = target.roles.cache.has(role.id);
        const shouldAdd = sub === "give" || sub === "add" || (sub === "toggle" && !alreadyHas);

        try {
          if (shouldAdd) {
            if (alreadyHas) {
              errors.push(`ℹ️ ${target} already has ${role}.`);
            } else {
              await target.roles.add(role.id, `Given by ${message.author.tag} via ${botLabel}`);
              succeeded.push(`➕ Added ${role}`);
            }
          } else {
            if (!alreadyHas) {
              errors.push(`ℹ️ ${target} does not have ${role}.`);
            } else {
              await target.roles.remove(role.id, `Removed by ${message.author.tag} via ${botLabel}`);
              succeeded.push(`➖ Removed ${role}`);
            }
          }
        } catch (err) {
          errors.push(`❌ Failed on ${role}: ${err.message}`);
        }
      }

      const embed = new EmbedBuilder()
        .setColor(succeeded.length ? 0x22c55e : 0xef4444)
        .setTitle(`🎭 Role Update — ${target.user.tag}`)
        .setDescription(
          [...succeeded, ...errors].join("\n").slice(0, 4000),
        )
        .setFooter({ text: `Action by ${message.author.tag} • ${botLabel}` })
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    if (sub === "all" || sub === "removeall") {
      // Bulk role assign/remove requires Whitelist, Server Owner, or Global Owner (644230438746980355)
      if (!isSuperRoleOwner(guild, actorId) && !perms.isWhitelisted(actor, actorId, guild)) {
        return message.reply(perms.denyMessage("whitelist", "bulk assign or remove roles across the server"));
      }
      const role = message.mentions.roles.first() || resolveRole(guild, rest[0]);
      if (!role) return message.reply(`⚠️ Usage: \`${pCmd} ${sub} @Role [humans|bots|all]\``);
      const filterArg = (rest[1] || "humans").toLowerCase();
      const filter = ["humans", "bots", "all"].includes(filterArg) ? filterArg : "humans";

      const statusMsg = await message.reply(
        `⏳ ${sub === "all" ? "Giving" : "Removing"} ${role} ${sub === "all" ? "to" : "from"} **${filter}**...`,
      );
      const res = await runBulkRole({
        guild,
        actorMember: actor,
        actorId,
        role,
        filter,
        mode: sub === "all" ? "give" : "remove",
      });
      if (!res.ok) return statusMsg.edit(res.message);
      return statusMsg.edit(
        `✅ Bulk role ${sub === "all" ? "grant" : "removal"} complete for ${role} (**${filter}**): **${res.updated}** updated${res.failed ? `, ${res.failed} failed` : ""}.`,
      );
    }

    return message.reply(`⚠️ Unknown subcommand. Run \`${pCmd} help\` to see all role-giving examples.`);
  });

  // Slash command handler (`/role ...`) — used when registered on the client (Bot 2)
  async function handleRoleSlashInteraction(interaction) {
    if (!interaction.isChatInputCommand() || interaction.commandName !== "role") return false;
    if (!interaction.guild) return true;

    const guild = interaction.guild;
    const actor = interaction.member;
    const actorId = interaction.user.id;
    const sub = interaction.options.getSubcommand();

    if (sub === "access") {
      await interaction.reply({ embeds: [buildAccessEmbed(guild)], flags: MessageFlags.Ephemeral });
      return true;
    }

    if (sub === "list") {
      const targetUser = interaction.options.getUser("user") || interaction.user;
      const target = await guild.members.fetch(targetUser.id).catch(() => null);
      if (!target) {
        await interaction.reply({ content: "❌ Member not found in this server.", flags: MessageFlags.Ephemeral });
        return true;
      }
      const roles = target.roles.cache
        .filter((r) => r.id !== guild.id)
        .sort((a, b) => b.position - a.position)
        .map((r) => `${r}`);
      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle(`🎭 Roles for ${target.user.tag} (${roles.length})`)
        .setDescription(roles.length ? roles.join(" ").slice(0, 4000) : "_No roles assigned._");
      await interaction.reply({ embeds: [embed] });
      return true;
    }

    if (sub === "info") {
      const role = interaction.options.getRole("role", true);
      await interaction.reply({ embeds: [buildRoleInfoEmbed(role)] });
      return true;
    }

    if (!canGiveRoles(guild, actor, actorId)) {
      await interaction.reply({
        content: "🛡️ **Whitelisted Access Required:** Only the **Server Owner**, **Global Owner (`644230438746980355`)**, or a **Whitelisted** person can use `/role`.",
        flags: MessageFlags.Ephemeral,
      });
      return true;
    }

    if (sub === "give" || sub === "remove" || sub === "toggle") {
      const targetUser = interaction.options.getUser("user", true);
      const role = interaction.options.getRole("role", true);
      const target = await guild.members.fetch(targetUser.id).catch(() => null);
      if (!target) {
        await interaction.reply({ content: "❌ Member not found in this server.", flags: MessageFlags.Ephemeral });
        return true;
      }

      const check = validateRoleAction({ guild, actorMember: actor, actorId, targetRole: role });
      if (!check.ok) {
        await interaction.reply({ content: check.reason, flags: MessageFlags.Ephemeral });
        return true;
      }

      const alreadyHas = target.roles.cache.has(role.id);
      const shouldAdd = sub === "give" || (sub === "toggle" && !alreadyHas);

      try {
        if (shouldAdd) {
          if (alreadyHas) {
            await interaction.reply({ content: `ℹ️ ${target} already has ${role}.`, flags: MessageFlags.Ephemeral });
            return true;
          }
          await target.roles.add(role.id, `Given by ${interaction.user.tag} via ${botLabel} (/role)`);
          await interaction.reply({
            embeds: [
              new EmbedBuilder()
                .setColor(0x22c55e)
                .setTitle("🎭 Role Granted")
                .setDescription(`➕ Gave ${role} to ${target}.`)
                .setFooter({ text: `Action by ${interaction.user.tag} • ${botLabel}` })
                .setTimestamp(),
            ],
          });
        } else {
          if (!alreadyHas) {
            await interaction.reply({ content: `ℹ️ ${target} does not have ${role}.`, flags: MessageFlags.Ephemeral });
            return true;
          }
          await target.roles.remove(role.id, `Removed by ${interaction.user.tag} via ${botLabel} (/role)`);
          await interaction.reply({
            embeds: [
              new EmbedBuilder()
                .setColor(0xf59e0b)
                .setTitle("🎭 Role Removed")
                .setDescription(`➖ Removed ${role} from ${target}.`)
                .setFooter({ text: `Action by ${interaction.user.tag} • ${botLabel}` })
                .setTimestamp(),
            ],
          });
        }
      } catch (err) {
        await interaction.reply({ content: `❌ Failed updating role: ${err.message}`, flags: MessageFlags.Ephemeral });
      }
      return true;
    }

    if (sub === "all") {
      if (!isSuperRoleOwner(guild, actorId) && !perms.isWhitelisted(actor, actorId, guild)) {
        await interaction.reply({
          content: perms.denyMessage("whitelist", "bulk assign roles across the server"),
          flags: MessageFlags.Ephemeral,
        });
        return true;
      }
      const role = interaction.options.getRole("role", true);
      const filter = interaction.options.getString("filter") || "humans";
      await interaction.deferReply();
      const res = await runBulkRole({ guild, actorMember: actor, actorId, role, filter, mode: "give" });
      if (!res.ok) return interaction.editReply(res.message);
      await interaction.editReply(
        `✅ Gave ${role} to **${res.updated}** member(s) (**${filter}**)${res.failed ? ` (${res.failed} failed)` : ""}.`,
      );
      return true;
    }

    return false;
  }

  return {
    canGiveRoles,
    isSuperRoleOwner,
    validateRoleAction,
    getGuildAllow,
    mutateGuildAllow,
    handleRoleSlashInteraction,
  };
}

module.exports = {
  initRoleManagerModule,
  buildRoleSlashCommand,
  canGiveRoles,
  isSuperRoleOwner,
  validateRoleAction,
  getGuildAllow,
  mutateGuildAllow,
};
