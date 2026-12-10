// ============================================================================
// UNIFIED CHANNEL ROUTER FOR ALL BOT EMBEDS & OUTPUTS (Atomic JSON, PM2 Safe)
// Lets Admins bind ANY bot/module to its own dedicated channel so messages are
// thrown ONLY into that channel — with optional strict lock mode & 1-click
// channel auto-creation!
//
// Commands:
//   %setchannel <feature> <#channel>        — Throw feature's messages into #channel only
//   %setchannel lock <feature|all> <on|off> — Strictly block commands outside assigned channel
//   %setchannel create <feature|all>        — Auto-create & bind dedicated channel(s)
//   %setchannel clear <feature|all>         — Reset back to default / current channel
//   %setchannel list                        — Show all configured feature channels & locks
// ============================================================================

const fs = require("fs");
const path = require("path");
const { EmbedBuilder, ChannelType } = require("discord.js");
const perms = require("./permissions");

const ROUTES_DIR = path.join(__dirname, "..", "data", "channels");

const VALID_ROUTES = {
  // AI-Powered & Safety Bots (#17-#20, #29)
  aiassistant: "AI Server Assistant (@Bot Q&A, rules & server memory)",
  aiimage: "AI Image & Video Generator (/imagine, %imagine, /animate)",
  voicetotext: "Voice-to-Text Bot (%transcribe, %vtt, auto-transcribe)",
  aimod: "AI Moderation Alerts (%aimod toxicity & harassment logs)",
  antiscam: "Anti-Scam & Phishing Alerts (%scam link shield)",

  // Creator, Utility & Community Bots (#21-#28)
  obs: "OBS Studio Controller (%obs panel, stream, record, scenes)",
  youtube: "YouTube Live & Upload Announcer (%yt add, live alerts)",
  birthdays: "Birthday Wishes & Upcoming Reminders (%bday)",
  mcbridge: "Two-Way Minecraft ↔ Discord Chat Bridge (%mcbridge)",
  portfolio: "Developer Portfolio & GitHub Stats (%portfolio, %github, %repo)",
  movienight: "Movie Night Polls, Watch Parties & Reminders (%movie)",

  // Interactive & Fun Bot Modules
  gamestats: "Gaming Stats & Account Connect (%gconnect, %val, %genshin, %mc, %gamer)",
  memes: "Meme Bot, Generator & Battles (%meme, %mememaker, %memebattle)",
  truthordare: "Truth or Dare, Party Lobby, WYR, NHIE & Paranoia (%truth, %dare, %tod, %wyr)",
  shipping: "Shipping, Marriages, Soulmate & Reaction GIFs (%ship, %marry, %couple, %hug)",
  confessions: "Anonymous Confessions Channel (%confess)",
  drawing: "Drawing Studio, r/place Canvas, Vector Art & Gallery (%draw, %place, %canvas)",
  games: "Arcade Games, Casino, Wordle, Trivia & Mini-RPG (%play, %wordle, %trivia)",
  analytics: "Server & Member Message/VC Tracker & Leaderboards (%stats, %vctime, %vclb)",

  // Core Server Suite Modules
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

const ROUTE_ALIASES = {
  ai: "aiassistant",
  assistant: "aiassistant",
  image: "aiimage",
  imagine: "aiimage",
  aigen: "aiimage",
  vtt: "voicetotext",
  transcribe: "voicetotext",
  voice: "voicetotext",
  scam: "antiscam",
  phishing: "antiscam",
  yt: "youtube",
  ytlive: "youtube",
  bday: "birthdays",
  birthday: "birthdays",
  mc: "mcbridge",
  minecraft: "mcbridge",
  github: "portfolio",
  gh: "portfolio",
  movie: "movienight",
  movies: "movienight",
  vctracker: "analytics",
  vc: "analytics",
  gstats: "gamestats",
  gaming: "gamestats",
  gamer: "gamestats",
  meme: "memes",
  tod: "truthordare",
  truth: "truthordare",
  dare: "truthordare",
  ship: "shipping",
  marry: "shipping",
  confess: "confessions",
  confession: "confessions",
  draw: "drawing",
  art: "drawing",
  place: "drawing",
  game: "games",
  arcade: "games",
  stats: "analytics",
};

const AUTO_CREATE_PRESETS = {
  aiassistant: { name: "🤖-ai-assistant", topic: "Ask the AI Server Assistant questions about rules, help & server info (@Bot)" },
  aiimage: { name: "🖼️-ai-image-gen", topic: "Generate AI Images & Videos (/imagine, %imagine, /animate)" },
  voicetotext: { name: "🎙️-voice-to-text", topic: "Voice-to-Text Transcription (%transcribe / auto-transcribe voice messages)" },
  aimod: { name: "🚨-ai-mod-logs", topic: "AI Moderation Toxicity & Harassment Alerts (%aimod)" },
  antiscam: { name: "🛡️-anti-scam-logs", topic: "Anti-Scam & Phishing Link Shield Alerts (%scam)" },
  obs: { name: "🎬-obs-controller", topic: "OBS Studio Live Stream & Recording Control Deck (%obs)" },
  youtube: { name: "📺-youtube-live", topic: "YouTube Live Streams & New Upload Announcements (%yt)" },
  birthdays: { name: "🎂-birthdays", topic: "Automatic Birthday Wishes & Upcoming Birthdays (%bday)" },
  mcbridge: { name: "⛏️-minecraft-bridge", topic: "Two-Way Minecraft ↔ Discord Live Chat Bridge (%mcbridge)" },
  portfolio: { name: "💼-portfolio-github", topic: "Developer Portfolios & Live GitHub Stats (%portfolio, %github, %repo)" },
  movienight: { name: "🍿-movie-night", topic: "Movie Night Suggestions, Voting Polls & Watch Party RSVPs (%movie)" },
  gamestats: { name: "🎯-gaming-stats", topic: "Live Gaming Stats & Gamer Cards (%gconnect, %val, %genshin, %mc, %cod, %gamer)" },
  memes: { name: "😂-memes", topic: "Live Memes, Custom Meme Generator & Meme Battles (%meme, %mememaker, %memebattle)" },
  truthordare: { name: "🎭-truth-or-dare", topic: "Truth or Dare, Spin the Bottle, WYR, NHIE & Paranoia (%truth, %dare, %tod party, %wyr)" },
  shipping: { name: "💘-shipping", topic: "Ship Compatibility, Soulmates, Marriages & Reaction GIFs (%ship, %marry, %soulmate)" },
  confessions: { name: "🤫-confessions", topic: "100% Anonymous Confessions (%confess or click Submit Confession)" },
  drawing: { name: "🎨-drawing", topic: "Interactive Pixel Studio, Server r/place Canvas & Art Gallery (%draw, %place, %gallery)" },
  games: { name: "🎮-arcade-games", topic: "Arcade Games, Casino, Wordle, Trivia & Mini-RPG (%play, %wordle, %trivia, %rpg)" },
  analytics: { name: "📊-vc-and-stats", topic: "VC Tracker & Server/Member Activity Leaderboards (%stats, %vctime, %vclb)" },
  levelup: { name: "⚡-level-ups", topic: "Level-Up Announcements & Rank Cards" },
  study: { name: "📚-study-hall", topic: "Study & Focus Timers, Leaderboards & Forest (%pomo, %dnd, %studylb)" },
  giveaway: { name: "🎉-giveaways", topic: "Server Giveaways" },
  poll: { name: "📊-polls", topic: "Server Polls & Voting" },
};

function normalizeFeatureKey(raw) {
  const k = String(raw || "").toLowerCase().trim();
  return ROUTE_ALIASES[k] || k;
}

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
  const key = normalizeFeatureKey(feature);
  const routes = loadGuildRoutes(guildId);
  if (!channelId) {
    delete routes[key];
  } else {
    routes[key] = String(channelId);
  }
  return saveGuildRoutes(guildId, routes);
}

