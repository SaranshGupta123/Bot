// ============================================================================
// NEZUKO ROASTING SYSTEM & UNLIMITED NEZUKO MEMES BOT (nezukoBot.js)
// • Dedicated Dual-Bot Process (Rainfall#6277 + HinataCore#8076)
// • Works in BOTH Servers (zero duplicate replies!) and DMs on BOTH bots
// • Unlimited Nezuko Roasts: 75+ built-in (Cute / Savage / Blood Demon Art)
//   + Live AI-Generated Custom Nezuko Burns (Gemini 3.5 Flash / ChatGPT)
// • Unlimited Nezuko Memes: Live Reddit Nezuko Memes + Thousands of SFW Nezuko
//   artworks paired with 60+ built-in & AI-generated captions via memegen.link
//   + Custom Nezuko Meme Maker (Modal + CLI) + Auto-Nezuko Timer + Vault
// • Persistent SQLite (/root/Bot/data/nezuko.sqlite) — survives PM2 restarts!
// ============================================================================

require("dotenv").config();

const fs = require("fs");
const path = require("path");
const { GoogleGenAI } = require("@google/genai");
const {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  PermissionsBitField,
} = require("discord.js");

const { openSafeDatabase } = require("./modules/safeSqlite");
const botLock = require("./modules/botLock");
const perms = require("./modules/permissions");

class BoundedMap extends Map {
  constructor(maxSize = 300, ttlMs = 6 * 60 * 60 * 1000) {
    super();
    this.maxSize = maxSize;
    this.ttlMs = ttlMs;
  }
  set(key, val) {
    if (this.has(key)) this.delete(key);
    super.set(key, { val, ts: Date.now() });
    while (this.size > this.maxSize) {
      const oldest = this.keys().next().value;
      if (oldest === undefined) break;
      this.delete(oldest);
    }
    return this;
  }
  get(key) {
    const entry = super.get(key);
    if (!entry) return undefined;
    if (this.ttlMs > 0 && Date.now() - entry.ts > this.ttlMs) {
      this.delete(key);
      return undefined;
    }
    return entry.val;
  }
}

const PREFIX = process.env.PREFIX || "%";
const BOT_TOKENS = Array.from(
  new Set(
    [
      process.env.NEZUKO_BOT_TOKEN,
      process.env.DISCORD_TOKEN,
      process.env.DISCORD_TOKEN1,
    ].filter((t) => typeof t === "string" && t.trim().length > 20),
  ),
);

if (!BOT_TOKENS.length) {
  console.error("❌ Missing DISCORD_TOKEN / DISCORD_TOKEN1 in .env for nezukoBot.js");
  process.exit(1);
}

const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
const OPENAI_API_KEY = (process.env.OPENAI_API_KEY || "").trim();
const gemini = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;
const GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite", "gemini-3.5-flash"];

const THEME = {
  NEZUKO_PINK: 0xa855f7,
  BLOOD_CRIMSON: 0xdc143c,
  BAMBOO_GREEN: 0x38bdf8,
  MIDNIGHT_BLUE: 0x1d4ed8,
  DIVIDER: "❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️",
  THUMB_NAME: "hinata-midnight-thumb.jpg",
  THUMB_PATH: path.join(__dirname, "assets", "hinata-midnight-thumb.jpg"),
};
const THUMB_BUFFER = fs.existsSync(THEME.THUMB_PATH) ? fs.readFileSync(THEME.THUMB_PATH) : null;

// ============================================================================
// SQLITE PERSISTENCE (/root/Bot/data/nezuko.sqlite)
// ============================================================================
const DATA_DIR = path.join(__dirname, "data");
const ndb = openSafeDatabase(path.join(DATA_DIR, "nezuko.sqlite"), { label: "NezukoBot" });

ndb.exec(`
  CREATE TABLE IF NOT EXISTS nezuko_roast_stats (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    roasts_dealt INTEGER NOT NULL DEFAULT 0,
    roasts_taken INTEGER NOT NULL DEFAULT 0,
    bda_burns INTEGER NOT NULL DEFAULT 0,
    ai_burns INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS nezuko_meme_favs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    image_url TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'nezuko',
    saved_at TEXT NOT NULL,
    UNIQUE(user_id, image_url)
  );
  CREATE TABLE IF NOT EXISTS nezuko_sent_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    guild_id TEXT NOT NULL,
    url TEXT NOT NULL,
    sent_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_nezuko_hist ON nezuko_sent_history(guild_id, id DESC);
  CREATE TABLE IF NOT EXISTS autonezuko_config (
    guild_id TEXT PRIMARY KEY,
    channel_id TEXT NOT NULL,
    interval_mins INTEGER NOT NULL DEFAULT 30,
    mode TEXT NOT NULL DEFAULT 'meme',
    last_sent_at INTEGER NOT NULL DEFAULT 0,
    total_sent INTEGER NOT NULL DEFAULT 0,
    enabled INTEGER NOT NULL DEFAULT 1
  );
`);

function bumpRoastStat(guildId, userId, col, delta = 1) {
  const allowed = new Set(["roasts_dealt", "roasts_taken", "bda_burns", "ai_burns"]);
  if (!allowed.has(col)) return;
  ndb
    .prepare(
      `INSERT INTO nezuko_roast_stats (guild_id, user_id, ${col})
       VALUES (?, ?, ?)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET ${col} = ${col} + ?`,
    )
    .run(String(guildId || "dm"), String(userId), delta, delta);
}

function getRoastStats(guildId, userId) {
  return (
    ndb
      .prepare("SELECT * FROM nezuko_roast_stats WHERE guild_id = ? AND user_id = ?")
      .get(String(guildId || "dm"), String(userId)) || {
      roasts_dealt: 0,
      roasts_taken: 0,
      bda_burns: 0,
      ai_burns: 0,
    }
  );
}

function getRecentSentUrls(guildId, limit = 400) {
  const rows = ndb
    .prepare("SELECT url FROM nezuko_sent_history WHERE guild_id = ? ORDER BY id DESC LIMIT ?")
    .all(String(guildId || "dm"), limit);
  return new Set(rows.map((r) => r.url));
}

function recordSentUrl(guildId, url) {
  const g = String(guildId || "dm");
  ndb.prepare("INSERT INTO nezuko_sent_history (guild_id, url, sent_at) VALUES (?, ?, ?)").run(g, String(url), Date.now());
  ndb
    .prepare(
      `DELETE FROM nezuko_sent_history
       WHERE guild_id = ? AND id NOT IN (
         SELECT id FROM nezuko_sent_history WHERE guild_id = ? ORDER BY id DESC LIMIT 500
       )`,
    )
    .run(g, g);
}

function saveNezukoFav(userId, title, imageUrl, source = "nezuko") {
  try {
    const info = ndb
      .prepare("INSERT OR IGNORE INTO nezuko_meme_favs (user_id, title, image_url, source, saved_at) VALUES (?, ?, ?, ?, ?)")
      .run(String(userId), String(title).slice(0, 200), String(imageUrl), String(source), new Date().toISOString());
    return info.changes > 0;
  } catch {
    return false;
  }
}

