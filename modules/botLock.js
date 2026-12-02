// ============================================================================
// SHARED MULTI-BOT SERVER LOCK MANAGER (Cross-Process SQLite + PM2 Restart Safe)
// Prevents two Discord bots from running conflicting work in the same server
// at the same time, and automatically releases / clears stale locks when PM2
// restarts any bot process.
// ============================================================================

const path = require("path");
const Database = require("better-sqlite3");

const LOCK_DB_PATH = path.join(__dirname, "..", "bot_locks.db");

let lockDb = null;
const registeredBots = new Set();
let hooksInstalled = false;

function getDb() {
  if (lockDb) return lockDb;
  lockDb = new Database(LOCK_DB_PATH);
  lockDb.pragma("journal_mode = WAL");
  lockDb.pragma("busy_timeout = 5000");
  lockDb.exec(`
    CREATE TABLE IF NOT EXISTS server_locks (
      guild_id TEXT NOT NULL,
      scope TEXT NOT NULL,
      bot_name TEXT NOT NULL,
      pid INTEGER NOT NULL,
      task_name TEXT NOT NULL,
      started_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, scope)
    );
    CREATE INDEX IF NOT EXISTS idx_locks_pid ON server_locks (pid);
    CREATE INDEX IF NOT EXISTS idx_locks_bot ON server_locks (bot_name);
  `);
  return lockDb;
}

function isPidAlive(pid) {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false;
  if (pid === process.pid) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    // EPERM means the process exists under another user; ESRCH means it is gone
    return err && err.code === "EPERM";
  }
}

/**
 * Remove expired locks and any locks belonging to dead/restarted PM2 PIDs.
 */
function cleanupStaleLocks() {
  const db = getDb();
  const now = Date.now();
  const rows = db.prepare("SELECT guild_id, scope, pid, expires_at FROM server_locks").all();
  const del = db.prepare("DELETE FROM server_locks WHERE guild_id = ? AND scope = ?");
  let removed = 0;

  for (const row of rows) {
    if (now >= row.expires_at || !isPidAlive(row.pid)) {
      del.run(row.guild_id, row.scope);
      removed++;
    }
  }
  return removed;
}

/**
 * Release every lock owned by this process PID (called automatically on PM2 restart/exit).
 */
function releaseAllForCurrentProcess() {
  try {
    const db = getDb();
    const res = db.prepare("DELETE FROM server_locks WHERE pid = ?").run(process.pid);
    return res.changes || 0;
  } catch {
    return 0;
  }
}

/**
 * Release stale locks from previous PM2 instances of the same bot name on startup.
 */
function releaseStaleForBot(botName) {
  try {
    const db = getDb();
    const res = db
      .prepare("DELETE FROM server_locks WHERE bot_name = ? AND pid != ?")
      .run(String(botName), process.pid);
    return res.changes || 0;
  } catch {
    return 0;
  }
}

/**
 * Register a bot process with the lock manager.
 * - Clears stale locks left by earlier PM2 runs of this bot
 * - Installs exit cleanup hooks so PM2 restarts never leave dead locks behind
 */
function registerBotProcess(botName, { installExitHooks = true } = {}) {
  const cleanName = String(botName || path.basename(process.argv[1] || "bot"));
  registeredBots.add(cleanName);
  const clearedStale = cleanupStaleLocks();
  const clearedOldBot = releaseStaleForBot(cleanName);

  if (clearedStale > 0 || clearedOldBot > 0) {
    console.log(
      `🔓 [BotLock:${cleanName}] Cleared ${clearedStale + clearedOldBot} stale lock(s) after PM2 restart.`,
    );
  }

  if (installExitHooks && !hooksInstalled) {
    hooksInstalled = true;
    process.on("exit", () => {
      releaseAllForCurrentProcess();
    });
    // Only attach SIGINT/SIGTERM if the script didn't already bind its own shutdown handler
    if (process.listenerCount("SIGINT") === 0) {
      process.on("SIGINT", () => {
        releaseAllForCurrentProcess();
        process.exit(0);
      });
    }
    if (process.listenerCount("SIGTERM") === 0) {
      process.on("SIGTERM", () => {
        releaseAllForCurrentProcess();
        process.exit(0);
      });
    }
  }
}

/**
 * Check if a guild/scope is currently locked by another active bot.
 * Global locks ("global") block EVERY scope in that guild.
 */
