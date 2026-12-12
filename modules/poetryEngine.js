// ============================================================================
// POETIC LINES & AUTO-POETRY SCHEDULER MODULE (modules/poetryEngine.js)
// • Renders aesthetic 1200x630 Poetry Image Cards via @napi-rs/canvas
// • 6 Categories: midnight, love, shayari, sad, motivation, anime (+ all)
// • 72+ curated poetic lines/stanzas + Unlimited AI Poetry (Gemini/ChatGPT)
// • Throws poems into a configured channel on any timer (1m–24h)
// • Persists permanently in SQLite (/root/Bot/data/quotes.sqlite) — NEVER
//   stops or resets on `pm2 restart`!
// • Works in BOTH servers (zero dupes) and DMs on BOTH bots!
// ============================================================================

const { createCanvas } = require("@napi-rs/canvas");
const { GoogleGenAI } = require("@google/genai");
const {
  Events,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  PermissionsBitField,
} = require("discord.js");

const perms = require("./permissions");

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const OPENAI_API_KEY = (process.env.OPENAI_API_KEY || "").trim();
const gemini = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;
const GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash"];

// ============================================================================
// CURATED POETRY & SHAYARI VAULT (6 CATEGORIES)
// ============================================================================
const POETRY_CATEGORIES = {
  midnight: {
    label: "Midnight × Ino × Hinata × Elsa",
    emoji: "❄️",
    bg1: "#040816",
    bg2: "#160d34",
    accent1: "#7dd3fc",
    accent2: "#a855f7",
    glow: "rgba(168,85,247,0.28)",
    poems: [
      { lines: "The moon does not beg the dark to fade,\nIt simply shines until the shadows learn to listen.", author: "Midnight Verse" },
      { lines: "At 2 AM, even silence has a heartbeat,\nAnd every unspoken thought finally learns how to breathe.", author: "Nocturne Ink" },
      { lines: "Some souls were never made for loud mornings;\nThey bloom softly where the stars lean close to the roof.", author: "Lunar Quill" },
      { lines: "The rain writes letters on the windowpane,\nIn a language only restless hearts know how to read.", author: "Rain & Ink" },
      { lines: "Not all who wander through midnight are lost—\nSome are just collecting quiet pieces of themselves.", author: "Velvet Dusk" },
      { lines: "Between the last streetlight and the first star,\nLives every dream we were too shy to say out loud.", author: "Midnight Verse" },
      { lines: "Night is not the absence of light;\nIt is the canvas where distant galaxies dare to speak.", author: "Starlit Prose" },
      { lines: "Let the world rush through its noisy hours;\nThe calmest truths arrive long after midnight.", author: "Nocturne Ink" },
      { lines: "A crescent moon hangs like a silver comma,\nReminding the tired sky that the story is not over.", author: "Lunar Quill" },
      { lines: "Even broken clouds cannot hide the moonlight forever;\nWhat is meant to glow will always find a seam.", author: "Midnight Verse" },
      { lines: "We carry whole oceans behind calm eyes,\nAnd call the tide 'just being tired tonight.'", author: "Deep Tide" },
      { lines: "The stars have burned for a million silent years\nJust to keep one lonely window company tonight.", author: "Starlit Prose" },
    ],
  },
  love: {
    label: "Romantic & Soft",
    emoji: "🥀",
    bg1: "#12060d",
    bg2: "#260b1d",
    accent1: "#ff4d8d",
    accent2: "#f43f5e",
    glow: "rgba(255,77,141,0.22)",
    poems: [
      { lines: "You were never just a chapter in my story;\nYou were the margin note I kept rereading in every silence.", author: "Crimson Rose" },
      { lines: "If I had to explain what peace feels like,\nI would simply whisper your name and let the room go quiet.", author: "Soft Sonnet" },
      { lines: "Some people arrive like sudden thunder,\nAnd some arrive like moonlight—softly changing the entire sky.", author: "Velvet Heart" },
      { lines: "I did not fall for you all at once;\nI fell in every small laugh you never knew I kept.", author: "Crimson Rose" },
      { lines: "Even in a crowded room of a thousand voices,\nMy heart still turns like a compass toward your quiet.", author: "Soft Sonnet" },
      { lines: "You made ordinary evenings feel like poetry\nWithout ever trying to rhyme a single word.", author: "Amber Letters" },
      { lines: "To love gently is the bravest magic:\nHolding someone's hand without clipping a single wing.", author: "Velvet Heart" },
      { lines: "Your smile has the quiet power of sunrise—\nIt never asks permission before warming everything it touches.", author: "Morning Ink" },
      { lines: "If stars kept a ledger of every wish made for you,\nThe night sky would run out of space before dawn.", author: "Crimson Rose" },
      { lines: "We met somewhere between coincidence and destiny,\nAnd decided to build a home out of late-night talks.", author: "Amber Letters" },
      { lines: "Not every love shouts from rooftops;\nThe rarest kind stays steady when the storm rolls in.", author: "Soft Sonnet" },
      { lines: "You are the poem I never finish writing,\nBecause every day gives me a softer line to add.", author: "Velvet Heart" },
    ],
  },
  shayari: {
    label: "Hindi / Hinglish Shayari",
    emoji: "🇮🇳",
    bg1: "#0d0714",
    bg2: "#1e1033",
    accent1: "#f59e0b",
    accent2: "#ec4899",
    glow: "rgba(245,158,11,0.20)",
    poems: [
      { lines: "Khamoshiyon mein bhi ek shor chhupa hota hai,\nHar muskaan ke peeche ek daur chhupa hota hai.", author: "Dil-e-Shayari" },
      { lines: "Chaand se sikha hai humne akele chamakna,\nAndhera jitna gehra ho, noor utna hi nikhar aata hai.", author: "Raat Ki Kalam" },
      { lines: "Waqt sab kuch badal deta hai, par kuch yaadein\nDil ke us kone mein rehti hain jahan ghadiyan nahi chaltin.", author: "Mehfil-e-Sukoon" },
      { lines: "Lafz kam pad jaate hain jab ehsaas gehre hon,\nKuch rishte bina kahe hi poori zindagi keh jaate hain.", author: "Dil-e-Shayari" },
      { lines: "Humne to bas ek muskaan maangi thi zindagi se,\nUsne humein tumhari yaadon ka poora shehar de diya.", author: "Afsana Ink" },
      { lines: "Toot kar bhi jo muskurana jaante hain,\nWahi log asal mein tufaanon ko harana jaante hain.", author: "Hausla Verse" },
      { lines: "Sitaron se bhari raat bhi adhoori lagti hai,\nJab tak kisi apne se do pal ki baat na ho.", author: "Raat Ki Kalam" },
      { lines: "Kuch baatein samajhne ke liye lafz nahi,\nBas ek samajhne wala dil chahiye hota hai.", author: "Mehfil-e-Sukoon" },
      { lines: "Baarish ki boondein sirf mitti nahi bhigotin,\nKahin andar soye hue purane khwab bhi jaga deti hain.", author: "Saawan Kalam" },
      { lines: "Manzil mile ya na mile, ye alag baat hai,\nHum koshish bhi na karein, ye to galat baat hai.", author: "Hausla Verse" },
      { lines: "Har shaam dhalti hai naye savere ka waada lekar,\nBas sabr rakhna, tera waqt bhi muskurakar aayega.", author: "Dil-e-Shayari" },
      { lines: "Aankhon mein sapne aur dil mein sukoon rakhna,\nDuniya ke shor mein bhi apna ek junoon rakhna.", author: "Afsana Ink" },
    ],
  },
  sad: {
    label: "Rain & Melancholy",
    emoji: "🌧️",
    bg1: "#070b12",
    bg2: "#121d2d",
    accent1: "#38bdf8",
    accent2: "#6366f1",
    glow: "rgba(56,189,248,0.18)",
    poems: [
      { lines: "The hardest goodbyes are never spoken at the door;\nThey happen slowly in shorter replies and colder seasons.", author: "Grey Rain" },
      { lines: "I kept saving seats for people who had already left the train,\nWondering why the station felt so heavy.", author: "Paper Clouds" },
      { lines: "Some wounds do not bleed—they simply teach you\nTo speak a little softer and trust a little slower.", author: "Quiet Storm" },
      { lines: "We outgrow rooms, old songs, and versions of ourselves,\nYet still look back to wave at who we used to be.", author: "Grey Rain" },
      { lines: "Even the strongest umbrella cannot shelter a heart\nWhen the rain is falling from the inside.", author: "Blue Midnight" },
      { lines: "It is strange how a memory takes only two seconds to return,\nAnd two whole hours to finally let you sleep.", author: "Paper Clouds" },
      { lines: "You learn the true weight of silence\nThe day you stop explaining yourself to someone who stopped listening.", author: "Quiet Storm" },
      { lines: "Not every autumn leaf wanted to fall;\nSome simply got tired of holding on in the wind.", author: "Grey Rain" },
      { lines: "I smiled so convincingly that even my own shadow\nForgot how heavy the day had been.", author: "Blue Midnight" },
      { lines: "Sometimes closure is not an apology—\nIt is realizing you deserve peace more than answers.", author: "Quiet Storm" },
      { lines: "Old chats sit like frozen museums on a glowing screen,\nFull of laughter that no longer lives in the present.", author: "Paper Clouds" },
      { lines: "The rain never asks why you are awake at 3 AM;\nIt just taps the glass and stays until morning.", author: "Blue Midnight" },
    ],
  },
  motivation: {
    label: "Fire & Strength",
    emoji: "🔥",
    bg1: "#100806",
    bg2: "#24110b",
    accent1: "#f97316",
    accent2: "#ef4444",
    glow: "rgba(249,115,22,0.22)",
    poems: [
      { lines: "Steel is never shaped in comfort;\nIt learns its edge inside the fire and the hammer.", author: "Ember Quill" },
      { lines: "Walk quietly while they doubt your footsteps—\nLet the summit make all the noise for you.", author: "Iron Horizon" },
      { lines: "Every setback was just the bow pulling backward,\nTeaching your arrow how far it was built to fly.", author: "Ember Quill" },
      { lines: "Do not shrink your flame to make small rooms comfortable;\nYou were forged to light up whole skies.", author: "Solar Verse" },
      { lines: "The days you almost quit are the exact bricks\nHolding up the person everyone will later admire.", author: "Iron Horizon" },
      { lines: "Storms do not come to end your voyage;\nThey come to prove your ship was never meant for shallow water.", author: "Ember Quill" },
      { lines: "Start before you feel fearless—\nCourage is a candle that only lights once you take the first step.", author: "Solar Verse" },
      { lines: "Quiet discipline beats loud promises every single morning;\nKeep building while the world is still hitting snooze.", author: "Iron Horizon" },
      { lines: "Even ashes remember how to carry a spark;\nRise again, sharper than the night that tried to break you.", author: "Ember Quill" },
      { lines: "Your pace does not have to match anyone else's clock—\nMountains are climbed one steady breath at a time.", author: "Solar Verse" },
      { lines: "Turn every closed door into fuel, not a ceiling;\nIf there is no path ahead, carve one with your own light.", author: "Iron Horizon" },
      { lines: "One day you will look back at this hard chapter\nAnd thank yourself for refusing to fold.", author: "Ember Quill" },
    ],
  },
  anime: {
    label: "Sakura & Moonlight",
    emoji: "🌸",
    bg1: "#08091a",
    bg2: "#1b0e2e",
    accent1: "#ff4d8d",
    accent2: "#3b82f6",
    glow: "rgba(255,77,141,0.20)",
    poems: [
      { lines: "Cherry blossoms fall at five centimeters per second,\nTeaching the wind that even fleeting moments can be eternal.", author: "Sakura Midnight" },
      { lines: "Beneath a crimson-blue moon, a gentle heart stands tallest—\nKindness is not weakness; it is the quietest blade.", author: "Hinata Moon" },
      { lines: "Even inside a wooden box in the darkest night,\nA small spark of love can conquer the morning sun.", author: "Crimson Lantern" },
      { lines: "Watch the petals drift past the temple gate:\nWhat leaves with grace always returns in a brighter spring.", author: "Sakura Midnight" },
      { lines: "Eyes like silver moonlight see through every disguise,\nFinding courage where the loud world only sees shadows.", author: "Hinata Moon" },
      { lines: "A single lantern carried through a snowy mountain pass\nIs enough to remind two souls they are never alone.", author: "Crimson Lantern" },
      { lines: "The sharpest sword is useless without a steady breath;\nCalm the storm inside, and the night bows before you.", author: "Blade & Blossom" },
      { lines: "Somewhere under this same indigo sky,\nAnother dreamer is staring at the stars, refusing to give up.", author: "Sakura Midnight" },
      { lines: "Soft voices can still shake the heavens\nWhen they finally decide to protect what matters most.", author: "Hinata Moon" },
      { lines: "Wisteria blooms guard the quiet mountain air,\nProof that beauty and strength were born from the same root.", author: "Crimson Lantern" },
      { lines: "When the rain pauses over neon Tokyo streets,\nEvery puddle becomes a second sky full of fallen stars.", author: "Midnight Neon" },
      { lines: "Keep walking forward even with trembling hands—\nEvery hero started as someone who simply refused to stay down.", author: "Blade & Blossom" },
    ],
  },
};

