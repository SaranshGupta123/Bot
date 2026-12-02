require("dotenv").config();

const path = require("path");
const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  REST,
  Routes,
  ApplicationCommandOptionType,
  PermissionsBitField,
  MessageFlags,
  ChannelType,
  Events,
} = require("discord.js");
const Database = require("better-sqlite3");

// =====================================================
// CONFIG
// =====================================================

const PREFIX = "%";
const BOT_TOKEN =
  process.env.BOT_TOKEN ||
  process.env.DISCORD_TOKEN1 ||
  process.env.DISCORD_TOKEN;

if (!BOT_TOKEN) {
  console.error(
    "❌ Missing bot token: set BOT_TOKEN (or DISCORD_TOKEN1 / DISCORD_TOKEN) in .env",
  );
  process.exit(1);
}

// =====================================================
// DATABASE (ABSOLUTE PATH + WAL MODE)
// =====================================================

const db = new Database(path.join(__dirname, "servers.sqlite"));
db.pragma("journal_mode = WAL");

db.prepare(
  `
  CREATE TABLE IF NOT EXISTS guild_settings (
    guild_id TEXT PRIMARY KEY,
    channel_id TEXT
  )
`,
).run();

console.log("✅ Leave tracker database initialized (servers.sqlite)");

function getLeaveChannelId(guildId) {
  const row = db
    .prepare("SELECT channel_id FROM guild_settings WHERE guild_id = ?")
    .get(guildId);
  return row ? row.channel_id : null;
}

function setLeaveChannelId(guildId, channelId) {
  db.prepare(
    `INSERT OR REPLACE INTO guild_settings (guild_id, channel_id) VALUES (?, ?)`,
  ).run(guildId, channelId);
}

function removeLeaveChannelId(guildId) {
  return (
    db
      .prepare("DELETE FROM guild_settings WHERE guild_id = ?")
      .run(guildId).changes > 0
  );
}

// =====================================================
// DISCORD CLIENT (WITH PARTIALS SO UNCACHED LEAVES ALWAYS FIRE!)
// =====================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.GuildMember, Partials.User],
});

// =====================================================
// SLASH COMMAND DEFINITION
// =====================================================

const setupLeavesCommand = {
  name: "setup-leaves",
  description: "Set the channel where member leave messages will be sent.",
  default_member_permissions:
    PermissionsBitField.Flags.Administrator.toString(),
  dm_permission: false,
  options: [
    {
      name: "channel",
      description: "The channel to send leave logs in",
      type: ApplicationCommandOptionType.Channel,
      required: true,
      channel_types: [ChannelType.GuildText, ChannelType.GuildAnnouncement],
    },
  ],
};

// =====================================================
// HELPERS
// =====================================================

function checkChannelPerms(guild, channel) {
  const me = guild.members.me;
  if (!me) return null;
  const perms = channel.permissionsFor(me);
  if (!perms) return "I cannot read permissions for that channel.";
  const needed = [
    PermissionsBitField.Flags.ViewChannel,
    PermissionsBitField.Flags.SendMessages,
    PermissionsBitField.Flags.EmbedLinks,
  ];
  const missing = needed.filter((p) => !perms.has(p));
  if (missing.length > 0) {
    return "I need **View Channel**, **Send Messages**, and **Embed Links** permissions in that channel.";
  }
  return null;
}

function buildLeaveEmbed(guild, user, memberId, joinedTimestamp) {
  const displayName = user
    ? user.tag || user.username
    : `Unknown User (${memberId})`;
  const avatarUrl = user
    ? user.displayAvatarURL({ extension: "png", size: 256 })
    : undefined;

  const embed = new EmbedBuilder()
    .setColor("#ff4747")
    .setTitle("👋 A Member Has Left")
    .setDescription(`**${displayName}** has left **${guild.name}**.`)
    .addFields(
      {
        name: "👤 User",
        value: user ? `${user} (\`${displayName}\`)` : `<@${memberId}>`,
        inline: true,
      },
      {
        name: "🆔 User ID",
        value: `\`${memberId}\``,
        inline: true,
      },
      {
        name: "👥 Members Left",
        value: `**${guild.memberCount}**`,
        inline: true,
      },
      {
        name: "📅 Joined Server",
        value: joinedTimestamp
          ? `<t:${Math.floor(joinedTimestamp / 1000)}:F> (<t:${Math.floor(joinedTimestamp / 1000)}:R>)`
          : "Unknown (not cached)",
        inline: false,
      },
      {
        name: "🌐 Server Website",
        value: "[Click here for our Website](https://battamizdill.com/)",
        inline: false,
      },
    )
    .setTimestamp()
    .setFooter({
      text: "Public User Leave Tracker",
      iconURL: guild.iconURL() || undefined,
    });

  if (avatarUrl) {
    embed.setThumbnail(avatarUrl);
  }

  return embed;
}

