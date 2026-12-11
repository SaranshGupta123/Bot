// ============================================================================
// ANTIGRAVITY-STYLE AI CHATBOT FOR DISCORD (ai.js)
// • Multi-Turn Conversation Memory (SQLite persisted across PM2 restarts!)
// • Long-Term Server Memory (%teach, %memories, %forget)
// • Dedicated Auto-Chat Channel (%aichat set #channel) + @mention + %ask / %ai / %code
// • Reply-to-bot continuation (just reply to any bot message to keep chatting!)
// • Multi-Provider Engine: Gemini 2.5 Flash (Vision + Google Search) -> Groq -> OpenRouter -> OpenAI -> Free Web Fallback
// • Personas: assistant (Antigravity-style), coder, hinglish, hinata, roast
// ============================================================================

require("dotenv").config();

const path = require("path");
const {
  Client,
  Events,
  GatewayIntentBits,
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
const BOT_TOKEN = process.env.AI_BOT_TOKEN || process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN1;

if (!BOT_TOKEN) {
  console.error("❌ Missing DISCORD_TOKEN in .env for ai.js");
  process.exit(1);
}

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const GROQ_API_KEY = (process.env.GROQ_API_KEY || "").trim();
const OPENROUTER_API_KEY = (process.env.OPENROUTER_API_KEY || "").trim();
const OPENAI_API_KEY = (process.env.OPENAI_API_KEY || "").trim();

const geminiClient = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

const THEME = {
  CRIMSON: 0xdc143c,
  SAPPHIRE: 0x1d4ed8,
  ELECTRIC: 0x2563eb,
  DIVIDER: "🔴━━━━━━━━━━━━━━━━━━━━🔵",
};

const PERSONAS = {
  assistant: {
    label: "Antigravity Assistant",
    emoji: "⚡",
    prompt:
      "You are a sharp, concise, helpful AI assistant inside a Discord server (modeled after Antigravity). " +
      "Give direct, accurate, well-structured answers. Use bullet points and fenced code blocks when helpful. " +
      "Avoid fluff, filler, or robotic disclaimers. Match the user's language (English/Hinglish/Hindi) naturally.",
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

function getGuildConfig(guildId) {
  return (
    db.prepare("SELECT * FROM aichat_config WHERE guild_id = ?").get(String(guildId)) || {
      guild_id: String(guildId),
      channel_id: "",
      persona: "assistant",
      enabled: 1,
    }
  );
}

function saveGuildConfig(guildId, patch = {}) {
  const cur = getGuildConfig(guildId);
  const channelId = patch.channel_id !== undefined ? String(patch.channel_id) : cur.channel_id;
  const persona = patch.persona && PERSONAS[patch.persona] ? patch.persona : cur.persona;
  const enabled = patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : cur.enabled;
  db.prepare(
    `INSERT INTO aichat_config (guild_id, channel_id, persona, enabled)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(guild_id) DO UPDATE SET
       channel_id = excluded.channel_id,
       persona = excluded.persona,
       enabled = excluded.enabled`,
  ).run(String(guildId), channelId, persona, enabled);
  return getGuildConfig(guildId);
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
// MULTI-PROVIDER AI ENGINE (Gemini -> Groq -> OpenRouter -> OpenAI -> Free Web)
// ============================================================================
function getActiveProviderName() {
  if (GEMINI_API_KEY) return "Google Gemini 2.5 Flash (Live Search + Vision)";
  if (GROQ_API_KEY) return "Groq Llama 3.3 70B";
  if (OPENROUTER_API_KEY) return "OpenRouter AI";
  if (OPENAI_API_KEY) return "OpenAI GPT-4o-mini";
  return "Free Web Knowledge Fallback (Add GEMINI_API_KEY or GROQ_API_KEY in .env for full AI)";
}

async function fetchImageInlinePart(imageUrl) {
  try {
    if (!/^https:\/\/(cdn|media)\.discordapp\.(com|net)\//i.test(imageUrl)) return null;
    const res = await fetch(imageUrl, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const mimeType = (res.headers.get("content-type") || "image/png").split(";")[0];
    if (!mimeType.startsWith("image/")) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 4 * 1024 * 1024) return null; // 4MB cap
    return { inlineData: { mimeType, data: buf.toString("base64") } };
  } catch {
    return null;
  }
}

async function callGemini({ systemPrompt, history, userPrompt, authorName, imageUrl }) {
  if (!geminiClient) return null;
  const models = [process.env.GEMINI_CHAT_MODEL || "gemini-2.5-flash", "gemini-2.0-flash"];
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

  for (const model of models) {
    try {
      const res = await geminiClient.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: systemPrompt,
          tools: [{ googleSearch: {} }],
          temperature: 0.7,
        },
      });
      const text = (res?.text || "").trim();
      if (text) return { text, provider: `Gemini (${model})` };
    } catch (err) {
      console.warn(`⚠️ [AIChat] Gemini ${model} error: ${err.message}`);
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
    body: JSON.stringify({
      model,
      messages,
      temperature: 0.7,
      max_tokens: 1200,
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const errTxt = await res.text().catch(() => "");
    throw new Error(`HTTP ${res.status}: ${errTxt.slice(0, 120)}`);
  }
  const data = await res.json();
  const text = (data?.choices?.[0]?.message?.content || "").trim();
  return text ? { text, provider: model } : null;
}

async function freeWebFallback(query) {
  const clean = String(query || "").trim();
  const low = clean.toLowerCase();

  // Conversational greetings
  if (/^(hi|hello|hey|yo|sup|namaste|hola|good\s*(morning|night|evening))\b/i.test(low) && low.length < 30) {
    return {
      text:
        `Hey! 👋 I'm your **AI Assistant** — ready to help with questions, coding, and server knowledge!\n\n` +
        `> ⚡ **Unlock Full Antigravity-Level AI (Free!):** Add a free \`GEMINI_API_KEY\` (from https://aistudio.google.com/apikey) or \`GROQ_API_KEY\` (from https://console.groq.com) into \`/root/Bot/.env\` and run \`pm2 restart bot-ai\`.`,
      provider: "Local Fallback",
    };
  }

  // Try DuckDuckGo Instant Answer + Wikipedia summary for factual questions
  try {
    const ddgRes = await fetch(
      `https://api.duckduckgo.com/?q=${encodeURIComponent(clean)}&format=json&no_html=1&skip_disambig=1`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (ddgRes.ok) {
      const ddg = await ddgRes.json();
      const ans = ddg.AbstractText || ddg.Answer || ddg.Definition;
      if (ans && ans.length > 20) {
        return {
          text: `${ans}\n\n*(⚡ Free Web Answer — add \`GEMINI_API_KEY\` or \`GROQ_API_KEY\` to \`.env\` for full conversational & coding AI!)*`,
          provider: "DuckDuckGo Instant",
        };
      }
    }
  } catch { }

  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(clean)}&limit=1&namespace=0&format=json`;
    const sRes = await fetch(searchUrl, { signal: AbortSignal.timeout(5000) });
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
          if (sum?.extract) {
            return {
              text: `**${sum.title}**\n${sum.extract}\n\n*(⚡ Free Wiki Lookup — add \`GEMINI_API_KEY\` or \`GROQ_API_KEY\` to \`.env\` for full AI chat & coding!)*`,
              provider: "Wikipedia",
            };
          }
        }
      }
    }
  } catch { }

  return {
    text:
      `🧠 I'm online and ready, but no LLM API key is set in \`/root/Bot/.env\` yet!\n\n` +
      `**How to unlock full Antigravity-style AI in 30 seconds (100% Free):**\n` +
      `1. Get a free **Gemini API Key** at https://aistudio.google.com/apikey *(or **Groq API Key** at https://console.groq.com)*\n` +
      `2. Add \`GEMINI_API_KEY=your_key_here\` *(or \`GROQ_API_KEY=...\`) to \`/root/Bot/.env\`*\n` +
      `3. Run \`pm2 restart bot-ai\` — instant full AI with memory, coding, vision & web search!`,
    provider: "Setup Needed",
  };
}

