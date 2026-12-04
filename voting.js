require("dotenv").config();

const fs = require("fs");
const path = require("path");
const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  SlashCommandBuilder,
  REST,
  Routes,
  Partials,
  AttachmentBuilder,
  ChannelType,
  Events,
} = require("discord.js");
const perms = require("./modules/permissions");
const channelRouter = require("./modules/channelRouter");

const BOT_TOKEN = process.env.DISCORD_TOKEN1 || process.env.DISCORD_TOKEN;
const PREFIX = "%";
if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN1 is missing from .env");
  process.exit(1);
}

const POLL_CFG_DIR = path.join(__dirname, "data");
const POLL_CFG_FILE = path.join(POLL_CFG_DIR, "poll_config.json");

function loadPollConfig() {
  try {
    if (!fs.existsSync(POLL_CFG_FILE)) return {};
    return JSON.parse(fs.readFileSync(POLL_CFG_FILE, "utf8")) || {};
  } catch {
    return {};
  }
}

function savePollConfig(cfg) {
  try {
    fs.mkdirSync(POLL_CFG_DIR, { recursive: true });
    fs.writeFileSync(POLL_CFG_FILE, JSON.stringify(cfg, null, 2), "utf8");
  } catch { }
}

function getGuildPollMode(guildId) {
  return loadPollConfig()[guildId]?.mode || "public"; // "public" (all members) | "mod" | "admin"
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

const EMOJIS = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣", "6️⃣"];

const pollCommand = new SlashCommandBuilder()
  .setName("poll")
  .setDescription("Create a rich embedded reaction poll (up to 6 options)")
  .addStringOption((o) =>
    o.setName("question").setDescription("The poll question").setRequired(true).setMaxLength(240),
  )
  .addStringOption((o) => o.setName("option1").setDescription("First option").setRequired(true).setMaxLength(120))
  .addStringOption((o) => o.setName("option2").setDescription("Second option").setRequired(true).setMaxLength(120))
  .addStringOption((o) => o.setName("option3").setDescription("Third option (optional)").setRequired(false).setMaxLength(120))
  .addStringOption((o) => o.setName("option4").setDescription("Fourth option (optional)").setRequired(false).setMaxLength(120))
  .addStringOption((o) => o.setName("option5").setDescription("Fifth option (optional)").setRequired(false).setMaxLength(120))
  .addStringOption((o) => o.setName("option6").setDescription("Sixth option (optional)").setRequired(false).setMaxLength(120))
  .addChannelOption((o) =>
    o
      .setName("channel")
      .setDescription("Optional channel to post the poll in")
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
      .setRequired(false),
  );

const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);

async function registerCommands(appId) {
  try {
    console.log("🔄 Registering /poll slash command globally...");
    await rest.put(Routes.applicationCommands(appId), {
      body: [pollCommand.toJSON()],
    });
    console.log("✅ Global /poll slash command registered across all servers!");
  } catch (error) {
    console.error("❌ Error registering /poll command:", error.message);
  }
}

function buildPollPayload(guild, author, question, options) {
  const description =
    "*React below to cast your vote!*\n\n" +
    options.map((opt, i) => `> ${EMOJIS[i]} \` ${opt} \``).join("\n>\n");

  const gifPath = path.join(__dirname, "images", "poll.gif");
  const hasGif = fs.existsSync(gifPath);
  const files = hasGif ? [new AttachmentBuilder(gifPath, { name: "poll.gif" })] : [];

  const pollEmbed = new EmbedBuilder()
    .setColor(0xff0055)
    .setAuthor({
      name: "S E R V E R   P O L L",
      iconURL: guild?.iconURL({ forceStatic: false }) || undefined,
    })
    .setTitle(question.slice(0, 250))
    .setDescription(description)
    .setThumbnail(
      "https://cdn3.iconfinder.com/data/icons/business-and-finance-113/32/survey-poll-vote-512.png",
    )
    .setFooter({
      text: `Poll initiated by @${author.username}`,
      iconURL: author.displayAvatarURL({ forceStatic: false }),
    })
    .setTimestamp();

  if (hasGif) {
    pollEmbed.setImage("attachment://poll.gif");
  }

  return { embeds: [pollEmbed], files };
}

client.once(Events.ClientReady, (c) => {
  console.log(`📊 Poll bot logged in as ${c.user.tag}!`);
  registerCommands(c.application.id);
});

