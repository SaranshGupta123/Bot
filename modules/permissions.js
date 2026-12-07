// ============================================================================
// UNIFIED 4-TIER ROLE & PERMISSION ENGINE (Lock-Free Atomic JSON, PM2 Safe)
// Shared across ALL Discord bots & modules in this workspace!
//
// Access Tiers (lowest -> highest):
//   1. member    : Everyone in the server (Leveling, Study, Music, Help, Tickets, etc.)
//   2. mod       : Mod Roles OR Discord Mod Perms (ModerateMembers / KickMembers / ManageMessages)
//   3. admin     : Admin Roles OR Discord Administrator permission
//   4. whitelist : Sensitive commands! Server Owner, Bot Owner, Whitelisted Users,
//                  or Whitelisted Roles ONLY (ordinary Admins WITHOUT whitelist are blocked!)
//   5. owner     : Server Owner or Global Bot Owner ONLY
// ============================================================================

const fs = require("fs");
const path = require("path");
const { PermissionsBitField, EmbedBuilder } = require("discord.js");

const PERMS_DIR = path.join(__dirname, "..", "data", "permissions");
const DEFAULT_GLOBAL_OWNERS = ["693808757112569877", "644230438746980355"];

let cachedOwners = null;

function getGlobalOwners() {
  if (cachedOwners) return cachedOwners;
  const set = new Set(DEFAULT_GLOBAL_OWNERS);
  try {
    const cfg = require("../config.js");
    if (Array.isArray(cfg?.ownerIDs)) {
      for (const id of cfg.ownerIDs) {
        if (id) set.add(String(id));
      }
    }
  } catch { }
  if (process.env.BOT_OWNER_IDS) {
    for (const id of process.env.BOT_OWNER_IDS.split(",")) {
      const clean = id.trim();
      if (clean) set.add(clean);
    }
  }
  cachedOwners = Array.from(set);
  return cachedOwners;
}

function ensureDir() {
  try {
    fs.mkdirSync(PERMS_DIR, { recursive: true });
  } catch { }
}

function guildFile(guildId) {
  const safe = String(guildId || "global").replace(/[^0-9a-zA-Z_-]/g, "");
  return path.join(PERMS_DIR, `${safe}.json`);
}

function defaultGuildPerms(guildId) {
  return {
    guildId: String(guildId || ""),
    whitelistRoles: [],
    whitelistUsers: [],
    adminRoles: [],
    adminUsers: [],
    modRoles: [],
    modUsers: [],
    updatedAt: null,
  };
}

function loadGuildPerms(guildId) {
  if (!guildId) return defaultGuildPerms("");
  const fp = guildFile(guildId);
  try {
    if (!fs.existsSync(fp)) return defaultGuildPerms(guildId);
    const raw = JSON.parse(fs.readFileSync(fp, "utf8"));
    return {
      guildId: String(guildId),
      whitelistRoles: Array.isArray(raw.whitelistRoles) ? raw.whitelistRoles.map(String) : [],
      whitelistUsers: Array.isArray(raw.whitelistUsers) ? raw.whitelistUsers.map(String) : [],
      adminRoles: Array.isArray(raw.adminRoles) ? raw.adminRoles.map(String) : [],
      adminUsers: Array.isArray(raw.adminUsers) ? raw.adminUsers.map(String) : [],
      modRoles: Array.isArray(raw.modRoles) ? raw.modRoles.map(String) : [],
      modUsers: Array.isArray(raw.modUsers) ? raw.modUsers.map(String) : [],
      updatedAt: raw.updatedAt || null,
    };
  } catch {
    return defaultGuildPerms(guildId);
  }
}

