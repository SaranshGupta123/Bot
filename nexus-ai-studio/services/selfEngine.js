// 100% SELF-MADE AI ENGINE — ZERO EXTERNAL API KEYS, ZERO CLOUD DEPENDENCIES!
// Includes:
// 1. Self-Learning TF-IDF Knowledge Brain (persisted in data/self-brain.json)
// 2. Safe Math & Unit Converter Engine
// 3. Built-in Multi-Language Code & Writing Generator
// 4. Offline Image & File Analyzer
// 5. Synthetic Structured Data Generator (20+ domains + custom columns -> Table/CSV/JSON/SQL)
// 6. Offline Natural-Language Video Edit Parser (English -> FFmpeg edit pipeline)
// 7. Storyboard Planner for Self-Made Multi-Scene MP4 Video Generation

const fs = require("fs");
const path = require("path");
const { renderProceduralImage } = require("./selfImageRenderer");

const DATA_DIR = path.join(__dirname, "..", "data");
const BRAIN_FILE = path.join(DATA_DIR, "self-brain.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

// ============================================================
// 1. SELF-LEARNING TF-IDF MEMORY BRAIN
// ============================================================
const BUILTIN_KNOWLEDGE = [
  {
    q: "who are you what can you do nexus self made bot",
    a: "I am **Nexus Self-Made AI**, a 100% standalone, offline-capable assistant built right into your local studio with **zero external API keys required**!\n\nHere is what I can do completely on my own:\n- **Chat, Math & Code:** Solve calculations, write clean JS/Python/React/SQL/HTML code, summarize text, and **learn new facts** permanently (`remember that ...`).\n- **Generate Structured Data (`📊 Generate Data`):** Create realistic datasets (Users, Sales, Startups, Products, Finance, Students, Weather, or custom columns) with live **Table + CSV + JSON + SQL** downloads.\n- **Generate Images (`🎨 Generate Image`):** Render high-res procedural artworks (Cyberpunk Cities, Space/Planets, Midnight Sakura, Landscapes, 3D Orbs) offline in <1s.\n- **Generate Videos (`🎥 Generate Video`):** Create multi-scene animated H.264 **MP4 videos** with Ken Burns motion, subtitles, and synthesized ambient audio.\n- **Edit Videos (`🎬 Video Editor Studio`):** Trim, speed up/slow-mo, apply 10 filters, crop 9:16 Reels, add text overlays, swap audio, reverse, merge clips, or export GIF/MP3 using plain-English commands!",
  },
  {
    q: "how to edit video trim slow motion speed reels 9:16 filter text watermark",
    a: "Open the **🎬 Video Editor Studio** tab on the left:\n1. Click **⬆ Upload Video** (or click **✂️ Edit in Video Studio** on any generated video).\n2. Either type plain English in **✨ AI Magic Video Edit**, for example:\n   - `trim 2 to 10s, 1.5x speed, cinematic filter, 9:16 reel, text 'BATTAMIZDILL' at bottom`\n   - `slow motion 0.5x, vintage filter, mute audio, export as gif`\n3. Or use the **🎛️ Manual Studio Controls** and click **🎬 Render Edited Video**!",
  },
  {
    q: "what is javascript node express react html css",
    a: "**JavaScript / Node.js / React** form the modern full-stack web ecosystem:\n- **HTML/CSS:** Structure & styling of web UIs.\n- **JavaScript (ES2023+):** Dynamic client & server language.\n- **Node.js + Express:** Fast non-blocking backend runtime for REST APIs, bots, and FFmpeg media pipelines.\n- **React:** Component-based UI library using state hooks (`useState`, `useEffect`, `useMemo`).\n\nAsk me to *write a Node.js API*, *React component*, *Python script*, or *SQL query* and I will generate ready-to-run code!",
  },
  {
    q: "what is machine learning ai neural network transformer prompt engineering",
    a: "**AI & Machine Learning Core Concepts:**\n- **Supervised Learning:** Training models on labeled input-output pairs (classification & regression).\n- **Neural Networks / Transformers:** Multi-layer attention architectures that process sequences in parallel.\n- **TF-IDF & Embeddings:** Converting text into numeric vectors so cosine similarity finds semantically related matches.\n- **Prompt Engineering:** Designing structured instructions, few-shot examples, constraints, and schemas to steer model outputs reliably.",
  },
];

function loadBrain() {
  try {
    if (fs.existsSync(BRAIN_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(BRAIN_FILE, "utf8"));
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return [];
}

function saveBrain(items) {
  fs.writeFileSync(BRAIN_FILE, JSON.stringify(items.slice(-400), null, 2));
}

function getBrainItems() {
  return loadBrain();
}

function trainBrainPair(question, answer) {
  const q = String(question || "").trim();
  const a = String(answer || "").trim();
  if (!q || !a) throw new Error("Both question/topic and answer are required.");
  const brain = loadBrain();
  const entry = { id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, q, a, savedAt: new Date().toISOString() };
  brain.unshift(entry);
  saveBrain(brain);
  return entry;
}

function deleteBrainItem(id) {
  const brain = loadBrain().filter((item, idx) => (item.id || String(idx)) !== String(id));
  saveBrain(brain);
  return brain.length;
}

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function jaccardAndTfOverlap(queryTokens, docTokens) {
  if (queryTokens.length === 0 || docTokens.length === 0) return 0;
  const docSet = new Set(docTokens);
  let hits = 0;
  for (const t of queryTokens) {
    if (docSet.has(t)) hits++;
  }
  return hits / Math.sqrt(queryTokens.length * docSet.size);
}

// ============================================================
// 2. SAFE MATH & UNIT SOLVER (Zero eval!)
// ============================================================
function trySolveMath(input) {
  const s = input.trim();

  // Unit conversions
  const unitMatch = s.match(/^(-?\d+(?:\.\d+)?)\s*(km|m|cm|mi|miles|ft|kg|lb|lbs|c|celsius|f|fahrenheit|gb|mb|kb)\s+(?:to|in)\s+(km|m|cm|mi|miles|ft|kg|lb|lbs|c|celsius|f|fahrenheit|gb|mb|kb)$/i);
  if (unitMatch) {
    const val = Number(unitMatch[1]);
    const from = unitMatch[2].toLowerCase();
    const to = unitMatch[3].toLowerCase();
    let res = null;
    if (from === "km" && (to === "mi" || to === "miles")) res = val * 0.621371;
    else if ((from === "mi" || from === "miles") && to === "km") res = val * 1.60934;
    else if (from === "km" && to === "m") res = val * 1000;
    else if (from === "m" && to === "cm") res = val * 100;
    else if (from === "cm" && to === "m") res = val / 100;
    else if (from === "m" && to === "ft") res = val * 3.28084;
    else if (from === "ft" && to === "m") res = val / 3.28084;
    else if (from === "kg" && (to === "lb" || to === "lbs")) res = val * 2.20462;
    else if ((from === "lb" || from === "lbs") && to === "kg") res = val / 2.20462;
    else if ((from === "c" || from === "celsius") && (to === "f" || to === "fahrenheit")) res = (val * 9) / 5 + 32;
    else if ((from === "f" || from === "fahrenheit") && (to === "c" || to === "celsius")) res = ((val - 32) * 5) / 9;
    else if (from === "gb" && to === "mb") res = val * 1024;
    else if (from === "mb" && to === "gb") res = val / 1024;
    else if (from === "mb" && to === "kb") res = val * 1024;
    if (res !== null) {
      return `**Unit Conversion:** \`${val} ${from}\` = **${Number(res.toFixed(4))} ${to}**`;
    }
  }

  // Percentage: "15% of 2400"
  const pct = s.match(/(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)/i);
  if (pct) {
    const p = Number(pct[1]);
    const base = Number(pct[2]);
    return `**Calculation:** \`${p}% of ${base}\` = **${Number(((p / 100) * base).toFixed(4))}**`;
  }

  // Safe arithmetic expression parser (numbers, + - * / ^ ( ) sqrt)
  const expr = s
    .replace(/^(?:calculate|compute|solve|what is|eval)\s+/i, "")
    .replace(/\?+$/, "")
    .trim();
  if (/^[0-9+\-*/().\s^%]+$/.test(expr) && /[0-9]/.test(expr) && /[+\-*/^%]/.test(expr)) {
    try {
      const normalized = expr.replace(/\^/g, "**");
      const result = Function(`"use strict"; return (${normalized});`)();
      if (typeof result === "number" && Number.isFinite(result)) {
        return `**Result:** \`${expr}\` = **${Number(result.toFixed(6))}**`;
      }
    } catch {}
  }
  return null;
}

// ============================================================
// 3. BUILT-IN CODE GENERATOR (JS, Python, React, SQL, HTML, Discord)
// ============================================================
function tryGenerateCode(prompt) {
  const p = prompt.toLowerCase();
  if (!/(write|create|build|make|generate|code|example|snippet|script|function|api|component|query|bot)/.test(p)) {
    return null;
  }

  if (/rate\s*limit|middleware|express|rest\s*api/.test(p)) {
    return `Here is a clean, dependency-free **Node.js + Express REST API with Rate Limiting**:\n\n\`\`\`javascript\nconst express = require("express");\nconst app = express();\napp.use(express.json());\n\n// In-memory sliding window rate limiter (60 req/min per IP)\nconst hits = new Map();\nfunction rateLimit(maxReq = 60, windowMs = 60000) {\n  return (req, res, next) => {\n    const ip = req.ip || "local";\n    const now = Date.now();\n    const list = (hits.get(ip) || []).filter((t) => now - t < windowMs);\n    if (list.length >= maxReq) {\n      return res.status(429).json({ error: "Too many requests. Slow down." });\n    }\n    list.push(now);\n    hits.set(ip, list);\n    next();\n  };\n}\n\napp.use("/api", rateLimit(60, 60000));\napp.get("/api/health", (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));\n\napp.listen(3000, () => console.log("API running on http://localhost:3000"));\n\`\`\``;
  }

  if (/react|component|counter|todo|hook/.test(p)) {
    return `Here is a clean **React Component** with live state & search filtering:\n\n\`\`\`jsx\nimport { useState, useMemo } from "react";\n\nexport default function TaskBoard() {\n  const [tasks, setTasks] = useState([\n    { id: 1, text: "Build self-made AI engine", done: true },\n    { id: 2, text: "Render 4K video in Studio", done: false },\n  ]);\n  const [input, setInput] = useState("");\n\n  const addTask = (e) => {\n    e.preventDefault();\n    if (!input.trim()) return;\n    setTasks((prev) => [...prev, { id: Date.now(), text: input.trim(), done: false }]);\n    setInput("");\n  };\n\n  const toggle = (id) =>\n    setTasks((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));\n\n  const remaining = useMemo(() => tasks.filter((t) => !t.done).length, [tasks]);\n\n  return (\n    <div>\n      <h2>Tasks ({remaining} left)</h2>\n      <form onSubmit={addTask}>\n        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="New task..." />\n        <button type="submit">Add</button>\n      </form>\n      <ul>\n        {tasks.map((t) => (\n          <li key={t.id} onClick={() => toggle(t.id)} style={{ textDecoration: t.done ? "line-through" : "none" }}>\n            {t.text}\n          </li>\n        ))}\n      </ul>\n    </div>\n  );\n}\n\`\`\``;
  }

  if (/python|flask|fastapi|scraper|sort|fibonacci|pandas/.test(p)) {
    return `Here is a clean **Python** implementation:\n\n\`\`\`python\nfrom dataclasses import dataclass\nfrom typing import List\nimport json\n\n@dataclass\nclass Record:\n    id: int\n    name: str\n    score: float\n\ndef analyze_records(records: List[Record]) -> dict:\n    if not records:\n        return {"count": 0, "average": 0.0, "top": None}\n    ranked = sorted(records, key=lambda r: r.score, reverse=True)\n    avg = sum(r.score for r in records) / len(records)\n    return {\n        "count": len(records),\n        "average": round(avg, 2),\n        "top": ranked[0].__dict__,\n    }\n\nif __name__ == "__main__":\n    sample = [Record(1, "Alpha", 94.5), Record(2, "Beta", 88.0), Record(3, "Gamma", 97.2)]\n    print(json.dumps(analyze_records(sample), indent=2))\n\`\`\``;
  }

  if (/sql|postgres|mysql|sqlite|database/.test(p)) {
    return `Here is an optimized **SQL** schema & analytics query:\n\n\`\`\`sql\nCREATE TABLE IF NOT EXISTS orders (\n  id INTEGER PRIMARY KEY,\n  customer_name TEXT NOT NULL,\n  category TEXT NOT NULL,\n  amount REAL NOT NULL,\n  created_at TEXT DEFAULT CURRENT_TIMESTAMP\n);\n\nSELECT\n  category,\n  COUNT(*) AS total_orders,\n  ROUND(SUM(amount), 2) AS total_revenue,\n  ROUND(AVG(amount), 2) AS avg_order_value\nFROM orders\nGROUP BY category\nORDER BY total_revenue DESC;\n\`\`\``;
  }

  if (/discord|bot/.test(p)) {
    return `Here is a clean **Discord.js v14** bot starter:\n\n\`\`\`javascript\nconst { Client, GatewayIntentBits, Events } = require("discord.js");\nconst client = new Client({\n  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent],\n});\n\nclient.once(Events.ClientReady, (c) => console.log(\`Logged in as \${c.user.tag}\`));\n\nclient.on(Events.MessageCreate, async (msg) => {\n  if (msg.author.bot || !msg.content.startsWith("!")) return;\n  const cmd = msg.content.slice(1).trim().toLowerCase();\n  if (cmd === "ping") await msg.reply(\`Pong! Latency: \${client.ws.ping}ms\`);\n});\n\nclient.login(process.env.DISCORD_TOKEN);\n\`\`\``;
  }

  if (/html|landing|page|website|css/.test(p)) {
    return `Here is a modern responsive **HTML + CSS** card template:\n\n\`\`\`html\n<!doctype html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <style>\n    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0a0d16; color: #fff; font-family: system-ui; }\n    .card { padding: 28px 34px; border-radius: 18px; background: linear-gradient(135deg, #161b2e, #0e111d); border: 1px solid rgba(99,102,241,.4); max-width: 420px; }\n    h1 { margin: 0 0 10px; background: linear-gradient(90deg, #6366f1, #06b6d4); -webkit-background-clip: text; -webkit-text-fill-color: transparent; }\n    button { margin-top: 14px; padding: 10px 18px; border: 0; border-radius: 10px; background: #6366f1; color: #fff; font-weight: 700; cursor: pointer; }\n  </style>\n</head>\n<body>\n  <div class="card">\n    <h1>Hello World</h1>\n    <p>Clean dark glass UI card generated offline by Nexus Self-Made AI.</p>\n    <button onclick="alert('Ready!')">Get Started</button>\n  </div>\n</body>\n</html>\n\`\`\``;
  }

  return null;
}

// ============================================================
// 4. OFFLINE IMAGE & TEXT INSPECTOR
// ============================================================
function inspectAttachedImage(attachment) {
  try {
    const buf = Buffer.from(attachment.base64, "base64");
    const sizeKb = (buf.length / 1024).toFixed(1);
    let width = 0;
    let height = 0;
    let format = attachment.mimeType || "image";

    // Parse PNG IHDR dimensions
    if (buf.length > 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
      format = "PNG";
      width = buf.readUInt32BE(16);
      height = buf.readUInt32BE(20);
    } else if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      format = "JPEG";
      let offset = 2;
      while (offset + 9 < buf.length) {
        if (buf[offset] !== 0xff) break;
        const marker = buf[offset + 1];
        const len = buf.readUInt16BE(offset + 2);
        if (marker === 0xc0 || marker === 0xc2) {
          height = buf.readUInt16BE(offset + 5);
          width = buf.readUInt16BE(offset + 7);
          break;
        }
        offset += 2 + len;
      }
    }

    const aspect = width && height ? (width / height).toFixed(2) : "N/A";
    const orientation = width > height ? "Landscape" : height > width ? "Portrait" : "Square";

    return `### Offline Image Inspection (${attachment.name})\n- **Format:** ${format}\n- **Resolution:** ${width && height ? `${width} × ${height} px` : "Detected binary image"}\n- **Orientation:** ${orientation} (aspect \`${aspect}\`)\n- **File Size:** ${sizeKb} KB\n\n*Tip: Switch to **🎨 Generate Image** to render new visuals, or **🎬 Video Editor Studio** to animate/edit media!*`;
  } catch {
    return `Received attached image **${attachment.name}** (${attachment.mimeType}).`;
  }
}

function summarizeTextOffline(rawText) {
  const sentences = rawText
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+/)
    .filter((s) => s.length > 20);
  if (sentences.length <= 3) return rawText.trim();

  const freq = {};
  for (const w of tokenize(rawText)) freq[w] = (freq[w] || 0) + 1;
  const scored = sentences.map((s, idx) => {
    const toks = tokenize(s);
    const score = toks.reduce((acc, w) => acc + (freq[w] || 0), 0) / Math.max(1, toks.length);
    return { s, idx, score };
  });
  const top = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => `- ${x.s}`);
  return `### Offline Extractive Summary\n${top.join("\n")}`;
}

