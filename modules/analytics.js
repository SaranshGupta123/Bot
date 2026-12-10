// ============================================================================
// SERVER & MEMBER ACTIVITY ANALYTICS ENGINE (Messages + VC Time + Channels)
// Self-healing SQLite (analytics.sqlite) — Tracks Daily, Weekly, Monthly &
// All-Time server totals, per-channel message counts, per-member messages,
// and live crash-safe Voice Channel duration with interactive timeframe buttons.
// ============================================================================

const path = require("path");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Events,
  PermissionsBitField,
} = require("discord.js");
const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");

function dayKeyFromMs(ms = Date.now()) {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getDateRange(period) {
  const p = normalizePeriod(period);
  const now = new Date();
  const today = dayKeyFromMs(now.getTime());
  if (p === "daily") return { period: "daily", label: "Today", startDay: today, days: 1 };
  if (p === "weekly") {
    const start = new Date(now);
    start.setDate(start.getDate() - 6);
    return { period: "weekly", label: "Last 7 Days", startDay: dayKeyFromMs(start.getTime()), days: 7 };
  }
  if (p === "monthly") {
    const start = new Date(now);
    start.setDate(start.getDate() - 29);
    return { period: "monthly", label: "Last 30 Days", startDay: dayKeyFromMs(start.getTime()), days: 30 };
  }
  return { period: "all", label: "All-Time (Till Date)", startDay: null, days: null };
}

function normalizePeriod(input) {
  const v = String(input || "all").toLowerCase().trim();
  if (["d", "day", "daily", "today", "24h"].includes(v)) return "daily";
  if (["w", "week", "weekly", "7d", "7days"].includes(v)) return "weekly";
  if (["m", "month", "monthly", "30d", "30days"].includes(v)) return "monthly";
  return "all";
}

function formatDuration(totalSeconds) {
  const s = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${sec}s`;
  return `${sec}s`;
}

function formatNumber(n) {
  return Number(n || 0).toLocaleString("en-US");
}

function makeBar(value, max, width = 10) {
  if (max <= 0) return "▱".repeat(width);
  const filled = Math.max(0, Math.min(width, Math.round((value / max) * width)));
  return "▰".repeat(filled) + "▱".repeat(width - filled);
}

function makeSparkline(values) {
  const blocks = ["▁", "▂", "▃", "▄", "▅", "▆", "▇", "█"];
  const max = Math.max(1, ...values);
  return values
    .map((v) => {
      if (v <= 0) return "·";
      const idx = Math.min(blocks.length - 1, Math.floor((v / max) * (blocks.length - 1)));
      return blocks[idx];
    })
    .join(" ");
}

function buildPeriodButtons(prefixId, activePeriod) {
  const items = [
    { key: "daily", label: "Today", emoji: "📅" },
    { key: "weekly", label: "7 Days", emoji: "📆" },
    { key: "monthly", label: "30 Days", emoji: "🗓️" },
    { key: "all", label: "All-Time", emoji: "♾️" },
  ];
  return new ActionRowBuilder().addComponents(
    items.map((it) =>
      new ButtonBuilder()
        .setCustomId(`${prefixId}:${it.key}`)
        .setLabel(it.label)
        .setEmoji(it.emoji)
        .setStyle(activePeriod === it.key ? ButtonStyle.Primary : ButtonStyle.Secondary)
        .setDisabled(activePeriod === it.key),
    ),
  );
}

function initAnalyticsModule(ctx) {
  const { client, prefix = "%" } = ctx;
  const dbPath = path.join(__dirname, "..", "analytics.sqlite");
  const adb = openSafeDatabase(dbPath, { label: "analytics.sqlite" });

  adb.exec(`
    CREATE TABLE IF NOT EXISTS analytics_config (
      guild_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      ignored_channels TEXT NOT NULL DEFAULT '[]',
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS msg_daily (
      guild_id TEXT NOT NULL,
      day TEXT NOT NULL,
      user_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, day, user_id, channel_id)
    );
    CREATE INDEX IF NOT EXISTS idx_msg_guild_day ON msg_daily(guild_id, day);
    CREATE INDEX IF NOT EXISTS idx_msg_guild_user ON msg_daily(guild_id, user_id, day);
    CREATE INDEX IF NOT EXISTS idx_msg_guild_ch ON msg_daily(guild_id, channel_id, day);

    CREATE TABLE IF NOT EXISTS vc_daily (
      guild_id TEXT NOT NULL,
      day TEXT NOT NULL,
      user_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      seconds INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, day, user_id, channel_id)
    );
    CREATE INDEX IF NOT EXISTS idx_vc_guild_day ON vc_daily(guild_id, day);
    CREATE INDEX IF NOT EXISTS idx_vc_guild_user ON vc_daily(guild_id, user_id, day);

    CREATE TABLE IF NOT EXISTS vc_active_sessions (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS user_cache (
      user_id TEXT PRIMARY KEY,
      tag TEXT NOT NULL,
      updated_at TEXT
    );

    CREATE TABLE IF NOT EXISTS sync_watermarks (
      guild_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      newest_msg_id TEXT,
      oldest_msg_id TEXT,
      scanned_count INTEGER NOT NULL DEFAULT 0,
      synced_at TEXT,
      PRIMARY KEY (guild_id, channel_id)
    );
  `);

  // Prepared statements for speed
  const stmtIncMsg = adb.prepare(`
    INSERT INTO msg_daily (guild_id, day, user_id, channel_id, count)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(guild_id, day, user_id, channel_id)
    DO UPDATE SET count = count + excluded.count
  `);

  const stmtIncVc = adb.prepare(`
    INSERT INTO vc_daily (guild_id, day, user_id, channel_id, seconds)
    VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(guild_id, day, user_id, channel_id)
    DO UPDATE SET seconds = seconds + excluded.seconds
  `);

  const stmtUpsertUser = adb.prepare(`
    INSERT INTO user_cache (user_id, tag, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(user_id) DO UPDATE SET tag = excluded.tag, updated_at = excluded.updated_at
  `);

  const stmtSetActiveVc = adb.prepare(`
    INSERT INTO vc_active_sessions (guild_id, user_id, channel_id, started_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(guild_id, user_id) DO UPDATE SET channel_id = excluded.channel_id, started_at = excluded.started_at
  `);

  const stmtDelActiveVc = adb.prepare(`DELETE FROM vc_active_sessions WHERE guild_id = ? AND user_id = ?`);
  const stmtGetActiveVc = adb.prepare(`SELECT * FROM vc_active_sessions WHERE guild_id = ? AND user_id = ?`);

  // In-memory sync lock to prevent duplicate historical backfills in the same guild
  const activeSyncs = new Set();

  function getConfig(guildId) {
    let row = adb.prepare("SELECT * FROM analytics_config WHERE guild_id = ?").get(guildId);
    if (!row) {
      adb.prepare("INSERT INTO analytics_config (guild_id, enabled, ignored_channels, updated_at) VALUES (?, 1, '[]', ?)")
        .run(guildId, new Date().toISOString());
      row = adb.prepare("SELECT * FROM analytics_config WHERE guild_id = ?").get(guildId);
    }
    let ignored = [];
    try { ignored = JSON.parse(row.ignored_channels || "[]"); } catch { ignored = []; }
    return {
      guildId,
      enabled: Boolean(row.enabled),
      ignoredChannels: Array.isArray(ignored) ? ignored.map(String) : [],
    };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = {
      enabled: patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : (cur.enabled ? 1 : 0),
      ignoredChannels: patch.ignoredChannels !== undefined
        ? Array.from(new Set(patch.ignoredChannels.map(String)))
        : cur.ignoredChannels,
    };
    adb.prepare(
      `INSERT INTO analytics_config (guild_id, enabled, ignored_channels, updated_at)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(guild_id) DO UPDATE SET
         enabled = excluded.enabled,
         ignored_channels = excluded.ignored_channels,
         updated_at = excluded.updated_at`,
    ).run(guildId, next.enabled, JSON.stringify(next.ignoredChannels), new Date().toISOString());
    return getConfig(guildId);
  }

  function cacheUser(user) {
    if (!user || !user.id) return;
    try {
      stmtUpsertUser.run(user.id, user.username || user.tag || user.id, new Date().toISOString());
    } catch { }
  }

  // Accurately split a VC interval [startMs, endMs] across calendar days
  function recordVcSpan(guildId, userId, channelId, startMs, endMs) {
    if (!startMs || !endMs || endMs <= startMs) return;
    // Cap absurd orphan sessions > 24h in one flush
    const cappedEnd = Math.min(endMs, startMs + 24 * 3600 * 1000);
    let cursor = startMs;
    while (cursor < cappedEnd) {
      const d = new Date(cursor);
      const nextMidnight = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
      const sliceEnd = Math.min(cappedEnd, nextMidnight);
      const secs = Math.floor((sliceEnd - cursor) / 1000);
      if (secs > 0) {
        stmtIncVc.run(guildId, dayKeyFromMs(cursor), userId, channelId, secs);
      }
      cursor = sliceEnd;
    }
  }

  function commitActiveSession(guildId, userId, nowMs = Date.now(), keepOpenWithChannel = null) {
    const active = stmtGetActiveVc.get(guildId, userId);
    if (active) {
      recordVcSpan(guildId, userId, active.channel_id, Number(active.started_at), nowMs);
      if (keepOpenWithChannel) {
        stmtSetActiveVc.run(guildId, userId, keepOpenWithChannel, nowMs);
      } else {
        stmtDelActiveVc.run(guildId, userId);
      }
    } else if (keepOpenWithChannel) {
      stmtSetActiveVc.run(guildId, userId, keepOpenWithChannel, nowMs);
    }
  }

  function flushAllActiveVcSessions(keepOpen = true) {
    const nowMs = Date.now();
    const rows = adb.prepare("SELECT * FROM vc_active_sessions").all();
    const tx = adb.transaction(() => {
      for (const r of rows) {
        recordVcSpan(r.guild_id, r.user_id, r.channel_id, Number(r.started_at), nowMs);
        if (keepOpen) {
          stmtSetActiveVc.run(r.guild_id, r.user_id, r.channel_id, nowMs);
        } else {
          stmtDelActiveVc.run(r.guild_id, r.user_id);
        }
      }
    });
    try { tx(); } catch { }
  }

  // Heartbeat every 60s so even unexpected power loss never loses >60s of VC time
  const vcHeartbeat = setInterval(() => {
    flushAllActiveVcSessions(true);
  }, 60 * 1000);
  if (typeof vcHeartbeat.unref === "function") vcHeartbeat.unref();

  // Resume tracking any members already in VC when bot boots
  client.once(Events.ClientReady, () => {
    const nowMs = Date.now();
    // Clean stale sessions from previous run first (don't credit downtime blindly)
    adb.prepare("DELETE FROM vc_active_sessions").run();
    for (const guild of client.guilds.cache.values()) {
      const cfg = getConfig(guild.id);
      if (!cfg.enabled) continue;
      for (const vs of guild.voiceStates.cache.values()) {
        if (!vs.channelId || !vs.member || vs.member.user.bot) continue;
        if (guild.afkChannelId && vs.channelId === guild.afkChannelId) continue;
        if (cfg.ignoredChannels.includes(vs.channelId)) continue;
        cacheUser(vs.member.user);
        stmtSetActiveVc.run(guild.id, vs.member.id, vs.channelId, nowMs);
      }
    }
  });

  // Live VC state tracker
  client.on(Events.VoiceStateUpdate, (oldState, newState) => {
    try {
      const member = newState.member || oldState.member;
      if (!member || member.user.bot) return;
      const guild = newState.guild || oldState.guild;
      if (!guild) return;
      const cfg = getConfig(guild.id);
      if (!cfg.enabled) return;

      const oldCh = oldState.channelId;
      const newCh = newState.channelId;
      const nowMs = Date.now();

      const validNewCh =
        newCh &&
        newCh !== guild.afkChannelId &&
        !cfg.ignoredChannels.includes(newCh)
          ? newCh
          : null;

      if (oldCh !== newCh) {
        cacheUser(member.user);
        commitActiveSession(guild.id, member.id, nowMs, validNewCh);
      }
    } catch { }
  });

  // Live message tracker (counts EVERY human message across all non-ignored channels)
  client.on(Events.MessageCreate, (message) => {
    try {
      if (!message.guild || message.author.bot) return;
      const cfg = getConfig(message.guild.id);
      if (!cfg.enabled) return;
      if (cfg.ignoredChannels.includes(message.channel.id)) return;
      cacheUser(message.author);
      stmtIncMsg.run(
        message.guild.id,
        dayKeyFromMs(message.createdTimestamp || Date.now()),
        message.author.id,
        message.channel.id,
        1,
      );
    } catch { }
  });

  // ============================================================================
  // QUERY HELPERS (with live active VC overlay)
  // ============================================================================

  function getLiveVcMap(guildId) {
    const nowMs = Date.now();
    const map = new Map(); // userId -> { seconds, channelId }
    const rows = adb.prepare("SELECT * FROM vc_active_sessions WHERE guild_id = ?").all(guildId);
    for (const r of rows) {
      const secs = Math.max(0, Math.min(24 * 3600, Math.floor((nowMs - Number(r.started_at)) / 1000)));
      map.set(r.user_id, { seconds: secs, channelId: r.channel_id });
    }
    return map;
  }

  function getUserMsgTotal(guildId, userId, startDay) {
    if (startDay) {
      return adb
        .prepare("SELECT COALESCE(SUM(count), 0) AS n FROM msg_daily WHERE guild_id = ? AND user_id = ? AND day >= ?")
        .get(guildId, userId, startDay).n;
    }
    return adb
      .prepare("SELECT COALESCE(SUM(count), 0) AS n FROM msg_daily WHERE guild_id = ? AND user_id = ?")
      .get(guildId, userId).n;
  }

  function getUserVcTotal(guildId, userId, startDay) {
    let base = 0;
    if (startDay) {
      base = adb
        .prepare("SELECT COALESCE(SUM(seconds), 0) AS n FROM vc_daily WHERE guild_id = ? AND user_id = ? AND day >= ?")
        .get(guildId, userId, startDay).n;
    } else {
      base = adb
        .prepare("SELECT COALESCE(SUM(seconds), 0) AS n FROM vc_daily WHERE guild_id = ? AND user_id = ?")
        .get(guildId, userId).n;
    }
    const live = getLiveVcMap(guildId).get(userId);
    return base + (live ? live.seconds : 0);
  }

  function getServerMsgTotal(guildId, startDay) {
    if (startDay) {
      return adb
        .prepare("SELECT COALESCE(SUM(count), 0) AS n FROM msg_daily WHERE guild_id = ? AND day >= ?")
        .get(guildId, startDay).n;
    }
    return adb
      .prepare("SELECT COALESCE(SUM(count), 0) AS n FROM msg_daily WHERE guild_id = ?")
      .get(guildId).n;
  }

  function getServerVcTotal(guildId, startDay) {
    let base = 0;
    if (startDay) {
      base = adb
        .prepare("SELECT COALESCE(SUM(seconds), 0) AS n FROM vc_daily WHERE guild_id = ? AND day >= ?")
        .get(guildId, startDay).n;
    } else {
      base = adb
        .prepare("SELECT COALESCE(SUM(seconds), 0) AS n FROM vc_daily WHERE guild_id = ?")
        .get(guildId).n;
    }
    let liveSum = 0;
    for (const v of getLiveVcMap(guildId).values()) liveSum += v.seconds;
    return base + liveSum;
  }

  function getUserStreak(guildId, userId) {
    const rows = adb
      .prepare(
        `SELECT day FROM (
           SELECT day FROM msg_daily WHERE guild_id = ? AND user_id = ? AND count > 0
           UNION
           SELECT day FROM vc_daily WHERE guild_id = ? AND user_id = ? AND seconds >= 60
         ) ORDER BY day DESC LIMIT 365`,
      )
      .all(guildId, userId, guildId, userId)
      .map((r) => r.day);

    if (!rows.length) return 0;
    const set = new Set(rows);
    const cur = new Date();
    let streak = 0;
    if (!set.has(dayKeyFromMs(cur.getTime()))) {
      cur.setDate(cur.getDate() - 1);
    }
    while (set.has(dayKeyFromMs(cur.getTime()))) {
      streak++;
      cur.setDate(cur.getDate() - 1);
    }
    return streak;
  }

  function getLast7DaysSeries(guildId, userId = null) {
    const days = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      days.push(dayKeyFromMs(d.getTime()));
    }
    const vals = days.map((dk) => {
      if (userId) {
        return adb
          .prepare("SELECT COALESCE(SUM(count), 0) AS n FROM msg_daily WHERE guild_id = ? AND user_id = ? AND day = ?")
          .get(guildId, userId, dk).n;
      }
      return adb
        .prepare("SELECT COALESCE(SUM(count), 0) AS n FROM msg_daily WHERE guild_id = ? AND day = ?")
        .get(guildId, dk).n;
    });
    return { days, vals };
  }

  function getMsgLeaderboard(guildId, period, limit = 15) {
    const { startDay } = getDateRange(period);
    if (startDay) {
      return adb
        .prepare(
          `SELECT user_id, SUM(count) AS total
           FROM msg_daily WHERE guild_id = ? AND day >= ?
           GROUP BY user_id HAVING total > 0
           ORDER BY total DESC LIMIT ?`,
        )
        .all(guildId, startDay, limit);
    }
    return adb
      .prepare(
        `SELECT user_id, SUM(count) AS total
         FROM msg_daily WHERE guild_id = ?
         GROUP BY user_id HAVING total > 0
         ORDER BY total DESC LIMIT ?`,
      )
      .all(guildId, limit);
  }

  function getUserMsgRank(guildId, userId, period) {
    const { startDay } = getDateRange(period);
    const mine = getUserMsgTotal(guildId, userId, startDay);
    if (mine <= 0) return null;
    if (startDay) {
      return (
        adb
          .prepare(
            `SELECT COUNT(*) AS above FROM (
               SELECT user_id, SUM(count) AS total
               FROM msg_daily WHERE guild_id = ? AND day >= ?
               GROUP BY user_id HAVING total > ?
             )`,
          )
          .get(guildId, startDay, mine).above + 1
      );
    }
    return (
      adb
        .prepare(
          `SELECT COUNT(*) AS above FROM (
             SELECT user_id, SUM(count) AS total
             FROM msg_daily WHERE guild_id = ?
             GROUP BY user_id HAVING total > ?
           )`,
        )
        .get(guildId, mine).above + 1
    );
  }

  function getVcLeaderboard(guildId, period, limit = 15) {
    const { startDay } = getDateRange(period);
    const rows = startDay
      ? adb
          .prepare(
            `SELECT user_id, SUM(seconds) AS total
             FROM vc_daily WHERE guild_id = ? AND day >= ?
             GROUP BY user_id`,
          )
          .all(guildId, startDay)
      : adb
          .prepare(
            `SELECT user_id, SUM(seconds) AS total
             FROM vc_daily WHERE guild_id = ?
             GROUP BY user_id`,
          )
          .all(guildId);

    const totals = new Map();
    for (const r of rows) totals.set(r.user_id, Number(r.total || 0));
    const live = getLiveVcMap(guildId);
    for (const [uid, info] of live.entries()) {
      totals.set(uid, (totals.get(uid) || 0) + info.seconds);
    }
    return Array.from(totals.entries())
      .map(([user_id, total]) => ({ user_id, total, isLive: live.has(user_id) }))
      .filter((x) => x.total > 0)
      .sort((a, b) => b.total - a.total)
      .slice(0, limit);
  }

  function getChannelLeaderboard(guildId, period, limit = 15) {
    const { startDay } = getDateRange(period);
    if (startDay) {
      return adb
        .prepare(
          `SELECT channel_id, SUM(count) AS total
           FROM msg_daily WHERE guild_id = ? AND day >= ?
           GROUP BY channel_id HAVING total > 0
           ORDER BY total DESC LIMIT ?`,
        )
        .all(guildId, startDay, limit);
    }
    return adb
      .prepare(
        `SELECT channel_id, SUM(count) AS total
         FROM msg_daily WHERE guild_id = ?
         GROUP BY channel_id HAVING total > 0
         ORDER BY total DESC LIMIT ?`,
      )
      .all(guildId, limit);
  }

  // ============================================================================
  // EMBED BUILDERS
  // ============================================================================

  function buildUserStatsEmbed(guild, targetUser, period) {
    const range = getDateRange(period);
    const todayKey = dayKeyFromMs();
    const w7Key = getDateRange("weekly").startDay;
    const m30Key = getDateRange("monthly").startDay;

    const msgToday = getUserMsgTotal(guild.id, targetUser.id, todayKey);
    const msgWeek = getUserMsgTotal(guild.id, targetUser.id, w7Key);
    const msgMonth = getUserMsgTotal(guild.id, targetUser.id, m30Key);
    const msgAll = getUserMsgTotal(guild.id, targetUser.id, null);

    const vcToday = getUserVcTotal(guild.id, targetUser.id, todayKey);
    const vcWeek = getUserVcTotal(guild.id, targetUser.id, w7Key);
    const vcMonth = getUserVcTotal(guild.id, targetUser.id, m30Key);
    const vcAll = getUserVcTotal(guild.id, targetUser.id, null);

    const periodMsg = getUserMsgTotal(guild.id, targetUser.id, range.startDay);
    const periodServerMsg = getServerMsgTotal(guild.id, range.startDay);
    const sharePct = periodServerMsg > 0 ? ((periodMsg / periodServerMsg) * 100).toFixed(1) : "0.0";
    const msgRank = getUserMsgRank(guild.id, targetUser.id, range.period);

    const vcAllList = getVcLeaderboard(guild.id, range.period, 500);
    const vcRankIdx = vcAllList.findIndex((x) => x.user_id === targetUser.id);
    const vcRank = vcRankIdx >= 0 ? vcRankIdx + 1 : null;

    const topChannels = range.startDay
      ? adb
          .prepare(
            `SELECT channel_id, SUM(count) AS total
             FROM msg_daily WHERE guild_id = ? AND user_id = ? AND day >= ?
             GROUP BY channel_id HAVING total > 0 ORDER BY total DESC LIMIT 5`,
          )
          .all(guild.id, targetUser.id, range.startDay)
      : adb
          .prepare(
            `SELECT channel_id, SUM(count) AS total
             FROM msg_daily WHERE guild_id = ? AND user_id = ?
             GROUP BY channel_id HAVING total > 0 ORDER BY total DESC LIMIT 5`,
          )
          .all(guild.id, targetUser.id);

    const topChText = topChannels.length
      ? topChannels
          .map((c, idx) => {
            const pct = periodMsg > 0 ? Math.round((c.total / periodMsg) * 100) : 0;
            return `\`${idx + 1}.\` <#${c.channel_id}> — **${formatNumber(c.total)}** msgs (${pct}%)`;
          })
          .join("\n")
      : "_No messages recorded in this period yet._";

    const liveVc = getLiveVcMap(guild.id).get(targetUser.id);
    const streak = getUserStreak(guild.id, targetUser.id);
    const { vals } = getLast7DaysSeries(guild.id, targetUser.id);

    return new EmbedBuilder()
      .setColor(0x38bdf8)
      .setAuthor({
        name: `${targetUser.username} — Activity Analytics (${range.label})`,
        iconURL: targetUser.displayAvatarURL({ size: 128 }),
      })
      .setThumbnail(targetUser.displayAvatarURL({ size: 256 }))
      .setDescription(
        `${liveVc ? `🟢 **Currently in VC:** <#${liveVc.channel_id}> (\`${formatDuration(liveVc.seconds)}\` live)\n` : ""}` +
          `🔥 **Active Streak:** \`${streak} day(s)\` • 📊 **Server Share (${range.label}):** \`${sharePct}%\`\n` +
          `📈 **7-Day Pulse:** \`${makeSparkline(vals)}\` *(oldest → today)*`,
      )
      .addFields(
        {
          name: "💬 Messages Sent",
          value:
            `• **Today:** \`${formatNumber(msgToday)}\`\n` +
            `• **7 Days:** \`${formatNumber(msgWeek)}\`\n` +
            `• **30 Days:** \`${formatNumber(msgMonth)}\`\n` +
            `• **All-Time:** \`${formatNumber(msgAll)}\`\n` +
            `• **Rank (${range.label}):** ${msgRank ? `**#${msgRank}**` : "_Unranked_"}`,
          inline: true,
        },
        {
          name: "🎙️ Voice Channel Time",
          value:
            `• **Today:** \`${formatDuration(vcToday)}\`\n` +
            `• **7 Days:** \`${formatDuration(vcWeek)}\`\n` +
            `• **30 Days:** \`${formatDuration(vcMonth)}\`\n` +
            `• **All-Time:** \`${formatDuration(vcAll)}\`\n` +
            `• **Rank (${range.label}):** ${vcRank ? `**#${vcRank}**` : "_Unranked_"}`,
          inline: true,
        },
        {
          name: `📌 Most Active Channels (${range.label})`,
          value: topChText,
        },
      )
      .setFooter({ text: `${guild.name} • Use buttons to switch timeframe • %msglb · %vclb · %serverstats` })
      .setTimestamp();
  }

  function buildServerStatsEmbed(guild, period) {
    const range = getDateRange(period);
    const todayKey = dayKeyFromMs();
    const w7Key = getDateRange("weekly").startDay;
    const m30Key = getDateRange("monthly").startDay;

    const msgToday = getServerMsgTotal(guild.id, todayKey);
    const msgWeek = getServerMsgTotal(guild.id, w7Key);
    const msgMonth = getServerMsgTotal(guild.id, m30Key);
    const msgAll = getServerMsgTotal(guild.id, null);

    const vcToday = getServerVcTotal(guild.id, todayKey);
    const vcWeek = getServerVcTotal(guild.id, w7Key);
    const vcMonth = getServerVcTotal(guild.id, m30Key);
    const vcAll = getServerVcTotal(guild.id, null);

    const activeChatters = range.startDay
      ? adb.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM msg_daily WHERE guild_id = ? AND day >= ?").get(guild.id, range.startDay).n
      : adb.prepare("SELECT COUNT(DISTINCT user_id) AS n FROM msg_daily WHERE guild_id = ?").get(guild.id).n;

    const activeChannels = range.startDay
      ? adb.prepare("SELECT COUNT(DISTINCT channel_id) AS n FROM msg_daily WHERE guild_id = ? AND day >= ?").get(guild.id, range.startDay).n
      : adb.prepare("SELECT COUNT(DISTINCT channel_id) AS n FROM msg_daily WHERE guild_id = ?").get(guild.id).n;

    const liveVcCount = getLiveVcMap(guild.id).size;
    const periodTotal = getServerMsgTotal(guild.id, range.startDay);
    const topChannels = getChannelLeaderboard(guild.id, range.period, 8);
    const topUsers = getMsgLeaderboard(guild.id, range.period, 5);
    const { vals } = getLast7DaysSeries(guild.id, null);

    const maxCh = topChannels[0]?.total || 1;
    const chLines = topChannels.length
      ? topChannels
          .map((c, i) => {
            const pct = periodTotal > 0 ? ((c.total / periodTotal) * 100).toFixed(1) : "0.0";
            return `\`${i + 1}.\` <#${c.channel_id}> — **${formatNumber(c.total)}** (${pct}%) \`${makeBar(c.total, maxCh, 6)}\``;
          })
          .join("\n")
      : "_No channel messages recorded yet. Admins can run `%stats sync` to backfill history!_";

    const userLines = topUsers.length
      ? topUsers
          .map((u, i) => `${["🥇", "🥈", "🥉", "4️⃣", "5️⃣"][i]} <@${u.user_id}> — **${formatNumber(u.total)}** msgs`)
          .join("\n")
      : "_No member activity yet._";

    return new EmbedBuilder()
      .setColor(0x6366f1)
      .setTitle(`📊 ${guild.name} — Server Analytics (${range.label})`)
      .setThumbnail(guild.iconURL({ size: 256 }) || null)
      .setDescription(
        `👥 **Members:** \`${formatNumber(guild.memberCount)}\` • 💬 **Active Chatters:** \`${formatNumber(activeChatters)}\` • #️⃣ **Active Channels:** \`${formatNumber(activeChannels)}\` • 🎙️ **In VC Now:** \`${liveVcCount}\`\n` +
          `📈 **7-Day Server Trend:** \`${makeSparkline(vals)}\` *(oldest → today)*`,
      )
      .addFields(
        {
          name: "💬 Total Server Messages",
          value:
            `• **Today:** \`${formatNumber(msgToday)}\`\n` +
            `• **Last 7 Days:** \`${formatNumber(msgWeek)}\`\n` +
            `• **Last 30 Days:** \`${formatNumber(msgMonth)}\`\n` +
            `• **Till Date (All-Time):** **${formatNumber(msgAll)}**`,
          inline: true,
        },
        {
          name: "🎙️ Total Server Voice Time",
          value:
            `• **Today:** \`${formatDuration(vcToday)}\`\n` +
            `• **Last 7 Days:** \`${formatDuration(vcWeek)}\`\n` +
            `• **Last 30 Days:** \`${formatDuration(vcMonth)}\`\n` +
            `• **Till Date (All-Time):** **${formatDuration(vcAll)}**`,
          inline: true,
        },
        {
          name: `📢 Messages by Channel (${range.label})`,
          value: chLines,
        },
        {
          name: `🏆 Top Chatters (${range.label})`,
          value: userLines,
        },
      )
      .setFooter({ text: "Tip: %channelstats #channel · %msglb · %vclb · Admin backfill: %stats sync" })
      .setTimestamp();
  }

  function buildChannelStatsEmbed(guild, channel, period) {
    const range = getDateRange(period);
    if (!channel) {
      const list = getChannelLeaderboard(guild.id, range.period, 20);
      const grandTotal = getServerMsgTotal(guild.id, range.startDay);
      const maxVal = list[0]?.total || 1;
      const lines = list.length
        ? list
            .map((c, i) => {
              const pct = grandTotal > 0 ? ((c.total / grandTotal) * 100).toFixed(1) : "0.0";
              return `**${i + 1}.** <#${c.channel_id}> — **${formatNumber(c.total)}** msgs (${pct}%) \`${makeBar(c.total, maxVal, 7)}\``;
            })
            .join("\n")
        : "_No messages recorded yet._";

      return new EmbedBuilder()
        .setColor(0x0ea5e9)
        .setTitle(`#️⃣ Channel Message Leaderboard — ${range.label}`)
        .setDescription(`**Total Across All Channels:** \`${formatNumber(grandTotal)}\` messages\n\n${lines}`)
        .setFooter({ text: `Inspect a single channel: ${prefix}channelstats #channel` })
        .setTimestamp();
    }

    const todayKey = dayKeyFromMs();
    const w7Key = getDateRange("weekly").startDay;
    const m30Key = getDateRange("monthly").startDay;

    const getChSum = (startDay) =>
      startDay
        ? adb
            .prepare("SELECT COALESCE(SUM(count), 0) AS n FROM msg_daily WHERE guild_id = ? AND channel_id = ? AND day >= ?")
            .get(guild.id, channel.id, startDay).n
        : adb
            .prepare("SELECT COALESCE(SUM(count), 0) AS n FROM msg_daily WHERE guild_id = ? AND channel_id = ?")
            .get(guild.id, channel.id).n;

    const cToday = getChSum(todayKey);
    const cWeek = getChSum(w7Key);
    const cMonth = getChSum(m30Key);
    const cAll = getChSum(null);
    const cPeriod = getChSum(range.startDay);
    const serverPeriod = getServerMsgTotal(guild.id, range.startDay);
    const pct = serverPeriod > 0 ? ((cPeriod / serverPeriod) * 100).toFixed(1) : "0.0";

    const topUsers = range.startDay
      ? adb
          .prepare(
            `SELECT user_id, SUM(count) AS total
             FROM msg_daily WHERE guild_id = ? AND channel_id = ? AND day >= ?
             GROUP BY user_id HAVING total > 0 ORDER BY total DESC LIMIT 10`,
          )
          .all(guild.id, channel.id, range.startDay)
      : adb
          .prepare(
            `SELECT user_id, SUM(count) AS total
             FROM msg_daily WHERE guild_id = ? AND channel_id = ?
             GROUP BY user_id HAVING total > 0 ORDER BY total DESC LIMIT 10`,
          )
          .all(guild.id, channel.id);

    const userLines = topUsers.length
      ? topUsers
          .map((u, i) => `**${i + 1}.** <@${u.user_id}> — **${formatNumber(u.total)}** msgs`)
          .join("\n")
      : "_No messages in this channel for this timeframe._";

    return new EmbedBuilder()
      .setColor(0x06b6d4)
      .setTitle(`#️⃣ #${channel.name} — Channel Analytics (${range.label})`)
      .setDescription(`Share of total server messages (${range.label}): **${pct}%**`)
      .addFields(
        {
          name: "💬 Messages in Channel",
          value:
            `• **Today:** \`${formatNumber(cToday)}\`\n` +
            `• **Last 7 Days:** \`${formatNumber(cWeek)}\`\n` +
            `• **Last 30 Days:** \`${formatNumber(cMonth)}\`\n` +
            `• **Till Date (All-Time):** **${formatNumber(cAll)}**`,
        },
        {
          name: `🏆 Top Chatters in #${channel.name} (${range.label})`,
          value: userLines,
        },
      )
      .setTimestamp();
  }

  function buildMsgLbEmbed(guild, requesterId, period) {
    const range = getDateRange(period);
    const rows = getMsgLeaderboard(guild.id, range.period, 15);
    const total = getServerMsgTotal(guild.id, range.startDay);
    const medals = ["🥇", "🥈", "🥉"];
    const maxVal = rows[0]?.total || 1;
    const lines = rows.length
      ? rows
          .map(
            (r, i) =>
              `${medals[i] || `\`${String(i + 1).padStart(2, " ")}.\``} <@${r.user_id}> — **${formatNumber(r.total)}** msgs \`${makeBar(r.total, maxVal, 6)}\``,
          )
          .join("\n")
      : "_No messages recorded for this timeframe yet._";

    const myRank = getUserMsgRank(guild.id, requesterId, range.period);
    const myMsgs = getUserMsgTotal(guild.id, requesterId, range.startDay);

    return new EmbedBuilder()
      .setColor(0xf59e0b)
      .setTitle(`💬 Message Leaderboard — ${range.label}`)
      .setDescription(`**Server Total (${range.label}):** \`${formatNumber(total)}\` messages\n\n${lines}`)
      .setFooter({
        text: `Your Rank: ${myRank ? `#${myRank}` : "Unranked"} (${formatNumber(myMsgs)} msgs) • Switch timeframe below`,
      })
      .setTimestamp();
  }

  function buildVcLbEmbed(guild, requesterId, period) {
    const range = getDateRange(period);
    const rows = getVcLeaderboard(guild.id, range.period, 15);
    const total = getServerVcTotal(guild.id, range.startDay);
    const medals = ["🥇", "🥈", "🥉"];
    const maxVal = rows[0]?.total || 1;
    const lines = rows.length
      ? rows
          .map(
            (r, i) =>
              `${medals[i] || `\`${String(i + 1).padStart(2, " ")}.\``} <@${r.user_id}> — **${formatDuration(r.total)}** ${r.isLive ? "🟢" : ""} \`${makeBar(r.total, maxVal, 6)}\``,
          )
          .join("\n")
      : "_No voice channel time recorded for this timeframe yet._";

    const fullList = getVcLeaderboard(guild.id, range.period, 500);
    const myIdx = fullList.findIndex((x) => x.user_id === requesterId);
    const mySecs = getUserVcTotal(guild.id, requesterId, range.startDay);

    return new EmbedBuilder()
      .setColor(0x8b5cf6)
      .setTitle(`🎙️ Voice Channel Leaderboard — ${range.label}`)
      .setDescription(`**Server Voice Total (${range.label}):** \`${formatDuration(total)}\` *(🟢 = Live in VC)*\n\n${lines}`)
      .setFooter({
        text: `Your Rank: ${myIdx >= 0 ? `#${myIdx + 1}` : "Unranked"} (${formatDuration(mySecs)}) • Switch timeframe below`,
      })
      .setTimestamp();
  }

  // ============================================================================
  // INTERACTIVE BUTTON HANDLER (Timeframe switcher)
  // ============================================================================

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton() || !interaction.guild) return;
    if (!interaction.customId.startsWith("an:")) return;

    try {
      const parts = interaction.customId.split(":");
      // Formats:
      // an:user:<targetUserId>:<period>
      // an:server:<period>
      // an:ch:<channelId|all>:<period>
      // an:msglb:<period>
      // an:vclb:<period>
      const kind = parts[1];
      if (kind === "user") {
        const targetId = parts[2];
        const period = normalizePeriod(parts[3]);
        const targetUser = await client.users.fetch(targetId).catch(() => interaction.user);
        return interaction.update({
          embeds: [buildUserStatsEmbed(interaction.guild, targetUser, period)],
          components: [buildPeriodButtons(`an:user:${targetUser.id}`, period)],
        });
      }
      if (kind === "server") {
        const period = normalizePeriod(parts[2]);
        return interaction.update({
          embeds: [buildServerStatsEmbed(interaction.guild, period)],
          components: [buildPeriodButtons("an:server", period)],
        });
      }
      if (kind === "ch") {
        const chId = parts[2];
        const period = normalizePeriod(parts[3]);
        const ch = chId !== "all" ? interaction.guild.channels.cache.get(chId) || null : null;
        return interaction.update({
          embeds: [buildChannelStatsEmbed(interaction.guild, ch, period)],
          components: [buildPeriodButtons(`an:ch:${ch ? ch.id : "all"}`, period)],
        });
      }
      if (kind === "msglb") {
        const period = normalizePeriod(parts[2]);
        return interaction.update({
          embeds: [buildMsgLbEmbed(interaction.guild, interaction.user.id, period)],
          components: [buildPeriodButtons("an:msglb", period)],
        });
      }
      if (kind === "vclb") {
        const period = normalizePeriod(parts[2]);
        return interaction.update({
          embeds: [buildVcLbEmbed(interaction.guild, interaction.user.id, period)],
          components: [buildPeriodButtons("an:vclb", period)],
        });
      }
    } catch { }
  });

  // ============================================================================
  // HISTORICAL MESSAGE BACKFILL (%stats sync [limitPerChannel])
  // ============================================================================

  async function runHistoricalSync(message, limitPerChannel) {
    const guild = message.guild;
    if (activeSyncs.has(guild.id)) {
      return message.reply("⏳ A message history sync is already running for this server.");
    }
    activeSyncs.add(guild.id);
    const maxPerCh = Math.max(50, Math.min(2000, limitPerChannel || 300));
    const cfg = getConfig(guild.id);
    const me = guild.members.me;

    const textChannels = guild.channels.cache.filter(
      (ch) =>
        (ch.type === ChannelType.GuildText || ch.type === ChannelType.GuildAnnouncement) &&
        !cfg.ignoredChannels.includes(ch.id) &&
        ch.permissionsFor(me)?.has([PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.ReadMessageHistory]),
    );

    const statusMsg = await message.reply(
      `🔄 Scanning up to **${maxPerCh}** recent messages per channel across **${textChannels.size}** channel(s)... (Safe & rate-limited, please wait)`,
    );

    let totalAdded = 0;
    let channelsDone = 0;

    try {
      for (const ch of textChannels.values()) {
        const wm = adb
          .prepare("SELECT * FROM sync_watermarks WHERE guild_id = ? AND channel_id = ?")
          .get(guild.id, ch.id);

        let before = wm?.oldest_msg_id || undefined;
        let fetchedForCh = 0;
        let newestId = wm?.newest_msg_id || null;
        let oldestId = wm?.oldest_msg_id || null;

        while (fetchedForCh < maxPerCh) {
          const batchSize = Math.min(100, maxPerCh - fetchedForCh);
          const opts = { limit: batchSize };
          if (before) opts.before = before;

          const batch = await ch.messages.fetch(opts).catch(() => null);
          if (!batch || batch.size === 0) break;

          const tx = adb.transaction(() => {
            for (const m of batch.values()) {
              if (!newestId || BigInt(m.id) > BigInt(newestId)) newestId = m.id;
              if (!oldestId || BigInt(m.id) < BigInt(oldestId)) oldestId = m.id;
              if (m.author.bot) continue;
              cacheUser(m.author);
              stmtIncMsg.run(guild.id, dayKeyFromMs(m.createdTimestamp), m.author.id, ch.id, 1);
              totalAdded++;
            }
          });
          tx();

          fetchedForCh += batch.size;
          before = batch.last().id;
          if (batch.size < batchSize) break;
          await new Promise((r) => setTimeout(r, 250));
        }

        adb.prepare(
          `INSERT INTO sync_watermarks (guild_id, channel_id, newest_msg_id, oldest_msg_id, scanned_count, synced_at)
           VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(guild_id, channel_id) DO UPDATE SET
             newest_msg_id = excluded.newest_msg_id,
             oldest_msg_id = excluded.oldest_msg_id,
             scanned_count = sync_watermarks.scanned_count + excluded.scanned_count,
             synced_at = excluded.synced_at`,
        ).run(guild.id, ch.id, newestId, oldestId, fetchedForCh, new Date().toISOString());

        channelsDone++;
      }

      await statusMsg.edit(
        `✅ **Historical Message Sync Complete!**\n` +
          `• Channels scanned: **${channelsDone}**\n` +
          `• Historical human messages indexed: **${formatNumber(totalAdded)}**\n` +
          `• Run \`${prefix}serverstats\`, \`${prefix}channelstats\`, or \`${prefix}msglb\` to see updated totals!`,
      );
    } catch (err) {
      await statusMsg.edit(`⚠️ Sync stopped early after indexing **${formatNumber(totalAdded)}** messages: ${err.message}`);
    } finally {
      activeSyncs.delete(guild.id);
    }
  }

  // ============================================================================
  // COMMAND HANDLER
  // ============================================================================

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    const content = message.content.trim();
    if (!content.startsWith(prefix)) return;

    const args = content.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    const analyticsCmds = [
      "stats",
      "activity",
      "me",
      "messages",
      "vctime",
      "serverstats",
      "sstats",
      "totalmessages",
      "channelstats",
      "chstats",
      "channellb",
      "msglb",
      "messagelb",
      "vclb",
      "voicelb",
    ];
    if (!analyticsCmds.includes(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    const isAdminAnalyticsSub =
      ["stats", "activity", "me", "messages", "vctime"].includes(cmd) &&
      ["ignore", "unignore", "config", "sync", "reset"].includes((args[1] || "").toLowerCase());
    if (!isAdminAnalyticsSub) {
      message = await channelRouter.prepareFeatureMessage(message, "analytics");
      if (!message) return;
    }

    // --- %stats / %activity / %me / %messages / %vctime ---
    if (["stats", "activity", "me", "messages", "vctime"].includes(cmd)) {
      const sub = (args[1] || "").toLowerCase();

      // Admin subcommands: ignore / unignore / config / sync
      if (sub === "ignore" || sub === "unignore") {
        if (!(await perms.requireTierMessage(message, "admin", "manage ignored analytics channels"))) return;
        const ch = message.mentions.channels.first() || message.channel;
        const cfg = getConfig(message.guild.id);
        const set = new Set(cfg.ignoredChannels);
        if (sub === "ignore") set.add(ch.id);
        else set.delete(ch.id);
        saveConfig(message.guild.id, { ignoredChannels: Array.from(set) });
        return message.reply(
          sub === "ignore"
            ? `🚫 ${ch} is now **ignored** by message & VC analytics.`
            : `✅ ${ch} is now **tracked** by message & VC analytics.`,
        );
      }

      if (sub === "config") {
        if (!(await perms.requireTierMessage(message, "admin", "view analytics configuration"))) return;
        const cfg = getConfig(message.guild.id);
        const ign = cfg.ignoredChannels.length
          ? cfg.ignoredChannels.map((id) => `<#${id}>`).join(", ")
          : "_None_";
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(0x38bdf8)
              .setTitle("⚙️ Server Analytics Configuration")
              .addFields(
                { name: "Status", value: cfg.enabled ? "🟢 Enabled" : "🔴 Disabled", inline: true },
                { name: "Ignored Channels", value: ign },
                {
                  name: "Staff Commands",
                  value:
                    `• \`${prefix}stats sync [limit]\` *(Admin — backfill recent history)*\n` +
                    `• \`${prefix}stats ignore #ch\` / \`${prefix}stats unignore #ch\` *(Admin)*\n` +
                    `• \`${prefix}stats reset @User\` / \`${prefix}stats reset all\` *(Whitelist / Owner ONLY)*`,
                },
              ),
          ],
        });
      }

      if (sub === "sync" || sub === "backfill") {
        if (!(await perms.requireTierMessage(message, "admin", "backfill server message history"))) return;
        const limit = parseInt(args[2], 10);
        return runHistoricalSync(message, Number.isNaN(limit) ? 300 : limit);
      }

      // Whitelist-only sensitive reset
      if (sub === "reset") {
        if (!(await perms.requireTierMessage(message, "whitelist", "reset server analytics data"))) return;
        const target = message.mentions.users.first();
        if ((args[2] || "").toLowerCase() === "all") {
          adb.prepare("DELETE FROM msg_daily WHERE guild_id = ?").run(message.guild.id);
          adb.prepare("DELETE FROM vc_daily WHERE guild_id = ?").run(message.guild.id);
          adb.prepare("DELETE FROM sync_watermarks WHERE guild_id = ?").run(message.guild.id);
          return message.reply("🗑️ Cleared **ALL** message & VC analytics data for this server.");
        }
        if (target) {
          adb.prepare("DELETE FROM msg_daily WHERE guild_id = ? AND user_id = ?").run(message.guild.id, target.id);
          adb.prepare("DELETE FROM vc_daily WHERE guild_id = ? AND user_id = ?").run(message.guild.id, target.id);
          return message.reply(`🗑️ Reset all message & VC analytics for ${target}.`);
        }
        return message.reply(`Usage: \`${prefix}stats reset @User\` or \`${prefix}stats reset all\``);
      }

      // Otherwise show member activity stats!
      const mentioned = message.mentions.users.first();
      let targetUser = mentioned || message.author;
      let periodArg = "all";

      for (const tok of args.slice(1)) {
        const clean = tok.toLowerCase();
        if (["d", "day", "daily", "today", "24h", "w", "week", "weekly", "7d", "m", "month", "monthly", "30d", "all"].includes(clean)) {
          periodArg = normalizePeriod(clean);
        } else if (!mentioned && /^\d{17,20}$/.test(tok.replace(/\D/g, ""))) {
          const fetched = await client.users.fetch(tok.replace(/\D/g, "")).catch(() => null);
          if (fetched) targetUser = fetched;
        }
      }

      return message.reply({
        embeds: [buildUserStatsEmbed(message.guild, targetUser, periodArg)],
        components: [buildPeriodButtons(`an:user:${targetUser.id}`, periodArg)],
      });
    }

    // --- %serverstats / %sstats / %totalmessages ---
    if (["serverstats", "sstats", "totalmessages"].includes(cmd)) {
      const period = normalizePeriod(args[1] || "all");
      return message.reply({
        embeds: [buildServerStatsEmbed(message.guild, period)],
        components: [buildPeriodButtons("an:server", period)],
      });
    }

    // --- %channelstats / %chstats / %channellb ---
    if (["channelstats", "chstats", "channellb"].includes(cmd)) {
      const ch = message.mentions.channels.first() || null;
      let period = "all";
      for (const tok of args.slice(1)) {
        const clean = tok.toLowerCase();
        if (["d", "day", "daily", "today", "24h", "w", "week", "weekly", "7d", "m", "month", "monthly", "30d", "all"].includes(clean)) {
          period = normalizePeriod(clean);
        }
      }
      return message.reply({
        embeds: [buildChannelStatsEmbed(message.guild, ch, period)],
        components: [buildPeriodButtons(`an:ch:${ch ? ch.id : "all"}`, period)],
      });
    }

    // --- %msglb / %messagelb ---
    if (cmd === "msglb" || cmd === "messagelb") {
      const period = normalizePeriod(args[1] || "all");
      return message.reply({
        embeds: [buildMsgLbEmbed(message.guild, message.author.id, period)],
        components: [buildPeriodButtons("an:msglb", period)],
      });
    }

    // --- %vclb / %voicelb ---
    if (cmd === "vclb" || cmd === "voicelb") {
      const period = normalizePeriod(args[1] || "all");
      return message.reply({
        embeds: [buildVcLbEmbed(message.guild, message.author.id, period)],
        components: [buildPeriodButtons("an:vclb", period)],
      });
    }
  });

  function getGuildOverview(guildId) {
    return {
      totalMessagesAll: getServerMsgTotal(guildId, null),
      totalMessagesToday: getServerMsgTotal(guildId, dayKeyFromMs()),
      totalMessagesWeek: getServerMsgTotal(guildId, getDateRange("weekly").startDay),
      totalMessagesMonth: getServerMsgTotal(guildId, getDateRange("monthly").startDay),
      totalVcSecondsAll: getServerVcTotal(guildId, null),
      topChannels: getChannelLeaderboard(guildId, "all", 10),
      topChatters: getMsgLeaderboard(guildId, "all", 10),
      topVc: getVcLeaderboard(guildId, "all", 10),
    };
  }

  return {
    db: adb,
    getConfig,
    saveConfig,
    flushAllActiveVcSessions,
    getGuildOverview,
    getServerMsgTotal,
    getServerVcTotal,
    getUserMsgTotal,
    getUserVcTotal,
    getMsgLeaderboard,
    getVcLeaderboard,
    getChannelLeaderboard,
  };
}

module.exports = { initAnalyticsModule, formatDuration };