function resolvePoetryCategory(raw) {
  const s = String(raw || "").trim().toLowerCase();
  if (!s || s === "all" || s === "random" || s === "mix") return "all";
  if (["midnight", "moon", "night", "dark", "stars"].includes(s)) return "midnight";
  if (["love", "romantic", "romance", "heart", "crush"].includes(s)) return "love";
  if (["shayari", "hindi", "hinglish", "urdu", "desi"].includes(s)) return "shayari";
  if (["sad", "rain", "pain", "heartbreak", "broken", "melancholy"].includes(s)) return "sad";
  if (["motivation", "motivational", "fire", "strength", "grind", "life"].includes(s)) return "motivation";
  if (["anime", "sakura", "hinata", "nezuko", "moonlight"].includes(s)) return "anime";
  return null;
}

function parseIntervalToMins(raw) {
  if (!raw) return null;
  const s = String(raw).trim().toLowerCase();
  const m = s.match(/^(\d+(?:\.\d+)?)\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours|d|day|days)?$/);
  if (!m) return null;
  const val = parseFloat(m[1]);
  const unit = m[2] || "m";
  let mins = val;
  if (unit.startsWith("h")) mins = val * 60;
  else if (unit.startsWith("d")) mins = val * 1440;
  return Math.max(1, Math.min(1440, Math.round(mins)));
}

