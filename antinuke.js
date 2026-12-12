require("dotenv").config();

const fs = require("fs");
const path = require("path");
const http = require("http");
const ms = require("ms");
const { openSafeDatabase } = require("./modules/safeSqlite");
const {
  Client,
  GatewayIntentBits,
  Partials,
  PermissionsBitField,
  AuditLogEvent,
  EmbedBuilder,
  ChannelType,
  Events,
} = require("discord.js");

const { initBackupModule } = require("./modules/backup");
const { initTicketsModule } = require("./modules/tickets");
const { initTempVcModule } = require("./modules/tempvc");
const { initModerationModule } = require("./modules/moderation");
const { initLevelingModule } = require("./modules/leveling");
const { initVerificationModule } = require("./modules/verification");
const { initAutomationModule } = require("./modules/automation");
const { initStudyModule } = require("./modules/study");
const { initAutoRoleModule } = require("./modules/autorole");
const { initLoggerModule } = require("./modules/logger");
const { initRoleManagerModule } = require("./modules/roleManager");
const { initAnalyticsModule } = require("./modules/analytics");
const { initGamesModule } = require("./modules/games");
const { initWhitelistManager } = require("./modules/whitelistManager");
const { initGameStatsModule } = require("./modules/gameStats");
const { initMemeModule } = require("./modules/memes");
const { initTruthOrDareModule } = require("./modules/truthOrDare");
const { initShippingModule } = require("./modules/shipping");
const { initConfessionsModule } = require("./modules/confessions");
const { initDrawingModule } = require("./modules/drawing");
const { initVoiceToTextModule } = require("./modules/voiceToText");
const { initAiModerationModule } = require("./modules/aiModeration");
const { initAntiScamModule } = require("./modules/antiScam");
const { initObsControllerModule } = require("./modules/obsController");
const { initYouTubeLiveModule } = require("./modules/youtubeLive");
const { initBirthdayModule } = require("./modules/birthdays");
const { initMcBridgeModule } = require("./modules/mcBridge");
const { initPortfolioModule } = require("./modules/portfolioBot");
const { initMovieNightModule } = require("./modules/movieNight");
const { initDataExporterModule } = require("./modules/dataExporter");
const { initPartnerPaymentsModule } = require("./modules/partnerPayments");
const channelRouter = require("./modules/channelRouter");
const perms = require("./modules/permissions");
const botLock = require("./modules/botLock");
const { installSafeListenerGuard, formatUptime } = require("./modules/suiteGuards");

botLock.registerBotProcess("antinuke-suite", { installExitHooks: false });

// ============================================================================
// CONFIG & CONSTANTS
// ============================================================================

const PREFIX = "%";
const BOT_TOKEN = process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN1;
const DASHBOARD_PORT = Number(process.env.DASHBOARD_PORT || 3001);
const BAN_DISABLED_FILE = path.join(__dirname, "ban-disabled.json");

// Always whitelisted by default across ALL servers (Anti-Nuke + Website Panel + Companion Bot)
const DEFAULT_GLOBAL_WHITELIST_IDS = Array.from(
  new Set(
    [
      "644230438746980355",
      process.env.CLIENT_ID,
      process.env.CLIENT_ID1,
    ].filter((id) => /^\d{17,20}$/.test(String(id || ""))),
  ),
);

let globalOwnerIDs = [...DEFAULT_GLOBAL_WHITELIST_IDS];
try {
  const cfg = require("./config.js");
  if (Array.isArray(cfg.ownerIDs)) {
    globalOwnerIDs = Array.from(new Set([...DEFAULT_GLOBAL_WHITELIST_IDS, ...cfg.ownerIDs]));
  }
} catch {
  globalOwnerIDs = [...DEFAULT_GLOBAL_WHITELIST_IDS];
}

if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN is missing from .env");
  process.exit(1);
}

const DEFAULT_MODULES = {
  spam: true,       // Rapid message flooding & duplicate message spam
  mentions: true,   // @everyone/@here or 5+ mentions abuse
  links: true,      // Unauthorized Discord invite & phishing links
  channels: true,   // Mass channel & category create/delete/update
  roles: true,      // Mass role create/duplicate-role spam/delete/escalation
  bans: true,       // Mass member bans
  kicks: true,      // Mass member kicks
  webhooks: true,   // Rogue webhook create/delete
  bots: true,       // Unauthorized bot additions
  guild: true,      // Unauthorized server name/settings tampering
  emojis: true,     // Mass emoji/sticker create/delete
};

const DEFAULT_LIMITS = {
  spamCount: 6,           // messages per window
  spamWindowMs: 5000,
  dupCount: 4,            // identical messages per window
  mentionLimit: 5,        // mentions in a single message
  channelLimit: 3,        // channel/category actions in 12s
  roleLimit: 3,           // role actions (or duplicate roles) in 12s
  banLimit: 3,            // bans in 15s
  kickLimit: 3,           // kicks in 15s
  webhookLimit: 2,        // webhook changes in 12s
  emojiLimit: 4,          // emoji/sticker actions in 15s
  actionWindowMs: 12000,
};

const DANGEROUS_PERMS = [
  PermissionsBitField.Flags.Administrator,
  PermissionsBitField.Flags.BanMembers,
  PermissionsBitField.Flags.KickMembers,
  PermissionsBitField.Flags.ManageGuild,
  PermissionsBitField.Flags.ManageRoles,
  PermissionsBitField.Flags.ManageChannels,
  PermissionsBitField.Flags.ManageWebhooks,
];

const INVITE_LINK_REGEX =
  /(?:https?:\/\/)?(?:www\.)?(?:discord\.(?:gg|io|me|li)|discordapp\.com\/invite|discord\.com\/invite)\/[a-zA-Z0-9-]+/i;
const SCAM_LINK_REGEX =
  /(?:free-?nitro|discord-?nitro|steamcommunlity|dlscord\.|discorcl\.|nitro-?gift|airdrop-?nitro)/i;

// ============================================================================
// PERSISTENT DATABASE (ATOMIC SQLITE + AUTOMATIC JSON BACKUP MIRROR)
// ============================================================================
// Set ANTINUKE_DATA_DIR in .env to store data outside the repo folder if desired.
const DATA_DIR = process.env.ANTINUKE_DATA_DIR
  ? path.resolve(process.env.ANTINUKE_DATA_DIR)
  : path.join(__dirname, "data");
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = process.env.ANTINUKE_DATA_DIR
  ? path.join(DATA_DIR, "antinuke.sqlite")
  : path.join(__dirname, "antinuke.sqlite");
const BACKUP_JSON_PATH = path.join(DATA_DIR, "antinuke-data.json");

const db = openSafeDatabase(DB_PATH, {
  journalMode: "DELETE",
  synchronous: "FULL",
  busyTimeout: 5000,
  label: "AntiNuke",
});

db.exec(`
  CREATE TABLE IF NOT EXISTS guild_config (
    guild_id TEXT PRIMARY KEY,
    enabled INTEGER NOT NULL DEFAULT 1,
    log_channel_id TEXT,
    punishment TEXT NOT NULL DEFAULT 'ban',
    lockdown INTEGER NOT NULL DEFAULT 0,
    modules_json TEXT NOT NULL,
    limits_json TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS antinuke_whitelist (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    added_by TEXT,
    added_at TEXT NOT NULL,
    PRIMARY KEY (guild_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS panel_whitelist (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    added_by TEXT,
    added_at TEXT NOT NULL,
    PRIMARY KEY (guild_id, user_id)
  );

  CREATE TABLE IF NOT EXISTS security_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    action TEXT NOT NULL,
    executor_id TEXT,
    executor_tag TEXT,
    details TEXT NOT NULL,
    punishment TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
`);

function exportPersistenceBackup() {
  try {
    const snapshot = {
      version: 1,
      updatedAt: new Date().toISOString(),
      guild_config: db.prepare("SELECT * FROM guild_config").all(),
      antinuke_whitelist: db
        .prepare("SELECT guild_id, user_id, added_by, added_at FROM antinuke_whitelist")
        .all(),
      panel_whitelist: db
        .prepare("SELECT guild_id, user_id, added_by, added_at FROM panel_whitelist")
        .all(),
    };
    const tmpPath = `${BACKUP_JSON_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(snapshot, null, 2), "utf8");
    fs.renameSync(tmpPath, BACKUP_JSON_PATH);
  } catch (err) {
    console.error("⚠️ Failed to write antinuke JSON backup:", err.message);
  }
}

function restoreFromBackupIfNeeded() {
  if (!fs.existsSync(BACKUP_JSON_PATH)) {
    exportPersistenceBackup();
    return;
  }

  try {
    const raw = fs.readFileSync(BACKUP_JSON_PATH, "utf8");
    const backup = JSON.parse(raw);
    if (!backup || typeof backup !== "object") return;

    const tx = db.transaction(() => {
      if (Array.isArray(backup.guild_config)) {
        const stmt = db.prepare(
          `INSERT OR IGNORE INTO guild_config
           (guild_id, enabled, log_channel_id, punishment, lockdown, modules_json, limits_json)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        );
        for (const r of backup.guild_config) {
          if (!r?.guild_id) continue;
          stmt.run(
            String(r.guild_id),
            r.enabled ? 1 : 0,
            r.log_channel_id || null,
            r.punishment || "ban",
            r.lockdown ? 1 : 0,
            r.modules_json || JSON.stringify(DEFAULT_MODULES),
            r.limits_json || JSON.stringify(DEFAULT_LIMITS),
          );
        }
      }

      if (Array.isArray(backup.antinuke_whitelist)) {
        const stmt = db.prepare(
          `INSERT OR IGNORE INTO antinuke_whitelist (guild_id, user_id, added_by, added_at)
           VALUES (?, ?, ?, ?)`,
        );
        for (const r of backup.antinuke_whitelist) {
          if (!r?.guild_id || !r?.user_id) continue;
          stmt.run(
            String(r.guild_id),
            String(r.user_id),
            r.added_by || null,
            r.added_at || new Date().toISOString(),
          );
        }
      }

      if (Array.isArray(backup.panel_whitelist)) {
        const stmt = db.prepare(
          `INSERT OR IGNORE INTO panel_whitelist (guild_id, user_id, added_by, added_at)
           VALUES (?, ?, ?, ?)`,
        );
        for (const r of backup.panel_whitelist) {
          if (!r?.guild_id || !r?.user_id) continue;
          stmt.run(
            String(r.guild_id),
            String(r.user_id),
            r.added_by || null,
            r.added_at || new Date().toISOString(),
          );
        }
      }
    });
    tx();
    // Re-export merged state so JSON backup stays 100% synced with SQLite
    exportPersistenceBackup();
  } catch (err) {
    console.error("⚠️ Failed to restore from antinuke JSON backup:", err.message);
  }
}

restoreFromBackupIfNeeded();

function getGuildConfig(guildId) {
  const row = db
    .prepare("SELECT * FROM guild_config WHERE guild_id = ?")
    .get(guildId);

  if (!row) {
    const modules = { ...DEFAULT_MODULES };
    const limits = { ...DEFAULT_LIMITS };
    db.prepare(
      `INSERT INTO guild_config (guild_id, enabled, log_channel_id, punishment, lockdown, modules_json, limits_json)
       VALUES (?, 1, NULL, 'ban', 0, ?, ?)`,
    ).run(guildId, JSON.stringify(modules), JSON.stringify(limits));

    return {
      guildId,
      enabled: true,
      logChannelId: null,
      punishment: "ban",
      lockdown: false,
      modules,
      limits,
    };
  }

  let modules = { ...DEFAULT_MODULES };
  let limits = { ...DEFAULT_LIMITS };
  try {
    modules = { ...DEFAULT_MODULES, ...JSON.parse(row.modules_json) };
  } catch { }
  try {
    limits = { ...DEFAULT_LIMITS, ...JSON.parse(row.limits_json) };
  } catch { }

  return {
    guildId,
    enabled: Boolean(row.enabled),
    logChannelId: row.log_channel_id || null,
    punishment: row.punishment || "ban",
    lockdown: Boolean(row.lockdown),
    modules,
    limits,
  };
}

function saveGuildConfig(config) {
  db.prepare(
    `INSERT INTO guild_config (guild_id, enabled, log_channel_id, punishment, lockdown, modules_json, limits_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(guild_id) DO UPDATE SET
       enabled = excluded.enabled,
       log_channel_id = excluded.log_channel_id,
       punishment = excluded.punishment,
       lockdown = excluded.lockdown,
       modules_json = excluded.modules_json,
       limits_json = excluded.limits_json`,
  ).run(
    config.guildId,
    config.enabled ? 1 : 0,
    config.logChannelId || null,
    config.punishment || "ban",
    config.lockdown ? 1 : 0,
    JSON.stringify(config.modules),
    JSON.stringify(config.limits),
  );
  exportPersistenceBackup();
}

