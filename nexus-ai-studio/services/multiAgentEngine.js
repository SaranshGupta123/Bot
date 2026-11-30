// Multi-Agent AI Router (Gemini, ChatGPT/OpenAI, Claude, Groq, OpenRouter, DeepSeek + Self-Made Offline)
// Uses pure native Node fetch() — zero extra SDKs, live .env reading/writing, and Multi-Agent Parallel Mode!

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const selfEngine = require("./selfEngine");

const ENV_FILE = path.join(__dirname, "..", ".env");
const PARENT_ENV_FILE = path.join(__dirname, "..", "..", ".env");

const AGENT_CATALOG = [
  {
    id: "gemini",
    name: "Google Gemini",
    envKey: "GEMINI_API_KEY",
    model: "gemini-2.5-flash",
    keyUrl: "https://aistudio.google.com/apikey",
    supportsVision: true,
    supportsImages: true,
    badge: "Free Tier + Vision + Images",
  },
  {
    id: "openai",
    name: "OpenAI ChatGPT",
    envKey: "OPENAI_API_KEY",
    model: "gpt-4o-mini",
    keyUrl: "https://platform.openai.com/api-keys",
    supportsVision: true,
    supportsImages: true,
    badge: "GPT-4o Mini + Vision",
  },
  {
    id: "claude",
    name: "Anthropic Claude",
    envKey: "ANTHROPIC_API_KEY",
    model: "claude-3-5-sonnet-latest",
    keyUrl: "https://console.anthropic.com/settings/keys",
    supportsVision: true,
    supportsImages: false,
    badge: "Claude 3.5 Sonnet",
  },
  {
    id: "groq",
    name: "Groq (Llama 3.3 70B)",
    envKey: "GROQ_API_KEY",
    model: "llama-3.3-70b-versatile",
    keyUrl: "https://console.groq.com/keys",
    supportsVision: false,
    supportsImages: false,
    badge: "Free Ultra-Fast",
  },
  {
    id: "openrouter",
    name: "OpenRouter",
    envKey: "OPENROUTER_API_KEY",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    keyUrl: "https://openrouter.ai/keys",
    supportsVision: false,
    supportsImages: false,
    badge: "100+ Free & Pro Models",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    envKey: "DEEPSEEK_API_KEY",
    model: "deepseek-chat",
    keyUrl: "https://platform.deepseek.com/api_keys",
    supportsVision: false,
    supportsImages: false,
    badge: "DeepSeek V3",
  },
  {
    id: "huggingface",
    name: "Hugging Face AI",
    envKey: "HF_TOKEN",
    model: "Qwen/Qwen3.8-Flash-Next",
    keyUrl: "https://huggingface.co/settings/tokens",
    supportsVision: false,
    supportsImages: false,
    badge: "Qwen 3.8 / DeepSeek / Llama (107+ Models)",
  },
  {
    id: "self",
    name: "Self-Made Local AI",
    envKey: null,
    model: "nexus-self-v2",
    keyUrl: "",
    supportsVision: true,
    supportsImages: true,
    badge: "100% Offline · Always Ready",
  },
];

// ============================================================
// LIVE .ENV LOADER & SAVER (Zero external dotenv dependency needed!)
// ============================================================
function parseEnvFile(filePath) {
  const map = {};
  if (!fs.existsSync(filePath)) return map;
  const lines = fs.readFileSync(filePath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    if (v) map[k] = v;
  }
  return map;
}

function loadEnvIntoProcess() {
  const parentVars = parseEnvFile(PARENT_ENV_FILE);
  const localVars = parseEnvFile(ENV_FILE);
  const merged = { ...parentVars, ...localVars };
  for (const [k, v] of Object.entries(merged)) {
    // Auto-route misplaced Hugging Face token (hf_...) out of GEMINI_API_KEY into HF_TOKEN
    if (k === "GEMINI_API_KEY" && v.startsWith("hf_")) {
      if (!process.env.HF_TOKEN) process.env.HF_TOKEN = v;
      continue;
    }
    if (!process.env[k]) {
      process.env[k] = v;
    }
  }
}

