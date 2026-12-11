// ============================================================================
// MASTER PM2 ECOSYSTEM CONFIG — ALL BOTS IN THIS SUITE
// Start / Reload ALL bots cleanly from any directory:
//   pm2 startOrRestart ecosystem.config.js --update-env
//   pm2 save
// After saving once, `pm2 restart all` will ALWAYS restart every bot cleanly
// with Global Bot Owner access for 644230438746980355 & 693808757112569877!
//
// Note: `antinuke.js` already embeds all 10 core modules:
//   study (Pomodoro + Role-Lock DND), leveling, autorole, logger, channelRouter,
//   moderation, backup, tickets, tempvc, verification, automation & permissions.
//   So `study.js` is NOT duplicated here unless using a separate STUDY_BOT_TOKEN.
// ============================================================================

const fs = require("fs");
const path = require("path");

const ROOT_DIR = __dirname;
const LOGS_DIR = path.join(ROOT_DIR, "logs");
try {
  fs.mkdirSync(LOGS_DIR, { recursive: true });
} catch { }

const GLOBAL_OWNER_IDS = "693808757112569877,644230438746980355";

function makeApp(name, script, maxMemory = "300M") {
  return {
    name,
    script,
    cwd: ROOT_DIR,
    instances: 1,
    exec_mode: "fork",
    autorestart: true,
    watch: false,
    max_memory_restart: maxMemory,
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
    // ================= CORE SUITE (Bot 1 — DISCORD_TOKEN) =================
    makeApp("battamiz-antinuke-suite", "./antinuke.js", "512M"), // Anti-Nuke, Web Panel, Study/DND, Leveling, Logs, AutoRole, Router, Perms, Tickets, TempVC, Verify, Backup
    makeApp("discord-music-bot", "./music.js", "512M"),          // Multi-platform Music + 24/7 Multi-Song Continuous Radio
    makeApp("bot-help", "./help.js", "200M"),                    // %help & /help (Bot 1)
    makeApp("bot-commands", "./commands.js", "200M"),            // %commands
    makeApp("bot-ban", "./ban.js", "200M"),                      // %ban / %unban / %banstop
    makeApp("bot-giveaway", "./giveaway.js", "200M"),            // %giveaway
    makeApp("bot-sticky", "./sticky.js", "200M"),                // %stickstart / %stickstop
    makeApp("bot-welcome", "./welcome.js", "200M"),              // %welcome
    makeApp("bot-vanity", "./vanity.js", "200M"),                // %vanity
    makeApp("bot-ai", "./ai.js", "350M"),                        // @AI-Bot / %teach / %learnweb
    makeApp("bot-aigen", "./aigen.js", "350M"),                  // %imagine / %video / /imagine / /animate
    makeApp("bot-invite", "./invite.js", "250M"),                // /invites
    makeApp("bot-lofi", "./musicBot.js", "250M"),                // %lofi / %grant / %revoke

    // ================= UTILITY SUITE (Bot 2 — DISCORD_TOKEN1) =================
    makeApp("bot2-help", "./help2.js", "200M"),                  // %help & /help (Bot 2)
    makeApp("bot2-purge", "./purge.js", "200M"),                 // %purge
    makeApp("bot2-ping", "./ping.js", "200M"),                   // %setwelcome (20s temp join pings)
    makeApp("bot2-leave", "./leave.js", "250M"),                 // /setup-leaves / %setleaves
    makeApp("bot2-channel", "./channel.js", "200M"),             // %find
    makeApp("bot2-voting", "./voting.js", "200M"),               // /poll / %poll
    makeApp("bot2-tagroles", "./gifpic2.js", "250M"),            // %setup Server Tag Rewards
    makeApp("bot2-minecraft", "./minecraft.js", "250M"),         // /mcstatus
    makeApp("bot2-rolesgiving", "./Rolesgiving.js", "250M"),     // /panel Rules & Quiz Role Panels
    makeApp("bot-learn", "./learnBot.js", "250M"),               // %learn / %lesson / %lquiz / %translate / %explain (Languages & Subjects)
  ],
};
