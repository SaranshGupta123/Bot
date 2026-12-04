// ============================================================================
// UNIFIED CHANNEL ROUTER FOR ALL BOT EMBEDS & OUTPUTS (Atomic JSON, PM2 Safe)
// Lets Admins bind ANY bot/module's embeds to a specific channel — or clear
// to reply in the current channel!
//
// Commands:
//   %setchannel <feature> <#channel>  — Push that feature's embeds to #channel
//   %setchannel clear <feature>       — Reset back to default / current channel
//   %setchannel list                  — Show all configured feature channels
// ============================================================================

const fs = require("fs");
const path = require("path");
const { EmbedBuilder } = require("discord.js");
const perms = require("./permissions");

const ROUTES_DIR = path.join(__dirname, "..", "data", "channels");

const VALID_ROUTES = {
  levelup: "Level-Up Embeds & Rank Announcements",
  levelcmds: "Leveling Commands Output (%rank, %lb, %shop)",
  study: "Study Session & Leaderboard Embeds",
  autorole: "Auto-Role Join Logs & Notifications",
  giveaway: "Giveaway Embeds",
  poll: "Poll & Voting Embeds",
  vanity: "Vanity Link Embeds",
  welcome: "Welcome Embeds",
  leave: "Leave Embeds",
  tickets: "Ticket Panels & Transcripts",
  verification: "Verification Gate Panel",
  modlog: "Moderation & Warning Logs",
  security: "Anti-Nuke & Security Alerts",
  alllogs: "Master All-Events Logging Channel",
  botembeds: "Global Default Embed Channel (fallback for routed bots)",
};

function ensureDir() {
  try {
    fs.mkdirSync(ROUTES_DIR, { recursive: true });
  } catch { }
}

function guildFile(guildId) {
  const safe = String(guildId || "global").replace(/[^0-9a-zA-Z_-]/g, "");
  return path.join(ROUTES_DIR, `${safe}.json`);
}

