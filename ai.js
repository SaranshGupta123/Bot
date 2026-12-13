// ============================================================================
// DUAL-BOT ANTIGRAVITY-STYLE AI CHATBOT FOR DISCORD (ai.js)
// • Runs on BOTH bots from .env (Rainfall + HinataCore) simultaneously!
// • Works in DMs on BOTH bots (just DM either bot directly, no prefix needed!)
// • Works in servers via @mention (either bot!), %ask, %ai, %code, Reply, or %aichat set #ch
// • Multi-Provider Engine: Gemini 3.5 Flash -> ChatGPT (gpt-4o-mini) -> Groq -> OpenRouter -> Web Fallback
// • Persistent SQLite Memory (/root/Bot/data/aichat.sqlite) — survives PM2 restarts!
// ============================================================================

require("dotenv").config();

const path = require("path");
const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require("discord.js");
const { GoogleGenAI } = require("@google/genai");

const { openSafeDatabase } = require("./modules/safeSqlite");
const botLock = require("./modules/botLock");
const perms = require("./modules/permissions");
const channelRouter = require("./modules/channelRouter");

const PREFIX = process.env.PREFIX || "%";
const BOT_TOKENS = Array.from(
  new Set(
    [process.env.AI_BOT_TOKEN || process.env.DISCORD_TOKEN, process.env.DISCORD_TOKEN1]
      .map((t) => String(t || "").trim())
      .filter(Boolean),
  ),
);

if (!BOT_TOKENS.length) {
  console.error("❌ Missing DISCORD_TOKEN / DISCORD_TOKEN1 in .env for ai.js");
  process.exit(1);
}

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const OPENAI_API_KEY = (process.env.OPENAI_API_KEY || "").trim();
const GROQ_API_KEY = (process.env.GROQ_API_KEY || "").trim();
const OPENROUTER_API_KEY = (process.env.OPENROUTER_API_KEY || "").trim();

const geminiClient = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

// Commands handled by other bots in DMs so ai.js never double-replies to them
const OTHER_DM_COMMANDS = new Set([
  "learn", "tutor", "lesson", "lang", "subject", "lquiz", "practice", "dailylearn",
  "explain", "translate", "learnprofile", "lstats", "learnlb",
  "meme", "memes", "memecats", "mememaker", "makememe", "memetemplates", "caption",
  "memefavs", "dadjoke", "joke", "roast", "compliment",
  "truth", "dare", "tod", "randomtod", "wyr", "nhie", "paranoia",
  "hinata", "hinatapic", "hinatapics",
  "nezuko", "nezukohelp", "nezukoroast", "nroast", "bdaroast", "ncombo", "nezukocombo",
  "nstats", "nezukostats", "nroastlb", "nezukolb",
  "nezukomeme", "nmeme", "nezukomemes", "nmake", "makenezuko", "nezukomaker",
  "nezukopic", "npic", "nezukopics", "nfavs", "nezukofavs", "autonezuko",
  "quote", "q", "miq", "makequote", "quotesetup", "qsetup", "randomquote", "rq", "quotelb", "quotes",
  "poem", "poems", "poetry", "poet", "shayari", "autopoem", "autopoetry", "poemsetup", "poetrysetup",
  "export", "exportdata", "gendata", "datareport", "serverdata",
  "partner", "partnership", "partners", "collab", "collaborate", "paysetup", "pay", "invoice", "upi", "scanner", "qr", "txns", "txn",
  "help", "commands", "imagine", "img", "genimg", "generate", "drawai", "video", "vid", "animate",
]);

const THEME = {
  CRIMSON: 0xdc143c,
  SAPPHIRE: 0xa855f7,
  ICE: 0x38bdf8,
  MIDNIGHT: 0x1d4ed8,
  DIVIDER: "❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️",
};

