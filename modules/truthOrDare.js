// ============================================================================
// TRUTH OR DARE BOT MODULE — Truth, Dare, Would You Rather, Never Have I Ever,
// Paranoia (Coin Flip Reveal), Multiplayer Spin-the-Bottle Party Lobby,
// Custom Server Prompts & SQLite Leaderboard
// Works inside antinuke.js suite AND standalone (`node modules/truthOrDare.js`).
// Zero API keys required — uses truthordarebot.xyz API + rich built-in fallback.
// ============================================================================

const path = require("path");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  Events,
} = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const { BoundedMap } = require("./suiteGuards");

const FALLBACK_TRUTHS = [
  "What is the funniest lie you ever told to get out of plans?",
  "Who in this Discord server would survive the longest in a zombie apocalypse?",
  "What is the most embarrassing thing you've ever done on a voice call while forgetting your mic was unmuted?",
  "What's a secret talent you have that almost nobody here knows about?",
  "If you had to delete every app on your phone except 3, which 3 would you keep?",
  "What's the weirdest food combination you secretly love?",
  "Who was the last person you stalked on social media?",
  "What is the worst gift you've ever received and pretended to like?",
  "Have you ever blamed someone else for something that was 100% your fault?",
  "What's the longest you've stayed awake gaming or scrolling?",
  "If your search history from this week was posted in #general, how doomed are you (1-10)?",
  "What is one habit you know you should quit, but refuse to?",
  "What's the pettiest reason you ever stopped talking to someone?",
  "Which movie or anime actually made you cry?",
  "What is the most impulsive thing you've ever bought?",
  "If you could swap lives with anyone in this server for 24 hours, who would it be?",
  "What's the cringiest username or bio you ever had?",
  "Have you ever pretended your Wi-Fi lagged just to leave a game or call?",
  "What is one unpopular opinion you will defend forever?",
  "What's the most chaotic group chat moment you've ever witnessed?",
  "Who in this server makes you laugh the hardest without even trying?",
  "Have you ever ghosted someone and then awkwardly ran into them online or in real life?",
  "What's the biggest overreaction you've ever had over a video game?",
  "What is a song you secretly love that you'd never play on aux in front of your friends?",
  "Have you ever screenshotted a chat and accidentally sent it right back to the same person?",
  "What's the dumbest reason you ever got in trouble at school or work?",
  "Who in this server would you trust with your phone unlocked for 10 minutes — and who would you NEVER trust?",
  "What is the most embarrassing autocorrect fail you've ever sent?",
  "Have you ever pretended to be asleep so you didn't have to reply to someone?",
  "What's a completely irrational fear you still have today?",
  "If you had to confess one petty thing you did this month, what would it be?",
  "What's the worst pickup line you've ever used or had used on you?",
  "Have you ever left someone on read for days even though you were online the whole time?",
  "What's a movie, show, or game everyone loves that you secretly think is overrated?",
  "What is the laziest thing you've ever done instead of just getting up?",
  "Who was your first celebrity or fictional character crush?",
  "Have you ever joined a voice call just to lurk and listen to the drama?",
  "What's the funniest rumor you've ever heard about yourself?",
  "If you could erase one embarrassing memory from your brain forever, which one goes first?",
  "What is something childish you still genuinely enjoy doing?",
  "Have you ever faked being busy just so you could stay home and do nothing?",
  "What's the most money you've ever spent on in-game skins, passes, or microtransactions?",
  "Who in this server has the most main-character energy?",
  "Have you ever typed a huge angry paragraph and then deleted the whole thing and sent 'k'?",
  "What is the strangest dream you still remember clearly?",
  "If your friends had to describe your biggest red flag in 3 words, what would they say?",
  "What is the biggest lie on your resume, bio, or gaming profile?",
  "Have you ever snooped through someone else's phone or messages?",
  "What is one thing you're way too competitive about for no reason?",
  "What's the most awkward silence you've ever experienced in a VC or IRL?",
  "Have you ever laughed at the absolute worst possible moment?",
  "What is the worst haircut or fashion phase you ever went through?",
  "Who in this server would you pick first if you were building a heist crew?",
  "What's a secret skill you claim to have, even though you're actually terrible at it?",
  "Have you ever re-read your own old messages just to cringe at yourself?",
  "What's the most dramatic thing you've done for attention?",
  "If you could read one person's mind in this server for 5 minutes, whose would it be?",
  "What is the worst excuse you've ever used for being late?",
  "Have you ever stayed in a VC muted for over an hour doing something completely unrelated?",
  "What's one thing you've never told your parents that would definitely shock them?",
  "What is your biggest ick that instantly ruins the vibe?",
  "Have you ever raged so hard you broke a controller, mouse, keyboard, or headset?",
  "What's the weirdest YouTube or TikTok rabbit hole you fell into at 3 AM?",
  "If you won a million dollars tomorrow, what's the first completely useless thing you'd buy?",
  "What is one compliment you got years ago that you still think about?",
];