function loadGuildRoutes(guildId) {
  if (!guildId) return {};
  const fp = guildFile(guildId);
  try {
    if (!fs.existsSync(fp)) return {};
    const parsed = JSON.parse(fs.readFileSync(fp, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function saveGuildRoutes(guildId, routes) {
  ensureDir();
  const fp = guildFile(guildId);
  const tmp = `${fp}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(routes, null, 2), "utf8");
  fs.renameSync(tmp, fp);
  return routes;
}

function setRoute(guildId, feature, channelId) {
  const key = String(feature || "").toLowerCase();
  const routes = loadGuildRoutes(guildId);
  if (!channelId) {
    delete routes[key];
  } else {
    routes[key] = String(channelId);
  }
  return saveGuildRoutes(guildId, routes);
}

function getRouteChannelId(guildId, feature) {
  const routes = loadGuildRoutes(guildId);
  const key = String(feature || "").toLowerCase();
  return routes[key] || null;
}

function resolveRouteChannel(guild, feature, fallbackChannel = null, { allowGlobalFallback = false } = {}) {
  if (!guild) return fallbackChannel;
  const routes = loadGuildRoutes(guild.id);
  const key = String(feature || "").toLowerCase();
  const specificId = routes[key];
  if (specificId) {
    const ch = guild.channels.cache.get(specificId);
    if (ch?.isTextBased?.()) return ch;
  }
  if (allowGlobalFallback && routes.botembeds) {
    const gch = guild.channels.cache.get(routes.botembeds);
    if (gch?.isTextBased?.()) return gch;
  }
  return fallbackChannel;
}

/**
 * Sends a payload (embeds/files/content) to the configured routed channel for `feature`.
 * If routed to a different channel than `sourceMessage.channel`, sends a short confirmation link!
 */
async function sendRoutedEmbed(sourceMessage, feature, payload, { allowGlobalFallback = true } = {}) {
  const guild = sourceMessage?.guild;
  const target = resolveRouteChannel(guild, feature, sourceMessage?.channel, { allowGlobalFallback });
  if (!target?.isTextBased?.()) return null;

  if (sourceMessage && target.id !== sourceMessage.channelId) {
    const sent = await target.send(payload).catch(() => null);
    if (sent) {
      await sourceMessage
        .reply(`📨 Sent embed to ${target} ([Jump to message](${sent.url})).`)
        .catch(() => { });
    }
    return sent;
  }
  if (sourceMessage) {
    return sourceMessage.reply(payload).catch(() => target.send(payload).catch(() => null));
  }
  return target.send(payload).catch(() => null);
}

/**
 * Handles `%setchannel` / `%route` command inside any bot
 */
async function handleChannelRouterCommand(message, prefix = "%", { onRouteChanged } = {}) {
  if (!message.guild || message.author.bot) return false;
  const raw = message.content.trim();
  const lower = raw.toLowerCase();
  if (
    lower !== `${prefix}setchannel` &&
    !lower.startsWith(`${prefix}setchannel `) &&
    lower !== `${prefix}route` &&
    !lower.startsWith(`${prefix}route `)
  ) {
    return false;
  }

  const args = raw.slice(prefix.length).trim().split(/\s+/);
  const sub = (args[1] || "list").toLowerCase();

  if (sub === "list" || sub === "status" || sub === "help") {
    const routes = loadGuildRoutes(message.guild.id);
    const lines = Object.entries(VALID_ROUTES).map(([k, desc]) => {
      const chId = routes[k];
      return `• \`${k}\` — ${chId ? `<#${chId}>` : "_Default / Current channel_"} *(${desc})*`;
    });
    const embed = new EmbedBuilder()
      .setColor(0x38bdf8)
      .setTitle(`📡 ${message.guild.name} — Embed & Feature Channel Routes`)
      .setDescription(lines.join("\n"))
      .addFields({
        name: "📌 Commands (Admin)",
        value:
          `\`${prefix}setchannel <feature> #channel\` — Send that feature's embeds to a specific channel\n` +
          `\`${prefix}setchannel clear <feature>\` — Reset to default/current channel\n` +
          `\`${prefix}setchannel clear all\` — Reset all channel routes`,
      })
      .setTimestamp();
    await message.reply({ embeds: [embed] });
    return true;
  }

  if (!(await perms.requireTierMessage(message, "admin", "configure feature embed channels"))) {
    return true;
  }

  if (sub === "clear" || sub === "reset" || sub === "off") {
    const feature = (args[2] || "").toLowerCase();
    if (feature === "all") {
      saveGuildRoutes(message.guild.id, {});
      if (onRouteChanged) onRouteChanged(message.guild.id, "all", null);
      await message.reply("🧹 Cleared **all** custom embed channel routes. Bots will use their default/current channels.");
      return true;
    }
    if (!VALID_ROUTES[feature]) {
      await message.reply(
        `⚠️ Unknown feature \`${feature || "?"}\`.\nValid features: ${Object.keys(VALID_ROUTES).map((k) => `\`${k}\``).join(", ")}`,
      );
      return true;
    }
    setRoute(message.guild.id, feature, null);
    if (onRouteChanged) onRouteChanged(message.guild.id, feature, null);
    await message.reply(`✅ Cleared custom channel route for **\`${feature}\`**.`);
    return true;
  }

  const feature = sub;
  if (!VALID_ROUTES[feature]) {
    await message.reply(
      `⚠️ Unknown feature \`${feature}\`.\nValid features: ${Object.keys(VALID_ROUTES).map((k) => `\`${k}\``).join(", ")}\n**Example:** \`${prefix}setchannel levelup #level-ups\``,
    );
    return true;
  }

  const ch =
    message.mentions.channels.first() ||
    message.guild.channels.cache.get((args[2] || "").replace(/\D/g, ""));
  if (!ch || !ch.isTextBased()) {
    await message.reply(`⚠️ Mention a valid text channel.\n**Example:** \`${prefix}setchannel ${feature} #channel\``);
    return true;
  }

  setRoute(message.guild.id, feature, ch.id);
  if (onRouteChanged) onRouteChanged(message.guild.id, feature, ch.id);
  await message.reply(`✅ **\`${feature}\`** embeds & outputs will now be sent to ${ch}!`);
  return true;
}

module.exports = {
  VALID_ROUTES,
  loadGuildRoutes,
  saveGuildRoutes,
  setRoute,
  getRouteChannelId,
  resolveRouteChannel,
  sendRoutedEmbed,
  handleChannelRouterCommand,
};