loadEnvIntoProcess();

function maskKey(val) {
  if (!val || val.length < 8) return "";
  return `${val.slice(0, 5)}••••${val.slice(-4)}`;
}

function getAgentsStatus() {
  return AGENT_CATALOG.map((a) => {
    const raw = a.envKey ? (process.env[a.envKey] || "").trim() : "LOCAL";
    const connected = a.id === "self" ? true : raw.length > 4;
    return {
      ...a,
      connected,
      maskedKey: a.envKey && connected ? maskKey(raw) : "",
    };
  });
}

function saveKeysToEnv(updates = {}) {
  const allowedKeys = new Set(AGENT_CATALOG.map((a) => a.envKey).filter(Boolean));
  const current = parseEnvFile(ENV_FILE);
  if (!current.PORT) current.PORT = process.env.PORT || "5180";

  for (const [k, rawVal] of Object.entries(updates)) {
    if (!allowedKeys.has(k)) continue;
    const val = String(rawVal || "").trim();
    if (val === "__CLEAR__") {
      delete current[k];
      delete process.env[k];
    } else if (val.length > 0) {
      current[k] = val;
      process.env[k] = val;
    }
  }

  const lines = [
    "# Nexus AI Studio — Multi-Agent API Keys",
    `PORT=${current.PORT || "5180"}`,
  ];
  for (const a of AGENT_CATALOG) {
    if (!a.envKey) continue;
    lines.push(`${a.envKey}=${current[a.envKey] || ""}`);
  }
  fs.writeFileSync(ENV_FILE, lines.join("\n") + "\n", "utf8");
  return getAgentsStatus();
}

// ============================================================
// INDIVIDUAL PROVIDER REST CALLS
// ============================================================
async function callGemini(messages, systemPrompt, attachment) {
  const key = (process.env.GEMINI_API_KEY || "").trim();
  if (!key) throw new Error("GEMINI_API_KEY is not configured.");

  const contents = messages.slice(-16).map((m, idx, arr) => {
    const isLast = idx === arr.length - 1;
    const parts = [];
    if (m.content) parts.push({ text: m.content });
    if (isLast && attachment?.base64) {
      parts.push({
        inlineData: {
          mimeType: attachment.mimeType || "image/png",
          data: attachment.base64,
        },
      });
    }
    return { role: m.role === "assistant" ? "model" : "user", parts };
  });

  const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"];
  let lastErr = "Gemini request failed";
  for (const model of models) {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: { temperature: 0.7 },
        }),
      },
    );
    const data = await res.json();
    if (res.ok) {
      const text = (data?.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || "")
        .join("\n")
        .trim();
      if (text) return { text, model, agent: "gemini", agentName: "Google Gemini" };
    } else {
      lastErr = data?.error?.message || `HTTP ${res.status}`;
    }
  }
  throw new Error(lastErr);
}

async function callOpenAICompatible({ endpoint, key, model, agent, agentName, messages, systemPrompt, attachment, extraHeaders = {} }) {
  if (!key) throw new Error(`${agentName} API key is not configured.`);

  const formatted = [{ role: "system", content: systemPrompt }];
  messages.slice(-16).forEach((m, idx, arr) => {
    const isLast = idx === arr.length - 1;
    if (isLast && attachment?.base64 && attachment.mimeType?.startsWith("image/") && agent === "openai") {
      formatted.push({
        role: m.role === "assistant" ? "assistant" : "user",
        content: [
          { type: "text", text: m.content || "Analyze this image." },
          { type: "image_url", image_url: { url: `data:${attachment.mimeType};base64,${attachment.base64}` } },
        ],
      });
    } else {
      formatted.push({ role: m.role === "assistant" ? "assistant" : "user", content: m.content });
    }
  });

  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
      ...extraHeaders,
    },
    body: JSON.stringify({ model, messages: formatted, temperature: 0.7 }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error?.message || `${agentName} HTTP ${res.status}`);
  const text = data?.choices?.[0]?.message?.content?.trim() || "";
  if (!text) throw new Error(`${agentName} returned empty response.`);
  return { text, model: data.model || model, agent, agentName };
}

