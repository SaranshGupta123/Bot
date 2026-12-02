require("dotenv").config();

const fs = require("fs");
const path = require("path");
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  PermissionsBitField,
  Events,
} = require("discord.js");

const BOT_TOKEN = process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN1;
if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN is missing from .env");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const DB_FILE = path.join(__dirname, "channels.json");

if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, "{}", "utf8");
}

function getChannels() {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    console.error("❌ Failed to read channels.json:", error.message);
    return {};
  }
}

function writeChannelsAtomic(data) {
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, DB_FILE);
}

function saveChannel(guildId, channelId) {
  const data = getChannels();
  data[guildId] = channelId;
  writeChannelsAtomic(data);
}

function disableChannel(guildId) {
  const data = getChannels();
  delete data[guildId];
  writeChannelsAtomic(data);
}

function formatOrdinal(n) {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

client.once(Events.ClientReady, (c) => {
  console.log(`🟢 Welcome bot logged in as ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  const trimmed = message.content.trim();
  const lower = trimmed.toLowerCase();

  if (lower === "%welcome" || lower.startsWith("%welcome ")) {
    if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ You need **Administrator** permission to use `%welcome`.");
    }

    const targetChannel = message.mentions.channels.first();
    if (!targetChannel || !targetChannel.isTextBased()) {
      return message.reply("⚠️ Mention a valid text channel.\nUsage: `%welcome #channel-name`");
    }

    const perms = targetChannel.permissionsFor(message.guild.members.me);
    if (!perms?.has([PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.EmbedLinks])) {
      return message.reply(`❌ I need **Send Messages** and **Embed Links** permissions in ${targetChannel}.`);
    }

    saveChannel(message.guild.id, targetChannel.id);
    return message.reply(`✅ Welcome embed channel set to ${targetChannel}!`);
  }

  if (lower === "%disablewelcome") {
    if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ You need **Administrator** permission to use `%disablewelcome`.");
    }

    const data = getChannels();
    if (!data[message.guild.id]) {
      return message.reply("⚠️ Welcome embeds are already disabled.");
    }

    disableChannel(message.guild.id);
    return message.reply("✅ Welcome embeds have been disabled.");
  }

  if (lower === "%welcomestatus") {
    if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return message.reply("❌ You need **Administrator** permission to use `%welcomestatus`.");
    }

    const channelId = getChannels()[message.guild.id];
    if (!channelId) return message.reply("🔴 Welcome embed system is **disabled**.");

    const channel = message.guild.channels.cache.get(channelId);
    if (!channel) {
      return message.reply("⚠️ Configured welcome channel no longer exists. Run `%welcome #channel` to update it.");
    }
    return message.reply(`🟢 Welcome embed system is **enabled** in ${channel}.`);
  }
});

client.on(Events.GuildMemberAdd, async (member) => {
  try {
    if (member.user.bot) return;
    const channelId = getChannels()[member.guild.id];
    if (!channelId) return;

    const welcomeChannel = member.guild.channels.cache.get(channelId);
    if (!welcomeChannel || !welcomeChannel.isTextBased()) return;

    const createdUnix = Math.floor(member.user.createdTimestamp / 1000);
    const guildIcon = member.guild.iconURL({ extension: "png", size: 128 }) || undefined;

    const welcomeEmbed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setTitle(`🎉 Welcome to ${member.guild.name}!`)
      .setDescription(
        `Hey ${member}, welcome aboard!\n\n` +
          `• You are our **${formatOrdinal(member.guild.memberCount)}** member!\n` +
          `• Account Created: <t:${createdUnix}:R>`,
      )
      .setThumbnail(member.user.displayAvatarURL({ extension: "png", size: 256 }))
      .setFooter({ text: `${member.guild.name} • Member Joined`, iconURL: guildIcon })
      .setTimestamp();

    await welcomeChannel.send({
      content: `${member}`,
      embeds: [welcomeEmbed],
    });
  } catch (error) {
    console.error("❌ Error sending welcome embed:", error.message);
  }
});

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in welcome.js:", err?.message || err));
require("./modules/botLock").attachClientLockGuard(client, "welcome.js", { scope: "welcome" });
client.login(BOT_TOKEN);
