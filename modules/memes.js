// ============================================================================
// JS MEME BOT MODULE — Live Memes, Meme Generator, Avatar Captions,
// Meme Battles, Favorites Vault, Auto-Meme Scheduler & Fun Jokes
// Works both inside the antinuke.js suite AND standalone (`node modules/memes.js`).
// Zero API keys required — uses meme-api.com + Reddit fallback + memegen.link.
// ============================================================================

const path = require("path");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  Events,
} = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const { BoundedMap, safeEdit } = require("./suiteGuards");

const MEME_CATEGORIES = {
  random: {
    label: "Random Memes",
    emoji: "😂",
    subs: ["memes", "dankmemes", "me_irl", "wholesomememes"],
    color: 0xf59e0b,
  },
  gaming: {
    label: "Gaming Memes",
    emoji: "🎮",
    subs: ["gamingmemes", "pcmasterrace", "MinecraftMemes", "ValorantMemes"],
    color: 0x6366f1,
  },
  anime: {
    label: "Anime Memes",
    emoji: "🌸",
    subs: ["Animemes", "goodanimemes"],
    color: 0xec4899,
  },
  coding: {
    label: "Coding & Dev",
    emoji: "💻",
    subs: ["ProgrammerHumor", "codinghumor"],
    color: 0x10b981,
  },
  wholesome: {
    label: "Wholesome",
    emoji: "💛",
    subs: ["wholesomememes", "MadeMeSmile"],
    color: 0xfbbf24,
  },
  desi: {
    label: "Desi / Indian",
    emoji: "🇮🇳",
    subs: ["IndianDankMemes", "desimemes", "SaimanSays"],
    color: 0xf97316,
  },
  animals: {
    label: "Cats & Dogs",
    emoji: "🐱",
    subs: ["catmemes", "dogmemes", "AnimalsBeingDerps"],
    color: 0x38bdf8,
  },
};

const MEME_TEMPLATES = [
  { id: "drake", name: "Drake Hotline Bling", emoji: "🕺", hint: "No thanks | Yes please" },
  { id: "db", name: "Distracted Boyfriend", emoji: "👀", hint: "New hobby | Me | Responsibilities" },
  { id: "ds", name: "Two Buttons (Daily Struggle)", emoji: "😰", hint: "Sleep early | One more match" },
  { id: "cmm", name: "Change My Mind", emoji: "☕", hint: "Hot take goes here" },
  { id: "gb", name: "Galaxy Brain", emoji: "🧠", hint: "Normal | Smart | Genius | Ascended" },
  { id: "stonks", name: "Stonks", emoji: "📈", hint: "When you buy high | Stonks" },
  { id: "doge", name: "Doge", emoji: "🐕", hint: "Such meme | Very wow" },
  { id: "fine", name: "This Is Fine", emoji: "🔥", hint: "Production on Friday | This is fine" },
  { id: "spongebob", name: "Mocking SpongeBob", emoji: "🧽", hint: "Just fix the bug | jUsT fIx ThE bUg" },
  { id: "slap", name: "Batman Slapping Robin", emoji: "🦇", hint: "Wait— | No excuses!" },
  { id: "astronaut", name: "Always Has Been", emoji: "👨‍🚀", hint: "Wait it's all JS? | Always has been" },
  { id: "gru", name: "Gru's Plan", emoji: "😈", hint: "Write code | Ship it | It crashes | It crashes" },
  { id: "disastergirl", name: "Disaster Girl", emoji: "😈", hint: "Me watching | The group chat explode" },
  { id: "pigeon", name: "Is This a Pigeon?", emoji: "🦋", hint: "Me | A minor bug | Is this a feature?" },
  { id: "fry", name: "Futurama Fry", emoji: "🤔", hint: "Not sure if bug | Or secret feature" },
  { id: "buzz", name: "X, X Everywhere", emoji: "🚀", hint: "Memes | Memes everywhere" },
  { id: "harold", name: "Hide the Pain Harold", emoji: "😬", hint: "When code works | On the first try" },
  { id: "rollsafe", name: "Roll Safe", emoji: "👉", hint: "Can't have bugs | If you never write code" },
  { id: "woman-cat", name: "Woman Yelling at Cat", emoji: "😾", hint: "Go to sleep! | Me at 3 AM" },
  { id: "spiderman", name: "Spider-Man Pointing", emoji: "🕷️", hint: "Frontend | Backend" },
  { id: "panik", name: "Panik Kalm Panik", emoji: "😱", hint: "Exam tomorrow | I studied | Wrong syllabus" },
  { id: "uno", name: "UNO Draw 25", emoji: "🃏", hint: "Touch grass | Me holding 25 cards" },
  { id: "kermit", name: "But That's None of My Business", emoji: "🐸", hint: "Says going to sleep | Still online at 2 AM" },
  { id: "success", name: "Success Kid", emoji: "✊", hint: "Fixed the bug | Without breaking anything" },
];

const FALLBACK_MEMES = [
  {
    title: "When the code compiles on the first try",
    subreddit: "ProgrammerHumor",
    author: "MemeBot",
    ups: 4200,
    postLink: "https://reddit.com/r/ProgrammerHumor",
    url: "https://api.memegen.link/images/harold/when_the_code_works/on_the_first_try.png",
  },
  {
    title: "Sleep schedule vs One more game",
    subreddit: "gamingmemes",
    author: "MemeBot",
    ups: 3150,
    postLink: "https://reddit.com/r/gamingmemes",
    url: "https://api.memegen.link/images/ds/sleep_at_11_pm/one_more_ranked_match.png",
  },
  {
    title: "Production on Friday evening",
    subreddit: "memes",
    author: "MemeBot",
    ups: 5890,
    postLink: "https://reddit.com/r/memes",
    url: "https://api.memegen.link/images/fine/deploying_on_friday/this_is_fine.png",
  },
];

const FALLBACK_DAD_JOKES = [
  "Why do programmers prefer dark mode? Because light attracts bugs.",
  "I told my computer I needed a break, and now it won't stop sending me Kit-Kat ads.",
  "Why did the scarecrow win an award? Because he was outstanding in his field.",
  "What do you call fake spaghetti? An impasta.",
  "Why don't skeletons fight each other? They don't have the guts.",
  "I asked my dog what's two minus two. He said nothing.",
  "Why did the gamer bring a ladder to the match? To reach the next level.",
];