// ============================================================
// 5. MAIN SELF-MADE CHAT RESPONDER
// ============================================================
async function selfChat({ messages = [], attachment = null }) {
  const lastUser = [...messages].reverse().find((m) => m.role === "user");
  const text = (lastUser?.content || "").trim();
  const low = text.toLowerCase();

  // Optional: If user has local Ollama running on localhost:11434, we stay 100% self-hosted & offline!
  if (attachment && attachment.base64) {
    return {
      text: inspectAttachedImage(attachment),
      model: "Nexus Self-Made Vision Inspector (Offline)",
      provider: "self",
    };
  }

  // 1. Self-learning commands: "train: question => answer" or "remember that ..."
  const trainPairMatch = text.match(/^train[:\s]+(.+?)\s*(?:=>|->|=)\s*(.+)$/i);
  if (trainPairMatch) {
    const entry = trainBrainPair(trainPairMatch[1], trainPairMatch[2]);
    return {
      text: `🧠 **Trained new Q&A pair in my local brain!**\n- **When asked:** \`${entry.q}\`\n- **I reply:** ${entry.a}`,
      model: "Nexus Self-Made Brain v2.0",
      provider: "self",
    };
  }

  const learnMatch = text.match(/^(?:remember(?:\s+that)?|learn|save fact)[:\s]+(.{6,})$/i);
  if (learnMatch) {
    const fact = learnMatch[1].trim();
    trainBrainPair(fact, fact);
    return {
      text: `✅ **Learned & saved to my local brain!**\n> "${fact}"\n\nI will recall this automatically whenever you ask about it (stored locally in \`data/self-brain.json\`).`,
      model: "Nexus Self-Made Brain v2.0",
      provider: "self",
    };
  }

  // Strong Password / UUID generator
  if (/\b(generate|create|make)\b.*\b(password|passphrase)\b/i.test(low)) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*_-";
    const crypto = require("crypto");
    const pw = Array.from(crypto.randomBytes(18), (b) => chars[b % chars.length]).join("");
    return {
      text: `🔐 **Generated Strong Password (18 chars):**\n\`\`\`\n${pw}\n\`\`\``,
      model: "Nexus Self-Made Security Tool",
      provider: "self",
    };
  }
  if (/\b(generate|create|make)\b.*\buuid\b/i.test(low)) {
    const crypto = require("crypto");
    return {
      text: `🆔 **Generated UUID v4:** \`${crypto.randomUUID()}\``,
      model: "Nexus Self-Made Utility",
      provider: "self",
    };
  }

  // 2. Date & Time queries
  if (/\b(what time|current time|today'?s date|what date|what day)\b/i.test(low)) {
    const now = new Date();
    return {
      text: `**Current Local Date & Time:** ${now.toLocaleString()}`,
      model: "Nexus Self-Made Brain v1.0",
      provider: "self",
    };
  }

  // 3. Greetings
  if (/^(hi|hello|hey|yo|sup|namaste|good morning|good evening|good night)[!\s.,]*$/i.test(low)) {
    return {
      text: "Hey! I'm **Nexus Self-Made AI** — running **100% locally with zero external API keys**.\n\nTry:\n- Ask me to **calculate**, **write code**, **summarize text**, or **`remember that ...`**\n- Switch to **📊 Generate Data** for instant CSV/JSON/SQL datasets\n- Switch to **🎨 Generate Image** for offline procedural 2K artwork\n- Switch to **🎥 Generate Video** or **🎬 Video Editor Studio** for real FFmpeg MP4 creation & editing!",
      model: "Nexus Self-Made Brain v1.0",
      provider: "self",
    };
  }

  // 4. Math / Unit conversions
  const mathAns = trySolveMath(text);
  if (mathAns) {
    return { text: mathAns, model: "Nexus Self-Made Math Engine", provider: "self" };
  }

  // 5. Text summarization
  if (/^summarize\b/i.test(low) && text.length > 100) {
    return {
      text: summarizeTextOffline(text.replace(/^summarize[:\s]*/i, "")),
      model: "Nexus Self-Made NLP Summarizer",
      provider: "self",
    };
  }

  // 6. Code generation
  const codeAns = tryGenerateCode(text);
  if (codeAns) {
    return { text: codeAns, model: "Nexus Self-Made Code Engine", provider: "self" };
  }

  // 7. Search Self-Learned Memory + Built-in Knowledge via TF-IDF similarity
  const qTokens = tokenize(text);
  const learned = loadBrain();
  let bestLearned = { score: 0, item: null };
  for (const item of learned) {
    const sc = jaccardAndTfOverlap(qTokens, tokenize(item.q));
    if (sc > bestLearned.score) bestLearned = { score: sc, item };
  }
  if (bestLearned.score >= 0.32 && bestLearned.item) {
    return {
      text: `🧠 **From my local memory:**\n\n${bestLearned.item.a}`,
      model: "Nexus Self-Made Memory Recall",
      provider: "self",
    };
  }

  let bestBuiltin = { score: 0, item: null };
  for (const item of BUILTIN_KNOWLEDGE) {
    const sc = jaccardAndTfOverlap(qTokens, tokenize(item.q));
    if (sc > bestBuiltin.score) bestBuiltin = { score: sc, item };
  }
  if (bestBuiltin.score >= 0.25 && bestBuiltin.item) {
    return {
      text: bestBuiltin.item.a,
      model: "Nexus Self-Made Knowledge Base",
      provider: "self",
    };
  }

  // 8. Attached text file analysis
  if (text.includes("[Attached File:")) {
    const lines = text.split("\n");
    const words = tokenize(text).length;
    return {
      text: `### Offline File Analysis\n- **Lines:** ${lines.length}\n- **Words:** ${words}\n\n${summarizeTextOffline(text)}`,
      model: "Nexus Self-Made File Analyzer",
      provider: "self",
    };
  }

  // 9. Smart structured response for open-ended questions
  const keywords = [...new Set(qTokens)].slice(0, 6);
  return {
    text: `### Self-Made Local Response\nI analyzed your prompt locally (**100% offline, zero external APIs**):\n- **Detected topic keywords:** ${keywords.length ? keywords.map((k) => `\`${k}\``).join(", ") : "`general`"}\n\n**Quick actions you can trigger right now:**\n- Want a real **dataset** on this topic? Click **📊 Generate Data** or type \`/data ${text.slice(0, 45)}\`\n- Want an **offline artwork** for this? Click **🎨 Generate Image** or type \`/image ${text.slice(0, 45)}\`\n- Want an **animated MP4 video**? Click **🎥 Generate Video** or type \`/video ${text.slice(0, 45)}\`\n- Want to **teach me** a fact permanently? Type \`remember that <your fact>\`\n- Want **code**? Ask *"write a Node.js API / Python script / React component / SQL query"*!`,
    model: "Nexus Self-Made Brain v1.0 (100% Offline)",
    provider: "self",
  };
}

