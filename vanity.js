require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
  Events,
} = require("discord.js");
const perms = require("./modules/permissions");
const channelRouter = require("./modules/channelRouter");

const BOT_TOKEN = process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN1;
if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN is missing from .env");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once(Events.ClientReady, (c) => {
  console.log(`✨ Vanity bot online as ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  const trimmed = message.content.trim();
  const lower = trimmed.toLowerCase();
  const isBare = lower === "vanity" || lower === "%vanity";
  const isSub = lower.startsWith("%vanity ");
  if (!isBare && !isSub) return;

  const args = isSub ? trimmed.slice("%vanity".length).trim().split(/\s+/) : [];
  const sub = (args[0] || "").toLowerCase();

  // Admin subcommand: %vanity channel #ch | clear
  if (sub === "channel" || sub === "set" || sub === "clear") {
    if (!(await perms.requireTierMessage(message, "admin", "configure the vanity embed channel"))) return;
    if (sub === "clear") {
      channelRouter.setRoute(message.guild.id, "vanity", null);
      return message.reply("✅ Vanity embeds will now reply in the current channel.");
    }
    const ch = message.mentions.channels.first();
    if (!ch || !ch.isTextBased()) return message.reply("Usage: `%vanity channel #channel` or `%vanity clear`");
    channelRouter.setRoute(message.guild.id, "vanity", ch.id);
    return message.reply(`✅ Vanity embeds will now be sent to ${ch}.`);
  }

  // Member command: %vanity / vanity
  try {
    let code = message.guild.vanityURLCode || null;
    let uses = null;

    try {
      const vanity = await message.guild.fetchVanityData();
      if (vanity?.code) {
        code = vanity.code;
        uses = typeof vanity.uses === "number" ? vanity.uses : null;
      }
    } catch {
      // Fallback safely to cached guild.vanityURLCode when bot lacks ManageGuild
    }

    if (!code) {
      return message.reply("🌸 This server doesn't have a custom vanity URL yet (Level 3 Server Boost required).");
    }

    const vanityURL = `https://discord.gg/${code}`;
    const embed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setTitle(`🔗 ${message.guild.name} — Server Vanity URL`)
      .setDescription(`**${vanityURL}**\n\nBoost Tier: **Level ${message.guild.premiumTier || 0}** · Boosts: **${message.guild.premiumSubscriptionCount || 0}**`)
      .setThumbnail(message.guild.iconURL({ size: 128 }) || null)
      .setFooter({
        text: uses !== null ? `Total Vanity Uses: ${uses.toLocaleString()} • Requested by ${message.author.username}` : `Requested by ${message.author.username}`,
      })
      .setTimestamp();

    await channelRouter.sendRoutedEmbed(message, "vanity", { content: vanityURL, embeds: [embed] }, { allowGlobalFallback: false });
  } catch (error) {
    console.error("❌ Vanity error:", error.message);
    await message.reply("🥺 I couldn't fetch the vanity link for this server right now.").catch(() => { });
  }
});

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in vanity.js:", err?.message || err));
require("./modules/botLock").attachClientLockGuard(client, "vanity.js", { scope: "roles" });
client.login(BOT_TOKEN);
