// ============================================================================
// CONSOLIDATED ULTRA-LOW-RAM RUNNER: ALL 18 BOT 1 & BOT 2 UTILITIES -> 1 PROCESS
// Saves ~1.4+ GB of RAM by sharing one Node.js V8 runtime & discord.js code
// ============================================================================
"use strict";

process.setMaxListeners(80);
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

process.on("unhandledRejection", (err) => {
  console.error("⚠️ [bot-utils-suite] Unhandled rejection:", err?.message || err);
});
process.on("uncaughtException", (err) => {
  console.error("⚠️ [bot-utils-suite] Uncaught exception:", err?.message || err);
});

const MODULES = [
  // Bot 1 utilities
  "./vanity.js",
  "./sticky.js",
  "./musicBot.js",
  "./help.js",
  "./giveaway.js",
  "./welcome.js",
  "./ban.js",
  "./commands.js",
  "./invite.js",
  // Bot 2 utilities
  "./voting.js",
  "./help2.js",
  "./purge.js",
  "./gifpic2.js",
  "./channel.js",
  "./ping.js",
  "./leave.js",
  "./minecraft.js",
  "./Rolesgiving.js",
];

console.log(`🚀 [bot-utils-suite] Starting all ${MODULES.length} utility bots in 1 low-RAM process...`);
for (const mod of MODULES) {
  try {
    require(mod);
    console.log(`  ✅ Loaded ${mod}`);
  } catch (err) {
    console.error(`  ❌ Failed loading ${mod}:`, err?.message || err);
  }
}
