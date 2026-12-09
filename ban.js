require("dotenv").config();

const fs = require("fs");
const path = require("path");
const botLock = require("./modules/botLock");
const perms = require("./modules/permissions");
const { hasModuleWhitelistFromDisk } = require("./modules/whitelistManager");
botLock.registerBotProcess("ban.js");
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  EmbedBuilder,
  Events,
} = require("discord.js");

const BOT_TOKEN = process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN1;
if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN is missing from .env");
  process.exit(1);
}

const DEFAULT_PROTECTED_OWNERS = ["644230438746980355"];
let ownerIDs = [...DEFAULT_PROTECTED_OWNERS];
try {
  const cfg = require("./config.js");
  if (Array.isArray(cfg.ownerIDs)) {
    ownerIDs = Array.from(new Set([...DEFAULT_PROTECTED_OWNERS, ...cfg.ownerIDs]));
  }
} catch {
  ownerIDs = [...DEFAULT_PROTECTED_OWNERS];
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const PREFIX = "%";
const DISABLED_FILE = path.join(__dirname, "ban-disabled.json");

function loadDisabledGuilds() {
  try {
    if (!fs.existsSync(DISABLED_FILE)) {
      fs.writeFileSync(DISABLED_FILE, JSON.stringify([], null, 2), "utf8");
      return new Set();
    }
    const parsed = JSON.parse(fs.readFileSync(DISABLED_FILE, "utf8"));
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch (err) {
    console.error("❌ Failed to load ban-disabled.json:", err.message);
    return new Set();
  }
}

const disabledGuilds = loadDisabledGuilds();

function saveDisabledGuilds() {
  try {
    const tmp = `${DISABLED_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify([...disabledGuilds], null, 2), "utf8");
    fs.renameSync(tmp, DISABLED_FILE);
  } catch (err) {
    console.error("❌ Failed to save ban-disabled.json:", err.message);
  }
}

function canManageBanBot(message) {
  // Sensitive ban/unban actions require Whitelisted Role/User, granular 'ban' whitelist, or Server/Bot Owner!
  return (
    perms.isWhitelisted(message.member, message.author.id, message.guild) ||
    hasModuleWhitelistFromDisk(message.guild?.id, message.author.id, "ban")
  );
}

client.once(Events.ClientReady, (c) => {
  console.log(`✅ Ban & Unban module online as ${c.user.tag} (${disabledGuilds.size} server(s) disabled)`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  const args = message.content.trim().split(/\s+/);
  const cmd = (args[0] || "").toLowerCase();
  const sub = (args[1] || "").toLowerCase();
  const guildId = message.guild.id;

  // Per-server Stop / Start / Status
  const isStopCmd =
    cmd === `${PREFIX}banstop` ||
    (cmd === `${PREFIX}ban` && ["stop", "off", "disable"].includes(sub));

  if (isStopCmd) {
    if (!(await perms.requireTierMessage(message, "whitelist", "stop the ban system"))) return;
    if (disabledGuilds.has(guildId)) {
      return message.reply(`⚠️ \`ban.js\` is already stopped in **${message.guild.name}**.`);
    }
    disabledGuilds.add(guildId);
    saveDisabledGuilds();
    return message.reply(
      `🛑 **\`ban.js\` has been stopped in ${message.guild.name} only.**\nUse \`%banstart\` anytime to re-enable it here.`,
    );
  }

  const isStartCmd =
    cmd === `${PREFIX}banstart` ||
    (cmd === `${PREFIX}ban` && ["start", "on", "enable"].includes(sub));

  if (isStartCmd) {
    if (!canManageBanBot(message)) {
      return message.reply("❌ You need **Administrator** permission to enable the ban system.");
    }
    if (!disabledGuilds.has(guildId)) {
      return message.reply(`✅ \`ban.js\` is already active in **${message.guild.name}**.`);
    }
    disabledGuilds.delete(guildId);
    saveDisabledGuilds();
    return message.reply(`✅ **\`ban.js\` has been re-enabled in ${message.guild.name}.**`);
  }

  const isStatusCmd =
    cmd === `${PREFIX}banstatus` ||
    (cmd === `${PREFIX}ban` && sub === "status");

  if (isStatusCmd) {
    if (!canManageBanBot(message)) {
      return message.reply("❌ You need **Administrator** permission to check ban system status.");
    }
    const stopped = disabledGuilds.has(guildId);
    return message.reply(
      stopped
        ? `🔴 \`ban.js\` is **STOPPED** in **${message.guild.name}**. Use \`%banstart\` to re-enable.`
        : `🟢 \`ban.js\` is **ACTIVE** in **${message.guild.name}**. Use \`%banstop\` to disable.`,
    );
  }

  // Unban command: %unban <userId> [reason]
  if (cmd === `${PREFIX}unban`) {
    if (disabledGuilds.has(guildId)) return;
    if (!canManageBanBot(message)) {
      return message.reply(perms.denyMessage("whitelist", "unban users"));
    }
    const userId = String(args[1] || "").replace(/\D/g, "");
    if (!/^\d{17,20}$/.test(userId)) {
      return message.reply("Usage: `%unban <userId> [reason]`");
    }
    const reason = args.slice(2).join(" ").slice(0, 400) || `Unbanned by ${message.author.tag}`;
    const lock = botLock.acquireServerLock({
      guildId,
      scope: "moderation",
      botName: "ban.js",
      taskName: `Unbanning ${userId}`,
      ttlMs: 30_000,
    });
    if (!lock.ok) return message.reply(lock.message);
    try {
      await message.guild.bans.remove(userId, reason);
      const embed = new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle("🔓 User Unbanned")
        .addFields(
          { name: "User ID", value: `\`${userId}\``, inline: true },
          { name: "Moderator", value: `${message.author}`, inline: true },
          { name: "Reason", value: reason },
        )
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    } catch (err) {
      return message.reply(`❌ Could not unban \`${userId}\`: \`${err.message}\``);
    } finally {
      lock.release();
    }
  }

  // Ban command: %ban <@user|userId> [reason]
  if (cmd !== `${PREFIX}ban`) return;
  if (disabledGuilds.has(guildId)) return;

  if (!canManageBanBot(message)) {
    return message.reply(perms.denyMessage("whitelist", "use `%ban`"));
  }

  const userId = String(message.mentions.users.first()?.id || args[1] || "").replace(/\D/g, "");
  if (!userId) {
    return message.reply(
      "❌ Provide a Discord User ID or mention.\n**Usage:** `%ban <@user|userId> [reason]`\n**Toggle:** `%banstop` / `%banstart` / `%banstatus`",
    );
  }
  if (!/^\d{17,20}$/.test(userId)) {
    return message.reply("❌ That doesn't look like a valid 17–20 digit Discord User ID.");
  }
  if (userId === message.guild.ownerId || ownerIDs.includes(userId)) {
    return message.reply("🛡️ Protected owner account cannot be banned.");
  }
  if (userId === client.user.id || userId === message.author.id) {
    return message.reply("❌ Cannot ban yourself or the bot.");
  }

  const botMe = message.guild.members.me;
  if (!botMe?.permissions.has(PermissionsBitField.Flags.BanMembers)) {
    return message.reply("❌ I am missing the **Ban Members** permission.");
  }

  const targetMember = await message.guild.members.fetch(userId).catch(() => null);
  if (targetMember) {
    if (!targetMember.bannable) {
      return message.reply("❌ Cannot ban this member — their highest role is above or equal to mine.");
    }
    if (
      message.author.id !== message.guild.ownerId &&
      !ownerIDs.includes(message.author.id) &&
      targetMember.roles.highest.position >= message.member.roles.highest.position
    ) {
      return message.reply("❌ You cannot ban a member with a role equal to or higher than yours.");
    }
  }

  const reason = args.slice(2).join(" ").slice(0, 400) || `Banned by ${message.author.tag}`;
  const lock = botLock.acquireServerLock({
    guildId,
    scope: "moderation",
    botName: "ban.js",
    taskName: `Banning ${userId}`,
    ttlMs: 30_000,
  });
  if (!lock.ok) return message.reply(lock.message);

  try {
    await message.guild.bans.create(userId, {
      reason: `[${message.author.tag}] ${reason}`.slice(0, 512),
    });

    const embed = new EmbedBuilder()
      .setColor(0xff1e4b)
      .setTitle("🔨 User Banned")
      .addFields(
        {
          name: "Target",
          value: targetMember ? `${targetMember.user.tag} (\`${userId}\`)` : `\`${userId}\` (ID Ban)`,
          inline: true,
        },
        { name: "Moderator", value: `${message.author}`, inline: true },
        { name: "Reason", value: reason },
      )
      .setFooter({ text: message.guild.name })
      .setTimestamp();

    return message.reply({ embeds: [embed] });
  } catch (error) {
    console.error("❌ Ban error:", error.message);
    if (error.code === 50013) {
      return message.reply("❌ Missing permissions (50013). Ensure my role is above the target and has **Ban Members**.");
    }
    if (error.code === 10013) {
      return message.reply("❌ Unknown Discord User ID.");
    }
    return message.reply(`❌ Failed to ban user: \`${error.message || "Unknown error"}\``);
  } finally {
    lock.release();
  }
});

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in ban.js:", err?.message || err));
client.login(BOT_TOKEN);