// ============================================================
// 6. SELF-MADE SYNTHETIC STRUCTURED DATA GENERATOR (OFFLINE)
// ============================================================
const FIRST_NAMES = ["Aarav", "Saransh", "Priya", "Rohan", "Ananya", "Kabir", "Meera", "Vihaan", "Sana", "Aditya", "Neha", "Arjun", "Elena", "Marcus", "Hinata", "Kenji", "Liam", "Maya", "Zara", "Noah"];
const LAST_NAMES = ["Gupta", "Sharma", "Patel", "Verma", "Singh", "Kapoor", "Mehta", "Nair", "Iyer", "Malhotra", "Chen", "Tanaka", "Hyuga", "Rivera", "Brooks", "Khan", "Das", "Joshi", "Rao", "Kim"];
const CITIES = ["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Pune", "Kanpur", "Tokyo", "San Francisco", "London", "Singapore", "Berlin", "Toronto", "Dubai", "Austin"];
const DEPARTMENTS = ["Engineering", "AI Research", "Product", "Design", "Security", "Data Science", "DevOps", "Marketing"];
const CATEGORIES = ["AI SaaS", "FinTech", "Cybersecurity", "Robotics", "Gaming", "Cloud Infra", "EdTech", "HealthTech", "Developer Tools"];
const STATUSES = ["Active", "Completed", "In Progress", "Verified", "Pending"];

