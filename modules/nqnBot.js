// ============================================================================
// DUAL-BOT CROSS-SERVER EMOJI (NORMAL + ANIMATED) & STICKER MODULE (NQN)
// Allows members without Nitro to use emojis & stickers from ALL servers
// both Rainfall#6277 & HinataCore#8076 are connected to!
//
// Features:
//   - Auto-replaces :emoji_name: in chat (static + animated) via webhook
//   - /sticker <name>   (with live autocomplete across all servers)
//   - /emoji <name>     (with live autocomplete across all servers)
//   - /stickers         List available cross-server stickers
//   - /emojis           List available cross-server emojis
//   - /nqn <on|off>     Enable/disable auto :emoji: replacement per server
//   - Prefix commands:  %sticker <name> | %emoji <name> | %stickers | %emojis | %nqn on|off
// ============================================================================

"use strict";

const fs = require("fs");
const path = require("path");
const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  PermissionFlagsBits,
  SlashCommandBuilder,
  EmbedBuilder,
} = require("discord.js");

const PREFIX = process.env.PREFIX || "%";
const CONFIG_PATH = path.join(__dirname, "..", "data", "nqn-config.json");
const WEBHOOK_NAME = "Hinata NQN Relay";

// Cache channel webhooks to avoid hammering Discord API
const webhookCache = new Map();
// Guild toggle config persisted on disk
let nqnConfig = {};

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      nqnConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8")) || {};
    }
  } catch {
    nqnConfig = {};
  }
}

function saveConfig() {
  try {
    fs.mkdirSync(path.dirname(CONFIG_PATH), { recursive: true });
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(nqnConfig, null, 2));
  } catch {}
}

function isGuildEnabled(guildId) {
  if (!guildId) return false;
  if (Object.prototype.hasOwnProperty.call(nqnConfig, guildId)) {
    return nqnConfig[guildId] !== false;
  }
  return true; // ON by default
}

function isPrimaryWorkerForGuild(workers, workerIdx, guildId) {
  for (const w of workers) {
    if (!w.ready || !w.client) continue;
    if (w.client.guilds.cache.has(guildId)) {
      return w.idx === workerIdx;
    }
  }
  return workerIdx === 0;
}

// Collect ALL custom emojis (static + animated) from ALL connected bots/servers
function getAllEmojis(workers) {
  const map = new Map(); // id -> { id, name, animated, guildName, formatted }
  for (const w of workers) {
    if (!w.ready || !w.client) continue;
    for (const guild of w.client.guilds.cache.values()) {
      for (const emoji of guild.emojis.cache.values()) {
        if (!emoji.available) continue;
        if (!map.has(emoji.id)) {
          map.set(emoji.id, {
            id: emoji.id,
            name: emoji.name,
            animated: Boolean(emoji.animated),
            guildName: guild.name,
            formatted: emoji.animated
              ? `<a:${emoji.name}:${emoji.id}>`
              : `<:${emoji.name}:${emoji.id}>`,
          });
        }
      }
    }
  }
  return Array.from(map.values());
}

function findEmojiByName(workers, rawName) {
  const target = String(rawName || "").trim().toLowerCase();
  if (!target) return null;
  const all = getAllEmojis(workers);
  // Exact match (prefer animated if duplicate name exists)
  const exact = all.filter((e) => e.name.toLowerCase() === target);
  if (exact.length) {
    return exact.find((e) => e.animated) || exact[0];
  }
  return all.find((e) => e.name.toLowerCase().includes(target)) || null;
}

// Collect ALL stickers from ALL connected bots/servers
function getAllStickers(workers) {
  const map = new Map(); // id -> { id, name, url, format, guildName }
  for (const w of workers) {
    if (!w.ready || !w.client) continue;
    for (const guild of w.client.guilds.cache.values()) {
      for (const st of guild.stickers.cache.values()) {
        if (!st.available && st.available !== null && st.available !== undefined) continue;
        if (!map.has(st.id)) {
          map.set(st.id, {
            id: st.id,
            name: st.name,
            url: st.url,
            format: st.format,
            guildName: guild.name,
          });
        }
      }
    }
  }
  return Array.from(map.values());
}

function findStickerByName(workers, rawName) {
  const target = String(rawName || "").trim().toLowerCase();
  if (!target) return null;
  const all = getAllStickers(workers);
  const exact = all.find((s) => s.name.toLowerCase() === target);
  if (exact) return exact;
  return all.find((s) => s.name.toLowerCase().includes(target)) || null;
}

