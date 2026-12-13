// ============================================================================
// CONSOLIDATED LOW-RAM RUNNER: BOT 2 UTILITY SUITE (9 bots -> 1 process)
// Saves ~600+ MB of RAM by sharing one Node.js V8 runtime & discord.js code
// ============================================================================
"use strict";

process.setMaxListeners(50);
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

process.on("unhandledRejection", (err) => {
  console.error("⚠️ [bot2-utils] Unhandled rejection:", err?.message || err);
});
process.on("uncaughtException", (err) => {
  console.error("⚠️ [bot2-utils] Uncaught exception:", err?.message || err);
});

const MODULES = [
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

console.log(`🚀 [bot2-utils] Starting ${MODULES.length} Bot 2 modules in 1 low-RAM process...`);
for (const mod of MODULES) {
  try {
    require(mod);
    console.log(`  ✅ Loaded ${mod}`);
  } catch (err) {
    console.error(`  ❌ Failed loading ${mod}:`, err?.message || err);
  }
}