async function generateAiReply({ guildId, scopeKey, personaKey, userPrompt, authorName, imageUrl }) {
  const persona = PERSONAS[personaKey] || PERSONAS.assistant;
  const memories = recallMemories(guildId, userPrompt);
  const memoryBlock = memories.length
    ? `\n\nServer knowledge you have memorized:\n- ${memories.join("\n- ")}`
    : "";
  const systemPrompt =
    `${persona.prompt}\nKeep replies clear and Discord-friendly (under 1850 chars unless writing detailed code). Never use @everyone or @here.` +
    memoryBlock;

  const history = getHistory(scopeKey, 14);

  // 1) Google Gemini (Primary — supports Live Google Search + Vision!)
  if (GEMINI_API_KEY) {
    const r = await callGemini({ systemPrompt, history, userPrompt, authorName, imageUrl });
    if (r) return r;
  }

  // 2) Groq (Ultra-fast free Llama 3.3 70B)
  if (GROQ_API_KEY) {
    try {
      const r = await callOpenAiCompatible({
        endpoint: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: GROQ_API_KEY,
        model: process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        systemPrompt,
        history,
        userPrompt,
        authorName,
      });
      if (r) return r;
    } catch (err) {
      console.warn("⚠️ [AIChat] Groq error:", err.message);
    }
  }

  // 3) OpenRouter
  if (OPENROUTER_API_KEY) {
    try {
      const r = await callOpenAiCompatible({
        endpoint: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: OPENROUTER_API_KEY,
        model: process.env.OPENROUTER_MODEL || "meta-llama/llama-3.3-70b-instruct:free",
        systemPrompt,
        history,
        userPrompt,
        authorName,
        extraHeaders: { "HTTP-Referer": "https://battamizdill.com", "X-Title": "Rainfall AI Bot" },
      });
      if (r) return r;
    } catch (err) {
      console.warn("⚠️ [AIChat] OpenRouter error:", err.message);
    }
  }

  // 4) OpenAI
  if (OPENAI_API_KEY) {
    try {
      const r = await callOpenAiCompatible({
        endpoint: "https://api.openai.com/v1/chat/completions",
        apiKey: OPENAI_API_KEY,
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        systemPrompt,
        history,
        userPrompt,
        authorName,
      });
      if (r) return r;
    } catch (err) {
      console.warn("⚠️ [AIChat] OpenAI error:", err.message);
    }
  }

  // 5) Free Web Knowledge Fallback
  return freeWebFallback(userPrompt);
}