function formatMins(mins) {
  if (mins >= 60 && mins % 60 === 0) return `${mins / 60}h`;
  return `${mins}m`;
}

// ============================================================================
// AI UNLIMITED POETRY GENERATOR (GEMINI PRIMARY → CHATGPT FAILOVER)
// ============================================================================
async function generateAIPoem(categoryKey = "midnight", customTopic = "") {
  const catStyle =
    categoryKey === "shayari"
      ? "poetic Hinglish / Roman-Hindi 2-to-4-line shayari (deep, lyrical, rhythmic, soulful)"
      : categoryKey === "love"
        ? "soft, romantic, deeply heartfelt English poetry (2 to 4 short lines)"
        : categoryKey === "sad"
          ? "evocative, melancholic late-night rain English poetry (2 to 4 short lines)"
          : categoryKey === "motivation"
            ? "powerful, inspiring, fiery poetic stanza about resilience & strength (2 to 4 short lines)"
            : categoryKey === "anime"
              ? "aesthetic sakura/moonlight anime-inspired lyrical poetry (2 to 4 short lines)"
              : "deep midnight/moonlight atmospheric English poetry (2 to 4 short lines)";

  const sys =
    `You are a master poet writing ${catStyle}. ` +
    "Output ONLY the 2 to 4 short poetic lines (each line under 55 characters, separated by newlines), followed by a final line starting with `~ ` and a short poetic pen name (2-3 words). " +
    "No titles, no markdown bold, no quotation marks, no commentary. 100% SFW, deeply memorable.";

  const usr = customTopic
    ? `Write a breathtaking original poem about: ${customTopic.slice(0, 120)}`
    : `Write a fresh, deeply moving original ${categoryKey} poem. Seed: ${Date.now() % 99999}`;

  let rawText = "";
  let provider = "";

  if (gemini) {
    for (const model of GEMINI_MODELS) {
      try {
        const res = await Promise.race([
          gemini.models.generateContent({
            model,
            contents: [{ role: "user", parts: [{ text: usr }] }],
            config: { systemInstruction: sys, temperature: 0.92, maxOutputTokens: 200 },
          }),
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000)),
        ]);
        const t = (res?.text || "").trim();
        if (t) {
          rawText = t;
          provider = `AI Poet (${model})`;
          break;
        }
      } catch {
        // try next
      }
    }
  }

  if (!rawText && OPENAI_API_KEY) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.92,
          max_tokens: 180,
          messages: [
            { role: "system", content: sys },
            { role: "user", content: usr },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (res.ok) {
        const d = await res.json();
        rawText = (d?.choices?.[0]?.message?.content || "").trim();
        provider = "AI Poet (ChatGPT)";
      }
    } catch { }
  }

  if (!rawText) return null;

  const rawLines = rawText
    .split(/\r?\n/)
    .map((l) => l.replace(/^["'*]+|["'*]+$/g, "").trim())
    .filter(Boolean);
  if (!rawLines.length) return null;

  let author = "Midnight Poet";
  if (rawLines.length > 1 && /^[~—–-]\s*/.test(rawLines[rawLines.length - 1])) {
    author = rawLines.pop().replace(/^[~—–-]\s*/, "").slice(0, 40) || "Midnight Poet";
  }
  const lines = rawLines.slice(0, 4).join("\n").slice(0, 320);
  if (!lines) return null;

  return { lines, author, categoryKey, source: provider };
}

// ============================================================================
// HIGH-RES POETRY IMAGE CARD RENDERER (1200x630 PNG)
// ============================================================================
function wrapPoemLines(ctx, rawText, maxWidth) {
  const out = [];
  const paragraphs = String(rawText || "").split(/\r?\n/);
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    let cur = "";
    for (const w of words) {
      const cand = cur ? `${cur} ${w}` : w;
      if (ctx.measureText(cand).width <= maxWidth) {
        cur = cand;
      } else {
        if (cur) out.push(cur);
        cur = w;
      }
    }
    if (cur) out.push(cur);
  }
  return out.slice(0, 7);
}

function renderPoetryCardPng({ lines, author, categoryKey = "midnight", footerLabel = "Midnight Poetry" }) {
  const cat = POETRY_CATEGORIES[categoryKey] || POETRY_CATEGORIES.midnight;
  const W = 1200;
  const H = 630;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");

  // 1) Deep rich atmospheric gradient background
  const bgGrad = ctx.createLinearGradient(0, 0, W, H);
  bgGrad.addColorStop(0, cat.bg1);
  bgGrad.addColorStop(1, cat.bg2);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // 2) Soft celestial radial glow orbs
  const orb1 = ctx.createRadialGradient(210, 140, 10, 210, 140, 380);
  orb1.addColorStop(0, cat.glow);
  orb1.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, W, H);

  const orb2 = ctx.createRadialGradient(W - 190, H - 130, 10, W - 190, H - 130, 420);
  orb2.addColorStop(0, cat.glow);
  orb2.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, W, H);

  // 3) Subtle starlight speckles
  ctx.fillStyle = "rgba(255,255,255,0.22)";
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 197 + 53) % (W - 80)) + 40;
    const sy = ((i * 131 + 29) % (H - 80)) + 40;
    const sr = (i % 3 === 0) ? 2.1 : 1.1;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4) Elegant inner double frame border
  const frameGrad = ctx.createLinearGradient(0, 0, W, H);
  frameGrad.addColorStop(0, cat.accent1);
  frameGrad.addColorStop(1, cat.accent2);

  ctx.strokeStyle = frameGrad;
  ctx.lineWidth = 3;
  ctx.strokeRect(28, 28, W - 56, H - 56);

  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1;
  ctx.strokeRect(42, 42, W - 84, H - 84);

  // 5) Category header badge at top center
  ctx.fillStyle = cat.accent1;
  ctx.font = "bold 20px QuoteSansBold, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(`✦  ${cat.label.toUpperCase()}  ✦`, W / 2, 72);

  // Giant subtle quotation watermark
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.font = "bold 200px QuoteSerifBold, serif";
  ctx.textAlign = "left";
  ctx.fillText("“", 88, 70);

  // 6) Centered poetic lines with dynamic typography scaling
  const maxWidth = W - 210;
  let fontSize = lines.length > 170 ? 31 : lines.length > 110 ? 36 : 41;
  ctx.font = `italic ${fontSize}px QuoteSerif, serif`;
  let wrapped = wrapPoemLines(ctx, lines, maxWidth);
  while (wrapped.length > 6 && fontSize > 25) {
    fontSize -= 3;
    ctx.font = `italic ${fontSize}px QuoteSerif, serif`;
    wrapped = wrapPoemLines(ctx, lines, maxWidth);
  }

  const lineH = Math.round(fontSize * 1.48);
  const blockH = wrapped.length * lineH;
  const startY = Math.max(138, Math.round((H - blockH - 90) / 2) + 12);

  ctx.fillStyle = "#f8fafc";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.font = `italic ${fontSize}px QuoteSerif, serif`;
  for (let i = 0; i < wrapped.length; i++) {
    ctx.fillText(wrapped[i], W / 2, startY + i * lineH);
  }

  // 7) Gradient accent divider + Poet attribution
  const divY = startY + blockH + 28;
  const divGrad = ctx.createLinearGradient(W / 2 - 90, 0, W / 2 + 90, 0);
  divGrad.addColorStop(0, cat.accent1);
  divGrad.addColorStop(1, cat.accent2);
  ctx.fillStyle = divGrad;
  ctx.fillRect(W / 2 - 75, divY, 150, 3);

  ctx.fillStyle = cat.accent1;
  ctx.font = "28px QuoteSerif, serif";
  ctx.fillText(`— ${author}`, W / 2, divY + 22);

  // 8) Subtle footer watermark
  ctx.fillStyle = "rgba(255,255,255,0.34)";
  ctx.font = "16px QuoteSans, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(footerLabel, W / 2, H - 54);

  return canvas.toBuffer("image/png");
}

