// ============================================================================
// YOUTUBE LIVE & UPLOAD ANNOUNCER BOT MODULE (#22) — Zero-Key YouTube Tracker!
// Tracks YouTube channels via public XML RSS feeds + live stream detection,
// announces new uploads & live streams automatically in `#youtube-live` (or
// `%setchannel youtube #ch`) with optional `@Role` ping, plus `%yt latest`.
// Works inside antinuke.js suite AND standalone (`node modules/youtubeLive.js`).
// ============================================================================

const path = require("path");
const { EmbedBuilder, Events } = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const { safeEdit } = require("./suiteGuards");

function decodeXmlEntities(str) {
  return String(str || "")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/**
 * Resolves a YouTube @handle, channel URL, or UC... ID into a UC... channelId.
 */
async function resolveYouTubeChannelId(input) {
  const s = String(input || "").trim();
  const direct = s.match(/\b(UC[a-zA-Z0-9_-]{22})\b/);
  if (direct) return direct[1];

  const handle = s.startsWith("http")
    ? s
    : `https://www.youtube.com/${s.startsWith("@") ? s : `@${s}`}`;

  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 8000);
    const res = await fetch(handle, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; RainfallYTBot/2.0)" },
      signal: c.signal,
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const html = await res.text();
    const m =
      html.match(/"externalId":"(UC[a-zA-Z0-9_-]{22})"/) ||
      html.match(/"channelId":"(UC[a-zA-Z0-9_-]{22})"/) ||
      html.match(/channel\/(UC[a-zA-Z0-9_-]{22})/);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

/**
 * Fetches latest video/stream entries from YouTube's public zero-key RSS feed.
 */
async function fetchYouTubeFeed(channelId) {
  const url = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`;
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 9000);
    const res = await fetch(url, {
      headers: { "User-Agent": "RainfallYTBot/2.0" },
      signal: c.signal,
    });
    clearTimeout(t);
    if (!res.ok) return null;
    const xml = await res.text();
    const channelName = decodeXmlEntities((xml.match(/<author>\s*<name>([^<]+)<\/name>/) || xml.match(/<title>([^<]+)<\/title>/))?.[1] || channelId);

    const entries = [];
    const entryRegex = /<entry>([\s\S]*?)<\/entry>/g;
    let match;
    while ((match = entryRegex.exec(xml)) !== null && entries.length < 5) {
      const block = match[1];
      const videoId = block.match(/<yt:videoId>([^<]+)<\/yt:videoId>/)?.[1] || "";
      const title = decodeXmlEntities(block.match(/<title>([^<]+)<\/title>/)?.[1] || "New Video");
      const published = block.match(/<published>([^<]+)<\/published>/)?.[1] || "";
      const link = block.match(/<link[^>]+href="([^"]+)"/)?.[1] || `https://www.youtube.com/watch?v=${videoId}`;
      if (videoId) {
        entries.push({
          videoId,
          title,
          published,
          link,
          thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
      }
    }
    return { channelId, channelName, entries };
  } catch {
    return null;
  }
}

async function checkIsLiveVideo(videoId) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 5000);
    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: c.signal,
    });
    clearTimeout(t);
    if (!res.ok) return false;
    const html = await res.text();
    return /"isLive":true/i.test(html) || /"isLiveNow":true/i.test(html);
  } catch {
    return false;
  }
}

function initYouTubeLiveModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "youtubelive.sqlite");
  const ydb = openSafeDatabase(dbPath, { label: "YouTubeLive" });

  ydb.exec(`
    CREATE TABLE IF NOT EXISTS yt_subscriptions (
      guild_id TEXT NOT NULL,
      yt_channel_id TEXT NOT NULL,
      yt_channel_name TEXT NOT NULL,
      discord_channel_id TEXT NOT NULL,
      ping_role_id TEXT NOT NULL DEFAULT '',
      last_video_id TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      PRIMARY KEY (guild_id, yt_channel_id)
    );
  `);

  function addSubscription(guildId, ytChannelId, ytChannelName, discordChannelId, pingRoleId = "", lastVideoId = "") {
    ydb
      .prepare(
        `INSERT INTO yt_subscriptions (guild_id, yt_channel_id, yt_channel_name, discord_channel_id, ping_role_id, last_video_id, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(guild_id, yt_channel_id) DO UPDATE SET
           yt_channel_name = excluded.yt_channel_name,
           discord_channel_id = excluded.discord_channel_id,
           ping_role_id = excluded.ping_role_id`,
      )
      .run(String(guildId), String(ytChannelId), String(ytChannelName), String(discordChannelId), String(pingRoleId || ""), String(lastVideoId || ""), new Date().toISOString());
  }

  function removeSubscription(guildId, ytChannelId) {
    return ydb
      .prepare("DELETE FROM yt_subscriptions WHERE guild_id = ? AND yt_channel_id = ?")
      .run(String(guildId), String(ytChannelId)).changes;
  }

  function listSubscriptions(guildId) {
    return ydb.prepare("SELECT * FROM yt_subscriptions WHERE guild_id = ? ORDER BY yt_channel_name ASC").all(String(guildId));
  }

  function buildVideoEmbed(channelName, entry, isLive = false) {
    return new EmbedBuilder()
      .setColor(isLive ? 0xef4444 : 0xff0000)
      .setTitle(isLive ? `🔴 LIVE NOW: ${entry.title}` : `📺 New Upload: ${entry.title}`)
      .setURL(entry.link)
      .setAuthor({ name: `YouTube • ${channelName}` })
      .setImage(entry.thumbnail)
      .addFields({ name: "Watch Now", value: `[Open on YouTube](${entry.link})`, inline: true })
      .setTimestamp(entry.published ? new Date(entry.published) : new Date());
  }

  async function pollAllSubscriptions(targetGuildId = null) {
    const rows = targetGuildId
      ? ydb.prepare("SELECT * FROM yt_subscriptions WHERE guild_id = ?").all(String(targetGuildId))
      : ydb.prepare("SELECT * FROM yt_subscriptions").all();

    let announced = 0;
    for (const sub of rows) {
      const feed = await fetchYouTubeFeed(sub.yt_channel_id);
      if (!feed || !feed.entries.length) continue;
      const latest = feed.entries[0];
      if (!latest.videoId || latest.videoId === sub.last_video_id) continue;

      ydb
        .prepare("UPDATE yt_subscriptions SET last_video_id = ?, yt_channel_name = ? WHERE guild_id = ? AND yt_channel_id = ?")
        .run(latest.videoId, feed.channelName, sub.guild_id, sub.yt_channel_id);

      const guild = client.guilds.cache.get(sub.guild_id);
      if (!guild) continue;
      const routedCh = channelRouter.resolveRouteChannel(guild, "youtube", null);
      const ch = routedCh || (await client.channels.fetch(sub.discord_channel_id).catch(() => null));
      if (!ch?.isTextBased?.()) continue;

      const isLive = await checkIsLiveVideo(latest.videoId);
      const pingText = sub.ping_role_id ? `<@&${sub.ping_role_id}> ` : "";
      await ch
        .send({
          content: `${pingText}${isLive ? `🔴 **${feed.channelName}** is **LIVE** on YouTube!` : `📺 **${feed.channelName}** just uploaded a new video!`}`,
          embeds: [buildVideoEmbed(feed.channelName, latest, isLive)],
        })
        .catch(() => {});
      announced++;
    }
    return announced;
  }

  // Background poll every 3 minutes
  const pollTimer = setInterval(() => {
    if (!client.isReady()) return;
    pollAllSubscriptions().catch(() => {});
  }, 3 * 60 * 1000);
  if (typeof pollTimer.unref === "function") pollTimer.unref();

  async function canAdminYt(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can manage YouTube Live trackers.");
    return false;
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    if (!["yt", "youtube", "ytlive"].includes(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    const sub = (args[1] || "list").toLowerCase();

    if (sub === "add" || sub === "track") {
      if (!(await canAdminYt(message))) return;
      const query = args[2];
      if (!query) {
        return message.reply(`📺 **Usage:** \`${prefix}yt add <@handle | ChannelURL | UC_ID> [#channel] [@PingRole]\``);
      }
      const loading = await message.reply(`🔍 Resolving YouTube channel \`${query}\`...`);
      const channelId = await resolveYouTubeChannelId(query);
      if (!channelId) return safeEdit(loading, "❌ Could not find that YouTube channel. Try passing the full channel URL or `UC...` Channel ID.");
      const feed = await fetchYouTubeFeed(channelId);
      if (!feed) return safeEdit(loading, "❌ Could not load the YouTube RSS feed for that channel.");

      const targetCh = message.mentions.channels.first() || channelRouter.resolveRouteChannel(message.guild, "youtube", message.channel);
      const pingRole = message.mentions.roles.first();
      const latestId = feed.entries[0]?.videoId || "";
      addSubscription(message.guild.id, channelId, feed.channelName, targetCh.id, pingRole?.id || "", latestId);
      return safeEdit(
        loading,
        `✅ Now tracking **${feed.channelName}** (\`${channelId}\`)!\n📺 Announcements: ${targetCh}${pingRole ? ` · 🔔 Ping: ${pingRole}` : ""}\n*(Polls every 3 minutes for new uploads & live streams!)*`,
      );
    }

    if (sub === "remove" || sub === "del") {
      if (!(await canAdminYt(message))) return;
      const id = args[2];
      if (!id) return message.reply(`Usage: \`${prefix}yt remove <UC_ID>\` (find IDs in \`${prefix}yt list\`)`);
      const removed = removeSubscription(message.guild.id, id);
      return message.reply(removed ? `🗑️ Stopped tracking \`${id}\`.` : "❌ Subscription not found.");
    }

    if (sub === "check") {
      if (!(await canAdminYt(message))) return;
      const loading = await message.reply("🔄 Checking tracked YouTube channels right now...");
      const count = await pollAllSubscriptions(message.guild.id);
      return safeEdit(loading, count > 0 ? `✅ Announced **${count}** new video(s)/stream(s)!` : "✅ All tracked channels are up to date (no new uploads since last check).");
    }

    // Channel-routed public commands: list & latest
    message = await channelRouter.prepareFeatureMessage(message, "youtube");
    if (!message) return;

    if (sub === "latest") {
      const query = args[2];
      if (!query) return message.reply(`Usage: \`${prefix}yt latest <@handle | UC_ID>\``);
      const loading = await message.reply(`🔍 Fetching latest video for \`${query}\`...`);
      const channelId = await resolveYouTubeChannelId(query);
      if (!channelId) return safeEdit(loading, "❌ Could not resolve that YouTube channel.");
      const feed = await fetchYouTubeFeed(channelId);
      if (!feed || !feed.entries.length) return safeEdit(loading, "❌ No videos found for that channel.");
      const isLive = await checkIsLiveVideo(feed.entries[0].videoId);
      return safeEdit(loading, { content: "", embeds: [buildVideoEmbed(feed.channelName, feed.entries[0], isLive)] });
    }

    const subs = listSubscriptions(message.guild.id);
    if (!subs.length) {
      return message.reply(`📺 No YouTube channels tracked yet! Add one with \`${prefix}yt add @ChannelHandle #youtube-live\`.`);
    }
    const lines = subs.map(
      (s) => `• **${s.yt_channel_name}** (\`${s.yt_channel_id}\`) → <#${s.discord_channel_id}>${s.ping_role_id ? ` (<@&${s.ping_role_id}>)` : ""}`,
    );
    const embed = new EmbedBuilder()
      .setColor(0xff0000)
      .setTitle(`📺 ${message.guild.name} — Tracked YouTube Channels (${subs.length})`)
      .setDescription(lines.join("\n"))
      .setFooter({ text: `Add: ${prefix}yt add <@handle> #ch [@role] • Check now: ${prefix}yt check` });
    return message.reply({ embeds: [embed] });
  });

  function shutdown() {
    clearInterval(pollTimer);
    try { ydb.close(); } catch { }
  }

  return { db: ydb, resolveYouTubeChannelId, fetchYouTubeFeed, addSubscription, listSubscriptions, removeSubscription, shutdown };
}

module.exports = {
  initYouTubeLiveModule,
  resolveYouTubeChannelId,
  fetchYouTubeFeed,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.YT_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initYouTubeLiveModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`📺 YouTube Live Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