function getAntinukeWhitelist(guildId) {
  return db
    .prepare("SELECT user_id, added_by, added_at FROM antinuke_whitelist WHERE guild_id = ?")
    .all(guildId);
}

let whitelistMod = null;

function isAntinukeWhitelisted(guild, userId, moduleKey = null) {
  if (!guild || !userId) return false;
  if (userId === client.user?.id) return true;
  if (userId === guild.ownerId) return true;
  if (globalOwnerIDs.includes(userId)) return true;

  const row = db
    .prepare(
      "SELECT 1 FROM antinuke_whitelist WHERE guild_id = ? AND user_id = ?",
    )
    .get(guild.id, userId);
  if (row) return true;

  if (moduleKey && whitelistMod && whitelistMod.hasModuleWhitelist(guild, userId, moduleKey)) {
    return true;
  }
  return false;
}

function addAntinukeWhitelist(guildId, userId, addedBy) {
  db.prepare(
    `INSERT OR IGNORE INTO antinuke_whitelist (guild_id, user_id, added_by, added_at)
     VALUES (?, ?, ?, ?)`,
  ).run(guildId, userId, addedBy, new Date().toISOString());
  exportPersistenceBackup();
}

function removeAntinukeWhitelist(guildId, userId) {
  if (globalOwnerIDs.includes(String(userId))) return false;
  const removed =
    db
      .prepare("DELETE FROM antinuke_whitelist WHERE guild_id = ? AND user_id = ?")
      .run(guildId, userId).changes > 0;
  if (removed) exportPersistenceBackup();
  return removed;
}

function getPanelWhitelist(guildId) {
  return db
    .prepare("SELECT user_id, added_by, added_at FROM panel_whitelist WHERE guild_id = ?")
    .all(guildId);
}

function isPanelWhitelisted(guildId, ownerId, userId) {
  if (!userId) return false;
  if (ownerId && userId === ownerId) return true;
  if (globalOwnerIDs.includes(userId)) return true;

  const row = db
    .prepare("SELECT 1 FROM panel_whitelist WHERE guild_id = ? AND user_id = ?")
    .get(guildId, userId);
  return Boolean(row);
}

function addPanelWhitelist(guildId, userId, addedBy) {
  db.prepare(
    `INSERT OR IGNORE INTO panel_whitelist (guild_id, user_id, added_by, added_at)
     VALUES (?, ?, ?, ?)`,
  ).run(guildId, userId, addedBy, new Date().toISOString());
  exportPersistenceBackup();
}

function removePanelWhitelist(guildId, userId) {
  if (globalOwnerIDs.includes(String(userId))) return false;
  const removed =
    db
      .prepare("DELETE FROM panel_whitelist WHERE guild_id = ? AND user_id = ?")
      .run(guildId, userId).changes > 0;
  if (removed) exportPersistenceBackup();
  return removed;
}

function seedDefaultWhitelistsForGuild(guildId) {
  if (!guildId) return;
  let changed = false;
  const now = new Date().toISOString();
  const stmtWl = db.prepare(
    `INSERT OR IGNORE INTO antinuke_whitelist (guild_id, user_id, added_by, added_at)
     VALUES (?, ?, 'system_default', ?)`,
  );
  const stmtPanel = db.prepare(
    `INSERT OR IGNORE INTO panel_whitelist (guild_id, user_id, added_by, added_at)
     VALUES (?, ?, 'system_default', ?)`,
  );
  for (const uid of DEFAULT_GLOBAL_WHITELIST_IDS) {
    if (stmtWl.run(guildId, uid, now).changes > 0) changed = true;
    if (stmtPanel.run(guildId, uid, now).changes > 0) changed = true;
  }
  if (changed) exportPersistenceBackup();
}

function recordSecurityLog(guildId, action, executor, details, punishment) {
  db.prepare(
    `INSERT INTO security_logs (guild_id, action, executor_id, executor_tag, details, punishment, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    guildId,
    action,
    executor?.id || null,
    executor?.tag || executor?.username || "Unknown",
    details,
    punishment,
    new Date().toISOString(),
  );

  // Keep latest 100 logs per guild
  db.prepare(
    `DELETE FROM security_logs WHERE guild_id = ? AND id NOT IN (
       SELECT id FROM security_logs WHERE guild_id = ? ORDER BY id DESC LIMIT 100
     )`,
  ).run(guildId, guildId);
}

function getRecentLogs(guildId, limit = 20) {
  return db
    .prepare(
      "SELECT * FROM security_logs WHERE guild_id = ? ORDER BY id DESC LIMIT ?",
    )
    .all(guildId, Math.min(Math.max(limit, 1), 50));
}

// Sync with ban.js per-server disabled list
function getBanDisabledSet() {
  try {
    if (!fs.existsSync(BAN_DISABLED_FILE)) return new Set();
    const arr = JSON.parse(fs.readFileSync(BAN_DISABLED_FILE, "utf8"));
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function setBanDisabledForGuild(guildId, disabled) {
  const set = getBanDisabledSet();
  if (disabled) set.add(guildId);
  else set.delete(guildId);
  fs.writeFileSync(BAN_DISABLED_FILE, JSON.stringify([...set], null, 2));
}

// ============================================================================
// DISCORD CLIENT
// ============================================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildEmojisAndStickers,
    GatewayIntentBits.GuildWebhooks,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent,
  ],
  partials: [
    Partials.Message,
    Partials.Channel,
    Partials.GuildMember,
    Partials.User,
  ],
});
client.setMaxListeners(120);
installSafeListenerGuard(client);

// Guilds currently running a trusted Backup Restore (temporarily bypass Anti-Nuke triggers)
const restoreBypassGuilds = new Set();

function isGuildOwnerOrGlobal(guild, userId) {
  return perms.isOwner(guild, userId);
}

function isGuildAdminOrOwner(member, userId) {
  return perms.isAdmin(member, userId);
}

const loggerMod = initLoggerModule({ client, prefix: PREFIX });

const moduleContext = {
  client,
  db,
  dataDir: DATA_DIR,
  prefix: PREFIX,
  perms,
  channelRouter,
  logEvent: loggerMod.logEvent,
  isOwner: isGuildOwnerOrGlobal,
  isAdmin: isGuildAdminOrOwner,
  isMod: perms.isMod,
  isWhitelisted: perms.isWhitelisted,
  recordSecurityLog,
  getGuildConfig,
  setRestoreBypass: (guildId, active) => {
    if (active) restoreBypassGuilds.add(guildId);
    else restoreBypassGuilds.delete(guildId);
  },
};

const backupMod = initBackupModule(moduleContext);
const ticketsMod = initTicketsModule(moduleContext);
const tempVcMod = initTempVcModule(moduleContext);
const modMod = initModerationModule(moduleContext);
const levelMod = initLevelingModule(moduleContext);
const verifyMod = initVerificationModule(moduleContext);
const autoMod = initAutomationModule(moduleContext);
const studyMod = initStudyModule(moduleContext);
const autoRoleMod = initAutoRoleModule(moduleContext);
const roleMod = initRoleManagerModule({
  client,
  prefix: PREFIX,
  mode: "primary",
  botLabel: "Rainfall (Bot 1)",
});
const analyticsMod = initAnalyticsModule(moduleContext);
const gamesMod = initGamesModule(moduleContext);
whitelistMod = initWhitelistManager({
  client,
  db,
  prefix: PREFIX,
  addPanelWhitelist,
  removePanelWhitelist,
  getPanelWhitelist,
  isPanelWhitelisted,
  addAntinukeWhitelist,
  removeAntinukeWhitelist,
});
const gameStatsMod = initGameStatsModule(moduleContext);
const memeMod = initMemeModule(moduleContext);
const todMod = initTruthOrDareModule(moduleContext);
const shipMod = initShippingModule(moduleContext);
const confessMod = initConfessionsModule(moduleContext);
const drawMod = initDrawingModule(moduleContext);
const vttMod = initVoiceToTextModule(moduleContext);
const aiModMod = initAiModerationModule(moduleContext);
const antiScamMod = initAntiScamModule(moduleContext);
const obsMod = initObsControllerModule(moduleContext);
const ytLiveMod = initYouTubeLiveModule(moduleContext);
const bdayMod = initBirthdayModule(moduleContext);
const mcBridgeMod = initMcBridgeModule(moduleContext);
const portfolioMod = initPortfolioModule(moduleContext);
const movieMod = initMovieNightModule(moduleContext);
const dataExporterMod = initDataExporterModule(moduleContext);
const partnerPayMod = initPartnerPaymentsModule(moduleContext);

// ============================================================================
// SLIDING-WINDOW RATE TRACKERS
// ============================================================================

// key -> array of timestamps
const actionBuckets = new Map();
// `${guildId}:${userId}` -> array of { ts, content, id, channelId }
const spamTracker = new Map();
// `${guildId}:${roleNameLower}` -> array of { ts, roleId }
const duplicateRoleTracker = new Map();
// prevent double-punishing within 8s
const punishCooldown = new Map();

function pushAction(key, windowMs) {
  const now = Date.now();
  const list = (actionBuckets.get(key) || []).filter((t) => now - t <= windowMs);
  list.push(now);
  actionBuckets.set(key, list);
  return list.length;
}

// Periodic memory cleanup every 60s
setInterval(() => {
  const now = Date.now();
  for (const [k, list] of actionBuckets) {
    const fresh = list.filter((t) => now - t <= 30000);
    if (fresh.length) actionBuckets.set(k, fresh);
    else actionBuckets.delete(k);
  }
  for (const [k, list] of spamTracker) {
    const fresh = list.filter((m) => now - m.ts <= 15000);
    if (fresh.length) spamTracker.set(k, fresh);
    else spamTracker.delete(k);
  }
  for (const [k, list] of duplicateRoleTracker) {
    const fresh = list.filter((r) => now - r.ts <= 20000);
    if (fresh.length) duplicateRoleTracker.set(k, fresh);
    else duplicateRoleTracker.delete(k);
  }
  for (const [k, ts] of punishCooldown) {
    if (now - ts > 15000) punishCooldown.delete(k);
  }
}, 60000);

// ============================================================================
// AUDIT LOG & PUNISHMENT ENGINE
// ============================================================================

async function fetchAuditExecutor(guild, auditType, targetId = null) {
  try {
    const logs = await guild.fetchAuditLogs({ type: auditType, limit: 5 });
    const now = Date.now();
    const entry = logs.entries.find((e) => {
      if (now - e.createdTimestamp > 8000) return false;
      if (targetId && e.targetId && e.targetId !== targetId) return false;
      return true;
    });
    return entry?.executor || null;
  } catch {
    return null;
  }
}

async function sendSecurityLog(guild, config, title, executor, details, outcome) {
  recordSecurityLog(guild.id, title, executor, details, outcome);

  if (!config.logChannelId) return;
  const ch = guild.channels.cache.get(config.logChannelId);
  if (!ch || !ch.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(0xff1e4b)
    .setTitle(`🛡️ Anti-Nuke Triggered — ${title}`)
    .setDescription(details)
    .addFields(
      {
        name: "👤 Executor",
        value: executor ? `${executor} (\`${executor.id}\`)` : "Unknown",
        inline: true,
      },
      {
        name: "⚡ Action Taken",
        value: outcome,
        inline: true,
      },
    )
    .setFooter({ text: `${guild.name} • BattamizDill Anti-Nuke Shield` })
    .setTimestamp();

  ch.send({ embeds: [embed] }).catch(() => { });
}

async function punishExecutor(guild, config, executor, title, details) {
  if (restoreBypassGuilds.has(guild.id)) return;
  if (!executor || isAntinukeWhitelisted(guild, executor.id)) return;

  const coolKey = `${guild.id}:${executor.id}`;
  if (punishCooldown.has(coolKey)) {
    return;
  }
  punishCooldown.set(coolKey, Date.now());

  const mode = config.punishment || "ban";
  let outcome = "Logged only";

  try {
    const member = await guild.members.fetch(executor.id).catch(() => null);

    if (mode === "ban") {
      await guild.bans.create(executor.id, {
        reason: `[Anti-Nuke] ${title}: ${details}`.slice(0, 480),
      });
      outcome = "🔨 Banned";
    } else if (mode === "kick" && member?.kickable) {
      await member.kick(`[Anti-Nuke] ${title}: ${details}`.slice(0, 480));
      outcome = "👢 Kicked";
    } else if (mode === "timeout" && member?.moderatable) {
      await member.timeout(
        60 * 60 * 1000,
        `[Anti-Nuke] ${title}: ${details}`.slice(0, 480),
      );
      outcome = "⏱️ Timed out (1h)";
    } else if (member) {
      // Strip dangerous roles fallback
      const dangerousRoles = member.roles.cache.filter(
        (r) =>
          r.id !== guild.id &&
          !r.managed &&
          r.editable &&
          DANGEROUS_PERMS.some((p) => r.permissions.has(p)),
      );
      if (dangerousRoles.size > 0) {
        await member.roles.remove(
          dangerousRoles,
          `[Anti-Nuke] Stripped dangerous roles (${title})`,
        );
        outcome = `🧹 Stripped ${dangerousRoles.size} dangerous role(s)`;
      } else if (member.bannable) {
        await guild.bans.create(executor.id, {
          reason: `[Anti-Nuke] ${title}`,
        });
        outcome = "🔨 Banned (fallback)";
      }
    }
  } catch (err) {
    outcome = `⚠️ Failed (${err.message?.slice(0, 60) || "hierarchy"})`;
  }

  await sendSecurityLog(guild, config, title, executor, details, outcome);
}

