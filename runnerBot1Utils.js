// ============================================================================
// CONSOLIDATED LOW-RAM RUNNER: BOT 1 UTILITY SUITE (9 bots -> 1 process)
// Saves ~600+ MB of RAM by sharing one Node.js V8 runtime & discord.js code
// ============================================================================
"use strict";

process.setMaxListeners(50);
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

process.on("unhandledRejection", (err) => {
  console.error("⚠️ [bot1-utils] Unhandled rejection:", err?.message || err);
});
process.on("uncaughtException", (err) => {
  console.error("⚠️ [bot1-utils] Uncaught exception:", err?.message || err);
});

const MODULES = [
  "./vanity.js",
  "./sticky.js",
  "./musicBot.js",
  "./help.js",
  "./giveaway.js",
  "./welcome.js",
  "./ban.js",
  "./commands.js",
  "./invite.js",
];

console.log(`🚀 [bot1-utils] Starting ${MODULES.length} Bot 1 modules in 1 low-RAM process...`);
for (const mod of MODULES) {
  try {
    require(mod);
    console.log(`  ✅ Loaded ${mod}`);
  } catch (err) {
    console.error(`  ❌ Failed loading ${mod}:`, err?.message || err);
  }
}
