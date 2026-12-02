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
  Events,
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
    GatewayIntentBits.GuildMessageReactions,
  ],
  partials: [Partials.Message, Partials.Channel, Partials.Reaction],
});

const pollCommand = new SlashCommandBuilder()
  .setName("poll")
  .setDescription("Create a rich embedded reaction poll (up to 4 options)")
  .addStringOption((o) =>
    o.setName("question").setDescription("The poll question").setRequired(true).setMaxLength(240),
  )
  .addStringOption((o) => o.setName("option1").setDescription("First option").setRequired(true).setMaxLength(120))
  .addStringOption((o) => o.setName("option2").setDescription("Second option").setRequired(true).setMaxLength(120))
  .addStringOption((o) => o.setName("option3").setDescription("Third option (optional)").setRequired(false).setMaxLength(120))
  .addStringOption((o) => o.setName("option4").setDescription("Fourth option (optional)").setRequired(false).setMaxLength(120));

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

client.once(Events.ClientReady, (c) => {
  console.log(`📊 Poll bot logged in as ${c.user.tag}!`);
  registerCommands(c.application.id);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand() || interaction.commandName !== "poll") return;

  try {
    await interaction.deferReply();

    const question = interaction.options.getString("question");
    const options = [
      interaction.options.getString("option1"),
      interaction.options.getString("option2"),
      interaction.options.getString("option3"),
      interaction.options.getString("option4"),
    ].filter(Boolean);

    const emojis = ["1️⃣", "2️⃣", "3️⃣", "4️⃣"];
    const description =
      "*React below to cast your vote!*\n\n" +
      options.map((opt, i) => `> ${emojis[i]} \` ${opt} \``).join("\n>\n");

    const gifPath = path.join(__dirname, "images", "poll.gif");
    const hasGif = fs.existsSync(gifPath);
    const files = hasGif ? [new AttachmentBuilder(gifPath, { name: "poll.gif" })] : [];

    const pollEmbed = new EmbedBuilder()
      .setColor(0xff0055)
      .setAuthor({
        name: "S E R V E R   P O L L",
        iconURL: interaction.guild?.iconURL({ forceStatic: false }) || undefined,
      })
      .setTitle(question)
      .setDescription(description)
      .setThumbnail(
        "https://cdn3.iconfinder.com/data/icons/business-and-finance-113/32/survey-poll-vote-512.png",
      )
      .setFooter({
        text: `Poll initiated by @${interaction.user.username}`,
        iconURL: interaction.user.displayAvatarURL({ forceStatic: false }),
      })
      .setTimestamp();

    if (hasGif) {
      pollEmbed.setImage("attachment://poll.gif");
    }

    const pollMessage = await interaction.editReply({
      embeds: [pollEmbed],
      files,
    });

    for (let i = 0; i < options.length; i++) {
      await pollMessage.react(emojis[i]).catch(() => { });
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

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in voting.js:", err?.message || err));
require("./modules/botLock").attachClientLockGuard(client, "voting.js", { scope: "voting" });
client.login(BOT_TOKEN);
