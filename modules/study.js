// ============================================================================
// STUDY & FOCUS BOT MODULE (Pomodoro, Deep Focus, Voice Study Auto-Tracker,
// Daily/Weekly/Monthly/All-Time/Streak Leaderboards, Focus Forest, To-Do List,
// Exam Countdowns, Interactive Flashcards, Group Focus Sessions & Rank Roles)
// Uses 4-tier permissions (`modules/permissions.js`) + dedicated data/study.sqlite
// ============================================================================

const fs = require("fs");
const path = require("path");
const { openSafeDatabase } = require("./safeSqlite");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events,
  ChannelType,
  PermissionsBitField,
} = require("discord.js");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const rolePolicy = require("./rolePolicy");

const DATA_DIR = path.join(__dirname, "..", "data");
fs.mkdirSync(DATA_DIR, { recursive: true });
const STUDY_DB_PATH = path.join(DATA_DIR, "study.sqlite");

const STUDY_QUOTES = [
  "Success is the sum of small efforts, repeated day in and day out. — Robert Collier",
  "Discipline is choosing between what you want now and what you want most. — Abraham Lincoln",
  "Don't watch the clock; do what it does. Keep going. — Sam Levenson",
  "Deep work is the superpower of the 21st century. Put distractions away for 25 minutes.",
  "It does not matter how slowly you go as long as you do not stop. — Confucius",
  "Focus is saying no to a hundred other good ideas while you finish the one in front of you.",
  "Your future self is watching you right now through memories. Make them proud.",
  "Amateurs sit and wait for inspiration; the rest of us just get up and go to work. — Stephen King",
  "Start where you are. Use what you have. Do what you can. — Arthur Ashe",
  "One focused hour beats four distracted hours every single time.",
];

const STUDY_TIPS = [
  "**Active Recall:** Close your book and write everything you remember from memory — 3x stronger than rereading.",
  "**Spaced Repetition:** Review notes after 1 day, 3 days, 7 days, and 21 days to lock them into long-term memory.",
  "**Feynman Technique:** Explain the concept out loud in plain words as if teaching a 10-year-old; gaps show what to re-study.",
  "**Pomodoro Rhythm:** 25m pure focus + 5m screen-free break (or 50/10 for deep math/coding). Stretch during breaks!",
  "**Phone Out of Reach:** Put your phone in another room or face-down on silent — even seeing it cuts working memory.",
  "**Interleaving:** Mix 2–3 related problem types instead of drilling 50 identical problems in a row.",
  "**Sleep Consolidates Memory:** Studying 45 minutes before sleep and sleeping 7–8 hours dramatically boosts recall.",
];

const RANK_TITLES = [
  { minHours: 0, title: "🌱 Seedling", color: 0x22c55e },
  { minHours: 5, title: "📖 Apprentice", color: 0x38bdf8 },
  { minHours: 15, title: "🎓 Scholar", color: 0x6366f1 },
  { minHours: 35, title: "🔥 Dedicated", color: 0xa855f7 },
  { minHours: 75, title: "🦉 Focus Sage", color: 0xf59e0b },
  { minHours: 150, title: "🌟 Luminary", color: 0xec4899 },
  { minHours: 300, title: "👑 Study Grandmaster", color: 0xfacc15 },
];

function getStudyTitle(totalMinutes) {
  const hrs = (Number(totalMinutes) || 0) / 60;
  let cur = RANK_TITLES[0];
  for (const r of RANK_TITLES) {
    if (hrs >= r.minHours) cur = r;
  }
  return cur;
}

function fmtMins(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h <= 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
}