// Smart chunking that preserves Discord's 2000-char limit safely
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
// DISCORD CLIENT & RATE LIMITER
// ============================================================================
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
  ],
  allowedMentions: { parse: [] },
});

const userCooldowns = new Map();
const lastPromptByMsg = new Map(); // botMessageId -> { scopeKey, guildId, prompt, authorName, personaKey }

function checkCooldown(userId) {
  const now = Date.now();
  const prev = userCooldowns.get(userId) || 0;
  if (now - prev < 2500) return Math.ceil((2500 - (now - prev)) / 1000);
  if (userCooldowns.size > 500) userCooldowns.clear();
  userCooldowns.set(userId, now);
  return 0;
}

client.once(Events.ClientReady, (c) => {
  const activeChs = db.prepare("SELECT COUNT(*) AS n FROM aichat_config WHERE enabled = 1 AND channel_id != ''").get().n;
  const memCount = db.prepare("SELECT COUNT(*) AS n FROM aichat_memories").get().n;
  console.log(`⚡ Antigravity-Style AI Chatbot online as ${c.user.tag} (${c.guilds.cache.size} servers)`);
  console.log(`🧠 Provider: ${getActiveProviderName()}`);
  console.log(`💾 Persisted: ${activeChs} auto-chat channel(s), ${memCount} server memory fact(s)`);
});

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;
  if (botLock.checkConflict(message.guild.id, "global", "ai.js")) return;

  const trimmed = message.content.trim();
  const guildId = message.guild.id;
  const cfg = getGuildConfig(guildId);

  // ── ADMIN & UTILITY COMMANDS ──────────────────────────────────────────────
  if (trimmed.startsWith(PREFIX)) {
    const parts = trimmed.slice(PREFIX.length).trim().split(/\s+/);
    const cmd = (parts[0] || "").toLowerCase();
    const rest = parts.slice(1).join(" ").trim();

    // %aichat <set #channel [force] | off | mode <name> | clear | status>
    if (cmd === "aichat" || cmd === "aibot") {
      const sub = (parts[1] || "status").toLowerCase();

      if (sub === "clear" || sub === "reset" || sub === "new") {
        const scopeKey = `${guildId}:${message.channel.id}`;
        const n = clearHistory(scopeKey);
        return message.reply(`🧹 Cleared **${n}** conversation message(s) in this channel — fresh chat started!`);
      }

      if (sub === "status" || sub === "help") {
        const pObj = PERSONAS[cfg.persona] || PERSONAS.assistant;
        const memCount = listMemories(guildId, 500).length;
        const embed = new EmbedBuilder()
          .setColor(THEME.CRIMSON)
          .setAuthor({
            name: "⚡ AI Assistant • Control Panel",
            iconURL: client.user?.displayAvatarURL?.(),
          })
          .setTitle("🔴🔵 Antigravity-Style AI Chatbot")
          .setDescription(
            `${THEME.DIVIDER}\n` +
              `**Provider:** \`${getActiveProviderName()}\`\n` +
              `**Auto-Chat Channel:** ${cfg.enabled && cfg.channel_id ? `<#${cfg.channel_id}>` : "*Not set (mention me or use `%ask`)*"}\n` +
              `**Persona:** ${pObj.emoji} **${pObj.label}** (\`${cfg.persona}\`)\n` +
              `**Server Memories:** **${memCount}** saved fact(s)`,
          )
          .addFields({
            name: "📌 Commands",
            value:
              `\`${PREFIX}ask <question>\` / \`${PREFIX}ai <question>\` / \`${PREFIX}code <task>\` — Ask AI anything\n` +
              `\`@Bot <question>\` or **Reply to my message** — Continue conversation with memory!\n` +
              `\`${PREFIX}aichat set #channel\` — Make a channel auto-chat (no prefix needed!)\n` +
              `\`${PREFIX}aichat mode <assistant|coder|hinglish|hinata|roast>\` — Switch style\n` +
              `\`${PREFIX}aichat clear\` — Start a fresh conversation\n` +
              `\`${PREFIX}teach <fact>\` · \`${PREFIX}memories\` · \`${PREFIX}forget <id>\``,
          })
          .setFooter({ text: "🌙 Persistent SQLite Memory • Multi-Turn Context" });
        return message.reply({ embeds: [embed] });
      }

      if (!(await perms.requireTierMessage(message, "admin", "configure the AI chatbot"))) return;

      if (sub === "set" || sub === "setup" || sub === "channel") {
        const isForce = parts.some((a) => /^(force|--force|update|reset)$/i.test(a));
        if (cfg.enabled && cfg.channel_id && message.guild.channels.cache.has(cfg.channel_id) && !isForce) {
          return message.reply(
            `✅ **AI Auto-Chat is already set up** in <#${cfg.channel_id}>! *(Survives PM2 restarts)*\n` +
              `*(Add \`force\` to move it: \`${PREFIX}aichat set #channel force\`, or \`${PREFIX}aichat off\` to disable.)*`,
          );
        }
        const ch = message.mentions.channels.first() || message.channel;
        saveGuildConfig(guildId, { channel_id: ch.id, enabled: 1 });
        return message.reply(
          `✅ **AI Auto-Chat enabled in ${ch}!**\nJust type any message in ${ch} to chat naturally with multi-turn memory *(saved permanently across restarts)*!`,
        );
      }

      if (sub === "off" || sub === "disable") {
        saveGuildConfig(guildId, { enabled: 0 });
        return message.reply("🛑 AI Auto-Chat channel disabled *(you can still use `@mention` or `%ask` anytime)*.");
      }

      if (sub === "mode" || sub === "persona") {
        const target = (parts[2] || "").toLowerCase();
        if (!PERSONAS[target]) {
          return message.reply(
            `🎭 Available personas: ${Object.entries(PERSONAS)
              .map(([k, v]) => `\`${k}\` (${v.emoji} ${v.label})`)
              .join(" · ")}`,
          );
        }
        saveGuildConfig(guildId, { persona: target });
        return message.reply(`✅ AI persona switched to ${PERSONAS[target].emoji} **${PERSONAS[target].label}**!`);
      }
      return;
    }

    // %teach <fact>
    if (cmd === "teach") {
      if (!(await perms.requireTierMessage(message, "admin", "teach the AI chatbot"))) return;
      if (!rest) return message.reply(`Usage: \`${PREFIX}teach <fact for the AI to remember>\``);
      const id = addMemory(guildId, rest, message.author.username);
      return message.reply(`🧠 Memorized **#${id}**: **${rest}** *(persists across restarts!)*`);
    }

    // %memories
    if (cmd === "memories") {
      const rows = listMemories(guildId, 20);
      if (!rows.length) {
        return message.reply(`🧠 No custom server memories yet! Admins can add them with \`${PREFIX}teach <fact>\`.`);
      }
      const list = rows.map((r) => `**#${r.id}** — ${r.fact} *(by ${r.added_by})*`).join("\n");
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(THEME.SAPPHIRE)
            .setTitle(`🧠 Server AI Memories (${rows.length})`)
            .setDescription(list.slice(0, 3900))
            .setFooter({ text: `Remove with ${PREFIX}forget <id>` }),
        ],
      });
    }

    // %forget <id>
    if (cmd === "forget") {
      if (!(await perms.requireTierMessage(message, "admin", "delete AI memories"))) return;
      const id = parseInt(parts[1], 10);
      if (!id) return message.reply(`Usage: \`${PREFIX}forget <memory-id>\``);
      const deleted = deleteMemory(guildId, id);
      return message.reply(deleted ? `🗑️ Forgot memory **#${id}**.` : `❌ Memory **#${id}** not found.`);
    }

    // %ask / %ai / %code <prompt>
    if (cmd === "ask" || cmd === "ai" || cmd === "code") {
      if (!rest) {
        return message.reply(`Usage: \`${PREFIX}${cmd} <your question or coding prompt>\``);
      }
      const wait = checkCooldown(message.author.id);
      if (wait) return message.reply(`⏳ Wait ${wait}s before sending another AI request.`);

      const forcedPersona = cmd === "code" ? "coder" : cfg.persona;
      return respondWithAi(message, rest, forcedPersona);
    }

    // Ignore other prefix commands (handled by other bots!)
    return;
  }

  // ── NATURAL CONVERSATION TRIGGERS ─────────────────────────────────────────
  const isAutoChannel = Boolean(cfg.enabled && cfg.channel_id && message.channel.id === cfg.channel_id);
  const isMentioned = message.mentions.has(client.user);
  let isReplyToMe = false;
  if (message.reference?.messageId) {
    const refMsg =
      message.channel.messages.cache.get(message.reference.messageId) ||
      (await message.channel.messages.fetch(message.reference.messageId).catch(() => null));
    if (refMsg?.author?.id === client.user.id) isReplyToMe = true;
  }

  if (!isAutoChannel && !isMentioned && !isReplyToMe) return;

  const cleanPrompt = trimmed.replace(new RegExp(`<@!?${client.user.id}>`, "g"), "").trim();
  const imgAtt = message.attachments.find((a) => (a.contentType || "").startsWith("image/"));
  if (!cleanPrompt && !imgAtt) return;

  const wait = checkCooldown(message.author.id);
  if (wait) return;

  if (!isAutoChannel) {
    const routed = await channelRouter.prepareFeatureMessage(message, "aiassistant");
    if (!routed) return;
    message = routed;
  }

  return respondWithAi(
    message,
    cleanPrompt || "Describe or help with this image.",
    cfg.persona,
    imgAtt?.url || null,
  );
});