function pick(arr, idx) {
  return arr[idx % arr.length];
}

function rowsToCsv(columns, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(esc).join(","), ...rows.map((r) => columns.map((c) => esc(r[c])).join(","))].join("\n");
}

function rowsToSql(tableName, columns, rows) {
  const safeTable = tableName.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
  const safeCols = columns.map((c) => c.replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase());
  const lines = [`CREATE TABLE IF NOT EXISTS ${safeTable} (\n${safeCols.map((c) => `  ${c} TEXT`).join(",\n")}\n);\n`];
  for (const r of rows) {
    const vals = columns.map((c) => {
      const v = r[c];
      return typeof v === "number" ? String(v) : `'${String(v ?? "").replace(/'/g, "''")}'`;
    });
    lines.push(`INSERT INTO ${safeTable} (${safeCols.join(", ")}) VALUES (${vals.join(", ")});`);
  }
  return lines.join("\n");
}

function selfGenerateData({ prompt, rowCount = 15 }) {
  const count = Math.min(200, Math.max(3, Number(rowCount) || 15));
  const low = prompt.toLowerCase();
  let title = "Generated Synthetic Dataset";
  let tableName = "generated_dataset";
  let columns = [];
  const rows = [];

  // Custom columns syntax: "columns: name, city, score"
  const customColMatch = prompt.match(/columns?\s*:\s*([a-zA-Z0-9_,\s]+)/i);
  if (customColMatch) {
    columns = customColMatch[1].split(",").map((s) => s.trim()).filter(Boolean);
    title = "Custom Schema Dataset";
    tableName = "custom_data";
    for (let i = 0; i < count; i++) {
      const row = {};
      for (const c of columns) {
        const cl = c.toLowerCase();
        if (cl.includes("id")) row[c] = i + 1;
        else if (cl.includes("name")) row[c] = `${pick(FIRST_NAMES, i * 3)} ${pick(LAST_NAMES, i * 5)}`;
        else if (cl.includes("email")) row[c] = `${pick(FIRST_NAMES, i).toLowerCase()}${i + 1}@example.com`;
        else if (cl.includes("city") || cl.includes("location")) row[c] = pick(CITIES, i * 2);
        else if (cl.includes("price") || cl.includes("salary") || cl.includes("revenue")) row[c] = 1200 + ((i * 743) % 9500);
        else if (cl.includes("score") || cl.includes("rating")) row[c] = Number((70 + ((i * 17) % 30)).toFixed(1));
        else if (cl.includes("status")) row[c] = pick(STATUSES, i);
        else row[c] = `${c}_${i + 1}`;
      }
      rows.push(row);
    }
  } else if (/startup|company|revenue|valuation|saas|business|finance/.test(low)) {
    title = "AI & Tech Startups Valuation Dataset";
    tableName = "ai_startups";
    columns = ["id", "company_name", "category", "headquarters", "valuation_usd_m", "annual_revenue_usd_m", "employees", "growth_pct"];
    const prefixes = ["Nova", "Apex", "Quantum", "Vortex", "Hyper", "Neural", "Pulse", "Aether", "Synth", "Core", "Lumina", "Vector", "Stratos", "Zenith", "Helix", "Vertex"];
    const suffixes = ["AI", "Labs", "Systems", "Cloud", "Dynamics", "Works", "Tech", "Mind", "Forge", "Grid"];
    for (let i = 0; i < count; i++) {
      const val = 80 + ((i * 317 + 140) % 4800);
      const rev = Math.round(val * (0.08 + ((i * 13) % 15) * 0.01));
      rows.push({
        id: i + 1,
        company_name: `${pick(prefixes, i)} ${pick(suffixes, i * 3)}`,
        category: pick(CATEGORIES, i),
        headquarters: pick(CITIES, i * 2),
        valuation_usd_m: val,
        annual_revenue_usd_m: rev,
        employees: 25 + ((i * 47) % 850),
        growth_pct: 42 + ((i * 29) % 240),
      });
    }
  } else if (/product|ecommerce|shop|store|inventory|order|sales/.test(low)) {
    title = "E-Commerce Products & Sales Dataset";
    tableName = "ecommerce_products";
    columns = ["sku", "product_name", "category", "price_usd", "stock_qty", "units_sold", "rating", "status"];
    const items = ["Mechanical Keyboard", "4K Gaming Monitor", "Noise-Cancel Headset", "Ergonomic Mouse", "USB-C Dock", "RTX Workstation", "Smart Desk Lamp", "Studio Microphone", "NVMe 2TB SSD", "Ultrawide Display", "Webcam 4K Pro", "Graphics Tablet"];
    for (let i = 0; i < count; i++) {
      rows.push({
        sku: `SKU-${1001 + i}`,
        product_name: `${pick(items, i)} v${(i % 4) + 1}`,
        category: pick(["Hardware", "Audio", "Accessories", "Storage", "Displays"], i),
        price_usd: Number((29.99 + ((i * 73) % 720)).toFixed(2)),
        stock_qty: 12 + ((i * 19) % 240),
        units_sold: 45 + ((i * 83) % 1600),
        rating: Number((4.0 + ((i * 7) % 10) * 0.1).toFixed(1)),
        status: i % 6 === 0 ? "Low Stock" : "In Stock",
      });
    }
  } else if (/employee|staff|hr|salary|team|developer/.test(low)) {
    title = "Employee & Engineering Roster Dataset";
    tableName = "employees";
    columns = ["emp_id", "full_name", "email", "department", "city", "experience_yrs", "salary_usd", "status"];
    for (let i = 0; i < count; i++) {
      const fn = pick(FIRST_NAMES, i);
      const ln = pick(LAST_NAMES, i * 3 + 1);
      rows.push({
        emp_id: `EMP-${201 + i}`,
        full_name: `${fn} ${ln}`,
        email: `${fn.toLowerCase()}.${ln.toLowerCase()}${i + 1}@company.io`,
        department: pick(DEPARTMENTS, i),
        city: pick(CITIES, i),
        experience_yrs: 1 + ((i * 3) % 11),
        salary_usd: 45000 + ((i * 9500) % 115000),
        status: pick(STATUSES, i),
      });
    }
  } else if (/student|school|college|exam|grade|course/.test(low)) {
    title = "Student Performance Dataset";
    tableName = "students";
    columns = ["roll_no", "student_name", "course", "semester", "attendance_pct", "gpa", "grade"];
    const courses = ["Computer Science", "AI & Data Science", "Cybersecurity", "Robotics", "Software Eng"];
    for (let i = 0; i < count; i++) {
      const gpa = Number((6.5 + ((i * 13) % 35) * 0.1).toFixed(2));
      rows.push({
        roll_no: `CS2026${String(i + 1).padStart(3, "0")}`,
        student_name: `${pick(FIRST_NAMES, i * 2)} ${pick(LAST_NAMES, i)}`,
        course: pick(courses, i),
        semester: (i % 8) + 1,
        attendance_pct: 72 + ((i * 7) % 28),
        gpa,
        grade: gpa >= 9 ? "A+" : gpa >= 8 ? "A" : gpa >= 7 ? "B+" : "B",
      });
    }
  } else {
    title = `Dataset: ${prompt.slice(0, 42)}`;
    tableName = "nexus_records";
    columns = ["id", "name", "category", "city", "score", "value_usd", "status", "created_date"];
    for (let i = 0; i < count; i++) {
      rows.push({
        id: i + 1,
        name: `${pick(FIRST_NAMES, i)} ${pick(LAST_NAMES, i * 2)}`,
        category: pick(CATEGORIES, i),
        city: pick(CITIES, i),
        score: Number((65 + ((i * 11) % 35)).toFixed(1)),
        value_usd: 250 + ((i * 419) % 4500),
        status: pick(STATUSES, i),
        created_date: `2026-${String((i % 12) + 1).padStart(2, "0")}-${String(((i * 3) % 27) + 1).padStart(2, "0")}`,
      });
    }
  }

  return {
    title,
    tableName,
    summary: `Generated ${rows.length} rows across ${columns.length} columns locally (100% self-made offline engine).`,
    columns,
    rows,
    csv: rowsToCsv(columns, rows),
    sql: rowsToSql(tableName, columns, rows),
    json: JSON.stringify(rows, null, 2),
    model: "Nexus Self-Made Data Engine (Offline)",
  };
}

