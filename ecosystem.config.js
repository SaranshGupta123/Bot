// ============================================================================
// MASTER ULTRA-LOW-RAM PM2 ECOSYSTEM CONFIG — ALL BOTS IN THIS SUITE
// Consolidated from 26 separate processes down to 4 ultra-lean processes
// (saving ~1.7+ GB RAM & cutting idle CPU with ZERO features removed!).
// ============================================================================

const fs = require("fs");
const path = require("path");

const ROOT_DIR = __dirname;
const LOGS_DIR = path.join(ROOT_DIR, "logs");
try {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
} catch { }

const GLOBAL_OWNER_IDS = "693808757112569877,644230438746980355";
const PRELOAD_PATH = path.join(ROOT_DIR, "modules", "lowRamPreload.js");

function makeApp(name, script, maxMemory = "280M", heapMb = 160) {
  return {
    name,
    script,
    cwd: ROOT_DIR,
    instances: 1,
    exec_mode: "fork",
    autorestart: true,
    watch: false,
    max_memory_restart: maxMemory,
    node_args: [
      `--max-old-space-size=${heapMb}`,
      "--max-semi-space-size=2",
      "--optimize-for-size",
      "--require",
      PRELOAD_PATH,
    ],
    kill_timeout: 5000,
    exp_backoff_restart_delay: 1500,
    max_restarts: 50,
    min_uptime: "5s",
    env: {
      NODE_ENV: "production",
      BOT_OWNER_IDS: GLOBAL_OWNER_IDS,
    },
    error_file: path.join(LOGS_DIR, `${name}-error.log`),
    out_file: path.join(LOGS_DIR, `${name}-out.log`),
    time: true,
  };
}

module.exports = {
  apps: [
    makeApp("battamiz-antinuke-suite", "./antinuke.js", "260M", 128),
    makeApp("discord-music-bot", "./music.js", "220M", 112),
    makeApp("bot-features-suite", "./runnerFeatureSuite.js", "340M", 224),
    makeApp("bot-utils-suite", "./runnerAllUtils.js", "320M", 192),
  ],
};