async function getOrCreateWebhook(channel) {
  const targetChannel = channel.isThread?.() ? channel.parent : channel;
  if (!targetChannel || !targetChannel.fetchWebhooks) return null;

  const cached = webhookCache.get(targetChannel.id);
  if (cached) return cached;

  try {
    const me = targetChannel.guild?.members?.me;
    if (me && !targetChannel.permissionsFor(me)?.has(PermissionFlagsBits.ManageWebhooks)) {
      return null;
    }
    const hooks = await targetChannel.fetchWebhooks();
    let hook = hooks.find((h) => h.name === WEBHOOK_NAME && h.token);
    if (!hook) {
      hook = await targetChannel.createWebhook({
        name: WEBHOOK_NAME,
        reason: "Cross-server emoji & sticker relay (NQN)",
      });
    }
    webhookCache.set(targetChannel.id, hook);
    return hook;
  } catch {
    return null;
  }
}

async function sendAsUser(channel, memberOrUser, payload) {
  const displayName = memberOrUser?.displayName || memberOrUser?.globalName || memberOrUser?.username || "User";
  const avatarURL = memberOrUser?.displayAvatarURL?.({ size: 256 }) || memberOrUser?.user?.displayAvatarURL?.({ size: 256 });
  const isThread = Boolean(channel.isThread?.());

  const hook = await getOrCreateWebhook(channel);
  if (hook) {
    try {
      const sendOpts = {
        ...payload,
        username: displayName.slice(0, 80),
        avatarURL,
        allowedMentions: { parse: ["users"] },
      };
      if (isThread) sendOpts.threadId = channel.id;
      return await hook.send(sendOpts);
    } catch {
      webhookCache.delete(isThread ? channel.parentId : channel.id);
    }
  }
  // Fallback if bot lacks ManageWebhooks permission
  return channel.send({
    ...payload,
    allowedMentions: { parse: [] },
  });
}

