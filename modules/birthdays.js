// ============================================================================
// BIRTHDAY BOT MODULE (#23) — Birthday Reminders & Automatic Wishes!
// Members register with `%bday set DD-MM [YYYY]`, browse upcoming birthdays
// (`%bday upcoming`), and get automatic celebration embeds in `#birthdays`
// (strictly respects standing policy: NEVER auto-grants Discord roles!).
// Works inside antinuke.js suite AND standalone (`node modules/birthdays.js`).
// ============================================================================

const path = require("path");
const { EmbedBuilder, Events } = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");

const MONTH_NAMES = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

function parseBirthdayInput(rawStr) {
  const s = String(rawStr || "").trim();
  // Accept DD-MM, DD/MM, DD-MM-YYYY, or DD/MM/YYYY
  const m = s.match(/^(\d{1,2})[-/](\d{1,2})(?:[-/](\d{4}))?$/);
  if (!m) return null;
  const day = parseInt(m[1], 10);
  const month = parseInt(m[2], 10);
  const year = m[3] ? parseInt(m[3], 10) : 0;
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  if (year && (year < 1920 || year > new Date().getFullYear())) return null;
  // Validate actual calendar date (use leap year 2024 so Feb 29 is allowed)
  const testDate = new Date(year || 2024, month - 1, day);
  if (testDate.getMonth() !== month - 1 || testDate.getDate() !== day) return null;
  return { day, month, year };
}

function daysUntilBirthday(day, month, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  let next = new Date(now.getFullYear(), month - 1, day);
  if (next < today) next = new Date(now.getFullYear() + 1, month - 1, day);
  return Math.round((next - today) / (24 * 60 * 60 * 1000));
}

function formatDateLabel(day, month, year = 0) {
  return `${day} ${MONTH_NAMES[month - 1]}${year ? ` ${year}` : ""}`;
}

function initBirthdayModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "birthdays.sqlite");
  const bdb = openSafeDatabase(dbPath, { label: "BirthdayBot" });

  bdb.exec(`
    CREATE TABLE IF NOT EXISTS birthdays (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      day INTEGER NOT NULL,
      month INTEGER NOT NULL,
      year INTEGER NOT NULL DEFAULT 0,
      last_wished_year INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS birthday_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL DEFAULT '',
      custom_message TEXT NOT NULL DEFAULT '🎂 Happy Birthday {user}! Wishing you an amazing year ahead! 🎉'
    );
  `);

  function getConfig(guildId) {
    const row = bdb.prepare("SELECT * FROM birthday_config WHERE guild_id = ?").get(String(guildId));
    const routedCh = channelRouter.getRouteChannelId(guildId, "birthdays") || "";
    if (row) return { ...row, channel_id: row.channel_id || routedCh };
    return {
      guild_id: String(guildId),
      channel_id: routedCh,
      custom_message: "🎂 Happy Birthday {user}! Wishing you an amazing year ahead! 🎉",
    };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = { ...cur, ...patch };
    bdb
      .prepare(
        `INSERT INTO birthday_config (guild_id, channel_id, custom_message) VALUES (?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET channel_id = excluded.channel_id, custom_message = excluded.custom_message`,
      )
      .run(String(guildId), String(next.channel_id || ""), String(next.custom_message));
    return getConfig(guildId);
  }

  function setBirthday(guildId, userId, day, month, year = 0) {
    bdb
      .prepare(
        `INSERT INTO birthdays (guild_id, user_id, day, month, year, last_wished_year)
         VALUES (?, ?, ?, ?, ?, 0)
         ON CONFLICT(guild_id, user_id) DO UPDATE SET day = excluded.day, month = excluded.month, year = excluded.year`,
      )
      .run(String(guildId), String(userId), day, month, year);
  }

  function removeBirthday(guildId, userId) {
    return bdb.prepare("DELETE FROM birthdays WHERE guild_id = ? AND user_id = ?").run(String(guildId), String(userId)).changes;
  }

  function getBirthday(guildId, userId) {
    return bdb.prepare("SELECT * FROM birthdays WHERE guild_id = ? AND user_id = ?").get(String(guildId), String(userId));
  }

  function getUpcomingBirthdays(guildId, limit = 10) {
    const rows = bdb.prepare("SELECT * FROM birthdays WHERE guild_id = ?").all(String(guildId));
    return rows
      .map((r) => ({ ...r, daysLeft: daysUntilBirthday(r.day, r.month) }))
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, limit);
  }

  async function runBirthdaySweep() {
    if (!client.isReady()) return 0;
    const now = new Date();
    const todayDay = now.getDate();
    const todayMonth = now.getMonth() + 1;
    const thisYear = now.getFullYear();

    const matches = bdb
      .prepare("SELECT * FROM birthdays WHERE day = ? AND month = ? AND last_wished_year < ?")
      .all(todayDay, todayMonth, thisYear);

    let wished = 0;
    for (const b of matches) {
      const guild = client.guilds.cache.get(b.guild_id);
      if (!guild) continue;
      const cfg = getConfig(b.guild_id);
      const ch = channelRouter.resolveRouteChannel(guild, "birthdays", null) ||
        (cfg.channel_id ? guild.channels.cache.get(cfg.channel_id) : null);
      if (!ch?.isTextBased?.()) continue;

      const ageText = b.year ? ` (Turning **${thisYear - b.year}** today!)` : "";
      const text = cfg.custom_message.replace(/\{user\}/gi, `<@${b.user_id}>`);
      const embed = new EmbedBuilder()
        .setColor(0xec4899)
        .setTitle("🎂 HAPPY BIRTHDAY! 🎉")
        .setDescription(`${text}${ageText}`)
        .setFooter({ text: `${guild.name} Birthday Celebrations` })
        .setTimestamp();

      const sent = await ch.send({ content: `🎉 <@${b.user_id}>`, embeds: [embed] }).catch(() => null);
      if (sent) {
        await sent.react("🎂").catch(() => { });
        await sent.react("🎉").catch(() => { });
        bdb
          .prepare("UPDATE birthdays SET last_wished_year = ? WHERE guild_id = ? AND user_id = ?")
          .run(thisYear, b.guild_id, b.user_id);
        wished++;
      }
    }
    return wished;
  }

  // Check every 15 minutes
  const sweepTimer = setInterval(() => {
    runBirthdaySweep().catch(() => { });
  }, 15 * 60 * 1000);
  if (typeof sweepTimer.unref === "function") sweepTimer.unref();

  async function canAdminBday(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can configure Birthday Bot.");
    return false;
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    if (!["bday", "birthday", "birthdays"].includes(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    const sub = (args[1] || "upcoming").toLowerCase();

    if (sub === "channel" || sub === "setup") {
      if (!(await canAdminBday(message))) return;
      const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
      const existing = getConfig(message.guild.id);
      if (existing?.channel_id && message.guild.channels.cache.has(existing.channel_id) && !isForce) {
        return message.reply(
          `✅ **Birthday wishes are already set up** in <#${existing.channel_id}>! (Persists automatically across restarts)\n` +
            `*(Add \`force\` to change channel: \`${prefix}bday setup #channel force\`.)*`,
        );
      }
      const ch = message.mentions.channels.first() || message.channel;
      saveConfig(message.guild.id, { channel_id: ch.id });
      channelRouter.setRoute(message.guild.id, "birthdays", ch.id);
      return message.reply(`🎂 Automatic birthday wishes will be posted in ${ch}! *(Saved permanently — survives restarts.)*`);
    }

    if (sub === "message") {
      if (!(await canAdminBday(message))) return;
      const msgTxt = args.slice(2).join(" ").trim();
      if (!msgTxt) return message.reply(`Usage: \`${prefix}bday message 🎂 Happy Birthday {user}!\``);
      saveConfig(message.guild.id, { custom_message: msgTxt.slice(0, 300) });
      return message.reply(`✅ Updated birthday wish message to:\n> ${msgTxt}`);
    }

    // Channel-routed member commands
    message = await channelRouter.prepareFeatureMessage(message, "birthdays");
    if (!message) return;

    if (sub === "set" || sub === "add") {
      const parsed = parseBirthdayInput(args[2]);
      if (!parsed) {
        return message.reply(`🎂 **Usage:** \`${prefix}bday set DD-MM\` or \`${prefix}bday set DD-MM-YYYY\` (e.g. \`${prefix}bday set 14-08\`)`);
      }
      setBirthday(message.guild.id, message.author.id, parsed.day, parsed.month, parsed.year);
      const left = daysUntilBirthday(parsed.day, parsed.month);
      return message.reply(
        `🎂 Saved your birthday as **${formatDateLabel(parsed.day, parsed.month, parsed.year)}**! (${left === 0 ? "**IT'S TODAY! 🎉**" : `**${left} day(s)** to go!`})`,
      );
    }

    if (sub === "remove" || sub === "del") {
      const removed = removeBirthday(message.guild.id, message.author.id);
      return message.reply(removed ? "🗑️ Removed your saved birthday." : "ℹ️ You didn't have a birthday saved.");
    }

    if (sub === "check") {
      const target = message.mentions.users.first() || message.author;
      const b = getBirthday(message.guild.id, target.id);
      if (!b) return message.reply(`ℹ️ ${target} hasn't registered a birthday yet (\`${prefix}bday set DD-MM\`).`);
      const left = daysUntilBirthday(b.day, b.month);
      return message.reply(
        `🎂 **${target.username}'s Birthday:** **${formatDateLabel(b.day, b.month, b.year)}** (${left === 0 ? "🎉 TODAY!" : `in **${left} day(s)**`})`,
      );
    }

    // Default: upcoming / list
    const list = getUpcomingBirthdays(message.guild.id, 12);
    if (!list.length) {
      return message.reply(`🎂 No birthdays registered yet! Set yours with \`${prefix}bday set DD-MM\` (e.g. \`${prefix}bday set 25-12\`).`);
    }
    const cfg = getConfig(message.guild.id);
    const lines = list.map((b) => {
      const tag = b.daysLeft === 0 ? "🎉 **TODAY!**" : `in **${b.daysLeft}d**`;
      return `• <@${b.user_id}> — **${formatDateLabel(b.day, b.month, b.year)}** (${tag})`;
    });
    const embed = new EmbedBuilder()
      .setColor(0xec4899)
      .setTitle(`🎂 ${message.guild.name} — Upcoming Birthdays`)
      .setDescription(lines.join("\n"))
      .setFooter({ text: `Channel: ${cfg.channel_id ? "Configured" : `Run ${prefix}bday channel #birthdays`} • Set yours: ${prefix}bday set DD-MM` })
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  });

  function shutdown() {
    clearInterval(sweepTimer);
    try { bdb.close(); } catch { }
  }

  return {
    db: bdb,
    parseBirthdayInput,
    daysUntilBirthday,
    setBirthday,
    getBirthday,
    removeBirthday,
    getUpcomingBirthdays,
    getConfig,
    saveConfig,
    shutdown,
  };
}

module.exports = {
  initBirthdayModule,
  parseBirthdayInput,
  daysUntilBirthday,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.BDAY_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initBirthdayModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`🎂 Birthday Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
