require("dotenv").config();

const fs = require("fs");
const path = require("path");
const {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  PermissionsBitField,
} = require("discord.js");

const BOT_TOKEN = process.env.DISCORD_TOKEN1 || process.env.DISCORD_TOKEN;
if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN1 is missing from .env");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
  ],
  partials: [Partials.Channel, Partials.Message],
});

const DB_FILE = path.join(__dirname, "pingchannels.json");

if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, "{}", "utf8");
}

function getChannels() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    console.error("❌ Failed to read pingchannels.json:", error.message);
    return {};
  }
}

function writeAtomic(data) {
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, DB_FILE);
}

function saveChannel(guildId, channelId) {
  const data = getChannels();
  data[guildId] = channelId;
  writeAtomic(data);
}

function disableChannel(guildId) {
  const data = getChannels();
  delete data[guildId];
  writeAtomic(data);
}

client.once(Events.ClientReady, (c) => {
  console.log(`🟢 Ping bot logged in as ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  const trimmed = message.content.trim();
  const lower = trimmed.toLowerCase();

  if (lower === "%setwelcome" || lower.startsWith("%setwelcome ")) {
    if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ You need **Administrator** permission to use `%setwelcome`.");
    }

    const targetChannel = message.mentions.channels.first();
    if (!targetChannel || !targetChannel.isTextBased()) {
      return message.reply("⚠️ Mention a valid text channel.\nUsage: `%setwelcome #channel`");
    }

    const perms = targetChannel.permissionsFor(message.guild.members.me);
    if (!perms?.has(PermissionsBitField.Flags.SendMessages)) {
      return message.reply(`❌ I need **Send Messages** permission in ${targetChannel}.`);
    }

    saveChannel(message.guild.id, targetChannel.id);
    return message.reply(`✅ Welcome ping channel set to ${targetChannel} (auto-deletes after 20s).`);
  }

  if (lower === "%disableping") {
    if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ You need **Administrator** permission to use `%disableping`.");
    }

    if (!getChannels()[message.guild.id]) {
      return message.reply("⚠️ Welcome pings are already disabled.");
    }

    disableChannel(message.guild.id);
    return message.reply("✅ Welcome pings have been disabled.");
  }

  if (lower === "%pingstatus") {
    if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ You need **Administrator** permission to check ping status.");
    }
    const chId = getChannels()[message.guild.id];
    return message.reply(
      chId ? `🟢 Welcome pings are **active** in <#${chId}>.` : "🔴 Welcome pings are **disabled**.",
    );
  }
});

client.on(Events.GuildMemberAdd, async (member) => {
  if (member.user.bot) return;
  const channelId = getChannels()[member.guild.id];
  if (!channelId) return;

  const channel = member.guild.channels.cache.get(channelId);
  if (!channel || !channel.isTextBased()) return;

  try {
    const welcomeMessage = await channel.send(
      `Hey <@${member.id}>! 👋 Welcome to **${member.guild.name}**!`,
    );
    setTimeout(() => {
      welcomeMessage.delete().catch(() => { });
    }, 20000);
  } catch (error) {
    console.error("❌ Error sending welcome ping:", error.message);
  }
});

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in ping.js:", err?.message || err));
require("./modules/botLock").attachClientLockGuard(client, "ping.js", { scope: "utility" });
client.login(BOT_TOKEN);