async function applyLockdown(guild, lock) {
  const srvLock = botLock.acquireServerLock({
    guildId: guild.id,
    scope: "global",
    botName: "antinuke-lockdown",
    taskName: lock ? "Applying server lockdown" : "Lifting server lockdown",
    ttlMs: 120_000,
  });
  let changed = 0;
  const everyone = guild.roles.everyone;

  try {
    for (const ch of guild.channels.cache.values()) {
      if (
        ch.type !== ChannelType.GuildText &&
        ch.type !== ChannelType.GuildAnnouncement
      ) {
        continue;
      }
      try {
        await ch.permissionOverwrites.edit(
          everyone,
          { SendMessages: lock ? false : null },
          { reason: `[Anti-Nuke] Server lockdown ${lock ? "enabled" : "lifted"}` },
        );
        changed++;
      } catch {
        // skip channels bot cannot edit
      }
    }
    return changed;
  } finally {
    if (srvLock.ok) srvLock.release();
  }
}

// ============================================================================
// 1. ANTI-SPAM, MASS MENTIONS & SCAM / INVITE LINK SHIELD
// ============================================================================

async function handleSpamProtection(message) {
  const guild = message.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled) return;
  if (isAntinukeWhitelisted(guild, message.author.id)) return;

  const { modules, limits } = config;
  const content = message.content || "";

  // A. Mass Mentions (@everyone/@here abuse or >= mentionLimit mentions)
  if (modules.mentions) {
    const bypassEveryone = message.mentions.everyone && isAntinukeWhitelisted(guild, message.author.id, "mention_everyone");
    const bypassPings = isAntinukeWhitelisted(guild, message.author.id, "ping_whitelist");
    const totalMentions =
      (bypassPings ? 0 : message.mentions.users.size + message.mentions.roles.size) +
      (message.mentions.everyone && !bypassEveryone ? limits.mentionLimit : 0);

    if (totalMentions >= limits.mentionLimit) {
      await message.delete().catch(() => { });
      try {
        if (message.member?.moderatable) {
          await message.member.timeout(
            10 * 60 * 1000,
            "[Anti-Nuke] Mass mention spam",
          );
        }
      } catch { }
      await sendSecurityLog(
        guild,
        config,
        "Mass Mention Raid",
        message.author,
        `Blocked message in ${message.channel} with **${totalMentions}** mentions / everyone ping.`,
        "🗑️ Deleted + ⏱️ 10m Timeout",
      );
      return;
    }
  }

  // B. Scam / Phishing / Unauthorized Discord Invite Links
  if (modules.links) {
    const isScam = SCAM_LINK_REGEX.test(content);
    const isInvite = INVITE_LINK_REGEX.test(content);
    if (isScam || isInvite) {
      await message.delete().catch(() => { });
      if (isScam) {
        await punishExecutor(
          guild,
          config,
          message.author,
          "Phishing / Scam Link",
          `Posted suspected scam link in ${message.channel}.`,
        );
      } else {
        const count = pushAction(
          `inv:${guild.id}:${message.author.id}`,
          30000,
        );
        if (count >= 3 && message.member?.moderatable) {
          await message.member
            .timeout(15 * 60 * 1000, "[Anti-Nuke] Repeated invite link spam")
            .catch(() => { });
          await sendSecurityLog(
            guild,
            config,
            "Invite Link Spam",
            message.author,
            `Sent **${count}** unauthorized invite links in ${message.channel}.`,
            "🗑️ Deleted + ⏱️ 15m Timeout",
          );
        }
      }
      return;
    }
  }

  // C. Message Flood & Duplicate Spam
  if (modules.spam) {
    const key = `${guild.id}:${message.author.id}`;
    const now = Date.now();
    const recent = (spamTracker.get(key) || []).filter(
      (m) => now - m.ts <= Math.max(limits.spamWindowMs, 8000),
    );
    recent.push({
      ts: now,
      content: content.trim().toLowerCase(),
      id: message.id,
      channelId: message.channel.id,
    });
    spamTracker.set(key, recent);

    const inBurst = recent.filter((m) => now - m.ts <= limits.spamWindowMs);
    const sameContent = content.trim()
      ? recent.filter((m) => m.content === content.trim().toLowerCase())
      : [];

    if (
      inBurst.length >= limits.spamCount ||
      sameContent.length >= limits.dupCount
    ) {
      const reason =
        sameContent.length >= limits.dupCount
          ? `Duplicate message spam (${sameContent.length}x identical messages)`
          : `Message flood (${inBurst.length} messages in ${limits.spamWindowMs / 1000}s)`;

      spamTracker.delete(key);

      // Bulk delete recent spam messages in this channel
      try {
        const idsToDelete = recent
          .filter((m) => m.channelId === message.channel.id)
          .map((m) => m.id);
        if (idsToDelete.length > 1) {
          await message.channel.bulkDelete(idsToDelete, true).catch(() => { });
        } else {
          await message.delete().catch(() => { });
        }
      } catch { }

      try {
        if (message.member?.moderatable) {
          await message.member.timeout(10 * 60 * 1000, `[Anti-Nuke] ${reason}`);
        }
      } catch { }

      await sendSecurityLog(
        guild,
        config,
        "Message Spam / Flood",
        message.author,
        `${reason} in ${message.channel}.`,
        "🗑️ Purged Spam + ⏱️ 10m Timeout",
      );
    }
  }
}

// ============================================================================
// 2. ANTI-CHANNEL & CATEGORY NUKE
// ============================================================================

client.on(Events.ChannelCreate, async (channel) => {
  const guild = channel.guild;
  if (!guild) return;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.channels) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.ChannelCreate,
    channel.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "channel_create")) return;

  const isCategory = channel.type === ChannelType.GuildCategory;
  const count = pushAction(
    `chcreate:${guild.id}:${executor.id}`,
    config.limits.actionWindowMs,
  );

  if (count >= config.limits.channelLimit) {
    // Delete the spam-created channel/category
    await channel.delete("[Anti-Nuke] Mass channel/category creation").catch(() => { });
    await punishExecutor(
      guild,
      config,
      executor,
      isCategory ? "Mass Category Create" : "Mass Channel Create",
      `Created **${count}** ${isCategory ? "categories" : "channels"} within ${config.limits.actionWindowMs / 1000}s (latest: \`#${channel.name}\`).`,
    );
  }
});

client.on(Events.ChannelDelete, async (channel) => {
  const guild = channel.guild;
  if (!guild) return;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.channels) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.ChannelDelete,
    channel.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "channel_delete")) return;

  const isCategory = channel.type === ChannelType.GuildCategory;
  const count = pushAction(
    `chdel:${guild.id}:${executor.id}`,
    config.limits.actionWindowMs,
  );

  if (count >= config.limits.channelLimit) {
    await punishExecutor(
      guild,
      config,
      executor,
      isCategory ? "Mass Category Delete" : "Mass Channel Delete",
      `Deleted **${count}** ${isCategory ? "categories" : "channels"} within ${config.limits.actionWindowMs / 1000}s (latest: \`#${channel.name}\`).`,
    );
  }
});

client.on(Events.ChannelUpdate, async (oldChannel, newChannel) => {
  const guild = newChannel.guild;
  if (!guild) return;
  if (oldChannel.name === newChannel.name) return;

  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.channels) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.ChannelUpdate,
    newChannel.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "channel_update")) return;

  const count = pushAction(
    `chupd:${guild.id}:${executor.id}`,
    config.limits.actionWindowMs,
  );

  if (count >= config.limits.channelLimit + 1) {
    await punishExecutor(
      guild,
      config,
      executor,
      "Mass Channel Rename / Tamper",
      `Renamed **${count}** channels rapidly (latest: \`${oldChannel.name}\` → \`${newChannel.name}\`).`,
    );
  }
});

// ============================================================================
// 3. ANTI-ROLE NUKE, DUPLICATE ROLE SPAM & PERMISSION ESCALATION
// ============================================================================

client.on(Events.GuildRoleCreate, async (role) => {
  const guild = role.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.roles) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.RoleCreate,
    role.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "role_create")) return;

  const now = Date.now();
  const count = pushAction(
    `rolecreate:${guild.id}:${executor.id}`,
    config.limits.actionWindowMs,
  );

  // Track duplicate role names specifically (e.g. creating multiple roles of the same name/type)
  const dupKey = `${guild.id}:${role.name.toLowerCase()}`;
  const dups = (duplicateRoleTracker.get(dupKey) || []).filter(
    (r) => now - r.ts <= 15000,
  );
  dups.push({ ts: now, roleId: role.id });
  duplicateRoleTracker.set(dupKey, dups);

  if (count >= config.limits.roleLimit || dups.length >= 2) {
    // Delete spam/duplicate roles
    await role.delete("[Anti-Nuke] Mass / duplicate role creation").catch(() => { });
    if (dups.length >= 2) {
      for (const item of dups) {
        const r = guild.roles.cache.get(item.roleId);
        if (r && r.deletable) {
          await r.delete("[Anti-Nuke] Duplicate role spam cleanup").catch(() => { });
        }
      }
      duplicateRoleTracker.delete(dupKey);
    }

    await punishExecutor(
      guild,
      config,
      executor,
      dups.length >= 2 ? "Duplicate Role Creation Spam" : "Mass Role Create",
      `Created **${count}** role(s) rapidly (role: \`${role.name}\`). Rogue roles deleted.`,
    );
  }
});

client.on(Events.GuildRoleDelete, async (role) => {
  const guild = role.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.roles) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.RoleDelete,
    role.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "role_delete")) return;

  const count = pushAction(
    `roledel:${guild.id}:${executor.id}`,
    config.limits.actionWindowMs,
  );

  if (count >= config.limits.roleLimit) {
    await punishExecutor(
      guild,
      config,
      executor,
      "Mass Role Delete",
      `Deleted **${count}** roles within ${config.limits.actionWindowMs / 1000}s (latest: \`${role.name}\`).`,
    );
  }
});

client.on(Events.GuildRoleUpdate, async (oldRole, newRole) => {
  const guild = newRole.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.roles) return;

  const newlyAddedDangerous = DANGEROUS_PERMS.filter(
    (perm) => !oldRole.permissions.has(perm) && newRole.permissions.has(perm),
  );
  if (newlyAddedDangerous.length === 0) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.RoleUpdate,
    newRole.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "role_update")) return;

  // Revert dangerous permission escalation immediately
  try {
    await newRole.setPermissions(
      oldRole.permissions,
      "[Anti-Nuke] Reverted unauthorized dangerous permission escalation",
    );
  } catch { }

  await punishExecutor(
    guild,
    config,
    executor,
    "Dangerous Role Permission Escalation",
    `Attempted to grant dangerous permissions to role \`${newRole.name}\`. Permissions reverted.`,
  );
});

client.on(Events.GuildMemberUpdate, async (oldMember, newMember) => {
  const guild = newMember.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.roles) return;

  const addedRoles = newMember.roles.cache.filter(
    (r) => !oldMember.roles.cache.has(r.id),
  );
  if (addedRoles.size === 0) return;

  const dangerousAdded = addedRoles.filter((r) =>
    DANGEROUS_PERMS.some((p) => r.permissions.has(p)),
  );
  if (dangerousAdded.size === 0) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.MemberRoleUpdate,
    newMember.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "member_update")) return;

  // Strip the unauthorized dangerous role(s) from the target member
  try {
    await newMember.roles.remove(
      dangerousAdded,
      "[Anti-Nuke] Unauthorized dangerous role grant",
    );
  } catch { }

  await punishExecutor(
    guild,
    config,
    executor,
    "Unauthorized Admin/Dangerous Role Grant",
    `Granted dangerous role(s) (${dangerousAdded.map((r) => r.name).join(", ")}) to ${newMember.user.tag}. Roles reverted.`,
  );
});

// ============================================================================
// 4. ANTI-MASS BAN, ANTI-MASS KICK & ANTI-BOT-ADD
// ============================================================================

client.on(Events.GuildBanAdd, async (ban) => {
  const guild = ban.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.bans) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.MemberBanAdd,
    ban.user.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "ban")) return;

  const count = pushAction(`ban:${guild.id}:${executor.id}`, 15000);
  if (count >= config.limits.banLimit) {
    await punishExecutor(
      guild,
      config,
      executor,
      "Mass Member Ban",
      `Banned **${count}** members in 15s (latest target: \`${ban.user.tag}\`).`,
    );
  }
});