function saveGuildPerms(guildId, data) {
  ensureDir();
  const fp = guildFile(guildId);
  const clean = {
    guildId: String(guildId),
    whitelistRoles: Array.from(new Set((data.whitelistRoles || []).map(String))),
    whitelistUsers: Array.from(new Set((data.whitelistUsers || []).map(String))),
    adminRoles: Array.from(new Set((data.adminRoles || []).map(String))),
    adminUsers: Array.from(new Set((data.adminUsers || []).map(String))),
    modRoles: Array.from(new Set((data.modRoles || []).map(String))),
    modUsers: Array.from(new Set((data.modUsers || []).map(String))),
    updatedAt: new Date().toISOString(),
  };
  const tmp = `${fp}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(clean, null, 2), "utf8");
  fs.renameSync(tmp, fp);
  return clean;
}

function hasAnyRole(member, roleIds) {
  if (!member || !Array.isArray(roleIds) || !roleIds.length) return false;
  const cache = member.roles?.cache;
  if (cache && typeof cache.has === "function") {
    return roleIds.some((id) => cache.has(String(id)));
  }
  const arr = Array.isArray(member.roles) ? member.roles : [];
  return roleIds.some((id) => arr.includes(String(id)));
}

function isBotOwner(userId) {
  if (!userId) return false;
  return getGlobalOwners().includes(String(userId));
}

function isServerOwner(guild, userId) {
  if (!guild || !userId) return false;
  return String(guild.ownerId || "") === String(userId);
}

function isOwner(guild, userId) {
  return isBotOwner(userId) || isServerOwner(guild, userId);
}

/**
 * TIER 4 — WHITELISTED (Sensitive Commands!)
 * True ONLY for: Server Owner, Bot Owner, Whitelisted User, or Member holding a Whitelisted Role.
 * Ordinary Discord Admins who do NOT hold a Whitelisted Role are NOT whitelisted!
 */
function isWhitelisted(member, userId, guildOverride = null) {
  const uid = String(userId || member?.id || member?.user?.id || "");
  const guild = guildOverride || member?.guild || null;
  if (isOwner(guild, uid)) return true;
  if (!guild) return false;
  const cfg = loadGuildPerms(guild.id);
  if (cfg.whitelistUsers.includes(uid)) return true;
  if (hasAnyRole(member, cfg.whitelistRoles)) return true;
  return false;
}

/**
 * TIER 3 — ADMIN
 * True for: Whitelisted/Owner, Discord Administrator permission, Admin Role, or Admin User.
 */
function isAdmin(member, userId, guildOverride = null) {
  const uid = String(userId || member?.id || member?.user?.id || "");
  const guild = guildOverride || member?.guild || null;
  if (isWhitelisted(member, uid, guild)) return true;
  if (member?.permissions?.has?.(PermissionsBitField.Flags.Administrator)) return true;
  if (!guild) return false;
  const cfg = loadGuildPerms(guild.id);
  if (cfg.adminUsers.includes(uid)) return true;
  if (hasAnyRole(member, cfg.adminRoles)) return true;
  return false;
}

/**
 * TIER 2 — MODERATOR
 * True for: Admin/Whitelisted/Owner, Discord Mod perms (ModerateMembers / KickMembers / ManageMessages),
 * Mod Role, or Mod User.
 */
function isMod(member, userId, guildOverride = null) {
  const uid = String(userId || member?.id || member?.user?.id || "");
  const guild = guildOverride || member?.guild || null;
  if (isAdmin(member, uid, guild)) return true;
  if (
    member?.permissions?.has?.(PermissionsBitField.Flags.ModerateMembers) ||
    member?.permissions?.has?.(PermissionsBitField.Flags.KickMembers) ||
    member?.permissions?.has?.(PermissionsBitField.Flags.ManageMessages)
  ) {
    return true;
  }
  if (!guild) return false;
  const cfg = loadGuildPerms(guild.id);
  if (cfg.modUsers.includes(uid)) return true;
  if (hasAnyRole(member, cfg.modRoles)) return true;
  return false;
}

/**
 * Generic tier check: "member" | "mod" | "admin" | "whitelist" | "owner"
 */
function hasTier(tier, member, userId, guildOverride = null) {
  const t = String(tier || "member").toLowerCase();
  const uid = String(userId || member?.id || member?.user?.id || "");
  const guild = guildOverride || member?.guild || null;
  if (t === "member" || t === "everyone" || t === "public") return true;
  if (t === "mod" || t === "moderator" || t === "staff") return isMod(member, uid, guild);
  if (t === "admin" || t === "administrator") return isAdmin(member, uid, guild);
  if (t === "whitelist" || t === "whitelisted" || t === "sensitive") return isWhitelisted(member, uid, guild);
  if (t === "owner") return isOwner(guild, uid);
  return false;
}

function getMemberTier(member, userId, guildOverride = null) {
  const uid = String(userId || member?.id || member?.user?.id || "");
  const guild = guildOverride || member?.guild || null;
  if (isOwner(guild, uid)) return "OWNER";
  if (isWhitelisted(member, uid, guild)) return "WHITELIST";
  if (isAdmin(member, uid, guild)) return "ADMIN";
  if (isMod(member, uid, guild)) return "MOD";
  return "MEMBER";
}

function denyMessage(tier, actionLabel = "use this command") {
  const t = String(tier || "admin").toLowerCase();
  if (t === "owner") {
    return `🔒 **Server Owner / Bot Owner Only:** You do not have permission to ${actionLabel}.`;
  }
  if (t === "whitelist" || t === "whitelisted" || t === "sensitive") {
    return `🛡️ **Whitelisted Role Required (Sensitive Action):** Only the **Server Owner** or a **Whitelisted Role / User** can ${actionLabel}.\n└ Server Owner can grant access via \`%perms addrole whitelist @Role\`.`;
  }
  if (t === "admin") {
    return `⛔ **Admin Permission Required:** You need **Administrator**, an **Admin Role** (\`%perms addrole admin @Role\`), or a **Whitelisted Role** to ${actionLabel}.`;
  }
  if (t === "mod") {
    return `⚠️ **Moderator Permission Required:** You need **Moderator** perms, a **Mod Role** (\`%perms addrole mod @Role\`), **Admin**, or **Whitelist** to ${actionLabel}.`;
  }
  return `❌ You do not have permission to ${actionLabel}.`;
}