const ROASTS = [
  "You're the human version of a 'Skip Ad' button that takes 15 seconds.",
  "Your Wi-Fi disconnects just to avoid carrying your gameplay.",
  "You have the reaction speed of Internet Explorer on Windows XP.",
  "Even autocorrect gave up trying to fix your decisions.",
  "You're like a software update — whenever you show up, everyone clicks 'Remind Me Later'.",
  "If laziness were an Olympic sport, you'd come in 4th so you wouldn't have to walk up the podium.",
  "Your K/D ratio looks like a phone battery at 1%.",
  "You're proof that Ctrl+Z should exist in real life.",
  "You have the aim of a stormtrooper with stick drift.",
  "Your brain has 47 tabs open, 46 are frozen, and you have no idea where the music is coming from.",
  "You're not completely useless — you can always serve as a cautionary tale.",
  "Even Dora the Explorer couldn't find who asked.",
  "Your comeback game is still buffering at 144p.",
  "You're the reason shampoo bottles have instructions on the back.",
  "If common sense were currency, you'd be checking under the couch for loose change.",
  "Your gaming chair has better posture and better stats than you.",
  "You talk like a Radiant/Global Elite and play like a tutorial NPC.",
  "Your sleep schedule looks like a random number generator.",
  "Even your shadow leaves you alone when things get dark.",
  "You're like a cloud — when you disappear, it suddenly becomes a much nicer day.",
  "Your mic quality sounds like you're calling in from inside a microwave.",
  "You couldn't carry a match even if someone handed you a lighter.",
  "You're the human equivalent of a participation trophy.",
  "Your Wi-Fi has stronger connections than your decision-making.",
  "If overthinking burned calories, you'd be an Olympic athlete by now.",
  "You bring everyone so much joy… mostly when you finally mute your mic.",
  "You're built like an early-access game with 99 unresolved bugs.",
  "Your strategy in every game is just vibes and immediate respawn.",
  "You're so slow that even a sloth would tell you to hurry up.",
  "You're the kind of person who studies for a blood test.",
  "Your battery dies faster than your motivation on a Monday morning.",
  "You have two brain cells and both are fighting for third place.",
  "You're like a Terms & Conditions page — everyone scrolls right past you.",
  "If sarcasm were a superpower, you'd still miss the point.",
  "Your favorite combo in every game is 'blame lag' into 'queue again'.",
  "You're the reason the 'Are you still watching?' prompt was invented.",
  "Your clutch percentage is strictly theoretical.",
  "Even Google Maps can't reroute your life choices.",
  "You're like a Monday morning — nobody asked for you, yet here you are.",
  "Your typing speed is fast, too bad your thoughts are still loading.",
  "You're the NPC who gets stuck walking into a closed door.",
  "If excuses were XP, you'd have hit max prestige last season.",
  "You have main-character confidence with background-extra stats.",
  "Your phone screen time is higher than your credit score.",
  "You're the kind of player who flashes their own teammates and calls it a 'tactical reset'.",
  "Even Siri sighs before answering you.",
  "You're like a broken pencil — completely pointless.",
  "Your alarm clock deserves hazard pay for dealing with you every morning.",
  "You're proof that evolution occasionally hits 'pause'.",
  "Your playlist is so chaotic even Spotify Shuffle is confused.",
  "You're like an unskippable tutorial — loud, long, and nobody is paying attention.",
  "Your rank dropped so hard geologists want to study the crater.",
  "You're the human version of typing 'haha' with a completely straight face.",
  "If silence is golden, you're actively filing for bankruptcy.",
  "Your ping isn't the problem — your reflexes are just on dial-up.",
  "You're like a free trial that nobody remembers to renew.",
  "You could trip over a wireless controller.",
  "Your confidence is inspiring, especially considering the lack of evidence supporting it.",
  "You're the kind of person who says '5 minutes' and hasn't even stood up yet.",
  "Even your autocorrect puts a question mark after your sentences.",
  "Your gameplay looks like someone handed the controller to their little cousin.",
  "You're like a pop-up ad — unexpected and immediately closed.",
  "If bad takes were a sport, you'd have your jersey retired in the rafters.",
  "You're so predictable even a Magic 8-Ball gets bored answering you.",
  "Your best highlight clip is still you disconnecting before the round started.",
  "You're the reason group projects give people trust issues.",
  "Your cooking skills could make a fire alarm go on strike.",
  "You're like a 1% download stuck at 99% for three hours.",
  "Even ChatGPT needs a break after trying to follow your logic.",
  "You're the only person who can lose an argument to an echo.",
  "Your aim draws a perfect outline around every single opponent.",
  "You're like an expired coupon — full of big promises and zero value.",
  "Your sense of direction could get you lost in a hallway with one door.",
  "You're the human equivalent of stepping on a Lego at 3 AM.",
  "Your favorite exercise is jumping to conclusions.",
  "You're like a Discord ping at 4 AM — nobody is happy to see it.",
  "Your excuses have better lore than most RPGs.",
  "You're proof that confidence and accuracy do not have to be related.",
  "Your luck is so bad that if it rained soup, you'd show up with a fork.",
  "You're the teammate who yells 'HE'S ONE HP!' after doing 12 damage.",
  "Your attention span is shorter than a TikTok transition.",
  "You're like Wi-Fi at an airport — technically there, practically unusable.",
  "If procrastination paid hourly, you'd already be retired on a yacht.",
  "You're the kind of legend they put in patch notes under 'Known Issues'.",
];

const COMPLIMENTS = [
  "You're the teammate everyone hopes they get queued with!",
  "Your vibe literally carries the whole Discord server.",
  "You're sharper than a fresh compile with zero warnings.",
  "If good energy were XP, you'd already be max level.",
  "You make every voice channel 10x more fun just by joining.",
  "Certified W human — 10/10 would duo queue with again.",
];

