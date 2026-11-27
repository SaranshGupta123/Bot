require("dotenv").config();

const fs = require("fs");
const path = require("path");
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
} = require("discord.js");

let ownerIDs = [];
try {
  const cfg = require("./config.js");
  if (Array.isArray(cfg.ownerIDs)) ownerIDs = cfg.ownerIDs;
} catch {
  ownerIDs = [];
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const PREFIX = "%";
const DISABLED_FILE = path.join(__dirname, "ban-disabled.json");

// Persist per-server disabled state so only toggled servers stop ban.js
function loadDisabledGuilds() {
  try {
    if (!fs.existsSync(DISABLED_FILE)) {
      fs.writeFileSync(DISABLED_FILE, JSON.stringify([], null, 2));
      return new Set();
    }
    const parsed = JSON.parse(fs.readFileSync(DISABLED_FILE, "utf8"));
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch (err) {
    console.error("❌ Failed to load ban-disabled.json:", err);
    return new Set();
  }
}

const disabledGuilds = loadDisabledGuilds();

function saveDisabledGuilds() {
  try {
    fs.writeFileSync(
      DISABLED_FILE,
      JSON.stringify([...disabledGuilds], null, 2),
    );
  } catch (err) {
    console.error("❌ Failed to save ban-disabled.json:", err);
  }
}

function canManageBanBot(message) {
  return (
    ownerIDs.includes(message.author.id) ||
    Boolean(
      message.member?.permissions.has(PermissionsBitField.Flags.Administrator),
    )
  );
}

client.once("clientReady", () => {
  console.log(`✅ Logged in as ${client.user.tag}`);
  console.log(
    `🚀 Ban system ready! (${disabledGuilds.size} server(s) currently disabled)`,
  );
});

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;

  const args = message.content.trim().split(/\s+/);
  const cmd = args[0].toLowerCase();
  const sub = (args[1] || "").toLowerCase();
  const guildId = message.guild.id;

  // =========================================================
  // PER-SERVER STOP / START / STATUS FOR ban.js ONLY
  // =========================================================

  const isStopCmd =
    cmd === `${PREFIX}banstop` ||
    (cmd === `${PREFIX}ban` && ["stop", "off", "disable"].includes(sub));

  if (isStopCmd) {
    if (!canManageBanBot(message)) {
      return message.reply(
        "❌ You need **Administrator** permission to stop the ban system.",
      );
    }

    if (disabledGuilds.has(guildId)) {
      return message.reply(
        `⚠️ \`ban.js\` is already stopped in **${message.guild.name}**.`,
      );
    }

    disabledGuilds.add(guildId);
    saveDisabledGuilds();

    return message.reply(
      `🛑 **\`ban.js\` has been stopped in ${message.guild.name} only.**\n` +
        `All \`%ban\` commands are now disabled in this server (other bots and other servers are unaffected).\n` +
        `Use \`%banstart\` (or \`%ban on\`) anytime to re-enable it here.`,
    );
  }

  const isStartCmd =
    cmd === `${PREFIX}banstart` ||
    (cmd === `${PREFIX}ban` && ["start", "on", "enable"].includes(sub));

  if (isStartCmd) {
    if (!canManageBanBot(message)) {
      return message.reply(
        "❌ You need **Administrator** permission to enable the ban system.",
      );
    }

    if (!disabledGuilds.has(guildId)) {
      return message.reply(
        `✅ \`ban.js\` is already active in **${message.guild.name}**.`,
      );
    }

    disabledGuilds.delete(guildId);
    saveDisabledGuilds();

    return message.reply(
      `✅ **\`ban.js\` has been re-enabled in ${message.guild.name}.**`,
    );
  }

  const isStatusCmd =
    cmd === `${PREFIX}banstatus` ||
    (cmd === `${PREFIX}ban` && sub === "status");

  if (isStatusCmd) {
    if (!canManageBanBot(message)) {
      return message.reply(
        "❌ You need **Administrator** permission to check ban system status.",
      );
    }

    const stopped = disabledGuilds.has(guildId);
    return message.reply(
      stopped
        ? `🔴 \`ban.js\` is currently **STOPPED** in **${message.guild.name}**. Use \`%banstart\` to re-enable.`
        : `🟢 \`ban.js\` is currently **ACTIVE** in **${message.guild.name}**. Use \`%banstop\` to stop it in this server.`,
    );
  }

  // =========================================================
  // BAN COMMAND (%ban <userId>)
  // =========================================================

  if (cmd !== `${PREFIX}ban`) {
    return;
  }

  // If ban.js is stopped in THIS server, stop all functioning completely here
  if (disabledGuilds.has(guildId)) {
    return;
  }

  const userId = args[1];

  // Check Administrator permission
  if (
    !message.member?.permissions.has(PermissionsBitField.Flags.Administrator)
  ) {
    return message.reply(
      "❌ You need **Administrator** permission to use this command.",
    );
  }

  // Check ID
  if (!userId) {
    return message.reply(
      "❌ Please provide a Discord User ID.\n\n" +
        "**Example:**\n" +
        "`%ban 123456789012345678`\n\n" +
        "**Server Toggle:** `%banstop` / `%banstart` / `%banstatus`",
    );
  }

  // Validate Discord snowflake
  if (!/^\d{17,20}$/.test(userId)) {
    return message.reply("❌ That doesn't look like a valid Discord User ID.");
  }

  try {
    // Ban by ID.
    // The user does NOT need to be in the server.
    await message.guild.bans.create(userId, {
      reason: `Banned by ${message.author.tag}`,
    });

    return message.reply(
      `🔨 **User banned successfully!**\n\n` +
        `👤 User ID: \`${userId}\`\n` +
        `📌 Server: **${message.guild.name}**`,
    );
  } catch (error) {
    console.error("❌ Ban error:", error);

    if (error.code === 50013) {
      return message.reply(
        "❌ I don't have permission to ban users. Make sure my bot role has **Ban Members**.",
      );
    }

    if (error.code === 10013) {
      return message.reply("❌ Invalid user ID.");
    }

    return message.reply(
      `❌ Failed to ban the user.\n` +
        `Error: \`${error.message || "Unknown error"}\``,
    );
  }
});

client.login(process.env.DISCORD_TOKEN);