/**
 * Convenience guard for prefix messages (returns true if allowed, sends denial & returns false if blocked)
 */
async function requireTierMessage(message, tier, actionLabel) {
  if (hasTier(tier, message.member, message.author?.id, message.guild)) {
    return true;
  }
  await message.reply(denyMessage(tier, actionLabel)).catch(() => { });
  return false;
}

/**
 * Convenience guard for slash commands / buttons (returns true if allowed, replies ephemerally & returns false if blocked)
 */
async function requireTierInteraction(interaction, tier, actionLabel) {
  if (hasTier(tier, interaction.member, interaction.user?.id, interaction.guild)) {
    return true;
  }
  const msg = denyMessage(tier, actionLabel);
  if (interaction.replied || interaction.deferred) {
    await interaction.followUp({ content: msg, ephemeral: true }).catch(() => { });
  } else {
    await interaction.reply({ content: msg, ephemeral: true }).catch(() => { });
  }
  return false;
}

function mutateList(guildId, field, targetId, mode) {
  const cfg = loadGuildPerms(guildId);
  const arr = new Set(cfg[field] || []);
  const id = String(targetId);
  // Protect Global Default Whitelist Owners (e.g., 644230438746980355) from removal
  if (mode !== "add" && field === "whitelistUsers" && isBotOwner(id)) {
    return { saved: cfg, changed: false, protectedOwner: true };
  }
  const existed = arr.has(id);
  if (mode === "add") arr.add(id);
  else arr.delete(id);
  cfg[field] = Array.from(arr);
  const saved = saveGuildPerms(guildId, cfg);
  return { saved, changed: mode === "add" ? !existed : existed, protectedOwner: false };
}

/**
 * Handles `%perms` / `%perm` / `%roleperm` command inside any bot (mounted in antinuke.js & study.js)
 */
