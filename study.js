// ============================================================================
// STANDALONE STUDY & FOCUS BOT ENTRYPOINT (Optional separate bot process)
// NOTE: `modules/study.js` is ALSO built into `antinuke.js`!
// Only run this standalone if you provide its own `STUDY_BOT_TOKEN` in `.env`
// (so two bots don't reply twice on the same token!).
// ============================================================================

require("dotenv").config();
const { Client, GatewayIntentBits, Events } = require("discord.js");
const botLock = require("./modules/botLock");
const perms = require("./modules/permissions");
const { initStudyModule } = require("./modules/study");

const TOKEN = process.env.STUDY_BOT_TOKEN || process.env.DISCORD_TOKEN;
const PREFIX = process.env.STUDY_PREFIX || "%";

if (!TOKEN) {
  console.error("❌ Set STUDY_BOT_TOKEN (or DISCORD_TOKEN) in .env to run study.js");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

botLock.attachClientLockGuard(client, "study-bot");

initStudyModule({ client, prefix: PREFIX });

client.on(Events.MessageCreate, async (message) => {
  if (!message.guild || message.author.bot) return;
  await perms.handlePermsCommand(message, PREFIX);
});

client.once(Events.ClientReady, (c) => {
  console.log(`📚 Study & Focus Bot online as ${c.user.tag} (prefix: ${PREFIX})`);
});

client.login(TOKEN);