client.on(Events.GuildMemberRemove, async (member) => {
  const guild = member.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.kicks) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.MemberKick,
    member.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "kick")) return;

  const count = pushAction(`kick:${guild.id}:${executor.id}`, 15000);
  if (count >= config.limits.kickLimit) {
    await punishExecutor(
      guild,
      config,
      executor,
      "Mass Member Kick",
      `Kicked **${count}** members in 15s (latest target: \`${member.user.tag}\`).`,
    );
  }
});

client.on(Events.GuildMemberAdd, async (member) => {
  if (!member.user.bot) return;
  const guild = member.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.bots) return;
  if (isAntinukeWhitelisted(guild, member.id)) return;

  const executor = await fetchAuditExecutor(
    guild,
    AuditLogEvent.BotAdd,
    member.id,
  );
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "bot_add")) return;

  // Kick/Ban the unauthorized bot immediately
  try {
    await guild.bans.create(member.id, {
      reason: `[Anti-Nuke] Unauthorized bot added by ${executor.tag}`,
    });
  } catch {
    await member.kick("[Anti-Nuke] Unauthorized bot").catch(() => { });
  }

  await punishExecutor(
    guild,
    config,
    executor,
    "Unauthorized Bot Addition",
    `Added unwhitelisted bot **${member.user.tag}** (\`${member.id}\`). Bot removed.`,
  );
});

// ============================================================================
// 5. ANTI-WEBHOOK NUKE, GUILD TAMPER & EMOJI/STICKER NUKE
// ============================================================================

client.on(Events.WebhooksUpdate, async (channel) => {
  const guild = channel.guild;
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.webhooks) return;

  const executor =
    (await fetchAuditExecutor(guild, AuditLogEvent.WebhookCreate)) ||
    (await fetchAuditExecutor(guild, AuditLogEvent.WebhookDelete));

  if (!executor || isAntinukeWhitelisted(guild, executor.id, "webhook")) return;

  const count = pushAction(
    `webhook:${guild.id}:${executor.id}`,
    config.limits.actionWindowMs,
  );

  // Clean up rogue webhooks created by this executor in the channel
  try {
    const webhooks = await channel.fetchWebhooks();
    for (const wh of webhooks.values()) {
      if (wh.owner?.id === executor.id) {
        await wh.delete("[Anti-Nuke] Unauthorized webhook").catch(() => { });
      }
    }
  } catch { }

  if (count >= config.limits.webhookLimit) {
    await punishExecutor(
      guild,
      config,
      executor,
      "Webhook Nuke / Spam",
      `Triggered **${count}** unauthorized webhook change(s) in ${channel}. Rogue webhooks deleted.`,
    );
  }
});

client.on(Events.GuildUpdate, async (oldGuild, newGuild) => {
  const config = getGuildConfig(newGuild.id);
  if (!config.enabled || !config.modules.guild) return;

  const nameChanged = oldGuild.name !== newGuild.name;
  const vanityChanged = oldGuild.vanityURLCode !== newGuild.vanityURLCode;
  if (!nameChanged && !vanityChanged) return;

  const executor = await fetchAuditExecutor(
    newGuild,
    AuditLogEvent.GuildUpdate,
  );
  if (!executor || isAntinukeWhitelisted(newGuild, executor.id, "server_update")) return;

  if (nameChanged) {
    await newGuild
      .setName(oldGuild.name, "[Anti-Nuke] Reverted unauthorized server rename")
      .catch(() => { });
  }

  await punishExecutor(
    newGuild,
    config,
    executor,
    "Server Settings Tampering",
    `Unauthorized server update (${nameChanged ? `renamed "${oldGuild.name}" → "${newGuild.name}"` : "vanity/settings changed"}).`,
  );
});

async function handleEmojiOrStickerEvent(guild, auditType, label) {
  const config = getGuildConfig(guild.id);
  if (!config.enabled || !config.modules.emojis) return;

  const executor = await fetchAuditExecutor(guild, auditType);
  if (!executor || isAntinukeWhitelisted(guild, executor.id, "emoji_sticker")) return;

  const count = pushAction(`emoji:${guild.id}:${executor.id}`, 15000);
  if (count >= config.limits.emojiLimit) {
    await punishExecutor(
      guild,
      config,
      executor,
      `Mass ${label}`,
      `Performed **${count}** ${label.toLowerCase()} actions in 15 seconds.`,
    );
  }
}

client.on(Events.GuildEmojiDelete, (emoji) =>
  handleEmojiOrStickerEvent(emoji.guild, AuditLogEvent.EmojiDelete, "Emoji Delete"),
);
client.on(Events.GuildEmojiCreate, (emoji) =>
  handleEmojiOrStickerEvent(emoji.guild, AuditLogEvent.EmojiCreate, "Emoji Create"),
);
client.on(Events.GuildStickerDelete, (sticker) =>
  handleEmojiOrStickerEvent(sticker.guild, AuditLogEvent.StickerDelete, "Sticker Delete"),
);
client.on(Events.GuildStickerCreate, (sticker) =>
  handleEmojiOrStickerEvent(sticker.guild, AuditLogEvent.StickerCreate, "Sticker Create"),
);