// Replace standalone :emoji_name: outside existing <:name:id> / <a:name:id> and code blocks
function replaceEmojiShortcodes(text, workers) {
  if (!text || !text.includes(":")) return { changed: false, content: text };

  // Split out code blocks & inline code so we never corrupt code snippets
  const segments = text.split(/(```[\s\S]*?```|`[^`]+`|<a?:[a-zA-Z0-9_]+:\d+>)/g);
  let changed = false;

  const rebuilt = segments.map((seg) => {
    if (seg.startsWith("```") || seg.startsWith("`") || /^<a?:[a-zA-Z0-9_]+:\d+>$/.test(seg)) {
      return seg;
    }
    return seg.replace(/:([a-zA-Z0-9_]{2,32}):/g, (full, name) => {
      const match = findEmojiByName(workers, name);
      if (!match) return full;
      changed = true;
      return match.formatted;
    });
  });

  return { changed, content: rebuilt.join("") };
}

function buildSlashCommands() {
  return [
    new SlashCommandBuilder()
      .setName("sticker")
      .setDescription("Send a sticker from any connected server (no Nitro needed)")
      .addStringOption((opt) =>
        opt.setName("name").setDescription("Sticker name").setRequired(true).setAutocomplete(true),
      ),
    new SlashCommandBuilder()
      .setName("emoji")
      .setDescription("Send a normal or animated emoji from any connected server")
      .addStringOption((opt) =>
        opt.setName("name").setDescription("Emoji name").setRequired(true).setAutocomplete(true),
      ),
    new SlashCommandBuilder()
      .setName("stickers")
      .setDescription("List all stickers available across connected servers"),
    new SlashCommandBuilder()
      .setName("emojis")
      .setDescription("List all normal & animated emojis available across connected servers"),
    new SlashCommandBuilder()
      .setName("nqn")
      .setDescription("Enable or disable automatic :emoji: replacement in this server")
      .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
      .addStringOption((opt) =>
        opt
          .setName("state")
          .setDescription("Turn auto-emoji replacement on or off")
          .setRequired(true)
          .addChoices({ name: "ON", value: "on" }, { name: "OFF", value: "off" }),
      ),
  ].map((c) => c.toJSON());
}

function attachNqnHandlers(client, workers, workerIdx) {
  // Message listener: auto-replace :emoji_name: + prefix commands
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || message.webhookId || !message.guild) return;
    if (!isPrimaryWorkerForGuild(workers, workerIdx, message.guild.id)) return;

    const trimmed = message.content.trim();
    const lower = trimmed.toLowerCase();

    // Admin toggle: %nqn on|off
    if (lower.startsWith(`${PREFIX}nqn`)) {
      if (!message.member?.permissions?.has(PermissionFlagsBits.ManageGuild)) {
        return message.reply("❌ You need **Manage Server** permission to toggle NQN.").catch(() => {});
      }
      const arg = trimmed.slice(PREFIX.length + 3).trim().toLowerCase();
      if (arg === "on" || arg === "enable") {
        nqnConfig[message.guild.id] = true;
        saveConfig();
        return message.reply("✅ Cross-server `:emoji:` auto-replacement is now **ON**.").catch(() => {});
      }
      if (arg === "off" || arg === "disable") {
        nqnConfig[message.guild.id] = false;
        saveConfig();
        return message.reply("⏸ Cross-server `:emoji:` auto-replacement is now **OFF**.").catch(() => {});
      }
      return message.reply(`Status: **${isGuildEnabled(message.guild.id) ? "ON" : "OFF"}** — use \`${PREFIX}nqn on\` or \`${PREFIX}nqn off\`.`).catch(() => {});
    }

    // %stickers
    if (lower === `${PREFIX}stickers`) {
      const list = getAllStickers(workers);
      if (!list.length) return message.reply("No stickers found across connected servers yet.").catch(() => {});
      const preview = list.slice(0, 35).map((s) => `\`${s.name}\``).join(", ");
      const embed = new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle(`🏷 Cross-Server Stickers (${list.length})`)
        .setDescription(`${preview}${list.length > 35 ? `\n...and ${list.length - 35} more` : ""}\n\nUse \`/sticker <name>\` or \`${PREFIX}sticker <name>\`!`);
      return message.reply({ embeds: [embed] }).catch(() => {});
    }

    // %emojis
    if (lower === `${PREFIX}emojis`) {
      const list = getAllEmojis(workers);
      if (!list.length) return message.reply("No custom emojis found across connected servers yet.").catch(() => {});
      const preview = list.slice(0, 35).map((e) => `${e.formatted} \`:${e.name}:\``).join("  ");
      const embed = new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle(`✨ Cross-Server Emojis (${list.length})`)
        .setDescription(`${preview}${list.length > 35 ? `\n...and ${list.length - 35} more` : ""}\n\nType \`:emoji_name:\` in any message or use \`/emoji <name>\`!`);
      return message.reply({ embeds: [embed] }).catch(() => {});
    }

    // %sticker <name>
    if (lower.startsWith(`${PREFIX}sticker `)) {
      const query = trimmed.slice(PREFIX.length + 8).trim();
      const st = findStickerByName(workers, query);
      if (!st) return message.reply(`❌ No sticker found matching \`${query}\`.`).catch(() => {});
      await message.delete().catch(() => {});
      return sendAsUser(message.channel, message.member || message.author, {
        files: [{ attachment: st.url, name: `${st.name.replace(/[^a-zA-Z0-9_-]/g, "_") || "sticker"}.png` }],
      }).catch(() => {});
    }

    // %emoji <name>
    if (lower.startsWith(`${PREFIX}emoji `)) {
      const query = trimmed.slice(PREFIX.length + 6).trim().replace(/:/g, "");
      const em = findEmojiByName(workers, query);
      if (!em) return message.reply(`❌ No emoji found matching \`${query}\`.`).catch(() => {});
      await message.delete().catch(() => {});
      return sendAsUser(message.channel, message.member || message.author, { content: em.formatted }).catch(() => {});
    }

    // Auto-replace :emoji_name: in regular messages (static + animated)
    if (!isGuildEnabled(message.guild.id)) return;
    if (trimmed.startsWith(PREFIX)) return;

    const { changed, content } = replaceEmojiShortcodes(message.content, workers);
    if (!changed) return;

    const files = Array.from(message.attachments.values()).map((a) => ({
      attachment: a.url,
      name: a.name || "file",
    }));

    const sent = await sendAsUser(message.channel, message.member || message.author, {
      content: content.slice(0, 2000),
      files: files.length ? files : undefined,
    }).catch(() => null);

    if (sent) {
      await message.delete().catch(() => {});
    }
  });

  // Slash commands + autocomplete
  client.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.isAutocomplete()) {
      const focused = String(interaction.options.getFocused() || "").toLowerCase();
      if (interaction.commandName === "sticker") {
        const matches = getAllStickers(workers)
          .filter((s) => !focused || s.name.toLowerCase().includes(focused))
          .slice(0, 25)
          .map((s) => ({ name: `${s.name} (${s.guildName})`.slice(0, 100), value: s.name.slice(0, 100) }));
        return interaction.respond(matches).catch(() => {});
      }
      if (interaction.commandName === "emoji") {
        const matches = getAllEmojis(workers)
          .filter((e) => !focused || e.name.toLowerCase().includes(focused))
          .slice(0, 25)
          .map((e) => ({
            name: `${e.animated ? "🎞 " : ""}:${e.name}: (${e.guildName})`.slice(0, 100),
            value: e.name.slice(0, 100),
          }));
        return interaction.respond(matches).catch(() => {});
      }
      return;
    }

    if (!interaction.isChatInputCommand()) return;
    if (!["sticker", "emoji", "stickers", "emojis", "nqn"].includes(interaction.commandName)) return;

    if (interaction.commandName === "nqn") {
      if (!interaction.guildId) return interaction.reply({ content: "Use this inside a server.", ephemeral: true }).catch(() => {});
      const state = interaction.options.getString("state", true);
      nqnConfig[interaction.guildId] = state === "on";
      saveConfig();
      return interaction.reply({
        content: `✅ Auto \`:emoji:\` replacement is now **${state.toUpperCase()}** in this server.`,
        ephemeral: true,
      }).catch(() => {});
    }

    if (interaction.commandName === "stickers") {
      const list = getAllStickers(workers);
      if (!list.length) return interaction.reply({ content: "No stickers found across connected servers.", ephemeral: true }).catch(() => {});
      const preview = list.slice(0, 35).map((s) => `\`${s.name}\``).join(", ");
      const embed = new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle(`🏷 Cross-Server Stickers (${list.length})`)
        .setDescription(`${preview}${list.length > 35 ? `\n...and ${list.length - 35} more` : ""}`);
      return interaction.reply({ embeds: [embed], ephemeral: true }).catch(() => {});
    }

    if (interaction.commandName === "emojis") {
      const list = getAllEmojis(workers);
      if (!list.length) return interaction.reply({ content: "No custom emojis found across connected servers.", ephemeral: true }).catch(() => {});
      const preview = list.slice(0, 35).map((e) => `${e.formatted} \`:${e.name}:\``).join("  ");
      const embed = new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle(`✨ Cross-Server Emojis (${list.length})`)
        .setDescription(`${preview}${list.length > 35 ? `\n...and ${list.length - 35} more` : ""}`);
      return interaction.reply({ embeds: [embed], ephemeral: true }).catch(() => {});
    }

    if (interaction.commandName === "sticker") {
      const q = interaction.options.getString("name", true);
      const st = findStickerByName(workers, q);
      if (!st) return interaction.reply({ content: `❌ No sticker found matching \`${q}\`.`, ephemeral: true }).catch(() => {});
      await interaction.reply({ content: `✅ Sent sticker **${st.name}**`, ephemeral: true }).catch(() => {});
      return sendAsUser(interaction.channel, interaction.member || interaction.user, {
        files: [{ attachment: st.url, name: `${st.name.replace(/[^a-zA-Z0-9_-]/g, "_") || "sticker"}.png` }],
      }).catch(() => {});
    }

    if (interaction.commandName === "emoji") {
      const q = interaction.options.getString("name", true).replace(/:/g, "");
      const em = findEmojiByName(workers, q);
      if (!em) return interaction.reply({ content: `❌ No emoji found matching \`${q}\`.`, ephemeral: true }).catch(() => {});
      await interaction.reply({ content: `✅ Sent ${em.formatted}`, ephemeral: true }).catch(() => {});
      return sendAsUser(interaction.channel, interaction.member || interaction.user, {
        content: em.formatted,
      }).catch(() => {});
    }
  });
}