// ============================================================================
// SLASH COMMAND: /poll
// ============================================================================
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== "poll") return;
  if (!interaction.guild) {
    return interaction.reply({ content: "❌ Polls can only be created inside a server.", ephemeral: true });
  }

  const mode = getGuildPollMode(interaction.guild.id);
  if (mode !== "public") {
    if (!(await perms.requireTierInteraction(interaction, mode, "create server polls"))) return;
  }

  try {
    const explicitChannel = interaction.options.getChannel("channel");
    const routedChannel =
      explicitChannel ||
      channelRouter.resolveRouteChannel(interaction.guild, "poll", null, { allowGlobalFallback: false });

    const question = interaction.options.getString("question");
    const options = [
      interaction.options.getString("option1"),
      interaction.options.getString("option2"),
      interaction.options.getString("option3"),
      interaction.options.getString("option4"),
      interaction.options.getString("option5"),
      interaction.options.getString("option6"),
    ].filter(Boolean);

    const payload = buildPollPayload(interaction.guild, interaction.user, question, options);

    if (routedChannel && routedChannel.id !== interaction.channelId && routedChannel.isTextBased?.()) {
      await interaction.deferReply({ ephemeral: true });
      const pollMessage = await routedChannel.send(payload);
      for (let i = 0; i < options.length; i++) {
        await pollMessage.react(EMOJIS[i]).catch(() => { });
      }
      await interaction.editReply(`📊 Poll posted in ${routedChannel}! ([Jump to Poll](${pollMessage.url}))`);
      return;
    }

    await interaction.deferReply();
    const pollMessage = await interaction.editReply(payload);
    for (let i = 0; i < options.length; i++) {
      await pollMessage.react(EMOJIS[i]).catch(() => { });
    }
  } catch (error) {
    console.error("❌ Poll error:", error.message);
    if (interaction.deferred || interaction.replied) {
      await interaction
        .editReply({ content: "❌ Something went wrong while creating the poll." })
        .catch(() => { });
    }
  }
});

// ============================================================================
// PREFIX COMMAND: %poll Question | Option 1 | Option 2 [| Option 3..6]
//                 %poll mode <public|mod|admin>   (Admin)
//                 %poll channel <#ch|clear>       (Admin)
// ============================================================================
client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;
  const trimmed = message.content.trim();
  const lower = trimmed.toLowerCase();
  if (lower !== `${PREFIX}poll` && !lower.startsWith(`${PREFIX}poll `)) return;

  const rest = trimmed.slice(`${PREFIX}poll`.length).trim();
  if (!rest) {
    return message.reply(
      `📊 **Poll Usage:**\n` +
      `• \`${PREFIX}poll Best Game? | Valorant | Minecraft | GTA\` (up to 6 options)\n` +
      `• Or use slash command \`/poll\`\n` +
      `• **Admin:** \`${PREFIX}poll mode <public|mod|admin>\` · \`${PREFIX}poll channel <#ch|clear>\``,
    );
  }

  const parts = rest.split(/\s+/);
  const sub = (parts[0] || "").toLowerCase();

  if (sub === "mode") {
    if (!(await perms.requireTierMessage(message, "admin", "change poll permissions"))) return;
    const m = (parts[1] || "").toLowerCase();
    if (!["public", "mod", "admin"].includes(m)) {
      return message.reply(`Usage: \`${PREFIX}poll mode <public|mod|admin>\` (Current: **${getGuildPollMode(message.guild.id)}**)`);
    }
    const cfg = loadPollConfig();
    cfg[message.guild.id] = { ...(cfg[message.guild.id] || {}), mode: m };
    savePollConfig(cfg);
    return message.reply(`✅ Poll creation access set to **${m.toUpperCase()}**.`);
  }

  if (sub === "channel") {
    if (!(await perms.requireTierMessage(message, "admin", "set the poll channel"))) return;
    if ((parts[1] || "").toLowerCase() === "clear") {
      channelRouter.setRoute(message.guild.id, "poll", null);
      return message.reply("✅ Polls will now be posted in the current channel.");
    }
    const ch = message.mentions.channels.first();
    if (!ch || !ch.isTextBased()) return message.reply(`Usage: \`${PREFIX}poll channel #polls\` or \`${PREFIX}poll channel clear\``);
    channelRouter.setRoute(message.guild.id, "poll", ch.id);
    return message.reply(`✅ All polls will now be posted in ${ch}!`);
  }

  const mode = getGuildPollMode(message.guild.id);
  if (mode !== "public") {
    if (!(await perms.requireTierMessage(message, mode, "create server polls"))) return;
  }

  const segments = rest.split("|").map((s) => s.trim()).filter(Boolean);
  if (segments.length < 3) {
    return message.reply(`⚠️ Separate the question and 2–6 options with \`|\`.\n**Example:** \`${PREFIX}poll Best study music? | Lofi | Piano | Silence\``);
  }

  const question = segments[0];
  const options = segments.slice(1, 7);
  const payload = buildPollPayload(message.guild, message.author, question, options);
  const targetCh = channelRouter.resolveRouteChannel(message.guild, "poll", message.channel, { allowGlobalFallback: false });

  try {
    const pollMsg = await targetCh.send(payload);
    for (let i = 0; i < options.length; i++) {
      await pollMsg.react(EMOJIS[i]).catch(() => { });
    }
    if (targetCh.id !== message.channel.id) {
      await message.reply(`📊 Poll posted in ${targetCh}! ([Jump to Poll](${pollMsg.url}))`);
    }
  } catch (err) {
    await message.reply(`❌ Could not post poll: \`${err.message}\``).catch(() => { });
  }
});

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in voting.js:", err?.message || err));
require("./modules/botLock").attachClientLockGuard(client, "voting.js", { scope: "voting" });
client.login(BOT_TOKEN);
