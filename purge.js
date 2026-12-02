require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  Events,
} = require("discord.js");
const botLock = require("./modules/botLock");
botLock.registerBotProcess("purge.js");

const BOT_TOKEN = process.env.DISCORD_TOKEN1 || process.env.DISCORD_TOKEN;
if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN1 is missing from .env");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
});

const PREFIX = "%";
const FOURTEEN_DAYS_MS = 14 * 24 * 60 * 60 * 1000;

client.once(Events.ClientReady, (c) => {
  console.log(`🧹 Purge bot online as ${c.user.tag}`);
});

client.on(Events.MessageCreate, async (message) => {
  if (!message.guild || message.author.bot || !message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/\s+/);
  const command = (args.shift() || "").toLowerCase();
  if (command !== "purge" && command !== "clear") return;

  if (
    !message.member?.permissions.has(PermissionsBitField.Flags.ManageMessages) &&
    !message.member?.permissions.has(PermissionsBitField.Flags.Administrator)
  ) {
    return message.reply("❌ You need **Manage Messages** or **Administrator** permission to use `%purge`.");
  }

  const botPerms = message.channel.permissionsFor(message.guild.members.me);
  if (!botPerms?.has(PermissionsBitField.Flags.ManageMessages)) {
    return message.reply("❌ I need **Manage Messages** permission in this channel to purge messages.");
  }

  const amount = parseInt(args[0], 10);
  if (Number.isNaN(amount) || amount < 1 || amount > 100) {
    return message.reply(
      "⚠️ Specify a number between **1** and **100**.\n**Usage:** `%purge <1-100> [bots | @user]`",
    );
  }

  const filterMode = (args[1] || "").toLowerCase();
  const targetUser = message.mentions.users.first() || null;

  const lock = botLock.acquireServerLock({
    guildId: message.guild.id,
    scope: "messages",
    botName: "purge.js",
    taskName: `Purging ${amount} messages`,
    ttlMs: 45_000,
  });
  if (!lock.ok) {
    return message.reply(lock.message);
  }

  try {
    await message.delete().catch(() => { });
    const fetched = await message.channel.messages.fetch({ limit: Math.min(100, targetUser || filterMode === "bots" ? 100 : amount) });

    const now = Date.now();
    let eligible = [...fetched.values()].filter((m) => !m.pinned && now - m.createdTimestamp < FOURTEEN_DAYS_MS);

    if (targetUser) {
      eligible = eligible.filter((m) => m.author.id === targetUser.id);
    } else if (filterMode === "bots") {
      eligible = eligible.filter((m) => m.author.bot);
    }

    eligible = eligible.slice(0, amount);
    if (!eligible.length) {
      const notice = await message.channel.send(
        "⚠️ No eligible messages found to delete (Discord forbids bulk-deleting messages older than 14 days or pinned).",
      );
      setTimeout(() => notice.delete().catch(() => { }), 4000);
      return;
    }

    const deleted = await message.channel.bulkDelete(eligible, true);
    const filterLabel = targetUser ? ` from **${targetUser.username}**` : filterMode === "bots" ? " from **bots**" : "";
    const reply = await message.channel.send(
      `🧹 Deleted **${deleted.size}** message(s)${filterLabel}.`,
    );
    setTimeout(() => reply.delete().catch(() => { }), 3500);
  } catch (error) {
    console.error("❌ Purge error:", error.message);
    message.channel
      .send(`❌ Failed to purge messages: \`${error.message || "Unknown error"}\``)
      .then((m) => setTimeout(() => m.delete().catch(() => { }), 5000))
      .catch(() => { });
  } finally {
    lock.release();
  }
});

process.on("unhandledRejection", (err) => console.error("⚠️ Unhandled rejection in purge.js:", err?.message || err));
client.login(BOT_TOKEN);