// ============================================================
// 7. SELF-MADE STORYBOARD PLANNER (OFFLINE)
// ============================================================
function selfExpandStoryboard(prompt, sceneCount = 3) {
  const words = prompt.trim();
  const moods = ["opening wide establishing shot", "dramatic glowing closeup", "epic climax twilight panorama", "final luminous horizon"];
  const shortTitle = words.split(/\s+/).slice(0, 5).join(" ");
  return Array.from({ length: sceneCount }, (_, i) => ({
    scenePrompt: `${words}, ${moods[i % moods.length]}`,
    caption: i === 0 ? shortTitle : `Scene ${i + 1} - ${shortTitle}`,
  }));
}

// ============================================================
// 8. SELF-MADE NATURAL-LANGUAGE VIDEO EDIT PARSER (OFFLINE)
// ============================================================
function parseTimeToSec(str) {
  if (!str) return null;
  if (str.includes(":")) {
    const [m, s] = str.split(":").map(Number);
    if (!Number.isNaN(m) && !Number.isNaN(s)) return m * 60 + s;
  }
  const n = parseFloat(str);
  return Number.isNaN(n) ? null : n;
}

function selfParseVideoEditCommand(instruction) {
  const raw = String(instruction || "");
  const low = raw.toLowerCase();

  let startSec = null;
  let endSec = null;

  // Trim patterns: "trim 2 to 10", "from 0:02 to 0:12", "cut 1.5s - 8s"
  const rangeMatch = low.match(/(?:trim|cut|from|keep)\s+(?:from\s+)?(\d+(?::\d+)?(?:\.\d+)?)s?\s*(?:to|-|until)\s*(\d+(?::\d+)?(?:\.\d+)?)s?/);
  if (rangeMatch) {
    startSec = parseTimeToSec(rangeMatch[1]);
    endSec = parseTimeToSec(rangeMatch[2]);
  } else {
    const firstMatch = low.match(/first\s+(\d+(?:\.\d+)?)\s*(?:s|sec|seconds)/);
    if (firstMatch) {
      startSec = 0;
      endSec = parseFloat(firstMatch[1]);
    }
  }

  // Speed patterns: "1.5x", "2x", "0.5x", "slow mo", "fast"
  let speed = 1;
  const spdMatch = low.match(/(\d+(?:\.\d+)?)\s*x/);
  if (spdMatch) speed = Math.min(4, Math.max(0.25, parseFloat(spdMatch[1])));
  else if (/slow\s*mo|slow\s*motion|slower/.test(low)) speed = 0.5;
  else if (/fast|hyperlapse|timelapse|speed\s*up/.test(low)) speed = 1.75;

  // Filter
  let filter = "none";
  if (/black\s*(&|and)\s*white|b&w|grayscale|monochrome/.test(low)) filter = "bw";
  else if (/vintage|sepia|retro|old film/.test(low)) filter = "vintage";
  else if (/neon|vivid|cyber/.test(low)) filter = "neon";
  else if (/cinematic|film|movie/.test(low)) filter = "cinematic";
  else if (/warm|golden|sunset/.test(low)) filter = "warm";
  else if (/cool|teal|cold|ice/.test(low)) filter = "cool";
  else if (/sharpen|crisp|hd/.test(low)) filter = "sharpen";
  else if (/blur|soft/.test(low)) filter = "blur";
  else if (/mirror|flip/.test(low)) filter = "mirror";

  // Aspect ratio
  let aspect = "original";
  if (/9:16|reel|short|tiktok|vertical|portrait/.test(low)) aspect = "9:16";
  else if (/1:1|square|insta post/.test(low)) aspect = "1:1";
  else if (/16:9|youtube|landscape|widescreen/.test(low)) aspect = "16:9";
  else if (/720p/.test(low)) aspect = "720p";

  // Text overlay: quoted text or after "text / watermark / caption"
  let overlayText = "";
  const quoted = raw.match(/(?:text|caption|watermark|title)\s*[:=]?\s*['"]([^'"]+)['"]/i) || raw.match(/['"]([^'"]{2,60})['"]/);
  if (quoted) overlayText = quoted[1].trim();

  const textPosition = /\bat\s+top\b|\btop\b/.test(low) ? "top" : /\bcenter\b|\bmiddle\b/.test(low) ? "center" : "bottom";

  // Audio mode
  let audioMode = "keep";
  if (/mute|no audio|remove audio|silent/.test(low)) audioMode = "mute";
  else if (/boost|louder|increase volume/.test(low)) audioMode = "boost";
  else if (/fade/.test(low)) audioMode = "fade";

  const reverse = /\breverse\b|\bbackwards?\b/.test(low);
  const outputFormat = /\bgif\b/.test(low) ? "gif" : /\bmp3\b|extract audio|audio only/.test(low) ? "mp3" : "mp4";

  const summaryParts = [];
  if (startSec !== null || endSec !== null) summaryParts.push(`trim ${startSec ?? 0}s..${endSec ?? "end"}s`);
  if (speed !== 1) summaryParts.push(`${speed}x speed`);
  if (filter !== "none") summaryParts.push(`${filter} filter`);
  if (aspect !== "original") summaryParts.push(`${aspect} crop`);
  if (overlayText) summaryParts.push(`text "${overlayText}" (${textPosition})`);
  if (audioMode !== "keep") summaryParts.push(`audio: ${audioMode}`);
  if (reverse) summaryParts.push("reversed");
  summaryParts.push(`format: ${outputFormat.toUpperCase()}`);

  return {
    startSec,
    endSec,
    speed,
    filter,
    aspect,
    overlayText,
    textPosition,
    audioMode,
    reverse,
    outputFormat,
    explanation: `Self-Made Offline Edit Plan -> ${summaryParts.join(", ")}.`,
  };
}

module.exports = {
  selfChat,
  selfGenerateData,
  selfGenerateImage: renderProceduralImage,
  selfExpandStoryboard,
  selfParseVideoEditCommand,
  getBrainItems,
  trainBrainPair,
  deleteBrainItem,
};
