// ============================================================================
// LIGHTWEIGHT LOCK-FREE MULTI-BOT GUARD (Zero SQLite Contention, PM2 Safe)
// - Every bot works 100% independently (no cross-bot command blocking/spam)
// - Uses atomic per-lock JSON files in data/bot_locks/ (zero SQLITE_BUSY ever)
// - Only heavy server-wide operations (Backup Restore / Lockdown / Purge / VC)
//   create locks; stale locks from PM2 restarts/crashes auto-clear via PID+TTL
// ============================================================================

const fs = require("fs");
const path = require("path");

const LOCKS_DIR = path.join(__dirname, "..", "data", "bot_locks");
let hooksInstalled = false;

function ensureDir() {
  try {
    fs.mkdirSync(LOCKS_DIR, { recursive: true });
  } catch { }
}

function safeFileName(guildId, scope) {
  const g = String(guildId || "").replace(/[^0-9a-zA-Z_-]/g, "");
  const s = String(scope || "global").replace(/[^0-9a-zA-Z_-]/g, "");
  return path.join(LOCKS_DIR, `${g}__${s}.json`);
}

function isPidAlive(pid) {
  if (!pid || !Number.isInteger(pid) || pid <= 0) return false;
  if (pid === process.pid) return true;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return Boolean(err && err.code === "EPERM");
  }
}