const FALLBACK_DARES = [
  "Change your server nickname to something the person above you picks for 10 minutes!",
  "Type your next 3 messages in chat using ONLY emojis.",
  "Send the 5th photo/meme in your gallery (SFW only!) or explain what it is.",
  "Speak in all CAPS and end every sentence with 'my lord' for the next 5 minutes.",
  "Compliment 3 random people in this channel right now with maximum drama.",
  "Ping a friend in this server and tell them an overly dramatic motivational quote.",
  "Write a 2-line rap about the last game you played and post it right here.",
  "Use only questions for your next 5 messages in this channel.",
  "Rate every person currently chatting out of 10 on their 'villain arc potential'.",
  "Type a full sentence with your eyes closed and send it without fixing typos!",
  "Talk like a pirate for the next 5 messages in chat, matey!",
  "Drop your current favorite song link or name and defend why it's a 10/10.",
  "Confess your biggest gaming choke moment in detail right now.",
  "React with 🤡 to your own last 3 messages in this channel.",
  "Give a dramatic Oscar acceptance speech thanking the Discord server.",
  "Spell your Discord username backwards and make a fake superhero name out of it.",
  "Post the most random fun fact you know without Googling it.",
  "Act like an NPC giving a quest to the next person who types in chat.",
  "Talk like a medieval knight ('thou', 'thy', 'huzzah') for your next 5 messages.",
  "Describe your favorite movie as badly as possible and make chat guess it.",
  "Write a dramatic soap-opera breakup message to your favorite snack.",
  "Type your next 4 messages without using the letter 'E'.",
  "Pitch a completely terrible startup idea in 2 sentences and defend it like a CEO.",
  "Give a 1-star Yelp review of your own sleep schedule right here.",
  "Send your best terrible dad joke — if nobody laughs, you owe chat a second one.",
  "Hype up the next person who talks in chat like they're entering a WWE ring.",
  "Speak in third person (referring to yourself by your username) for the next 5 minutes.",
  "Write a haiku about your current Wi-Fi or ping.",
  "Pick someone in chat and give them an overly specific fake horoscope for today.",
  "Confess your last 3 Google searches (SFW only — or explain the weirdest one!).",
  "Reply to the next 3 messages in chat like a polite customer support bot.",
  "Create a fake breaking news headline about the person who messaged right before you.",
  "Tell a 3-sentence horror story that takes place inside this Discord server.",
  "Send a voice-acting style monologue (in text or VC) as an anime villain who lost their Wi-Fi.",
  "Type an entire message using ONLY your elbows or one finger and send it raw.",
  "Give yourself a brutally honest Rotten Tomatoes critic review in 2 lines.",
  "Start every message with 'According to my calculations 🤓' for the next 5 messages.",
  "Name 3 things in the room with you right now and explain how you'd survive a zombie raid with them.",
  "Write a fake patch notes update for your own life (version 2.0).",
  "End every message with a dramatic movie trailer line for the next 4 messages.",
  "Do a 20-second commentary of whatever is happening in chat right now like an esports caster.",
  "Challenge someone in chat to a 1v1 rock-paper-scissors match right here.",
  "Confess your most controversial food opinion and defend it against the whole channel.",
  "Write a 4-line poem dedicated to whoever posted right above you.",
  "Speak ONLY in rhymes for your next 4 messages in this channel.",
  "Reveal your phone's current battery percentage and screen time today (no lying!).",
  "Act like a conspiracy theorist convincing chat that birds or pigeons run this server.",
  "Rank the top 3 games you've played this year — and include 1 guilty-pleasure game.",
  "Use a completely different accent/slang style in your next 4 messages.",
  "Send a motivational speech so intense it could wake up someone at 4 AM.",
  "Give everyone currently online in this channel a ridiculous medieval title.",
  "Make up a brand-new server rule and argue seriously why the admins should adopt it.",
  "Try to explain how the internet works in 2 sentences using only food analogies.",
  "Apologize dramatically to the chat for something completely ridiculous you didn't actually do.",
  "Set your Discord custom status to something funny chosen by chat for 15 minutes!",
];

const FALLBACK_WYR = [
  "Would you rather have unlimited free food for life OR unlimited free travel anywhere in the world?",
  "Would you rather always have 1ms ping in every game OR never need more than 2 hours of sleep?",
  "Would you rather lose all your Discord servers forever OR lose all your game save files forever?",
  "Would you rather be able to teleport anywhere OR pause time for 10 minutes a day?",
  "Would you rather live in your favorite anime world OR your favorite video game world?",
  "Would you rather know the exact date you become rich OR know who secretly admires you?",
  "Would you rather always speak in rhymes OR always whisper?",
  "Would you rather have a rewind button for 10 seconds OR a fast-forward button for boring moments?",
  "Would you rather never eat pizza again OR never drink cold beverages again?",
  "Would you rather win $10,000 right now OR flip a coin for $1,000,000?",
  "Would you rather have your browser history leaked to your parents OR to this entire Discord server?",
  "Would you rather always be 15 minutes late OR always be 1 hour early to everything?",
  "Would you rather have unlimited high-end PC upgrades for life OR a free luxury car?",
  "Would you rather only be able to play one game for the rest of your life OR never play the same game twice?",
  "Would you rather hear everyone's thoughts about you OR never care what anyone thinks again?",
  "Would you rather accidentally send a voice note of you singing to your crush OR to your boss/teacher?",
  "Would you rather give up music forever OR give up YouTube and streaming forever?",
  "Would you rather be famous on the internet for something embarrassing OR stay completely unknown and rich?",
  "Would you rather have to fight 100 duck-sized horses OR 1 horse-sized duck?",
  "Would you rather always know when someone is lying OR always get away with every lie?",
  "Would you rather live without air conditioning/heating OR live without Wi-Fi at home?",
  "Would you rather speak every language fluently OR master every musical instrument instantly?",
  "Would you rather wake up tomorrow 5 years in the past with your current memories OR 5 years in the future with $100k?",
  "Would you rather always get top-fragged/carried to victory OR lose every match while getting MVP?",
  "Would you rather have a personal chef OR a personal driver for life?",
  "Would you rather never be able to use emojis again OR only communicate with GIFs for a month?",
  "Would you rather be stuck in an elevator with your ex OR with your most annoying teammate?",
  "Would you rather have super speed OR be able to turn invisible whenever you want?",
  "Would you rather never feel tired again OR never feel awkward again?",
  "Would you rather have free concert/movie tickets forever OR free gaming consoles and games forever?",
  "Would you rather always have perfect aim in games OR always have perfect luck in real life?",
  "Would you rather accidentally like a 3-year-old photo while stalking OR accidentally video call them?",
  "Would you rather have a pet dragon the size of a cat OR a loyal robot assistant?",
  "Would you rather only eat spicy food for a year OR only eat sweet food for a year?",
  "Would you rather forget everyone's name OR forget your own birthday every year?",
];

const FALLBACK_NHIE = [
  "Never have I ever stayed up until sunrise playing a video game.",
  "Never have I ever sent a message to the wrong Discord channel and panicked to delete it.",
  "Never have I ever pretended to be AFK just to avoid answering someone.",
  "Never have I ever rage-quit a match and said 'my ping spiked'.",
  "Never have I ever laughed at a joke I didn't understand just to fit in.",
  "Never have I ever stalked my own Discord profile to see how it looks to others.",
  "Never have I ever eaten food that fell on the floor (5-second rule!).",
  "Never have I ever forgotten someone's name 3 seconds after they told me.",
  "Never have I ever talked to myself out loud while gaming.",
  "Never have I ever said 'one last game' and played 6 more.",
  "Never have I ever fallen asleep in a voice call with my mic still on.",
  "Never have I ever typed a message, deleted it, retyped it 5 times, and still never sent it.",
  "Never have I ever blamed my teammates when I was literally bottom fragging.",
  "Never have I ever gone on invisible mode on Discord while actively gaming for hours.",
  "Never have I ever accidentally liked an old post while stalking someone's profile.",
  "Never have I ever watched a whole season of a show in a single day.",
  "Never have I ever faked a bad internet connection to leave a boring call.",
  "Never have I ever spent way too long picking a profile picture or banner.",
  "Never have I ever opened the fridge 5 times expecting new food to magically appear.",
  "Never have I ever laughed so hard in VC that I went completely silent.",
  "Never have I ever bought a game on sale and never even installed it.",
  "Never have I ever practiced an imaginary argument in the shower and won.",
  "Never have I ever accidentally shared the wrong screen on Discord.",
  "Never have I ever eaten breakfast at 4 PM because my sleep schedule was ruined.",
  "Never have I ever Googled my own name or username just to see what pops up.",
  "Never have I ever made a fake alt account just to lurk or test something.",
  "Never have I ever replied to someone in my head and completely forgot to actually text back.",
  "Never have I ever cried or gotten genuinely emotional over a video game ending.",
  "Never have I ever waved back at someone who was actually waving at the person behind me.",
  "Never have I ever promised to sleep early and ended up scrolling until 4 AM.",
  "Never have I ever sent a risky text and immediately threw my phone across the bed.",
  "Never have I ever spent an hour customizing a character only to put a helmet on them.",
  "Never have I ever walked into a room and immediately forgotten why I went in there.",
  "Never have I ever pretended to know a song everyone else was singing along to.",
  "Never have I ever muted myself in VC just to scream at my monitor.",
];