// ============================================================================
// INIT MODULE (ATTACHES TO DUAL-BOT WORKERS & PERSISTENT SCHEDULER)
// ============================================================================
function initPoetryEngine({ db, workers, prefix = "%" }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS autopoetry_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      interval_mins INTEGER NOT NULL DEFAULT 30,
      category TEXT NOT NULL DEFAULT 'all',
      last_sent_at INTEGER NOT NULL DEFAULT 0,
      total_sent INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS poetry_sent_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      poem_key TEXT NOT NULL,
      sent_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_poetry_hist ON poetry_sent_history(guild_id, id DESC);
  `);

  function getAutoConfig(guildId) {
    return db.prepare("SELECT * FROM autopoetry_config WHERE guild_id = ?").get(String(guildId)) || null;
  }

  function pickCategoryKey(requested = "all") {
    const keys = Object.keys(POETRY_CATEGORIES);
    if (requested && requested !== "all" && POETRY_CATEGORIES[requested]) return requested;
    return keys[Math.floor(Math.random() * keys.length)];
  }

  async function fetchUniquePoem(scopeGuildId, requestedCat = "all", { forceAI = false, topic = "" } = {}) {
    const catKey = pickCategoryKey(requestedCat);
    if (forceAI || topic || Math.random() < 0.35) {
      const aiPoem = await generateAIPoem(catKey, topic);
      if (aiPoem) return aiPoem;
    }

    const cat = POETRY_CATEGORIES[catKey];
    const recentRows = db
      .prepare("SELECT poem_key FROM poetry_sent_history WHERE guild_id = ? ORDER BY id DESC LIMIT 60")
      .all(String(scopeGuildId || "dm"));
    const recentSet = new Set(recentRows.map((r) => r.poem_key));

    const fresh = cat.poems.filter((p) => !recentSet.has(p.lines.slice(0, 60)));
    const pool = fresh.length ? fresh : cat.poems;
    const chosen = pool[Math.floor(Math.random() * pool.length)];

    db.prepare("INSERT INTO poetry_sent_history (guild_id, poem_key, sent_at) VALUES (?, ?, ?)").run(
      String(scopeGuildId || "dm"),
      chosen.lines.slice(0, 60),
      Date.now(),
    );
    db.prepare(
      `DELETE FROM poetry_sent_history WHERE guild_id = ? AND id NOT IN (
         SELECT id FROM poetry_sent_history WHERE guild_id = ? ORDER BY id DESC LIMIT 120
       )`,
    ).run(String(scopeGuildId || "dm"), String(scopeGuildId || "dm"));

    return {
      lines: chosen.lines,
      author: chosen.author,
      categoryKey: catKey,
      source: cat.label,
    };
  }

  function buildPoemPayload(poem, footerText) {
    const cat = POETRY_CATEGORIES[poem.categoryKey] || POETRY_CATEGORIES.midnight;
    const buf = renderPoetryCardPng({
      lines: poem.lines,
      author: poem.author,
      categoryKey: poem.categoryKey,
      footerLabel: footerText,
    });
    const file = new AttachmentBuilder(buf, { name: `poem_${Date.now()}.png` });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId(`poem_next_${poem.categoryKey}`).setLabel("Next Poem").setEmoji("🌙").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId(`poem_ai_${poem.categoryKey}`).setLabel("AI Fresh Verse").setEmoji("✨").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("poem_next_shayari").setLabel("Shayari").setEmoji("🇮🇳").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("poem_next_love").setLabel("Romantic").setEmoji("🥀").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("poem_next_all").setLabel("Surprise").setEmoji("🎲").setStyle(ButtonStyle.Secondary),
    );
    return {
      content: `${cat.emoji} **${cat.label}** — *${poem.author}*`,
      files: [file],
      components: [row],
    };
  }

  // ── Persistent Auto-Poetry Scheduler (Survives PM2 restarts automatically!) ──
  let tickBusy = false;
  async function runAutoPoetryTick() {
    if (tickBusy) return;
    const primary = workers[0];
    if (!primary?.ready) return;
    tickBusy = true;
    try {
      const rows = db.prepare("SELECT * FROM autopoetry_config WHERE enabled = 1").all();
      const now = Date.now();
      for (const row of rows) {
        const intervalMs = Math.max(1, row.interval_mins) * 60 * 1000;
        if (now - (row.last_sent_at || 0) < intervalMs) continue;
        try {
          const ch = await primary.client.channels.fetch(row.channel_id).catch(() => null);
          if (!ch || !ch.isTextBased()) continue;
          const poem = await fetchUniquePoem(row.guild_id, row.category || "all");
          const nextTotal = (row.total_sent || 0) + 1;
          const payload = buildPoemPayload(
            poem,
            `Auto-Poetry #${nextTotal} • Every ${formatMins(row.interval_mins)} • Midnight Verse`,
          );
          await ch.send(payload);
          db.prepare("UPDATE autopoetry_config SET last_sent_at = ?, total_sent = ? WHERE guild_id = ?").run(
            now,
            nextTotal,
            row.guild_id,
          );
        } catch {
          // ignore individual channel permission/missing issues
        }
      }
    } catch {
      // ignore shutdown race
    } finally {
      tickBusy = false;
    }
  }

  setTimeout(runAutoPoetryTick, 15 * 1000).unref?.();
  const timer = setInterval(runAutoPoetryTick, 30 * 1000);
  if (typeof timer.unref === "function") timer.unref();

  // ── Attach Command & Button Handlers to Each Bot Worker ──────────────────
  function attachToWorker(worker) {
    const { client, idx } = worker;

    client.on(Events.MessageCreate, async (message) => {
      if (message.author.bot) return;
      if (!message.content.startsWith(prefix)) return;

      // Prevent duplicate replies in shared servers — BOTH bots reply in DMs!
      if (message.guild && idx > 0) {
        const primaryInGuild = workers.some(
          (w) => w.idx < idx && w.ready && w.client.guilds.cache.has(message.guild.id),
        );
        if (primaryInGuild) return;
      }

      const raw = message.content.slice(prefix.length).trim();
      if (!raw) return;
      const args = raw.split(/\s+/);
      const cmd = (args[0] || "").toLowerCase();
      const isDM = !message.guild;
      const scopeGuildId = message.guild?.id || "dm";

      // 1) %autopoem / %autopoetry / %poemsetup / %poetrysetup
      if (["autopoem", "autopoetry", "poemsetup", "poetrysetup"].includes(cmd)) {
        if (isDM) {
          return message.reply(
            `ℹ️ \`${prefix}${cmd}\` schedules automatic poetry drops inside a server channel! In DMs, use \`${prefix}poem\`, \`${prefix}shayari\`, or \`${prefix}poem <topic>\` anytime.`,
          );
        }

        const subRaw = (args[1] || "status").toLowerCase();
        const mentionedCh = message.mentions.channels.first();
        const isDirectCh = Boolean(mentionedCh) && !["off", "disable", "stop", "status", "interval", "timer", "category", "now"].includes(subRaw);

        if (subRaw === "status" && !isDirectCh) {
          const cfg = getAutoConfig(message.guild.id);
          if (!cfg?.enabled) {
            return message.reply(
              `🌙 **Auto-Poetry is currently OFF.**\n` +
                `Set it up: \`${prefix}autopoem set #poetry 30m [all|midnight|love|shayari|sad|motivation|anime]\`\n` +
                `*(Persists permanently across \`pm2 restart\`!)*`,
            );
          }
          const nextIn = Math.max(0, Math.ceil(((cfg.last_sent_at || 0) + cfg.interval_mins * 60000 - Date.now()) / 60000));
          return message.reply(
            `🌙 **Auto-Poetry Status: ON** *(Survives \`pm2 restart\`)*\n` +
              `📺 Channel: <#${cfg.channel_id}>\n` +
              `⏱️ Timer: Every **${formatMins(cfg.interval_mins)}** *(next poem in ~${nextIn} min)*\n` +
              `✨ Category: **${cfg.category || "all"}**\n` +
              `📜 Poems Sent: **${cfg.total_sent || 0}**`,
          );
        }

        const canManage =
          perms.isAdmin(message.member, message.author.id) ||
          message.member?.permissions?.has(PermissionsBitField.Flags.ManageGuild);
        if (!canManage) {
          return message.reply("🔒 Only **Admins** or **Manage Server** staff can configure Auto-Poetry.");
        }

        if (subRaw === "off" || subRaw === "disable" || subRaw === "stop") {
          db.prepare("UPDATE autopoetry_config SET enabled = 0 WHERE guild_id = ?").run(message.guild.id);
          return message.reply("🛑 **Auto-Poetry disabled** for this server.");
        }

        if (subRaw === "interval" || subRaw === "timer" || subRaw === "time") {
          const cfg = getAutoConfig(message.guild.id);
          if (!cfg?.channel_id) {
            return message.reply(`⚠️ Set a poetry channel first: \`${prefix}autopoem set #poetry 30m\``);
          }
          const mins = parseIntervalToMins(args[2]);
          if (!mins) {
            return message.reply(`Usage: \`${prefix}autopoem interval <5m|15m|30m|1h|6h|24h>\``);
          }
          db.prepare("UPDATE autopoetry_config SET interval_mins = ?, enabled = 1 WHERE guild_id = ?").run(mins, message.guild.id);
          return message.reply(
            `⏱️ **Auto-Poetry timer updated!** Now throwing a fresh poetic card to <#${cfg.channel_id}> every **${formatMins(mins)}** *(saved across restarts)*.`,
          );
        }

        if (subRaw === "category" || subRaw === "cat" || subRaw === "vibe") {
          const catKey = resolvePoetryCategory(args[2]);
          if (!catKey) {
            return message.reply(`✨ Categories: \`all\`, \`midnight\`, \`love\`, \`shayari\`, \`sad\`, \`motivation\`, \`anime\``);
          }
          db.prepare("UPDATE autopoetry_config SET category = ? WHERE guild_id = ?").run(catKey, message.guild.id);
          return message.reply(`✅ Auto-Poetry vibe updated to **${catKey}**!`);
        }

        if (subRaw === "now" || subRaw === "drop" || subRaw === "test") {
          const cfg = getAutoConfig(message.guild.id);
          const targetCh = cfg ? await client.channels.fetch(cfg.channel_id).catch(() => message.channel) : message.channel;
          const poem = await fetchUniquePoem(message.guild.id, cfg?.category || "all");
          const nextTotal = (cfg?.total_sent || 0) + 1;
          await targetCh.send(buildPoemPayload(poem, `Auto-Poetry #${nextTotal} • Triggered by ${message.author.username}`));
          if (cfg) {
            db.prepare("UPDATE autopoetry_config SET last_sent_at = ?, total_sent = ? WHERE guild_id = ?").run(
              Date.now(),
              nextTotal,
              message.guild.id,
            );
          }
          if (targetCh.id !== message.channel.id) {
            return message.reply(`🌙 Threw a fresh poetry card into ${targetCh}!`);
          }
          return;
        }

        // Default: set / setup / direct channel
        const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
        const existing = getAutoConfig(message.guild.id);
        const existingValid = existing?.enabled && existing?.channel_id && message.guild.channels.cache.has(existing.channel_id);
        if (existingValid && !isForce) {
          return message.reply(
            `✅ **Auto-Poetry is already set up!** *(Stays saved and keeps running after \`pm2 restart\`)*\n` +
              `📺 Channel: <#${existing.channel_id}>\n` +
              `⏱️ Timer: Every **${formatMins(existing.interval_mins)}** · ✨ Category: **${existing.category}**\n` +
              `*(Update timer: \`${prefix}autopoem interval 15m\` · Move channel: \`${prefix}autopoem set #channel 30m force\` · Turn off: \`${prefix}autopoem off\`)*`,
          );
        }

        const targetCh = mentionedCh || message.channel;
        const cleanArgs = args
          .slice(isDirectCh ? 1 : 2)
          .filter((a) => !/^(force|--force|update|reset)$/i.test(a) && !/^<#\d+>$/.test(a));
        let mins = 30;
        let catKey = "all";
        for (const tok of cleanArgs) {
          const parsedM = parseIntervalToMins(tok);
          const parsedC = resolvePoetryCategory(tok);
          if (parsedM && /^\d/.test(tok)) mins = parsedM;
          else if (parsedC) catKey = parsedC;
        }

        db.prepare(
          `INSERT INTO autopoetry_config (guild_id, channel_id, interval_mins, category, last_sent_at, total_sent, enabled)
           VALUES (?, ?, ?, ?, 0, 0, 1)
           ON CONFLICT(guild_id) DO UPDATE SET
             channel_id = excluded.channel_id,
             interval_mins = excluded.interval_mins,
             category = excluded.category,
             enabled = 1`,
        ).run(message.guild.id, targetCh.id, mins, catKey);

        // Immediately throw the first poetry card into the target channel!
        try {
          const firstPoem = await fetchUniquePoem(message.guild.id, catKey);
          await targetCh.send(buildPoemPayload(firstPoem, `Auto-Poetry #1 • Every ${formatMins(mins)} • Midnight Verse`));
          db.prepare("UPDATE autopoetry_config SET last_sent_at = ?, total_sent = total_sent + 1 WHERE guild_id = ?").run(
            Date.now(),
            message.guild.id,
          );
        } catch { }

        return message.reply(
          `✅ **Auto-Poetry Enabled!**\n` +
            `📺 Channel: ${targetCh}\n` +
            `⏱️ Timer: Every **${formatMins(mins)}**\n` +
            `✨ Vibe: **${catKey}**\n` +
            `💾 **Saved permanently** — keeps running automatically across \`pm2 restart\`!\n` +
            `*(Commands: \`${prefix}autopoem interval 15m\` · \`${prefix}autopoem category shayari\` · \`${prefix}autopoem now\` · \`${prefix}autopoem off\`)*`,
        );
      }

      // 2) %poem / %poetry / %poet / %shayari [category|topic]
      if (["poem", "poetry", "poet", "shayari", "poems"].includes(cmd)) {
        const rest = args.slice(1).join(" ").trim();
        let catKey = cmd === "shayari" ? "shayari" : "all";
        let topic = "";
        let forceAI = false;

        if (rest) {
          const firstCat = resolvePoetryCategory(args[1]);
          if (firstCat && args.length === 2) {
            catKey = firstCat;
          } else if (firstCat && args.length > 2) {
            catKey = firstCat;
            topic = args.slice(2).join(" ").trim();
            forceAI = true;
          } else {
            topic = rest;
            forceAI = true;
          }
        }

        const loading = await message.reply("🌙 Composing a poetic verse card...");
        const poem = await fetchUniquePoem(scopeGuildId, catKey, { forceAI, topic });
        const payload = buildPoemPayload(
          poem,
          `Requested by ${message.author.username} • ${poem.source}`,
        );

        // If a dedicated Auto-Poetry channel is set AND user used `%poem throw ...` or keep inline by default
        return loading.edit(payload).catch(() => {});
      }
    });

    // ── Poetry Buttons ─────────────────────────────────────────────────────
    client.on(Events.InteractionCreate, async (interaction) => {
      if (!interaction.isButton()) return;
      const id = interaction.customId;
      if (!id.startsWith("poem_")) return;

      try {
        await interaction.deferReply();
        const scopeGuildId = interaction.guildId || "dm";
        const isAI = id.startsWith("poem_ai_");
        const cat = id.replace(/^poem_(next|ai)_/, "") || "all";
        const poem = await fetchUniquePoem(scopeGuildId, cat, { forceAI: isAI });
        const payload = buildPoemPayload(poem, `Requested by ${interaction.user.username} • ${poem.source}`);
        await interaction.editReply(payload);
      } catch (err) {
        console.error("[PoetryEngine] Button error:", err.message);
      }
    });
  }

  function shutdown() {
    clearInterval(timer);
  }

  return {
    attachToWorker,
    fetchUniquePoem,
    renderPoetryCardPng,
    shutdown,
  };
}

module.exports = {
  initPoetryEngine,
  POETRY_CATEGORIES,
};
