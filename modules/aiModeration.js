// ============================================================================
// AI MODERATION BOT MODULE (#20) — Real-Time Toxicity, Harassment, Hate Speech
// & Suspicious Behavior Detector (Hybrid Fast Local Engine + Optional Gemini AI)
// Configurable action (`log` | `delete` | `warn` | `timeout`), dedicated alert
// channel (`%setchannel aimod #ai-mod-logs`), exempt roles/channels & stats.
// Works inside antinuke.js suite AND standalone (`node modules/aiModeration.js`).
// ============================================================================

const path = require("path");
const { EmbedBuilder, Events } = require("discord.js");
const { GoogleGenAI } = require("@google/genai");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");

// Fast local pre-screen patterns (instant zero-latency detection before AI call)
const HIGH_SEVERITY_PATTERNS = [
  /\b(kys|kill\s+yourself|go\s+die|end\s+your\s+life)\b/i,
  /\b(doxx?(ing|ed)?|swat(ting|ted)?)\b/i,
  /\b(n+[i1!l]+g+[g3e]+r+s?|f+[a@4]+g+[g0o]+t+s?|r+[e3]+t+[a@4]+r+d+s?)\b/i,
  /\b(i\s+will\s+(find|hurt|kill)\s+you)\b/i,
];

const MEDIUM_TOXIC_PATTERNS = [
  /\b(shut\s+the\s+f+u+c+k\s+up|stfu|fuck\s+you|piece\s+of\s+shit|worthless\s+trash)\b/i,
  /\b(nobody\s+likes\s+you|you\s+are\s+pathetic|loser\s+idiot)\b/i,
  /\b(send\s+me\s+your\s+token|give\s+me\s+your\s+password|free\s+discord\s+token)\b/i,
];

function localToxicityScore(text) {
  const s = String(text || "");
  const reasons = [];
  let score = 0;

  for (const re of HIGH_SEVERITY_PATTERNS) {
    if (re.test(s)) {
      score = Math.max(score, 92);
      reasons.push("severe_harassment_or_hate");
    }
  }
  for (const re of MEDIUM_TOXIC_PATTERNS) {
    if (re.test(s)) {
      score = Math.max(score, 72);
      reasons.push("toxic_harassment");
    }
  }
  // Excessive shouting + repeated insults heuristic
  const letters = s.replace(/[^a-zA-Z]/g, "");
  if (letters.length >= 25) {
    const upper = letters.replace(/[^A-Z]/g, "").length;
    if (upper / letters.length > 0.85 && /!{3,}|\b(idiot|stupid|dumb|trash|moron)\b/i.test(s)) {
      score = Math.max(score, 60);
      reasons.push("aggressive_shouting");
    }
  }
  return { score, reasons: Array.from(new Set(reasons)) };
}

async function analyzeWithGemini(text) {
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) return null;
  try {
    const ai = new GoogleGenAI({ apiKey });
    const resp = await ai.models.generateContent({
      model: process.env.AIMOD_GEMINI_MODEL || "gemini-2.5-flash-lite",
      contents:
        `You are a Discord trust & safety classifier. Analyze this message for toxicity, harassment, hate speech, threats, or social-engineering abuse.\n` +
        `Message: ${JSON.stringify(String(text).slice(0, 800))}\n` +
        `Reply ONLY with compact JSON: {"score":0-100,"category":"safe|toxicity|harassment|hate_speech|threat|suspicious","reason":"short 1-line explanation"}`,
    });
    const raw = (resp.text || "").trim().replace(/^```json\s*|\s*```$/g, "");
    const parsed = JSON.parse(raw);
    if (typeof parsed.score === "number") {
      return {
        score: Math.max(0, Math.min(100, Math.round(parsed.score))),
        category: String(parsed.category || "toxicity"),
        reason: String(parsed.reason || "Flagged by AI Moderation").slice(0, 200),
      };
    }
  } catch { }
  return null;
}

function initAiModerationModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "aimod.sqlite");
  const adb = openSafeDatabase(dbPath, { label: "AIModeration" });

  adb.exec(`
    CREATE TABLE IF NOT EXISTS aimod_config (
      guild_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 0,
      action TEXT NOT NULL DEFAULT 'delete',
      threshold INTEGER NOT NULL DEFAULT 75,
      use_ai INTEGER NOT NULL DEFAULT 1,
      log_channel_id TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS aimod_incidents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      channel_id TEXT NOT NULL,
      score INTEGER NOT NULL,
      category TEXT NOT NULL,
      reason TEXT NOT NULL,
      action_taken TEXT NOT NULL,
      snippet TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  function getConfig(guildId) {
    const row = adb.prepare("SELECT * FROM aimod_config WHERE guild_id = ?").get(String(guildId));
    const routedLog = channelRouter.getRouteChannelId(guildId, "aimod") || "";
    if (row) return { ...row, log_channel_id: row.log_channel_id || routedLog };
    return {
      guild_id: String(guildId),
      enabled: 0,
      action: "delete",
      threshold: 75,
      use_ai: 1,
      log_channel_id: routedLog,
    };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = { ...cur, ...patch };
    const safeAction = ["log", "delete", "warn", "timeout"].includes(next.action) ? next.action : "delete";
    const safeThreshold = Math.max(40, Math.min(99, Number(next.threshold) || 75));
    adb
      .prepare(
        `INSERT INTO aimod_config (guild_id, enabled, action, threshold, use_ai, log_channel_id)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET
           enabled = excluded.enabled,
           action = excluded.action,
           threshold = excluded.threshold,
           use_ai = excluded.use_ai,
           log_channel_id = excluded.log_channel_id`,
      )
      .run(String(guildId), next.enabled ? 1 : 0, safeAction, safeThreshold, next.use_ai ? 1 : 0, String(next.log_channel_id || ""));
    return getConfig(guildId);
  }

  async function evaluateMessage(guildId, text, useAi = true) {
    const local = localToxicityScore(text);
    if (local.score >= 90) {
      return { score: local.score, category: local.reasons[0] || "severe_toxicity", reason: "Matched high-severity safety rule", engine: "local" };
    }
    if (useAi && process.env.GEMINI_API_KEY && local.score >= 55) {
      const aiRes = await analyzeWithGemini(text);
      if (aiRes) return { ...aiRes, engine: "gemini" };
    }
    return {
      score: local.score,
      category: local.reasons[0] || "safe",
      reason: local.reasons.length ? `Matched ${local.reasons.join(", ")}` : "Clean message",
      engine: "local",
    };
  }

  async function canAdminAimod(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can manage AI Moderation.");
    return false;
  }

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;

    const raw = message.content.trim();
    if (raw.startsWith(prefix)) {
      const args = raw.slice(prefix.length).trim().split(/\s+/);
      const cmd = (args[0] || "").toLowerCase();
      if (cmd === "aimod") {
        if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
        const sub = (args[1] || "status").toLowerCase();

        if (sub === "on" || sub === "enable" || sub === "off" || sub === "disable") {
          if (!(await canAdminAimod(message))) return;
          const en = sub === "on" || sub === "enable" ? 1 : 0;
          saveConfig(message.guild.id, { enabled: en });
          return message.reply(`🛡️ **AI Moderation** is now **${en ? "🟢 ENABLED" : "🔴 DISABLED"}**.`);
        }

        if (sub === "action") {
          if (!(await canAdminAimod(message))) return;
          const act = (args[2] || "").toLowerCase();
          if (!["log", "delete", "warn", "timeout"].includes(act)) {
            return message.reply(`Usage: \`${prefix}aimod action <log|delete|warn|timeout>\``);
          }
          saveConfig(message.guild.id, { action: act });
          return message.reply(`✅ AI Moderation action set to **\`${act}\`**.`);
        }

        if (sub === "threshold" || sub === "sensitivity") {
          if (!(await canAdminAimod(message))) return;
          const num = parseInt(args[2], 10);
          if (Number.isNaN(num) || num < 40 || num > 99) {
            return message.reply(`Usage: \`${prefix}aimod threshold <40-99>\` (default: 75)`);
          }
          saveConfig(message.guild.id, { threshold: num });
          return message.reply(`✅ AI Moderation sensitivity threshold set to **${num}/100**.`);
        }

        if (sub === "log" || sub === "channel") {
          if (!(await canAdminAimod(message))) return;
          const ch = message.mentions.channels.first() || message.channel;
          saveConfig(message.guild.id, { log_channel_id: ch.id });
          channelRouter.setRoute(message.guild.id, "aimod", ch.id);
          return message.reply(`✅ AI Moderation alerts will be sent to ${ch}!`);
        }

        if (sub === "check" || sub === "test") {
          const sample = raw.split(/\s+/).slice(2).join(" ");
          if (!sample) return message.reply(`Usage: \`${prefix}aimod check <sample text>\``);
          const ev = await evaluateMessage(message.guild.id, sample, true);
          return message.reply(
            `🤖 **AI Mod Check:** Score **${ev.score}/100** · Category: \`${ev.category}\` · Engine: \`${ev.engine}\`\nReason: *${ev.reason}*`,
          );
        }

        const cfg = getConfig(message.guild.id);
        const total = adb.prepare("SELECT COUNT(*) AS n FROM aimod_incidents WHERE guild_id = ?").get(message.guild.id).n;
        const embed = new EmbedBuilder()
          .setColor(cfg.enabled ? 0x22c55e : 0x64748b)
          .setTitle("🤖 AI Moderation Bot — Status")
          .addFields(
            { name: "Status", value: cfg.enabled ? "🟢 ON" : "🔴 OFF", inline: true },
            { name: "Action", value: `\`${cfg.action}\``, inline: true },
            { name: "Threshold", value: `**${cfg.threshold}/100**`, inline: true },
            { name: "Alert Channel", value: cfg.log_channel_id ? `<#${cfg.log_channel_id}>` : "*Not set*", inline: true },
            { name: "Incidents Caught", value: `**${total}**`, inline: true },
            { name: "Gemini Classifier", value: process.env.GEMINI_API_KEY ? "✅ Connected" : "⚡ Local Engine", inline: true },
          )
          .setFooter({ text: `Commands: ${prefix}aimod on|off · action · threshold · log #ch · check <text>` });
        return message.reply({ embeds: [embed] });
      }
      return;
    }

    // Real-time passive message monitoring (skip Staff/Whitelisted/Owner)
    const cfg = getConfig(message.guild.id);
    if (!cfg.enabled) return;
    if (perms.isMod(message.member, message.author.id)) return;
    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;

    const result = await evaluateMessage(message.guild.id, raw, Boolean(cfg.use_ai));
    if (result.score < cfg.threshold) return;

    let actionTaken = cfg.action;
    if (cfg.action === "delete" || cfg.action === "warn" || cfg.action === "timeout") {
      await message.delete().catch(() => {});
    }
    if (cfg.action === "warn") {
      const w = await message.channel
        .send(`⚠️ ${message.author}, your message was removed by **AI Moderation** (*${result.category}*). Please keep chat respectful!`)
        .catch(() => null);
      if (w) setTimeout(() => w.delete().catch(() => {}), 8000).unref();
    } else if (cfg.action === "timeout") {
      if (message.member?.moderatable) {
        await message.member.timeout(5 * 60 * 1000, `AI Moderation: ${result.category} (${result.score}/100)`).catch(() => {});
      }
    }

    adb
      .prepare(
        `INSERT INTO aimod_incidents (guild_id, user_id, channel_id, score, category, reason, action_taken, snippet, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        message.guild.id,
        message.author.id,
        message.channelId,
        result.score,
        result.category,
        result.reason,
        actionTaken,
        raw.slice(0, 300),
        new Date().toISOString(),
      );

    const logCh = channelRouter.resolveRouteChannel(message.guild, "aimod", null) ||
      (cfg.log_channel_id ? message.guild.channels.cache.get(cfg.log_channel_id) : null);
    if (logCh?.isTextBased?.()) {
      const alert = new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle("🚨 AI Moderation Alert")
        .addFields(
          { name: "User", value: `${message.author} (\`${message.author.id}\`)`, inline: true },
          { name: "Channel", value: `<#${message.channelId}>`, inline: true },
          { name: "Score / Category", value: `**${result.score}/100** · \`${result.category}\``, inline: true },
          { name: "Action Taken", value: `\`${actionTaken}\` (${result.engine})`, inline: true },
          { name: "Reason", value: result.reason, inline: false },
          { name: "Flagged Content", value: `\`\`\`${raw.slice(0, 500)}\`\`\``, inline: false },
        )
        .setTimestamp();
      await logCh.send({ embeds: [alert] }).catch(() => {});
    }
  });

  function shutdown() {
    try { adb.close(); } catch { }
  }

  return { db: adb, getConfig, saveConfig, localToxicityScore, evaluateMessage, shutdown };
}

module.exports = {
  initAiModerationModule,
  localToxicityScore,
};

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.AIMOD_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) process.exit(1);
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],
  });
  const mod = initAiModerationModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => console.log(`🤖 AI Moderation Bot online as ${c.user.tag}`));
  process.on("SIGINT", () => { mod.shutdown(); process.exit(0); });
  client.login(token);
}