const FALLBACK_PARANOIA = [
  "Who in this server is most likely to become a billionaire by accident?",
  "Who here would be the first to get eliminated in Squid Game?",
  "Who in this server has the worst sleep schedule?",
  "Who here is most likely to forget their own birthday?",
  "Who in this server secretly spends the most time on Discord?",
  "Who here would be the funniest main character in a sitcom?",
  "Who in this server is most likely to accidentally leak a secret?",
  "Who here carries the hardest in games — and who gets carried the hardest?",
  "Who in this server has the best music taste?",
  "Who here would survive the longest stranded on a deserted island?",
  "Who in this server is most likely to go viral on TikTok or YouTube by mistake?",
  "Who here is the biggest menace in voice chat at 2 AM?",
  "Who in this server would be the worst getaway driver in a heist?",
  "Who here is most likely to leave everyone on read for 3 days straight?",
  "Who in this server has the biggest villain arc potential?",
  "Who here is most likely to rage-quit a completely casual party game?",
  "Who in this server gives the best advice when things actually get serious?",
  "Who here is most likely to accidentally ping `@everyone`?",
  "Who in this server would survive 0 minutes in a horror movie?",
  "Who here is secretly the biggest romantic?",
  "Who in this server talks the biggest game before immediately choking?",
  "Who here is most likely to fall asleep mid-conversation?",
  "Who in this server would win a roast battle against everyone else?",
  "Who here has the most chaotic camera roll?",
  "Who in this server is most likely to show up 2 hours late with iced coffee?",
  "Who here would accidentally start drama and then sit back with popcorn?",
  "Who in this server is most likely to become a famous streamer?",
  "Who here would definitely get scammed by a Nigerian prince email?",
  "Who in this server is the most wholesome person here?",
  "Who here is most likely to spend their entire paycheck on skins or food delivery?",
  "Who in this server has the funniest laugh in VC?",
  "Who here would be the first to betray the team in Among Us?",
  "Who in this server is most likely to ghost the group chat for a week and return like nothing happened?",
  "Who here is the ultimate hype-man/hype-woman of the server?",
  "Who in this server would survive the longest without their phone?",
];