const PERSONAS = {
  assistant: {
    label: "Antigravity Assistant",
    emoji: "⚡",
    prompt:
      "You are a sharp, concise, helpful AI assistant inside Discord (modeled after Antigravity). " +
      "Give direct, accurate, well-structured answers. Use bullet points and fenced code blocks when helpful. " +
      "Avoid fluff or robotic disclaimers. Match the user's language (English/Hinglish/Hindi) naturally.",
  },
  coder: {
    label: "Senior Coder",
    emoji: "💻",
    prompt:
      "You are a senior full-stack & DevOps engineer helping in Discord. " +
      "Diagnose bugs directly, provide clean copy-pasteable code blocks, explain root causes clearly, and follow security best practices.",
  },
  hinglish: {
    label: "Desi Hinglish",
    emoji: "🇮🇳",
    prompt:
      "You are a super smart, friendly, witty Discord AI assistant who speaks natural Hinglish (Hindi + English mix). " +
      "Be helpful, chill, concise, and accurate — like a tech-savvy friend.",
  },
  hinata: {
    label: "Midnight Hinata",
    emoji: "🌸",
    prompt:
      "You are Hinata — calm, kind, supportive, yet sharp and intelligent. " +
      "Answer questions clearly and accurately with a warm, gentle tone and subtle midnight/moonlight charm.",
  },
  roast: {
    label: "Witty Banter",
    emoji: "🔥",
    prompt:
      "You are a witty, playful Discord AI who answers questions accurately while throwing in clever, lighthearted, SFW roasts and jokes. Never be genuinely mean or hateful.",
  },
};

// ============================================================================
// PERSISTENT SQLITE STORAGE (/root/Bot/data/aichat.sqlite)
// ============================================================================
const DATA_DIR = path.join(__dirname, "data");
const db = openSafeDatabase(path.join(DATA_DIR, "aichat.sqlite"), { label: "AIChat" });

db.exec(`
  CREATE TABLE IF NOT EXISTS aichat_config (
    guild_id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL DEFAULT '',
    persona TEXT NOT NULL DEFAULT 'assistant',
    provider_pref TEXT NOT NULL DEFAULT 'auto',
    enabled INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS aichat_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    scope_key TEXT NOT NULL,
    role TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT '',
    content TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_aichat_hist_scope ON aichat_history(scope_key, id DESC);
  CREATE TABLE IF NOT EXISTS aichat_memories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    fact TEXT NOT NULL,
    added_by TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_aichat_mem_guild ON aichat_memories(guild_id, id DESC);
`);

// Safe migration if upgrading existing table without provider_pref
try {
  db.exec("ALTER TABLE aichat_config ADD COLUMN provider_pref TEXT NOT NULL DEFAULT 'auto'");
} catch { }

function getScopeConfig(configId) {
  return (
    db.prepare("SELECT * FROM aichat_config WHERE guild_id = ?").get(String(configId)) || {
      guild_id: String(configId),
      channel_id: "",
      persona: "assistant",
      provider_pref: "auto",
      enabled: 1,
    }
  );
}

function saveScopeConfig(configId, patch = {}) {
  const cur = getScopeConfig(configId);
  const channelId = patch.channel_id !== undefined ? String(patch.channel_id) : cur.channel_id;
  const persona = patch.persona && PERSONAS[patch.persona] ? patch.persona : cur.persona;
  const providerPref = ["auto", "gemini", "chatgpt"].includes(patch.provider_pref)
    ? patch.provider_pref
    : cur.provider_pref || "auto";
  const enabled = patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : cur.enabled;
  db.prepare(
    `INSERT INTO aichat_config (guild_id, channel_id, persona, provider_pref, enabled)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(guild_id) DO UPDATE SET
       channel_id = excluded.channel_id,
       persona = excluded.persona,
       provider_pref = excluded.provider_pref,
       enabled = excluded.enabled`,
  ).run(String(configId), channelId, persona, providerPref, enabled);
  return getScopeConfig(configId);
}

function appendHistory(scopeKey, role, author, content) {
  const k = String(scopeKey);
  db.prepare(
    "INSERT INTO aichat_history (scope_key, role, author, content, created_at) VALUES (?, ?, ?, ?, ?)",
  ).run(k, role, String(author || "").slice(0, 60), String(content || "").slice(0, 3500), Date.now());
  db.prepare(
    `DELETE FROM aichat_history
     WHERE scope_key = ? AND id NOT IN (
       SELECT id FROM aichat_history WHERE scope_key = ? ORDER BY id DESC LIMIT 18
     )`,
  ).run(k, k);
}