async function callClaude(messages, systemPrompt, attachment) {
  const key = (process.env.ANTHROPIC_API_KEY || "").trim();
  if (!key) throw new Error("ANTHROPIC_API_KEY is not configured.");

  const formatted = messages.slice(-16).map((m, idx, arr) => {
    const isLast = idx === arr.length - 1;
    if (isLast && attachment?.base64 && attachment.mimeType?.startsWith("image/")) {
      return {
        role: m.role === "assistant" ? "assistant" : "user",
        content: [
          { type: "image", source: { type: "base64", media_type: attachment.mimeType, data: attachment.base64 } },
          { type: "text", text: m.content || "Analyze this image." },
        ],
      };
    }
    return { role: m.role === "assistant" ? "assistant" : "user", content: m.content };
  });

  const claudeModels = ["claude-3-5-haiku-latest", "claude-3-5-sonnet-latest", "claude-3-haiku-20240307"];
  let lastErr = "Claude request failed";
  for (const model of claudeModels) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        system: systemPrompt,
        messages: formatted,
      }),
    });
    const data = await res.json();
    if (res.ok) {
      const text = (data.content || []).map((c) => c.text || "").join("\n").trim();
      if (text) return { text, model: data.model || model, agent: "claude", agentName: "Anthropic Claude" };
    } else {
      lastErr = data?.error?.message || `Claude HTTP ${res.status}`;
      if (res.status === 401 || res.status === 403) break;
    }
  }
  throw new Error(lastErr);
}

async function runSingleAgent(agentId, { messages, systemPrompt, attachment }) {
  const sys =
    systemPrompt ||
    "You are a helpful, accurate AI assistant inside Nexus AI Studio. Format responses clearly using Markdown and clean code blocks.";

  if (agentId === "self") {
    const r = await selfEngine.selfChat({ messages, attachment });
    return { text: r.text, model: r.model, agent: "self", agentName: "Self-Made Local AI" };
  }
  if (agentId === "gemini") return callGemini(messages, sys, attachment);
  if (agentId === "claude") return callClaude(messages, sys, attachment);
  if (agentId === "openai") {
    return callOpenAICompatible({
      endpoint: "https://api.openai.com/v1/chat/completions",
      key: (process.env.OPENAI_API_KEY || "").trim(),
      model: "gpt-4o-mini",
      agent: "openai",
      agentName: "OpenAI ChatGPT",
      messages,
      systemPrompt: sys,
      attachment,
    });
  }
  if (agentId === "groq") {
    const groqKey = (process.env.GROQ_API_KEY || "").trim();
    const groqModels = ["llama-3.3-70b-versatile", "llama-3.1-8b-instant", "gemma2-9b-it"];
    let lastErr = "Groq request failed";
    for (const model of groqModels) {
      try {
        return await callOpenAICompatible({
          endpoint: "https://api.groq.com/openai/v1/chat/completions",
          key: groqKey,
          model,
          agent: "groq",
          agentName: "Groq Free AI",
          messages,
          systemPrompt: sys,
        });
      } catch (e) {
        lastErr = e.message;
        if (/401|invalid api key/i.test(lastErr)) break;
      }
    }
    throw new Error(lastErr);
  }
  if (agentId === "openrouter") {
    return callOpenAICompatible({
      endpoint: "https://openrouter.ai/api/v1/chat/completions",
      key: (process.env.OPENROUTER_API_KEY || "").trim(),
      model: "meta-llama/llama-3.3-70b-instruct:free",
      agent: "openrouter",
      agentName: "OpenRouter",
      messages,
      systemPrompt: sys,
      extraHeaders: { "HTTP-Referer": "http://localhost:5180", "X-Title": "Nexus AI Studio" },
    });
  }
  if (agentId === "deepseek") {
    return callOpenAICompatible({
      endpoint: "https://api.deepseek.com/chat/completions",
      key: (process.env.DEEPSEEK_API_KEY || "").trim(),
      model: "deepseek-chat",
      agent: "deepseek",
      agentName: "DeepSeek",
      messages,
      systemPrompt: sys,
    });
  }
  if (agentId === "huggingface") {
    const hfKey = (process.env.HF_TOKEN || "").trim();
    const hfModels = [
      "Qwen/Qwen3.8-Flash-Next",
      "deepseek-ai/DeepSeek-V4.1-Flash",
      "meta-llama/Llama-3.2-3B-Instruct",
    ];
    let lastErr = "Hugging Face request failed";
    for (const model of hfModels) {
      try {
        return await callOpenAICompatible({
          endpoint: "https://router.huggingface.co/v1/chat/completions",
          key: hfKey,
          model,
          agent: "huggingface",
          agentName: "Hugging Face AI",
          messages,
          systemPrompt: sys,
        });
      } catch (e) {
        lastErr = e.message;
      }
    }
    throw new Error(lastErr);
  }
  throw new Error(`Unknown agent: ${agentId}`);
}