// ============================================================================
// 6. MESSAGE HANDLER (SPAM SHIELD + %antinuke COMMANDS)
// ============================================================================

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;

  // Always run spam/raid shield first for non-whitelisted users
  await handleSpamProtection(message);

  const trimmed = message.content.trim();
  const guild = message.guild;

  // ============================================================================
  // %perms — Unified 4-Tier Role & Whitelist Manager (Member / Mod / Admin / Whitelist)
  // %setchannel / %route — Global Embed & Feature Channel Router
  // ============================================================================
  if (await perms.handlePermsCommand(message, PREFIX)) return;
  if (
    await channelRouter.handleChannelRouterCommand(message, PREFIX, {
      onRouteChanged(gid, feature, chId) {
        if (feature === "levelup") {
          levelMod.saveConfig(gid, { announceChannelId: chId, announceEnabled: Boolean(chId) || true });
        } else if (feature === "alllogs") {
          loggerMod.saveLogConfig(gid, { masterChannelId: chId, enabled: Boolean(chId) });
        } else if (feature === "study") {
          studyMod.saveConfig(gid, { logChannelId: chId });
        } else if (feature === "modlog") {
          modMod.saveConfig(gid, { logChannelId: chId });
        } else if (feature === "confessions") {
          confessMod.upsertConfig(gid, { channel_id: chId || "" });
        } else if (feature === "voicetotext") {
          vttMod.saveConfig(gid, { auto_channel_id: chId || "" });
        } else if (feature === "aimod") {
          aiModMod.saveConfig(gid, { log_channel_id: chId || "" });
        } else if (feature === "antiscam") {
          antiScamMod.saveConfig(gid, { log_channel_id: chId || "" });
        } else if (feature === "birthdays") {
          bdayMod.saveConfig(gid, { channel_id: chId || "" });
        } else if (feature === "mcbridge") {
          mcBridgeMod.saveConfig(gid, { channel_id: chId || "" });
        } else if (feature === "all") {
          confessMod.upsertConfig(gid, { channel_id: "" });
        }
      },
    })
  ) {
    return;
  }

  // ============================================================================
  // %botstatus / %suite — Live Bot Suite Health, Modules & Channel Routes
  // ============================================================================
  if (
    trimmed.toLowerCase() === `${PREFIX}botstatus` ||
    trimmed.toLowerCase() === `${PREFIX}suite` ||
    trimmed.toLowerCase().startsWith(`${PREFIX}suite `)
  ) {
    const memMb = (process.memoryUsage().rss / (1024 * 1024)).toFixed(1);
    const routes = channelRouter.loadGuildRoutes(guild.id);
    const configuredRoutes = Object.keys(channelRouter.VALID_ROUTES).filter(
      (k) => typeof routes[k] === "string" && routes[k],
    ).length;
    const totalRoutes = Object.keys(channelRouter.VALID_ROUTES).length;
    const apiChecks = [
      `Gemini AI: ${process.env.GEMINI_API_KEY ? "✅" : "⚠️"}`,
      `Valorant: ${process.env.HENRIK_API_KEY ? "✅" : "➖"}`,
      `Steam: ${process.env.STEAM_API_KEY ? "✅" : "➖"}`,
      `Clash: ${process.env.CLASH_ROYALE_API_KEY ? "✅" : "➖"}`,
      `GitHub: ${process.env.GITHUB_TOKEN ? "✅" : "⚡ Public"}`,
    ].join(" · ");

    const statusEmbed = new EmbedBuilder()
      .setColor(0x22c55e)
      .setTitle(`🟢 ${client.user.username} — Suite Health & Status`)
      .addFields(
        { name: "⏱️ Uptime", value: `**${formatUptime(client.uptime || 0)}**`, inline: true },
        { name: "📡 Ping", value: `**${Math.max(0, Math.round(client.ws.ping))} ms**`, inline: true },
        { name: "💾 Memory", value: `**${memMb} MB**`, inline: true },
        { name: "🧩 Modules Loaded", value: "**24 Active Modules** *(SuiteGuard ON)*", inline: true },
        { name: "📺 Dedicated Channels", value: `**${configuredRoutes} / ${totalRoutes}** bound (\`${PREFIX}setchannel list\`)`, inline: true },
        { name: "🌐 Servers", value: `**${client.guilds.cache.size}**`, inline: true },
        { name: "🔑 Integrations", value: apiChecks, inline: false },
      )
      .setFooter({ text: `Run ${PREFIX}help for all 21 command pages • ${PREFIX}setchannel create all for dedicated channels` })
      .setTimestamp();
    return message.reply({ embeds: [statusEmbed] });
  }

  // ============================================================================
  // %botlock status (Admin) | clear (Whitelist — Sensitive)
  // ============================================================================
  if (trimmed.toLowerCase().startsWith(`${PREFIX}botlock`)) {
    const blArgs = trimmed.split(/\s+/).slice(1);
    const blSub = (blArgs[0] || "status").toLowerCase();

    if (blSub === "clear" || blSub === "unlock" || blSub === "reset") {
      if (!(await perms.requireTierMessage(message, "whitelist", "force-clear active server locks"))) return;
      const removed = botLock.forceClearGuildLocks(guild.id);
      const stale = botLock.cleanupStaleLocks();
      return message.reply(
        `🔓 Cleared **${removed}** active lock(s) in **${guild.name}** (and **${stale}** stale PM2 lock(s) globally). All bots can operate normally again.`,
      );
    }

    if (!(await perms.requireTierMessage(message, "admin", "inspect active bot locks"))) return;
    const locks = botLock.listGuildLocks(guild.id);
    if (!locks.length) {
      return message.reply(
        `🟢 **No active bot locks in ${guild.name}.** All bots are idle and ready.\n*(Stale locks from PM2 restarts are cleared automatically.)*`,
      );
    }
    const lines = locks.map((l) => {
      const rem = Math.max(1, Math.ceil((l.expires_at - Date.now()) / 1000));
      return `• **${l.bot_name}** (\`PID ${l.pid}\`) — scope: \`${l.scope}\` · task: \`${l.task_name}\` · expires in **${rem}s**`;
    });
    return message.reply(
      `🔒 **Active Multi-Bot Locks in ${guild.name}:**\n${lines.join("\n")}\n\nUse \`%botlock clear\` (Whitelisted Role / Owner) to force-unlock this server.`,
    );
  }

  if (!trimmed.toLowerCase().startsWith(`${PREFIX}antinuke`)) return;

  const args = trimmed.slice(`${PREFIX}antinuke`.length).trim().split(/\s+/).filter(Boolean);
  const sub = (args[0] || "").toLowerCase();
  const config = getGuildConfig(guild.id);

  const isServerOwner = perms.isOwner(guild, message.author.id);
  const isAdmin = perms.isAdmin(message.member, message.author.id, guild);
  const isWhitelisted =
    isAntinukeWhitelisted(guild, message.author.id) ||
    perms.isWhitelisted(message.member, message.author.id, guild);
  const hasPanelPerm = isPanelWhitelisted(guild.id, guild.ownerId, message.author.id);

  // Admins may view help/status/logs, but ALL sensitive Anti-Nuke mutations require Whitelisted Role/User or Owner!
  const readOnlySubs = new Set(["", "help", "status", "logs"]);
  if (readOnlySubs.has(sub)) {
    if (!isServerOwner && !isAdmin && !isWhitelisted && !hasPanelPerm) {
      return message.reply(perms.denyMessage("admin", "view `%antinuke` status"));
    }
  } else if (!isServerOwner && !isWhitelisted && !hasPanelPerm) {
    return message.reply(perms.denyMessage("whitelist", "modify sensitive `%antinuke` security controls"));
  }

  // Help / overview if no subcommand
  if (!sub || sub === "help") {
    const embed = new EmbedBuilder()
      .setColor(0xff1e4b)
      .setTitle("🛡️ BattamizDill Anti-Nuke Command Center")
      .setDescription(
        [
          "`%antinuke setup #channel` — Set security logs channel & enable shield",
          "`%antinuke on | off` — Enable or disable Anti-Nuke in this server",
          "`%antinuke status` — View active protections, limits & whitelist",
          "`%antinuke punish <ban|kick|strip|timeout>` — Set nuker punishment",
          "`%antinuke toggle <module> <on|off>` — Toggle spam, mentions, links, channels, roles, bans, kicks, webhooks, bots, guild, emojis",
          "`%antinuke lockdown <on|off>` — Lock or unlock all text channels",
          "`%antinuke perms add|remove|list [@user|userId]` — Permanently grant/revoke **BOTH** Anti-Nuke + Panel perms (**Owner Only**)",
          "`%antinuke whitelist add|remove|list|addbots|removebots [@user]` — Manage Anti-Nuke whitelist (**Owner Only**)",
          "`%antinuke panel add|remove|list [@user|userId]` — Whitelist an admin to access the Website Dashboard Panel (**Owner Only**)",
          "`%antinuke logs [1-20]` — View recent blocked nuke attempts",
          "`%antinuke dc|t|b|k @user [duration/reason]` — Rapid moderation actions",
        ].join("\n"),
      )
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }

  // %antinuke setup #channel
  if (sub === "setup") {
    const ch = message.mentions.channels.first();
    if (!ch || !ch.isTextBased()) {
      return message.reply(
        "⚠️ Please mention a text channel.\n**Example:** `%antinuke setup #security-logs`",
      );
    }
    config.logChannelId = ch.id;
    config.enabled = true;
    saveGuildConfig(config);
    return message.reply(
      `✅ **Anti-Nuke Shield armed!** Security logs set to ${ch}.\nServer Owner is auto-whitelisted. Use \`%antinuke panel add @admin\` to grant Website Panel access.`,
    );
  }

  // %antinuke on | off
  if (sub === "on" || sub === "off") {
    if (!isServerOwner) {
      return message.reply("❌ Only the **Server Owner** can turn Anti-Nuke on or off.");
    }
    config.enabled = sub === "on";
    saveGuildConfig(config);
    return message.reply(
      config.enabled
        ? "🟢 **Anti-Nuke Shield is now ENABLED** for this server."
        : "🔴 **Anti-Nuke Shield is now DISABLED** for this server.",
    );
  }

  // %antinuke punish <ban|kick|strip|timeout>
  if (sub === "punish") {
    if (!isServerOwner) {
      return message.reply("❌ Only the **Server Owner** can change punishment mode.");
    }
    const mode = (args[1] || "").toLowerCase();
    if (!["ban", "kick", "strip", "timeout"].includes(mode)) {
      return message.reply(
        "⚠️ Usage: `%antinuke punish <ban|kick|strip|timeout>`",
      );
    }
    config.punishment = mode;
    saveGuildConfig(config);
    return message.reply(`✅ Anti-Nuke punishment set to **${mode.toUpperCase()}**.`);
  }

  // %antinuke toggle <module> <on|off>
  if (sub === "toggle") {
    const mod = (args[1] || "").toLowerCase();
    const state = (args[2] || "").toLowerCase();
    if (!(mod in DEFAULT_MODULES) || !["on", "off"].includes(state)) {
      return message.reply(
        `⚠️ Usage: \`%antinuke toggle <${Object.keys(DEFAULT_MODULES).join("|")}> <on|off>\``,
      );
    }
    config.modules[mod] = state === "on";
    saveGuildConfig(config);
    return message.reply(
      `✅ Module **${mod}** is now **${state.toUpperCase()}**.`,
    );
  }

  // %antinuke lockdown <on|off>
  if (sub === "lockdown") {
    const state = (args[1] || "").toLowerCase();
    if (!["on", "off"].includes(state)) {
      return message.reply("⚠️ Usage: `%antinuke lockdown on|off`");
    }
    const lock = state === "on";
    config.lockdown = lock;
    saveGuildConfig(config);
    const count = await applyLockdown(guild, lock);
    return message.reply(
      lock
        ? `🔒 **Emergency Lockdown ENABLED** across **${count}** text channel(s).`
        : `🔓 **Lockdown LIFTED** across **${count}** text channel(s).`,
    );
  }

  // %antinuke status
  if (sub === "status") {
    const wl = getAntinukeWhitelist(guild.id);
    const panelWl = getPanelWhitelist(guild.id);
    const modList = Object.entries(config.modules)
      .map(([k, v]) => `${v ? "🟢" : "🔴"} \`${k}\``)
      .join(" • ");

    const embed = new EmbedBuilder()
      .setColor(config.enabled ? 0x00e5ff : 0xff1e4b)
      .setTitle(`🛡️ Anti-Nuke Status — ${guild.name}`)
      .addFields(
        {
          name: "Shield",
          value: config.enabled ? "🟢 Active" : "🔴 Disabled",
          inline: true,
        },
        {
          name: "Punishment",
          value: `\`${config.punishment.toUpperCase()}\``,
          inline: true,
        },
        {
          name: "Lockdown",
          value: config.lockdown ? "🔒 ON" : "🔓 OFF",
          inline: true,
        },
        {
          name: "Logs Channel",
          value: config.logChannelId ? `<#${config.logChannelId}>` : "*Not set*",
          inline: true,
        },
        {
          name: "Anti-Nuke Whitelist",
          value: `${wl.length} user(s) + Owner`,
          inline: true,
        },
        {
          name: "Website Panel Whitelist",
          value: `${panelWl.length} admin(s) + Owner`,
          inline: true,
        },
        { name: "Protection Modules", value: modList },
      )
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }

  // %antinuke logs [count]
  if (sub === "logs") {
    const n = Math.min(Math.max(parseInt(args[1], 10) || 10, 1), 20);
    const logs = getRecentLogs(guild.id, n);
    if (!logs.length) {
      return message.reply("✅ No security incidents logged in this server.");
    }
    const lines = logs.map(
      (l) =>
        `• **${l.action}** — \`${l.executor_tag}\` → ${l.punishment} (<t:${Math.floor(new Date(l.created_at).getTime() / 1000)}:R>)`,
    );
    const embed = new EmbedBuilder()
      .setColor(0xff1e4b)
      .setTitle(`📜 Last ${logs.length} Anti-Nuke Event(s)`)
      .setDescription(lines.join("\n").slice(0, 4000))
      .setTimestamp();
    return message.reply({ embeds: [embed] });
  }

  // %antinuke whitelist add|remove|list|addbots|removebots
  if (sub === "whitelist") {
    const action = (args[1] || "").toLowerCase();
    if (action === "list") {
      const wl = getAntinukeWhitelist(guild.id);
      const list = wl.length
        ? wl.map((w) => `• <@${w.user_id}> (\`${w.user_id}\`)`).join("\n")
        : "*No extra users whitelisted (Server Owner is always whitelisted).*";
      return message.reply(`🛡️ **Anti-Nuke Whitelist:**\n${list}`);
    }

    if (!isServerOwner) {
      return message.reply(
        "❌ Only the **Server Owner** can modify the Anti-Nuke whitelist.",
      );
    }

    if (action === "addbots") {
      await guild.members.fetch().catch(() => { });
      let added = 0;
      for (const m of guild.members.cache.values()) {
        if (m.user.bot) {
          addAntinukeWhitelist(guild.id, m.id, message.author.id);
          added++;
        }
      }
      return message.reply(`✅ Whitelisted **${added}** bot(s) in this server.`);
    }

    if (action === "removebots") {
      await guild.members.fetch().catch(() => { });
      let removed = 0;
      for (const m of guild.members.cache.values()) {
        if (m.user.bot && removeAntinukeWhitelist(guild.id, m.id)) {
          removed++;
        }
      }
      return message.reply(
        `✅ Removed **${removed}** bot(s) from the Anti-Nuke whitelist.`,
      );
    }

    const targetId =
      message.mentions.users.first()?.id || (args[2] || "").replace(/\D/g, "");
    if (!/^\d{17,20}$/.test(targetId)) {
      return message.reply(
        "⚠️ Usage: `%antinuke whitelist <add|remove|list|addbots|removebots> [@user|userId]`",
      );
    }

    if (action === "add") {
      addAntinukeWhitelist(guild.id, targetId, message.author.id);
      return message.reply(
        `✅ Added <@${targetId}> to the Anti-Nuke whitelist.`,
      );
    }
    if (action === "remove") {
      removeAntinukeWhitelist(guild.id, targetId);
      return message.reply(
        `✅ Removed <@${targetId}> from the Anti-Nuke whitelist.`,
      );
    }
    return message.reply(
      "⚠️ Usage: `%antinuke whitelist <add|remove|list|addbots|removebots> [@user|userId]`",
    );
  }

  // %antinuke perms add|remove|list (Owner grants/revokes BOTH Anti-Nuke + Panel perms permanently)
  if (sub === "perms" || sub === "perm") {
    const action = (args[1] || "").toLowerCase();
    if (action === "list") {
      const wl = getAntinukeWhitelist(guild.id);
      const panelWl = getPanelWhitelist(guild.id);
      const wlText = wl.length
        ? wl.map((w) => `• <@${w.user_id}> (\`${w.user_id}\`)`).join("\n")
        : "*None*";
      const panelText = panelWl.length
        ? panelWl.map((w) => `• <@${w.user_id}> (\`${w.user_id}\`)`).join("\n")
        : "*None*";
      return message.reply(
        `🔐 **Saved Anti-Nuke Permissions (Persisted Across Restarts):**\n**Anti-Nuke Whitelist:**\n${wlText}\n\n**Website Panel Access:**\n${panelText}`,
      );
    }

    if (!isServerOwner) {
      return message.reply(
        "❌ Only the **Server Owner** can grant or revoke permanent Anti-Nuke permissions.",
      );
    }

    const targetId =
      message.mentions.users.first()?.id || (args[2] || "").replace(/\D/g, "");
    if (!/^\d{17,20}$/.test(targetId)) {
      return message.reply(
        "⚠️ Usage: `%antinuke perms <add|remove|list> [@user|userId]`",
      );
    }

    if (action === "add") {
      addAntinukeWhitelist(guild.id, targetId, message.author.id);
      addPanelWhitelist(guild.id, targetId, message.author.id);
      return message.reply(
        `✅ Permanently granted **Anti-Nuke Whitelist + Website Panel** permissions to <@${targetId}> for **${guild.name}** (saved to disk).`,
      );
    }
    if (action === "remove") {
      removeAntinukeWhitelist(guild.id, targetId);
      removePanelWhitelist(guild.id, targetId);
      return message.reply(
        `🚫 Permanently revoked **Anti-Nuke Whitelist + Website Panel** permissions from <@${targetId}> for **${guild.name}**.`,
      );
    }
    return message.reply(
      "⚠️ Usage: `%antinuke perms <add|remove|list> [@user|userId]`",
    );
  }

  // %antinuke panel add|remove|list (Owner whitelists admins for Website Dashboard Panel)
  if (sub === "panel") {
    const action = (args[1] || "").toLowerCase();
    if (action === "list") {
      const list = getPanelWhitelist(guild.id);
      const body = list.length
        ? list.map((w) => `• <@${w.user_id}> (\`${w.user_id}\`)`).join("\n")
        : "*Only the Server Owner currently has Website Panel access.*";
      return message.reply(`🌐 **Website Dashboard Panel Whitelist:**\n${body}`);
    }

    if (!isServerOwner) {
      return message.reply(
        "❌ Only the **Server Owner** can grant or revoke Website Panel access.",
      );
    }

    const targetId =
      message.mentions.users.first()?.id || (args[2] || "").replace(/\D/g, "");
    if (!/^\d{17,20}$/.test(targetId)) {
      return message.reply(
        "⚠️ Usage: `%antinuke panel <add|remove|list> [@user|userId]`",
      );
    }

    if (action === "add") {
      addPanelWhitelist(guild.id, targetId, message.author.id);
      return message.reply(
        `✅ Granted Website Panel access to <@${targetId}> for **${guild.name}**.`,
      );
    }
    if (action === "remove") {
      removePanelWhitelist(guild.id, targetId);
      return message.reply(
        `🚫 Revoked Website Panel access from <@${targetId}> for **${guild.name}**.`,
      );
    }
    return message.reply(
      "⚠️ Usage: `%antinuke panel <add|remove|list> [@user|userId]`",
    );
  }

  // Rapid Moderation Actions: dc, t, b, k
  if (["dc", "t", "b", "k"].includes(sub)) {
    const targetMember =
      message.mentions.members.first() ||
      (args[1]
        ? await guild.members.fetch(args[1].replace(/\D/g, "")).catch(() => null)
        : null);

    if (!targetMember) {
      return message.reply(
        `⚠️ Please mention a valid user. Example: \`%antinuke ${sub} @User\``,
      );
    }

    if (sub === "dc") {
      if (!targetMember.voice?.channel) {
        return message.reply("⚠️ That user is not in a voice channel.");
      }
      await targetMember.voice.disconnect(`Disconnected by ${message.author.tag}`);
      return message.reply(`🔇 Disconnected **${targetMember.user.tag}** from voice chat.`);
    }

    if (sub === "t") {
      const durationStr = args[2] || "10m";
      const durationMs = ms(durationStr);
      if (!durationMs || durationMs < 1000 || durationMs > 28 * 24 * 60 * 60 * 1000) {
        return message.reply("⚠️ Provide a valid duration like `10m`, `1h`, or `1d`.");
      }
      await targetMember.timeout(
        durationMs,
        `Timed out by ${message.author.tag} via Anti-Nuke`,
      );
      return message.reply(
        `⏱️ Timed out **${targetMember.user.tag}** for **${durationStr}**.`,
      );
    }

    if (sub === "b") {
      const reason = args.slice(2).join(" ") || `Banned by ${message.author.tag}`;
      await guild.bans.create(targetMember.id, { reason });
      return message.reply(`🔨 Banned **${targetMember.user.tag}**.`);
    }

    if (sub === "k") {
      const reason = args.slice(2).join(" ") || `Kicked by ${message.author.tag}`;
      await targetMember.kick(reason);
      return message.reply(`👢 Kicked **${targetMember.user.tag}**.`);
    }
  }
});

