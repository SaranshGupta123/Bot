// ============================================================================
// DUAL-BOT PING & LATENCY MONITOR
// Works on BOTH Rainfall#6277 & HinataCore#8076 (servers + DMs)
//
// Commands:
//   - /ping             Interactive latency dashboard with Refresh button
//   - %ping             Prefix ping check (aliases: %latency, %pong)
// ============================================================================

"use strict";

const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");

const PREFIX = process.env.PREFIX || "%";

function formatUptime(ms) {
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(" ");
}

function getStatus(ms) {
  if (ms < 0) return { label: "Measuring...", color: 0x64748b, emoji: "⏳" };
  if (ms < 100) return { label: "Excellent", color: 0x22c55e, emoji: "🟢" };
  if (ms < 250) return { label: "Good", color: 0xeab308, emoji: "🟡" };
  return { label: "High Latency", color: 0xef4444, emoji: "🔴" };
}

function buildPingEmbed(client, roundTripMs) {
  const wsPing = Math.max(0, Math.round(client.ws.ping || 0));
  const status = getStatus(Math.max(roundTripMs, wsPing));
  const rssMb = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
  const guildCount = client.guilds.cache.size;
  const memberCount = client.guilds.cache.reduce((acc, g) => acc + (g.memberCount || 0), 0);

  return new EmbedBuilder()
    .setColor(status.color)
    .setTitle(`🏓 Pong! — ${client.user?.username || "Bot"} Latency`)
    .addFields(
      { name: "⚡ Bot Round-Trip", value: `\`${roundTripMs} ms\``, inline: true },
      { name: "🌐 WebSocket Ping", value: `\`${wsPing} ms\``, inline: true },
      { name: "📶 Status", value: `${status.emoji} **${status.label}**`, inline: true },
      { name: "⏱️ Uptime", value: `\`${formatUptime(client.uptime || 0)}\``, inline: true },
      { name: "💾 Memory (RSS)", value: `\`${rssMb} MB\``, inline: true },
      { name: "🛡️ Coverage", value: `\`${guildCount}\` servers · \`${memberCount}\` users`, inline: true },
    )
    .setFooter({ text: "Click Refresh Ping below to re-measure live latency" })
    .setTimestamp();
}

function buildRefreshRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId("ping_refresh")
      .setLabel("Refresh Ping")
      .setEmoji("🔄")
      .setStyle(ButtonStyle.Primary),
  );
}

function attachPingHandlers(client) {
  client.on(Events.MessageCreate, async (message) => {
    try {
      if (message.author.bot || !message.content) return;
      const content = message.content.trim().toLowerCase();
      if (!content.startsWith(PREFIX)) return;
      const cmd = content.slice(PREFIX.length).split(/\s+/)[0];
      if (!["ping", "latency", "pong"].includes(cmd)) return;

      const sent = await message.reply({
        embeds: [new EmbedBuilder().setColor(0x38bdf8).setDescription("⏳ Measuring live bot latency...")],
      });
      const roundTripMs = Math.max(1, sent.createdTimestamp - message.createdTimestamp);
      await sent.edit({
        embeds: [buildPingEmbed(client, roundTripMs)],
        components: [buildRefreshRow()],
      });
    } catch (err) {
      console.error("⚠️ [PingBot] Message error:", err?.message || err);
    }
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      if (interaction.isChatInputCommand() && interaction.commandName === "ping") {
        const start = Date.now();
        await interaction.reply({
          embeds: [new EmbedBuilder().setColor(0x38bdf8).setDescription("⏳ Pinging Discord gateway...")],
          components: [buildRefreshRow()],
        });
        const roundTripMs = Math.max(1, Date.now() - start);
        await interaction.editReply({
          embeds: [buildPingEmbed(client, roundTripMs)],
          components: [buildRefreshRow()],
        });
        return;
      }

      if (interaction.isButton() && interaction.customId === "ping_refresh") {
        const start = Date.now();
        await interaction.deferUpdate();
        const roundTripMs = Math.max(1, Date.now() - start);
        await interaction.editReply({
          embeds: [buildPingEmbed(client, roundTripMs)],
          components: [buildRefreshRow()],
        });
      }
    } catch (err) {
      if (err?.code === 10062) return;
      console.error("⚠️ [PingBot] Interaction error:", err?.message || err);
    }
  });
}

function startStandalone() {
  const tokens = Array.from(
    new Set(
      [process.env.DISCORD_TOKEN, process.env.DISCORD_TOKEN1]
        .map((t) => String(t || "").trim())
        .filter(Boolean),
    ),
  );
  if (!tokens.length) return;

  const pingSlash = new SlashCommandBuilder()
    .setName("ping")
    .setDescription("Show live bot latency, WebSocket ping, uptime, and RAM usage")
    .toJSON();

  tokens.forEach((token, idx) => {
    const client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
        GatewayIntentBits.DirectMessages,
      ],
      partials: [Partials.Channel, Partials.Message],
      allowedMentions: { parse: [] },
    });

    client.once(Events.ClientReady, async (c) => {
      console.log(`🏓 [Ping Bot #${idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers | %ping & /ping active)`);
      for (const g of c.guilds.cache.values()) {
        await g.commands.create(pingSlash).catch(() => {});
      }
    });

    attachPingHandlers(client);
    client.login(token).catch((err) => {
      console.error(`❌ [Ping Bot #${idx + 1}] Login failed:`, err?.message || err);
    });
  });
}

module.exports = { startStandalone, attachPingHandlers };