function readLockFile(filePath) {
  try {
    const raw = fs.readFileSync(filePath, "utf8");
    const data = JSON.parse(raw);
    if (!data || typeof data !== "object") return null;
    if (Date.now() >= Number(data.expires_at || 0) || !isPidAlive(Number(data.pid))) {
      try { fs.unlinkSync(filePath); } catch { }
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

function writeLockFile(filePath, payload) {
  ensureDir();
  const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(payload), "utf8");
  fs.renameSync(tmp, filePath);
}

function listAllLocks() {
  ensureDir();
  const out = [];
  let files = [];
  try {
    files = fs.readdirSync(LOCKS_DIR);
  } catch {
    return out;
  }
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    const row = readLockFile(path.join(LOCKS_DIR, f));
    if (row) out.push(row);
  }
  return out.sort((a, b) => (a.started_at || 0) - (b.started_at || 0));
}

function listGuildLocks(guildId) {
  const gid = String(guildId);
  return listAllLocks().filter((r) => r.guild_id === gid);
}

function cleanupStaleLocks() {
  ensureDir();
  let removed = 0;
  let files = [];
  try {
    files = fs.readdirSync(LOCKS_DIR);
  } catch {
    return 0;
  }
  for (const f of files) {
    if (!f.endsWith(".json")) continue;
    const full = path.join(LOCKS_DIR, f);
    try {
      const data = JSON.parse(fs.readFileSync(full, "utf8"));
      if (!data || Date.now() >= Number(data.expires_at || 0) || !isPidAlive(Number(data.pid))) {
        fs.unlinkSync(full);
        removed++;
      }
    } catch {
      try { fs.unlinkSync(full); removed++; } catch { }
    }
  }
  return removed;
}

function releaseAllForCurrentProcess() {
  ensureDir();
  let removed = 0;
  try {
    for (const f of fs.readdirSync(LOCKS_DIR)) {
      if (!f.endsWith(".json")) continue;
      const full = path.join(LOCKS_DIR, f);
      try {
        const data = JSON.parse(fs.readFileSync(full, "utf8"));
        if (Number(data?.pid) === process.pid) {
          fs.unlinkSync(full);
          removed++;
        }
      } catch { }
    }
  } catch { }
  return removed;
}

function releaseStaleForBot(botName) {
  ensureDir();
  let removed = 0;
  const clean = String(botName);
  try {
    for (const f of fs.readdirSync(LOCKS_DIR)) {
      if (!f.endsWith(".json")) continue;
      const full = path.join(LOCKS_DIR, f);
      try {
        const data = JSON.parse(fs.readFileSync(full, "utf8"));
        if (data?.bot_name === clean && Number(data?.pid) !== process.pid) {
          fs.unlinkSync(full);
          removed++;
        }
      } catch { }
    }
  } catch { }
  return removed;
}

function registerBotProcess(botName, { installExitHooks = true } = {}) {
  const cleanName = String(botName || path.basename(process.argv[1] || "bot"));
  const cleared = cleanupStaleLocks() + releaseStaleForBot(cleanName);
  if (cleared > 0) {
    console.log(`🔓 [BotLock:${cleanName}] Cleared ${cleared} stale lock(s) after PM2 restart.`);
  }

  if (installExitHooks && !hooksInstalled) {
    hooksInstalled = true;
    process.on("exit", () => releaseAllForCurrentProcess());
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
 * Check if a guild has a conflicting active lock.
 * - A "global" lock (e.g. Backup Restore / Lockdown) conflicts with every scope.
 * - Otherwise only the exact same scope held by a DIFFERENT bot conflicts.
 */
function checkConflict(guildId, scope = "global", botName = "") {
  const gid = String(guildId);
  const sc = String(scope);
  const bn = String(botName);

  // Fast path: check global lock file directly first (1 stat/read, zero directory scan)
  const globalRow = readLockFile(safeFileName(gid, "global"));
  if (globalRow && !(globalRow.pid === process.pid && globalRow.bot_name === bn && sc === "global")) {
    return globalRow;
  }

  if (sc === "global") {
    const all = listGuildLocks(gid);
    return all.find((r) => !(r.pid === process.pid && r.bot_name === bn && r.scope === "global")) || null;
  }

  const sameScope = readLockFile(safeFileName(gid, sc));
  if (sameScope && !(sameScope.pid === process.pid && sameScope.bot_name === bn)) {
    return sameScope;
  }
  return null;
}

function acquireServerLock({
  guildId,
  scope = "global",
  botName = "bot",
  taskName = "Running task",
  ttlMs = 60_000,
}) {
  const gid = String(guildId);
  const sc = String(scope);
  const bn = String(botName);
  const safeTtl = Math.max(5_000, Math.min(6 * 60 * 60 * 1000, Number(ttlMs) || 60_000));

  try {
    const conflict = checkConflict(gid, sc, bn);
    if (conflict) {
      const secLeft = Math.max(1, Math.ceil((conflict.expires_at - Date.now()) / 1000));
      return {
        ok: false,
        holder: conflict,
        message: `🔒 **${conflict.bot_name}** is currently busy in this server (\`${conflict.task_name}\`, expires in ${secLeft}s). Wait a moment or run \`%botlock clear\`.`,
      };
    }

    const now = Date.now();
    const filePath = safeFileName(gid, sc);
    writeLockFile(filePath, {
      guild_id: gid,
      scope: sc,
      bot_name: bn,
      pid: process.pid,
      task_name: String(taskName).slice(0, 140),
      started_at: now,
      expires_at: now + safeTtl,
    });

    return {
      ok: true,
      release: () => releaseServerLock(gid, sc, bn),
      refresh: (extraTtlMs = safeTtl) => refreshServerLock(gid, sc, bn, extraTtlMs),
    };
  } catch {
    // Never crash a bot due to filesystem race — allow independent execution
    return { ok: true, release: () => {}, refresh: () => {} };
  }
}

function refreshServerLock(guildId, scope, botName, ttlMs = 60_000) {
  try {
    const filePath = safeFileName(guildId, scope);
    const cur = readLockFile(filePath);
    if (cur && cur.bot_name === String(botName) && Number(cur.pid) === process.pid) {
      cur.expires_at = Date.now() + ttlMs;
      writeLockFile(filePath, cur);
    }
  } catch { }
}

function releaseServerLock(guildId, scope, botName = null) {
  try {
    const filePath = safeFileName(guildId, scope);
    if (!fs.existsSync(filePath)) return 0;
    if (botName) {
      const cur = readLockFile(filePath);
      if (cur && cur.bot_name !== String(botName)) return 0;
    }
    fs.unlinkSync(filePath);
    return 1;
  } catch {
    return 0;
  }
}

function forceClearGuildLocks(guildId) {
  ensureDir();
  const prefix = `${String(guildId).replace(/[^0-9a-zA-Z_-]/g, "")}__`;
  let removed = 0;
  try {
    for (const f of fs.readdirSync(LOCKS_DIR)) {
      if (f.startsWith(prefix) && f.endsWith(".json")) {
        try { fs.unlinkSync(path.join(LOCKS_DIR, f)); removed++; } catch { }
      }
    }
  } catch { }
  return removed;
}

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
 * Independent Per-Bot PM2 Guard.
 * - Each bot works 100% independently — NEVER grabs locks on random messages
 *   and NEVER spams "currently busy" replies for other bots' commands!
 * - Only silently pauses if a server-wide GLOBAL lock (Backup Restore / Lockdown)
 *   is actively running in that guild.
 * - Cleans up any stale locks automatically on PM2 startup/restart/exit.
 */
function attachClientLockGuard(client, botName, { installExitHooks = true } = {}) {
  registerBotProcess(botName, { installExitHooks });
  if (!client || typeof client.emit !== "function" || client.__botLockAttached) {
    return;
  }
  client.__botLockAttached = true;

  const origEmit = client.emit.bind(client);
  const PAUSABLE_EVENTS = new Set([
    "messageCreate",
    "interactionCreate",
    "guildMemberAdd",
    "guildMemberRemove",
    "voiceStateUpdate",
  ]);

  client.emit = function guardedEmit(eventName, ...args) {
    if (!PAUSABLE_EVENTS.has(eventName)) {
      return origEmit(eventName, ...args);
    }

    // Always allow %botlock through
    if (eventName === "messageCreate") {
      const msg = args[0];
      if (msg?.author?.bot) return origEmit(eventName, ...args);
      if (msg?.content && msg.content.trim().toLowerCase().startsWith("%botlock")) {
        return origEmit(eventName, ...args);
      }
    }

    const a0 = args[0];
    const a1 = args[1];
    const guildId =
      eventName === "voiceStateUpdate"
        ? a1?.guild?.id || a0?.guild?.id || null
        : a0?.guildId || a0?.guild?.id || null;

    if (guildId) {
      // ONLY pause silently if a true server-wide GLOBAL lock (Backup Restore / Lockdown) is active
      const globalLock = readLockFile(safeFileName(guildId, "global"));
      if (globalLock && globalLock.bot_name !== botName) {
        return false;
      }
    }

    return origEmit(eventName, ...args);
  };
}

function checkLock(guildId, botName = "antinuke-suite", scope = "global") {
  const conflict = checkConflict(guildId, scope, botName);
  return { locked: Boolean(conflict), holder: conflict || null };
}

module.exports = {
  registerBotProcess,
  acquireServerLock,
  refreshServerLock,
  releaseServerLock,
  releaseAllForCurrentProcess,
  cleanupStaleLocks,
  checkConflict,
  checkLock,
  forceClearGuildLocks,
  listGuildLocks,
  listAllLocks,
  withServerLock,
  attachClientLockGuard,
};
