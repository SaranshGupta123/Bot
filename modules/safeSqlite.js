// ============================================================================
// SELF-HEALING SQLITE OPENER (Prevents PM2 Crash-Loops on SQLITE_CORRUPT)
// - Defaults to journal_mode = DELETE + synchronous = FULL so every write
//   flushes cleanly into a single file (safe across SCP/SFTP uploads & PM2 kills).
// - If an existing .sqlite file is corrupted/malformed, backs it up as
//   `<file>.corrupt.<ts>`, removes orphaned -wal/-shm files, and creates a clean DB.
// ============================================================================

const fs = require("fs");
const path = require("path");
const Database = require("better-sqlite3");

function removeSidecars(dbPath) {
  for (const suffix of ["-wal", "-shm", "-journal"]) {
    const p = `${dbPath}${suffix}`;
    try {
      if (fs.existsSync(p)) fs.unlinkSync(p);
    } catch { }
  }
}

function isCorruptError(err) {
  if (!err) return false;
  const code = String(err.code || "").toUpperCase();
  const msg = String(err.message || "").toLowerCase();
  return (
    code === "SQLITE_CORRUPT" ||
    code === "SQLITE_NOTADB" ||
    code === "SQLITE_IOERR" ||
    msg.includes("malformed") ||
    msg.includes("not a database") ||
    msg.includes("corrupt")
  );
}

function openSafeDatabase(dbPath, { journalMode = "DELETE", synchronous = "FULL", busyTimeout = 5000, label = "SQLite" } = {}) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const tryOpen = () => {
    const db = new Database(dbPath);
    try {
      db.pragma(`busy_timeout = ${Number(busyTimeout) || 5000}`);
      db.pragma(`journal_mode = ${journalMode}`);
      db.pragma(`synchronous = ${synchronous}`);
      const check = db.pragma("quick_check", { simple: true });
      if (String(check).toLowerCase() !== "ok") {
        throw new Error(`SQLite quick_check failed: ${check}`);
      }
      return db;
    } catch (err) {
      try { db.close(); } catch { }
      throw err;
    }
  };

  try {
    return tryOpen();
  } catch (err) {
    if (!isCorruptError(err)) throw err;

    const backupPath = `${dbPath}.corrupt.${Date.now()}`;
    console.warn(`⚠️ [${label}] Detected corrupted SQLite DB (${err.message}). Backing up to ${path.basename(backupPath)} and rebuilding cleanly...`);
    try {
      if (fs.existsSync(dbPath)) {
        fs.renameSync(dbPath, backupPath);
      }
    } catch {
      try { fs.unlinkSync(dbPath); } catch { }
    }
    removeSidecars(dbPath);
    return tryOpen();
  }
}

module.exports = { openSafeDatabase };