// ============================================================================
// 7. BUILT-IN WEBSITE DASHBOARD REST API (Discord OAuth Verification)
// ============================================================================

const oauthCache = new Map(); // token -> { user, guilds, exp }
const OAUTH_CACHE_MAX = 500;

async function verifyDiscordUser(authHeader) {
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  if (!token || token.length > 512 || /[\s\r\n]/.test(token)) return null;

  const cached = oauthCache.get(token);
  if (cached && cached.exp > Date.now()) {
    return cached;
  }

  try {
    const [userRes, guildsRes] = await Promise.all([
      fetch("https://discord.com/api/v10/users/@me", {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000),
      }),
      fetch("https://discord.com/api/v10/users/@me/guilds", {
        headers: { Authorization: `Bearer ${token}` },
        signal: AbortSignal.timeout(8000),
      }),
    ]);

    if (!userRes.ok || !guildsRes.ok) return null;
    const user = await userRes.json();
    const guilds = await guildsRes.json();
    if (!user?.id || !Array.isArray(guilds)) return null;

    if (oauthCache.size >= OAUTH_CACHE_MAX) {
      const now = Date.now();
      for (const [k, v] of oauthCache.entries()) {
        if (v.exp <= now) oauthCache.delete(k);
      }
      if (oauthCache.size >= OAUTH_CACHE_MAX) {
        const oldest = oauthCache.keys().next().value;
        if (oldest) oauthCache.delete(oldest);
      }
    }

    const entry = { user, guilds, exp: Date.now() + 45_000 };
    oauthCache.set(token, entry);
    return entry;
  } catch {
    return null;
  }
}

const DEFAULT_ALLOWED_ORIGINS = [
  "https://battamizdill.com",
  "https://www.battamizdill.com",
  "https://battamizdill.pages.dev",
  "https://battamizdill.info",
  "https://www.battamizdill.info",
  "https://nova.battamizdill.com",
  "http://localhost:3000",
  "http://localhost:5173",
];

const ENV_ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGIN || "")
  .split(",")
  .map((o) => o.trim().replace(/\/+$/, ""))
  .filter(Boolean);

const ALLOWED_ORIGINS = Array.from(
  new Set(ENV_ALLOWED_ORIGINS.length > 0 ? ENV_ALLOWED_ORIGINS : DEFAULT_ALLOWED_ORIGINS),
);

const apiRateTracker = new Map(); // ip -> number[]
const API_RATE_MAX_IPS = 2000;
setInterval(() => {
  const now = Date.now();
  for (const [ip, hits] of apiRateTracker.entries()) {
    const alive = hits.filter((ts) => now - ts < 60_000);
    if (alive.length === 0) apiRateTracker.delete(ip);
    else apiRateTracker.set(ip, alive);
  }
  for (const [k, v] of oauthCache.entries()) {
    if (v.exp <= now) oauthCache.delete(k);
  }
}, 120_000).unref?.();

function resolveCorsOrigin(req) {
  const reqOrigin = String(req?.headers?.origin || "").replace(/\/+$/, "");
  if (reqOrigin && ALLOWED_ORIGINS.includes(reqOrigin)) return reqOrigin;
  return ALLOWED_ORIGINS[0];
}

function getSecurityHeaders(req) {
  return {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": resolveCorsOrigin(req),
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
    "Content-Security-Policy": "default-src 'none'; frame-ancestors 'none'",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
  };
}

function checkApiRateLimit(req) {
  const ip =
    String(req.headers["cf-connecting-ip"] || "").trim() ||
    String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() ||
    req.socket?.remoteAddress ||
    "unknown";
  const now = Date.now();
  const isWrite = req.method === "POST" || req.method === "DELETE" || req.method === "PUT";
  const limit = isWrite ? 45 : 90;
  const recent = (apiRateTracker.get(ip) || []).filter((ts) => now - ts < 60_000);
  if (recent.length >= limit) {
    apiRateTracker.set(ip, recent);
    return false;
  }
  if (apiRateTracker.size >= API_RATE_MAX_IPS && !apiRateTracker.has(ip)) {
    const oldestIp = apiRateTracker.keys().next().value;
    if (oldestIp) apiRateTracker.delete(oldestIp);
  }
  recent.push(now);
  apiRateTracker.set(ip, recent);
  return true;
}

function sendJson(res, status, data, req = null) {
  res.writeHead(status, getSecurityHeaders(req || res.__req));
  res.end(JSON.stringify(data));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      req.destroy();
      reject(new Error("Request body timed out"));
    }, 10_000);

    req.on("data", (chunk) => {
      if (settled) return;
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buf.length;
      if (totalBytes > 250_000) {
        settled = true;
        clearTimeout(timer);
        req.destroy();
        reject(new Error("Body too large"));
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on("error", (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(err);
    });
  });
}

async function enrichWhitelistEntries(guild, entries) {
  const results = [];
  for (const row of entries) {
    let username = null;
    let avatar = null;
    let isBot = false;
    const cachedMember = guild.members.cache.get(row.user_id);
    if (cachedMember?.user) {
      username = cachedMember.user.tag || cachedMember.user.username;
      avatar = cachedMember.user.displayAvatarURL({ size: 64 });
      isBot = Boolean(cachedMember.user.bot);
    } else {
      try {
        const u = await client.users.fetch(row.user_id);
        username = u.tag || u.username;
        avatar = u.displayAvatarURL({ size: 64 });
        isBot = Boolean(u.bot);
      } catch {
        username = null;
      }
    }
    results.push({ ...row, username, avatar, isBot });
  }
  return results;
}