function setRouteLock(guildId, feature, locked) {
  const routes = loadGuildRoutes(guildId);
  if (!routes._locks || typeof routes._locks !== "object") routes._locks = {};
  if (feature === "all") {
    for (const k of Object.keys(VALID_ROUTES)) {
      if (routes[k]) routes._locks[k] = Boolean(locked);
    }
    routes._lockAll = Boolean(locked);
  } else {
    const key = normalizeFeatureKey(feature);
    routes._locks[key] = Boolean(locked);
  }
  return saveGuildRoutes(guildId, routes);
}

function isRouteLocked(guildId, feature) {
  const routes = loadGuildRoutes(guildId);
  const key = normalizeFeatureKey(feature);
  if (routes._locks && typeof routes._locks[key] === "boolean") {
    return routes._locks[key];
  }
  return Boolean(routes._lockAll);
}

function getRouteChannelId(guildId, feature) {
  const routes = loadGuildRoutes(guildId);
  const key = normalizeFeatureKey(feature);
  const val = routes[key];
  return typeof val === "string" && val ? val : null;
}

function resolveRouteChannel(guild, feature, fallbackChannel = null, { allowGlobalFallback = false } = {}) {
  if (!guild) return fallbackChannel;
  const routes = loadGuildRoutes(guild.id);
  const key = normalizeFeatureKey(feature);
  const specificId = typeof routes[key] === "string" ? routes[key] : null;
  if (specificId) {
    const ch = guild.channels.cache.get(specificId);
    if (ch?.isTextBased?.()) return ch;
  }
  if (allowGlobalFallback && typeof routes.botembeds === "string" && routes.botembeds) {
    const gch = guild.channels.cache.get(routes.botembeds);
    if (gch?.isTextBased?.()) return gch;
  }
  return fallbackChannel;
}