// ============================================================================
// MASSIVE BUILT-IN NEZUKO ROAST VAULT (3 TIERS: CUTE / SAVAGE / BLOOD DEMON ART)
// ============================================================================
const NEZUKO_ROASTS = {
  cute: [
    "Hmmpph! 🎋 Even through a bamboo muzzle I still make more sense than your last message.",
    "Nezuko shrank down to 2 feet tall just to match the height of your standards. 🎀",
    "I live in a wooden box all day and I STILL go outside more than you. 📦",
    "Hmmpph!! You're lucky Tanjiro told me not to kick people in voice chat. 🥾",
    "Even Zenitsu crying in a corner has better composure than you during a 1v1. ⚡",
    "Nezuko tilted her head in confusion trying to find where your common sense went. 🌸",
    "You have the exact same energy as Inosuke trying to pronounce someone's actual name. 🐗",
    "Hmmpph! I slept for 2 years straight and woke up with better aim than you. 💤",
    "Nezuko handed you a headpat out of pure pity for that gameplay. 🎀",
    "You talk big for someone who would immediately hide inside Tanjiro's box at the first jumpscare. 📦",
    "Hmmpph~ Even smol Nezuko running in circles has a clearer life direction than you. 🏃‍♀️",
    "If braincells were wisteria flowers, you'd be completely demon-friendly. 🌸",
    "Nezuko tried to protect you like a human, then realized your takes are already cursed. 🎋",
    "You've got the Wi-Fi stability of a crow trying to deliver a mission in a thunderstorm. 🐦",
    "Hmmpph! Even my bamboo gag has more drip than your entire Discord profile. 🎋",
    "Nezuko stared at your last message for 3 seconds and quietly closed her wooden box. 📦",
    "You're the reason Urokodaki makes people slice boulders — just to keep them busy. 🪨",
    "Hmmpph! Not even Muzan would waste a drop of blood trying to upgrade those stats. 🩸",
    "Nezuko offered you a rice ball and you still somehow fumbled it. 🍙",
    "You couldn't even pass Final Selection if the demons were AFK. ⚔️",
    "Hmmpph~ Your comeback speed is slower than Tanjiro carrying a 40kg box uphill. ⛰️",
    "Nezuko kicked a demon's head off effortlessly, yet still can't kick your bad habits. 🥾",
    "Even Chuntaro the tiny sparrow judges your sleep schedule. 🐤",
    "Hmmpph! You're like a Nichirin blade that somehow turned beige. 🗡️",
    "Nezuko gave you a tiny thumbs-up because roasting you too hard feels like bullying a Lower Moon. 🌸",
  ],
  savage: [
    "Nezuko doesn't even speak full sentences and she still has better communication skills than you. 🎋",
    "Bro really moves like a Season 1 background demon who gets deleted in 4 seconds of screen time. 💀",
    "You're so chronically online that sunlight would turn you to ash faster than Muzan. ☀️",
    "Even with Tanjiro's super sense of smell, nobody can detect a single W on your profile. 👃",
    "Nezuko kicked a literal Upper Moon through a building — one gentle tap on you would uninstall your router. 🥾",
    "You got Zenitsu's panic without the Thunder Breathing glow-up. ⚡",
    "Your K/D ratio is lower than Lower Moon Six after Muzan's staff meeting. 📉",
    "Nezuko slept for 24 months straight and still has more character development than you this year. 💤",
    "You're the human equivalent of Muzan wearing a Michael Jackson fedora thinking nobody notices. 🎩",
    "Even Akaza would look at your skills and say 'nah, you can stay human, I'm good.' 🥊",
    "Your reaction time is so slow, even Water Breathing First Form looks like a PowerPoint slideshow to you. 🌊",
    "Nezuko crawled out of a tiny backpack just to laugh at that awful take, then crawled right back in. 📦",
    "If Discord had Hashira ranks, you'd be the guy sweeping the Butterfly Mansion courtyard. 🧹",
    "You fumble conversations harder than Inosuke fumbles spelling 'Kamaboko Gonpachiro'. 🐗",
    "Even Daki's belt couldn't carry you out of Bronze rank. 🎀",
    "Nezuko doesn't need to speak English to tell everyone you're selling the match. 🎋",
    "Your confidence is Upper Moon One, your execution is temple demon from Episode 2. ⚔️",
    "Muzan searched for the Blue Spider Lily for 1,000 years and still found it faster than you find a valid point. 🌺",
    "You've got the stealth of Inosuke screaming 'COMING THROUGH' while crashing through a wall. 💥",
    "Even Rengoku's 'UMAI!' couldn't make your excuses sound appetizing. 🔥",
    "Nezuko's bamboo muzzle was designed to hold back chaos — honestly, you need two of them for this chat. 🎋",
    "You talk like a Hashira but fold faster than a demon touching wisteria incense. 🌸",
    "Your playlist has so many skips even Tengen called it un-flashy. 💎",
    "Nezuko grew demon horns just reading your messages because the cringe spiked her blood pressure. 😈",
    "You're proof that even Total Concentration Breathing can't fix a skill issue. 💨",
  ],
  bda: [
    "🩸 **BLOOD DEMON ART: EXPLODING BLOOD!** Nezuko just incinerated your entire ego — and unlike normal fire, it ONLY burns demons and your terrible takes! 🔥",
    "🩸 **EXPLODING BLOOD BURN!** Not even Shinobu's wisteria poison is as lethal as the secondhand embarrassment from your last message! 🌸🔥",
    "🩸 **NEZUKO AWAKENED FORM!** She didn't even need to remove the bamboo — one look at your stats triggered an instant Blood Demon Art detonation! 💥",
    "🩸 **BLOOD DEMON ART: CRIMSON ASH!** Your comeback just evaporated faster than an Upper Moon at 6:01 AM sunrise! ☀️🔥",
    "🩸 **EXPLODING BLOOD COMBO!** Nezuko kicked your argument through three roofs, set it on pink fire, and still had time for a headpat! 🥾🔥",
    "🩸 **AWAKENED NEZUKO MODE!** Even Muzan felt a chill down his spine watching how hard you just got cooked in public chat! 😈🔥",
    "🩸 **BLOOD DEMON ART: ZERO SURVIVORS!** That take was so cursed, Nezuko's pink flames refused to stop burning until the whole channel healed! 🎀🔥",
    "🩸 **DEMON SLAYER CORPS ALERT!** A Kakushi cleanup squad has been dispatched to carry what's left of your pride after that Nezuko burn! 🚑🔥",
    "🩸 **BLOOD DEMON ART: FULL IGNITION!** Even Kyojuro Rengoku stood up and yelled 'SET YOUR HEART ABLAZE — WAIT NO, NEZUKO ALREADY DID!' 🔥",
    "🩸 **PINK FLAME EXECUTION!** You just got hit with a Demon Art so bright it cured everyone else's boredom and deleted your win streak! 💥",
    "🩸 **NEZUKO FULL POWER!** Shrinking won't save you, hiding in the box won't save you — that roast has 100% crit rate! 📦🔥",
    "🩸 **BLOOD DEMON ART: SUN-CONQUEROR BURN!** Nezuko conquered the sun itself, and she still can't conquer how effortlessly you walk into every L! ☀️🩸",
    "🩸 **EXPLODING BLOOD OVERDRIVE!** Your excuses just got Purged like Tengen's poison — nothing left but smoke and embarrassment! 💨🔥",
    "🩸 **AWAKENED KICK + PINK FLAME!** You got knocked so far back you landed in the Taisho Era without Wi-Fi! 🥾💥",
    "🩸 **BLOOD DEMON ART: ETERNAL ROAST!** Yoriichi himself looked down from heaven and nodded in respect at that clean Nezuko finish! ⚔️🔥",
    "🩸 **CRIMSON NEZUKO FINISH!** Not even Lady Tamayo's medicine can heal the emotional damage of getting cooked by a girl wearing bamboo! 🎋🔥",
    "🩸 **EXPLODING BLOOD CRIT!** Your whole defense crumbled faster than the Infinity Castle when Muzan panicked! 🏯💥",
    "🩸 **NEZUKO DEMON MODE!** Pink flames lit up the entire server just to highlight how badly you just got ratio'd! 🔥📉",
    "🩸 **BLOOD DEMON ART: NO MERCY!** Even Tanjiro put his hand on your shoulder and whispered 'yeah bro, I can't defend you on that one.' 💧🔥",
    "🩸 **ULTIMATE NEZUKO ROAST!** You're cooked medium-rare in pink Demon Art fire — Tanjiro's box is open if you need somewhere to hide! 📦🔥",
    "🩸 **BLOOD DEMON ART: VINE TRAP + FLAME!** You tried to dodge the roast and tripped straight into a 10-hit Nezuko combo! 🌿🔥",
    "🩸 **SUNLIGHT-PROOF BURN!** Most demons fear dawn; you should fear whenever someone types `%nroast` with your name! ☀️🔥",
    "🩸 **EXPLODING BLOOD FINISHER!** Even Gyomei cried real tears watching how brutally Nezuko just ended your whole career! 😭🔥",
    "🩸 **PINK FLAME SUPERNOVA!** That burn was so flashy Tengen gave it three wives' worth of applause! 💎🔥",
    "🩸 **BLOOD DEMON ART: BOX SEAL!** Nezuko folded your entire argument, stuffed it in a wooden box, and kicked it into orbit! 📦🚀",
  ],
};