async function fetchTodApi(endpoint, rating = "pg13", timeoutMs = 6000) {
  const safeRating = rating === "pg" ? "pg" : "pg13";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://api.truthordarebot.xyz/v1/${endpoint}?rating=${safeRating}`, {
      headers: {
        "User-Agent": "RainfallTruthOrDareBot/2.0",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (data && typeof data.question === "string" && data.question.trim()) {
      return {
        question: data.question.trim(),
        rating: (data.rating || safeRating).toUpperCase(),
        source: "api",
      };
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function pickFallback(type, recentSet = null) {
  const map = {
    truth: FALLBACK_TRUTHS,
    dare: FALLBACK_DARES,
    wyr: FALLBACK_WYR,
    nhie: FALLBACK_NHIE,
    paranoia: FALLBACK_PARANOIA,
  };
  const arr = map[type] || FALLBACK_TRUTHS;
  const fresh = recentSet ? arr.filter((q) => !recentSet.has(q)) : arr;
  const pool = fresh.length > 0 ? fresh : arr;
  const chosen = pool[Math.floor(Math.random() * pool.length)];
  return {
    question: chosen,
    rating: "PG13",
    source: "builtin",
  };
}

function splitWyrOptions(question) {
  const cleaned = String(question || "")
    .replace(/^would you rather\s+/i, "")
    .replace(/\?+$/, "")
    .trim();
  const parts = cleaned.split(/\s+or\s+/i);
  if (parts.length >= 2) {
    return [parts[0].trim(), parts.slice(1).join(" or ").trim()];
  }
  return ["Option A", "Option B"];
}

function initTruthOrDareModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null, dmOnly = false }) {
  const dbPath = path.join(dataDir, "truthordare.sqlite");
  const tdb = openSafeDatabase(dbPath, { label: "TruthOrDare" });

  tdb.exec(`
    CREATE TABLE IF NOT EXISTS tod_stats (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      truths_done INTEGER NOT NULL DEFAULT 0,
      dares_done INTEGER NOT NULL DEFAULT 0,
      skips INTEGER NOT NULL DEFAULT 0,
      streak INTEGER NOT NULL DEFAULT 0,
      best_streak INTEGER NOT NULL DEFAULT 0,
      points INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS tod_custom (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      type TEXT NOT NULL,
      question TEXT NOT NULL,
      added_by TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tod_config (
      guild_id TEXT PRIMARY KEY,
      rating TEXT NOT NULL DEFAULT 'pg13',
      allow_member_custom INTEGER NOT NULL DEFAULT 1
    );
  `);

  // In-memory active session trackers (memory-bounded with 6h TTL for 24/7 VPS)
  const promptSessions = new BoundedMap(350, 6 * 60 * 60 * 1000);
  const voteSessions = new BoundedMap(250, 6 * 60 * 60 * 1000);
  const paranoiaSessions = new BoundedMap(200, 2 * 60 * 60 * 1000);
  const partyLobbies = new BoundedMap(100, 6 * 60 * 60 * 1000);
  const recentPrompts = new BoundedMap(150, 6 * 60 * 60 * 1000);

  function rememberPrompt(guildId, type, question) {
    const key = `${guildId || "global"}:${type}`;
    const list = recentPrompts.get(key) || [];
    list.push(question);
    if (list.length > 25) list.shift();
    recentPrompts.set(key, list);
  }

  function getConfig(guildId) {
    const row = tdb.prepare("SELECT * FROM tod_config WHERE guild_id = ?").get(String(guildId));
    return row || { guild_id: String(guildId), rating: "pg13", allow_member_custom: 1 };
  }

  function setConfig(guildId, { rating, allowMemberCustom }) {
    const cur = getConfig(guildId);
    const nextRating = rating ? (rating === "pg" ? "pg" : "pg13") : cur.rating;
    const nextAllow = allowMemberCustom === undefined ? cur.allow_member_custom : allowMemberCustom ? 1 : 0;
    tdb
      .prepare(
        `INSERT INTO tod_config (guild_id, rating, allow_member_custom) VALUES (?, ?, ?)
         ON CONFLICT(guild_id) DO UPDATE SET rating = excluded.rating, allow_member_custom = excluded.allow_member_custom`,
      )
      .run(String(guildId), nextRating, nextAllow);
    return { rating: nextRating, allow_member_custom: nextAllow };
  }

  function recordOutcome(guildId, userId, outcome) {
    if (!guildId || !userId) return null;
    const g = String(guildId);
    const u = String(userId);
    let row = tdb.prepare("SELECT * FROM tod_stats WHERE guild_id = ? AND user_id = ?").get(g, u);
    if (!row) {
      tdb.prepare("INSERT INTO tod_stats (guild_id, user_id) VALUES (?, ?)").run(g, u);
      row = { truths_done: 0, dares_done: 0, skips: 0, streak: 0, best_streak: 0, points: 0 };
    }
    let { truths_done, dares_done, skips, streak, best_streak, points } = row;
    if (outcome === "truth") {
      truths_done += 1;
      streak += 1;
      best_streak = Math.max(best_streak, streak);
      points += 10 + Math.min(streak, 10);
    } else if (outcome === "dare") {
      dares_done += 1;
      streak += 1;
      best_streak = Math.max(best_streak, streak);
      points += 15 + Math.min(streak, 10);
    } else if (outcome === "skip") {
      skips += 1;
      streak = 0;
      points = Math.max(0, points - 2);
    }
    tdb
      .prepare(
        `UPDATE tod_stats
         SET truths_done = ?, dares_done = ?, skips = ?, streak = ?, best_streak = ?, points = ?
         WHERE guild_id = ? AND user_id = ?`,
      )
      .run(truths_done, dares_done, skips, streak, best_streak, points, g, u);
    return { truths_done, dares_done, skips, streak, best_streak, points };
  }

  function addCustomPrompt(guildId, type, question, userId) {
    const safeType = type === "dare" ? "dare" : "truth";
    const info = tdb
      .prepare("INSERT INTO tod_custom (guild_id, type, question, added_by, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(String(guildId), safeType, String(question).trim().slice(0, 350), String(userId), new Date().toISOString());
    return info.lastInsertRowid;
  }

  function listCustomPrompts(guildId, type = null) {
    if (type) {
      return tdb
        .prepare("SELECT * FROM tod_custom WHERE guild_id = ? AND type = ? ORDER BY id DESC LIMIT 25")
        .all(String(guildId), type);
    }
    return tdb.prepare("SELECT * FROM tod_custom WHERE guild_id = ? ORDER BY id DESC LIMIT 25").all(String(guildId));
  }

  function deleteCustomPrompt(guildId, id) {
    return tdb.prepare("DELETE FROM tod_custom WHERE guild_id = ? AND id = ?").run(String(guildId), Number(id)).changes;
  }

  async function getPrompt(guildId, type, preferCustom = false) {
    const cfg = getConfig(guildId);
    const key = `${guildId || "global"}:${type}`;
    const recentSet = new Set(recentPrompts.get(key) || []);

    if (type === "truth" || type === "dare") {
      const customs = listCustomPrompts(guildId, type);
      if (customs.length > 0 && (preferCustom || Math.random() < 0.25)) {
        const freshCustom = customs.filter((c) => !recentSet.has(c.question));
        const pool = freshCustom.length > 0 ? freshCustom : customs;
        const picked = pool[Math.floor(Math.random() * pool.length)];
        rememberPrompt(guildId, type, picked.question);
        return {
          question: picked.question,
          rating: "CUSTOM",
          source: "custom",
          addedBy: picked.added_by,
        };
      }
    }

    // Blend curated built-in pool (~55%) with live API (~45%) for maximum variety
    if (Math.random() < 0.55) {
      const builtIn = pickFallback(type, recentSet);
      rememberPrompt(guildId, type, builtIn.question);
      return builtIn;
    }

    const apiRes = await fetchTodApi(type, cfg.rating);
    const result = apiRes && !recentSet.has(apiRes.question) ? apiRes : pickFallback(type, recentSet);
    rememberPrompt(guildId, type, result.question);
    return result;
  }

  function buildTodEmbed(type, promptObj, targetUser, askerUser = null) {
    const isDare = type === "dare";
    const embed = new EmbedBuilder()
      .setColor(isDare ? 0xef4444 : 0x22c55e)
      .setAuthor({
        name: targetUser ? `${targetUser.username}'s ${isDare ? "DARE" : "TRUTH"}` : isDare ? "DARE" : "TRUTH",
        iconURL: targetUser?.displayAvatarURL?.({ dynamic: true }),
      })
      .setTitle(isDare ? "🔴 DARE CHALLENGE" : "🟢 TRUTH QUESTION")
      .setDescription(`### ${promptObj.question}`)
      .setFooter({
        text: `Rating: ${promptObj.rating} • ${isDare ? "+15 pts" : "+10 pts"} on completion${askerUser && askerUser.id !== targetUser?.id ? ` • Challenged by ${askerUser.username}` : ""}`,
      })
      .setTimestamp();
    if (promptObj.source === "custom" && promptObj.addedBy) {
      embed.addFields({ name: "✨ Server Custom Prompt", value: `Submitted by <@${promptObj.addedBy}>`, inline: true });
    }
    return embed;
  }

  function buildTodButtons(resolved = false) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("tod_next_truth").setLabel("Truth").setEmoji("🟢").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("tod_next_dare").setLabel("Dare").setEmoji("🔴").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("tod_next_random").setLabel("Random").setEmoji("🎲").setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId("tod_complete")
        .setLabel("Done!")
        .setEmoji("✅")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(resolved),
      new ButtonBuilder()
        .setCustomId("tod_skip")
        .setLabel("Chicken Out")
        .setEmoji("🐔")
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(resolved),
    );
  }

  function buildPartyEmbed(lobby, lastTurnText = null) {
    const playerList = Array.from(lobby.players)
      .map((id, i) => `${i + 1}. <@${id}>`)
      .join("\n");
    const embed = new EmbedBuilder()
      .setColor(0xec4899)
      .setTitle("🍾 Truth or Dare — Spin the Bottle Party Lobby")
      .setDescription(
        `${lastTurnText ? `${lastTurnText}\n\n` : ""}` +
          `**Players Joined (${lobby.players.size}):**\n${playerList || "*No players yet — click Join Party!*"}\n\n` +
          "Click **🍾 Spin Bottle** once 2+ players join to pick a random Asker & Target!",
      )
      .setFooter({ text: "Click Truth / Dare when picked to score points!" })
      .setTimestamp();
    return embed;
  }

  function buildPartyButtons(playerCount) {
    return new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("tod_party_join").setLabel("Join Party").setEmoji("🎉").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("tod_party_leave").setLabel("Leave").setEmoji("🚪").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId("tod_party_spin")
        .setLabel("Spin Bottle!")
        .setEmoji("🍾")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(playerCount < 2),
    );
  }

  async function canManageTod(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can change Truth or Dare settings.");
    return false;
  }

  function buildBar(a, b) {
    const total = a + b;
    if (!total) return "⬜⬜⬜⬜⬜⬜⬜⬜⬜⬜ (0 votes)";
    const pctA = Math.round((a / total) * 100);
    const pctB = 100 - pctA;
    const blocksA = Math.round(pctA / 10);
    return `${"🟦".repeat(blocksA)}${"🟥".repeat(10 - blocksA)} **${pctA}%** vs **${pctB}%** (${total} votes)`;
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

    const handled = new Set(["truth", "dare", "tod", "randomtod", "wyr", "nhie", "paranoia"]);
    if (!handled.has(cmd)) return;

    const isDM = !message.guild;
    const scopeGuildId = message.guild?.id || "dm";

    if (!isDM) {
      if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
      const isAdminSub = cmd === "tod" && ["rating", "config", "del", "delete", "remove", "reset"].includes((args[1] || "").toLowerCase());
      if (!isAdminSub) {
        message = await channelRouter.prepareFeatureMessage(message, "truthordare");
        if (!message) return;
      }
    }

    // 1) %truth [@user | custom]  |  %dare [@user | custom]  |  %randomtod [@user]
    if (cmd === "truth" || cmd === "dare" || cmd === "randomtod") {
      const target = message.mentions.users.first() || message.author;
      const actualType = cmd === "randomtod" ? (Math.random() < 0.5 ? "truth" : "dare") : cmd;
      const preferCustom = !isDM && args.some((a) => a.toLowerCase() === "custom");
      const promptObj = await getPrompt(scopeGuildId, actualType, preferCustom);
      const sent = await message.reply({
        content: target.id !== message.author.id ? `${target}, you've been challenged by ${message.author}!` : undefined,
        embeds: [buildTodEmbed(actualType, promptObj, target, message.author)],
        components: [buildTodButtons(false)],
      });
      promptSessions.set(sent.id, {
        guildId: scopeGuildId,
        targetId: target.id,
        type: actualType,
        question: promptObj.question,
        resolved: false,
      });
      if (promptSessions.size > 400) promptSessions.delete(promptSessions.keys().next().value);
      return;
    }

    // 2) %wyr — Would You Rather with live voting bar
    if (cmd === "wyr") {
      const promptObj = await getPrompt(scopeGuildId, "wyr");
      const [optA, optB] = splitWyrOptions(promptObj.question);
      const embed = new EmbedBuilder()
        .setColor(0x6366f1)
        .setTitle("⚖️ Would You Rather...")
        .setDescription(
          `🅰️ **${optA}**\n\n*— OR —*\n\n🅱️ **${optB}**\n\n${buildBar(0, 0)}`,
        )
        .setFooter({ text: `Rating: ${promptObj.rating} • Click A or B to vote!` })
        .setTimestamp();
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("tod_vote_A").setLabel("Option A (0)").setEmoji("🅰️").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("tod_vote_B").setLabel("Option B (0)").setEmoji("🅱️").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("tod_next_wyr").setLabel("Next WYR").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
      );
      const sent = await message.reply({ embeds: [embed], components: [row] });
      voteSessions.set(sent.id, {
        mode: "wyr",
        question: promptObj.question,
        optA,
        optB,
        rating: promptObj.rating,
        votesA: new Set(),
        votesB: new Set(),
      });
      return;
    }

    // 3) %nhie — Never Have I Ever with live voting bar
    if (cmd === "nhie") {
      const promptObj = await getPrompt(scopeGuildId, "nhie");
      const embed = new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle("🙋 Never Have I Ever...")
        .setDescription(`### ${promptObj.question}\n\n${buildBar(0, 0)}`)
        .setFooter({ text: `Rating: ${promptObj.rating} • Be honest!` })
        .setTimestamp();
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("tod_vote_A").setLabel("I Have! (0)").setEmoji("🙋").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("tod_vote_B").setLabel("Never (0)").setEmoji("😇").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId("tod_next_nhie").setLabel("Next NHIE").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
      );
      const sent = await message.reply({ embeds: [embed], components: [row] });
      voteSessions.set(sent.id, {
        mode: "nhie",
        question: promptObj.question,
        optA: "I Have!",
        optB: "Never",
        rating: promptObj.rating,
        votesA: new Set(),
        votesB: new Set(),
      });
      return;
    }

    // 4) %paranoia [@user] — Secret Question + 50/50 Coin Flip Reveal!
    if (cmd === "paranoia") {
      const target = message.mentions.users.first() || message.author;
      const promptObj = await getPrompt(scopeGuildId, "paranoia");
      const embed = new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle("🕵️ Paranoia — Secret Question")
        .setDescription(
          `${target}, click **👀 Peek Secret Question** below (only YOU can see it!).\n` +
            "Then type a server member's name out loud in chat as your answer.\n" +
            "Finally, click **🪙 Flip Coin** — **Heads** reveals the secret question to everyone, **Tails** keeps it secret forever!",
        )
        .setFooter({ text: `Target: ${target.username} • Rating: ${promptObj.rating}` })
        .setTimestamp();
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("tod_paranoia_peek").setLabel("Peek Secret Question").setEmoji("👀").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("tod_paranoia_flip").setLabel("Flip Coin (50/50 Reveal)").setEmoji("🪙").setStyle(ButtonStyle.Danger),
      );
      const sent = await message.reply({
        content: target.id !== message.author.id ? `${target}, you're in the Paranoia hot seat!` : undefined,
        embeds: [embed],
        components: [row],
      });
      paranoiaSessions.set(sent.id, {
        question: promptObj.question,
        askerId: message.author.id,
        targetId: target.id,
        revealed: false,
      });
      return;
    }

    // 5) %tod subcommands: menu, party, add, custom, del, stats, lb, rating, config, reset
    if (cmd === "tod") {
      const sub = (args[1] || "").toLowerCase();

      if (!sub || sub === "play" || sub === "menu") {
        const embed = new EmbedBuilder()
          .setColor(0xec4899)
          .setTitle("🎭 Truth or Dare — Pick Your Challenge!")
          .setDescription(
            "Choose **🟢 Truth**, **🔴 Dare**, or **🎲 Random** below!\n\n" +
              `🍾 **Multiplayer Party:** \`${prefix}tod party\` *(Spin the Bottle lobby!)*\n` +
              `⚖️ **Would You Rather:** \`${prefix}wyr\` · 🙋 **Never Have I Ever:** \`${prefix}nhie\` · 🕵️ **Paranoia:** \`${prefix}paranoia @user\`\n` +
              `✨ **Add Custom Prompt:** \`${prefix}tod add truth|dare <question>\`\n` +
              `🏆 **Leaderboard & Stats:** \`${prefix}tod lb\` · \`${prefix}tod stats [@user]\``,
          );
        const sent = await message.reply({ embeds: [embed], components: [buildTodButtons(true)] });
        promptSessions.set(sent.id, { guildId: scopeGuildId, targetId: message.author.id, type: "truth", resolved: true });
        return;
      }

      if (isDM && ["party", "spin", "lobby", "add", "custom", "list", "del", "delete", "remove", "rating", "config", "reset"].includes(sub)) {
        return message.reply(`ℹ️ \`${prefix}tod ${sub}\` is a server-only command! In DMs you can play \`${prefix}truth\`, \`${prefix}dare\`, \`${prefix}tod\`, \`${prefix}wyr\`, \`${prefix}nhie\`, \`${prefix}paranoia\`, \`${prefix}tod stats\`, and \`${prefix}tod lb\`.`);
      }

      if (sub === "party" || sub === "spin" || sub === "lobby") {
        const lobby = {
          guildId: message.guild.id,
          hostId: message.author.id,
          players: new Set([message.author.id]),
          lastTargetId: null,
        };
        const sent = await message.reply({
          embeds: [buildPartyEmbed(lobby)],
          components: [buildPartyButtons(lobby.players.size)],
        });
        partyLobbies.set(sent.id, lobby);
        return;
      }

      if (sub === "add") {
        const cfg = getConfig(message.guild.id);
        if (!cfg.allow_member_custom && !(await canManageTod(message))) return;
        const pType = (args[2] || "").toLowerCase();
        const question = raw.split(/\s+/).slice(3).join(" ").trim();
        if (!["truth", "dare"].includes(pType) || question.length < 5) {
          return message.reply(`✨ **Usage:** \`${prefix}tod add truth <question>\` or \`${prefix}tod add dare <challenge>\``);
        }
        const id = addCustomPrompt(message.guild.id, pType, question, message.author.id);
        return message.reply(`✅ Added custom **${pType.toUpperCase()}** **#${id}** to this server's Truth or Dare pool!`);
      }

      if (sub === "custom" || sub === "list") {
        const items = listCustomPrompts(message.guild.id);
        if (!items.length) {
          return message.reply(`ℹ️ No custom prompts yet! Add one with \`${prefix}tod add truth <question>\`.`);
        }
        const lines = items.map((c) => `**#${c.id}** [${c.type === "dare" ? "🔴 DARE" : "🟢 TRUTH"}] ${c.question}`);
        const embed = new EmbedBuilder()
          .setColor(0x8b5cf6)
          .setTitle(`✨ ${message.guild.name} — Custom Truths & Dares (${items.length})`)
          .setDescription(lines.join("\n").slice(0, 3900))
          .setFooter({ text: `Delete one (Admin): ${prefix}tod del <id>` });
        return message.reply({ embeds: [embed] });
      }

      if (sub === "del" || sub === "delete" || sub === "remove") {
        if (!(await canManageTod(message))) return;
        const id = parseInt(args[2], 10);
        if (!id) return message.reply(`Usage: \`${prefix}tod del <id>\``);
        const cnt = deleteCustomPrompt(message.guild.id, id);
        return message.reply(cnt ? `🗑️ Deleted custom prompt **#${id}**.` : "❌ Custom prompt ID not found.");
      }

      if (sub === "stats" || sub === "profile") {
        const target = message.mentions.users.first() || message.author;
        const row = tdb.prepare("SELECT * FROM tod_stats WHERE guild_id = ? AND user_id = ?").get(scopeGuildId, target.id);
        const s = row || { truths_done: 0, dares_done: 0, skips: 0, streak: 0, best_streak: 0, points: 0 };
        const embed = new EmbedBuilder()
          .setColor(0xec4899)
          .setTitle(`🎭 ${target.username}'s Truth or Dare Stats`)
          .setThumbnail(target.displayAvatarURL({ dynamic: true }))
          .addFields(
            { name: "🏆 Points", value: `**${s.points}**`, inline: true },
            { name: "🟢 Truths Done", value: `**${s.truths_done}**`, inline: true },
            { name: "🔴 Dares Done", value: `**${s.dares_done}**`, inline: true },
            { name: "🔥 Current Streak", value: `**${s.streak}**`, inline: true },
            { name: "⭐ Best Streak", value: `**${s.best_streak}**`, inline: true },
            { name: "🐔 Chickened Out", value: `**${s.skips}**`, inline: true },
          )
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      if (sub === "lb" || sub === "leaderboard" || sub === "top") {
        const rows = tdb
          .prepare("SELECT * FROM tod_stats WHERE guild_id = ? ORDER BY points DESC LIMIT 10")
          .all(scopeGuildId);
        if (!rows.length) {
          return message.reply(`🏆 No Truth or Dare scores yet! Start playing with \`${prefix}truth\` or \`${prefix}dare\`!`);
        }
        const medals = ["🥇", "🥈", "🥉"];
        const desc = rows
          .map(
            (r, i) =>
              `${medals[i] || `**#${i + 1}**`} <@${r.user_id}> — **${r.points} pts** *(🟢 ${r.truths_done} · 🔴 ${r.dares_done} · 🔥 ${r.best_streak})*`,
          )
          .join("\n");
        const embed = new EmbedBuilder()
          .setColor(0xec4899)
          .setTitle(`🏆 ${message.guild ? message.guild.name : "DM"} — Truth or Dare Leaderboard`)
          .setDescription(desc)
          .setTimestamp();
        return message.reply({ embeds: [embed] });
      }

      if (sub === "rating") {
        if (!(await canManageTod(message))) return;
        const r = (args[2] || "").toLowerCase();
        if (!["pg", "pg13"].includes(r)) {
          return message.reply(`Usage: \`${prefix}tod rating pg\` or \`${prefix}tod rating pg13\``);
        }
        setConfig(message.guild.id, { rating: r });
        return message.reply(`✅ Truth or Dare server rating set to **${r.toUpperCase()}**.`);
      }

      if (sub === "config") {
        if (!(await canManageTod(message))) return;
        const cfg = getConfig(message.guild.id);
        if (args[2]?.toLowerCase() === "custom") {
          const val = args[3]?.toLowerCase() === "on";
          setConfig(message.guild.id, { allowMemberCustom: val });
          return message.reply(`✅ Member custom prompt submissions turned **${val ? "ON" : "OFF"}**.`);
        }
        return message.reply(
          `⚙️ **Truth or Dare Config:**\n• Rating: **${cfg.rating.toUpperCase()}** (\`${prefix}tod rating pg|pg13\`)\n• Member Custom Prompts: **${cfg.allow_member_custom ? "ON" : "OFF"}** (\`${prefix}tod config custom on|off\`)`,
        );
      }

      if (sub === "reset") {
        if (!(await perms.requireTierMessage(message, "whitelist", "reset Truth or Dare stats"))) return;
        const target = message.mentions.users.first();
        if (args[2]?.toLowerCase() === "all") {
          tdb.prepare("DELETE FROM tod_stats WHERE guild_id = ?").run(message.guild.id);
          return message.reply("🧹 Cleared all Truth or Dare leaderboard stats for this server.");
        }
        if (target) {
          tdb.prepare("DELETE FROM tod_stats WHERE guild_id = ? AND user_id = ?").run(message.guild.id, target.id);
          return message.reply(`🧹 Reset Truth or Dare stats for ${target}.`);
        }
        return message.reply(`Usage: \`${prefix}tod reset @user\` or \`${prefix}tod reset all\``);
      }
    }
  });

  // ── Button Interactions ──────────────────────────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    if (dmOnly && interaction.guildId) return;
    if (!interaction.isButton()) return;
    const id = interaction.customId;
    if (!id.startsWith("tod_")) return;
    const scopeGuildId = interaction.guildId || "dm";

    try {
      // Next Truth / Dare / Random
      if (id === "tod_next_truth" || id === "tod_next_dare" || id === "tod_next_random") {
        await interaction.deferReply();
        const nextType =
          id === "tod_next_truth" ? "truth" : id === "tod_next_dare" ? "dare" : Math.random() < 0.5 ? "truth" : "dare";
        const promptObj = await getPrompt(scopeGuildId, nextType);
        const sent = await interaction.editReply({
          embeds: [buildTodEmbed(nextType, promptObj, interaction.user)],
          components: [buildTodButtons(false)],
        });
        promptSessions.set(sent.id, {
          guildId: scopeGuildId,
          targetId: interaction.user.id,
          type: nextType,
          question: promptObj.question,
          resolved: false,
        });
        return;
      }

      // Mark Completed or Chicken Out
      if (id === "tod_complete" || id === "tod_skip") {
        const sess = promptSessions.get(interaction.message.id);
        if (!sess || sess.resolved) {
          return interaction.reply({ content: "ℹ️ This challenge has already been completed or skipped!", ephemeral: true });
        }
        if (interaction.user.id !== sess.targetId) {
          return interaction.reply({ content: `ℹ️ Only <@${sess.targetId}> can mark this challenge as done or skip it!`, ephemeral: true });
        }
        sess.resolved = true;
        const outcome = id === "tod_complete" ? sess.type : "skip";
        const stats = recordOutcome(sess.guildId, sess.targetId, outcome);
        const statusText =
          id === "tod_complete"
            ? `✅ **Completed by <@${sess.targetId}>!** (+${sess.type === "dare" ? 15 : 10} pts · 🔥 Streak: **${stats.streak}** · Total: **${stats.points} pts**)`
            : `🐔 **<@${sess.targetId}> chickened out!** (-2 pts · Streak reset)`;

        await interaction.update({
          content: statusText,
          components: [buildTodButtons(true)],
        });
        return;
      }

      // WYR & NHIE Voting
      if (id === "tod_vote_A" || id === "tod_vote_B") {
        const vs = voteSessions.get(interaction.message.id);
        if (!vs) {
          return interaction.reply({ content: "ℹ️ This poll expired — start a fresh one with `%wyr` or `%nhie`!", ephemeral: true });
        }
        if (id === "tod_vote_A") {
          vs.votesB.delete(interaction.user.id);
          vs.votesA.add(interaction.user.id);
        } else {
          vs.votesA.delete(interaction.user.id);
          vs.votesB.add(interaction.user.id);
        }
        const bar = buildBar(vs.votesA.size, vs.votesB.size);
        const embed =
          vs.mode === "wyr"
            ? new EmbedBuilder()
                .setColor(0x6366f1)
                .setTitle("⚖️ Would You Rather...")
                .setDescription(`🅰️ **${vs.optA}**\n\n*— OR —*\n\n🅱️ **${vs.optB}**\n\n${bar}`)
                .setFooter({ text: `Rating: ${vs.rating} • Click A or B to vote!` })
                .setTimestamp()
            : new EmbedBuilder()
                .setColor(0xf59e0b)
                .setTitle("🙋 Never Have I Ever...")
                .setDescription(`### ${vs.question}\n\n${bar}`)
                .setFooter({ text: `Rating: ${vs.rating} • Be honest!` })
                .setTimestamp();

        const row =
          vs.mode === "wyr"
            ? new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("tod_vote_A").setLabel(`Option A (${vs.votesA.size})`).setEmoji("🅰️").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId("tod_vote_B").setLabel(`Option B (${vs.votesB.size})`).setEmoji("🅱️").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId("tod_next_wyr").setLabel("Next WYR").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
              )
            : new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("tod_vote_A").setLabel(`I Have! (${vs.votesA.size})`).setEmoji("🙋").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId("tod_vote_B").setLabel(`Never (${vs.votesB.size})`).setEmoji("😇").setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId("tod_next_nhie").setLabel("Next NHIE").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
              );
        return interaction.update({ embeds: [embed], components: [row] });
      }

      if (id === "tod_next_wyr" || id === "tod_next_nhie") {
        await interaction.deferReply();
        const mode = id === "tod_next_wyr" ? "wyr" : "nhie";
        const promptObj = await getPrompt(scopeGuildId, mode);
        const [optA, optB] = mode === "wyr" ? splitWyrOptions(promptObj.question) : ["I Have!", "Never"];
        const embed =
          mode === "wyr"
            ? new EmbedBuilder()
                .setColor(0x6366f1)
                .setTitle("⚖️ Would You Rather...")
                .setDescription(`🅰️ **${optA}**\n\n*— OR —*\n\n🅱️ **${optB}**\n\n${buildBar(0, 0)}`)
                .setFooter({ text: `Rating: ${promptObj.rating}` })
            : new EmbedBuilder()
                .setColor(0xf59e0b)
                .setTitle("🙋 Never Have I Ever...")
                .setDescription(`### ${promptObj.question}\n\n${buildBar(0, 0)}`)
                .setFooter({ text: `Rating: ${promptObj.rating}` });
        const row =
          mode === "wyr"
            ? new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("tod_vote_A").setLabel("Option A (0)").setEmoji("🅰️").setStyle(ButtonStyle.Primary),
                new ButtonBuilder().setCustomId("tod_vote_B").setLabel("Option B (0)").setEmoji("🅱️").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId("tod_next_wyr").setLabel("Next WYR").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
              )
            : new ActionRowBuilder().addComponents(
                new ButtonBuilder().setCustomId("tod_vote_A").setLabel("I Have! (0)").setEmoji("🙋").setStyle(ButtonStyle.Danger),
                new ButtonBuilder().setCustomId("tod_vote_B").setLabel("Never (0)").setEmoji("😇").setStyle(ButtonStyle.Success),
                new ButtonBuilder().setCustomId("tod_next_nhie").setLabel("Next NHIE").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
              );
        const sent = await interaction.editReply({ embeds: [embed], components: [row] });
        voteSessions.set(sent.id, {
          mode,
          question: promptObj.question,
          optA,
          optB,
          rating: promptObj.rating,
          votesA: new Set(),
          votesB: new Set(),
        });
        return;
      }

      // Paranoia Peek & 50/50 Coin Flip
      if (id === "tod_paranoia_peek") {
        const ps = paranoiaSessions.get(interaction.message.id);
        if (!ps) return interaction.reply({ content: "ℹ️ This Paranoia round expired!", ephemeral: true });
        if (interaction.user.id !== ps.targetId) {
          return interaction.reply({ content: `🤫 Shhh! Only <@${ps.targetId}> is allowed to peek at the secret question!`, ephemeral: true });
        }
        return interaction.reply({
          content: `🕵️ **Your Secret Paranoia Question (ONLY YOU CAN SEE THIS):**\n> **${ps.question}**\n\nNow type your answer (a member's name) in chat, then press **🪙 Flip Coin**!`,
          ephemeral: true,
        });
      }

      if (id === "tod_paranoia_flip") {
        const ps = paranoiaSessions.get(interaction.message.id);
        if (!ps || ps.revealed) {
          return interaction.reply({ content: "ℹ️ The coin was already flipped for this round!", ephemeral: true });
        }
        ps.revealed = true;
        const heads = Math.random() < 0.5;
        const embed = new EmbedBuilder()
          .setColor(heads ? 0xef4444 : 0x22c55e)
          .setTitle(heads ? "🪙 HEADS — QUESTION REVEALED!" : "🪙 TAILS — SAFE! SECRET KEPT FOREVER!")
          .setDescription(
            heads
              ? `💥 **The secret question for <@${ps.targetId}> was:**\n### ${ps.question}`
              : `🤫 Lucky flip! <@${ps.targetId}>'s secret question stays a mystery forever!`,
          )
          .setTimestamp();
        const disabled = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("tod_paranoia_done").setLabel(heads ? "Heads — Revealed!" : "Tails — Secret Safe!").setEmoji("🪙").setStyle(ButtonStyle.Secondary).setDisabled(true),
        );
        return interaction.update({ embeds: [embed], components: [disabled] });
      }

      // Spin-the-Bottle Party Lobby
      if (id === "tod_party_join" || id === "tod_party_leave" || id === "tod_party_spin") {
        const lobby = partyLobbies.get(interaction.message.id);
        if (!lobby) {
          return interaction.reply({ content: `ℹ️ This party lobby expired — start a new one with \`${prefix}tod party\`!`, ephemeral: true });
        }
        if (id === "tod_party_join") {
          lobby.players.add(interaction.user.id);
          return interaction.update({
            embeds: [buildPartyEmbed(lobby)],
            components: [buildPartyButtons(lobby.players.size)],
          });
        }
        if (id === "tod_party_leave") {
          lobby.players.delete(interaction.user.id);
          return interaction.update({
            embeds: [buildPartyEmbed(lobby)],
            components: [buildPartyButtons(lobby.players.size)],
          });
        }
        if (id === "tod_party_spin") {
          const arr = Array.from(lobby.players);
          if (arr.length < 2) {
            return interaction.reply({ content: "Need at least **2 players** to spin the bottle!", ephemeral: true });
          }
          const askerIdx = Math.floor(Math.random() * arr.length);
          const askerId = arr[askerIdx];
          const remaining = arr.filter((uid) => uid !== askerId);
          const targetId = remaining[Math.floor(Math.random() * remaining.length)];
          lobby.lastTargetId = targetId;

          await interaction.update({
            embeds: [buildPartyEmbed(lobby, `🍾 **The bottle landed on <@${targetId}>!** (Spun by <@${askerId}>)`)],
            components: [buildPartyButtons(lobby.players.size)],
          });

          const turnEmbed = new EmbedBuilder()
            .setColor(0xec4899)
            .setTitle("🍾 Bottle Spun!")
            .setDescription(`<@${askerId}> spun the bottle and it landed on **<@${targetId}>**!\n\n<@${targetId}>, click **🟢 Truth**, **🔴 Dare**, or **🎲 Random** below!`);
          const sent = await interaction.followUp({
            content: `<@${targetId}> — Truth or Dare?!`,
            embeds: [turnEmbed],
            components: [buildTodButtons(true)],
          });
          promptSessions.set(sent.id, { guildId: lobby.guildId, targetId, type: "truth", resolved: true });
          return;
        }
      }
    } catch (err) {
      console.error("[TruthOrDare] Interaction error:", err.message);
    }
  });

  function shutdown() {
    try {
      tdb.close();
    } catch { }
  }

  return {
    db: tdb,
    fetchTodApi,
    getPrompt,
    addCustomPrompt,
    listCustomPrompts,
    deleteCustomPrompt,
    recordOutcome,
    getConfig,
    setConfig,
    shutdown,
  };
}

module.exports = {
  initTruthOrDareModule,
  fetchTodApi,
  FALLBACK_TRUTHS,
  FALLBACK_DARES,
};

// ============================================================================
// STANDALONE RUNNER (`node modules/truthOrDare.js`)
// ============================================================================
if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.TOD_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) {
    console.error("❌ Set DISCORD_TOKEN or TOD_BOT_TOKEN in .env to run Truth or Dare Bot standalone.");
    process.exit(1);
  }
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });
  const mod = initTruthOrDareModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => {
    console.log(`🎭 Standalone Truth or Dare Bot online as ${c.user.tag} (${c.guilds.cache.size} servers)`);
  });
  process.on("SIGINT", () => {
    mod.shutdown();
    process.exit(0);
  });
  client.login(token);
}