async function respondWithAi(message, prompt, personaKey, imageUrl = null) {
  const guildId = message.guild.id;
  const scopeKey = `${guildId}:${message.channel.id}`;
  const targetCh = message.routedChannel || message.channel;

  await targetCh.sendTyping().catch(() => {});

  try {
    const result = await generateAiReply({
      guildId,
      scopeKey,
      personaKey,
      userPrompt: prompt,
      authorName: message.author.username,
      imageUrl,
    });

    appendHistory(scopeKey, "user", message.author.username, prompt);
    appendHistory(scopeKey, "assistant", client.user.username, result.text);

    const chunks = splitDiscordMessage(result.text, 1900);
    const controls = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId("ai_regen")
        .setLabel("Regenerate")
        .setEmoji("🔄")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("ai_clear")
        .setLabel("New Chat")
        .setEmoji("🧹")
        .setStyle(ButtonStyle.Primary),
    );

    let lastSent = null;
    for (let i = 0; i < chunks.length; i++) {
      const isLast = i === chunks.length - 1;
      const payload = {
        content: chunks[i],
        ...(isLast ? { components: [controls] } : {}),
      };
      if (i === 0) {
        lastSent = await message.reply(payload);
      } else {
        lastSent = await targetCh.send(payload);
      }
    }

    if (lastSent) {
      if (lastPromptByMsg.size > 150) lastPromptByMsg.clear();
      lastPromptByMsg.set(lastSent.id, {
        scopeKey,
        guildId,
        prompt,
        authorName: message.author.username,
        personaKey,
      });
    }
  } catch (err) {
    console.error("❌ [AIChat] Reply error:", err.message || err);
    await message.reply("⚠️ Hit a temporary snag generating a reply — please try again!").catch(() => {});
  }
}