// ============================================================================
// MASSIVE NEZUKO MEME CAPTIONS (FOR INFINITE ART + MEME GENERATOR COMBOS!)
// ============================================================================
const NEZUKO_MEME_CAPTIONS = [
  ["ME INSIDE MY ROOM AT 3 AM", "NEZUKO INSIDE HER BOX ENERGY"],
  ["WHEN SOMEONE TOUCHES MY FOOD", "BLOOD DEMON ART: EXPLODING BLOOD"],
  ["MY SLEEP SCHEDULE", "SLEEPING FOR 2 YEARS STRAIGHT LIKE NEZUKO"],
  ["TEACHER: EXPLAIN YOUR ANSWER", "ME: HMMPPH!! 🎋"],
  ["GOING OUTSIDE AFTER 5 DAYS ON DISCORD", "CONQUERING THE SUN LIKE NEZUKO"],
  ["WHEN MY BROTHER GETS INTO A FIGHT", "NEZUKO INSTANTLY KICKING THROUGH WALLS"],
  ["HOW I THINK I LOOK MAD", "SMOL NEZUKO RUNNING IN CIRCLES"],
  ["ZENITSU: MARRY ME NEZUKO!!", "NEZUKO: *SHRINKS TO 2 FEET AND RUNS*"],
  ["ME TRYING TO AVOID RESPONSIBILITIES", "CLIMBS BACK INTO WOODEN BOX"],
  ["WHEN SOMEONE SAYS ANIME IS FOR KIDS", "NEZUKO DROPKICK INCOMING"],
  ["POV: YOU OFFERED HEADPATS", "INSTANT HAPPY NEZUKO NOISES"],
  ["0% SPEAKING SKILLS", "100% HMMPPH COMMUNICATION"],
  ["WHEN THE WIFI DIES MID-MATCH", "AWAKENED DEMON NEZUKO MODE"],
  ["ME AT FAMILY GATHERINGS", "SILENT WITH A BAMBOO MUZZLE"],
  ["WHEN SOMEONE WAKES ME UP EARLY", "BLOOD DEMON ART ACTIVATED"],
  ["NORMAL SIBLINGS: ARGUE OVER CHARGER", "KAMADO SIBLINGS: FIGHT UPPER MOONS"],
  ["MY SOCIAL BATTERY AFTER 10 MINUTES", "BACK INTO THE BACKPACK BOX"],
  ["WHEN YOU SURVIVE MONDAY MORNING", "NEZUKO WALKING IN SUNLIGHT"],
  ["MUZAN: NO DEMON CAN SURVIVE SUN", "NEZUKO: GOOD MORNING!!"],
  ["ME PRETENDING TO LISTEN IN CLASS", "HEAD EMPTY ONLY NEZUKO"],
  ["WHEN THE BOSS MUSIC STARTS", "NEZUKO KICKS THE DOOR OFF THE BOX"],
  ["HOW FAST I LEAVE VOICE CHAT", "SMOL NEZUKO SPRINT SPEED"],
  ["WHEN SOMEONE ROASTS MY BEST FRIEND", "EXPLODING BLOOD TIME"],
  ["EXPECTATION: SCARY DEMON", "REALITY: HEADPAT COLLECTOR"],
  ["WHEN YOU FIND COLD PIZZA AT 2 AM", "HAPPY HMMPPH NOISES"],
  ["MY BRAIN DURING A MATHS EXAM", "JUST NEZUKO VIBING IN A BOX"],
  ["TRYING TO ACT CHILL IN PUBLIC", "INTERNAL DEMON HORN ENERGY"],
  ["WHEN SOMEONE PINGS @EVERYONE", "WHO OPENED MY BOX?!"],
  ["INTROVERTS LOVING THEIR BEDROOM", "LITERALLY NEZUKO'S BOX"],
  ["WHEN YOU FINALLY CLUTCH A 1V5", "AWAKENED NEZUKO STARE"],
  ["ME READING 400 UNREAD MESSAGES", "HMMPPH... CLOSES BOX"],
  ["WHEN YOUR CRUSH SAYS HI", "SHRINKS INTO CHIBI MODE"],
  ["ZERO DIALOGUE ALL SEASON", "STILL CARRIES THE WHOLE SHOW"],
  ["WHEN SOMEONE STEALS MY MEME", "NEZUKO ROUNDHOUSE KICK"],
  ["MY ENERGY AT 9 AM VS 2 AM", "SLEEPY BOX VS BLOOD DEMON ART"],
  ["WHEN MOM CALLS YOUR FULL NAME", "ZENITSU SCREAMING BEHIND NEZUKO"],
  ["ME AFTER 1 CUP OF COFFEE", "CONQUERING THE SUN ENERGY"],
  ["WHEN THE GROUP CHAT GOES SILENT", "NEZUKO PEEKING OUT OF THE BOX"],
  ["MY BANK ACCOUNT AFTER STEAM SALE", "TANJIRO CARRYING HEAVY BOX"],
  ["WHEN SOMEONE SPOILS THE ANIME", "PINK FLAMES INTENSIFY"],
  ["HOW I DODGE DRAMA IN SERVERS", "SMOL NEZUKO DODGE ROLL"],
  ["ME WAITING FOR SEASON FINALE", "HIBERNATING FOR 2 YEARS"],
  ["WHEN YOUR FRIEND SAYS 'TRUST ME'", "NEZUKO SUSPICIOUS STARE"],
  ["NO THOUGHTS JUST BAMBOO", "STILL SMARTER THAN MY TEAMMATES"],
  ["WHEN SOMEONE DISRESPECTS HINATA OR NEZUKO", "INSTANT EXPLODING BLOOD"],
  ["ME TRYING TO STAY AWAKE IN LECTURE", "NEZUKO SLEEPING IN BOX"],
  ["WHEN YOU WIN AN ARGUMENT WITH 1 WORD", "HMMPPH!!"],
  ["GAME UPDATES AT 99%", "NEZUKO VEINS POPPING"],
  ["WHEN FREE FOOD APPEARS", "TELEPORTS OUT OF BOX"],
  ["MY MOTIVATION ON FRIDAY NIGHT", "UNLIMITED NEZUKO POWER"],
  ["WHEN THE TEACHER SAYS POP QUIZ", "NEZUKO HIDING BEHIND TANJIRO"],
  ["ME EXPLAINING DEMON SLAYER LORE", "100% PASSION 0% BREATHING"],
  ["WHEN YOUR PING HITS 999 MS", "FROZEN LIKE A LOWER MOON"],
  ["ACTING CUTE SO NOBODY BLAMES YOU", "CERTIFIED NEZUKO TACTIC"],
  ["WHEN SOMEONE FORGETS TO MUTE MIC", "NEZUKO COVERING EARS"],
  ["MY LAST 2 BRAINCELLS AT MIDNIGHT", "SMOL NEZUKO + INOSUKE"],
  ["WHEN YOU ACTUALLY FINISH HOMEWORK", "RARE SUNLIGHT NEZUKO MOMENT"],
  ["TOUCH GRASS THEY SAID", "NEZUKO CONQUERED THE SUN FOR THIS"],
  ["WHEN THE MEME HITS TOO CLOSE", "QUIETLY SHUTS BOX DOOR"],
  ["HMMPPH SUPREMACY", "NO WORDS NEEDED"],
];

// ============================================================================
// AI UNLIMITED GENERATOR (GEMINI PRIMARY → CHATGPT FAILOVER)
// ============================================================================
async function callQuickAI(systemPrompt, userPrompt) {
  if (gemini) {
    for (const model of GEMINI_MODELS) {
      try {
        const res = await Promise.race([
          gemini.models.generateContent({
            model,
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            config: {
              systemInstruction: systemPrompt,
              temperature: 0.95,
              maxOutputTokens: 220,
            },
          }),
          new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 12000)),
        ]);
        const txt = (res?.text || "").trim();
        if (txt) return { text: txt, provider: `Gemini (${model})` };
      } catch {
        // try next model
      }
    }
  }

  if (OPENAI_API_KEY) {
    try {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          temperature: 0.95,
          max_tokens: 200,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: userPrompt },
          ],
        }),
        signal: AbortSignal.timeout(12000),
      });
      if (res.ok) {
        const d = await res.json();
        const txt = (d?.choices?.[0]?.message?.content || "").trim();
        if (txt) return { text: txt, provider: "ChatGPT (gpt-4o-mini)" };
      }
    } catch {
      // silent fallback
    }
  }
  return null;
}

const recentRoasts = new BoundedMap(150, 6 * 60 * 60 * 1000);