// =====================================================
// BOT READY
// =====================================================

client.once(Events.ClientReady, async (readyClient) => {
  console.log(`✅ Leave Tracker online as ${readyClient.user.tag}`);
  console.log(`🌐 Serving ${readyClient.guilds.cache.size} server(s)`);
  console.log(
    `👉 Commands: /setup-leaves, ${PREFIX}setleaves #channel, ${PREFIX}disableleaves, ${PREFIX}leavestatus, ${PREFIX}testleave`,
  );

  // Use POST (upsert) with readyClient.user.id so we NEVER overwrite other bots' slash commands
  // and NEVER suffer from BOT_TOKEN vs CLIENT_ID mismatch!
  const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);
  try {
    await rest.post(Routes.applicationCommands(readyClient.user.id), {
      body: setupLeavesCommand,
    });
    console.log("✅ Upserted /setup-leaves slash command safely!");
  } catch (error) {
    console.error("⚠️ Could not register /setup-leaves slash command:", error.message);
  }
});

// =====================================================
// SLASH COMMAND HANDLER (/setup-leaves)
// =====================================================

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== "setup-leaves") return;

  if (
    !interaction.guild ||
    !interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)
  ) {
    return interaction.reply({
      content: "❌ You need **Administrator** permission to use `/setup-leaves`.",
      flags: MessageFlags.Ephemeral,
    });
  }

  try {
    const selectedChannel = interaction.options.getChannel("channel");
    if (!selectedChannel || !selectedChannel.isTextBased()) {
      return interaction.reply({
        content: "❌ Please select a valid text channel.",
        flags: MessageFlags.Ephemeral,
      });
    }

    const permErr = checkChannelPerms(interaction.guild, selectedChannel);
    if (permErr) {
      return interaction.reply({
        content: `⚠️ Cannot use ${selectedChannel}: ${permErr}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    setLeaveChannelId(interaction.guildId, selectedChannel.id);

    await interaction.reply({
      content:
        `✅ Leave messages will now be sent in ${selectedChannel}.\n` +
        `Tip: Run \`${PREFIX}testleave\` to verify it works immediately!`,
      flags: MessageFlags.Ephemeral,
    });

    console.log(
      `⚙️ Leave channel configured for ${interaction.guild.name}: #${selectedChannel.name}`,
    );
  } catch (error) {
    console.error("❌ Error running /setup-leaves:", error);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({
        content: "❌ Something went wrong while saving the configuration.",
        flags: MessageFlags.Ephemeral,
      });
    }
  }
});

