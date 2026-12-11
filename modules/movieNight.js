// ============================================================================
// MOVIE NIGHT BOT MODULE (#28) — Suggestions, Live Movie Polls, Scheduled
// Watch Parties with RSVP Buttons (Going / Maybe / Remind Me) & Auto Pings!
// Persists cleanly in `movienight.sqlite`, routes to `#movie-night` channel.
// Works inside antinuke.js suite AND standalone (`node modules/movieNight.js`).
// ============================================================================

const path = require("path");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events,
} = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const { BoundedMap } = require("./suiteGuards");

function parseDateTimeMs(dateStr, timeStr) {
  const d = String(dateStr || "").trim();
  const t = String(timeStr || "21:00").trim();
  const m = d.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  const tm = t.match(/^(\d{1,2}):(\d{2})$/);
  if (!m || !tm) return null;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(tm[1]), Number(tm[2]), 0);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.getTime();
}

function initMovieNightModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "movienight.sqlite");
  const mvdb = openSafeDatabase(dbPath, { label: "MovieNight" });

  mvdb.exec(`
    CREATE TABLE IF NOT EXISTS movie_suggestions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      title TEXT NOT NULL,
      suggested_by TEXT NOT NULL,
      watched INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS watch_parties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      title TEXT NOT NULL,
      host_id TEXT NOT NULL,
      starts_at INTEGER NOT NULL,
      reminded_15m INTEGER NOT NULL DEFAULT 0,
      started_pinged INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS watch_rsvps (
      party_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      status TEXT NOT NULL,
      PRIMARY KEY (party_id, user_id)
    );
  `);

  // In-memory live movie polls (memory-bounded with 12h TTL)
  const activePolls = new BoundedMap(150, 12 * 60 * 60 * 1000);

  function addSuggestion(guildId, title, userId) {
    const info = mvdb
      .prepare("INSERT INTO movie_suggestions (guild_id, title, suggested_by, watched, created_at) VALUES (?, ?, ?, 0, ?)")
      .run(String(guildId), String(title).trim().slice(0, 120), String(userId), new Date().toISOString());
    return Number(info.lastInsertRowid);
  }

  function listSuggestions(guildId, watched = 0) {
    return mvdb
      .prepare("SELECT * FROM movie_suggestions WHERE guild_id = ? AND watched = ? ORDER BY id DESC LIMIT 15")
      .all(String(guildId), watched ? 1 : 0);
  }

  function createWatchParty(guildId, channelId, title, hostId, startsAt) {
    const info = mvdb
      .prepare(
        `INSERT INTO watch_parties (guild_id, channel_id, title, host_id, starts_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(String(guildId), String(channelId), String(title).trim().slice(0, 140), String(hostId), Number(startsAt), new Date().toISOString());
    return Number(info.lastInsertRowid);
  }

  function getPartyRsvps(partyId) {
    const rows = mvdb.prepare("SELECT user_id, status FROM watch_rsvps WHERE party_id = ?").all(Number(partyId));
    const going = rows.filter((r) => r.status === "going").map((r) => r.user_id);
    const maybe = rows.filter((r) => r.status === "maybe").map((r) => r.user_id);
    return { going, maybe };
  }

  function buildPartyEmbed(party) {
    const { going, maybe } = getPartyRsvps(party.id);
    const ts = Math.floor(party.starts_at / 1000);
    return new EmbedBuilder()
      .setColor(0xe11d48)
      .setTitle(`🍿 Movie Night Watch Party — ${party.title}`)
      .setDescription(
        `🎬 **Movie:** **${party.title}**\n` +
          `🗓️ **Starts:** <t:${ts}:F> (<t:${ts}:R>)\n` +
          `🎙️ **Host:** <@${party.host_id}>`,
      )
      .addFields(
        { name: `✅ Going (${going.length})`, value: going.length ? going.map((u) => `<@${u}>`).join(", ").slice(0, 1000) : "*No RSVPs yet*", inline: true },
        { name: `🤔 Maybe (${maybe.length})`, value: maybe.length ? maybe.map((u) => `<@${u}>`).join(", ").slice(0, 1000) : "*None*", inline: true },
      )
      .setFooter({ text: `Party #${party.id} • Auto-pings Going/Maybe 15m before & at start time!` })
      .setTimestamp();
  }

  function buildPartyButtons(partyId) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`movie_rsvp_going_${partyId}`).setLabel("Going!").setEmoji("✅").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId(`movie_rsvp_maybe_${partyId}`).setLabel("Maybe").setEmoji("🤔").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId(`movie_rsvp_leave_${partyId}`).setLabel("Can't Make It").setEmoji("❌").setStyle(ButtonStyle.Danger),
    );
  }

  // Reminder ticker every 60 seconds
  const reminderTimer = setInterval(async () => {
    if (!client.isReady()) return;
    const now = Date.now();
    let upcoming = [];
    try {
      upcoming = mvdb.prepare("SELECT * FROM watch_parties WHERE started_pinged = 0").all();
    } catch {
      return;
    }
    for (const p of upcoming) {
      const diff = p.starts_at - now;
      const guild = client.guilds.cache.get(p.guild_id);
      if (!guild) continue;
      const ch = channelRouter.resolveRouteChannel(guild, "movienight", null) ||
        (await client.channels.fetch(p.channel_id).catch(() => null));
      if (!ch?.isTextBased?.()) continue;

      const { going, maybe } = getPartyRsvps(p.id);
      const pings = Array.from(new Set([...going, ...maybe, p.host_id])).map((id) => `<@${id}>`).join(" ");

      if (!p.reminded_15m && diff <= 15 * 60 * 1000 && diff > 60 * 1000) {
        mvdb.prepare("UPDATE watch_parties SET reminded_15m = 1 WHERE id = ?").run(p.id);
        await ch.send(`🍿 **15-Minute Reminder!** **${p.title}** starts <t:${Math.floor(p.starts_at / 1000)}:R>!\n${pings}`).catch(() => {});
      } else if (diff <= 0) {
        mvdb.prepare("UPDATE watch_parties SET started_pinged = 1, reminded_15m = 1 WHERE id = ?").run(p.id);
        await ch.send(`🎬 **IT'S SHOWTIME!** Grab your popcorn — **${p.title}** is starting NOW!\n${pings}`).catch(() => {});
      }
    }
  }, 60 * 1000);
  if (typeof reminderTimer.unref === "function") reminderTimer.unref();

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    if (!["movie", "movienight", "watchparty"].includes(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    message = await channelRouter.prepareFeatureMessage(message, "movienight");
    if (!message) return;

    const sub = (args[1] || "upcoming").toLowerCase();

    if (sub === "suggest" || sub === "add") {
      const title = args.slice(2).join(" ").trim();
      if (!title) return message.reply(`🍿 Usage: \`${prefix}movie suggest <Movie Title>\``);
      const id = addSuggestion(message.guild.id, title, message.author.id);
      return message.reply(`🍿 Added **#${id} — ${title}** to the Movie Night watchlist! Start a vote anytime with \`${prefix}movie poll\`.`);
    }

    if (sub === "list" || sub === "watchlist") {
      const items = listSuggestions(message.guild.id, 0);
      if (!items.length) return message.reply(`🍿 Watchlist is empty! Suggest a movie with \`${prefix}movie suggest Interstellar\`.`);
      const embed = new EmbedBuilder()
        .setColor(0xe11d48)
        .setTitle(`🍿 ${message.guild.name} — Movie Night Watchlist (${items.length})`)
        .setDescription(items.map((m) => `**#${m.id}** · **${m.title}** *(suggested by <@${m.suggested_by}>)*`).join("\n"))
        .setFooter({ text: `Start voting: ${prefix}movie poll` });
      return message.reply({ embeds: [embed] });
    }

    if (sub === "history" || sub === "watched") {
      if (args[2] && /^\d+$/.test(args[2])) {
        mvdb.prepare("UPDATE movie_suggestions SET watched = 1 WHERE guild_id = ? AND id = ?").run(message.guild.id, Number(args[2]));
        return message.reply(`✅ Marked movie **#${args[2]}** as watched!`);
      }
      const items = listSuggestions(message.guild.id, 1);
      if (!items.length) return message.reply(`🎬 No watched movies logged yet. Mark one with \`${prefix}movie watched <#id>\`.`);
      const embed = new EmbedBuilder()
        .setColor(0x22c55e)
        .setTitle(`🎬 ${message.guild.name} — Watched Movie History`)
        .setDescription(items.map((m) => `• **${m.title}** *(suggested by <@${m.suggested_by}>)*`).join("\n"));
      return message.reply({ embeds: [embed] });
    }

    if (sub === "poll") {
      const customRaw = raw.split(/\s+/).slice(2).join(" ").trim();
      let choices = [];
      if (customRaw && customRaw.includes("|")) {
        choices = customRaw.split("|").map((s) => s.trim()).filter(Boolean).slice(0, 5);
      } else {
        choices = listSuggestions(message.guild.id, 0).slice(0, 5).map((m) => m.title);
      }
      if (choices.length < 2) {
        return message.reply(
          `🍿 Need at least 2 movies to run a poll!\nEither suggest movies (\`${prefix}movie suggest <Title>\`) OR run:\n\`${prefix}movie poll Interstellar | Inception | Spider-Verse\``,
        );
      }
      const nums = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];
      const opts = choices.map((title) => ({ title, votes: new Set() }));
      const embed = new EmbedBuilder()
        .setColor(0xe11d48)
        .setTitle("🍿 Movie Night Poll — Vote for Tonight's Movie!")
        .setDescription(opts.map((o, i) => `${nums[i]} **${o.title}** — **0 vote(s)**`).join("\n"))
        .setFooter({ text: "Click a button below to cast or change your vote!" })
        .setTimestamp();
      const row = new ActionRowBuilder().addComponents(
        opts.map((o, i) =>
          new ButtonBuilder()
            .setCustomId(`movie_poll_${i}`)
            .setLabel(`${o.title.slice(0, 22)} (0)`)
            .setEmoji(nums[i])
            .setStyle(ButtonStyle.Primary),
        ),
      );
      const sent = await message.reply({ embeds: [embed], components: [row] });
      if (sent) activePolls.set(sent.id, { options: opts });
      return;
    }

    if (sub === "schedule" || sub === "host") {
      const startsAt = parseDateTimeMs(args[2], args[3]);
      const title = args.slice(4).join(" ").trim();
      if (!startsAt || !title) {
        return message.reply(
          `🍿 **Usage:** \`${prefix}movie schedule YYYY-MM-DD HH:MM <Movie Title>\`\nExample: \`${prefix}movie schedule 2026-12-15 21:00 Interstellar\``,
        );
      }
      const targetCh = channelRouter.resolveRouteChannel(message.guild, "movienight", message.channel);
      const partyId = createWatchParty(message.guild.id, targetCh.id, title, message.author.id, startsAt);
      mvdb.prepare("INSERT OR REPLACE INTO watch_rsvps (party_id, user_id, status) VALUES (?, ?, 'going')").run(partyId, message.author.id);
      const party = mvdb.prepare("SELECT * FROM watch_parties WHERE id = ?").get(partyId);
      return message.reply({ embeds: [buildPartyEmbed(party)], components: [buildPartyButtons(partyId)] });
    }

    // Default: upcoming watch parties
    const parties = mvdb
      .prepare("SELECT * FROM watch_parties WHERE guild_id = ? AND starts_at > ? ORDER BY starts_at ASC LIMIT 5")
      .all(message.guild.id, Date.now() - 3600 * 1000);
    if (!parties.length) {
      return message.reply(
        `🍿 **Movie Night Bot:** No watch parties scheduled yet!\n` +
          `• Suggest a movie: \`${prefix}movie suggest <Title>\`\n` +
          `• Vote on movies: \`${prefix}movie poll Movie A | Movie B | Movie C\`\n` +
          `• Schedule watch party: \`${prefix}movie schedule YYYY-MM-DD HH:MM <Title>\``,
      );
    }
    const embed = new EmbedBuilder()
      .setColor(0xe11d48)
      .setTitle(`🍿 ${message.guild.name} — Upcoming Movie Nights`)
      .setDescription(
        parties
          .map((p) => {
            const { going } = getPartyRsvps(p.id);
            return `**#${p.id}** · **${p.title}** — <t:${Math.floor(p.starts_at / 1000)}:F> (<t:${Math.floor(p.starts_at / 1000)}:R>) · ✅ ${going.length} going`;
          })
          .join("\n"),
      )
      .setFooter({ text: `Schedule one: ${prefix}movie schedule YYYY-MM-DD HH:MM <Title>` });
    return message.reply({ embeds: [embed] });
  });

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton()) return;
    const id = interaction.customId;
    if (!id.startsWith("movie_")) return;

    try {
      // Live Movie Poll Voting
      if (id.startsWith("movie_poll_")) {
        const poll = activePolls.get(interaction.message.id);
        if (!poll) return interaction.reply({ content: "ℹ️ This movie poll has expired.", ephemeral: true });
        const idx = parseInt(id.replace("movie_poll_", ""), 10);
        if (Number.isNaN(idx) || !poll.options[idx]) return;
        for (const o of poll.options) o.votes.delete(interaction.user.id);
        poll.options[idx].votes.add(interaction.user.id);

        const nums = ["1️⃣", "2️⃣", "3️⃣", "4️⃣", "5️⃣"];
        const embed = new EmbedBuilder()
          .setColor(0xe11d48)
          .setTitle("🍿 Movie Night Poll — Vote for Tonight's Movie!")
          .setDescription(poll.options.map((o, i) => `${nums[i]} **${o.title}** — **${o.votes.size} vote(s)**`).join("\n"))
          .setFooter({ text: "Click a button below to cast or change your vote!" })
          .setTimestamp();
        const row = new ActionRowBuilder().addComponents(
          poll.options.map((o, i) =>
            new ButtonBuilder()
              .setCustomId(`movie_poll_${i}`)
              .setLabel(`${o.title.slice(0, 22)} (${o.votes.size})`)
              .setEmoji(nums[i])
              .setStyle(ButtonStyle.Primary),
          ),
        );
        return interaction.update({ embeds: [embed], components: [row] });
      }

      // Watch Party RSVP buttons
      if (id.startsWith("movie_rsvp_")) {
        const m = id.match(/^movie_rsvp_(going|maybe|leave)_(\d+)$/);
        if (!m) return;
        const [, status, pidStr] = m;
        const partyId = Number(pidStr);
        const party = mvdb.prepare("SELECT * FROM watch_parties WHERE id = ?").get(partyId);
        if (!party) return interaction.reply({ content: "ℹ️ Watch party not found.", ephemeral: true });

        if (status === "leave") {
          mvdb.prepare("DELETE FROM watch_rsvps WHERE party_id = ? AND user_id = ?").run(partyId, interaction.user.id);
        } else {
          mvdb
            .prepare("INSERT OR REPLACE INTO watch_rsvps (party_id, user_id, status) VALUES (?, ?, ?)")
            .run(partyId, interaction.user.id, status);
        }
        return interaction.update({ embeds: [buildPartyEmbed(party)], components: [buildPartyButtons(partyId)] });
      }
    } catch (err) {
      console.error("[MovieNight] Interaction error:", err.message);
    }
  });

  function shutdown() {
    clearInterval(reminderTimer);
    try { mvdb.close(); } catch { }
  }

  return { db: mvdb, parseDateTimeMs, addSuggestion, listSuggestions, createWatchParty, getPartyRsvps, shutdown };
}

module.exports = {
  initMovieNightModule,
  parseDateTimeMs,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.MOVIE_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initMovieNightModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`🍿 Movie Night Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