async function generateNezukoRoast(scopeKey, targetName, mode = "savage", topic = "", forceAI = false) {
  const safeMode = ["cute", "savage", "bda", "ai"].includes(mode) ? mode : "savage";
  const wantAI = forceAI || safeMode === "ai" || Boolean(topic) || Math.random() < 0.35;

  if (wantAI && (gemini || OPENAI_API_KEY)) {
    const toneDesc =
      safeMode === "cute"
        ? "cute, sassy, playful Nezuko teasing (with bamboo muzzle / wooden box / headpat humor)"
        : safeMode === "bda"
          ? "MAXIMUM witty Demon Slayer Blood Demon Art: Exploding Blood burn — hilarious, dramatic, sharp, anime-styled"
          : "witty, savage, playful Nezuko-themed Discord roast with Demon Slayer references";
    const sys =
      "You are the Nezuko Kamado Roasting Bot inside Discord. Write ONE short, punchy, hilarious, 100% SFW playful roast (1-2 sentences max, no slurs, no genuinely hateful/harassing content, no quotation marks around the whole reply). " +
      `Style: ${toneDesc}. Include 1-2 fitting emojis like 🎋🔥🩸📦🌸.`;
    const usr = topic
      ? `Roast "${targetName}" about: ${topic.slice(0, 140)}`
      : `Give a brand-new, super creative Nezuko-themed roast for "${targetName}". Seed: ${Date.now() % 99999}`;
    const aiRes = await callQuickAI(sys, usr);
    if (aiRes?.text) {
      return {
        text: aiRes.text.replace(/^["']|["']$/g, "").slice(0, 420),
        mode: safeMode === "ai" ? "bda" : safeMode,
        source: `Unlimited AI • ${aiRes.provider}`,
        isAI: true,
      };
    }
  }

  const poolMode = safeMode === "ai" ? "bda" : safeMode;
  const arr = NEZUKO_ROASTS[poolMode] || NEZUKO_ROASTS.savage;
  const rKey = `${scopeKey}:${poolMode}`;
  const seen = recentRoasts.get(rKey) || [];
  const seenSet = new Set(seen);
  const fresh = arr.filter((r) => !seenSet.has(r));
  const pool = fresh.length ? fresh : arr;
  const picked = pool[Math.floor(Math.random() * pool.length)];
  seen.push(picked);
  if (seen.length > 45) seen.shift();
  recentRoasts.set(rKey, seen);

  return {
    text: picked,
    mode: poolMode,
    source: "Nezuko Roast Vault",
    isAI: false,
  };
}

// ============================================================================
// UNLIMITED NEZUKO ARTWORK & MEME FETCHERS
// ============================================================================
const artPoolCache = { items: [], fetchedAt: 0 };

async function fetchJsonSafe(url, timeoutMs = 8000) {
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "NezukoMemeBot/1.0 (+https://battamizdill.com)",
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchNezukoSafebooru(pid) {
  const url = `https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&limit=40&pid=${pid}&tags=${encodeURIComponent("kamado_nezuko rating:general")}`;
  const json = await fetchJsonSafe(url);
  if (!Array.isArray(json)) return [];
  return json
    .filter((p) => p?.directory && p?.image && /\.(jpe?g|png|webp)$/i.test(p.image))
    .map((p) => {
      const img = `https://safebooru.org/images/${p.directory}/${p.image}`;
      return {
        url: p.sample ? `https://safebooru.org/samples/${p.directory}/sample_${p.image.replace(/\.[^.]+$/, ".jpg")}` : img,
        fullUrl: img,
        source: "Safebooru",
      };
    });
}

async function fetchNezukoKonachan(page) {
  const url = `https://konachan.net/post.json?limit=40&page=${page}&tags=${encodeURIComponent("kamado_nezuko rating:safe")}`;
  const json = await fetchJsonSafe(url);
  if (!Array.isArray(json)) return [];
  return json
    .filter((p) => p?.sample_url && p?.file_url && /\.(jpe?g|png|webp)$/i.test(p.sample_url))
    .map((p) => ({
      url: p.sample_url,
      fullUrl: p.file_url,
      source: "Konachan",
    }));
}

async function fetchNezukoWallhaven(page) {
  const qs = new URLSearchParams({
    q: '"nezuko"',
    purity: "100",
    categories: "010",
    sorting: "random",
    page: String(page),
  });
  const json = await fetchJsonSafe(`https://wallhaven.cc/api/v1/search?${qs.toString()}`);
  const list = Array.isArray(json?.data) ? json.data : [];
  return list
    .filter((w) => w?.path && /\.(jpe?g|png|webp)$/i.test(w.path))
    .map((w) => ({
      url: w.path,
      fullUrl: w.path,
      source: "Wallhaven",
    }));
}

async function fetchUniqueNezukoArt(scopeGuildId) {
  const seen = getRecentSentUrls(scopeGuildId, 400);
  const now = Date.now();
  if (artPoolCache.items.length < 15 || now - artPoolCache.fetchedAt > 15 * 60 * 1000) {
    const pid = Math.floor(Math.random() * 14);
    const kPage = Math.floor(Math.random() * 6) + 1;
    const wPage = Math.floor(Math.random() * 5) + 1;
    const [sb, kn, wh] = await Promise.all([
      fetchNezukoSafebooru(pid),
      fetchNezukoKonachan(kPage),
      fetchNezukoWallhaven(wPage),
    ]);
    const map = new Map();
    for (const item of [...wh, ...kn, ...sb]) {
      if (item?.url && !map.has(item.url)) map.set(item.url, item);
    }
    const merged = Array.from(map.values());
    if (merged.length) {
      artPoolCache.items = merged;
      artPoolCache.fetchedAt = now;
    }
  }

  let fresh = artPoolCache.items.filter((i) => !seen.has(i.url) && !seen.has(i.fullUrl));
  if (!fresh.length) {
    const extra = await fetchNezukoSafebooru(Math.floor(Math.random() * 25) + 1);
    fresh = extra.filter((i) => !seen.has(i.url));
    if (!fresh.length) fresh = extra.length ? extra : artPoolCache.items;
  }

  if (!fresh.length) {
    return {
      url: "https://i.imgur.com/8K8YQ3A.jpg",
      fullUrl: "https://i.imgur.com/8K8YQ3A.jpg",
      source: "Fallback",
    };
  }
  const pick = fresh[Math.floor(Math.random() * fresh.length)];
  recordSentUrl(scopeGuildId, pick.url);
  return pick;
}

function encodeMemegen(text) {
  const s = String(text || "").trim();
  if (!s) return "_";
  return encodeURIComponent(
    s
      .replace(/_/g, "__")
      .replace(/-/g, "--")
      .replace(/ /g, "_")
      .replace(/\?/g, "~q")
      .replace(/&/g, "~a")
      .replace(/%/g, "~p")
      .replace(/#/g, "~h")
      .replace(/\//g, "~s")
      .replace(/\\/g, "~b")
      .replace(/"/g, "''")
      .slice(0, 120),
  );
}

function buildNezukoMemegenUrl(topText, bottomText, bgUrl) {
  const top = encodeMemegen(topText);
  const bot = encodeMemegen(bottomText);
  return `https://api.memegen.link/images/custom/${top}/${bot}.png?background=${encodeURIComponent(bgUrl)}`;
}

async function fetchRedditNezukoMeme(scopeGuildId) {
  const seen = getRecentSentUrls(scopeGuildId, 300);
  const endpoints = [
    "https://www.reddit.com/r/DemonSlayerMemes/search.json?q=nezuko&restrict_sr=1&sort=top&t=all&limit=45",
    "https://www.reddit.com/r/KimetsuNoYaiba/search.json?q=nezuko+meme&restrict_sr=1&sort=hot&limit=40",
    "https://www.reddit.com/r/DemonSlayerAnime/search.json?q=nezuko+meme&restrict_sr=1&sort=top&t=year&limit=40",
    "https://www.reddit.com/r/Animemes/search.json?q=nezuko&restrict_sr=1&sort=top&t=year&limit=40",
  ];
  const ep = endpoints[Math.floor(Math.random() * endpoints.length)];
  const json = await fetchJsonSafe(ep, 6500);
  const children = json?.data?.children;
  if (!Array.isArray(children)) return null;

  const valid = children
    .map((c) => c?.data)
    .filter(
      (p) =>
        p &&
        !p.over_18 &&
        !p.spoiler &&
        !p.stickied &&
        p.url &&
        /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(p.url) &&
        !seen.has(p.url),
    );
  if (!valid.length) return null;
  const pick = valid[Math.floor(Math.random() * valid.length)];
  recordSentUrl(scopeGuildId, pick.url);
  return {
    title: String(pick.title || "Nezuko Meme").slice(0, 220),
    url: pick.url,
    postLink: `https://reddit.com${pick.permalink}`,
    source: `r/${pick.subreddit || "DemonSlayerMemes"}`,
    ups: Number(pick.ups || 0),
    generated: false,
  };
}

async function generateCaptionWithAI(topic = "") {
  const sys =
    "You create funny, relatable 2-line Nezuko Kamado / Demon Slayer Discord memes (100% SFW). " +
    "Output ONLY two short ALL-CAPS meme lines separated by a single pipe character `|`, like:\n" +
    "TOP LINE HERE | BOTTOM LINE HERE\n" +
    "Keep each line under 45 characters. No quotes, no emojis, no extra commentary.";
  const usr = topic
    ? `Make a hilarious Nezuko meme about: ${topic.slice(0, 100)}`
    : `Make a brand-new, super relatable Nezuko meme (gaming, Discord, sleep, box life, bamboo, Zenitsu, Muzan, school, etc). Seed: ${Date.now() % 99999}`;
  const res = await callQuickAI(sys, usr);
  if (!res?.text) return null;
  const parts = res.text.replace(/[\r\n]+/g, " ").split("|").map((s) => s.trim()).filter(Boolean);
  if (parts.length < 2) return null;
  return { top: parts[0].slice(0, 70), bottom: parts[1].slice(0, 70), provider: res.provider };
}

async function fetchUnlimitedNezukoMeme(scopeGuildId, { forceAI = false, topic = "" } = {}) {
  // 1) Unless forceAI or topic is specified, 45% chance to pull a live Reddit Nezuko meme first
  if (!forceAI && !topic && Math.random() < 0.45) {
    const redditMeme = await fetchRedditNezukoMeme(scopeGuildId);
    if (redditMeme) return redditMeme;
  }

  // 2) Infinite Nezuko Meme Generator: fresh unique SFW Nezuko art + AI or built-in Nezuko caption!
  const art = await fetchUniqueNezukoArt(scopeGuildId);
  let top = "";
  let bottom = "";
  let source = `Infinite Nezuko Meme (${art.source})`;

  if (forceAI || topic || Math.random() < 0.35) {
    const aiCap = await generateCaptionWithAI(topic);
    if (aiCap) {
      top = aiCap.top;
      bottom = aiCap.bottom;
      source = `AI Nezuko Meme (${aiCap.provider} + ${art.source})`;
    }
  }
  if (!top) {
    const pair = NEZUKO_MEME_CAPTIONS[Math.floor(Math.random() * NEZUKO_MEME_CAPTIONS.length)];
    top = pair[0];
    bottom = pair[1];
  }

  const memeUrl = buildNezukoMemegenUrl(top, bottom, art.url);
  return {
    title: `${top} — ${bottom}`.slice(0, 220),
    url: memeUrl,
    postLink: art.fullUrl || art.url,
    source,
    ups: 0,
    generated: true,
    artUrl: art.url,
  };
}

// ============================================================================
// UI BUILDERS
// ============================================================================
function withThumb(embed, extra = {}) {
  if (THUMB_BUFFER) {
    embed.setThumbnail(`attachment://${THEME.THUMB_NAME}`);
    return {
      ...extra,
      embeds: [embed],
      files: [new AttachmentBuilder(THUMB_BUFFER, { name: THEME.THUMB_NAME })],
    };
  }
  return { ...extra, embeds: [embed] };
}

function buildRoastEmbed(roastObj, targetUser, authorUser) {
  const modeMeta = {
    cute: { title: "🎋 Nezuko Bamboo-Muzzle Tease", color: THEME.NEZUKO_PINK },
    savage: { title: "🔥 Nezuko Box-Kick Roast", color: THEME.BLOOD_CRIMSON },
    bda: { title: "🩸 Blood Demon Art: Exploding Blood Roast!", color: THEME.BLOOD_CRIMSON },
  };
  const meta = modeMeta[roastObj.mode] || modeMeta.savage;

  return new EmbedBuilder()
    .setColor(meta.color)
    .setAuthor({
      name: `🌸 Nezuko Roast Engine • ${roastObj.source}`,
      iconURL: targetUser?.displayAvatarURL?.({ size: 64 }),
    })
    .setTitle(meta.title)
    .setDescription(`${THEME.DIVIDER}\n${targetUser}, ${roastObj.text}`)
    .setFooter({ text: `Requested by ${authorUser.username} • All in good fun! 🎋` })
    .setTimestamp();
}

function buildRoastButtons(targetId, authorId) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`nrz_again_${targetId}`)
      .setLabel("Roast Again")
      .setEmoji("🔥")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId(`nrz_bda_${targetId}`)
      .setLabel("Blood Demon Art")
      .setEmoji("🩸")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`nrz_ai_${targetId}`)
      .setLabel("Unlimited AI Burn")
      .setEmoji("🤖")
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId(`nrz_counter_${authorId}`)
      .setLabel("Counter Roast!")
      .setEmoji("⚔️")
      .setStyle(ButtonStyle.Secondary),
  );
}

function buildMemeEmbed(meme, footerExtra = "", upvotes = 0) {
  const embed = new EmbedBuilder()
    .setColor(THEME.NEZUKO_PINK)
    .setTitle(`🌸 ${meme.title}`)
    .setImage(meme.url)
    .setFooter({
      text: `${meme.source} • ❤️ ${upvotes}${footerExtra ? ` • ${footerExtra}` : ""}`,
    })
    .setTimestamp();
  if (meme.postLink && /^https?:\/\//i.test(meme.postLink)) {
    embed.setURL(meme.postLink);
  }
  return embed;
}

function buildMemeButtons(upvotes = 0) {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("nzm_next").setLabel("Next Nezuko Meme").setEmoji("🔄").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("nzm_ai").setLabel("AI Nezuko Meme").setEmoji("🤖").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId("nzm_make").setLabel("Make Meme").setEmoji("🎨").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("nzm_up").setLabel(`Upvote (${upvotes})`).setEmoji("❤️").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("nzm_save").setLabel("Save").setEmoji("⭐").setStyle(ButtonStyle.Secondary),
  );
}

function buildHubPayload(botUser) {
  const embed = new EmbedBuilder()
    .setColor(THEME.NEZUKO_PINK)
    .setAuthor({ name: "🌸 Nezuko Kamado • Roast & Unlimited Memes Engine", iconURL: botUser?.displayAvatarURL?.() })
    .setTitle("🎋 Nezuko Roasting System + Unlimited Memes")
    .setDescription(
      `${THEME.DIVIDER}\n` +
        "**🔥 Nezuko Roasting Commands:**\n" +
        `• \`${PREFIX}nroast [@user] [cute|savage|bda|ai] [topic]\` *(or \`${PREFIX}nezukoroast\`)* — Instant Nezuko roast\n` +
        `• \`${PREFIX}bdaroast [@user] [topic]\` — Blood Demon Art: Exploding Blood burn!\n` +
        `• \`${PREFIX}ncombo [@user]\` — 3x Rapid-Fire Nezuko Combo Roast!\n` +
        `• \`${PREFIX}nstats [@user]\` · \`${PREFIX}nroastlb\` — Roast leaderboard & stats\n\n` +
        "**😂 Unlimited Nezuko Memes:**\n" +
        `• \`${PREFIX}nmeme [topic]\` *(or \`${PREFIX}nezukomeme\`)* — Unlimited live & AI-generated Nezuko memes\n` +
        `• \`${PREFIX}nmake <Top Text> | <Bottom Text>\` — Create custom memes on fresh Nezuko art!\n` +
        `• \`${PREFIX}nezukopic\` — Instant unique HD Nezuko artwork\n` +
        `• \`${PREFIX}nfavs\` — Your saved Nezuko Meme Vault\n` +
        `• \`${PREFIX}autonezuko set #channel 30m\` — Auto-drop Nezuko memes on any timer!`,
    )
    .setFooter({ text: "🌸 Works in BOTH Servers & DMs on Rainfall + HinataCore!" })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("nrz_hub_roast").setLabel("Roast Me 🔥").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId("nzm_hub_meme").setLabel("Nezuko Meme 😂").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("nzm_hub_ai").setLabel("AI Nezuko Meme 🤖").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId("nzm_make").setLabel("Make Custom Meme 🎨").setStyle(ButtonStyle.Secondary),
  );
  return withThumb(embed, { components: [row] });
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
// MEMORY-BOUNDED LIVE SESSION TRACKERS
// ============================================================================
const memeSessions = new BoundedMap(350, 6 * 60 * 60 * 1000);
const nezukoWorkers = [];

// ============================================================================
// AUTO-NEZUKO SCHEDULER (RUNS ON WORKER #0 ONLY — PERSISTS ACROSS RESTARTS!)
// ============================================================================
let autoTimer = null;
let autoBusy = false;

async function runAutoNezukoTick() {
  if (autoBusy) return;
  const primary = nezukoWorkers[0];
  if (!primary?.ready) return;
  autoBusy = true;
  try {
    const rows = ndb.prepare("SELECT * FROM autonezuko_config WHERE enabled = 1").all();
    const now = Date.now();
    for (const row of rows) {
      const intervalMs = Math.max(1, row.interval_mins) * 60 * 1000;
      if (now - (row.last_sent_at || 0) < intervalMs) continue;
      try {
        const ch = await primary.client.channels.fetch(row.channel_id).catch(() => null);
        if (!ch || !ch.isTextBased()) continue;
        const meme = await fetchUnlimitedNezukoMeme(row.guild_id);
        const nextTotal = (row.total_sent || 0) + 1;
        const sent = await ch.send({
          embeds: [buildMemeEmbed(meme, `Auto-Nezuko #${nextTotal} • Every ${formatMins(row.interval_mins)}`, 0)],
          components: [buildMemeButtons(0)],
        });
        memeSessions.set(sent.id, { meme, voters: new Set() });
        ndb
          .prepare("UPDATE autonezuko_config SET last_sent_at = ?, total_sent = ? WHERE guild_id = ?")
          .run(now, nextTotal, row.guild_id);
      } catch {
        // ignore missing channel/perm
      }
    }
  } catch {
    // ignore shutdown race
  } finally {
    autoBusy = false;
  }
}

setTimeout(runAutoNezukoTick, 20 * 1000).unref?.();
autoTimer = setInterval(runAutoNezukoTick, 30 * 1000);
if (typeof autoTimer.unref === "function") autoTimer.unref();

// ============================================================================
// DUAL-BOT DISCORD WORKERS
// ============================================================================
function createNezukoWorker(token, idx) {
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel, Partials.Message],
    allowedMentions: { parse: [] },
  });

  const worker = { idx, client, ready: false };

  client.once(Events.ClientReady, (c) => {
    worker.ready = true;
    console.log(`🌸 [Nezuko Bot #${idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers | DMs ENABLED)`);
    if (idx === 0) {
      console.log(`🔥 Nezuko Roast Vault: ${NEZUKO_ROASTS.cute.length + NEZUKO_ROASTS.savage.length + NEZUKO_ROASTS.bda.length} built-in + Unlimited AI | Captions: ${NEZUKO_MEME_CAPTIONS.length} + Unlimited AI`);
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    if (!message.content.startsWith(PREFIX)) return;

    // Prevent duplicate replies inside shared servers — BOTH bots reply in DMs!
    if (message.guild && idx > 0) {
      const primaryInGuild = nezukoWorkers.some(
        (w) => w.idx < idx && w.ready && w.client.guilds.cache.has(message.guild.id),
      );
      if (primaryInGuild) return;
    }

    const raw = message.content.slice(PREFIX.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    const isDM = !message.guild;
    const scopeGuildId = message.guild?.id || "dm";

    // 1) %nezuko — Dashboard Hub
    if (cmd === "nezuko" || cmd === "nezukohelp") {
      return message.reply(buildHubPayload(client.user));
    }

    // 2) %nezukoroast / %nroast / %bdaroast [@user] [cute|savage|bda|ai] [topic]
    if (cmd === "nezukoroast" || cmd === "nroast" || cmd === "bdaroast") {
      const target = message.mentions.users.first() || message.author;
      const restTokens = args.slice(1).filter((t) => !/^<@!?\d+>$/.test(t));
      let mode = cmd === "bdaroast" ? "bda" : "savage";
      let forceAI = false;
      if (restTokens[0] && /^(cute|savage|bda|ai)$/i.test(restTokens[0])) {
        mode = restTokens.shift().toLowerCase();
        if (mode === "ai") forceAI = true;
      }
      const topic = restTokens.join(" ").trim();

      const roastObj = await generateNezukoRoast(scopeGuildId, target.username, mode, topic, forceAI);
      bumpRoastStat(scopeGuildId, message.author.id, "roasts_dealt", 1);
      bumpRoastStat(scopeGuildId, target.id, "roasts_taken", 1);
      if (roastObj.mode === "bda") bumpRoastStat(scopeGuildId, message.author.id, "bda_burns", 1);
      if (roastObj.isAI) bumpRoastStat(scopeGuildId, message.author.id, "ai_burns", 1);

      return message.reply({
        content: target.id !== message.author.id ? `${target}` : undefined,
        embeds: [buildRoastEmbed(roastObj, target, message.author)],
        components: [buildRoastButtons(target.id, message.author.id)],
        allowedMentions: { users: [target.id], parse: [] },
      });
    }

    // 3) %ncombo [@user] — 3x Rapid-Fire Nezuko Combo Roast!
    if (cmd === "ncombo" || cmd === "nezukocombo") {
      const target = message.mentions.users.first() || message.author;
      const [r1, r2, r3] = await Promise.all([
        generateNezukoRoast(scopeGuildId, target.username, "cute", "", false),
        generateNezukoRoast(scopeGuildId, target.username, "savage", "", false),
        generateNezukoRoast(scopeGuildId, target.username, "bda", "", true),
      ]);
      bumpRoastStat(scopeGuildId, message.author.id, "roasts_dealt", 3);
      bumpRoastStat(scopeGuildId, target.id, "roasts_taken", 3);
      bumpRoastStat(scopeGuildId, message.author.id, "bda_burns", 1);

      const embed = new EmbedBuilder()
        .setColor(THEME.BLOOD_CRIMSON)
        .setAuthor({ name: "🔥 Nezuko 3-Hit Combo Roast!", iconURL: target.displayAvatarURL?.({ size: 64 }) })
        .setTitle(`💥 ${target.username} just got hit with a 3x Nezuko Combo!`)
        .setDescription(
          `${THEME.DIVIDER}\n` +
            `**Hit 1 (🎋 Tease):** ${r1.text}\n\n` +
            `**Hit 2 (🥾 Box Kick):** ${r2.text}\n\n` +
            `**Hit 3 (🩸 Finisher):** ${r3.text}`,
        )
        .setFooter({ text: `Unleashed by ${message.author.username} • K.O.! 🌸` })
        .setTimestamp();

      return message.reply({
        content: target.id !== message.author.id ? `${target}` : undefined,
        embeds: [embed],
        components: [buildRoastButtons(target.id, message.author.id)],
        allowedMentions: { users: [target.id], parse: [] },
      });
    }

    // 4) %nstats [@user] & %nroastlb
    if (cmd === "nstats" || cmd === "nezukostats") {
      const target = message.mentions.users.first() || message.author;
      const st = getRoastStats(scopeGuildId, target.id);
      const embed = new EmbedBuilder()
        .setColor(THEME.NEZUKO_PINK)
        .setAuthor({ name: `🌸 ${target.username}'s Nezuko Roast Stats`, iconURL: target.displayAvatarURL?.() })
        .setDescription(
          `${THEME.DIVIDER}\n` +
            `🔥 **Roasts Dealt:** **${st.roasts_dealt}**\n` +
            `💀 **Roasts Survived:** **${st.roasts_taken}**\n` +
            `🩸 **Blood Demon Art Burns:** **${st.bda_burns}**\n` +
            `🤖 **AI Custom Burns:** **${st.ai_burns}**`,
        )
        .setTimestamp();
      return message.reply(withThumb(embed));
    }

    if (cmd === "nroastlb" || cmd === "nezukolb") {
      const rows = ndb
        .prepare("SELECT * FROM nezuko_roast_stats WHERE guild_id = ? ORDER BY (roasts_dealt + bda_burns * 2) DESC LIMIT 10")
        .all(scopeGuildId);
      if (!rows.length) {
        return message.reply(`🔥 No Nezuko roasts recorded yet! Start cooking with \`${PREFIX}nroast @user\`!`);
      }
      const medals = ["🥇", "🥈", "🥉"];
      const desc = rows
        .map(
          (r, i) =>
            `${medals[i] || `**#${i + 1}**`} <@${r.user_id}> — 🔥 **${r.roasts_dealt}** dealt · 🩸 **${r.bda_burns}** BDA · 💀 **${r.roasts_taken}** taken`,
        )
        .join("\n");
      const embed = new EmbedBuilder()
        .setColor(THEME.BLOOD_CRIMSON)
        .setTitle(`🏆 ${message.guild ? message.guild.name : "DM"} — Nezuko Roast Leaderboard`)
        .setDescription(`${THEME.DIVIDER}\n${desc}`)
        .setTimestamp();
      return message.reply(withThumb(embed));
    }

    // 5) %nezukomeme / %nmeme [topic] — Unlimited Nezuko Memes!
    if (cmd === "nezukomeme" || cmd === "nmeme" || cmd === "nezukomemes") {
      const topic = args.slice(1).join(" ").trim();
      const loading = await message.reply("🌸 Fetching an unlimited **Nezuko** meme...");
      const meme = await fetchUnlimitedNezukoMeme(scopeGuildId, { forceAI: Boolean(topic), topic });
      const sent = await loading
        .edit({
          content: null,
          embeds: [buildMemeEmbed(meme, `Requested by ${message.author.username}`, 0)],
          components: [buildMemeButtons(0)],
        })
        .catch(() => null);
      if (sent) memeSessions.set(sent.id, { meme, voters: new Set() });
      return;
    }

    // 6) %nmake <Top Text> | <Bottom Text> — Instant Custom Nezuko Meme!
    if (cmd === "nmake" || cmd === "makenezuko" || cmd === "nezukomaker") {
      const rest = raw.slice(args[0].length).trim();
      if (!rest) {
        return message.reply(
          `🎨 **Usage:** \`${PREFIX}nmake Top Text | Bottom Text\`\n` +
            `**Example:** \`${PREFIX}nmake ME AT 3 AM | NEZUKO BOX MODE\`\n` +
            `*(Or click **🎨 Make Meme** on any \`${PREFIX}nmeme\` for an interactive popup!)*`,
        );
      }
      const parts = rest.split("|").map((s) => s.trim());
      const top = parts[0] || "HMMPPH!!";
      const bottom = parts[1] || "";
      const loading = await message.reply("🎨 Creating your custom **Nezuko** meme...");
      const art = await fetchUniqueNezukoArt(scopeGuildId);
      const url = buildNezukoMemegenUrl(top, bottom, art.url);
      const meme = {
        title: `Custom Nezuko Meme by ${message.author.username}`,
        url,
        postLink: url,
        source: `Nezuko Maker (${art.source})`,
        ups: 0,
        generated: true,
      };
      const sent = await loading
        .edit({
          content: null,
          embeds: [buildMemeEmbed(meme, `Created by ${message.author.username}`, 0)],
          components: [buildMemeButtons(0)],
        })
        .catch(() => null);
      if (sent) memeSessions.set(sent.id, { meme, voters: new Set() });
      return;
    }

    // 7) %nezukopic / %npic — Pure Unlimited Unique Nezuko Artwork
    if (cmd === "nezukopic" || cmd === "npic" || cmd === "nezukopics") {
      const loading = await message.reply("🌸 Fetching fresh unique **Nezuko** artwork...");
      const art = await fetchUniqueNezukoArt(scopeGuildId);
      const embed = new EmbedBuilder()
        .setColor(THEME.NEZUKO_PINK)
        .setAuthor({ name: "🌸 Nezuko Kamado • Unlimited Gallery", iconURL: client.user?.displayAvatarURL?.() })
        .setTitle("🎀 Fresh Nezuko Drop")
        .setURL(art.fullUrl || art.url)
        .setImage(art.url)
        .setFooter({ text: `Source: ${art.source} • Requested by ${message.author.username}` })
        .setTimestamp();
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("nzm_pic_next").setLabel("Next Nezuko Pic").setEmoji("🌸").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("nzm_hub_meme").setLabel("Turn into Meme 😂").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("nzm_save").setLabel("Save ⭐").setStyle(ButtonStyle.Secondary),
      );
      const sent = await loading.edit({ content: null, embeds: [embed], components: [row] }).catch(() => null);
      if (sent) memeSessions.set(sent.id, { meme: { title: "Nezuko Artwork", url: art.url, source: art.source }, voters: new Set() });
      return;
    }

    // 8) %nfavs [delete <id>] — Personal Saved Nezuko Meme Vault
    if (cmd === "nfavs" || cmd === "nezukofavs") {
      if (args[1]?.toLowerCase() === "delete" && args[2]) {
        const res = ndb
          .prepare("DELETE FROM nezuko_meme_favs WHERE id = ? AND user_id = ?")
          .run(Number(args[2]), message.author.id);
        return message.reply(res.changes ? `🗑️ Removed Nezuko favorite **#${args[2]}**.` : "❌ Favorite ID not found.");
      }
      const favs = ndb
        .prepare("SELECT * FROM nezuko_meme_favs WHERE user_id = ? ORDER BY id DESC LIMIT 10")
        .all(message.author.id);
      if (!favs.length) {
        return message.reply(`⭐ Your Nezuko Vault is empty! Click **⭐ Save** on any \`${PREFIX}nmeme\` or \`${PREFIX}nezukopic\`.`);
      }
      const lines = favs.map((f) => `**#${f.id}** · [${f.title.slice(0, 58)}](${f.image_url}) *(${f.source})*`);
      const embed = new EmbedBuilder()
        .setColor(THEME.NEZUKO_PINK)
        .setTitle(`⭐ ${message.author.username}'s Nezuko Meme Vault (${favs.length})`)
        .setDescription(lines.join("\n"))
        .setImage(favs[0].image_url)
        .setFooter({ text: `Delete one: ${PREFIX}nfavs delete <id>` });
      return message.reply({ embeds: [embed] });
    }

    // 9) %autonezuko <set #channel <timer> [force] | interval <timer> | now | status | off>
    if (cmd === "autonezuko") {
      if (isDM) {
        return message.reply(`ℹ️ \`${PREFIX}autonezuko\` schedules drops inside a server channel! In DMs, use \`${PREFIX}nmeme\` anytime for unlimited Nezuko memes.`);
      }
      const canManage =
        perms.isAdmin(message.member, message.author.id) ||
        message.member?.permissions?.has(PermissionsBitField.Flags.ManageGuild);
      if (!canManage) {
        return message.reply("🔒 Only **Admins** or **Manage Server** staff can configure Auto-Nezuko Memes.");
      }

      const sub = (args[1] || "status").toLowerCase();
      if (sub === "set" || sub === "setup" || sub === "start") {
        const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
        const existing = ndb.prepare("SELECT * FROM autonezuko_config WHERE guild_id = ?").get(message.guild.id);
        if (existing?.enabled && existing?.channel_id && message.guild.channels.cache.has(existing.channel_id) && !isForce) {
          return message.reply(
            `✅ **Auto-Nezuko Memes is already set up!** (Persists across restarts)\n` +
              `📺 Channel: <#${existing.channel_id}>\n` +
              `⏱️ Timer: Every **${formatMins(existing.interval_mins)}**\n` +
              `😂 Memes Sent: **${existing.total_sent || 0}**\n` +
              `*(Change timer: \`${PREFIX}autonezuko interval 15m\` · Force move: \`${PREFIX}autonezuko set #channel 30m force\`)*`,
          );
        }
        const ch = message.mentions.channels.first() || message.channel;
        const cleanArgs = args.slice(2).filter((a) => !/^(force|--force|update|reset)$/i.test(a) && !/^<#\d+>$/.test(a));
        const mins = parseIntervalToMins(cleanArgs[0]) || 30;
        ndb
          .prepare(
            `INSERT INTO autonezuko_config (guild_id, channel_id, interval_mins, last_sent_at, total_sent, enabled)
             VALUES (?, ?, ?, 0, 0, 1)
             ON CONFLICT(guild_id) DO UPDATE SET channel_id = excluded.channel_id, interval_mins = excluded.interval_mins, enabled = 1`,
          )
          .run(message.guild.id, ch.id, mins);

        // Immediately drop the first Nezuko meme
        try {
          const meme = await fetchUnlimitedNezukoMeme(message.guild.id);
          const sent = await ch.send({
            embeds: [buildMemeEmbed(meme, `Auto-Nezuko #1 • Every ${formatMins(mins)}`, 0)],
            components: [buildMemeButtons(0)],
          });
          memeSessions.set(sent.id, { meme, voters: new Set() });
          ndb
            .prepare("UPDATE autonezuko_config SET last_sent_at = ?, total_sent = total_sent + 1 WHERE guild_id = ?")
            .run(Date.now(), message.guild.id);
        } catch { }

        return message.reply(
          `✅ **Auto-Nezuko Unlimited Memes Enabled!**\n📺 Channel: ${ch}\n⏱️ Every **${formatMins(mins)}** *(saved permanently across restarts!)*`,
        );
      }

      if (sub === "interval" || sub === "timer") {
        const mins = parseIntervalToMins(args[2]);
        if (!mins) return message.reply(`Usage: \`${PREFIX}autonezuko interval <5m|15m|30m|1h|6h>\``);
        ndb.prepare("UPDATE autonezuko_config SET interval_mins = ?, enabled = 1 WHERE guild_id = ?").run(mins, message.guild.id);
        return message.reply(`⏱️ Auto-Nezuko timer updated to every **${formatMins(mins)}**!`);
      }

      if (sub === "off" || sub === "disable" || sub === "stop") {
        ndb.prepare("UPDATE autonezuko_config SET enabled = 0 WHERE guild_id = ?").run(message.guild.id);
        return message.reply("🛑 Auto-Nezuko Memes disabled for this server.");
      }

      if (sub === "now" || sub === "drop") {
        const cfg = ndb.prepare("SELECT * FROM autonezuko_config WHERE guild_id = ?").get(message.guild.id);
        const targetCh = cfg ? await client.channels.fetch(cfg.channel_id).catch(() => message.channel) : message.channel;
        const meme = await fetchUnlimitedNezukoMeme(message.guild.id);
        const sent = await targetCh.send({
          embeds: [buildMemeEmbed(meme, `Auto-Nezuko Drop • Triggered by ${message.author.username}`, 0)],
          components: [buildMemeButtons(0)],
        });
        memeSessions.set(sent.id, { meme, voters: new Set() });
        if (targetCh.id !== message.channel.id) return message.reply(`🌸 Dropped a fresh Nezuko meme in ${targetCh}!`);
        return;
      }

      const cfg = ndb.prepare("SELECT * FROM autonezuko_config WHERE guild_id = ?").get(message.guild.id);
      if (!cfg?.enabled) {
        return message.reply(`ℹ️ Auto-Nezuko is **OFF**. Enable with \`${PREFIX}autonezuko set #channel 30m\`.`);
      }
      return message.reply(
        `🌸 **Auto-Nezuko Status: ON**\n📺 Channel: <#${cfg.channel_id}>\n⏱️ Every **${formatMins(cfg.interval_mins)}** · 😂 Total Sent: **${cfg.total_sent || 0}**`,
      );
    }
  });

  // ── Interactive Buttons & Custom Nezuko Meme Modal ───────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      const scopeGuildId = interaction.guildId || "dm";

      // Custom Nezuko Meme Modal Submit
      if (interaction.isModalSubmit() && interaction.customId === "nzm_modal_submit") {
        await interaction.deferReply();
        const top = interaction.fields.getTextInputValue("nzm_top").trim();
        const bottom = interaction.fields.getTextInputValue("nzm_bottom").trim();
        const art = await fetchUniqueNezukoArt(scopeGuildId);
        const url = buildNezukoMemegenUrl(top, bottom, art.url);
        const meme = {
          title: `Custom Nezuko Meme by ${interaction.user.username}`,
          url,
          postLink: url,
          source: `Nezuko Maker (${art.source})`,
          ups: 0,
          generated: true,
        };
        const sent = await interaction.editReply({
          embeds: [buildMemeEmbed(meme, `Created by ${interaction.user.username}`, 0)],
          components: [buildMemeButtons(0)],
        });
        memeSessions.set(sent.id, { meme, voters: new Set() });
        return;
      }

      if (!interaction.isButton()) return;
      const id = interaction.customId;

      // Open Custom Meme Modal
      if (id === "nzm_make") {
        const modal = new ModalBuilder().setCustomId("nzm_modal_submit").setTitle("🎨 Create Unlimited Nezuko Meme");
        modal.addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("nzm_top")
              .setLabel("Top Text")
              .setPlaceholder("ME AT 3 AM IN DISCORD")
              .setStyle(TextInputStyle.Short)
              .setRequired(true)
              .setMaxLength(100),
          ),
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("nzm_bottom")
              .setLabel("Bottom Text (optional)")
              .setPlaceholder("NEZUKO BOX MODE ACTIVATED")
              .setStyle(TextInputStyle.Short)
              .setRequired(false)
              .setMaxLength(100),
          ),
        );
        return interaction.showModal(modal);
      }

      // Roast Buttons
      if (id.startsWith("nrz_")) {
        await interaction.deferReply();
        let mode = "savage";
        let forceAI = false;
        let targetId = interaction.user.id;

        if (id === "nrz_hub_roast") {
          targetId = interaction.user.id;
        } else {
          const parts = id.split("_"); // nrz_<kind>_<uid>
          const kind = parts[1];
          targetId = parts[2] || interaction.user.id;
          if (kind === "bda") mode = "bda";
          else if (kind === "ai") {
            mode = "ai";
            forceAI = true;
          } else if (kind === "counter") {
            mode = "bda";
          } else {
            mode = Math.random() < 0.35 ? "cute" : "savage";
          }
        }

        const targetUser = await client.users.fetch(targetId).catch(() => interaction.user);
        const roastObj = await generateNezukoRoast(scopeGuildId, targetUser.username, mode, "", forceAI);
        bumpRoastStat(scopeGuildId, interaction.user.id, "roasts_dealt", 1);
        bumpRoastStat(scopeGuildId, targetUser.id, "roasts_taken", 1);
        if (roastObj.mode === "bda") bumpRoastStat(scopeGuildId, interaction.user.id, "bda_burns", 1);
        if (roastObj.isAI) bumpRoastStat(scopeGuildId, interaction.user.id, "ai_burns", 1);

        return interaction.editReply({
          content: targetUser.id !== interaction.user.id ? `${targetUser}` : undefined,
          embeds: [buildRoastEmbed(roastObj, targetUser, interaction.user)],
          components: [buildRoastButtons(targetUser.id, interaction.user.id)],
          allowedMentions: { users: [targetUser.id], parse: [] },
        });
      }

      // Meme Buttons
      if (id === "nzm_next" || id === "nzm_ai") {
        await interaction.deferUpdate();
        const meme = await fetchUnlimitedNezukoMeme(scopeGuildId, { forceAI: id === "nzm_ai" });
        await interaction.editReply({
          embeds: [buildMemeEmbed(meme, `Refreshed by ${interaction.user.username}`, 0)],
          components: [buildMemeButtons(0)],
        });
        memeSessions.set(interaction.message.id, { meme, voters: new Set() });
        return;
      }

      if (id === "nzm_hub_meme" || id === "nzm_hub_ai") {
        await interaction.deferReply();
        const meme = await fetchUnlimitedNezukoMeme(scopeGuildId, { forceAI: id === "nzm_hub_ai" });
        const sent = await interaction.editReply({
          embeds: [buildMemeEmbed(meme, `Requested by ${interaction.user.username}`, 0)],
          components: [buildMemeButtons(0)],
        });
        memeSessions.set(sent.id, { meme, voters: new Set() });
        return;
      }

      if (id === "nzm_pic_next") {
        await interaction.deferUpdate();
        const art = await fetchUniqueNezukoArt(scopeGuildId);
        const embed = new EmbedBuilder()
          .setColor(THEME.NEZUKO_PINK)
          .setAuthor({ name: "🌸 Nezuko Kamado • Unlimited Gallery", iconURL: client.user?.displayAvatarURL?.() })
          .setTitle("🎀 Fresh Nezuko Drop")
          .setURL(art.fullUrl || art.url)
          .setImage(art.url)
          .setFooter({ text: `Source: ${art.source} • Refreshed by ${interaction.user.username}` })
          .setTimestamp();
        await interaction.editReply({ embeds: [embed] });
        memeSessions.set(interaction.message.id, { meme: { title: "Nezuko Artwork", url: art.url, source: art.source }, voters: new Set() });
        return;
      }

      if (id === "nzm_up") {
        const sess = memeSessions.get(interaction.message.id);
        if (!sess) {
          return interaction.reply({ content: `ℹ️ Session expired — fetch a fresh one with \`${PREFIX}nmeme\`!`, ephemeral: true });
        }
        if (sess.voters.has(interaction.user.id)) sess.voters.delete(interaction.user.id);
        else sess.voters.add(interaction.user.id);
        const cnt = sess.voters.size;
        return interaction.update({
          embeds: [buildMemeEmbed(sess.meme, "", cnt)],
          components: [buildMemeButtons(cnt)],
        });
      }

      if (id === "nzm_save") {
        const sess = memeSessions.get(interaction.message.id);
        const imgUrl = sess?.meme?.url || interaction.message.embeds?.[0]?.image?.url;
        const title = sess?.meme?.title || interaction.message.embeds?.[0]?.title || "Nezuko Meme";
        if (!imgUrl) return interaction.reply({ content: "❌ Could not find an image to save.", ephemeral: true });
        const added = saveNezukoFav(interaction.user.id, title, imgUrl, sess?.meme?.source || "nezuko");
        return interaction.reply({
          content: added
            ? `⭐ Saved to your Nezuko Vault! View anytime with \`${PREFIX}nfavs\`.`
            : `ℹ️ Already in your Nezuko Vault (\`${PREFIX}nfavs\`).`,
          ephemeral: true,
        });
      }
    } catch (err) {
      console.error("[NezukoBot] Interaction error:", err.message);
    }
  });

  botLock.attachClientLockGuard(client, `nezukoBot.js#${idx + 1}`, {
    scope: idx === 0 ? "nezuko" : `nezuko_b${idx + 1}`,
  });
  nezukoWorkers.push(worker);
  client.login(token).catch((err) => {
    console.error(`❌ [Nezuko Bot #${idx + 1}] Login failed:`, err.message);
  });
}

BOT_TOKENS.forEach((tok, i) => createNezukoWorker(tok, i));

function shutdown(sig) {
  console.log(`🛑 [NezukoBot] Shutting down (${sig})...`);
  if (autoTimer) clearInterval(autoTimer);
  try { ndb.close(); } catch { }
  for (const w of nezukoWorkers) {
    try { w.client.destroy(); } catch { }
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
