// ============================================================================
// CONSOLIDATED ULTRA-LOW-RAM RUNNER: ALL 6 DUAL-BOT FEATURES -> 1 PROCESS
// Runs AI Chat, AI Image Gen, Learning Bot, Nezuko, Quote/Poetry & Hinata Pics
// ============================================================================
"use strict";

process.setMaxListeners(80);
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

process.on("unhandledRejection", (err) => {
  console.error("⚠️ [bot-features-suite] Unhandled rejection:", err?.message || err);
});
process.on("uncaughtException", (err) => {
  console.error("⚠️ [bot-features-suite] Uncaught exception:", err?.message || err);
});

const MODULES = [
  "./ai.js",
  "./aigen.js",
  "./learnBot.js",
  "./nezukoBot.js",
  "./quoteBot.js",
];

console.log("🚀 [bot-features-suite] Starting all 6 dual-bot feature modules in 1 low-RAM process...");
for (const mod of MODULES) {
  try {
    require(mod);
    console.log(`  ✅ Loaded ${mod}`);
  } catch (err) {
    console.error(`  ❌ Failed loading ${mod}:`, err?.message || err);
  }
}

try {
  const hinataMod = require("./modules/hinataPics.js");
  if (typeof hinataMod.startStandalone === "function") {
    hinataMod.startStandalone();
    console.log("  ✅ Loaded ./modules/hinataPics.js (standalone dual-bot)");
  }
} catch (err) {
  console.error("  ❌ Failed loading ./modules/hinataPics.js:", err?.message || err);
}

try {
  const afkMod = require("./modules/afk.js");
  if (typeof afkMod.startStandalone === "function") {
    afkMod.startStandalone();
    console.log("  ✅ Loaded ./modules/afk.js (standalone dual-bot)");
  }
} catch (err) {
  console.error("  ❌ Failed loading ./modules/afk.js:", err?.message || err);
}

try {
  const resumeMod = require("./modules/resumeBot.js");
  if (typeof resumeMod.startStandalone === "function") {
    resumeMod.startStandalone();
    console.log("  ✅ Loaded ./modules/resumeBot.js (standalone dual-bot)");
  }
} catch (err) {
  console.error("  ❌ Failed loading ./modules/resumeBot.js:", err?.message || err);
}

try {
  const nqnMod = require("./modules/nqnBot.js");
  if (typeof nqnMod.startStandalone === "function") {
    nqnMod.startStandalone();
    console.log("  ✅ Loaded ./modules/nqnBot.js (cross-server emoji & sticker NQN dual-bot)");
  }
} catch (err) {
  console.error("  ❌ Failed loading ./modules/nqnBot.js:", err?.message || err);
}

try {
  const pingMod = require("./modules/pingBot.js");
  if (typeof pingMod.startStandalone === "function") {
    pingMod.startStandalone();
    console.log("  ✅ Loaded ./modules/pingBot.js (dual-bot %ping & /ping monitor)");
  }
} catch (err) {
  console.error("  ❌ Failed loading ./modules/pingBot.js:", err?.message || err);
}