// =====================================================
// PREFIX COMMANDS (%setleaves, %disableleaves, %leavestatus, %testleave)
// =====================================================

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;
  const trimmed = message.content.trim();
  if (!trimmed.startsWith(PREFIX)) return;

  const args = trimmed.slice(PREFIX.length).trim().split(/\s+/);
  const cmd = (args.shift() || "").toLowerCase();

  if (!["setleaves", "leaves", "disableleaves", "leavestatus", "testleave"].includes(cmd)) {
    return;
  }

  if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
    return message.reply(
      `❌ You need **Administrator** permission to use \`${PREFIX}${cmd}\`.`,
    );
  }

  // %setleaves #channel (alias: %leaves #channel)
  if (cmd === "setleaves" || cmd === "leaves") {
    const targetChannel = message.mentions.channels.first();
    if (!targetChannel || !targetChannel.isTextBased()) {
      return message.reply(
        `⚠️ Please mention a text channel.\n**Usage:** \`${PREFIX}setleaves #leave-logs\``,
      );
    }

    const permErr = checkChannelPerms(message.guild, targetChannel);
    if (permErr) {
      return message.reply(`⚠️ Cannot use ${targetChannel}: ${permErr}`);
    }

    setLeaveChannelId(message.guild.id, targetChannel.id);
    return message.reply(
      `✅ Leave logs channel set to ${targetChannel}! Run \`${PREFIX}testleave\` to send a test embed.`,
    );
  }

  // %disableleaves
  if (cmd === "disableleaves") {
    const removed = removeLeaveChannelId(message.guild.id);
    return message.reply(
      removed
        ? "✅ Member leave logs have been **disabled** for this server."
        : "⚠️ Member leave logs are already disabled in this server.",
    );
  }

  // %leavestatus
  if (cmd === "leavestatus") {
    const channelId = getLeaveChannelId(message.guild.id);
    if (!channelId) {
      return message.reply(
        `🔴 Leave tracker is **disabled** in **${message.guild.name}**.\nSet it with \`${PREFIX}setleaves #channel\` or \`/setup-leaves\`.`,
      );
    }
    const ch =
      message.guild.channels.cache.get(channelId) ||
      (await message.guild.channels.fetch(channelId).catch(() => null));
    if (!ch) {
      return message.reply(
        `⚠️ Leave tracker is configured, but saved channel \`${channelId}\` no longer exists. Re-run \`${PREFIX}setleaves #channel\`.`,
      );
    }
    const permErr = checkChannelPerms(message.guild, ch);
    return message.reply(
      `🟢 Leave tracker is **enabled** in ${ch}.${permErr ? `\n⚠️ Permission issue: ${permErr}` : " ✅ Permissions OK!"}`,
    );
  }

  // %testleave — sends a real test embed to the configured leave channel
  if (cmd === "testleave") {
    const channelId = getLeaveChannelId(message.guild.id);
    if (!channelId) {
      return message.reply(
        `⚠️ No leave channel is configured yet. Run \`${PREFIX}setleaves #channel\` first.`,
      );
    }
    const ch =
      message.guild.channels.cache.get(channelId) ||
      (await message.guild.channels.fetch(channelId).catch(() => null));
    if (!ch || !ch.isTextBased()) {
      return message.reply("⚠️ Configured leave channel could not be found.");
    }
    try {
      const embed = buildLeaveEmbed(
        message.guild,
        message.author,
        message.author.id,
        message.member?.joinedTimestamp || Date.now(),
      );
      await ch.send({ content: "🧪 *(Test Leave Notification)*", embeds: [embed] });
      return message.reply(`✅ Test leave embed sent to ${ch}!`);
    } catch (err) {
      return message.reply(`❌ Failed sending test embed to ${ch}: \`${err.message}\``);
    }
  }
});

// =====================================================
// MEMBER LEAVE EVENT (HANDLES PARTIAL / UNCACHED MEMBERS & CHANNELS)
// =====================================================

client.on(Events.GuildMemberRemove, async (member) => {
  try {
    const guild = member.guild;
    if (!guild) return;

    const channelId = getLeaveChannelId(guild.id);
    if (!channelId) return;

    // Fetch channel if not in cache!
    const logChannel =
      guild.channels.cache.get(channelId) ||
      (await guild.channels.fetch(channelId).catch(() => null));

    if (!logChannel || !logChannel.isTextBased()) {
      console.log(`⚠️ Leave channel (${channelId}) not found in ${guild.name}`);
      return;
    }

    // Safely resolve user even if member was partial/uncached
    let user = member.user;
    if (!user) {
      user = await client.users.fetch(member.id).catch(() => null);
    }

    const leaveEmbed = buildLeaveEmbed(
      guild,
      user,
      member.id,
      member.joinedTimestamp || null,
    );

    await logChannel.send({ embeds: [leaveEmbed] });

    console.log(
      `👋 ${user ? user.tag || user.username : member.id} left ${guild.name}`,
    );
  } catch (error) {
    console.error(
      `❌ Failed to process member leave in guild ${member.guild?.id}:`,
      error,
    );
  }
});

// =====================================================
// LOGIN
// =====================================================

require("./modules/botLock").attachClientLockGuard(client, "leave.js", { scope: "welcome" });
client.login(BOT_TOKEN).catch((err) => {
  console.error("❌ Leave bot login failed:", err.message);
  if (/intent/i.test(err.message)) {
    console.error(
      "   → Enable SERVER MEMBERS INTENT and MESSAGE CONTENT INTENT in Discord Developer Portal → Bot!",
    );
  }
  process.exit(1);
});