const apiServer = http.createServer(async (req, res) => {
  res.__req = req;

  if (req.method === "OPTIONS") {
    res.writeHead(204, getSecurityHeaders(req));
    return res.end();
  }

  if (!checkApiRateLimit(req)) {
    return sendJson(res, 429, { error: "Too many requests. Please slow down." }, req);
  }

  const url = new URL(req.url, `http://localhost:${DASHBOARD_PORT}`);
  const pathname = url.pathname;

  if (pathname.startsWith("/api/gamestats")) {
    const handled = await gameStatsMod.handleApiRequest(req, res, pathname, url, readJsonBody, sendJson);
    if (handled) return;
  }

  if (pathname === "/api/mcbridge/chat" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const out = await mcBridgeMod.handleIncomingMcChat(body);
      return sendJson(res, out.status, out.body);
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  if (pathname === "/api/health" && req.method === "GET") {
    let totalMembers = 0;
    for (const g of client.guilds.cache.values()) {
      totalMembers += g.memberCount || 0;
    }
    const incidentsRow = db
      .prepare("SELECT COUNT(*) AS total FROM security_logs")
      .get();

    return sendJson(res, 200, {
      ok: true,
      botTag: client.user?.tag || null,
      botId: client.user?.id || null,
      botAvatar: client.user?.displayAvatarURL({ size: 128 }) || null,
      guildsCount: client.guilds.cache.size,
      totalMembers,
      pingMs: Math.max(0, Math.round(client.ws.ping || 0)),
      uptimeSec: Math.floor(process.uptime()),
      blockedIncidentsTotal: incidentsRow?.total || 0,
      suiteModules: [
        "antinuke",
        "backup",
        "tickets",
        "tempvc",
        "moderation",
        "leveling",
        "verification",
        "automation",
      ],
    });
  }

  // Public Server Leaderboard API (for battamizdill.com showcase & live rank boards)
  const publicLbMatch = pathname.match(/^\/api\/leaderboard\/(\d{17,20})$/);
  if (publicLbMatch && req.method === "GET") {
    const lbGuildId = publicLbMatch[1];
    const lbGuild = client.guilds.cache.get(lbGuildId);
    if (!lbGuild) {
      return sendJson(res, 404, { error: "Server not found or bot not present." });
    }
    const sort = url.searchParams.get("sort") || "xp";
    const rows = levelMod.getLeaderboard(lbGuildId, sort, 25);
    return sendJson(res, 200, {
      guild: {
        id: lbGuild.id,
        name: lbGuild.name,
        icon: lbGuild.icon,
        memberCount: lbGuild.memberCount,
      },
      sort,
      leaderboard: rows,
    });
  }

  // All remaining routes require a verified Discord OAuth Bearer token
  const auth = await verifyDiscordUser(req.headers.authorization);
  if (!auth) {
    return sendJson(res, 401, { error: "Invalid or expired Discord session" });
  }

  const isGlobalOwner = globalOwnerIDs.includes(auth.user.id);
  const adminGuildsMap = new Map();
  for (const g of auth.guilds) {
    let hasAdminPerm = Boolean(g.owner);
    try {
      hasAdminPerm = hasAdminPerm || (BigInt(g.permissions) & 0x8n) === 0x8n;
    } catch { }
    if (hasAdminPerm || (isGlobalOwner && client.guilds.cache.has(g.id))) {
      adminGuildsMap.set(g.id, g);
    }
  }
  // Global Bot Owners (e.g. 644230438746980355) can manage EVERY server the bot is in!
  if (isGlobalOwner) {
    for (const botGuild of client.guilds.cache.values()) {
      if (!adminGuildsMap.has(botGuild.id)) {
        adminGuildsMap.set(botGuild.id, {
          id: botGuild.id,
          name: botGuild.name,
          icon: botGuild.icon,
          owner: true,
          features: Array.isArray(botGuild.features) ? botGuild.features : [],
        });
      }
    }
  }
  const adminGuilds = Array.from(adminGuildsMap.values());

  // GET /api/guilds — List all Discord servers where the user is Owner, Admin, or Global Bot Owner
  if (pathname === "/api/guilds" && req.method === "GET") {
    const banDisabled = getBanDisabledSet();
    const list = adminGuilds.map((g) => {
      const botGuild = client.guilds.cache.get(g.id);
      const isOwner = Boolean(g.owner || botGuild?.ownerId === auth.user.id || isGlobalOwner);
      const whitelisted = isPanelWhitelisted(
        g.id,
        botGuild?.ownerId || (g.owner ? auth.user.id : null),
        auth.user.id,
      );
      const cfg = botGuild ? getGuildConfig(g.id) : null;

      return {
        id: g.id,
        name: g.name,
        icon: g.icon,
        features: Array.isArray(g.features) ? g.features : [],
        isOwner,
        botPresent: Boolean(botGuild),
        memberCount: botGuild?.memberCount || null,
        boostTier: botGuild?.premiumTier ?? 0,
        shieldArmed: cfg ? Boolean(cfg.enabled) : null,
        lockdownActive: cfg ? Boolean(cfg.lockdown) : false,
        isPanelWhitelisted: whitelisted,
        banStopped: banDisabled.has(g.id),
      };
    });

    return sendJson(res, 200, { user: auth.user, guilds: list });
  }

  // Guild-specific routes: /api/guilds/:guildId/<action>
  const match = pathname.match(
    /^\/api\/guilds\/(\d{17,20})\/(panel|config|whitelist|test-log|quick-action|backups|tickets|tempvc|moderation|leveling|verification|automation|analytics)$/,
  );
  if (!match) {
    return sendJson(res, 404, { error: "Not found" });
  }

  const [, guildId, action] = match;
  const userGuild = adminGuilds.find((g) => g.id === guildId);
  if (!userGuild && !isGlobalOwner) {
    return sendJson(res, 403, { error: "You are not an Administrator in this server" });
  }

  const botGuild = client.guilds.cache.get(guildId);
  if (!botGuild) {
    return sendJson(res, 404, {
      error: "Bot is not in this server yet — invite the bot first",
    });
  }

  const isOwner =
    Boolean(userGuild?.owner) ||
    botGuild.ownerId === auth.user.id ||
    isGlobalOwner;
  const hasPanelAccess = isPanelWhitelisted(guildId, botGuild.ownerId, auth.user.id);

  if (!hasPanelAccess) {
    return sendJson(res, 403, {
      error: "Owner whitelist required",
      needsOwnerWhitelist: true,
      ownerCommand: `%antinuke panel add ${auth.user.id}`,
    });
  }

  // GET /api/guilds/:guildId/panel
  if (action === "panel" && req.method === "GET") {
    const config = getGuildConfig(guildId);
    const channels = botGuild.channels.cache
      .filter(
        (c) =>
          c.type === ChannelType.GuildText ||
          c.type === ChannelType.GuildAnnouncement,
      )
      .map((c) => ({
        id: c.id,
        name: c.name,
        parentName: c.parent?.name || null,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const categories = botGuild.channels.cache
      .filter((c) => c.type === ChannelType.GuildCategory)
      .map((c) => ({ id: c.id, name: c.name }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const voiceChannels = botGuild.channels.cache
      .filter((c) => c.type === ChannelType.GuildVoice)
      .map((c) => ({ id: c.id, name: c.name, parentName: c.parent?.name || null }))
      .sort((a, b) => a.name.localeCompare(b.name));

    const categoryCount = categories.length;

    const roles = botGuild.roles.cache
      .filter((r) => r.id !== botGuild.id)
      .sort((a, b) => b.position - a.position)
      .slice(0, 40)
      .map((r) => ({
        id: r.id,
        name: r.name,
        color: r.hexColor,
        managed: Boolean(r.managed),
        isDangerous: DANGEROUS_PERMS.some((p) => r.permissions.has(p)),
      }));

    let ownerTag = botGuild.ownerId;
    try {
      const ownerMember = await botGuild.fetchOwner();
      ownerTag = ownerMember.user.tag || ownerMember.user.username;
    } catch { }

    const botCount = botGuild.members.cache.filter((m) => m.user.bot).size;

    const [antinukeWhitelist, panelWhitelist] = await Promise.all([
      enrichWhitelistEntries(botGuild, getAntinukeWhitelist(guildId)),
      enrichWhitelistEntries(botGuild, getPanelWhitelist(guildId)),
    ]);

    return sendJson(res, 200, {
      guild: {
        id: botGuild.id,
        name: botGuild.name,
        icon: botGuild.icon,
        ownerId: botGuild.ownerId,
        ownerTag,
        memberCount: botGuild.memberCount,
        botCount,
        roleCount: Math.max(0, botGuild.roles.cache.size - 1),
        channelCount: botGuild.channels.cache.size,
        categoryCount,
        boostTier: botGuild.premiumTier || 0,
        boostCount: botGuild.premiumSubscriptionCount || 0,
        vanityURLCode: botGuild.vanityURLCode || null,
        createdAt: botGuild.createdAt?.toISOString() || null,
      },
      isOwner,
      config,
      banStopped: getBanDisabledSet().has(guildId),
      antinukeWhitelist,
      panelWhitelist,
      channels,
      categories,
      voiceChannels,
      roles,
      logs: getRecentLogs(guildId, 30),
      suite: {
        backups: backupMod.listBackups(guildId),
        backupSettings: backupMod.getBackupSettings(guildId),
        tickets: ticketsMod.getOverview(guildId),
        tempvc: tempVcMod.getOverview(guildId),
        moderation: modMod.getOverview(guildId),
        leveling: levelMod.getOverview(guildId),
        verification: verifyMod.getOverview(guildId),
        automation: autoMod.getOverview(guildId),
      },
    });
  }

  // POST /api/guilds/:guildId/config
  if (action === "config" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const config = getGuildConfig(guildId);

      if (typeof body.enabled === "boolean") config.enabled = body.enabled;
      if (
        typeof body.punishment === "string" &&
        ["ban", "kick", "strip", "timeout"].includes(body.punishment)
      ) {
        config.punishment = body.punishment;
      }
      if (typeof body.logChannelId === "string" || body.logChannelId === null) {
        config.logChannelId = body.logChannelId || null;
      }
      if (body.modules && typeof body.modules === "object") {
        for (const key of Object.keys(DEFAULT_MODULES)) {
          if (typeof body.modules[key] === "boolean") {
            config.modules[key] = body.modules[key];
          }
        }
      }
      if (body.limits && typeof body.limits === "object") {
        for (const key of Object.keys(DEFAULT_LIMITS)) {
          const val = Number(body.limits[key]);
          if (Number.isFinite(val) && val >= 1 && val <= 60000) {
            config.limits[key] = val;
          }
        }
      }
      if (typeof body.lockdown === "boolean" && body.lockdown !== config.lockdown) {
        config.lockdown = body.lockdown;
        await applyLockdown(botGuild, config.lockdown);
      }
      if (typeof body.banStopped === "boolean") {
        setBanDisabledForGuild(guildId, body.banStopped);
      }

      saveGuildConfig(config);
      return sendJson(res, 200, {
        ok: true,
        config,
        banStopped: getBanDisabledSet().has(guildId),
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // POST /api/guilds/:guildId/whitelist (Server Owner Only)
  if (action === "whitelist" && req.method === "POST") {
    if (!isOwner) {
      return sendJson(res, 403, {
        error: "Only the Server Owner can edit whitelists",
      });
    }

    try {
      const body = await readJsonBody(req);
      const listType = body.type; // "panel" | "antinuke"
      const op = body.op; // "add" | "remove" | "addbots"

      if (listType === "antinuke" && op === "addbots") {
        await botGuild.members.fetch().catch(() => { });
        let added = 0;
        for (const m of botGuild.members.cache.values()) {
          if (m.user.bot) {
            addAntinukeWhitelist(guildId, m.id, auth.user.id);
            added++;
          }
        }
        const [antinukeWhitelist, panelWhitelist] = await Promise.all([
          enrichWhitelistEntries(botGuild, getAntinukeWhitelist(guildId)),
          enrichWhitelistEntries(botGuild, getPanelWhitelist(guildId)),
        ]);
        return sendJson(res, 200, {
          ok: true,
          addedBots: added,
          antinukeWhitelist,
          panelWhitelist,
        });
      }

      const userId = String(body.userId || "").replace(/\D/g, "");

      if (!["panel", "antinuke"].includes(listType) || !["add", "remove"].includes(op)) {
        return sendJson(res, 400, { error: "Invalid whitelist operation" });
      }
      if (!/^\d{17,20}$/.test(userId)) {
        return sendJson(res, 400, { error: "Provide a valid 17–20 digit Discord User ID" });
      }

      if (listType === "panel") {
        if (op === "add") addPanelWhitelist(guildId, userId, auth.user.id);
        else removePanelWhitelist(guildId, userId);
      } else {
        if (op === "add") addAntinukeWhitelist(guildId, userId, auth.user.id);
        else removeAntinukeWhitelist(guildId, userId);
      }

      const [antinukeWhitelist, panelWhitelist] = await Promise.all([
        enrichWhitelistEntries(botGuild, getAntinukeWhitelist(guildId)),
        enrichWhitelistEntries(botGuild, getPanelWhitelist(guildId)),
      ]);

      return sendJson(res, 200, {
        ok: true,
        antinukeWhitelist,
        panelWhitelist,
      });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // POST /api/guilds/:guildId/test-log — Send verification embed to #security-logs
  if (action === "test-log" && req.method === "POST") {
    const config = getGuildConfig(guildId);
    if (!config.logChannelId) {
      return sendJson(res, 400, {
        error: "Select a Security Logs channel first before sending a test alert.",
      });
    }
    const ch = botGuild.channels.cache.get(config.logChannelId);
    if (!ch || !ch.isTextBased()) {
      return sendJson(res, 404, { error: "Configured log channel not found or inaccessible." });
    }
    const embed = new EmbedBuilder()
      .setColor(0x00e5ff)
      .setTitle("🛡️ Anti-Nuke Dashboard Connection Verified")
      .setDescription(
        `Test alert triggered from the **BattamizDill Web Control Panel** by **${auth.user.username}**.`,
      )
      .addFields(
        { name: "Shield Status", value: config.enabled ? "🟢 Armed" : "🔴 Off", inline: true },
        { name: "Punishment", value: `\`${config.punishment.toUpperCase()}\``, inline: true },
      )
      .setTimestamp();

    await ch.send({ embeds: [embed] });
    recordSecurityLog(
      guildId,
      "Dashboard Test Alert",
      { id: auth.user.id, username: auth.user.username },
      `Verified #${ch.name} log webhook from web panel.`,
      "✅ Delivered",
    );
    return sendJson(res, 200, { ok: true, logs: getRecentLogs(guildId, 30) });
  }

  // POST /api/guilds/:guildId/quick-action — Ban or Timeout by User ID from Web Panel
  if (action === "quick-action" && req.method === "POST") {
    try {
      const body = await readJsonBody(req);
      const op = String(body.op || "").toLowerCase();
      const targetId = String(body.userId || "").replace(/\D/g, "");
      const reason =
        String(body.reason || "").trim().slice(0, 200) ||
        `Web Panel action by ${auth.user.username}`;

      if (!/^\d{17,20}$/.test(targetId)) {
        return sendJson(res, 400, { error: "Provide a valid 17–20 digit Discord User ID." });
      }
      if (targetId === botGuild.ownerId) {
        return sendJson(res, 403, { error: "Cannot moderate the Server Owner." });
      }

      if (op === "ban") {
        await botGuild.bans.create(targetId, { reason });
        recordSecurityLog(
          guildId,
          "Web Panel ID Ban",
          { id: auth.user.id, username: auth.user.username },
          `Banned User ID \`${targetId}\` (${reason})`,
          "🔨 Banned",
        );
        return sendJson(res, 200, {
          ok: true,
          message: `Banned user ${targetId}`,
          logs: getRecentLogs(guildId, 30),
        });
      }

      if (op === "timeout") {
        const durationStr = String(body.duration || "10m");
        const durationMs = ms(durationStr);
        if (!durationMs || durationMs < 1000 || durationMs > 28 * 24 * 60 * 60 * 1000) {
          return sendJson(res, 400, { error: "Invalid timeout duration (use e.g. 10m, 1h, 1d)." });
        }
        const member = await botGuild.members.fetch(targetId).catch(() => null);
        if (!member) {
          return sendJson(res, 404, { error: "Member not found in this server." });
        }
        await member.timeout(durationMs, reason);
        recordSecurityLog(
          guildId,
          "Web Panel Timeout",
          { id: auth.user.id, username: auth.user.username },
          `Timed out ${member.user.tag} for ${durationStr} (${reason})`,
          `⏱️ ${durationStr} Timeout`,
        );
        return sendJson(res, 200, {
          ok: true,
          message: `Timed out ${member.user.tag} for ${durationStr}`,
          logs: getRecentLogs(guildId, 30),
        });
      }

      return sendJson(res, 400, { error: "Unsupported quick action" });
    } catch (err) {
      return sendJson(res, 400, { error: err.message });
    }
  }

  // ==================== 1. SERVER BACKUPS & NUKE RECOVERY ====================
  if (action === "backups") {
    if (req.method === "GET") {
      return sendJson(res, 200, {
        backups: backupMod.listBackups(guildId),
        settings: backupMod.getBackupSettings(guildId),
      });
    }
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        const op = String(body.op || "").toLowerCase();
        if (op === "create") {
          const bkp = await backupMod.createBackup(
            botGuild,
            body.label || "Web Panel Snapshot",
            auth.user.username,
          );
          return sendJson(res, 200, {
            ok: true,
            backup: bkp,
            backups: backupMod.listBackups(guildId),
            settings: backupMod.getBackupSettings(guildId),
          });
        }
        if (op === "restore") {
          if (!isOwner) return sendJson(res, 403, { error: "Only the Server Owner can restore backups." });
          const stats = await backupMod.restoreBackup(botGuild, String(body.backupId || ""), {
            clearExisting: Boolean(body.clearExisting),
            requestedBy: auth.user.username,
          });
          return sendJson(res, 200, { ok: true, stats, backups: backupMod.listBackups(guildId) });
        }
        if (op === "delete") {
          if (!isOwner) return sendJson(res, 403, { error: "Only the Server Owner can delete backups." });
          backupMod.deleteBackup(guildId, String(body.backupId || ""));
          return sendJson(res, 200, { ok: true, backups: backupMod.listBackups(guildId) });
        }
        if (op === "auto") {
          backupMod.setAutoBackup(guildId, Boolean(body.enabled));
          return sendJson(res, 200, { ok: true, settings: backupMod.getBackupSettings(guildId) });
        }
        return sendJson(res, 400, { error: "Unsupported backup operation" });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // ==================== 2. TICKETS & HTML TRANSCRIPTS ====================
  if (action === "tickets") {
    if (req.method === "GET") return sendJson(res, 200, ticketsMod.getOverview(guildId));
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        if (body.op === "send-panel") {
          const chId = body.channelId || ticketsMod.getConfig(guildId).panel_channel_id;
          if (!chId) return sendJson(res, 400, { error: "Select a panel channel first." });
          await ticketsMod.sendTicketPanel(botGuild, chId);
          return sendJson(res, 200, { ok: true, ...ticketsMod.getOverview(guildId) });
        }
        ticketsMod.saveConfig(guildId, body);
        return sendJson(res, 200, { ok: true, ...ticketsMod.getOverview(guildId) });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // ==================== 3. JOIN-TO-CREATE TEMP VC ("VC MASTER") ====================
  if (action === "tempvc") {
    if (req.method === "GET") return sendJson(res, 200, tempVcMod.getOverview(guildId));
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        if (body.op === "auto-setup") {
          await tempVcMod.autoSetupTempVc(botGuild, body.categoryId || null);
          return sendJson(res, 200, { ok: true, ...tempVcMod.getOverview(guildId) });
        }
        tempVcMod.saveConfig(guildId, body);
        return sendJson(res, 200, { ok: true, ...tempVcMod.getOverview(guildId) });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // ==================== 4. MODERATION CASES & EVENT LOGS ====================
  if (action === "moderation") {
    if (req.method === "GET") return sendJson(res, 200, modMod.getOverview(guildId));
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        if (body.op === "clearwarn") {
          const targetId = String(body.userId || "").replace(/\D/g, "");
          db.prepare(
            "UPDATE mod_cases SET active = 0 WHERE guild_id = ? AND target_id = ? AND action = 'WARN' AND active = 1",
          ).run(guildId, targetId);
          return sendJson(res, 200, { ok: true, ...modMod.getOverview(guildId) });
        }
        modMod.saveConfig(guildId, body);
        return sendJson(res, 200, { ok: true, ...modMod.getOverview(guildId) });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // ==================== 5. LEVELING, VOICE XP & ECONOMY ====================
  if (action === "leveling") {
    if (req.method === "GET") {
      const sort = url.searchParams.get("sort") || "xp";
      const ov = levelMod.getOverview(guildId);
      ov.leaderboard = levelMod.getLeaderboard(guildId, sort, 25);
      return sendJson(res, 200, ov);
    }
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        if (body.op === "add-role") {
          const lvl = parseInt(body.level, 10);
          const roleId = String(body.roleId || "").replace(/\D/g, "");
          if (Number.isNaN(lvl) || lvl < 1 || !/^\d{17,20}$/.test(roleId)) {
            return sendJson(res, 400, { error: "Provide valid level (>=1) and role." });
          }
          levelMod.setLevelRole(guildId, lvl, roleId);
          return sendJson(res, 200, { ok: true, ...levelMod.getOverview(guildId) });
        }
        if (body.op === "del-role") {
          levelMod.deleteLevelRole(guildId, parseInt(body.level, 10));
          return sendJson(res, 200, { ok: true, ...levelMod.getOverview(guildId) });
        }
        levelMod.saveConfig(guildId, body);
        return sendJson(res, 200, { ok: true, ...levelMod.getOverview(guildId) });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // ==================== 6. ALT-ACCOUNT & RAID VERIFICATION GATE ====================
  if (action === "verification") {
    if (req.method === "GET") return sendJson(res, 200, verifyMod.getOverview(guildId));
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        if (body.op === "send-panel") {
          const chId = body.channelId || verifyMod.getConfig(guildId).verifyChannelId;
          if (!chId) return sendJson(res, 400, { error: "Select a verification channel first." });
          await verifyMod.sendVerifyPanel(botGuild, chId);
          return sendJson(res, 200, { ok: true, ...verifyMod.getOverview(guildId) });
        }
        verifyMod.saveConfig(guildId, body);
        return sendJson(res, 200, { ok: true, ...verifyMod.getOverview(guildId) });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // ==================== 7. WEB EMBED BUILDER, SELF-ROLES & AUTO-RESPONDER ====================
  if (action === "automation") {
    if (req.method === "GET") return sendJson(res, 200, autoMod.getOverview(guildId));
    if (req.method === "POST") {
      try {
        const body = await readJsonBody(req);
        const op = String(body.op || "");
        if (op === "send-embed") {
          const resData = await autoMod.sendRichEmbed(botGuild, body.channelId, body.embed || body, auth.user.username);
          return sendJson(res, 200, { ok: true, sent: resData });
        }
        if (op === "send-selfrole") {
          const resData = await autoMod.sendSelfRoleMenu(botGuild, body.channelId, body, auth.user.username);
          return sendJson(res, 200, { ok: true, sent: resData });
        }
        if (op === "ar-add") {
          autoMod.addAutoResponder(guildId, body);
          return sendJson(res, 200, { ok: true, ...autoMod.getOverview(guildId) });
        }
        if (op === "ar-del") {
          autoMod.deleteAutoResponder(guildId, Number(body.id));
          return sendJson(res, 200, { ok: true, ...autoMod.getOverview(guildId) });
        }
        if (op === "ar-toggle") {
          autoMod.toggleAutoResponder(guildId, Number(body.id), Boolean(body.enabled));
          return sendJson(res, 200, { ok: true, ...autoMod.getOverview(guildId) });
        }
        if (op === "schedule-add") {
          autoMod.addSchedule(guildId, body, auth.user.username);
          return sendJson(res, 200, { ok: true, ...autoMod.getOverview(guildId) });
        }
        if (op === "schedule-del") {
          autoMod.deleteSchedule(guildId, Number(body.id));
          return sendJson(res, 200, { ok: true, ...autoMod.getOverview(guildId) });
        }
        return sendJson(res, 400, { error: "Unsupported automation operation" });
      } catch (err) {
        return sendJson(res, 400, { error: err.message });
      }
    }
  }

  // GET /api/guilds/:guildId/analytics
  if (action === "analytics" && req.method === "GET") {
    return sendJson(res, 200, { ok: true, ...analyticsMod.getGuildOverview(guildId) });
  }

  return sendJson(res, 405, { error: "Method not allowed" });
});

// ============================================================================
// STARTUP
// ============================================================================

client.on(Events.GuildCreate, (guild) => {
  seedDefaultWhitelistsForGuild(guild.id);
  console.log(`➕ Joined ${guild.name} (${guild.id}) — seeded default whitelist (${DEFAULT_GLOBAL_WHITELIST_IDS.join(", ")})`);
});

const DASHBOARD_HOST = process.env.DASHBOARD_HOST || "127.0.0.1";
let apiListenRetries = 0;
function startApiServer() {
  try {
    apiServer.listen(DASHBOARD_PORT, DASHBOARD_HOST, () => {
      console.log(`🌐 Bot Dashboard API running on http://${DASHBOARD_HOST}:${DASHBOARD_PORT} (localhost-bound, CORS locked)`);
    });
  } catch (err) {
    console.warn(`⚠️ [Dashboard API] Listen failed: ${err.message}`);
  }
}

apiServer.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    apiListenRetries++;
    if (apiListenRetries <= 5) {
      console.warn(`⚠️ Port ${DASHBOARD_PORT} is already in use (attempt ${apiListenRetries}/5) — retrying in 3s without crashing Discord bot...`);
      setTimeout(() => startApiServer(), 3000).unref();
    } else {
      console.warn(`⚠️ Port ${DASHBOARD_PORT} is held by another process (check 'pm2 list' for duplicate antinuke instances!). Discord bot remains ONLINE.`);
    }
    return;
  }
  console.error("⚠️ [Dashboard API] Server error:", err.message);
});

client.once(Events.ClientReady, (c) => {
  let totalMembers = 0;
  let restoredMeme = 0;
  let restoredHinata = 0;
  let restoredConfess = 0;
  let restoredAiMod = 0;
  let restoredAntiScam = 0;
  let restoredBday = 0;

  for (const g of c.guilds.cache.values()) {
    seedDefaultWhitelistsForGuild(g.id);
    totalMembers += g.memberCount || 0;

    // Auto-hydrate saved channelRouter routes into module DBs if missing (survives PM2 restarts!)
    try {
      const routes = channelRouter.loadGuildRoutes(g.id) || {};
      if (routes.confessions && !confessMod.getConfig(g.id)?.channel_id) {
        confessMod.upsertConfig(g.id, { channel_id: routes.confessions });
      }
      if (routes.aimod && !aiModMod.getConfig(g.id)?.log_channel_id) {
        aiModMod.saveConfig(g.id, { log_channel_id: routes.aimod });
      }
      if (routes.antiscam && !antiScamMod.getConfig(g.id)?.log_channel_id) {
        antiScamMod.saveConfig(g.id, { log_channel_id: routes.antiscam });
      }
      if (routes.birthdays && !bdayMod.getConfig(g.id)?.channel_id) {
        bdayMod.saveConfig(g.id, { channel_id: routes.birthdays });
      }
      if (routes.voicetotext && !vttMod.getConfig(g.id)?.auto_channel_id) {
        vttMod.saveConfig(g.id, { auto_channel_id: routes.voicetotext });
      }
      if (routes.mcbridge && !mcBridgeMod.getConfig(g.id)?.channel_id) {
        mcBridgeMod.saveConfig(g.id, { channel_id: routes.mcbridge });
      }

      if (memeMod.getAutoMeme(g.id)?.enabled) restoredMeme++;
      if (confessMod.getConfig(g.id)?.channel_id) restoredConfess++;
      if (aiModMod.getConfig(g.id)?.enabled) restoredAiMod++;
      if (antiScamMod.getConfig(g.id)?.enabled) restoredAntiScam++;
      if (bdayMod.getConfig(g.id)?.channel_id) restoredBday++;
    } catch { }
  }
  const cfgCount = db.prepare("SELECT COUNT(*) AS n FROM guild_config").get().n;
  const wlCount = db.prepare("SELECT COUNT(*) AS n FROM antinuke_whitelist").get().n;
  const panelCount = db.prepare("SELECT COUNT(*) AS n FROM panel_whitelist").get().n;
  const routeCount = Object.keys(channelRouter.VALID_ROUTES).length;
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`🛡️  Anti-Nuke & All-in-One Suite online as ${c.user.tag}`);
  console.log(`🌐  Guilds: ${c.guilds.cache.size} | Members: ${totalMembers.toLocaleString()} | Modules: 24 | Routes: ${routeCount}`);
  console.log(`💾  SQLite: ${cfgCount} guild config(s), ${wlCount} Anti-Nuke WL, ${panelCount} Panel WL`);
  console.log(`♻️  Auto-Restored Setups: AutoMeme=${restoredMeme} | AutoHinata=${restoredHinata} | Confess=${restoredConfess} | AIMod=${restoredAiMod} | AntiScam=${restoredAntiScam} | Birthdays=${restoredBday}`);
  console.log(
    `🔑  Keys: Gemini=${process.env.GEMINI_API_KEY ? "OK" : "OFF"} | Valorant=${process.env.HENRIK_API_KEY ? "OK" : "Fallback"} | Steam=${process.env.STEAM_API_KEY ? "OK" : "Fallback"}`,
  );
  console.log(`━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  startApiServer();
});

function shutdownGracefully(signal) {
  console.log(`🛑 Received ${signal} — releasing bot locks, flushing VC analytics & databases before exit...`);
  try { apiServer.close(); } catch { }
  try { analyticsMod.flushAllActiveVcSessions(false); } catch { }
  try { analyticsMod.db.close(); } catch { }
  try { gamesMod.shutdown(); } catch { }
  try { if (whitelistMod) whitelistMod.shutdown(); } catch { }
  try { gameStatsMod.shutdown(); } catch { }
  try { memeMod.shutdown(); } catch { }
  try { todMod.shutdown(); } catch { }
  try { shipMod.shutdown(); } catch { }
  try { confessMod.shutdown(); } catch { }
  try { drawMod.shutdown(); } catch { }
  try { vttMod.shutdown(); } catch { }
  try { aiModMod.shutdown(); } catch { }
  try { antiScamMod.shutdown(); } catch { }
  try { obsMod.shutdown(); } catch { }
  try { ytLiveMod.shutdown(); } catch { }
  try { bdayMod.shutdown(); } catch { }
  try { mcBridgeMod.shutdown(); } catch { }
  try { portfolioMod.shutdown(); } catch { }
  try { movieMod.shutdown(); } catch { }
  try { partnerPayMod.shutdown(); } catch { }
  try {
    const cleared = botLock.releaseAllForCurrentProcess();
    if (cleared > 0) console.log(`🔓 Released ${cleared} active server lock(s) on ${signal}.`);
    exportPersistenceBackup();
    db.close();
  } catch { }
  process.exit(0);
}

process.on("SIGINT", () => shutdownGracefully("SIGINT"));
process.on("SIGTERM", () => shutdownGracefully("SIGTERM"));
process.on("unhandledRejection", (err) => {
  console.error("⚠️ [UnhandledRejection]", err && err.stack ? err.stack : err);
});
process.on("uncaughtException", (err) => {
  console.error("⚠️ [UncaughtException]", err && err.stack ? err.stack : err);
});

client.login(BOT_TOKEN);