/**
 * Sends a payload (embeds/files/content) to the configured routed channel for `feature`.
 * If routed to a different channel than `sourceMessage.channel`, sends a brief auto-deleting notice!
 */
async function sendRoutedEmbed(sourceMessage, feature, payload, { allowGlobalFallback = true } = {}) {
  const guild = sourceMessage?.guild;
  const target = resolveRouteChannel(guild, feature, sourceMessage?.channel, { allowGlobalFallback });
  if (!target?.isTextBased?.()) return null;

  if (sourceMessage && target.id !== sourceMessage.channelId) {
    const sent = await target.send(payload).catch(() => null);
    if (sent) {
      const notice = await sourceMessage
        .reply(`📨 Sent to ${target} ([Jump to message](${sent.url})).`)
        .catch(() => null);
      if (notice) setTimeout(() => notice.delete().catch(() => {}), 7000).unref();
    }
    return sent;
  }
  if (sourceMessage) {
    return sourceMessage.reply(payload).catch(() => target.send(payload).catch(() => null));
  }
  return target.send(payload).catch(() => null);
}

/**
 * Wraps a Discord `message` for any feature module so that ALL replies/outputs
 * are thrown ONLY into the dedicated channel configured via `%setchannel <feature> #ch`.
 *
 * - No route configured or already inside the assigned channel -> returns `message` directly.
 * - Strict Lock ON & wrong channel -> sends an auto-deleting 7s redirect notice and returns `null`.
 * - Throw-to-Channel mode (default when routed) -> returns a Proxy whose `.reply()` posts into
 *   the assigned channel ONLY (leaving an auto-deleting 7s Jump link in the source channel),
 *   and returns the real sent Message inside the assigned channel so `.edit()` & button trackers work!
 */