function startStandalone() {
  loadConfig();
  const tokens = Array.from(
    new Set(
      [process.env.DISCORD_TOKEN, process.env.DISCORD_TOKEN1]
        .map((t) => String(t || "").trim())
        .filter(Boolean),
    ),
  );
  if (!tokens.length) return;

  const workers = tokens.map((token, idx) => ({
    idx,
    token,
    ready: false,
    client: new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildEmojisAndStickers,
        GatewayIntentBits.MessageContent,
      ],
      partials: [Partials.Channel, Partials.Message],
      allowedMentions: { parse: [] },
    }),
  }));

  const slashPayload = buildSlashCommands();
  for (const w of workers) {
    w.client.once(Events.ClientReady, async (c) => {
      w.ready = true;
      // Fetch stickers on all guilds so cache is immediately warm
      for (const g of c.guilds.cache.values()) {
        await g.stickers.fetch().catch(() => {});
        await g.emojis.fetch().catch(() => {});
      }
      const emojiCount = getAllEmojis(workers).length;
      const stickerCount = getAllStickers(workers).length;
      console.log(`✨ [NQN Bot #${w.idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers | ${emojiCount} emojis | ${stickerCount} stickers)`);
      // Register NQN slash commands additively (preserves existing /afk, /imagine, etc.)
      for (const g of c.guilds.cache.values()) {
        for (const cmd of slashPayload) {
          await g.commands.create(cmd).catch(() => {});
        }
      }
    });
    attachNqnHandlers(w.client, workers, w.idx);
    w.client.login(w.token).catch((err) => {
      console.error(`❌ [NQN Bot #${w.idx + 1}] Login failed:`, err.message);
    });
  }
}

module.exports = { startStandalone, attachNqnHandlers };
