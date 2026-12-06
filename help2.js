require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
} = require("discord.js");
const {
  HELP_CATEGORIES,
  findCategoryIndex,
  buildHelpEmbed,
  buildHelpComponents,
} = require("./modules/helpData");

// =====================================================
// CONFIG
// =====================================================

const BOT_TOKEN = process.env.DISCORD_TOKEN1;
const CLIENT_ID = process.env.CLIENT_ID;

if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN1 is missing from .env");
  process.exit(1);
}

if (!CLIENT_ID) {
  console.error("❌ CLIENT_ID is missing from .env");
  process.exit(1);
}

// =====================================================
// CLIENT
// =====================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const TOTAL_PAGES = HELP_CATEGORIES.length;

// =====================================================
// SEND HELP
// =====================================================

async function sendHelp(target, user, pageIndex = 0) {
  const safePage = Math.max(0, Math.min(TOTAL_PAGES - 1, Number(pageIndex) || 0));
  const embed = buildHelpEmbed(user, client.user.displayAvatarURL(), safePage);
  const components = buildHelpComponents(user.id, safePage);

  await target.reply({
    embeds: [embed],
    components,
  });
}

// =====================================================
// SLASH COMMAND (/help [topic])
// =====================================================

const helpCommand = new SlashCommandBuilder()
  .setName("help")
  .setDescription("Displays the interactive help dashboard with examples for every command")
  .addStringOption((opt) =>
    opt
      .setName("topic")
      .setDescription("Optional category or command to jump to (e.g. study, music, perms, logs)")
      .setRequired(false)
      .addChoices(
        ...HELP_CATEGORIES.map((c) => ({
          name: `${c.emoji} ${c.shortLabel}`,
          value: c.id,
        })),
      ),
  )
  .setDMPermission(false);

const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);

// =====================================================
// BOT READY
// =====================================================

client.once("clientReady", async () => {
  console.log(`🤖 Logged in as ${client.user.tag}!`);
  console.log(`🆔 Application ID: ${CLIENT_ID}`);

  try {
    console.log("🔄 Refreshing application (/) commands...");

    await rest.put(Routes.applicationCommands(CLIENT_ID), {
      body: [helpCommand.toJSON()],
    });

    console.log("✅ Successfully reloaded slash commands.");
    console.log(`📚 Help dashboard contains ${TOTAL_PAGES} categorized pages with examples.`);
  } catch (error) {
    console.error("❌ Failed to register slash commands:");
    console.error(error);
  }
});

// =====================================================
// PREFIX COMMAND: %help [topic]
// =====================================================

client.on("messageCreate", async (message) => {
  if (message.author.bot || !message.guild) return;

  const raw = message.content.trim();
  const lower = raw.toLowerCase();

  if (lower === "%help" || lower.startsWith("%help ")) {
    const topic = raw.slice(5).trim();
    const pageIndex = topic ? findCategoryIndex(topic) : 0;
    try {
      await sendHelp(message, message.author, pageIndex);
    } catch (error) {
      console.error("❌ Error sending %help:", error);
    }
  }
});

// =====================================================
// INTERACTIONS (SLASH + DROPDOWN + BUTTONS)
// =====================================================

client.on("interactionCreate", async (interaction) => {
  if (interaction.isChatInputCommand()) {
    if (interaction.commandName === "help") {
      if (!interaction.guild) return;
      const topic = interaction.options.getString("topic");
      const pageIndex = topic ? findCategoryIndex(topic) : 0;
      try {
        await sendHelp(interaction, interaction.user, pageIndex);
      } catch (error) {
        console.error("❌ Error sending /help:", error);
      }
    }
    return;
  }

  if (interaction.isStringSelectMenu() && interaction.customId.startsWith("help_select_")) {
    if (!interaction.guild) return;
    const ownerId = interaction.customId.replace("help_select_", "");
    if (ownerId && interaction.user.id !== ownerId) {
      return interaction.reply({
        content: "❌ You cannot control someone else's help menu. Run `%help` to open your own!",
        ephemeral: true,
      });
    }

    const pageIndex = parseInt(interaction.values[0], 10) || 0;
    const embed = buildHelpEmbed(interaction.user, client.user.displayAvatarURL(), pageIndex);
    const components = buildHelpComponents(ownerId, pageIndex);
    return interaction.update({ embeds: [embed], components });
  }

  if (!interaction.isButton()) return;
  const customId = interaction.customId;
  if (!customId.startsWith("help_prev_") && !customId.startsWith("help_next_")) return;
  if (!interaction.guild) return;

  const parts = customId.split("_");
  const direction = parts[1];
  const ownerId = parts[2];
  let currentPage = parseInt(parts[3], 10) || 0;

  if (ownerId && interaction.user.id !== ownerId) {
    return interaction.reply({
      content: "❌ You cannot control someone else's help menu. Run `%help` to open your own!",
      ephemeral: true,
    });
  }

  if (direction === "prev") currentPage -= 1;
  if (direction === "next") currentPage += 1;
  currentPage = Math.max(0, Math.min(TOTAL_PAGES - 1, currentPage));

  const embed = buildHelpEmbed(interaction.user, client.user.displayAvatarURL(), currentPage);
  const components = buildHelpComponents(ownerId, currentPage);

  await interaction.update({ embeds: [embed], components });
});

// =====================================================
// LOGIN
// =====================================================

require("./modules/botLock").attachClientLockGuard(client, "help2.js", { scope: "utility" });
client.login(BOT_TOKEN);