function getBestConnectedAgent() {
  const priority = ["gemini", "openai", "claude", "groq", "openrouter", "deepseek", "huggingface", "self"];
  const status = getAgentsStatus();
  for (const id of priority) {
    const found = status.find((a) => a.id === id && a.connected);
    if (found) return found.id;
  }
  return "self";
}

// ============================================================
// MULTI-AGENT CHAT (Single Agent OR Parallel "ALL Active Agents"!)
// ============================================================
async function runMultiAgentChat({ agent = "auto", messages, systemPrompt = "", attachment = null }) {
  if (agent === "all") {
    const activeCloud = getAgentsStatus()
      .filter((a) => a.connected && a.id !== "self")
      .map((a) => a.id);
    const targets = activeCloud.length > 0 ? [...activeCloud, "self"] : ["self"];

    const settled = await Promise.all(
      targets.map(async (id) => {
        const t0 = Date.now();
        try {
          const res = await runSingleAgent(id, { messages, systemPrompt, attachment });
          return { ok: true, ...res, elapsedMs: Date.now() - t0 };
        } catch (err) {
          const info = AGENT_CATALOG.find((a) => a.id === id);
          return {
            ok: false,
            agent: id,
            agentName: info?.name || id,
            model: info?.model || "",
            text: `Error: ${err.message}`,
            elapsedMs: Date.now() - t0,
          };
        }
      }),
    );

    const primaryText = settled.find((s) => s.ok)?.text || settled[0]?.text || "";
    return {
      multiAgent: true,
      text: primaryText,
      model: `Multi-Agent (${targets.join(" + ")})`,
      responses: settled,
    };
  }

  const chosen = agent === "auto" ? getBestConnectedAgent() : agent;
  try {
    const res = await runSingleAgent(chosen, { messages, systemPrompt, attachment });
    return { multiAgent: false, ...res };
  } catch (err) {
    // Seamless fallback to Self-Made Local AI if cloud key hits quota/offline
    if (chosen !== "self") {
      const fb = await runSingleAgent("self", { messages, systemPrompt, attachment });
      return {
        multiAgent: false,
        ...fb,
        text: `*(Fallback to Self-Made Local AI because ${chosen} returned: ${err.message})*\n\n${fb.text}`,
      };
    }
    throw err;
  }
}

// ============================================================
// MULTI-AGENT STRUCTURED DATA GENERATOR (CSV / JSON / SQL / Table)
// ============================================================
function rowsToCsv(columns, rows) {
  const esc = (v) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return [columns.map(esc).join(","), ...rows.map((r) => columns.map((c) => esc(r[c])).join(","))].join("\n");
}

