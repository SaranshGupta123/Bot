require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Partials,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  Events,
} = require("discord.js");
const {
  HELP_CATEGORIES,
  findCategoryIndex,
  buildHelpEmbed,
} = require("./modules/helpData");

const PREFIX = "%";
const BOT_TOKENS = Array.from(
  new Set(
    [process.env.DISCORD_TOKEN, process.env.DISCORD_TOKEN1].filter(
      (t) => typeof t === "string" && t.trim().length > 20,
    ),
  ),
);

if (!BOT_TOKENS.length) {
  console.error("❌ DISCORD_TOKEN (or DISCORD_TOKEN1) is missing from .env");
  process.exit(1);
}

const TOTAL_PAGES = HELP_CATEGORIES.length;

function generateCommandsEmbed(user, botAvatarURL, page) {
  const embed = buildHelpEmbed(user, botAvatarURL, page);
  embed.setTitle(embed.data.title.replace("✨ Bot Command Guide", "📜 Full Bot Commands & Examples"));
  return embed;
}

function generateCommandsComponents(userId, page) {
  const safePage = Math.max(0, Math.min(TOTAL_PAGES - 1, Number(page) || 0));

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId(`cmds_select_${userId}`)
    .setPlaceholder("📂 Jump directly to a command category...")
    .addOptions(
      HELP_CATEGORIES.map((cat, idx) => ({
        label: `${idx + 1}. ${cat.shortLabel}`,
        description: cat.summary.slice(0, 95),
        value: String(idx),
        emoji: cat.emoji,
        default: idx === safePage,
      })),
    );

  const buttons = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`cmds_prev_${userId}_${safePage}`)
      .setLabel("Previous")
      .setEmoji("◀️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage === 0),
    new ButtonBuilder()
      .setCustomId(`cmds_page_${userId}`)
      .setLabel(`Page ${safePage + 1} / ${TOTAL_PAGES}`)
      .setStyle(ButtonStyle.Primary)
      .setDisabled(true),
    new ButtonBuilder()
      .setCustomId(`cmds_next_${userId}_${safePage}`)
      .setLabel("Next")
      .setEmoji("▶️")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(safePage === TOTAL_PAGES - 1),
  );

  return [new ActionRowBuilder().addComponents(selectMenu), buttons];
}

// ============================================================
// EVENTS (DUAL-BOT: BOTH BOTS SUPPORT DMs, ZERO SERVER DUPES)
// ============================================================

const cmdWorkers = [];

function spawnCommandsWorker(token, idx) {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel, Partials.Message],
  });

  const worker = { idx, client, ready: false };

  client.once(Events.ClientReady, () => {
    worker.ready = true;
    console.log(`✅ [Commands Bot #${idx + 1}] Logged in as ${client.user.tag} (DMs ENABLED)`);
    if (idx === 0) {
      console.log(`📜 Use ${PREFIX}commands [topic] (All members + DMs!) • ${TOTAL_PAGES} pages with examples`);
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    if (message.guild && idx > 0) {
      const primaryInGuild = cmdWorkers.some(
        (w) => w.idx < idx && w.ready && w.client.guilds.cache.has(message.guild.id),
      );
      if (primaryInGuild) return;
    }

    const raw = message.content.trim();
    const lower = raw.toLowerCase();
    if (lower !== `${PREFIX}commands` && !lower.startsWith(`${PREFIX}commands `)) return;

    const topic = raw.slice(`${PREFIX}commands`.length).trim();
    const page = topic ? findCategoryIndex(topic) : 0;

    try {
      const embed = generateCommandsEmbed(
        message.author,
        client.user.displayAvatarURL(),
        page,
      );
      const components = generateCommandsComponents(message.author.id, page);

      await message.reply({
        embeds: [embed],
        components,
      });
    } catch (error) {
      console.error("❌ Error sending %commands:", error);
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.isStringSelectMenu() && interaction.customId.startsWith("cmds_select_")) {
      const ownerId = interaction.customId.replace("cmds_select_", "");
      if (ownerId && interaction.user.id !== ownerId) {
        return interaction.reply({
          content: "❌ You cannot control someone else's commands menu. Run `%commands` to open your own!",
          ephemeral: true,
        });
      }
      const page = parseInt(interaction.values[0], 10) || 0;
      return interaction.update({
        embeds: [generateCommandsEmbed(interaction.user, client.user.displayAvatarURL(), page)],
        components: generateCommandsComponents(ownerId, page),
      });
    }

    if (!interaction.isButton()) return;

    const customId = interaction.customId;
    if (!customId.startsWith("cmds_prev_") && !customId.startsWith("cmds_next_")) {
      return;
    }

    const parts = customId.split("_");
    const direction = parts[1];
    const ownerId = parts[2];
    let page = parseInt(parts[3], 10) || 0;

    if (ownerId && interaction.user.id !== ownerId) {
      return interaction.reply({
        content: "❌ You cannot control someone else's commands menu. Run `%commands` to open your own!",
        ephemeral: true,
      });
    }

    if (direction === "prev") page -= 1;
    if (direction === "next") page += 1;
    page = Math.max(0, Math.min(TOTAL_PAGES - 1, page));

    await interaction.update({
      embeds: [generateCommandsEmbed(interaction.user, client.user.displayAvatarURL(), page)],
      components: generateCommandsComponents(ownerId, page),
    });
  });

  require("./modules/botLock").attachClientLockGuard(client, `commands.js#${idx + 1}`, {
    scope: idx === 0 ? "messages" : `messages_b${idx + 1}`,
  });
  cmdWorkers.push(worker);
  client.login(token).catch((err) => {
    console.error(`❌ [Commands Bot #${idx + 1}] Login failed:`, err.message);
  });
}

BOT_TOKENS.forEach((tok, i) => spawnCommandsWorker(tok, i));