// ── Interactive Buttons (Regenerate / New Chat) ────────────────────────────
client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isButton()) return;
  if (interaction.customId === "ai_clear") {
    const scopeKey = `${interaction.guildId}:${interaction.channelId}`;
    const n = clearHistory(scopeKey);
    return interaction.reply({
      content: `🧹 Cleared **${n}** chat turn(s) — fresh AI conversation started!`,
      ephemeral: true,
    });
  }
  if (interaction.customId === "ai_regen") {
    const ctx = lastPromptByMsg.get(interaction.message.id);
    if (!ctx) {
      return interaction.reply({ content: "ℹ️ That prompt expired — just send a new message!", ephemeral: true });
    }
    await interaction.deferUpdate();
    try {
      const result = await generateAiReply({
        guildId: ctx.guildId,
        scopeKey: ctx.scopeKey,
        personaKey: ctx.personaKey,
        userPrompt: ctx.prompt,
        authorName: ctx.authorName,
      });
      const chunks = splitDiscordMessage(result.text, 1900);
      await interaction.editReply({ content: chunks[0] });
    } catch {
      // Keep original reply on regen failure
    }
  }
});

function shutdown(sig) {
  console.log(`🛑 [AIChat] Shutting down (${sig})...`);
  try { db.close(); } catch { }
  try { client.destroy(); } catch { }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

botLock.attachClientLockGuard(client, "ai.js", { scope: "ai" });
client.login(BOT_TOKEN);