function rowsToSql(tableName, columns, rows) {
  const safeTable = (tableName || "dataset").replace(/[^a-zA-Z0-9_]/g, "_").toLowerCase();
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

async function generateMultiAgentData({ prompt, rowCount = 15, agent = "auto" }) {
  const count = Math.min(100, Math.max(3, Number(rowCount) || 15));
  const chosen = agent === "auto" || agent === "all" ? getBestConnectedAgent() : agent;

  if (chosen === "self") {
    return selfEngine.selfGenerateData({ prompt, rowCount: count });
  }

  const dataPrompt = `Generate a realistic, accurate structured dataset for: "${prompt}".
Return ONLY raw valid JSON (no markdown fences, no prose):
{
  "title": "Dataset title",
  "tableName": "snake_case_name",
  "summary": "One concise sentence describing the dataset",
  "columns": ["col1", "col2"],
  "rows": [ { "col1": "...", "col2": 123 } ]
}
Generate exactly ${count} varied, realistic rows.`;

  try {
    const res = await runSingleAgent(chosen, {
      messages: [{ role: "user", content: dataPrompt }],
      systemPrompt: "You are a precision data generator. Output strictly raw JSON only.",
    });
    const m = res.text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("Non-JSON output");
    const parsed = JSON.parse(m[0]);
    const rows = Array.isArray(parsed.rows) ? parsed.rows : [];
    const columns =
      Array.isArray(parsed.columns) && parsed.columns.length > 0
        ? parsed.columns
        : rows[0]
          ? Object.keys(rows[0])
          : [];
    if (rows.length === 0) throw new Error("Empty rows");

    return {
      title: parsed.title || "AI Generated Dataset",
      tableName: parsed.tableName || "ai_dataset",
      summary: `${parsed.summary || `Generated ${rows.length} rows.`} (Powered by ${res.agentName} · ${res.model})`,
      columns,
      rows,
      csv: rowsToCsv(columns, rows),
      sql: rowsToSql(parsed.tableName || "ai_dataset", columns, rows),
      json: JSON.stringify(rows, null, 2),
      model: `${res.agentName} (${res.model})`,
    };
  } catch {
    // Guaranteed fallback to Self-Made Data Engine
    return selfEngine.selfGenerateData({ prompt, rowCount: count });
  }
}

// ============================================================
// MULTI-AGENT IMAGE GENERATOR (Gemini Native + OpenAI + Self-Made Fallback)
// ============================================================
async function generateMultiAgentImage({ prompt, aspect = "16:9", style = "cinematic", agent = "auto", outputDir, seedOffset = 0 }) {
  fs.mkdirSync(outputDir, { recursive: true });
  const chosen = agent === "auto" || agent === "all" ? getBestConnectedAgent() : agent;

  if (chosen === "gemini" && process.env.GEMINI_API_KEY) {
    const key = process.env.GEMINI_API_KEY.trim();
    const imageModels = ["gemini-2.5-flash-image", "gemini-2.0-flash-preview-image-generation"];
    for (const model of imageModels) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(key)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: `Create a high quality ${aspect} ${style} image: ${prompt}` }] }],
              generationConfig: { responseModalities: ["IMAGE", "TEXT"] },
            }),
          },
        );
        const data = await res.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const imgPart = parts.find((p) => p.inlineData?.data);
        if (imgPart) {
          const mime = imgPart.inlineData.mimeType || "image/png";
          const ext = mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : "png";
          const filename = `gemini_img_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.${ext}`;
          const filePath = path.join(outputDir, filename);
          fs.writeFileSync(filePath, Buffer.from(imgPart.inlineData.data, "base64"));
          return {
            filename,
            filePath,
            url: `/outputs/images/${filename}`,
            width: 1024,
            height: 1024,
            aspect,
            style,
            engine: `Google Gemini (${model})`,
            prompt: prompt.trim(),
          };
        }
      } catch {
        // Fallback below
      }
    }
  }

  // Always succeeds via Self-Made Offline Procedural Renderer
  return selfEngine.selfGenerateImage({ prompt, aspect, style, outputDir, seedOffset });
}

module.exports = {
  AGENT_CATALOG,
  getAgentsStatus,
  saveKeysToEnv,
  getBestConnectedAgent,
  runMultiAgentChat,
  generateMultiAgentData,
  generateMultiAgentImage,
};