async function fetchJson(url, headers = {}, timeoutMs = 9000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "RainfallMemeBot/2.0 (Discord Bot)",
        Accept: "application/json",
        ...headers,
      },
      signal: controller.signal,
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } catch (err) {
    return { ok: false, status: 0, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

function sanitizeSubreddit(raw) {
  return String(raw || "")
    .replace(/^r\//i, "")
    .replace(/[^a-zA-Z0-9_]/g, "")
    .slice(0, 32);
}

function pickSubreddit(categoryOrSub) {
  const q = String(categoryOrSub || "random").toLowerCase().trim();
  if (MEME_CATEGORIES[q]) {
    const cat = MEME_CATEGORIES[q];
    const sub = cat.subs[Math.floor(Math.random() * cat.subs.length)];
    return { categoryKey: q, sub, color: cat.color, emoji: cat.emoji, label: cat.label };
  }
  // Check aliases
  const aliases = {
    game: "gaming",
    games: "gaming",
    dev: "coding",
    code: "coding",
    programming: "coding",
    indian: "desi",
    india: "desi",
    cat: "animals",
    cats: "animals",
    dog: "animals",
    dogs: "animals",
    dank: "random",
    funny: "random",
  };
  if (aliases[q]) {
    const k = aliases[q];
    const cat = MEME_CATEGORIES[k];
    const sub = cat.subs[Math.floor(Math.random() * cat.subs.length)];
    return { categoryKey: k, sub, color: cat.color, emoji: cat.emoji, label: cat.label };
  }
  const cleanSub = sanitizeSubreddit(q);
  if (cleanSub.length >= 2) {
    return { categoryKey: cleanSub, sub: cleanSub, color: 0xf59e0b, emoji: "🔥", label: `r/${cleanSub}` };
  }
  const def = MEME_CATEGORIES.random;
  return {
    categoryKey: "random",
    sub: def.subs[Math.floor(Math.random() * def.subs.length)],
    color: def.color,
    emoji: def.emoji,
    label: def.label,
  };
}

/**
 * Fetches a clean SFW meme from meme-api.com with Reddit JSON fallback and built-in fallback.
 */
async function fetchLiveMeme(categoryOrSub = "random") {
  const pick = pickSubreddit(categoryOrSub);

  // 1) Try meme-api.com (fast, zero-key, pre-parsed Reddit memes)
  const r1 = await fetchJson(`https://meme-api.com/gimme/${encodeURIComponent(pick.sub)}/5`);
  if (r1.ok && r1.data) {
    const list = Array.isArray(r1.data.memes) ? r1.data.memes : [r1.data];
    const valid = list.filter(
      (m) => m && !m.nsfw && !m.spoiler && m.url && /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(m.url),
    );
    if (valid.length > 0) {
      const m = valid[Math.floor(Math.random() * valid.length)];
      return {
        title: String(m.title || "Fresh Meme").slice(0, 240),
        url: m.url,
        postLink: m.postLink || `https://reddit.com/r/${m.subreddit || pick.sub}`,
        subreddit: m.subreddit || pick.sub,
        author: m.author || "redditor",
        ups: Number(m.ups || 0),
        categoryKey: pick.categoryKey,
        color: pick.color,
        emoji: pick.emoji,
        source: "meme-api.com",
      };
    }
  }

  // 2) Fallback: Reddit public JSON endpoint
  const r2 = await fetchJson(`https://www.reddit.com/r/${encodeURIComponent(pick.sub)}/hot.json?limit=35`);
  if (r2.ok && r2.data?.data?.children) {
    const posts = r2.data.data.children
      .map((c) => c.data)
      .filter(
        (p) =>
          p &&
          !p.over_18 &&
          !p.spoiler &&
          !p.stickied &&
          p.url &&
          /\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i.test(p.url),
      );
    if (posts.length > 0) {
      const p = posts[Math.floor(Math.random() * posts.length)];
      return {
        title: String(p.title || "Fresh Meme").slice(0, 240),
        url: p.url,
        postLink: `https://reddit.com${p.permalink}`,
        subreddit: p.subreddit || pick.sub,
        author: p.author || "redditor",
        ups: Number(p.ups || 0),
        categoryKey: pick.categoryKey,
        color: pick.color,
        emoji: pick.emoji,
        source: "reddit",
      };
    }
  }

  // 3) Graceful offline/rate-limit fallback
  const fb = FALLBACK_MEMES[Math.floor(Math.random() * FALLBACK_MEMES.length)];
  return {
    ...fb,
    categoryKey: pick.categoryKey,
    color: pick.color,
    emoji: pick.emoji,
    source: "fallback",
  };
}

/**
 * Encodes text for api.memegen.link URL format.
 */
function encodeMemegenSegment(text) {
  const s = String(text || "").trim();
  if (!s) return "_";
  return encodeURIComponent(
    s
      .replace(/_/g, "__")
      .replace(/-/g, "--")
      .replace(/\s+/g, "_")
      .replace(/\?/g, "~q")
      .replace(/&/g, "~a")
      .replace(/%/g, "~p")
      .replace(/#/g, "~h")
      .replace(/\//g, "~s")
      .replace(/\\/g, "~b")
      .replace(/</g, "~l")
      .replace(/>/g, "~g")
      .replace(/"/g, "''"),
  );
}

function buildMemegenUrl(templateId, lines = [], backgroundUrl = null) {
  const safeLines = (lines.length ? lines : ["_"]).map((l) => encodeMemegenSegment(l)).join("/");
  if (backgroundUrl) {
    return `https://api.memegen.link/images/custom/${safeLines}.png?background=${encodeURIComponent(backgroundUrl)}`;
  }
  const tpl = String(templateId || "drake").toLowerCase().replace(/[^a-z0-9_-]/g, "");
  return `https://api.memegen.link/images/${tpl}/${safeLines}.png`;
}

async function fetchDadJoke() {
  const res = await fetchJson("https://icanhazdadjoke.com/", { Accept: "application/json" });
  if (res.ok && res.data?.joke) {
    return res.data.joke;
  }
  return FALLBACK_DAD_JOKES[Math.floor(Math.random() * FALLBACK_DAD_JOKES.length)];
}

function initMemeModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null, dmOnly = false }) {
  const dbPath = path.join(dataDir, "memes.sqlite");
  const mdb = openSafeDatabase(dbPath, { label: "MemeBot" });

  mdb.exec(`
    CREATE TABLE IF NOT EXISTS meme_favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id TEXT NOT NULL,
      title TEXT NOT NULL,
      image_url TEXT NOT NULL,
      subreddit TEXT NOT NULL DEFAULT 'memes',
      post_link TEXT NOT NULL DEFAULT '',
      saved_at TEXT NOT NULL,
      UNIQUE(user_id, image_url)
    );
    CREATE TABLE IF NOT EXISTS meme_scores (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      memes_posted INTEGER NOT NULL DEFAULT 0,
      memes_created INTEGER NOT NULL DEFAULT 0,
      upvotes_received INTEGER NOT NULL DEFAULT 0,
      battles_won INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS automeme_config (
      guild_id TEXT PRIMARY KEY,
      channel_id TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'random',
      interval_mins INTEGER NOT NULL DEFAULT 60,
      last_sent_at INTEGER NOT NULL DEFAULT 0,
      enabled INTEGER NOT NULL DEFAULT 1
    );
  `);

  // Active in-memory upvote trackers & battles (memory-bounded for 24/7 stability)
  const memeMsgMeta = new BoundedMap(400, 6 * 60 * 60 * 1000);
  const activeBattles = new BoundedMap(100, 10 * 60 * 1000);
  const recentRoasts = new BoundedMap(100, 6 * 60 * 60 * 1000);

  function bumpScore(guildId, userId, col, delta = 1) {
    if (!guildId || !userId) return;
    const allowed = new Set(["memes_posted", "memes_created", "upvotes_received", "battles_won"]);
    if (!allowed.has(col)) return;
    mdb
      .prepare(
        `INSERT INTO meme_scores (guild_id, user_id, ${col}) VALUES (?, ?, ?)
         ON CONFLICT(guild_id, user_id) DO UPDATE SET ${col} = ${col} + ?`,
      )
      .run(String(guildId), String(userId), delta, delta);
  }

  function saveFavorite(userId, meme) {
    try {
      const info = mdb
        .prepare(
          `INSERT OR IGNORE INTO meme_favorites (user_id, title, image_url, subreddit, post_link, saved_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
        )
        .run(
          String(userId),
          String(meme.title || "Saved Meme").slice(0, 200),
          String(meme.url),
          String(meme.subreddit || "memes"),
          String(meme.postLink || ""),
          new Date().toISOString(),
        );
      return info.changes > 0;
    } catch {
      return false;
    }
  }

  function getFavorites(userId, limit = 15) {
    return mdb
      .prepare("SELECT * FROM meme_favorites WHERE user_id = ? ORDER BY id DESC LIMIT ?")
      .all(String(userId), limit);
  }

  function removeFavorite(userId, favId) {
    return mdb
      .prepare("DELETE FROM meme_favorites WHERE user_id = ? AND id = ?")
      .run(String(userId), Number(favId)).changes;
  }

  function setAutoMeme(guildId, channelId, intervalMins = 60, category = "random") {
    const safeInterval = Math.max(5, Math.min(1440, Number(intervalMins) || 60));
    mdb
      .prepare(
        `INSERT INTO automeme_config (guild_id, channel_id, category, interval_mins, last_sent_at, enabled)
         VALUES (?, ?, ?, ?, 0, 1)
         ON CONFLICT(guild_id) DO UPDATE SET
           channel_id = excluded.channel_id,
           category = excluded.category,
           interval_mins = excluded.interval_mins,
           enabled = 1`,
      )
      .run(String(guildId), String(channelId), String(category || "random"), safeInterval);
    return safeInterval;
  }

  function disableAutoMeme(guildId) {
    return mdb.prepare("UPDATE automeme_config SET enabled = 0 WHERE guild_id = ?").run(String(guildId)).changes;
  }

  function getAutoMeme(guildId) {
    return mdb.prepare("SELECT * FROM automeme_config WHERE guild_id = ?").get(String(guildId));
  }

  function buildMemeEmbed(meme, requesterTag = null, localUpvotes = 0) {
    const embed = new EmbedBuilder()
      .setColor(meme.color || 0xf59e0b)
      .setTitle(`${meme.emoji || "😂"} ${meme.title}`)
      .setImage(meme.url)
      .setFooter({
        text: `r/${meme.subreddit} • 👍 ${meme.ups.toLocaleString()} Reddit • ❤️ ${localUpvotes} Server${requesterTag ? ` • ${requesterTag}` : ""}`,
      })
      .setTimestamp();
    if (meme.postLink && /^https?:\/\//i.test(meme.postLink)) {
      embed.setURL(meme.postLink);
    }
    return embed;
  }

  function buildMemeButtons(categoryKey, localUpvotes = 0) {
    const safeCat = String(categoryKey || "random").slice(0, 24);
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`meme_next_${safeCat}`)
        .setLabel("Next Meme")
        .setEmoji("🔄")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`meme_upvote`)
        .setLabel(`Upvote (${localUpvotes})`)
        .setEmoji("❤️")
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`meme_fav`)
        .setLabel("Save")
        .setEmoji("⭐")
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`meme_randcat`)
        .setLabel("Surprise Me")
        .setEmoji("🎲")
        .setStyle(ButtonStyle.Secondary),
    );
  }

  function buildTemplatePicker() {
    const menu = new StringSelectMenuBuilder()
      .setCustomId("mememaker_select")
      .setPlaceholder("🎨 Choose a meme template to customize...")
      .addOptions(
        MEME_TEMPLATES.slice(0, 24).map((t) => ({
          label: t.name,
          description: `Example: ${t.hint}`.slice(0, 95),
          value: t.id,
          emoji: t.emoji,
        })),
      );
    return new ActionRowBuilder().addComponents(menu);
  }

  async function canManageAutoMeme(message) {
    if (typeof isAdmin === "function") {
      if (isAdmin(message.member, message.author.id)) return true;
    }
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can configure Auto-Memes.");
    return false;
  }

  // ── Auto-Meme Background Scheduler (ticks on startup + every 60 seconds) ──
  async function runAutoMemeTick() {
    if (!client.isReady()) return;
    const now = Date.now();
    let rows = [];
    try {
      rows = mdb.prepare("SELECT * FROM automeme_config WHERE enabled = 1").all();
    } catch {
      return;
    }
    for (const row of rows) {
      const intervalMs = Math.max(5, row.interval_mins) * 60 * 1000;
      if (now - (row.last_sent_at || 0) < intervalMs) continue;
      try {
        const channel = await client.channels.fetch(row.channel_id).catch(() => null);
        if (!channel || !channel.isTextBased()) continue;
        const meme = await fetchLiveMeme(row.category);
        const sent = await channel.send({
          embeds: [buildMemeEmbed(meme, `Auto-Meme (${row.category})`, 0)],
          components: [buildMemeButtons(meme.categoryKey, 0)],
        });
        memeMsgMeta.set(sent.id, { meme, authorId: client.user.id, guildId: row.guild_id, voters: new Set() });
        mdb.prepare("UPDATE automeme_config SET last_sent_at = ? WHERE guild_id = ?").run(now, row.guild_id);
      } catch {
        // Ignore missing channel / permissions on individual guilds
      }
    }
  }
  let autoMemeTimer = null;
  if (!dmOnly) {
    setTimeout(runAutoMemeTick, 15 * 1000).unref?.();
    autoMemeTimer = setInterval(runAutoMemeTick, 60 * 1000);
    if (typeof autoMemeTimer.unref === "function") autoMemeTimer.unref();
  }

  // ── Message Commands ─────────────────────────────────────────────────────
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    if (dmOnly && message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = args[0].toLowerCase();

    const handledCmds = new Set([
      "meme",
      "memes",
      "memecats",
      "mememaker",
      "makememe",
      "memetemplates",
      "caption",
      "memebattle",
      "mbattle",
      "memefavs",
      "memelb",
      "automeme",
      "dadjoke",
      "joke",
      "roast",
      "compliment",
    ]);
    if (!handledCmds.has(cmd)) return;

    const isDM = !message.guild;
    const scopeGuildId = message.guild?.id || "dm";

    if (isDM && ["automeme", "memebattle", "mbattle"].includes(cmd)) {
      return message.reply(`ℹ️ \`${prefix}${cmd}\` works inside servers! In DMs you can use \`${prefix}meme\`, \`${prefix}mememaker\`, \`${prefix}makememe\`, \`${prefix}caption\`, \`${prefix}memefavs\`, \`${prefix}roast\`, \`${prefix}joke\`, and \`${prefix}compliment\`.`);
    }

    if (!isDM) {
      if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
      if (cmd !== "automeme") {
        message = await channelRouter.prepareFeatureMessage(message, "memes");
        if (!message) return;
      }
    }

    // 1) %meme [category|subreddit]
    if (cmd === "meme" || cmd === "memes") {
      const catArg = args[1] || "random";
      const loading = await message.reply("🔄 Fetching a fresh meme...");
      const meme = await fetchLiveMeme(catArg);
      bumpScore(scopeGuildId, message.author.id, "memes_posted", 1);
      const embed = buildMemeEmbed(meme, `Requested by ${message.author.username}`, 0);
      const edited = await safeEdit(loading, {
        content: "",
        embeds: [embed],
        components: [buildMemeButtons(meme.categoryKey, 0)],
      });
      if (edited) {
        memeMsgMeta.set(edited.id, {
          meme,
          authorId: message.author.id,
          guildId: scopeGuildId,
          voters: new Set(),
        });
      }
      return;
    }

    // 2) %memecats — List categories
    if (cmd === "memecats") {
      const lines = Object.entries(MEME_CATEGORIES).map(
        ([k, v]) => `${v.emoji} **\`${prefix}meme ${k}\`** — ${v.label} *(r/${v.subs.join(", r/")})*`,
      );
      const embed = new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle("😂 Meme Categories & Subreddits")
        .setDescription(
          `${lines.join("\n")}\n\n💡 You can also pass **any SFW subreddit**, e.g. \`${prefix}meme ProgrammerHumor\`!`,
        );
      return message.reply({ embeds: [embed] });
    }

    // 3) %mememaker — Interactive Meme Generator Dropdown + Modal
    if (cmd === "mememaker") {
      const embed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle("🎨 Interactive Meme Generator")
        .setDescription(
          "Pick any classic meme template from the dropdown below — a popup will open for your **Top Text** & **Bottom Text**!\n\n" +
            `⚡ **Quick 1-Line Mode:** \`${prefix}makememe drake Studying | Playing Games\`\n` +
            `🖼️ **Caption Any Avatar / Image:** \`${prefix}caption @User Top text | Bottom text\``,
        )
        .setFooter({ text: `${MEME_TEMPLATES.length} built-in templates • Zero watermarks` });
      return message.reply({ embeds: [embed], components: [buildTemplatePicker()] });
    }

    // 4) %memetemplates — List template IDs
    if (cmd === "memetemplates") {
      const list = MEME_TEMPLATES.map((t) => `${t.emoji} \`${t.id}\` — ${t.name}`).join("\n");
      const embed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle("🧩 Available Meme Generator Templates")
        .setDescription(`${list}\n\nUse: \`${prefix}makememe <id> Top Text | Bottom Text\``);
      return message.reply({ embeds: [embed] });
    }

    // 5) %makememe <template> <top> | <bottom>
    if (cmd === "makememe") {
      const templateId = (args[1] || "").toLowerCase();
      const rest = raw.slice(args[0].length).trim().slice(templateId.length).trim();
      if (!templateId || !rest) {
        return message.reply(
          `🎨 **Usage:** \`${prefix}makememe <template> Top Text | Bottom Text\`\n` +
            `Example: \`${prefix}makememe drake Writing Tests | Shipping to Prod\`\n` +
            `Use \`${prefix}memetemplates\` to see all templates or \`${prefix}mememaker\` for the dropdown!`,
        );
      }
      const lines = rest.split("|").map((s) => s.trim());
      const url = buildMemegenUrl(templateId, lines);
      bumpScore(scopeGuildId, message.author.id, "memes_created", 1);

      const tplMeta = MEME_TEMPLATES.find((t) => t.id === templateId);
      const memeObj = {
        title: tplMeta ? `${tplMeta.name} by ${message.author.username}` : `Custom Meme by ${message.author.username}`,
        url,
        subreddit: "custom-meme",
        postLink: url,
        ups: 1,
        color: 0x8b5cf6,
        emoji: tplMeta?.emoji || "🎨",
      };
      const embed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle(`${memeObj.emoji} ${memeObj.title}`)
        .setImage(url)
        .setFooter({ text: `Template: ${templateId} • Created by ${message.author.tag}` })
        .setTimestamp();
      const sent = await message.reply({
        embeds: [embed],
        components: [
          new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId("meme_upvote").setLabel("Upvote (0)").setEmoji("❤️").setStyle(ButtonStyle.Success),
            new ButtonBuilder().setCustomId("meme_fav").setLabel("Save").setEmoji("⭐").setStyle(ButtonStyle.Secondary),
          ),
        ],
      });
      memeMsgMeta.set(sent.id, { meme: memeObj, authorId: message.author.id, guildId: scopeGuildId, voters: new Set() });
      return;
    }

    // 6) %caption [@user] <top> | <bottom> (or attach an image!)
    if (cmd === "caption") {
      const mentioned = message.mentions.users.first();
      const attachedImg = message.attachments.find((a) => a.contentType?.startsWith("image/"));
      let bgUrl = attachedImg?.url || null;
      let textPart = raw.slice(args[0].length).trim();

      if (mentioned) {
        bgUrl = bgUrl || mentioned.displayAvatarURL({ extension: "png", size: 512, forceStatic: true });
        textPart = textPart.replace(new RegExp(`<@!?${mentioned.id}>`, "g"), "").trim();
      }
      if (!bgUrl) {
        bgUrl = message.author.displayAvatarURL({ extension: "png", size: 512, forceStatic: true });
      }
      if (!textPart) {
        return message.reply(
          `🖼️ **Usage:** \`${prefix}caption [@user] Top Text | Bottom Text\` (or attach an image!)\n` +
            `Example: \`${prefix}caption @Friend When the Wi-Fi drops | During ranked\``,
        );
      }

      const lines = textPart.split("|").map((s) => s.trim());
      const url = buildMemegenUrl("custom", lines, bgUrl);
      bumpScore(scopeGuildId, message.author.id, "memes_created", 1);

      const embed = new EmbedBuilder()
        .setColor(0xec4899)
        .setTitle(`🖼️ Captioned by ${message.author.username}`)
        .setImage(url)
        .setFooter({ text: "Custom Meme Caption" })
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    // 7) %memebattle [category] — Live 45s Meme vs Meme Voting Arena
    if (cmd === "memebattle" || cmd === "mbattle") {
      const catArg = args[1] && !args[1].startsWith("<@") ? args[1] : "random";
      const loading = await message.reply("⚔️ Setting up a **Meme Battle**... fetching 2 challengers!");
      const [memeA, memeB] = await Promise.all([fetchLiveMeme(catArg), fetchLiveMeme(catArg)]);

      const embedA = new EmbedBuilder()
        .setColor(0x3b82f6)
        .setTitle(`🅰️ Contender A: ${memeA.title}`)
        .setImage(memeA.url)
        .setFooter({ text: `r/${memeA.subreddit} • Vote below!` });

      const embedB = new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle(`🅱️ Contender B: ${memeB.title}`)
        .setImage(memeB.url)
        .setFooter({ text: `r/${memeB.subreddit} • Voting closes in 45 seconds!` });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("mbattle_A").setLabel("Vote Meme A (0)").setEmoji("🅰️").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("mbattle_B").setLabel("Vote Meme B (0)").setEmoji("🅱️").setStyle(ButtonStyle.Danger),
      );

      const sent = await safeEdit(loading, {
        content: `⚔️ **MEME BATTLE ARENA!** Started by ${message.author} — Vote for the funnier meme in **45 seconds**!`,
        embeds: [embedA, embedB],
        components: [row],
      });
      if (!sent) return;

      const battleState = {
        guildId: message.guild.id,
        starterId: message.author.id,
        memeA,
        memeB,
        votesA: new Set(),
        votesB: new Set(),
      };
      activeBattles.set(sent.id, battleState);

      setTimeout(async () => {
        const b = activeBattles.get(sent.id);
        if (!b) return;
        activeBattles.delete(sent.id);
        const aCount = b.votesA.size;
        const bCount = b.votesB.size;
        let resultLine = `🤝 **IT'S A TIE!** (${aCount} vs ${bCount})`;
        if (aCount > bCount) {
          resultLine = `🏆 **MEME A WINS!** (${aCount} vs ${bCount}) — *${b.memeA.title}*`;
          bumpScore(b.guildId, b.starterId, "battles_won", 1);
        } else if (bCount > aCount) {
          resultLine = `🏆 **MEME B WINS!** (${bCount} vs ${aCount}) — *${b.memeB.title}*`;
          bumpScore(b.guildId, b.starterId, "battles_won", 1);
        }
        const disabledRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("mbattle_done_a").setLabel(`Meme A: ${aCount}`).setEmoji("🅰️").setStyle(ButtonStyle.Secondary).setDisabled(true),
          new ButtonBuilder().setCustomId("mbattle_done_b").setLabel(`Meme B: ${bCount}`).setEmoji("🅱️").setStyle(ButtonStyle.Secondary).setDisabled(true),
        );
        try {
          await sent.edit({ content: `⚔️ **MEME BATTLE ENDED!**\n${resultLine}`, components: [disabledRow] });
        } catch { }
      }, 45 * 1000).unref();
      return;
    }

    // 8) %memefavs [delete <id>]
    if (cmd === "memefavs") {
      if (args[1]?.toLowerCase() === "delete" && args[2]) {
        const removed = removeFavorite(message.author.id, args[2]);
        return message.reply(removed ? `🗑️ Removed favorite meme **#${args[2]}**.` : "❌ Favorite ID not found.");
      }
      const favs = getFavorites(message.author.id, 10);
      if (!favs.length) {
        return message.reply(`⭐ Your Meme Vault is empty! Click **⭐ Save** on any \`${prefix}meme\` to save it here.`);
      }
      const lines = favs.map((f) => `**#${f.id}** · [${f.title.slice(0, 60)}](${f.image_url}) *(r/${f.subreddit})*`);
      const embed = new EmbedBuilder()
        .setColor(0xfbbf24)
        .setTitle(`⭐ ${message.author.username}'s Saved Meme Vault (${favs.length})`)
        .setDescription(lines.join("\n"))
        .setImage(favs[0].image_url)
        .setFooter({ text: `Remove one: ${prefix}memefavs delete <id>` });
      return message.reply({ embeds: [embed] });
    }

    // 9) %memelb — Server / DM Meme Leaderboard
    if (cmd === "memelb") {
      const rows = mdb
        .prepare(
          `SELECT *, (memes_posted + memes_created * 2 + upvotes_received * 3 + battles_won * 5) AS score
           FROM meme_scores WHERE guild_id = ? ORDER BY score DESC LIMIT 10`,
        )
        .all(scopeGuildId);
      if (!rows.length) {
        return message.reply(`🏆 No meme stats yet! Use \`${prefix}meme\` or \`${prefix}makememe\` to claim #1!`);
      }
      const medals = ["🥇", "🥈", "🥉"];
      const desc = rows
        .map(
          (r, i) =>
            `${medals[i] || `**#${i + 1}**`} <@${r.user_id}> — **${r.score} pts** *(😂 ${r.memes_posted} · 🎨 ${r.memes_created} · ❤️ ${r.upvotes_received})*`,
        )
        .join("\n");
      const embed = new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle(`🏆 ${message.guild ? message.guild.name : "DM"} — Meme Lord Leaderboard`)
        .setDescription(desc)
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    // 10) %automeme <set #channel [mins] [category] | off | status | now>
    if (cmd === "automeme") {
      if (!(await canManageAutoMeme(message))) return;
      const sub = (args[1] || "status").toLowerCase();

      if (sub === "set" || sub === "setup") {
        const isForce = args.some((a) => /^(force|--force|update|reset)$/i.test(a));
        const existing = getAutoMeme(message.guild.id);
        const existingChValid = existing?.enabled && existing?.channel_id && message.guild.channels.cache.has(existing.channel_id);
        if (existingChValid && !isForce) {
          return message.reply(
            `✅ **Auto-Meme is already set up!** (Persists automatically across restarts)\n` +
              `📺 Channel: <#${existing.channel_id}>\n` +
              `⏱️ Interval: Every **${existing.interval_mins} min**\n` +
              `😂 Category: **${existing.category}**\n` +
              `*(No need to set it up again! Add \`force\` to overwrite: \`${prefix}automeme set #channel 30 random force\`, or \`${prefix}automeme off\` to disable.)*`,
          );
        }
        const ch = message.mentions.channels.first() || message.channel;
        const cleanArgs = args.slice(2).filter((a) => !/^(force|--force|update|reset)$/i.test(a) && !/^<#\d+>$/.test(a));
        const mins = parseInt(cleanArgs[0], 10) || 60;
        const cat = cleanArgs[1] || "random";
        const savedMins = setAutoMeme(message.guild.id, ch.id, mins, cat);
        return message.reply(
          `✅ **Auto-Meme Enabled!**\n📺 Channel: ${ch}\n⏱️ Interval: Every **${savedMins} min**\n😂 Category: **${cat}**\n*(Saved permanently — survives PM2 restarts! Run \`${prefix}automeme now\` to test a drop immediately.)*`,
        );
      }
      if (sub === "off" || sub === "disable") {
        disableAutoMeme(message.guild.id);
        return message.reply("🛑 Auto-Meme scheduler disabled for this server.");
      }
      if (sub === "now") {
        const cfg = getAutoMeme(message.guild.id);
        const targetCh = cfg ? await client.channels.fetch(cfg.channel_id).catch(() => message.channel) : message.channel;
        const cat = cfg?.category || "random";
        const meme = await fetchLiveMeme(cat);
        const sent = await targetCh.send({
          embeds: [buildMemeEmbed(meme, `Auto-Meme Drop (${cat})`, 0)],
          components: [buildMemeButtons(meme.categoryKey, 0)],
        });
        memeMsgMeta.set(sent.id, { meme, authorId: message.author.id, guildId: message.guild.id, voters: new Set() });
        if (targetCh.id !== message.channel.id) {
          return message.reply(`✅ Dropped a fresh **${cat}** meme in ${targetCh}!`);
        }
        return;
      }
      const cfg = getAutoMeme(message.guild.id);
      if (!cfg || !cfg.enabled) {
        return message.reply(
          `ℹ️ Auto-Meme is currently **OFF**.\nEnable it with: \`${prefix}automeme set #memes 60 random\``,
        );
      }
      return message.reply(
        `📊 **Auto-Meme Status:** **ON**\n📺 Channel: <#${cfg.channel_id}>\n⏱️ Every **${cfg.interval_mins} min**\n😂 Category: **${cfg.category}**`,
      );
    }

    // 11) %dadjoke / %joke
    if (cmd === "dadjoke" || cmd === "joke") {
      const joke = await fetchDadJoke();
      const embed = new EmbedBuilder().setColor(0x22c55e).setTitle("🤣 Dad Joke").setDescription(joke);
      return message.reply({ embeds: [embed] });
    }

    // 12) %roast [@user]
    if (cmd === "roast") {
      const target = message.mentions.users.first() || message.author;
      const gKey = scopeGuildId;
      const recent = recentRoasts.get(gKey) || [];
      const recentSet = new Set(recent);
      const fresh = ROASTS.filter((r) => !recentSet.has(r));
      const pool = fresh.length > 0 ? fresh : ROASTS;
      const line = pool[Math.floor(Math.random() * pool.length)];
      recent.push(line);
      if (recent.length > 35) recent.shift();
      recentRoasts.set(gKey, recent);
      const embed = new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle("🔥 Playful Roast")
        .setDescription(`${target}, ${line}`)
        .setFooter({ text: "All in good fun!" });
      return message.reply({ embeds: [embed] });
    }

    // 13) %compliment [@user]
    if (cmd === "compliment") {
      const target = message.mentions.users.first() || message.author;
      const line = COMPLIMENTS[Math.floor(Math.random() * COMPLIMENTS.length)];
      const embed = new EmbedBuilder()
        .setColor(0xfbbf24)
        .setTitle("💛 Wholesome Boost")
        .setDescription(`${target}, ${line}`);
      return message.reply({ embeds: [embed] });
    }
  });

  // ── Interactive Buttons, Select Menus & Modals ───────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    if (dmOnly && interaction.guildId) return;
    try {
      // Meme Generator Template Dropdown -> Modal
      if (interaction.isStringSelectMenu() && interaction.customId === "mememaker_select") {
        const tplId = interaction.values[0];
        const tpl = MEME_TEMPLATES.find((t) => t.id === tplId) || { id: tplId, name: tplId, hint: "Top | Bottom" };
        const modal = new ModalBuilder()
          .setCustomId(`mememaker_modal_${tpl.id}`)
          .setTitle(`🎨 ${tpl.name}`.slice(0, 45));

        const topInput = new TextInputBuilder()
          .setCustomId("top_text")
          .setLabel("Top Text (or Line 1)")
          .setPlaceholder(tpl.hint.split("|")[0]?.trim() || "Top text...")
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(120);

        const bottomInput = new TextInputBuilder()
          .setCustomId("bottom_text")
          .setLabel("Bottom Text (optional / Line 2)")
          .setPlaceholder(tpl.hint.split("|")[1]?.trim() || "Bottom text...")
          .setStyle(TextInputStyle.Short)
          .setRequired(false)
          .setMaxLength(120);

        modal.addComponents(
          new ActionRowBuilder().addComponents(topInput),
          new ActionRowBuilder().addComponents(bottomInput),
        );
        return interaction.showModal(modal);
      }

      // Meme Generator Modal Submit
      if (interaction.isModalSubmit() && interaction.customId.startsWith("mememaker_modal_")) {
        const tplId = interaction.customId.replace("mememaker_modal_", "");
        const top = interaction.fields.getTextInputValue("top_text").trim();
        const bottom = interaction.fields.getTextInputValue("bottom_text").trim();
        const lines = bottom ? [top, bottom] : [top];
        const url = buildMemegenUrl(tplId, lines);
        const tpl = MEME_TEMPLATES.find((t) => t.id === tplId);

        if (interaction.guildId) bumpScore(interaction.guildId, interaction.user.id, "memes_created", 1);

        const memeObj = {
          title: `${tpl?.name || tplId} by ${interaction.user.username}`,
          url,
          subreddit: "custom-meme",
          postLink: url,
          ups: 1,
          color: 0x8b5cf6,
          emoji: tpl?.emoji || "🎨",
        };
        const embed = new EmbedBuilder()
          .setColor(0x8b5cf6)
          .setTitle(`${memeObj.emoji} ${memeObj.title}`)
          .setImage(url)
          .setFooter({ text: `Template: ${tplId} • Created by ${interaction.user.tag}` })
          .setTimestamp();

        const sent = await interaction.reply({
          embeds: [embed],
          components: [
            new ActionRowBuilder().addComponents(
              new ButtonBuilder().setCustomId("meme_upvote").setLabel("Upvote (0)").setEmoji("❤️").setStyle(ButtonStyle.Success),
              new ButtonBuilder().setCustomId("meme_fav").setLabel("Save").setEmoji("⭐").setStyle(ButtonStyle.Secondary),
            ),
          ],
          fetchReply: true,
        });
        memeMsgMeta.set(sent.id, {
          meme: memeObj,
          authorId: interaction.user.id,
          guildId: interaction.guildId,
          voters: new Set(),
        });
        return;
      }

      if (!interaction.isButton()) return;

      // Next Meme / Surprise Category buttons
      if (interaction.customId.startsWith("meme_next_") || interaction.customId === "meme_randcat") {
        await interaction.deferUpdate();
        const catKeys = Object.keys(MEME_CATEGORIES);
        const targetCat =
          interaction.customId === "meme_randcat"
            ? catKeys[Math.floor(Math.random() * catKeys.length)]
            : interaction.customId.replace("meme_next_", "");
        const meme = await fetchLiveMeme(targetCat);
        if (interaction.guildId) bumpScore(interaction.guildId, interaction.user.id, "memes_posted", 1);

        const embed = buildMemeEmbed(meme, `Refreshed by ${interaction.user.username}`, 0);
        await interaction.editReply({
          embeds: [embed],
          components: [buildMemeButtons(meme.categoryKey, 0)],
        });
        memeMsgMeta.set(interaction.message.id, {
          meme,
          authorId: interaction.user.id,
          guildId: interaction.guildId,
          voters: new Set(),
        });
        return;
      }

      // Upvote button
      if (interaction.customId === "meme_upvote") {
        const meta = memeMsgMeta.get(interaction.message.id);
        if (!meta) {
          return interaction.reply({ content: "ℹ️ This meme's live session expired — fetch a fresh one with `%meme`!", ephemeral: true });
        }
        if (meta.voters.has(interaction.user.id)) {
          meta.voters.delete(interaction.user.id);
        } else {
          meta.voters.add(interaction.user.id);
          if (meta.guildId && meta.authorId) bumpScore(meta.guildId, meta.authorId, "upvotes_received", 1);
        }
        const count = meta.voters.size;
        const embed = buildMemeEmbed(meta.meme, null, count);
        const isCustom = meta.meme.subreddit === "custom-meme";
        const row = isCustom
          ? new ActionRowBuilder().addComponents(
              new ButtonBuilder().setCustomId("meme_upvote").setLabel(`Upvote (${count})`).setEmoji("❤️").setStyle(ButtonStyle.Success),
              new ButtonBuilder().setCustomId("meme_fav").setLabel("Save").setEmoji("⭐").setStyle(ButtonStyle.Secondary),
            )
          : buildMemeButtons(meta.meme.categoryKey, count);
        return interaction.update({ embeds: [embed], components: [row] });
      }

      // Save to Favorites Vault button
      if (interaction.customId === "meme_fav") {
        const meta = memeMsgMeta.get(interaction.message.id);
        const imgUrl = meta?.meme?.url || interaction.message.embeds?.[0]?.image?.url;
        const title = meta?.meme?.title || interaction.message.embeds?.[0]?.title || "Saved Meme";
        if (!imgUrl) {
          return interaction.reply({ content: "❌ Could not find an image to save.", ephemeral: true });
        }
        const inserted = saveFavorite(interaction.user.id, {
          title,
          url: imgUrl,
          subreddit: meta?.meme?.subreddit || "memes",
          postLink: meta?.meme?.postLink || imgUrl,
        });
        return interaction.reply({
          content: inserted
            ? `⭐ Saved to your Meme Vault! View anytime with \`${prefix}memefavs\`.`
            : `ℹ️ This meme is already in your Meme Vault (\`${prefix}memefavs\`).`,
          ephemeral: true,
        });
      }

      // Meme Battle Vote buttons
      if (interaction.customId === "mbattle_A" || interaction.customId === "mbattle_B") {
        const battle = activeBattles.get(interaction.message.id);
        if (!battle) {
          return interaction.reply({ content: "⏱️ This Meme Battle has already ended!", ephemeral: true });
        }
        if (interaction.customId === "mbattle_A") {
          battle.votesB.delete(interaction.user.id);
          battle.votesA.add(interaction.user.id);
        } else {
          battle.votesA.delete(interaction.user.id);
          battle.votesB.add(interaction.user.id);
        }
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("mbattle_A").setLabel(`Vote Meme A (${battle.votesA.size})`).setEmoji("🅰️").setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId("mbattle_B").setLabel(`Vote Meme B (${battle.votesB.size})`).setEmoji("🅱️").setStyle(ButtonStyle.Danger),
        );
        return interaction.update({ components: [row] });
      }
    } catch (err) {
      console.error("[MemeBot] Interaction error:", err.message);
    }
  });

  function shutdown() {
    if (autoMemeTimer) clearInterval(autoMemeTimer);
    try {
      mdb.close();
    } catch { }
  }

  return {
    db: mdb,
    MEME_CATEGORIES,
    MEME_TEMPLATES,
    fetchLiveMeme,
    buildMemegenUrl,
    fetchDadJoke,
    saveFavorite,
    getFavorites,
    removeFavorite,
    setAutoMeme,
    disableAutoMeme,
    getAutoMeme,
    shutdown,
  };
}

module.exports = {
  MEME_CATEGORIES,
  MEME_TEMPLATES,
  fetchLiveMeme,
  buildMemegenUrl,
  fetchDadJoke,
  initMemeModule,
};

// ============================================================================
// STANDALONE RUNNER (`node modules/memes.js`)
// ============================================================================
if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.MEME_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) {
    console.error("❌ Set DISCORD_TOKEN or MEME_BOT_TOKEN in .env to run Meme Bot standalone.");
    process.exit(1);
  }
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });
  const mod = initMemeModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => {
    console.log(`😂 Standalone JS Meme Bot online as ${c.user.tag} (${c.guilds.cache.size} servers)`);
  });
  process.on("SIGINT", () => {
    mod.shutdown();
    process.exit(0);
  });
  client.login(token);
}