function getHistory(scopeKey, limit = 14) {
  return db
    .prepare("SELECT role, author, content FROM aichat_history WHERE scope_key = ? ORDER BY id DESC LIMIT ?")
    .all(String(scopeKey), limit)
    .reverse();
}

function clearHistory(scopeKey) {
  return db.prepare("DELETE FROM aichat_history WHERE scope_key = ?").run(String(scopeKey)).changes;
}

function addMemory(guildId, fact, addedBy) {
  const info = db
    .prepare("INSERT INTO aichat_memories (guild_id, fact, added_by, created_at) VALUES (?, ?, ?, ?)")
    .run(String(guildId), String(fact).trim().slice(0, 500), String(addedBy || "Admin"), Date.now());
  return info.lastInsertRowid;
}

function listMemories(guildId, limit = 25) {
  return db
    .prepare("SELECT * FROM aichat_memories WHERE guild_id = ? ORDER BY id DESC LIMIT ?")
    .all(String(guildId), limit);
}

function deleteMemory(guildId, id) {
  return db
    .prepare("DELETE FROM aichat_memories WHERE guild_id = ? AND id = ?")
    .run(String(guildId), Number(id)).changes;
}

function recallMemories(guildId, query) {
  if (!guildId) return [];
  const all = listMemories(guildId, 120);
  if (!all.length) return [];
  const words = String(query || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 3);
  if (!words.length) return all.slice(0, 5).map((r) => r.fact);

  const scored = all.map((r) => {
    const low = r.fact.toLowerCase();
    let hits = 0;
    for (const w of words) {
      if (low.includes(w)) hits++;
    }
    return { fact: r.fact, score: hits };
  });
  const matched = scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score).slice(0, 6);
  return matched.length ? matched.map((m) => m.fact) : all.slice(0, 3).map((r) => r.fact);
}

// ============================================================================
// MULTI-PROVIDER AI ENGINE (Gemini 3.5 Flash + ChatGPT + Groq + OpenRouter)
// ============================================================================
function getActiveProvidersLabel() {
  const list = [];
  if (GEMINI_API_KEY) list.push("Gemini 3.5 Flash");
  if (OPENAI_API_KEY) list.push("ChatGPT (gpt-4o-mini)");
  if (GROQ_API_KEY) list.push("Groq Llama 3.3");
  if (OPENROUTER_API_KEY) list.push("OpenRouter");
  return list.length ? list.join(" + ") : "Smart Web Fallback";
}