async function prepareFeatureMessage(message, feature, { allowGlobalFallback = false } = {}) {
  if (!message?.guild) return message;
  const key = normalizeFeatureKey(feature);
  const target = resolveRouteChannel(message.guild, key, null, { allowGlobalFallback });
  if (!target || target.id === message.channelId) {
    return message;
  }

  // Strict lock mode: command MUST be typed inside the assigned channel
  if (isRouteLocked(message.guild.id, key)) {
    const notice = await message
      .reply(`📌 **\`${key}\`** commands are restricted to ${target} — please run your command there!`)
      .catch(() => null);
    if (notice) setTimeout(() => notice.delete().catch(() => {}), 7000).unref();
    return null;
  }

  // Throw-to-channel mode: send actual output ONLY in `target` channel
  let notifiedSource = false;
  return new Proxy(message, {
    get(orig, prop, receiver) {
      if (prop === "reply") {
        return async (payload) => {
          const normalized =
            typeof payload === "string"
              ? { content: `👤 ${orig.author}: ${payload}` }
              : payload && typeof payload === "object"
                ? {
                    ...payload,
                    content: payload.content
                      ? payload.content.includes(orig.author.id)
                        ? payload.content
                        : `👤 ${orig.author} — ${payload.content}`
                      : `👤 ${orig.author}`,
                  }
                : payload;

          let sent = await target.send(normalized).catch(() => null);
          if (!sent) {
            // Graceful fallback if bot lacks SendMessages/EmbedLinks in the routed channel
            sent = await orig.reply(payload).catch(() => null);
            return sent;
          }
          if (!notifiedSource) {
            notifiedSource = true;
            const notice = await orig
              .reply(`📨 Posted in ${target} ([Jump to message](${sent.url}))`)
              .catch(() => null);
            if (notice) setTimeout(() => notice.delete().catch(() => {}), 7000).unref();
          }
          return sent;
        };
      }
      if (prop === "routedChannel") return target;
      const val = Reflect.get(orig, prop, receiver);
      return typeof val === "function" ? val.bind(orig) : val;
    },
  });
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
    const aiKeys = ["aiassistant", "aiimage", "voicetotext", "aimod", "antiscam"];
    const creatorKeys = ["obs", "youtube", "birthdays", "mcbridge", "portfolio", "movienight"];
    const funKeys = ["gamestats", "memes", "truthordare", "shipping", "confessions", "drawing", "games", "analytics"];
    const coreKeys = Object.keys(VALID_ROUTES).filter(
      (k) => !aiKeys.includes(k) && !creatorKeys.includes(k) && !funKeys.includes(k),
    );

    const fmtLine = (k) => {
      const chId = typeof routes[k] === "string" ? routes[k] : null;
      const locked = chId && isRouteLocked(message.guild.id, k) ? " 🔒" : "";
      return `• \`${k}\` — ${chId ? `<#${chId}>${locked}` : "_Current channel_"}`;
    };

    const embed = new EmbedBuilder()
      .setColor(0x38bdf8)
      .setTitle(`📡 ${message.guild.name} — Bot Channel Router (${Object.keys(VALID_ROUTES).length} Routes)`)
      .setDescription(
        "Assign dedicated channels so each bot throws its messages **ONLY** in its own channel!\n" +
          "*(🔒 = Strict Lock ON — blocks commands outside that channel)*",
      )
      .addFields(
        { name: "🧠 AI & Safety Bots", value: aiKeys.map(fmtLine).join("\n"), inline: false },
        { name: "🚀 Creators, Bridges & Community", value: creatorKeys.map(fmtLine).join("\n"), inline: false },
        { name: "🎮 Fun, Social & VC/Stats Bots", value: funKeys.map(fmtLine).join("\n"), inline: false },
        { name: "🛡️ Core Suite & Logs", value: coreKeys.map(fmtLine).join("\n"), inline: false },
        {
          name: "📌 Commands (Admin)",
          value:
            `\`${prefix}setchannel <feature> #channel\` — Throw feature messages into #channel only\n` +
            `\`${prefix}setchannel lock <feature|all> on|off\` — Strict channel-only lock\n` +
            `\`${prefix}setchannel create <ai|creators|fun|all|feature>\` — Auto-create & bind channels!\n` +
            `\`${prefix}setchannel clear <feature|all>\` — Reset back to current channel`,
        },
      )
      .setTimestamp();
    await message.reply({ embeds: [embed] });
    return true;
  }

  if (!(await perms.requireTierMessage(message, "admin", "configure feature embed channels"))) {
    return true;
  }

  // %setchannel lock <feature|all> <on|off>
  if (sub === "lock" || sub === "strict") {
    const targetRaw = (args[2] || "").toLowerCase();
    const toggle = (args[3] || "on").toLowerCase();
    if (!["on", "off"].includes(toggle) || !targetRaw) {
      await message.reply(`Usage: \`${prefix}setchannel lock <feature|all> on|off\`\nExample: \`${prefix}setchannel lock memes on\``);
      return true;
    }
    const feat = targetRaw === "all" ? "all" : normalizeFeatureKey(targetRaw);
    if (feat !== "all" && !VALID_ROUTES[feat]) {
      await message.reply(`⚠️ Unknown feature \`${targetRaw}\`. Run \`${prefix}setchannel list\` to see all features.`);
      return true;
    }
    setRouteLock(message.guild.id, feat, toggle === "on");
    await message.reply(
      toggle === "on"
        ? `🔒 **Strict Channel Lock ON** for **\`${feat}\`** — members must run commands inside the assigned channel!`
        : `🔓 **Strict Channel Lock OFF** for **\`${feat}\`** — commands from any channel will still throw their output into the assigned channel.`,
    );
    return true;
  }

  // %setchannel create <ai|creators|fun|all|feature> — Auto-create dedicated channels & bind them!
  if (sub === "create" || sub === "autosetup") {
    const targetRaw = (args[2] || "all").toLowerCase();
    const groups = {
      ai: ["aiassistant", "aiimage", "voicetotext", "aimod", "antiscam"],
      creators: ["obs", "youtube", "birthdays", "mcbridge", "portfolio", "movienight"],
      fun: ["gamestats", "memes", "truthordare", "shipping", "confessions", "drawing", "games", "analytics"],
    };
    const keysToCreate =
      targetRaw === "all"
        ? [...groups.ai, ...groups.creators, ...groups.fun, "giveaway"]
        : groups[targetRaw]
          ? groups[targetRaw]
          : [normalizeFeatureKey(targetRaw)];

    if (targetRaw !== "all" && !groups[targetRaw] && !VALID_ROUTES[keysToCreate[0]]) {
      await message.reply(`⚠️ Unknown feature or group \`${targetRaw}\`. Use \`ai\`, \`creators\`, \`fun\`, \`all\`, or any feature from \`${prefix}setchannel list\`.`);
      return true;
    }

    const statusMsg = await message.reply("🛠️ Creating dedicated bot channel(s) and binding routes...");
    let parentCat = message.guild.channels.cache.find(
      (c) => c.type === ChannelType.GuildCategory && /bot channels|bot zone/i.test(c.name),
    );
    if (!parentCat && keysToCreate.length > 1) {
      parentCat = await message.guild.channels
        .create({ name: "🤖 BOT CHANNELS", type: ChannelType.GuildCategory })
        .catch(() => null);
    }

    const createdLines = [];
    for (const k of keysToCreate) {
      const preset = AUTO_CREATE_PRESETS[k] || { name: k, topic: VALID_ROUTES[k] };
      const existingId = getRouteChannelId(message.guild.id, k);
      const existingCh =
        (existingId ? message.guild.channels.cache.get(existingId) : null) ||
        message.guild.channels.cache.find(
          (c) => c.type === ChannelType.GuildText && c.name.toLowerCase() === preset.name.toLowerCase(),
        );
      if (existingCh) {
        setRoute(message.guild.id, k, existingCh.id);
        if (onRouteChanged) onRouteChanged(message.guild.id, k, existingCh.id);
        createdLines.push(`• \`${k}\` → ${existingCh} *(linked existing)*`);
        continue;
      }
      const ch = await message.guild.channels
        .create({
          name: preset.name,
          type: ChannelType.GuildText,
          topic: preset.topic,
          parent: parentCat?.id || undefined,
        })
        .catch(() => null);
      if (ch) {
        setRoute(message.guild.id, k, ch.id);
        if (onRouteChanged) onRouteChanged(message.guild.id, k, ch.id);
        createdLines.push(`• \`${k}\` → ${ch} ✅`);
      } else {
        createdLines.push(`• \`${k}\` → ❌ *(missing Manage Channels permission)*`);
      }
    }

    const embed = new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle("✅ Dedicated Bot Channels Ready!")
      .setDescription(
        `${createdLines.join("\n")}\n\n` +
          `💡 All outputs for these bots will now be thrown **ONLY** into their assigned channels!\n` +
          `Want to strictly block typing commands in other channels too? Run \`${prefix}setchannel lock all on\`.`,
      )
      .setTimestamp();
    await statusMsg.edit({ content: "", embeds: [embed] });
    return true;
  }

  if (sub === "clear" || sub === "reset" || sub === "off") {
    const featureRaw = (args[2] || "").toLowerCase();
    if (featureRaw === "all") {
      saveGuildRoutes(message.guild.id, {});
      if (onRouteChanged) onRouteChanged(message.guild.id, "all", null);
      await message.reply("🧹 Cleared **all** custom channel routes & locks. Bots will reply in the current channel.");
      return true;
    }
    const feature = normalizeFeatureKey(featureRaw);
    if (!VALID_ROUTES[feature]) {
      await message.reply(
        `⚠️ Unknown feature \`${featureRaw || "?"}\`.\nValid features: ${Object.keys(VALID_ROUTES).map((k) => `\`${k}\``).join(", ")}`,
      );
      return true;
    }
    setRoute(message.guild.id, feature, null);
    if (onRouteChanged) onRouteChanged(message.guild.id, feature, null);
    await message.reply(`✅ Cleared custom channel route for **\`${feature}\`**.`);
    return true;
  }

  const feature = normalizeFeatureKey(sub);
  if (!VALID_ROUTES[feature]) {
    await message.reply(
      `⚠️ Unknown feature \`${sub}\`.\nValid features: ${Object.keys(VALID_ROUTES).map((k) => `\`${k}\``).join(", ")}\n**Example:** \`${prefix}setchannel memes #memes\``,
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
  await message.reply(
    `✅ **\`${feature}\`** messages & embeds will now be thrown into ${ch} ONLY!\n*(Optional: run \`${prefix}setchannel lock ${feature} on\` to block typing commands outside ${ch}.)*`,
  );
  return true;
}

module.exports = {
  VALID_ROUTES,
  ROUTE_ALIASES,
  normalizeFeatureKey,
  loadGuildRoutes,
  saveGuildRoutes,
  setRoute,
  setRouteLock,
  isRouteLocked,
  getRouteChannelId,
  resolveRouteChannel,
  sendRoutedEmbed,
  prepareFeatureMessage,
  handleChannelRouterCommand,
};
