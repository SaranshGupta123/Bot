require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  EmbedBuilder,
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
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once(Events.ClientReady, (c) => {
  console.log(`✨ Vanity lookup bot online as ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  const command = message.content.trim().toLowerCase();
  if (command !== "vanity" && command !== "%vanity") return;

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
      return message.reply("🌸 This server doesn't have a custom vanity URL yet.");
    }

    const vanityURL = `https://discord.gg/${code}`;
    const embed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setTitle(`🔗 ${message.guild.name} — Server Vanity URL`)
      .setDescription(`**${vanityURL}**`)
      .setFooter({
        text: uses !== null ? `Total Vanity Uses: ${uses.toLocaleString()}` : "Copy & share invite link",
      })
      .setTimestamp();

    await message.reply({ content: vanityURL, embeds: [embed] });
  } catch (error) {
    console.error("❌ Vanity error:", error.message);
    await message.reply("🥺 I couldn't fetch the vanity link for this server right now.").catch(() => { });
  }
});

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in vanity.js:", err?.message || err));
require("./modules/botLock").attachClientLockGuard(client, "vanity.js", { scope: "roles" });
client.login(BOT_TOKEN);