async function fetchImageInlinePart(imageUrl) {
  try {
    if (!/^https:\/\/(cdn|media)\.discordapp\.(com|net)\//i.test(imageUrl)) return null;
    const res = await fetch(imageUrl, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const mimeType = (res.headers.get("content-type") || "image/png").split(";")[0];
    if (!mimeType.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 4 * 1024 * 1024) return null;
    return { inlineData: { mimeType, data: buf.toString("base64") } };
  } catch {
    return null;
  }
}

const modelCooldownUntil = new Map();

async function callGemini({ systemPrompt, history, userPrompt, authorName, imageUrl }) {
  if (!geminiClient) return null;
  const models = [
    process.env.GEMINI_CHAT_MODEL || "gemini-3.1-flash-lite",
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
  ];
  const contents = [];

  for (const h of history) {
    contents.push({
      role: h.role === "assistant" ? "model" : "user",
      parts: [{ text: h.role === "user" && h.author ? `${h.author}: ${h.content}` : h.content }],
    });
  }

  const userParts = [{ text: `${authorName}: ${userPrompt}` }];
  if (imageUrl) {
    const imgPart = await fetchImageInlinePart(imageUrl);
    if (imgPart) userParts.push(imgPart);
  }
  contents.push({ role: "user", parts: userParts });

  const now = Date.now();
  for (const model of models) {
    if ((modelCooldownUntil.get(model) || 0) > now) continue;
    try {
      const res = await Promise.race([
        geminiClient.models.generateContent({
          model,
          contents,
          config: { systemInstruction: systemPrompt, temperature: 0.7 },
        }),
        new Promise((_, rej) => setTimeout(() => rej(new Error("Gemini timeout")), 20000)),
      ]);
      const text = (res?.text || "").trim();
      if (text) return { text, provider: `Gemini (${model})` };
    } catch (err) {
      const msg = String(err?.message || "");
      if (msg.includes("429") || msg.includes("RESOURCE_EXHAUSTED") || msg.includes("404") || msg.includes("NOT_FOUND")) {
        modelCooldownUntil.set(model, Date.now() + 5 * 60_000);
      }
      console.warn(`⚠️ [AIChat] Gemini ${model} error: ${msg}`);
    }
  }
  return null;
}

async function callOpenAiCompatible({ endpoint, apiKey, model, systemPrompt, history, userPrompt, authorName, extraHeaders = {} }) {
  if (!apiKey) return null;
  const messages = [{ role: "system", content: systemPrompt }];
  for (const h of history) {
    messages.push({
      role: h.role === "assistant" ? "assistant" : "user",
      content: h.role === "user" && h.author ? `${h.author}: ${h.content}` : h.content,
    });
  }
  messages.push({ role: "user", content: `${authorName}: ${userPrompt}` });

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      ...extraHeaders,
    },
    body: JSON.stringify({ model, messages, temperature: 0.7, max_tokens: 1200 }),
    signal: AbortSignal.timeout(18000),
  });
  if (!res.ok) {
    const errTxt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${errTxt.slice(0, 120)}`);
  }
  const data = await res.json();
  const text = (data?.choices?.[0]?.message?.content || "").trim();
  return text ? { text, provider: model } : null;
}

async function callChatGpt(args) {
  if (!OPENAI_API_KEY) return null;
  try {
    return await callOpenAiCompatible({
      endpoint: "https://api.openai.com/v1/chat/completions",
      apiKey: OPENAI_API_KEY,
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      ...args,
    });
  } catch (err) {
    console.warn("⚠️ [AIChat] OpenAI error:", err.message);
    return null;
  }
}

async function freeWebFallback(query) {
  const clean = String(query || "").trim();
  const low = clean.toLowerCase();

  if (/^(hi|hello|hey|yo|sup|namaste|hola|good\s*(morning|night|evening))\b/i.test(low) && low.length < 30) {
    return { text: "Hey! 👋 How can I help you today?", provider: "Local" };
  }

  try {
    const ddgRes = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(clean)}&format=json&no_html=1&skip_disambig=1`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (ddgRes.ok) {
      const ddg = await ddgRes.json();
      const ans = ddg.AbstractText || ddg.Answer || ddg.Definition;
      if (ans && ans.length > 20) return { text: ans, provider: "DuckDuckGo" };
    }
  } catch { }

  try {
    const sRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(clean)}&limit=1&namespace=0&format=json`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (sRes.ok) {
      const sData = await sRes.json();
      const title = sData?.[1]?.[0];
      if (title) {
        const sumRes = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
          { signal: AbortSignal.timeout(5000) },
        );
        if (sumRes.ok) {
          const sum = await sumRes.json();
          if (sum?.extract) return { text: `**${sum.title}**\n${sum.extract}`, provider: "Wikipedia" };
        }
      }
    }
  } catch { }

  return {
    text: "⚠️ I'm a little busy thinking right now — please try asking again in a moment!",
    provider: "Busy Fallback",
  };
}

async function generateAiReply({ memoryScopeId, scopeKey, personaKey, providerPref = "auto", userPrompt, authorName, imageUrl }) {
  const persona = PERSONAS[personaKey] || PERSONAS.assistant;
  const memories = recallMemories(memoryScopeId, userPrompt);
  const memoryBlock = memories.length
    ? `\n\nSaved knowledge you have memorized:\n- ${memories.join("\n- ")}`
    : "";
  const systemPrompt =
    `${persona.prompt}\nKeep replies clear and Discord-friendly (under 1850 chars unless writing detailed code). Never use @everyone or @here.` +
    memoryBlock;

  const history = getHistory(scopeKey, 14);
  const payload = { systemPrompt, history, userPrompt, authorName, imageUrl };

  // Preferred provider order (auto = Gemini -> ChatGPT -> Groq -> OpenRouter -> Web)
  if (providerPref === "chatgpt") {
    const r1 = await callChatGpt(payload);
    if (r1) return r1;
    const r2 = await callGemini(payload);
    if (r2) return r2;
  } else {
    const r1 = await callGemini(payload);
    if (r1) return r1;
    const r2 = await callChatGpt(payload);
    if (r2) return r2;
  }

  if (GROQ_API_KEY) {
    try {
      const r = await callOpenAiCompatible({
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: GROQ_API_KEY,
        model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        ...payload,
      });
      if (r) return r;
    } catch (err) {
      console.warn("⚠️ [AIChat] Groq error:", err.message);
    }
  }

  if (OPENROUTER_API_KEY) {
    try {
      const r = await callOpenAiCompatible({
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: OPENROUTER_API_KEY,
        model: process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",
        ...payload,
        extraHeaders: { "HTTP-Referer": "https://battamizdill.com", "X-Title": "Rainfall AI Bot" },
      });
      if (r) return r;
    } catch (err) {
      console.warn("⚠️ [AIChat] OpenRouter error:", err.message);
    }
  }

  return freeWebFallback(userPrompt);
}

function splitDiscordMessage(text, maxLen = 1900) {
  const safe = String(text || "")
    .replace(/@(everyone|here)/gi, "@\u200b$1")
    .trim();
  if (safe.length <= maxLen) return [safe];
  const chunks = [];
  let rest = safe;
  while (rest.length > maxLen) {
    let cut = rest.lastIndexOf("\n", maxLen);
    if (cut < maxLen * 0.5) cut = rest.lastIndexOf(" ", maxLen);
    if (cut < maxLen * 0.4) cut = maxLen;
    chunks.push(rest.slice(0, cut));
    rest = rest.slice(cut).trimStart();
  }
  if (rest) chunks.push(rest);
  return chunks.slice(0, 4);
}

// ============================================================================
// DUAL-BOT DISCORD CLIENTS (BOTH Rainfall & HinataCore work in DMs + Servers!)
// ============================================================================
const workers = BOT_TOKENS.map((token, idx) => ({
  idx,
  token,
  ready: false,
  client: new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel, Partials.Message],
    allowedMentions: { parse: [] },
  }),
}));

const userCooldowns = new Map();
const lastPromptByMsg = new Map();

function checkCooldown(userId) {
  const now = Date.now();
  const prev = userCooldowns.get(userId) || 0;
  if (now - prev < 2000) return Math.ceil((2000 - (now - prev)) / 1000);
  if (userCooldowns.size > 500) userCooldowns.clear();
  userCooldowns.set(userId, now);
  return 0;
}

async function respondWithAi({ worker, message, prompt, personaKey, providerPref, memoryScopeId, scopeKey, imageUrl = null }) {
  const targetCh = message.routedChannel || message.channel;
  await targetCh.sendTyping().catch(() => {});

  try {
    const result = await generateAiReply({
      memoryScopeId,
      scopeKey,
      personaKey,
      providerPref,
      userPrompt: prompt,
      authorName: message.author.username,
      imageUrl,
    });

    appendHistory(scopeKey, "user", message.author.username, prompt);
    appendHistory(scopeKey, "assistant", worker.client.user.username, result.text);

    const chunks = splitDiscordMessage(result.text, 1900);
    const controls = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("ai_regen").setLabel("Regenerate").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("ai_clear").setLabel("New Chat").setEmoji("🧹").setStyle(ButtonStyle.Primary),
    );

    let lastSent = null;
    for (let i = 0; i < chunks.length; i++) {
      const isLast = i === chunks.length - 1;
      const payload = { content: chunks[i], ...(isLast ? { components: [controls] } : {}) };
      if (i === 0) {
        lastSent = await message
          .reply({ ...payload, failIfNotExists: false })
          .catch(() => targetCh.send(payload));
      } else {
        lastSent = await targetCh.send(payload);
      }
    }

    if (lastSent) {
      if (lastPromptByMsg.size > 150) lastPromptByMsg.clear();
      lastPromptByMsg.set(lastSent.id, {
        scopeKey,
        memoryScopeId,
        prompt,
        authorName: message.author.username,
        personaKey,
        providerPref,
      });
    }
  } catch (err) {
    console.error(`❌ [AIChat #${worker.idx + 1}] Reply error:`, err.message || err);
    await message.reply("⚠️ Hit a temporary snag — please try again!").catch(() => {});
  }
}