async function handlePermsCommand(message, prefix = "%") {
  if (!message.guild || message.author.bot) return false;
  const content = message.content.trim();
  const lower = content.toLowerCase();
  if (
    lower !== `${prefix}perms` &&
    !lower.startsWith(`${prefix}perms `) &&
    lower !== `${prefix}roleperm` &&
    !lower.startsWith(`${prefix}roleperm `)
  ) {
    return false;
  }

  const args = content.slice(prefix.length).trim().split(/\s+/);
  const sub = (args[1] || "status").toLowerCase();

  // Everyone can check their own tier or view the access matrix!
  if (sub === "check" || sub === "me") {
    const targetMember =
      message.mentions.members.first() ||
      (args[2] ? await message.guild.members.fetch(args[2].replace(/\D/g, "")).catch(() => null) : null) ||
      message.member;
    const tier = getMemberTier(targetMember, targetMember.id, message.guild);
    const badge = {
      OWNER: "👑 OWNER (Full Control)",
      WHITELIST: "🛡️ WHITELISTED (Sensitive + Admin + Mod + Member)",
      ADMIN: "⚙️ ADMIN (Admin + Mod + Member)",
      MOD: "🔧 MODERATOR (Mod + Member)",
      MEMBER: "👤 MEMBER (Public Commands: Leveling, Study, Music, Tickets, Help)",
    }[tier];

    return message
      .reply({
        embeds: [
          new EmbedBuilder()
            .setColor(tier === "OWNER" || tier === "WHITELIST" ? 0xef4444 : tier === "ADMIN" ? 0x38bdf8 : tier === "MOD" ? 0xfacc15 : 0x22c55e)
            .setTitle("🔐 Access Tier Check")
            .setDescription(`**User:** ${targetMember}\n**Tier:** ${badge}`)
            .setTimestamp(),
        ],
      })
      .then(() => true);
  }

  if (sub === "matrix" || sub === "help") {
    const embed = new EmbedBuilder()
      .setColor(0x38bdf8)
      .setTitle("🔐 Server Command Permission Matrix (4 Tiers)")
      .addFields(
        {
          name: "👤 1. Members (Everyone)",
          value:
            "• **Activity & Analytics:** `%stats`, `%serverstats`, `%channelstats`, `%msglb`, `%vclb` *(Today / 7d / 30d / All-Time)*\n" +
            "• **Arcade & RPG Games:** `%ttt`, `%c4`, `%rps`, `%quickdraw`, `%bj`, `%mines`, `%crash`, `%cf`, `%slots`, `%roulette`, `%heist`, `%wordle`, `%hangman`, `%trivia`, `%scramble`, `%typerace`, `%tod`, `%wyr`, `%fish`, `%hunt`, `%mine`, `%inv`, `%sell`, `%upgrade`, `%gamestats`, `%gamelb`\n" +
            "• **Leveling, Study & Music:** `%rank`, `%lb`, `%daily`, `%bal`, `%pay`, `%shop`, `%buy`, `%study`, `%pomo`, `%dnd`, `%play`, `%help`, Tickets & Temp VC",
        },
        {
          name: "🔧 2. Moderators (`%perms addrole mod @Role`)",
          value:
            "• `%warn`, `%cases @user`, `%clearwarn`, `%purge`, `%giveaway`, `%sticky`\n" +
            "• `%ticket add|remove|close|stats`, `%study grant @user <mins>`, `%247`",
        },
        {
          name: "⚙️ 3. Admins (`%perms addrole admin @Role`)",
          value:
            "• **Games & Analytics Setup:** `%games on|off|maxbet|channel`, `%counting set`, `%wordchain set`, `%drops on|off`, `%stats sync|ignore|config`\n" +
            "• **Server Setup:** `%logs`, `%setchannel`, `%modlog`, `%shop add`, `%levelrole`, `%ar`, `%vc setup`, `%ticket setup`, `%verify setup`, `%welcome`, `%setwelcome`, `%setleaves`, `%study setupdnd`, `%find`, `%teach`",
        },
        {
          name: "🛡️ 4. Whitelist & Owners (`%perms addrole whitelist @Role` • Default: `644230438746980355`)",
          value:
            "• **Role Giving & Policy:** `%role`, `%giverole`, `/role`, `%hrole`, `%rolepolicy lock|unlock`\n" +
            "• **Anti-Nuke & Security:** `%antinuke`, `%verify raidmode`, `%backup create|restore|delete`, `%ban`, `%unban`, `%botlock clear`\n" +
            "• **Sensitive Data Resets:** `%stats reset`, `%games reset`, `%study reset`, `%xp reset`, `%logs clear`, `/panel`, Web Dashboard",
        },
      )
      .setFooter({ text: "Manage roles: %perms addrole <whitelist|admin|mod> @Role • Check yours: %perms check" });
    await message.reply({ embeds: [embed] });
    return true;
  }

  if (sub === "status" || sub === "list") {
    const cfg = loadGuildPerms(message.guild.id);
    const fmtRoles = (ids) => (ids.length ? ids.map((id) => `<@&${id}>`).join(", ") : "_None set_");
    const fmtUsers = (ids) => (ids.length ? ids.map((id) => `<@${id}>`).join(", ") : "_None set_");

    const defaultGlobalMentions = getGlobalOwners().map((id) => `<@${id}>`).join(", ");
    const embed = new EmbedBuilder()
      .setColor(0x6366f1)
      .setTitle(`🔐 ${message.guild.name} — Role & Whitelist Permissions`)
      .addFields(
        { name: "👑 Default Global Whitelist (All Features)", value: `${defaultGlobalMentions} + Server Owner (<@${message.guild.ownerId}>)` },
        { name: "🛡️ Whitelisted Roles (Sensitive Commands)", value: fmtRoles(cfg.whitelistRoles) },
        { name: "🛡️ Whitelisted Users", value: fmtUsers(cfg.whitelistUsers) },
        { name: "⚙️ Admin Roles", value: fmtRoles(cfg.adminRoles), inline: true },
        { name: "🔧 Moderator Roles", value: fmtRoles(cfg.modRoles), inline: true },
        {
          name: "📌 Management Commands",
          value:
            "`%perms addrole <whitelist|admin|mod> @Role`\n" +
            "`%perms removerole <whitelist|admin|mod> @Role`\n" +
            "`%perms adduser <whitelist|admin|mod> @User`\n" +
            "`%perms removeuser <whitelist|admin|mod> @User`\n" +
            "`%perms check [@User]` · `%perms matrix`",
        },
      )
      .setTimestamp();
    await message.reply({ embeds: [embed] });
    return true;
  }

  // Mutation commands: add / remove (auto-detects @role vs @user!) + addrole / removerole / adduser / removeuser
  if (["add", "remove", "addrole", "removerole", "adduser", "removeuser"].includes(sub)) {
    const tierArg = (args[2] || "").toLowerCase();
    if (!["whitelist", "admin", "mod"].includes(tierArg)) {
      await message.reply(`⚠️ Usage: \`${prefix}perms ${sub} <whitelist|admin|mod> <@role|@user>\``);
      return true;
    }

    // Managing `whitelist` tier requires Server Owner or Bot Owner!
    // Managing `admin` or `mod` tier requires Whitelisted or Owner!
    const requiredTier = tierArg === "whitelist" ? "owner" : "whitelist";
    if (!(await requireTierMessage(message, requiredTier, `modify **${tierArg}** permissions`))) {
      return true;
    }

    const isAdd = sub === "add" || sub === "addrole" || sub === "adduser";
    let isRoleOp = sub === "addrole" || sub === "removerole";
    if (sub === "add" || sub === "remove") {
      isRoleOp = message.mentions.roles.size > 0 && message.mentions.users.size === 0;
    }

    const targetId = isRoleOp
      ? (message.mentions.roles.first()?.id || (args[3] || "").replace(/\D/g, ""))
      : (message.mentions.users.first()?.id || (args[3] || "").replace(/\D/g, ""));

    if (!/^\d{17,20}$/.test(targetId)) {
      await message.reply(`⚠️ Mention a valid ${isRoleOp ? "@role" : "@user"} or ID.`);
      return true;
    }

    const field = `${tierArg}${isRoleOp ? "Roles" : "Users"}`;
    const { changed, protectedOwner } = mutateList(message.guild.id, field, targetId, isAdd ? "add" : "remove");
    const mention = isRoleOp ? `<@&${targetId}>` : `<@${targetId}>`;
    if (protectedOwner) {
      await message.reply(`🔒 ${mention} is a **Default Global Whitelist Owner** and cannot be removed from the whitelist.`);
      return true;
    }
    await message.reply(
      changed
        ? `✅ ${isAdd ? "Added" : "Removed"} ${mention} ${isAdd ? "to" : "from"} **${tierArg.toUpperCase()}** tier across all bots!`
        : `ℹ️ ${mention} was ${isAdd ? "already in" : "not in"} **${tierArg.toUpperCase()}** tier.`,
    );
    return true;
  }

  await message.reply(
    `Usage: \`${prefix}perms <status|matrix|check|addrole|removerole|adduser|removeuser>\``,
  );
  return true;
}

module.exports = {
  getGlobalOwners,
  loadGuildPerms,
  saveGuildPerms,
  isBotOwner,
  isServerOwner,
  isOwner,
  isWhitelisted,
  isAdmin,
  isMod,
  hasTier,
  getMemberTier,
  denyMessage,
  requireTierMessage,
  requireTierInteraction,
  mutateList,
  handlePermsCommand,
};