function progressBar(current, target, len = 12) {
  const pct = target > 0 ? Math.min(1, Math.max(0, current / target)) : 0;
  const filled = Math.round(pct * len);
  return `${"█".repeat(filled)}${"░".repeat(len - filled)} ${Math.round(pct * 100)}%`;
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

function yesterdayIsoDate() {
  return new Date(Date.now() - 86400000).toISOString().slice(0, 10);
}

function initStudyModule(ctx) {
  const { client, prefix = "%" } = ctx;

  const db = openSafeDatabase(STUDY_DB_PATH, {
    journalMode: "DELETE",
    synchronous: "FULL",
    busyTimeout: 5000,
    label: "Study",
  });

  db.exec(`
    CREATE TABLE IF NOT EXISTS study_config (
      guild_id TEXT PRIMARY KEY,
      log_channel_id TEXT,
      focus_role_id TEXT,
      study_vcs_json TEXT NOT NULL DEFAULT '[]',
      ignore_deafened INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS study_users (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      username TEXT,
      total_minutes INTEGER NOT NULL DEFAULT 0,
      sessions_count INTEGER NOT NULL DEFAULT 0,
      pomodoros_count INTEGER NOT NULL DEFAULT 0,
      trees_grown INTEGER NOT NULL DEFAULT 0,
      daily_goal_mins INTEGER NOT NULL DEFAULT 60,
      current_streak INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      last_study_date TEXT,
      last_manual_log_at INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS study_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      subject TEXT NOT NULL DEFAULT 'General',
      minutes INTEGER NOT NULL,
      source TEXT NOT NULL DEFAULT 'timer',
      study_date TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_study_sessions_guild_date
      ON study_sessions (guild_id, study_date, user_id);

    CREATE TABLE IF NOT EXISTS study_todos (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      task TEXT NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_exams (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      name TEXT NOT NULL,
      exam_date TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_flashcards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      front TEXT NOT NULL,
      back TEXT NOT NULL,
      mastered_count INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS study_rank_roles (
      guild_id TEXT NOT NULL,
      hours INTEGER NOT NULL,
      role_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, hours)
    );

    CREATE TABLE IF NOT EXISTS study_role_locks (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      saved_roles_json TEXT NOT NULL,
      saved_nickname TEXT,
      had_nickname INTEGER NOT NULL DEFAULT 0,
      focus_role_id TEXT,
      subject TEXT NOT NULL DEFAULT 'Deep Focus',
      channel_id TEXT,
      started_at INTEGER NOT NULL,
      ends_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, user_id)
    );
  `);

  // In-memory active focus timers, group sessions, VC trackers, DND ping cooldowns & flashcard quiz states
  const activeTimers = new Map(); // `${guildId}:${userId}` -> timer state
  const activeGroupSessions = new Map(); // groupId -> { guildId, channelId, hostId, topic, minutes, participants: Set, started, timeout }
  const activeVcSessions = new Map(); // `${guildId}:${userId}` -> { guildId, userId, channelId, startedAt }
  const flashQuizState = new Map(); // `${guildId}:${userId}` -> { cards, idx, revealed }
  const dndMentionCooldowns = new Map(); // `${guildId}:${userId}` -> timestamp

  // ==========================================================================
  // CONFIG & DB HELPERS
  // ==========================================================================
  function getConfig(guildId) {
    let row = db.prepare("SELECT * FROM study_config WHERE guild_id = ?").get(guildId);
    if (!row) {
      db.prepare("INSERT INTO study_config (guild_id, study_vcs_json, ignore_deafened) VALUES (?, '[]', 1)").run(guildId);
      row = db.prepare("SELECT * FROM study_config WHERE guild_id = ?").get(guildId);
    }
    let vcs = [];
    try {
      const parsed = JSON.parse(row.study_vcs_json || "[]");
      if (Array.isArray(parsed)) vcs = parsed.map(String);
    } catch { }
    return {
      guildId,
      logChannelId: row.log_channel_id || null,
      focusRoleId: row.focus_role_id || null,
      studyVcs: vcs,
      ignoreDeafened: Boolean(row.ignore_deafened),
    };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = {
      logChannelId: patch.logChannelId !== undefined ? patch.logChannelId || null : cur.logChannelId,
      focusRoleId: patch.focusRoleId !== undefined ? patch.focusRoleId || null : cur.focusRoleId,
      studyVcs: Array.isArray(patch.studyVcs) ? Array.from(new Set(patch.studyVcs.map(String))) : cur.studyVcs,
      ignoreDeafened: patch.ignoreDeafened !== undefined ? Boolean(patch.ignoreDeafened) : cur.ignoreDeafened,
    };
    db.prepare(
      `UPDATE study_config
       SET log_channel_id = ?, focus_role_id = ?, study_vcs_json = ?, ignore_deafened = ?
       WHERE guild_id = ?`,
    ).run(next.logChannelId, next.focusRoleId, JSON.stringify(next.studyVcs), next.ignoreDeafened ? 1 : 0, guildId);
    return getConfig(guildId);
  }

  function ensureUser(guildId, user) {
    const uid = typeof user === "string" ? user : user.id;
    const uname = typeof user === "string" ? uid : (user.username || user.tag || uid);
    let row = db.prepare("SELECT * FROM study_users WHERE guild_id = ? AND user_id = ?").get(guildId, uid);
    if (!row) {
      db.prepare(
        "INSERT INTO study_users (guild_id, user_id, username) VALUES (?, ?, ?)",
      ).run(guildId, uid, uname);
      row = db.prepare("SELECT * FROM study_users WHERE guild_id = ? AND user_id = ?").get(guildId, uid);
    } else if (uname && uname !== uid && row.username !== uname) {
      db.prepare("UPDATE study_users SET username = ? WHERE guild_id = ? AND user_id = ?").run(uname, guildId, uid);
      row.username = uname;
    }
    return row;
  }

  function getTodayMinutes(guildId, userId) {
    const r = db
      .prepare("SELECT COALESCE(SUM(minutes), 0) AS total FROM study_sessions WHERE guild_id = ? AND user_id = ? AND study_date = ?")
      .get(guildId, userId, todayIsoDate());
    return r?.total || 0;
  }

  function getRangeMinutes(guildId, userId, daysBack) {
    const since = Date.now() - daysBack * 86400000;
    const r = db
      .prepare("SELECT COALESCE(SUM(minutes), 0) AS total FROM study_sessions WHERE guild_id = ? AND user_id = ? AND created_at >= ?")
      .get(guildId, userId, since);
    return r?.total || 0;
  }

  async function assignMilestoneRoles(guild, userId, totalMinutes) {
    if (!guild) return [];
    if (!rolePolicy.isAutoRoleAllowed(guild.id, "study")) return [];
    const totalHours = totalMinutes / 60;
    const roles = db
      .prepare("SELECT hours, role_id FROM study_rank_roles WHERE guild_id = ? AND hours <= ? ORDER BY hours ASC")
      .all(guild.id, totalHours);
    if (!roles.length) return [];

    const member = await guild.members.fetch(userId).catch(() => null);
    if (!member) return [];
    const granted = [];
    for (const r of roles) {
      if (!member.roles.cache.has(r.role_id)) {
        const ok = await member.roles.add(r.role_id, `Reached ${r.hours}h study milestone`).then(() => true).catch(() => false);
        if (ok) granted.push(r);
      }
    }
    return granted;
  }

  async function recordStudySession({ guild, user, minutes, subject = "General", source = "timer", isPomodoro = false }) {
    const mins = Math.max(1, Math.min(360, Math.round(Number(minutes) || 0)));
    const guildId = guild.id;
    const userId = typeof user === "string" ? user : user.id;
    const prevRow = ensureUser(guildId, user);
    const prevToday = getTodayMinutes(guildId, userId);

    const today = todayIsoDate();
    const yesterday = yesterdayIsoDate();
    let newStreak = prevRow.current_streak || 0;
    if (prevRow.last_study_date === today) {
      newStreak = Math.max(1, newStreak);
    } else if (prevRow.last_study_date === yesterday) {
      newStreak = newStreak + 1;
    } else {
      newStreak = 1;
    }
    const bestStreak = Math.max(prevRow.best_streak || 0, newStreak);
    const grewTree = mins >= 15 ? 1 : 0;

    const cleanSubject = String(subject || "General").trim().slice(0, 40) || "General";

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO study_sessions (guild_id, user_id, subject, minutes, source, study_date, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      ).run(guildId, userId, cleanSubject, mins, source, today, Date.now());

      db.prepare(
        `UPDATE study_users
         SET total_minutes = total_minutes + ?,
             sessions_count = sessions_count + 1,
             pomodoros_count = pomodoros_count + ?,
             trees_grown = trees_grown + ?,
             current_streak = ?,
             best_streak = ?,
             last_study_date = ?
         WHERE guild_id = ? AND user_id = ?`,
      ).run(mins, isPomodoro ? 1 : 0, grewTree, newStreak, bestStreak, today, guildId, userId);
    });
    tx();

    const updated = ensureUser(guildId, user);
    const nowToday = prevToday + mins;
    const hitDailyGoal = prevToday < updated.daily_goal_mins && nowToday >= updated.daily_goal_mins;
    const grantedRoles = await assignMilestoneRoles(guild, userId, updated.total_minutes);

    // Optional log channel announcement (checks both %study setlog AND %setchannel study)
    const cfg = getConfig(guildId);
    const logCh =
      (cfg.logChannelId && guild.channels.cache.get(cfg.logChannelId)) ||
      channelRouter.resolveRouteChannel(guild, "study", null);
    if (logCh?.isTextBased?.()) {
        const logEmbed = new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle("📚 Study Session Completed")
          .setDescription(
            `<@${userId}> focused for **${fmtMins(mins)}** on **${cleanSubject}** (\`${source}\`)\n` +
            `🔥 Streak: **${newStreak}d** · 📅 Today: **${fmtMins(nowToday)} / ${fmtMins(updated.daily_goal_mins)}** · ⏱️ Total: **${fmtMins(updated.total_minutes)}**`,
          )
          .setTimestamp();
        logCh.send({ embeds: [logEmbed] }).catch(() => { });
    }

    return {
      minutes: mins,
      subject: cleanSubject,
      userRow: updated,
      todayMins: nowToday,
      hitDailyGoal,
      grewTree: Boolean(grewTree),
      grantedRoles,
    };
  }

  // ==========================================================================
  // PERSISTENT ROLE-LOCK + DND FOCUS ENGINE (Crash-Safe SQLite Backup!)
  // ==========================================================================
  function getRoleLock(guildId, userId) {
    return db.prepare("SELECT * FROM study_role_locks WHERE guild_id = ? AND user_id = ?").get(guildId, userId) || null;
  }

  async function lockMemberRolesForStudy(guild, member, { minutes, subject, channelId }) {
    const cfg = getConfig(guild.id);
    const botMe = guild.members.me;
    const canManageRoles = Boolean(botMe?.permissions?.has?.(PermissionsBitField.Flags.ManageRoles));
    const botTopPos = botMe?.roles?.highest?.position ?? 0;

    // Collect every role below the bot that isn't @everyone, managed (booster/bot), or already the focus role
    const removableRoles = [];
    if (canManageRoles && member?.roles?.cache) {
      for (const r of member.roles.cache.values()) {
        if (r.id === guild.id) continue;
        if (r.managed) continue;
        if (cfg.focusRoleId && r.id === cfg.focusRoleId) continue;
        if (r.position >= botTopPos) continue;
        removableRoles.push(r.id);
      }
    }

    const hadNick = Boolean(member.nickname);
    const savedNick = member.nickname || null;
    const now = Date.now();
    const endsAt = now + minutes * 60 * 1000;

    // Persist snapshot to SQLite BEFORE removing roles so even a VPS/PM2 crash NEVER loses roles!
    db.prepare(
      `INSERT INTO study_role_locks
       (guild_id, user_id, saved_roles_json, saved_nickname, had_nickname, focus_role_id, subject, channel_id, started_at, ends_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET
         saved_roles_json = excluded.saved_roles_json,
         saved_nickname = excluded.saved_nickname,
         had_nickname = excluded.had_nickname,
         focus_role_id = excluded.focus_role_id,
         subject = excluded.subject,
         channel_id = excluded.channel_id,
         started_at = excluded.started_at,
         ends_at = excluded.ends_at`,
    ).run(
      guild.id,
      member.id,
      JSON.stringify(removableRoles),
      savedNick,
      hadNick ? 1 : 0,
      cfg.focusRoleId || null,
      subject,
      channelId || null,
      now,
      endsAt,
    );

    let removedCount = 0;
    if (removableRoles.length && canManageRoles) {
      const ok = await member.roles.remove(removableRoles, `Focus/DND Mode (${minutes}m: ${subject})`).then(() => true).catch(() => false);
      if (ok) removedCount = removableRoles.length;
    }

    let focusRoleAdded = false;
    if (
      rolePolicy.isAutoRoleAllowed(guild.id, "study") &&
      cfg.focusRoleId &&
      canManageRoles &&
      guild.roles.cache.has(cfg.focusRoleId)
    ) {
      focusRoleAdded = await member.roles.add(cfg.focusRoleId, "Entered Focus / DND Mode").then(() => true).catch(() => false);
    }

    // Apply [DND] nickname tag if bot can manage this member's nickname
    let nickChanged = false;
    if (
      botMe?.permissions?.has?.(PermissionsBitField.Flags.ManageNicknames) &&
      member.id !== guild.ownerId &&
      (member.roles?.highest?.position ?? 0) < botTopPos
    ) {
      const baseName = member.nickname || member.user.username;
      const dndNick = `[DND] ${baseName}`.slice(0, 32);
      nickChanged = await member.setNickname(dndNick, "Entered Study Focus / DND Mode").then(() => true).catch(() => false);
    }

    // DM the member an instant self-unlock button so they can exit even if channels are hidden!
    const dmRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`study_unlock:${guild.id}:${member.id}`)
        .setLabel("🔓 Exit Focus & Restore My Roles")
        .setStyle(ButtonStyle.Danger),
    );
    member.user
      ?.send?.({
        embeds: [
          new EmbedBuilder()
            .setColor(0xef4444)
            .setTitle(`🔕 Focus / DND Mode Active — ${guild.name}`)
            .setDescription(
              `**Subject:** ${subject}\n` +
              `**Ends:** <t:${Math.floor(endsAt / 1000)}:R>\n` +
              `**Saved Roles:** **${removedCount}** role(s) safely backed up\n\n` +
              `💡 *Tip: Click your Discord avatar → **🔴 Do Not Disturb** to also mute desktop/mobile sounds.*\n` +
              `You can click the button below anytime (or run \`${prefix}undnd\` in server) to exit early and get all your roles back immediately!`,
            ),
        ],
        components: [dmRow],
      })
      .catch(() => { });

    return { removedCount, focusRoleAdded, nickChanged, totalSaved: removableRoles.length };
  }

  async function restoreMemberRolesFromStudy(guild, userId, { reason = "Focus session finished" } = {}) {
    const lock = getRoleLock(guild.id, userId);
    if (!lock) return { found: false, restoredCount: 0, lock: null };

    // Remove lock row first so repeat clicks never double-fire
    db.prepare("DELETE FROM study_role_locks WHERE guild_id = ? AND user_id = ?").run(guild.id, userId);

    let savedIds = [];
    try {
      const parsed = JSON.parse(lock.saved_roles_json || "[]");
      if (Array.isArray(parsed)) savedIds = parsed.map(String);
    } catch { }

    const member = await guild.members.fetch(userId).catch(() => null);
    let restoredCount = 0;

    if (member) {
      const botMe = guild.members.me;
      const canManageRoles = Boolean(botMe?.permissions?.has?.(PermissionsBitField.Flags.ManageRoles));
      const botTopPos = botMe?.roles?.highest?.position ?? 0;

      if (canManageRoles) {
        if (lock.focus_role_id && member.roles.cache.has(lock.focus_role_id)) {
          await member.roles.remove(lock.focus_role_id, reason).catch(() => { });
        }
        const validToAdd = savedIds.filter((id) => {
          const r = guild.roles.cache.get(id);
          return r && !r.managed && r.position < botTopPos && !member.roles.cache.has(id);
        });
        if (validToAdd.length) {
          const ok = await member.roles.add(validToAdd, reason).then(() => true).catch(() => false);
          if (ok) restoredCount = validToAdd.length;
        }
      }

      if (
        botMe?.permissions?.has?.(PermissionsBitField.Flags.ManageNicknames) &&
        member.id !== guild.ownerId &&
        (member.roles?.highest?.position ?? 0) < botTopPos &&
        member.nickname?.startsWith("[DND] ")
      ) {
        const origNick = lock.had_nickname ? lock.saved_nickname : null;
        await member.setNickname(origNick, reason).catch(() => { });
      }
    }

    return { found: true, restoredCount, lock };
  }

  // Periodic sweep (every 30s + startup) to auto-restore any expired Role-Locks even after PM2 restarts!
  async function sweepExpiredRoleLocks() {
    try {
      const expired = db.prepare("SELECT * FROM study_role_locks WHERE ends_at <= ?").all(Date.now());
      for (const lock of expired) {
        const key = `${lock.guild_id}:${lock.user_id}`;
        if (activeTimers.has(key)) continue; // handled by live timer
        const guild = client.guilds.cache.get(lock.guild_id);
        if (!guild) continue;
        const resRestore = await restoreMemberRolesFromStudy(guild, lock.user_id, { reason: "Study Focus/DND timer completed" });
        const mins = Math.max(1, Math.round((lock.ends_at - lock.started_at) / 60000));
        const user = await client.users.fetch(lock.user_id).catch(() => ({ id: lock.user_id, username: lock.user_id }));
        await recordStudySession({
          guild,
          user,
          minutes: mins,
          subject: lock.subject,
          source: "dnd-role-lock",
        }).catch(() => { });
        const ch = lock.channel_id ? guild.channels.cache.get(lock.channel_id) : null;
        if (ch?.isTextBased?.()) {
          ch.send(`🔓 <@${lock.user_id}> Focus / DND Mode finished (**${fmtMins(mins)}** logged for **${lock.subject}**)! Restored **${resRestore.restoredCount}** role(s).`).catch(() => { });
        }
      }
    } catch { }
  }

  client.once(Events.ClientReady, () => {
    sweepExpiredRoleLocks().catch(() => { });
  });
  const sweepInterval = setInterval(() => sweepExpiredRoleLocks().catch(() => { }), 30_000);
  if (typeof sweepInterval.unref === "function") sweepInterval.unref();

  function buildTimerControls(ownerId, paused = false, roleLocked = false, guildId = "") {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`study_pause:${ownerId}`)
        .setLabel(paused ? "▶ Resume" : "⏸ Pause")
        .setStyle(paused ? ButtonStyle.Success : ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`study_extend:${ownerId}`)
        .setLabel("+10m")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(roleLocked && guildId ? `study_unlock:${guildId}:${ownerId}` : `study_finish:${ownerId}`)
        .setLabel(roleLocked ? "🔓 Exit DND & Restore Roles" : "⏹ Finish & Log")
        .setStyle(ButtonStyle.Danger),
    );
    return row;
  }

  async function finishTimer(key, completedNaturally = true, replyTarget = null) {
    const t = activeTimers.get(key);
    if (!t) return null;
    activeTimers.delete(key);
    if (t.timeout) clearTimeout(t.timeout);

    const now = Date.now();
    const runningMs = t.paused ? 0 : Math.max(0, now - t.segmentStartedAt);
    const totalWorkedMs = t.elapsedMs + runningMs;
    const loggedMins = completedNaturally
      ? t.targetMinutes
      : Math.max(1, Math.round(totalWorkedMs / 60000));

    const guild = client.guilds.cache.get(t.guildId);
    const user = await client.users.fetch(t.userId).catch(() => ({ id: t.userId, username: t.username }));
    let restoredInfo = "";
    if (guild && t.roleLocked) {
      const rr = await restoreMemberRolesFromStudy(guild, t.userId, { reason: completedNaturally ? "Focus timer finished" : "Exited Focus/DND Mode" });
      if (rr.found) {
        restoredInfo = `\n🔓 **Roles Restored:** Gave back **${rr.restoredCount}** saved role(s) & removed Focus/DND mode!`;
      }
    }

    if (!guild || (totalWorkedMs < 60_000 && !completedNaturally)) {
      if (replyTarget) {
        await replyTarget(`⏹ Focus session ended (<1m studied — nothing logged).${restoredInfo}`).catch(() => { });
      }
      return null;
    }

    const res = await recordStudySession({
      guild,
      user,
      minutes: loggedMins,
      subject: t.subject,
      source: t.isPomodoro ? "pomodoro" : (t.roleLocked ? "dnd-role-lock" : "focus-timer"),
      isPomodoro: t.isPomodoro,
    });

    const extras = [];
    if (restoredInfo) extras.push(restoredInfo.trim());
    if (res.grewTree) extras.push("🌳 **+1 Focus Tree** planted in your `%forest`!");
    if (res.hitDailyGoal) extras.push("🎉 **DAILY STUDY GOAL REACHED!**");
    if (res.grantedRoles.length) {
      extras.push("🏅 Unlocked Role(s): " + res.grantedRoles.map((r) => `<@&${r.role_id}> (${r.hours}h)`).join(", "));
    }
    if (completedNaturally && t.breakMinutes > 0) {
      extras.push(`☕ Take a **${t.breakMinutes}-minute break** — stretch, hydrate, and rest your eyes!`);
    }

    const doneEmbed = new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle(completedNaturally ? "✅ Focus Session Complete!" : "⏹ Focus Session Logged!")
      .setDescription(
        `Great job <@${t.userId}>! Logged **${fmtMins(res.minutes)}** of **${res.subject}**.\n` +
        `📅 Today: **${fmtMins(res.todayMins)} / ${fmtMins(res.userRow.daily_goal_mins)}** \`${progressBar(res.todayMins, res.userRow.daily_goal_mins, 10)}\`\n` +
        `🔥 Streak: **${res.userRow.current_streak} day(s)** · ⏱️ All-Time: **${fmtMins(res.userRow.total_minutes)}**` +
        (extras.length ? `\n\n${extras.join("\n")}` : ""),
      )
      .setTimestamp();

    const ch = guild.channels.cache.get(t.channelId);
    if (replyTarget) {
      await replyTarget({ content: `<@${t.userId}>`, embeds: [doneEmbed], components: [] }).catch(() => { });
    } else if (ch?.isTextBased()) {
      await ch.send({ content: `<@${t.userId}>`, embeds: [doneEmbed] }).catch(() => { });
    }

    // Optional break reminder ping
    if (completedNaturally && t.breakMinutes > 0 && ch?.isTextBased()) {
      setTimeout(() => {
        ch.send(`⏰ <@${t.userId}> Your **${t.breakMinutes}m break** is over! Ready for the next round? Run \`${prefix}pomo ${t.targetMinutes} ${t.breakMinutes} ${t.subject}\`.`).catch(() => { });
      }, t.breakMinutes * 60 * 1000);
    }

    return res;
  }

  function scheduleTimerTimeout(key) {
    const t = activeTimers.get(key);
    if (!t || t.paused) return;
    if (t.timeout) clearTimeout(t.timeout);
    const remainingMs = Math.max(1000, t.targetMinutes * 60 * 1000 - t.elapsedMs);
    t.segmentStartedAt = Date.now();
    t.endsAt = Date.now() + remainingMs;
    t.timeout = setTimeout(() => {
      finishTimer(key, true).catch(() => { });
    }, remainingMs);
  }

  // ==========================================================================
  // AUTO VOICE STUDY ROOM TRACKER
  // ==========================================================================
  client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
    try {
      const member = newState.member || oldState.member;
      if (!member || member.user.bot) return;
      const guild = newState.guild || oldState.guild;
      if (!guild) return;

      const cfg = getConfig(guild.id);
      if (!cfg.studyVcs.length) return;

      const key = `${guild.id}:${member.id}`;
      const inStudyOld = Boolean(oldState.channelId && cfg.studyVcs.includes(oldState.channelId));
      const inStudyNew = Boolean(newState.channelId && cfg.studyVcs.includes(newState.channelId));
      const isDeafNew = Boolean(cfg.ignoreDeafened && (newState.selfDeaf || newState.serverDeaf));

      // Flush helper
      const flushVc = async () => {
        const cur = activeVcSessions.get(key);
        if (!cur) return;
        activeVcSessions.delete(key);
        const mins = Math.floor((Date.now() - cur.startedAt) / 60000);
        if (mins >= 1) {
          await recordStudySession({
            guild,
            user: member.user,
            minutes: mins,
            subject: "Voice Study Room",
            source: "study-vc",
          });
        }
      };

      if (inStudyNew && !isDeafNew) {
        if (!activeVcSessions.has(key)) {
          activeVcSessions.set(key, {
            guildId: guild.id,
            userId: member.id,
            channelId: newState.channelId,
            startedAt: Date.now(),
          });
        }
      } else if (inStudyOld || activeVcSessions.has(key)) {
        await flushVc();
      }
    } catch { }
  });

  // ==========================================================================
  // INTERACTIVE BUTTONS (Timer Controls, DM/Server Role Unlock, Flashcards, Group)
  // ==========================================================================
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton()) return;
    const cid = interaction.customId || "";

    // 0. Self-Unlock Button (Works in BOTH Server Channels AND DMs!)
    if (cid.startsWith("study_unlock:")) {
      const [, gid, ownerId] = cid.split(":");
      if (interaction.user.id !== ownerId) {
        return interaction.reply({ content: "❌ Only the student who started Focus/DND Mode can click this button.", ephemeral: true });
      }
      const key = `${gid}:${ownerId}`;
      await interaction.deferUpdate().catch(() => { });
      if (activeTimers.has(key)) {
        await finishTimer(key, false, (payload) => interaction.editReply(payload));
        return;
      }
      const guild = client.guilds.cache.get(gid);
      if (!guild) return interaction.followUp({ content: "❌ Server not found.", ephemeral: true }).catch(() => { });
      const rr = await restoreMemberRolesFromStudy(guild, ownerId, { reason: "Self-exited Focus/DND Mode via button" });
      if (!rr.found) {
        return interaction.editReply({ content: "ℹ️ Your Focus/DND Mode was already unlocked and roles restored.", embeds: [], components: [] }).catch(() => { });
      }
      return interaction.editReply({
        content: `🔓 **Focus / DND Mode Ended!** Restored **${rr.restoredCount}** saved role(s) in **${guild.name}**.`,
        embeds: [],
        components: [],
      }).catch(() => { });
    }

    if (!interaction.guild) return;

    // 1. Personal Timer Controls
    if (cid.startsWith("study_pause:") || cid.startsWith("study_extend:") || cid.startsWith("study_finish:")) {
      const [action, ownerId] = cid.split(":");
      if (interaction.user.id !== ownerId) {
        return interaction.reply({ content: "❌ Only the owner of this focus session can use these buttons.", ephemeral: true });
      }
      const key = `${interaction.guild.id}:${ownerId}`;
      const t = activeTimers.get(key);
      if (!t) {
        return interaction.reply({ content: "ℹ️ This focus session has already ended.", ephemeral: true });
      }

      if (action === "study_pause") {
        if (!t.paused) {
          t.elapsedMs += Math.max(0, Date.now() - t.segmentStartedAt);
          t.paused = true;
          if (t.timeout) clearTimeout(t.timeout);
          return interaction.update({
            embeds: [
              new EmbedBuilder()
                .setColor(0xfacc15)
                .setTitle(`⏸ Focus Paused — ${t.subject}`)
                .setDescription(`Studied so far: **${fmtMins(Math.round(t.elapsedMs / 60000))}** / **${fmtMins(t.targetMinutes)}**\nClick **▶ Resume** when ready.`),
            ],
            components: [buildTimerControls(ownerId, true, t.roleLocked, t.guildId)],
          });
        } else {
          t.paused = false;
          scheduleTimerTimeout(key);
          return interaction.update({
            embeds: [
              new EmbedBuilder()
                .setColor(0x38bdf8)
                .setTitle(`🍅 Focus Resumed — ${t.subject}`)
                .setDescription(`Ends <t:${Math.floor(t.endsAt / 1000)}:R> · Target: **${fmtMins(t.targetMinutes)}**`),
            ],
            components: [buildTimerControls(ownerId, false, t.roleLocked, t.guildId)],
          });
        }
      }

      if (action === "study_extend") {
        t.targetMinutes = Math.min(240, t.targetMinutes + 10);
        if (!t.paused) scheduleTimerTimeout(key);
        if (t.roleLocked) {
          db.prepare("UPDATE study_role_locks SET ends_at = ? WHERE guild_id = ? AND user_id = ?").run(t.endsAt, t.guildId, t.userId);
        }
        return interaction.reply({ content: `➕ Extended session by **+10 minutes** (New target: **${fmtMins(t.targetMinutes)}**).`, ephemeral: true });
      }

      if (action === "study_finish") {
        await interaction.deferUpdate();
        await finishTimer(key, false, (payload) => interaction.editReply(payload));
        return;
      }
    }

    // 2. Group Focus Session Buttons
    if (cid.startsWith("sgrp_")) {
      const [, action, grpId] = cid.split(":");
      const grp = activeGroupSessions.get(grpId);
      if (!grp) return interaction.reply({ content: "ℹ️ This group focus session has already finished.", ephemeral: true });

      if (action === "join") {
        grp.participants.add(interaction.user.id);
      } else if (action === "leave") {
        if (interaction.user.id === grp.hostId) {
          return interaction.reply({ content: "⚠️ Host cannot leave without ending the session.", ephemeral: true });
        }
        grp.participants.delete(interaction.user.id);
      } else if (action === "start") {
        if (interaction.user.id !== grp.hostId && !perms.isMod(interaction.member, interaction.user.id, interaction.guild)) {
          return interaction.reply({ content: "❌ Only the session host can start the group timer.", ephemeral: true });
        }
        if (grp.started) return interaction.reply({ content: "⏱️ Group timer already started!", ephemeral: true });
        grp.started = true;
        grp.endsAt = Date.now() + grp.minutes * 60 * 1000;
        const mentions = Array.from(grp.participants).map((id) => `<@${id}>`).join(" ");

        grp.timeout = setTimeout(async () => {
          activeGroupSessions.delete(grpId);
          const guild = client.guilds.cache.get(grp.guildId);
          if (!guild) return;
          for (const uid of grp.participants) {
            const u = await client.users.fetch(uid).catch(() => ({ id: uid, username: uid }));
            await recordStudySession({
              guild,
              user: u,
              minutes: grp.minutes,
              subject: grp.topic,
              source: "group-focus",
              isPomodoro: true,
            });
          }
          const ch = guild.channels.cache.get(grp.channelId);
          if (ch?.isTextBased()) {
            ch.send({
              content: mentions,
              embeds: [
                new EmbedBuilder()
                  .setColor(0x22c55e)
                  .setTitle("🎉 Group Focus Session Complete!")
                  .setDescription(
                    `**Topic:** ${grp.topic}\n**Logged:** **${fmtMins(grp.minutes)}** for all **${grp.participants.size}** participant(s) + 🌳 Focus Tree!`,
                  )
                  .setTimestamp(),
              ],
            }).catch(() => { });
          }
        }, grp.minutes * 60 * 1000);

        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(0x38bdf8)
              .setTitle(`🔥 Group Focus IN PROGRESS — ${grp.topic}`)
              .setDescription(
                `**Duration:** ${fmtMins(grp.minutes)} (Ends <t:${Math.floor(grp.endsAt / 1000)}:R>)\n` +
                `**Studying (${grp.participants.size}):** ${mentions}\n\nPut distractions away & lock in!`,
              ),
          ],
          components: [],
        });
      }

      const list = Array.from(grp.participants).map((id) => `<@${id}>`).join(", ");
      return interaction.update({
        embeds: [
          new EmbedBuilder()
            .setColor(0xa855f7)
            .setTitle(`👥 Group Focus Lobby — ${grp.topic}`)
            .setDescription(
              `**Host:** <@${grp.hostId}> · **Length:** ${fmtMins(grp.minutes)}\n` +
              `**Joined (${grp.participants.size}):** ${list}\n\nClick **📚 Join** below! Host clicks **▶ Start Now** when everyone is ready.`,
            ),
        ],
      });
    }

    // 3. Interactive Flashcards Quiz Buttons
    if (cid.startsWith("sflash:")) {
      const [, action, ownerId] = cid.split(":");
      if (interaction.user.id !== ownerId) {
        return interaction.reply({ content: "❌ Start your own quiz with `%flash study`!", ephemeral: true });
      }
      const key = `${interaction.guild.id}:${ownerId}`;
      const st = flashQuizState.get(key);
      if (!st || !st.cards.length) {
        return interaction.reply({ content: "ℹ️ Quiz session expired. Run `%flash study` again.", ephemeral: true });
      }

      const card = st.cards[st.idx % st.cards.length];
      if (action === "reveal") {
        st.revealed = true;
      } else if (action === "mastered") {
        db.prepare("UPDATE study_flashcards SET mastered_count = mastered_count + 1 WHERE id = ?").run(card.id);
        card.mastered_count += 1;
        st.idx = (st.idx + 1) % st.cards.length;
        st.revealed = false;
      } else if (action === "next") {
        st.idx = (st.idx + 1) % st.cards.length;
        st.revealed = false;
      }

      const cur = st.cards[st.idx % st.cards.length];
      const embed = new EmbedBuilder()
        .setColor(st.revealed ? 0x22c55e : 0x6366f1)
        .setTitle(`🃏 Flashcard ${(st.idx % st.cards.length) + 1} / ${st.cards.length}`)
        .addFields(
          { name: "❓ Question / Front", value: cur.front },
          { name: "💡 Answer / Back", value: st.revealed ? cur.back : "_Click **👀 Reveal Answer** below_" },
        )
        .setFooter({ text: `Card #${cur.id} • Mastered ${cur.mastered_count} time(s)` });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`sflash:reveal:${ownerId}`).setLabel("👀 Reveal Answer").setStyle(ButtonStyle.Primary).setDisabled(st.revealed),
        new ButtonBuilder().setCustomId(`sflash:mastered:${ownerId}`).setLabel("✅ Mastered").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId(`sflash:next:${ownerId}`).setLabel("⏭ Next Card").setStyle(ButtonStyle.Secondary),
      );
      return interaction.update({ embeds: [embed], components: [row] });
    }
  });

  // ==========================================================================
  // DND PING SHIELD + MESSAGE COMMANDS
  // ==========================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;

    // Auto-reply DND Shield when someone @mentions a student who is in Focus / DND Mode!
    if (message.mentions.users.size > 0 && !message.content.trim().startsWith(prefix)) {
      for (const mentioned of message.mentions.users.values()) {
        if (mentioned.bot || mentioned.id === message.author.id) continue;
        const lock = getRoleLock(message.guild.id, mentioned.id);
        const timer = activeTimers.get(`${message.guild.id}:${mentioned.id}`);
        if (!lock && !timer) continue;
        const ck = `${message.guild.id}:${mentioned.id}`;
        if (Date.now() - (dndMentionCooldowns.get(ck) || 0) < 20_000) continue;
        dndMentionCooldowns.set(ck, Date.now());
        const subj = lock?.subject || timer?.subject || "Studying";
        const ends = lock?.ends_at || timer?.endsAt;
        message
          .reply({
            content: `🔕 **${mentioned.username}** is currently in **Focus / DND Mode** (**${subj}**${ends ? ` — ends <t:${Math.floor(ends / 1000)}:R>` : ""}). Please don't disturb them!`,
            allowedMentions: { parse: [], repliedUser: false },
          })
          .catch(() => { });
        break;
      }
    }

    const raw = message.content.trim();
    if (!raw.startsWith(prefix)) return;

    const args = raw.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    // ---- DND ROLE-LOCK SHORTCUTS: %dnd / %undnd / %unfocus ----
    if (cmd === "dnd" || cmd === "studyfocus" || cmd === "lockfocus") {
      const mins = Math.max(5, Math.min(240, parseInt(args[1], 10) || 45));
      const subject = args.slice(2).join(" ") || "Deep Focus";
      return startFocusSession(message, { minutes: mins, breakMinutes: 5, subject, isPomodoro: false, strict: true, roleLock: true });
    }

    if (cmd === "undnd" || cmd === "unfocus" || cmd === "unlockstudy") {
      return handleSelfUnlock(message);
    }

    // ------------------------------------------------------------------------
    // SHORTCUTS: %pomo, %pomodoro, %focus, %studylb, %slb, %goal, %forest,
    //            %checkin, %todo, %exam, %flash, %studyquote
    // ------------------------------------------------------------------------
    if (cmd === "pomo" || cmd === "pomodoro") {
      const workMins = Math.max(5, Math.min(180, parseInt(args[1], 10) || 25));
      const breakMins = Math.max(0, Math.min(60, parseInt(args[2], 10) || 5));
      const subject = args.slice(3).join(" ") || "Deep Work";
      return startFocusSession(message, { minutes: workMins, breakMinutes: breakMins, subject, isPomodoro: true, strict: false });
    }

    if (cmd === "focus") {
      const mins = Math.max(5, Math.min(180, parseInt(args[1], 10) || 45));
      const subject = args.slice(2).join(" ") || "Focus Sprint";
      return startFocusSession(message, { minutes: mins, breakMinutes: 5, subject, isPomodoro: false, strict: false });
    }

    if (cmd === "studylb" || cmd === "slb") {
      return sendStudyLeaderboard(message, (args[1] || "all").toLowerCase());
    }

    if (cmd === "goal") {
      return handleGoalCommand(message, args.slice(1));
    }

    if (cmd === "forest") {
      const target = message.mentions.users.first() || message.author;
      return sendForest(message, target);
    }

    if (cmd === "checkin") {
      const text = args.slice(1).join(" ");
      if (!text) return message.reply(`Usage: \`${prefix}checkin Finish Chapter 4 & 20 math problems\``);
      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setAuthor({ name: `${message.author.username} checked in!`, iconURL: message.author.displayAvatarURL() })
        .setDescription(`🎯 **Session Goal:** ${text.slice(0, 300)}\n\nReact with 🔥 to cheer them on!`)
        .setTimestamp();
      const sent = await message.reply({ embeds: [embed] });
      sent.react("🔥").catch(() => { });
      return;
    }

    if (cmd === "studyquote") {
      const q = STUDY_QUOTES[Math.floor(Math.random() * STUDY_QUOTES.length)];
      return message.reply(`💡 **Focus Quote:** ${q}`);
    }

    // ---- PERSONAL TO-DO LIST (%todo) ----
    if (cmd === "todo" || cmd === "tasks") {
      const sub = (args[1] || "list").toLowerCase();
      if (sub === "add") {
        const task = args.slice(2).join(" ").trim();
        if (!task) return message.reply(`Usage: \`${prefix}todo add Complete physics worksheet\``);
        db.prepare("INSERT INTO study_todos (guild_id, user_id, task, done, created_at) VALUES (?, ?, ?, 0, ?)").run(
          message.guild.id, message.author.id, task.slice(0, 180), Date.now(),
        );
        return message.reply(`📝 Added task: **${task.slice(0, 180)}** (View with \`${prefix}todo list\`)`);
      }
      if (sub === "done" || sub === "check") {
        const num = parseInt(args[2], 10);
        const list = db.prepare("SELECT * FROM study_todos WHERE guild_id = ? AND user_id = ? ORDER BY id ASC").all(message.guild.id, message.author.id);
        const item = list[num - 1];
        if (!item) return message.reply(`❌ Task #${args[2] || "?"} not found. Run \`${prefix}todo list\`.`);
        db.prepare("UPDATE study_todos SET done = 1 WHERE id = ?").run(item.id);
        return message.reply(`✅ Completed task **#${num}**: ~~${item.task}~~`);
      }
      if (sub === "del" || sub === "delete" || sub === "remove") {
        const num = parseInt(args[2], 10);
        const list = db.prepare("SELECT * FROM study_todos WHERE guild_id = ? AND user_id = ? ORDER BY id ASC").all(message.guild.id, message.author.id);
        const item = list[num - 1];
        if (!item) return message.reply(`❌ Task #${args[2] || "?"} not found.`);
        db.prepare("DELETE FROM study_todos WHERE id = ?").run(item.id);
        return message.reply(`🗑️ Deleted task **#${num}**.`);
      }
      if (sub === "clear") {
        const res = db.prepare("DELETE FROM study_todos WHERE guild_id = ? AND user_id = ? AND done = 1").run(message.guild.id, message.author.id);
        return message.reply(`🧹 Cleared **${res.changes}** completed task(s).`);
      }
      const list = db.prepare("SELECT * FROM study_todos WHERE guild_id = ? AND user_id = ? ORDER BY id ASC").all(message.guild.id, message.author.id);
      if (!list.length) {
        return message.reply(`📝 Your study to-do list is empty! Add one with \`${prefix}todo add <task>\`.`);
      }
      const doneCnt = list.filter((x) => x.done).length;
      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle(`📝 ${message.author.username}'s Study To-Do (${doneCnt}/${list.length} done)`)
        .setDescription(list.map((t, i) => `${t.done ? "✅" : "⬜"} **#${i + 1}** ${t.done ? `~~${t.task}~~` : t.task}`).join("\n"))
        .setFooter({ text: `${prefix}todo add <task> • ${prefix}todo done <#> • ${prefix}todo del <#> • ${prefix}todo clear` });
      return message.reply({ embeds: [embed] });
    }

    // ---- EXAM & DEADLINE COUNTDOWNS (%exam) ----
    if (cmd === "exam" || cmd === "exams" || cmd === "deadline") {
      const sub = (args[1] || "list").toLowerCase();
      if (sub === "add") {
        const dateStr = args[2];
        const name = args.slice(3).join(" ").trim();
        if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr || "") || !name) {
          return message.reply(`Usage: \`${prefix}exam add 2026-12-20 Final Calculus Exam\``);
        }
        db.prepare("INSERT INTO study_exams (guild_id, user_id, name, exam_date, created_at) VALUES (?, ?, ?, ?, ?)").run(
          message.guild.id, message.author.id, name.slice(0, 100), dateStr, Date.now(),
        );
        return message.reply(`📅 Added exam countdown: **${name}** on **${dateStr}**!`);
      }
      if (sub === "del" || sub === "remove") {
        const num = parseInt(args[2], 10);
        const list = db.prepare("SELECT * FROM study_exams WHERE guild_id = ? AND user_id = ? ORDER BY exam_date ASC").all(message.guild.id, message.author.id);
        const item = list[num - 1];
        if (!item) return message.reply(`❌ Exam #${args[2] || "?"} not found.`);
        db.prepare("DELETE FROM study_exams WHERE id = ?").run(item.id);
        return message.reply(`🗑️ Removed exam **${item.name}**.`);
      }
      const list = db.prepare("SELECT * FROM study_exams WHERE guild_id = ? AND user_id = ? ORDER BY exam_date ASC").all(message.guild.id, message.author.id);
      if (!list.length) {
        return message.reply(`📅 No exams tracked yet! Add one with \`${prefix}exam add YYYY-MM-DD <Exam Name>\`.`);
      }
      const nowDay = new Date(todayIsoDate()).getTime();
      const lines = list.map((ex, i) => {
        const diffDays = Math.ceil((new Date(ex.exam_date).getTime() - nowDay) / 86400000);
        const tag = diffDays < 0 ? "✅ Passed" : diffDays === 0 ? "🚨 TODAY!" : diffDays <= 3 ? `🔥 ${diffDays} day(s) left!` : `⏳ ${diffDays} days left`;
        return `**#${i + 1}** **${ex.name}** — \`${ex.exam_date}\` (${tag})`;
      });
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xf59e0b)
            .setTitle(`📅 ${message.author.username}'s Exam & Deadline Countdowns`)
            .setDescription(lines.join("\n"))
            .setFooter({ text: `${prefix}exam add YYYY-MM-DD <Name> • ${prefix}exam del <#>` }),
        ],
      });
    }

    // ---- PERSONAL FLASHCARDS & QUIZ (%flash) ----
    if (cmd === "flash" || cmd === "flashcard" || cmd === "flashcards") {
      const sub = (args[1] || "list").toLowerCase();
      if (sub === "add") {
        const rest = raw.slice(raw.toLowerCase().indexOf("add") + 3).trim();
        const [front, back] = rest.split("|").map((s) => (s || "").trim());
        if (!front || !back) {
          return message.reply(`Usage: \`${prefix}flash add What is Big-O of Binary Search? | O(log n)\``);
        }
        db.prepare("INSERT INTO study_flashcards (guild_id, user_id, front, back, mastered_count, created_at) VALUES (?, ?, ?, ?, 0, ?)").run(
          message.guild.id, message.author.id, front.slice(0, 240), back.slice(0, 400), Date.now(),
        );
        return message.reply(`🃏 Flashcard saved! Run \`${prefix}flash study\` to quiz yourself.`);
      }
      if (sub === "del" || sub === "remove") {
        const num = parseInt(args[2], 10);
        const cards = db.prepare("SELECT * FROM study_flashcards WHERE guild_id = ? AND user_id = ? ORDER BY id ASC").all(message.guild.id, message.author.id);
        const c = cards[num - 1];
        if (!c) return message.reply(`❌ Flashcard #${args[2] || "?"} not found.`);
        db.prepare("DELETE FROM study_flashcards WHERE id = ?").run(c.id);
        return message.reply(`🗑️ Deleted flashcard **#${num}**.`);
      }
      if (sub === "study" || sub === "quiz" || sub === "play") {
        const cards = db.prepare("SELECT * FROM study_flashcards WHERE guild_id = ? AND user_id = ? ORDER BY mastered_count ASC, id ASC").all(message.guild.id, message.author.id);
        if (!cards.length) {
          return message.reply(`🃏 You have no flashcards yet! Create one with \`${prefix}flash add Question | Answer\`.`);
        }
        const key = `${message.guild.id}:${message.author.id}`;
        flashQuizState.set(key, { cards, idx: 0, revealed: false });
        const cur = cards[0];
        const embed = new EmbedBuilder()
          .setColor(0x6366f1)
          .setTitle(`🃏 Flashcard 1 / ${cards.length}`)
          .addFields(
            { name: "❓ Question / Front", value: cur.front },
            { name: "💡 Answer / Back", value: "_Click **👀 Reveal Answer** below_" },
          )
          .setFooter({ text: `Card #${cur.id} • Mastered ${cur.mastered_count} time(s)` });
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`sflash:reveal:${message.author.id}`).setLabel("👀 Reveal Answer").setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId(`sflash:mastered:${message.author.id}`).setLabel("✅ Mastered").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`sflash:next:${message.author.id}`).setLabel("⏭ Next Card").setStyle(ButtonStyle.Secondary),
        );
        return message.reply({ embeds: [embed], components: [row] });
      }
      const cards = db.prepare("SELECT * FROM study_flashcards WHERE guild_id = ? AND user_id = ? ORDER BY id ASC").all(message.guild.id, message.author.id);
      if (!cards.length) {
        return message.reply(`🃏 No flashcards saved yet! Add one with \`${prefix}flash add Question | Answer\`.`);
      }
      const lines = cards.slice(0, 15).map((c, i) => `**#${i + 1}** ${c.front} *(mastered ${c.mastered_count}×)*`);
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x6366f1)
            .setTitle(`🃏 ${message.author.username}'s Flashcards (${cards.length})`)
            .setDescription(lines.join("\n"))
            .setFooter({ text: `Quiz yourself: ${prefix}flash study • Add: ${prefix}flash add Q | A` }),
        ],
      });
    }

    // ------------------------------------------------------------------------
    // MAIN %study COMMAND HUB
    // ------------------------------------------------------------------------
    if (cmd !== "study") return;
    const sub = (args[1] || "help").toLowerCase();

    if (sub === "help") {
      const embed = new EmbedBuilder()
        .setColor(0x38bdf8)
        .setTitle("📚 Study & Focus Hub — All Commands")
        .addFields(
          {
            name: "⏱️ Focus Timers, Role-Lock DND & Group Study (Everyone)",
            value:
              `\`${prefix}dnd [mins=45] [subject]\` / \`${prefix}study lock [mins] [subject]\` — **Focus DND Role-Lock** (temporarily removes your roles, adds \`[DND]\` tag + ping shield & restores roles automatically!)\n` +
              `\`${prefix}undnd\` / \`${prefix}unfocus\` / \`${prefix}study unlock\` — Exit Focus/DND Mode & restore all your roles anytime!\n` +
              `\`${prefix}pomo [work=25] [break=5] [subject]\` · \`${prefix}focus [mins] [subject]\` · \`${prefix}study stop|status|log\`\n` +
              `\`${prefix}study group <mins> <topic>\` — Joinable Group Focus Session`,
          },
          {
            name: "🏆 Leaderboards, Stats & Focus Forest (Everyone)",
            value:
              `\`${prefix}studylb [daily|weekly|monthly|all|streak]\` — Study Leaderboards\n` +
              `\`${prefix}study stats [@user]\` · \`${prefix}study subjects\` · \`${prefix}study history\`\n` +
              `\`${prefix}forest [@user]\` — View your Focus Forest trees\n` +
              `\`${prefix}goal <mins>\` · \`${prefix}checkin <goal>\` · \`${prefix}study tip\` · \`${prefix}study quote\``,
          },
          {
            name: "📝 Productivity Tools (Everyone)",
            value:
              `\`${prefix}todo add|list|done|del|clear\` — Personal Study Checklist\n` +
              `\`${prefix}exam add|list|del\` — Exam & Assignment Countdowns\n` +
              `\`${prefix}flash add|list|study|del\` — Interactive Flashcards Quiz`,
          },
          {
            name: "⚙️ Staff & Admin Controls (Mod / Admin / Whitelist)",
            value:
              `**Mod:** \`${prefix}study grant @user <mins>\` · \`${prefix}study restore @user\`\n` +
              `**Admin:** \`${prefix}study setupdnd\`, \`hidechannel #ch\`, \`showchannel #ch\`, \`setvc #vc\`, \`setlog #ch\`, \`setfocusrole @Role\`, \`addrank <hrs> @Role\`, \`config\`\n` +
              `**Whitelist (Sensitive):** \`${prefix}study reset <@user|all>\``,
          },
        )
        .setFooter({ text: `Check your access tier anytime with ${prefix}perms check` });
      return message.reply({ embeds: [embed] });
    }

    if (sub === "start" || sub === "strict" || sub === "lock" || sub === "dnd") {
      const mins = Math.max(5, Math.min(240, parseInt(args[2], 10) || 45));
      const subject = args.slice(3).join(" ") || "General Study";
      const useRoleLock = sub === "strict" || sub === "lock" || sub === "dnd";
      return startFocusSession(message, { minutes: mins, breakMinutes: 5, subject, isPomodoro: false, strict: useRoleLock, roleLock: useRoleLock });
    }

    if (sub === "unlock" || sub === "undnd" || sub === "unfocus") {
      return handleSelfUnlock(message);
    }

    if (sub === "stop" || sub === "end") {
      const key = `${message.guild.id}:${message.author.id}`;
      if (activeTimers.has(key)) {
        return finishTimer(key, false, (payload) => message.reply(payload));
      }
      if (getRoleLock(message.guild.id, message.author.id)) {
        return handleSelfUnlock(message);
      }
      return message.reply("ℹ️ You don't have an active focus timer or DND role lock right now.");
    }

    if (sub === "restore") {
      if (!(await perms.requireTierMessage(message, "mod", "restore a member's study-locked roles"))) return;
      const target = message.mentions.users.first();
      if (!target) return message.reply(`Usage: \`${prefix}study restore @user\``);
      const key = `${message.guild.id}:${target.id}`;
      if (activeTimers.has(key)) {
        await finishTimer(key, false);
        return message.reply(`✅ Ended ${target}'s active Focus/DND timer and restored their roles.`);
      }
      const rr = await restoreMemberRolesFromStudy(message.guild, target.id, { reason: `Restored by ${message.author.tag}` });
      return message.reply(
        rr.found
          ? `✅ Restored **${rr.restoredCount}** saved role(s) for ${target}.`
          : `ℹ️ ${target} does not have any saved Focus/DND locked roles.`,
      );
    }

    if (sub === "status") {
      const key = `${message.guild.id}:${message.author.id}`;
      const t = activeTimers.get(key);
      const vc = activeVcSessions.get(key);
      const lines = [];
      if (t) {
        const worked = Math.round((t.elapsedMs + (t.paused ? 0 : Date.now() - t.segmentStartedAt)) / 60000);
        lines.push(`⏱️ **Active Timer:** **${t.subject}** (${t.paused ? "⏸ Paused" : `Ends <t:${Math.floor(t.endsAt / 1000)}:R>`} · ${fmtMins(worked)}/${fmtMins(t.targetMinutes)})`);
      }
      if (vc) {
        const vcMins = Math.floor((Date.now() - vc.startedAt) / 60000);
        lines.push(`🎙️ **Study VC Tracker:** Active in <#${vc.channelId}> (**${fmtMins(vcMins)}** so far this session)`);
      }
      if (!lines.length) {
        return message.reply(`😴 No active focus session right now. Start one with \`${prefix}pomo 25 5 Math\` or join a Study VC!`);
      }
      return message.reply(lines.join("\n"));
    }

    if (sub === "log") {
      const mins = parseInt(args[2], 10);
      if (Number.isNaN(mins) || mins < 1 || mins > 180) {
        return message.reply(`Usage: \`${prefix}study log <1-180 mins> [subject]\``);
      }
      const row = ensureUser(message.guild.id, message.author);
      if (Date.now() - (row.last_manual_log_at || 0) < 10 * 60 * 1000 && !perms.isMod(message.member, message.author.id, message.guild)) {
        return message.reply("⏳ Wait 10 minutes between manual study logs (or use `%pomo` / `%focus` timer!).");
      }
      const subject = args.slice(3).join(" ") || "Offline Study";
      db.prepare("UPDATE study_users SET last_manual_log_at = ? WHERE guild_id = ? AND user_id = ?").run(Date.now(), message.guild.id, message.author.id);
      const res = await recordStudySession({
        guild: message.guild,
        user: message.author,
        minutes: mins,
        subject,
        source: "manual-log",
      });
      return message.reply(
        `✅ Logged **${fmtMins(res.minutes)}** of **${res.subject}**!\n` +
        `📅 Today: **${fmtMins(res.todayMins)} / ${fmtMins(res.userRow.daily_goal_mins)}** · 🔥 Streak: **${res.userRow.current_streak}d**`,
      );
    }

    if (sub === "lb" || sub === "leaderboard" || sub === "top") {
      return sendStudyLeaderboard(message, (args[2] || "all").toLowerCase());
    }

    if (sub === "stats" || sub === "profile") {
      const target = message.mentions.users.first() || message.author;
      const row = ensureUser(message.guild.id, target);
      const todayM = getTodayMinutes(message.guild.id, target.id);
      const weekM = getRangeMinutes(message.guild.id, target.id, 7);
      const monthM = getRangeMinutes(message.guild.id, target.id, 30);
      const rankRow = db
        .prepare("SELECT COUNT(*) + 1 AS rk FROM study_users WHERE guild_id = ? AND total_minutes > ?")
        .get(message.guild.id, row.total_minutes);
      const topSubjects = db
        .prepare("SELECT subject, SUM(minutes) AS total FROM study_sessions WHERE guild_id = ? AND user_id = ? GROUP BY subject ORDER BY total DESC LIMIT 4")
        .all(message.guild.id, target.id);
      const titleInfo = getStudyTitle(row.total_minutes);

      const embed = new EmbedBuilder()
        .setColor(titleInfo.color)
        .setAuthor({ name: `${target.username} — Study Profile (Rank #${rankRow?.rk || 1})`, iconURL: target.displayAvatarURL() })
        .addFields(
          { name: "🏅 Focus Rank", value: titleInfo.title, inline: true },
          { name: "🔥 Streak", value: `**${row.current_streak}d** (Best: ${row.best_streak}d)`, inline: true },
          { name: "🌳 Focus Forest", value: `**${row.trees_grown}** tree(s)`, inline: true },
          { name: "📅 Today's Goal", value: `**${fmtMins(todayM)} / ${fmtMins(row.daily_goal_mins)}**\n\`${progressBar(todayM, row.daily_goal_mins, 14)}\`` },
          { name: "📊 Time Studied", value: `Week: **${fmtMins(weekM)}** · Month: **${fmtMins(monthM)}** · All-Time: **${fmtMins(row.total_minutes)}**` },
          { name: "🍅 Sessions", value: `**${row.sessions_count}** total · **${row.pomodoros_count}** Pomodoros`, inline: true },
          {
            name: "📚 Top Subjects",
            value: topSubjects.length ? topSubjects.map((s) => `• **${s.subject}**: ${fmtMins(s.total)}`).join("\n") : "_No sessions yet_",
          },
        )
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    if (sub === "forest") {
      return sendForest(message, message.mentions.users.first() || message.author);
    }

    if (sub === "subjects") {
      const rows = db
        .prepare("SELECT subject, SUM(minutes) AS total, COUNT(*) AS cnt FROM study_sessions WHERE guild_id = ? AND user_id = ? GROUP BY subject ORDER BY total DESC LIMIT 10")
        .all(message.guild.id, message.author.id);
      if (!rows.length) return message.reply("📭 No subjects studied yet. Start with `%pomo 25 5 Physics`!");
      const maxM = rows[0].total || 1;
      const lines = rows.map((r) => `**${r.subject}** — ${fmtMins(r.total)} (${r.cnt}×)\n\`${progressBar(r.total, maxM, 12)}\``);
      return message.reply({
        embeds: [new EmbedBuilder().setColor(0xa855f7).setTitle(`📚 ${message.author.username}'s Subject Breakdown`).setDescription(lines.join("\n"))],
      });
    }

    if (sub === "history") {
      const rows = db
        .prepare("SELECT * FROM study_sessions WHERE guild_id = ? AND user_id = ? ORDER BY created_at DESC LIMIT 10")
        .all(message.guild.id, message.author.id);
      if (!rows.length) return message.reply("📭 No study sessions logged yet.");
      const lines = rows.map(
        (r) => `• **${fmtMins(r.minutes)}** — **${r.subject}** (\`${r.source}\`) · <t:${Math.floor(r.created_at / 1000)}:R>`,
      );
      return message.reply({
        embeds: [new EmbedBuilder().setColor(0x38bdf8).setTitle(`📜 Recent Study History`).setDescription(lines.join("\n"))],
      });
    }

    if (sub === "goal") {
      return handleGoalCommand(message, args.slice(2));
    }

    if (sub === "quote") {
      return message.reply(`💡 **Focus Quote:** ${STUDY_QUOTES[Math.floor(Math.random() * STUDY_QUOTES.length)]}`);
    }

    if (sub === "tip") {
      return message.reply(`🧠 **Study Technique:** ${STUDY_TIPS[Math.floor(Math.random() * STUDY_TIPS.length)]}`);
    }

    if (sub === "checkin") {
      const text = args.slice(2).join(" ");
      if (!text) return message.reply(`Usage: \`${prefix}study checkin Revise biology notes\``);
      const sent = await message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setAuthor({ name: `${message.author.username} checked in!`, iconURL: message.author.displayAvatarURL() })
            .setDescription(`🎯 **Session Goal:** ${text.slice(0, 300)}`)
            .setTimestamp(),
        ],
      });
      sent.react("🔥").catch(() => { });
      return;
    }

    if (sub === "group") {
      const mins = Math.max(10, Math.min(180, parseInt(args[2], 10) || 45));
      const topic = args.slice(3).join(" ") || "Group Deep Work";
      const grpId = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
      activeGroupSessions.set(grpId, {
        guildId: message.guild.id,
        channelId: message.channel.id,
        hostId: message.author.id,
        topic: topic.slice(0, 80),
        minutes: mins,
        participants: new Set([message.author.id]),
        started: false,
        timeout: null,
      });

      const embed = new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle(`👥 Group Focus Lobby — ${topic.slice(0, 80)}`)
        .setDescription(
          `**Host:** ${message.author} · **Length:** ${fmtMins(mins)}\n` +
          `**Joined (1):** ${message.author}\n\nClick **📚 Join** below! Host clicks **▶ Start Now** when everyone is ready.`,
        );
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`sgrp_:join:${grpId}`).setLabel("📚 Join Session").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`sgrp_:leave:${grpId}`).setLabel("🚪 Leave").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`sgrp_:start:${grpId}`).setLabel("▶ Start Now").setStyle(ButtonStyle.Success),
      );
      return message.reply({ embeds: [embed], components: [row] });
    }

    if (sub === "vcs") {
      const cfg = getConfig(message.guild.id);
      if (!cfg.studyVcs.length) return message.reply("🎙️ No Study Voice Channels set yet. Admins can add one with `%study setvc #Study-VC`.");
      return message.reply(`🎙️ **Auto-Tracking Study Voice Channels:**\n` + cfg.studyVcs.map((id) => `• <#${id}>`).join("\n"));
    }

    if (sub === "ranks") {
      const list = db.prepare("SELECT * FROM study_rank_roles WHERE guild_id = ? ORDER BY hours ASC").all(message.guild.id);
      if (!list.length) return message.reply("🏅 No study milestone roles configured yet. Admins can add with `%study addrank 10 @Scholar`.");
      return message.reply(`🏅 **Study Hour Milestone Roles:**\n` + list.map((r) => `• **${r.hours}h** studied ➔ <@&${r.role_id}>`).join("\n"));
    }

    // ---- MOD TIER: GRANT BONUS STUDY MINUTES ----
    if (sub === "grant") {
      if (!(await perms.requireTierMessage(message, "mod", "grant study minutes"))) return;
      const target = message.mentions.users.first();
      const mins = parseInt(args[3], 10);
      const subject = args.slice(4).join(" ") || "Staff Bonus";
      if (!target || target.bot || Number.isNaN(mins) || mins < 1 || mins > 360) {
        return message.reply(`Usage: \`${prefix}study grant @user <1-360 mins> [reason/subject]\``);
      }
      const res = await recordStudySession({
        guild: message.guild,
        user: target,
        minutes: mins,
        subject,
        source: "staff-grant",
      });
      return message.reply(`✅ Granted **+${fmtMins(res.minutes)}** to ${target} (**${subject}**). New total: **${fmtMins(res.userRow.total_minutes)}**.`);
    }

    // ---- ADMIN TIER: SERVER STUDY CONFIG + DND CHANNEL SETUP ----
    if (["setupdnd", "hidechannel", "showchannel", "setvc", "removevc", "setlog", "setfocusrole", "addrank", "removerank", "config"].includes(sub)) {
      if (!(await perms.requireTierMessage(message, "admin", "configure server study settings"))) return;

      if (sub === "setupdnd") {
        let role = message.guild.roles.cache.find((r) => r.name.toLowerCase().includes("focusing (dnd)"));
        if (!role) {
          role = await message.guild.roles
            .create({
              name: "📚 Focusing (DND)",
              color: 0xef4444,
              hoist: true,
              reason: "Study Focus / DND Mode role created via %study setupdnd",
            })
            .catch(() => null);
        }
        if (!role) return message.reply("❌ Missing **Manage Roles** permission to create the Focusing (DND) role.");
        saveConfig(message.guild.id, { focusRoleId: role.id });
        return message.reply(
          `✅ **DND Study Mode Ready!**\n` +
          `• Focus Role: ${role}\n` +
          `• Use \`${prefix}study hidechannel #gaming #memes\` to hide distracting channels while students are in \`${prefix}dnd\` mode!\n` +
          `• Students start anytime with \`${prefix}dnd 45 Math\` and can exit anytime with \`${prefix}undnd\` or the DM button!`,
        );
      }

      if (sub === "hidechannel" || sub === "showchannel") {
        const cfg = getConfig(message.guild.id);
        if (!cfg.focusRoleId) {
          return message.reply(`⚠️ Run \`${prefix}study setupdnd\` (or \`${prefix}study setfocusrole @Role\`) first!`);
        }
        const channels = [...message.mentions.channels.values()];
        if (!channels.length) return message.reply(`Usage: \`${prefix}study ${sub} #channel1 [#channel2 ...]\``);
        const updated = [];
        for (const ch of channels) {
          const ok = await ch.permissionOverwrites
            .edit(cfg.focusRoleId, { ViewChannel: sub === "hidechannel" ? false : null })
            .then(() => true)
            .catch(() => false);
          if (ok) updated.push(`<#${ch.id}>`);
        }
        return message.reply(
          sub === "hidechannel"
            ? `🔕 Hidden ${updated.join(", ")} from <@&${cfg.focusRoleId}> during Focus/DND Mode!`
            : `👁️ Restored visibility of ${updated.join(", ")} for <@&${cfg.focusRoleId}>.`,
        );
      }

      if (sub === "setvc" || sub === "removevc") {
        const ch = message.mentions.channels.first() || message.guild.channels.cache.get((args[2] || "").replace(/\D/g, "")) || message.member.voice?.channel;
        if (!ch || (ch.type !== ChannelType.GuildVoice && ch.type !== ChannelType.GuildStageVoice)) {
          return message.reply(`Usage: \`${prefix}study ${sub} <#VoiceChannel|channelId>\` (or join the VC first)`);
        }
        const cfg = getConfig(message.guild.id);
        const set = new Set(cfg.studyVcs);
        if (sub === "setvc") set.add(ch.id);
        else set.delete(ch.id);
        saveConfig(message.guild.id, { studyVcs: Array.from(set) });
        return message.reply(sub === "setvc" ? `✅ <#${ch.id}> is now an **Auto-Tracking Study VC**!` : `🗑️ Removed <#${ch.id}> from Study VCs.`);
      }

      if (sub === "setlog") {
        const ch = message.mentions.channels.first();
        if (!ch) return message.reply(`Usage: \`${prefix}study setlog #study-logs\``);
        saveConfig(message.guild.id, { logChannelId: ch.id });
        return message.reply(`✅ Study completion logs will be posted in ${ch}.`);
      }

      if (sub === "setfocusrole") {
        const role = message.mentions.roles.first();
        if (!role) return message.reply(`Usage: \`${prefix}study setfocusrole @Studying\``);
        saveConfig(message.guild.id, { focusRoleId: role.id });
        return message.reply(`✅ Strict Focus Mode will auto-assign ${role} while users focus.`);
      }

      if (sub === "addrank") {
        const hrs = parseInt(args[2], 10);
        const role = message.mentions.roles.first();
        if (Number.isNaN(hrs) || hrs < 1 || hrs > 5000 || !role) {
          return message.reply(`Usage: \`${prefix}study addrank <hours> <@role>\``);
        }
        db.prepare(
          `INSERT INTO study_rank_roles (guild_id, hours, role_id) VALUES (?, ?, ?)
           ON CONFLICT(guild_id, hours) DO UPDATE SET role_id = excluded.role_id`,
        ).run(message.guild.id, hrs, role.id);
        return message.reply(`🏅 Members who reach **${hrs} hours** of study will automatically earn ${role}!`);
      }

      if (sub === "removerank") {
        const hrs = parseInt(args[2], 10);
        if (Number.isNaN(hrs)) return message.reply(`Usage: \`${prefix}study removerank <hours>\``);
        db.prepare("DELETE FROM study_rank_roles WHERE guild_id = ? AND hours = ?").run(message.guild.id, hrs);
        return message.reply(`🗑️ Removed study rank role for **${hrs}h**.`);
      }

      const cfg = getConfig(message.guild.id);
      const ranks = db.prepare("SELECT * FROM study_rank_roles WHERE guild_id = ? ORDER BY hours ASC").all(message.guild.id);
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle(`⚙️ ${message.guild.name} — Study Bot Config`)
            .addFields(
              { name: "🎙️ Study VCs", value: cfg.studyVcs.length ? cfg.studyVcs.map((id) => `<#${id}>`).join(", ") : "_None_" },
              { name: "📋 Log Channel", value: cfg.logChannelId ? `<#${cfg.logChannelId}>` : "_Not set_", inline: true },
              { name: "🔕 Strict Focus Role", value: cfg.focusRoleId ? `<@&${cfg.focusRoleId}>` : "_Not set_", inline: true },
              { name: "🏅 Milestone Roles", value: ranks.length ? ranks.map((r) => `**${r.hours}h** ➔ <@&${r.role_id}>`).join("\n") : "_None_" },
            ),
        ],
      });
    }

    // ---- WHITELIST TIER (SENSITIVE): RESET STUDY LEADERBOARD / USER STATS ----
    if (sub === "reset") {
      if (!(await perms.requireTierMessage(message, "whitelist", "reset study leaderboard data"))) return;
      const target = message.mentions.users.first();
      const targetArg = (args[2] || "").toLowerCase();
      if (targetArg === "all") {
        db.prepare("DELETE FROM study_users WHERE guild_id = ?").run(message.guild.id);
        db.prepare("DELETE FROM study_sessions WHERE guild_id = ?").run(message.guild.id);
        return message.reply("🗑️ **Full Server Study Leaderboard Reset** completed by whitelisted staff.");
      }
      if (target) {
        db.prepare("DELETE FROM study_users WHERE guild_id = ? AND user_id = ?").run(message.guild.id, target.id);
        db.prepare("DELETE FROM study_sessions WHERE guild_id = ? AND user_id = ?").run(message.guild.id, target.id);
        return message.reply(`🗑️ Reset all study stats for ${target}.`);
      }
      return message.reply(`Usage: \`${prefix}study reset @user\` or \`${prefix}study reset all\``);
    }

    return message.reply(`❓ Unknown study command. Run \`${prefix}study help\` to see all Study & Focus features!`);
  });

  async function handleSelfUnlock(message) {
    const key = `${message.guild.id}:${message.author.id}`;
    if (activeTimers.has(key)) {
      return finishTimer(key, false, (payload) => message.reply(payload));
    }
    const rr = await restoreMemberRolesFromStudy(message.guild, message.author.id, { reason: "Self-exited Focus/DND Mode" });
    if (!rr.found) {
      return message.reply("ℹ️ You are not currently in Focus / DND Mode.");
    }
    return message.reply(`🔓 **Focus / DND Mode Removed!** Restored **${rr.restoredCount}** saved role(s) and reset your nickname.`);
  }

  async function startFocusSession(message, { minutes, breakMinutes, subject, isPomodoro, strict, roleLock = false }) {
    const key = `${message.guild.id}:${message.author.id}`;
    if (activeTimers.has(key)) {
      return message.reply(`⏱️ You already have an active focus timer! Check \`${prefix}study status\` or end it with \`${prefix}undnd\` / \`${prefix}study stop\`.`);
    }

    const cleanSubj = String(subject || "General Study").trim().slice(0, 50) || "General Study";
    const useRoleLock = Boolean(roleLock || strict);
    const state = {
      guildId: message.guild.id,
      channelId: message.channel.id,
      userId: message.author.id,
      username: message.author.username,
      subject: cleanSubj,
      targetMinutes: minutes,
      breakMinutes,
      isPomodoro,
      strict: useRoleLock,
      roleLocked: useRoleLock,
      paused: false,
      elapsedMs: 0,
      segmentStartedAt: Date.now(),
      endsAt: Date.now() + minutes * 60 * 1000,
      timeout: null,
    };
    activeTimers.set(key, state);
    scheduleTimerTimeout(key);

    let roleMsg = "";
    if (useRoleLock) {
      const lockRes = await lockMemberRolesForStudy(message.guild, message.member, {
        minutes,
        subject: cleanSubj,
        channelId: message.channel.id,
      });
      roleMsg =
        `\n🔕 **Focus / DND Role-Lock ON:** Temporarily stored & removed **${lockRes.removedCount}** role(s)` +
        (lockRes.focusRoleAdded ? " + assigned Focus Role" : "") +
        (lockRes.nickChanged ? " + tagged `[DND]` nickname" : "") +
        `\n🛡️ **DND Ping Shield Active** — anyone who pings you gets notified you're focusing.\n` +
        `🔓 **Self-Unlock Anytime:** Click the button below (or in your DM), or type \`${prefix}undnd\`!\n` +
        `🔴 *Tip: Set your Discord status dot to **Do Not Disturb** to mute desktop/phone alerts too.*`;
    }

    const embed = new EmbedBuilder()
      .setColor(useRoleLock ? 0xef4444 : 0x38bdf8)
      .setTitle(`${isPomodoro ? "🍅 Pomodoro Started" : useRoleLock ? "🔕 Focus / DND Role-Lock Active" : "⏱️ Focus Session Started"} — ${cleanSubj}`)
      .setDescription(
        `**Student:** ${message.author}\n` +
        `**Duration:** **${fmtMins(minutes)}**${breakMinutes > 0 ? ` (+ ${breakMinutes}m break)` : ""}\n` +
        `**Finishes:** <t:${Math.floor(state.endsAt / 1000)}:R>` +
        roleMsg +
        `\n\n_${STUDY_QUOTES[Math.floor(Math.random() * STUDY_QUOTES.length)]}_`,
      )
      .setFooter({ text: "Use the buttons below (or %undnd) anytime to pause, extend +10m, or exit & restore roles!" });

    return message.reply({ embeds: [embed], components: [buildTimerControls(message.author.id, false, useRoleLock, message.guild.id)] });
  }

  async function sendStudyLeaderboard(message, mode = "all") {
    const guildId = message.guild.id;
    let rows = [];
    let title = "";

    if (mode === "daily" || mode === "today") {
      title = `📅 Daily Study Leaderboard (${todayIsoDate()})`;
      rows = db
        .prepare(
          `SELECT s.user_id, SUM(s.minutes) AS score, COALESCE(u.current_streak, 0) AS streak, COUNT(*) AS sessions
           FROM study_sessions s
           LEFT JOIN study_users u ON u.guild_id = s.guild_id AND u.user_id = s.user_id
           WHERE s.guild_id = ? AND s.study_date = ?
           GROUP BY s.user_id ORDER BY score DESC LIMIT 15`,
        )
        .all(guildId, todayIsoDate());
    } else if (mode === "weekly" || mode === "week") {
      title = "📆 Weekly Study Leaderboard (Last 7 Days)";
      rows = db
        .prepare(
          `SELECT s.user_id, SUM(s.minutes) AS score, COALESCE(u.current_streak, 0) AS streak, COUNT(*) AS sessions
           FROM study_sessions s
           LEFT JOIN study_users u ON u.guild_id = s.guild_id AND u.user_id = s.user_id
           WHERE s.guild_id = ? AND s.created_at >= ?
           GROUP BY s.user_id ORDER BY score DESC LIMIT 15`,
        )
        .all(guildId, Date.now() - 7 * 86400000);
    } else if (mode === "monthly" || mode === "month") {
      title = "🗓️ Monthly Study Leaderboard (Last 30 Days)";
      rows = db
        .prepare(
          `SELECT s.user_id, SUM(s.minutes) AS score, COALESCE(u.current_streak, 0) AS streak, COUNT(*) AS sessions
           FROM study_sessions s
           LEFT JOIN study_users u ON u.guild_id = s.guild_id AND u.user_id = s.user_id
           WHERE s.guild_id = ? AND s.created_at >= ?
           GROUP BY s.user_id ORDER BY score DESC LIMIT 15`,
        )
        .all(guildId, Date.now() - 30 * 86400000);
    } else if (mode === "streak" || mode === "streaks") {
      title = "🔥 Study Streak Leaderboard";
      rows = db
        .prepare(
          `SELECT user_id, current_streak AS score, total_minutes, best_streak
           FROM study_users WHERE guild_id = ? AND current_streak > 0
           ORDER BY current_streak DESC, total_minutes DESC LIMIT 15`,
        )
        .all(guildId);
    } else {
      title = "🏆 All-Time Study Leaderboard";
      rows = db
        .prepare(
          `SELECT user_id, total_minutes AS score, current_streak AS streak, trees_grown
           FROM study_users WHERE guild_id = ? AND total_minutes > 0
           ORDER BY total_minutes DESC LIMIT 15`,
        )
        .all(guildId);
    }

    if (!rows.length) {
      return message.reply(`📭 No study time recorded for **${mode}** yet! Start studying with \`${prefix}pomo 25 5 Math\`.`);
    }

    const medals = ["🥇", "🥈", "🥉"];
    const lines = rows.slice(0, 10).map((r, i) => {
      const badge = medals[i] || `**#${i + 1}**`;
      if (mode === "streak" || mode === "streaks") {
        return `${badge} <@${r.user_id}> — 🔥 **${r.score}d streak** (Best: ${r.best_streak}d · Total: ${fmtMins(r.total_minutes)})`;
      }
      return `${badge} <@${r.user_id}> — ⏱️ **${fmtMins(r.score)}** · 🔥 ${r.streak || 0}d`;
    });

    const myIdx = rows.findIndex((r) => r.user_id === message.author.id);
    const footerExtra = myIdx >= 0 ? `Your Rank: #${myIdx + 1}` : `Log study time with ${prefix}pomo or ${prefix}focus`;

    return channelRouter.sendRoutedEmbed(message, "study", {
      embeds: [
        new EmbedBuilder()
          .setColor(0xfacc15)
          .setTitle(`${title} — ${message.guild.name}`)
          .setDescription(lines.join("\n"))
          .setFooter({ text: `Modes: daily | weekly | monthly | all | streak • ${footerExtra}` })
          .setTimestamp(),
      ],
    });
  }

  function handleGoalCommand(message, rest) {
    const mins = parseInt(rest[0], 10);
    const row = ensureUser(message.guild.id, message.author);
    if (Number.isNaN(mins) || mins < 15 || mins > 720) {
      const todayM = getTodayMinutes(message.guild.id, message.author.id);
      return message.reply(
        `🎯 Your current daily study goal is **${fmtMins(row.daily_goal_mins)}** (Today: **${fmtMins(todayM)}** — \`${progressBar(todayM, row.daily_goal_mins, 12)}\`).\n` +
        `Change it with \`${prefix}goal <15-720 minutes>\` (e.g. \`${prefix}goal 120\`).`,
      );
    }
    db.prepare("UPDATE study_users SET daily_goal_mins = ? WHERE guild_id = ? AND user_id = ?").run(mins, message.guild.id, message.author.id);
    return message.reply(`🎯 Updated your daily study goal to **${fmtMins(mins)}** per day! Let's crush it!`);
  }

  function sendForest(message, target) {
    const row = ensureUser(message.guild.id, target);
    const count = row.trees_grown || 0;
    const icons = [];
    for (let i = 0; i < Math.min(40, count); i++) {
      icons.push(i % 10 === 9 ? "🌸" : i % 4 === 0 ? "🌲" : "🌳");
    }
    const plot = icons.length ? icons.join(" ") + (count > 40 ? ` **+${count - 40} more!**` : "") : "🌱 _(Complete a 15m+ focus session to plant your first tree!)_";
    return message.reply({
      embeds: [
        new EmbedBuilder()
          .setColor(0x22c55e)
          .setTitle(`🌲 ${target.username}'s Focus Forest (${count} Trees)`)
          .setDescription(`${plot}\n\n⏱️ Total Focused: **${fmtMins(row.total_minutes)}** · 🔥 Streak: **${row.current_streak}d**`)
          .setFooter({ text: "Every 15m+ focus session plants a new tree in your forest!" }),
      ],
    });
  }

  return {
    getConfig,
    saveConfig,
    recordStudySession,
    lockMemberRolesForStudy,
    restoreMemberRolesFromStudy,
    getRoleLock,
    db,
  };
}

module.exports = { initStudyModule };