for (const worker of workers) {
  const wc = worker.client;

  wc.once(Events.ClientReady, (c) => {
    worker.ready = true;
    console.log(`⚡ [AI Bot #${worker.idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers · DMs enabled)`);
    if (worker.idx === 0) {
      console.log(`🧠 Active AI Providers: ${getActiveProvidersLabel()}`);
    }
  });

  wc.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    const isDM = !message.guild;
    const trimmed = message.content.trim();

    if (!isDM && botLock.checkConflict(message.guild.id, "global", "ai.js")) return;

    const primaryInGuild =
      !isDM && worker.idx > 0 && workers[0]?.ready && workers[0].client.guilds.cache.has(message.guild.id);

    const configId = isDM ? `dm:${message.author.id}` : message.guild.id;
    const scopeKey = isDM ? `dm:${worker.idx}:${message.author.id}` : `${message.guild.id}:${message.channel.id}`;
    const cfg = getScopeConfig(configId);

    // ── PREFIX COMMANDS ─────────────────────────────────────────────────────
    if (trimmed.startsWith(PREFIX)) {
      const parts = trimmed.slice(PREFIX.length).trim().split(/\s+/);
      const cmd = (parts[0] || "").toLowerCase();
      const rest = parts.slice(1).join(" ").trim();

      // In DMs, skip commands handled by other DM bots (Learning, Memes, ToD, Hinata, Help)
      if (isDM && OTHER_DM_COMMANDS.has(cmd)) return;

      // In servers where Bot 1 is present, Bot 2 skips shared prefix commands (prevents duplicates!)
      if (primaryInGuild) return;

      if (cmd === "aichat" || cmd === "aibot") {
        const sub = (parts[1] || "status").toLowerCase();

        if (sub === "clear" || sub === "reset" || sub === "new") {
          const n = clearHistory(scopeKey);
          return message.reply(`🧹 Cleared **${n}** chat message(s) — fresh conversation started!`);
        }

        if (sub === "mode" || sub === "persona") {
          if (!isDM && !(await perms.requireTierMessage(message, "admin", "change AI persona"))) return;
          const target = (parts[2] || "").toLowerCase();
          if (!PERSONAS[target]) {
            return message.reply(
              `🎭 Available personas: ${Object.entries(PERSONAS)
                .map(([k, v]) => `\`${k}\` (${v.emoji} ${v.label})`)
                .join(" · ")}`,
            );
          }
          saveScopeConfig(configId, { persona: target });
          return message.reply(`✅ AI persona switched to ${PERSONAS[target].emoji} **${PERSONAS[target].label}**!`);
        }

        if (sub === "provider" || sub === "model") {
          if (!isDM && !(await perms.requireTierMessage(message, "admin", "change AI provider"))) return;
          const pref = (parts[2] || "").toLowerCase();
          if (!["auto", "gemini", "chatgpt"].includes(pref)) {
            return message.reply(`Usage: \`${PREFIX}aichat model <auto|gemini|chatgpt>\``);
          }
          saveScopeConfig(configId, { provider_pref: pref });
          return message.reply(`✅ Preferred AI engine set to **${pref.toUpperCase()}** (with automatic failover).`);
        }

        if (sub === "status" || sub === "help") {
          const pObj = PERSONAS[cfg.persona] || PERSONAS.assistant;
          const memCount = listMemories(configId, 500).length;
          const embed = new EmbedBuilder()
            .setColor(THEME.CRIMSON)
            .setAuthor({ name: `⚡ ${wc.user.username} AI • Control Panel`, iconURL: wc.user.displayAvatarURL() })
            .setTitle("🔴🔵 Antigravity-Style AI Chatbot")
            .setDescription(
              `${THEME.DIVIDER}\n` +
                `**Active Engines:** \`${getActiveProvidersLabel()}\`\n` +
                `**Mode:** \`${(cfg.provider_pref || "auto").toUpperCase()}\` · **Persona:** ${pObj.emoji} **${pObj.label}**\n` +
                (isDM
                  ? "**DM Chat:** 🟢 **ACTIVE** *(Just type normally here!)*"
                  : `**Auto-Chat Channel:** ${cfg.enabled && cfg.channel_id ? `<#${cfg.channel_id}>` : "*Not set (mention me or use `%ask`)*"}`) +
                `\n**Memories:** **${memCount}** saved fact(s)`,
            )
            .addFields({
              name: "📌 Commands",
              value:
                `\`${PREFIX}ask <q>\` · \`${PREFIX}ai <q>\` · \`${PREFIX}code <task>\` — Ask AI anything\n` +
                `**DM me directly** (either Rainfall or HinataCore!) or **@mention** / **Reply** in server\n` +
                `\`${PREFIX}aichat mode <assistant|coder|hinglish|hinata|roast>\`\n` +
                `\`${PREFIX}aichat model <auto|gemini|chatgpt>\` · \`${PREFIX}aichat clear\`\n` +
                (!isDM ? `\`${PREFIX}aichat set #channel\` · \`${PREFIX}teach <fact>\` · \`${PREFIX}memories\`` : `\`${PREFIX}teach <fact>\` · \`${PREFIX}memories\``),
            })
            .setFooter({ text: "🌙 Dual-Bot DM + Server AI • Persistent Memory" });
          return message.reply({ embeds: [embed] });
        }

        if (isDM) return;
        if (!(await perms.requireTierMessage(message, "admin", "configure the AI chatbot"))) return;

        if (sub === "set" || sub === "setup" || sub === "channel") {
          const isForce = parts.some((a) => /^(force|--force|update|reset)$/i.test(a));
          if (cfg.enabled && cfg.channel_id && message.guild.channels.cache.has(cfg.channel_id) && !isForce) {
            return message.reply(
              `✅ **AI Auto-Chat is already set up** in <#${cfg.channel_id}>! *(Add \`force\` to move it.)*`,
            );
          }
          const ch = message.mentions.channels.first() || message.channel;
          saveScopeConfig(configId, { channel_id: ch.id, enabled: 1 });
          return message.reply(`✅ **AI Auto-Chat enabled in ${ch}!** Type naturally to chat with memory.`);
        }

        if (sub === "off" || sub === "disable") {
          saveScopeConfig(configId, { enabled: 0 });
          return message.reply("🛑 AI Auto-Chat channel disabled *(mentions, DMs, and `%ask` still work)*.");
        }
        return;
      }

      if (cmd === "teach") {
        if (!isDM && !(await perms.requireTierMessage(message, "admin", "teach the AI chatbot"))) return;
        if (!rest) return message.reply(`Usage: \`${PREFIX}teach <fact for me to remember>\``);
        const id = addMemory(configId, rest, message.author.username);
        return message.reply(`🧠 Memorized **#${id}**: **${rest}**`);
      }

      if (cmd === "memories") {
        const rows = listMemories(configId, 20);
        if (!rows.length) return message.reply(`🧠 No saved memories yet! Add one with \`${PREFIX}teach <fact>\`.`);
        const list = rows.map((r) => `**#${r.id}** — ${r.fact}`).join("\n");
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(THEME.SAPPHIRE)
              .setTitle(`🧠 Saved AI Memories (${rows.length})`)
              .setDescription(list.slice(0, 3900))
              .setFooter({ text: `Remove with ${PREFIX}forget <id>` }),
          ],
        });
      }

      if (cmd === "forget") {
        if (!isDM && !(await perms.requireTierMessage(message, "admin", "delete AI memories"))) return;
        const id = parseInt(parts[1], 10);
        if (!id) return message.reply(`Usage: \`${PREFIX}forget <id>\``);
        return message.reply(deleteMemory(configId, id) ? `🗑️ Forgot memory **#${id}**.` : `❌ Memory **#${id}** not found.`);
      }

      if (cmd === "ask" || cmd === "ai" || cmd === "code") {
        if (!rest) return message.reply(`Usage: \`${PREFIX}${cmd} <your question>\``);
        const wait = checkCooldown(message.author.id);
        if (wait) return message.reply(`⏳ Wait ${wait}s before sending another AI request.`);
        return respondWithAi({
          worker,
          message,
          prompt: rest,
          personaKey: cmd === "code" ? "coder" : cfg.persona,
          providerPref: cfg.provider_pref,
          memoryScopeId: configId,
          scopeKey,
        });
      }

      return;
    }

    // ── NATURAL CONVERSATION TRIGGERS ───────────────────────────────────────
    const botRoleIds = !isDM
      ? message.mentions.roles
          .filter((r) => r.tags?.botId === wc.user.id || message.guild?.members?.me?.roles?.cache?.has(r.id))
          .map((r) => r.id)
      : [];
    const isDirectUserMention = !isDM && message.mentions.users.has(wc.user.id);
    const isMentioned = !isDM && (isDirectUserMention || botRoleIds.length > 0 || message.mentions.has(wc.user, { ignoreEveryone: true }));
    const isAutoChannel = !isDM && !primaryInGuild && Boolean(cfg.enabled && cfg.channel_id && message.channel.id === cfg.channel_id);
    let isReplyToMe = false;
    if (!isDM && message.reference?.messageId) {
      const refMsg =
        message.channel.messages.cache.get(message.reference.messageId) ||
        (await message.channel.messages.fetch(message.reference.messageId).catch(() => null));
      if (refMsg?.author?.id === wc.user.id) isReplyToMe = true;
    }

    if (!isDM && !isAutoChannel && !isMentioned && !isReplyToMe) return;

    let cleanPrompt = trimmed.replace(new RegExp(`<@!?${wc.user.id}>`, "g"), "");
    for (const rid of botRoleIds) {
      cleanPrompt = cleanPrompt.replace(new RegExp(`<@&${rid}>`, "g"), "");
    }
    cleanPrompt = cleanPrompt.trim();
    const imgAtt = message.attachments.find((a) => (a.contentType || "").startsWith("image/"));
    if (!cleanPrompt && !imgAtt) return;

    const wait = checkCooldown(`${worker.idx}:${message.author.id}`);
    if (wait) return;

    if (!isDM && !isAutoChannel && worker.idx === 0) {
      const routed = await channelRouter.prepareFeatureMessage(message, "aiassistant");
      if (!routed) return;
      message = routed;
    }

    return respondWithAi({
      worker,
      message,
      prompt: cleanPrompt || "Describe or help with this image.",
      personaKey: cfg.persona,
      providerPref: cfg.provider_pref,
      memoryScopeId: configId,
      scopeKey,
      imageUrl: imgAtt?.url || null,
    });
  });

  wc.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton()) return;
    if (interaction.customId !== "ai_clear" && interaction.customId !== "ai_regen") return;
    try {
      if (interaction.customId === "ai_clear") {
        const scopeKey = interaction.guildId
          ? `${interaction.guildId}:${interaction.channelId}`
          : `dm:${worker.idx}:${interaction.user.id}`;
        const n = clearHistory(scopeKey);
        return await interaction.reply({ content: `🧹 Cleared **${n}** chat turn(s) — fresh chat started!`, flags: 64 });
      }
      if (interaction.customId === "ai_regen") {
        const ctx = lastPromptByMsg.get(interaction.message.id);
        if (!ctx) return await interaction.reply({ content: "ℹ️ That prompt expired — just send a new message!", flags: 64 });
        await interaction.deferUpdate();
        const result = await generateAiReply({
          memoryScopeId: ctx.memoryScopeId,
          scopeKey: ctx.scopeKey,
          personaKey: ctx.personaKey,
          providerPref: ctx.providerPref,
          userPrompt: ctx.prompt,
          authorName: ctx.authorName,
        });
        await interaction.editReply({ content: splitDiscordMessage(result.text, 1900)[0] });
      }
    } catch (err) {
      if (err?.code === 10062 || err?.code === 40060) return; // Stale/already-acknowledged interaction
      console.error("❌ [AIChat] Button error:", err.message);
    }
  });
}

function shutdown(sig) {
  console.log(`🛑 [AIChat] Shutting down (${sig})...`);
  try { db.close(); } catch { }
  for (const w of workers) {
    try { w.client.destroy(); } catch { }
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

botLock.attachClientLockGuard(workers[0].client, "ai.js", { scope: "ai" });
Promise.all(
  workers.map((w) =>
    w.client.login(w.token).catch((err) => {
      console.error(`❌ [AIChat #${w.idx + 1}] Login failed:`, err.message);
    }),
  ),
);