function checkConflict(guildId, scope = "global", botName = "") {
  cleanupStaleLocks();
  const db = getDb();
  const rows = db
    .prepare("SELECT * FROM server_locks WHERE guild_id = ?")
    .all(String(guildId));

  for (const row of rows) {
    // Allow re-entrancy by the exact same bot + PID on the same scope
    if (row.pid === process.pid && row.bot_name === botName && row.scope === scope) {
      continue;
    }
    // A "global" lock blocks every scope; acquiring "global" is blocked by ANY active lock
    if (row.scope === "global" || scope === "global" || row.scope === scope) {
      return row;
    }
  }
  return null;
}

/**
 * Atomically acquire a lock for (guildId, scope).
 * Returns { ok: true, release() } or { ok: false, holder: row, message }.
 */
function acquireServerLock({
  guildId,
  scope = "global",
  botName = "bot",
  taskName = "Running task",
  ttlMs = 60_000,
}) {
  const db = getDb();
  const now = Date.now();
  const safeTtl = Math.max(5_000, Math.min(6 * 60 * 60 * 1000, Number(ttlMs) || 60_000));
  const gid = String(guildId);
  const sc = String(scope);
  const bn = String(botName);

  const tx = db.transaction(() => {
    const conflict = checkConflict(gid, sc, bn);
    if (conflict) {
      return { ok: false, holder: conflict };
    }
    db.prepare(
      `INSERT OR REPLACE INTO server_locks
       (guild_id, scope, bot_name, pid, task_name, started_at, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(gid, sc, bn, process.pid, String(taskName).slice(0, 140), now, now + safeTtl);
    return { ok: true };
  });

  const result = tx();
  if (!result.ok) {
    const h = result.holder;
    const secLeft = Math.max(1, Math.ceil((h.expires_at - Date.now()) / 1000));
    return {
      ok: false,
      holder: h,
      message: `🔒 **${h.bot_name}** is already busy in this server (\`${h.task_name}\`, scope: \`${h.scope}\`, auto-expires in ${secLeft}s). Wait for it to finish or run \`%botlock clear\`.`,
    };
  }

  return {
    ok: true,
    release: () => releaseServerLock(gid, sc, bn),
    refresh: (extraTtlMs = safeTtl) => refreshServerLock(gid, sc, bn, extraTtlMs),
  };
}

function refreshServerLock(guildId, scope, botName, ttlMs = 60_000) {
  try {
    const db = getDb();
    db.prepare(
      "UPDATE server_locks SET expires_at = ? WHERE guild_id = ? AND scope = ? AND bot_name = ? AND pid = ?",
    ).run(Date.now() + ttlMs, String(guildId), String(scope), String(botName), process.pid);
  } catch { }
}

function releaseServerLock(guildId, scope, botName = null) {
  try {
    const db = getDb();
    if (botName) {
      return (
        db
          .prepare("DELETE FROM server_locks WHERE guild_id = ? AND scope = ? AND bot_name = ?")
          .run(String(guildId), String(scope), String(botName)).changes || 0
      );
    }
    return (
      db
        .prepare("DELETE FROM server_locks WHERE guild_id = ? AND scope = ?")
        .run(String(guildId), String(scope)).changes || 0
    );
  } catch {
    return 0;
  }
}

function forceClearGuildLocks(guildId) {
  const db = getDb();
  return db.prepare("DELETE FROM server_locks WHERE guild_id = ?").run(String(guildId)).changes || 0;
}

function listGuildLocks(guildId) {
  cleanupStaleLocks();
  const db = getDb();
  return db
    .prepare("SELECT * FROM server_locks WHERE guild_id = ? ORDER BY started_at ASC")
    .all(String(guildId));
}

function listAllLocks() {
  cleanupStaleLocks();
  const db = getDb();
  return db.prepare("SELECT * FROM server_locks ORDER BY started_at ASC").all();
}

/**
 * Convenience wrapper: acquires a lock, executes fn(), and ALWAYS releases the lock in finally.
 */
async function withServerLock(opts, fn) {
  const lock = acquireServerLock(opts);
  if (!lock.ok) {
    return { locked: true, message: lock.message, holder: lock.holder };
  }
  try {
    const value = await fn(lock);
    return { locked: false, value };
  } finally {
    lock.release();
  }
}

/**
 * Universal per-client Multi-Bot Server Lock Guard.
 * Attach to ANY discord.js Client so that:
 *   1. Stale locks from previous PM2 restarts are auto-cleared on boot & exit.
 *   2. Any guild-scoped event (messageCreate, interactionCreate, voiceStateUpdate,
 *      guildMemberAdd, guildMemberRemove, presenceUpdate) is automatically blocked
 *      if another bot currently holds a conflicting lock in that server.
 *   3. Commands / interactions cleanly acquire a short-lived scoped lock while running
 *      and auto-release when done (or immediately on PM2 restart).
 */
function attachClientLockGuard(
  client,
  botName,
  {
    scope = "messages",
    ttlMs = 20_000,
    replyOnConflict = true,
    installExitHooks = true,
  } = {},
) {
  registerBotProcess(botName, { installExitHooks });
  if (!client || typeof client.emit !== "function" || client.__botLockAttached) {
    return;
  }
  client.__botLockAttached = true;

  const origEmit = client.emit.bind(client);
  const lastNoticeByGuild = new Map();
  const GUARDED_EVENTS = new Set([
    "messageCreate",
    "interactionCreate",
    "guildMemberAdd",
    "guildMemberRemove",
    "voiceStateUpdate",
    "presenceUpdate",
  ]);

  function extractGuildId(eventName, args) {
    const a0 = args[0];
    const a1 = args[1];
    if (!a0) return null;
    if (eventName === "voiceStateUpdate" || eventName === "presenceUpdate") {
      return a1?.guild?.id || a0?.guild?.id || null;
    }
    return a0.guildId || a0.guild?.id || null;
  }

  function isUserCommandMessage(msg) {
    if (!msg || msg.author?.bot || !msg.content) return false;
    const t = msg.content.trim();
    return /^[%!/?]/.test(t);
  }

  client.emit = function guardedEmit(eventName, ...args) {
    if (!GUARDED_EVENTS.has(eventName)) {
      return origEmit(eventName, ...args);
    }

    // Never block %botlock so admins can always inspect or clear locks
    if (eventName === "messageCreate") {
      const msg = args[0];
      if (msg?.author?.bot) return origEmit(eventName, ...args);
      if (msg?.content && msg.content.trim().toLowerCase().startsWith("%botlock")) {
        return origEmit(eventName, ...args);
      }
    }

    const guildId = extractGuildId(eventName, args);
    if (!guildId) {
      return origEmit(eventName, ...args);
    }

    const conflict = checkConflict(guildId, scope, botName);
    if (conflict) {
      if (replyOnConflict) {
        const now = Date.now();
        const prev = lastNoticeByGuild.get(guildId) || 0;
        if (now - prev > 5000) {
          if (eventName === "messageCreate" && isUserCommandMessage(args[0])) {
            lastNoticeByGuild.set(guildId, now);
            args[0]
              .reply(
                `🔒 **${conflict.bot_name}** is currently busy in this server (\`${conflict.task_name}\`). Please wait or run \`%botlock clear\`.`,
              )
              .catch(() => {});
          } else if (
            eventName === "interactionCreate" &&
            args[0]?.isRepliable?.() &&
            !args[0].replied &&
            !args[0].deferred
          ) {
            lastNoticeByGuild.set(guildId, now);
            args[0]
              .reply({
                content: `🔒 **${conflict.bot_name}** is currently busy in this server (\`${conflict.task_name}\`). Please wait or run \`%botlock clear\`.`,
                ephemeral: true,
              })
              .catch(() => {});
          }
        }
      }
      return false;
    }

    // Acquire a brief scoped lock for active command/interaction executions
    const shouldHold =
      (eventName === "messageCreate" && isUserCommandMessage(args[0])) ||
      eventName === "interactionCreate";

    if (!shouldHold) {
      return origEmit(eventName, ...args);
    }

    const taskLabel =
      eventName === "messageCreate"
        ? `Handling ${args[0].content.trim().split(/\s+/)[0].slice(0, 32)}`
        : `Handling interaction`;

    const lock = acquireServerLock({
      guildId,
      scope,
      botName,
      taskName: taskLabel,
      ttlMs,
    });
    if (!lock.ok) return false;

    try {
      return origEmit(eventName, ...args);
    } finally {
      // Release lock shortly after event dispatch finishes async work (PM2 restart clears immediately)
      setTimeout(() => lock.release(), Math.min(4000, ttlMs));
    }
  };
}

module.exports = {
  registerBotProcess,
  acquireServerLock,
  refreshServerLock,
  releaseServerLock,
  releaseAllForCurrentProcess,
  cleanupStaleLocks,
  checkConflict,
  forceClearGuildLocks,
  listGuildLocks,
  listAllLocks,
  withServerLock,
  attachClientLockGuard,
};
