require("dotenv").config();

const fs = require("fs");
const path = require("path");
const botLock = require("./modules/botLock");
botLock.registerBotProcess("sticky.js");
const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  Events,
} = require("discord.js");

const BOT_TOKEN = process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN1;
if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN is missing from .env");
  process.exit(1);
}

const PREFIX = "%";
const DB_FILE = path.join(__dirname, "stickies.json");

let stickies = {};
const timeouts = new Map();
const inFlight = new Set();

if (fs.existsSync(DB_FILE)) {
  try {
    const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    stickies = parsed && typeof parsed === "object" ? parsed : {};
  } catch (error) {
    console.error("❌ Failed to load stickies.json:", error.message);
    stickies = {};
  }
}

function saveStickies() {
  try {
    const tmp = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(stickies, null, 2), "utf8");
    fs.renameSync(tmp, DB_FILE);
  } catch (err) {
    console.error("❌ Failed to save stickies.json:", err.message);
  }
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

client.once(Events.ClientReady, (c) => {
  console.log(`📌 Sticky bot online as ${c.user.tag} (${Object.keys(stickies).length} active channel(s))`);
});

// Clean up DB if a channel with an active sticky gets deleted
client.on(Events.ChannelDelete, (channel) => {
  if (stickies[channel.id]) {
    delete stickies[channel.id];
    if (timeouts.has(channel.id)) {
      clearTimeout(timeouts.get(channel.id));
      timeouts.delete(channel.id);
    }
    saveStickies();
  }
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  const channelId = message.channelId;

  if (message.content.startsWith(PREFIX)) {
    const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
    const command = (args.shift() || "").toLowerCase();

    if (command === "stickstart") {
      if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
        return message.reply("❌ You need **Administrator** permission to use `%stickstart`.");
      }

      let content = args.join(" ").trim();
      if (!content) {
        return message.reply("⚠️ Provide a message to stick!\nExample: `%stickstart Read the rules!`");
      }

      content = content.replace(/\\n/g, "\n").slice(0, 1950);

      if (stickies[channelId]) {
        await message.channel.messages.delete(stickies[channelId].lastMessageId).catch(() => { });
        if (timeouts.has(channelId)) {
          clearTimeout(timeouts.get(channelId));
          timeouts.delete(channelId);
        }
      }

      const stickyMsg = await message.channel.send(content);
      stickies[channelId] = {
        guildId: message.guild.id,
        content,
        lastMessageId: stickyMsg.id,
      };
      saveStickies();

      await message.delete().catch(() => { });
      const confirmMsg = await message.channel.send("✅ Sticky message started!");
      setTimeout(() => confirmMsg.delete().catch(() => { }), 4000);
      return;
    }

    if (command === "stickstop") {
      if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
        return message.reply("❌ You need **Administrator** permission to use `%stickstop`.");
      }

      if (stickies[channelId]) {
        const lastId = stickies[channelId].lastMessageId;
        delete stickies[channelId];
        saveStickies();

        if (timeouts.has(channelId)) {
          clearTimeout(timeouts.get(channelId));
          timeouts.delete(channelId);
        }

        await message.channel.messages.delete(lastId).catch(() => { });
        await message.delete().catch(() => { });

        const confirmMsg = await message.channel.send("🛑 Sticky message stopped.");
        setTimeout(() => confirmMsg.delete().catch(() => { }), 4000);
      } else {
        const confirmMsg = await message.channel.send("⚠️ No active sticky message in this channel.");
        setTimeout(() => confirmMsg.delete().catch(() => { }), 4000);
      }
      return;
    }

    if (command === "sticklist") {
      if (!message.member?.permissions.has(PermissionsBitField.Flags.Administrator)) {
        return message.reply("❌ Administrator permission required.");
      }
      const list = Object.entries(stickies)
        .filter(([, data]) => !data.guildId || data.guildId === message.guild.id)
        .map(([chId, data]) => `• <#${chId}> — \`${data.content.replace(/\n/g, " ").slice(0, 60)}\``);
      return message.reply(
        list.length ? `📌 **Active Sticky Messages:**\n${list.join("\n")}` : "📭 No active sticky messages in this server.",
      );
    }
  }

  // Debounced sticky reposting (2s idle delay + single inFlight lock)
  if (!stickies[channelId]) return;

  if (timeouts.has(channelId)) {
    clearTimeout(timeouts.get(channelId));
  }

  const timer = setTimeout(async () => {
    timeouts.delete(channelId);
    const currentSticky = stickies[channelId];
    if (!currentSticky || inFlight.has(channelId)) return;

    // Back off quietly if another bot (e.g. purge.js or backup restore) holds a lock in this server
    const lock = botLock.acquireServerLock({
      guildId: message.guild.id,
      scope: "messages",
      botName: "sticky.js",
      taskName: `Reposting sticky in #${channelId}`,
      ttlMs: 15_000,
    });
    if (!lock.ok) return;

    inFlight.add(channelId);
    try {
      await message.channel.messages.delete(currentSticky.lastMessageId).catch(() => { });
      const newMsg = await message.channel.send(currentSticky.content);
      if (stickies[channelId]) {
        stickies[channelId].lastMessageId = newMsg.id;
        saveStickies();
      }
    } catch (error) {
      console.error(`❌ Failed to repost sticky in ${channelId}:`, error.message);
    } finally {
      inFlight.delete(channelId);
      lock.release();
    }
  }, 2000);

  timeouts.set(channelId, timer);
});

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in sticky.js:", err?.message || err));
client.login(BOT_TOKEN);
