// ============================================================================
// INTERACTIVE GAMES, CASINO, DAILY PUZZLES, CHANNEL GAMES & MINI-RPG MODULE
// Hooks directly into existing SQLite Coin Economy (user_xp.coins in db)
// Atomic anti-exploit bet handling, button UIs, TTL cleanup & tier permissions.
// Strictly coins/items only — NEVER grants Discord roles (respects rolePolicy).
// ============================================================================

const path = require("path");
const crypto = require("crypto");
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

// ============================================================================
// CURATED WORD & QUESTION BANKS
// ============================================================================

const WORDLE_WORDS = [
  "APPLE", "BRAVE", "CLOUD", "DELTA", "EAGLE", "FLAME", "GHOST", "HEART", "IVORY", "JOKER",
  "KNIFE", "LEMON", "MAGIC", "NIGHT", "OCEAN", "PIANO", "QUEEN", "RIVER", "STORM", "TIGER",
  "ULTRA", "VIVID", "WATER", "XENON", "YOUTH", "ZEBRA", "AMBER", "BLAZE", "CROWN", "DREAM",
  "EMBER", "FROST", "GLORY", "HONEY", "INDEX", "JEWEL", "KARMA", "LASER", "MANGO", "NOBLE",
  "ORBIT", "PRISM", "QUEST", "RADAR", "SHINE", "TEMPO", "UNITY", "VALOR", "WALTZ", "PIXEL",
  "CYBER", "LOGIC", "STACK", "CODER", "DEBUG", "ARRAY", "QUERY", "REACT", "SWIFT", "LINUX",
  "SHELL", "SPARK", "FORGE", "TITAN", "NEXUS", "PULSE", "DRIFT", "SOLAR", "LUNAR", "COMET",
  "CRANE", "FLINT", "GRAPE", "HASTE", "JELLY", "KOALA", "LOTUS", "MAPLE", "OASIS", "PEARL",
];

const HANGMAN_WORDS = [
  { word: "JAVASCRIPT", hint: "Popular web programming language" },
  { word: "ALGORITHM", hint: "Step-by-step problem-solving procedure" },
  { word: "MINECRAFT", hint: "Block-building sandbox game" },
  { word: "VALORANT", hint: "Tactical 5v5 hero shooter" },
  { word: "ASTRONOMY", hint: "Study of stars and galaxies" },
  { word: "CHOCOLATE", hint: "Sweet treat made from cacao" },
  { word: "LABYRINTH", hint: "A complicated maze" },
  { word: "HURRICANE", hint: "Powerful tropical rotating storm" },
  { word: "SYMPHONY", hint: "Extended musical composition for orchestra" },
  { word: "VOLCANO", hint: "Mountain that erupts molten lava" },
  { word: "PENGUIN", hint: "Flightless tuxedo-patterned bird" },
  { word: "DIAMOND", hint: "Hardest naturally occurring mineral" },
  { word: "DATABASE", hint: "Structured collection of stored data" },
  { word: "UNIVERSE", hint: "All of space, time, matter, and energy" },
  { word: "FIREWALL", hint: "Network security barrier" },
  { word: "PHANTOM", hint: "A ghostly apparition" },
  { word: "PARADOX", hint: "A seemingly self-contradictory statement" },
  { word: "SAMURAI", hint: "Feudal Japanese warrior" },
  { word: "NEBULA", hint: "Giant cloud of interstellar dust and gas" },
  { word: "ECLIPSE", hint: "One celestial body blocking another" },
];

const SCRAMBLE_WORDS = [
  "DISCORD", "GALAXY", "PYTHON", "RAINFALL", "CHAMPION", "KEYBOARD", "TREASURE", "QUANTUM",
  "SHADOW", "THUNDER", "VELOCITY", "CRYSTAL", "FORTUNE", "HORIZON", "MYSTERY", "NETWORK",
  "PHOENIX", "SPECTRUM", "TERMINAL", "VORTEX", "WARRIOR", "BLIZZARD", "COMPASS", "DIGITAL",
];

const TYPERACE_SENTENCES = [
  "The quick brown fox jumps over the lazy dog while coding at midnight.",
  "Fast fingers and sharp focus win every typing race in this server.",
  "Practice daily and your typing speed will climb past ninety words per minute.",
  "Clean code, strong security, and reliable servers keep communities thriving.",
  "A rolling stone gathers no moss, but a fast typist collects all the coins.",
  "Beneath the neon skyline, gamers and developers built a legendary Discord bot.",
];

const TRIVIA_BANK = [
  { cat: "coding", q: "Which data structure uses LIFO (Last In, First Out)?", opts: ["Queue", "Stack", "Linked List", "Hash Map"], ans: 1 },
  { cat: "coding", q: "What is the average time complexity of Binary Search?", opts: ["O(n)", "O(n²)", "O(log n)", "O(1)"], ans: 2 },
  { cat: "coding", q: "Which HTTP status code means 'Too Many Requests'?", opts: ["403", "404", "429", "502"], ans: 2 },
  { cat: "coding", q: "Which language runs natively in every web browser?", opts: ["Python", "JavaScript", "Rust", "C#"], ans: 1 },
  { cat: "coding", q: "What does SQL stand for?", opts: ["Structured Query Language", "Simple Queue Logic", "System Query Layer", "Standard Quick Link"], ans: 0 },
  { cat: "gaming", q: "In Minecraft, which material is required to mine Obsidian?", opts: ["Iron Pickaxe", "Gold Pickaxe", "Diamond Pickaxe", "Stone Pickaxe"], ans: 2 },
  { cat: "gaming", q: "Which company developed Valorant and League of Legends?", opts: ["Valve", "Blizzard", "Riot Games", "Epic Games"], ans: 2 },
  { cat: "gaming", q: "What is the highest competitive rank in Valorant?", opts: ["Immortal", "Radiant", "Global Elite", "Challenger"], ans: 1 },
  { cat: "gaming", q: "In GTA V, how many playable main protagonists are there?", opts: ["1", "2", "3", "4"], ans: 2 },
  { cat: "anime", q: "Who is the main protagonist of Naruto?", opts: ["Sasuke Uchiha", "Naruto Uzumaki", "Kakashi Hatake", "Itachi Uchiha"], ans: 1 },
  { cat: "anime", q: "In Death Note, what is the Shinigami's favorite food?", opts: ["Ramen", "Apples", "Oranges", "Bananas"], ans: 1 },
  { cat: "anime", q: "What is the name of Luffy's pirate crew in One Piece?", opts: ["Red Hair Pirates", "Straw Hat Pirates", "Heart Pirates", "Whitebeard Pirates"], ans: 1 },
  { cat: "anime", q: "Which anime features the Survey Corps fighting Titans?", opts: ["Demon Slayer", "Bleach", "Attack on Titan", "Jujutsu Kaisen"], ans: 2 },
  { cat: "science", q: "Which planet in our solar system has the most moons?", opts: ["Jupiter", "Saturn", "Uranus", "Neptune"], ans: 1 },
  { cat: "science", q: "What is the chemical symbol for Gold?", opts: ["Gd", "Go", "Ag", "Au"], ans: 3 },
  { cat: "science", q: "Roughly how fast does light travel in a vacuum?", opts: ["300,000 km/s", "150,000 km/s", "30,000 km/s", "1,000,000 km/s"], ans: 0 },
  { cat: "general", q: "Which country has the largest land area in the world?", opts: ["Canada", "China", "Russia", "USA"], ans: 2 },
  { cat: "general", q: "How many continents are there on Earth?", opts: ["5", "6", "7", "8"], ans: 2 },
  { cat: "general", q: "What is the capital city of Japan?", opts: ["Kyoto", "Osaka", "Tokyo", "Yokohama"], ans: 2 },
  { cat: "general", q: "Which ocean is the deepest on Earth?", opts: ["Atlantic", "Indian", "Arctic", "Pacific"], ans: 3 },
];

const TRUTHS = [
  "What is the most embarrassing thing you've ever sent in the wrong chat?",
  "Who in this server makes you laugh the most?",
  "What's a secret talent nobody here knows about?",
  "What is the longest time you've stayed awake gaming or studying?",
  "If you could master any skill instantly overnight, what would it be?",
  "What's the funniest excuse you've ever used to skip something?",
  "Which song do you secretly love but rarely admit?",
  "What's one goal you really want to achieve this year?",
];

const DARES = [
  "Speak only in emojis for the next 3 messages in this channel!",
  "Compliment the last person who typed before you in a dramatic movie trailer voice (text).",
  "Type your next message backwards without fixing typos.",
  "Drop a motivational quote in chat like you're a wise anime sensei.",
  "Challenge the next person who replies to a game of `%rps`!",
  "Change your status or drop your current favorite song link in chat.",
  "Tell the worst dad joke you know right now.",
  "Play one round of `%wordle` or `%trivia` right now and share the result!",
];

const WYR_QUESTIONS = [
  ["Have unlimited Discord Nitro forever", "Have 100,000 server coins right now"],
  ["Never lag in any game ever again", "Always get 100% on every exam without studying"],
  ["Be able to pause time for 1 hour a day", "Be able to teleport anywhere once a day"],
  ["Live without music for a year", "Live without video games for a year"],
  ["Always know when someone is lying", "Always get away with any lie"],
  ["Speak every human language fluently", "Master every programming language instantly"],
  ["Explore the deepest ocean", "Explore outer space on a starship"],
  ["Only eat spicy food forever", "Only eat sweet food forever"],
];

const RPG_LOOT = {
  fish: [
    { key: "boot", name: "🥾 Old Boot", rarity: "Common", value: 15, weight: 28 },
    { key: "sardine", name: "🐟 Silver Sardine", rarity: "Common", value: 35, weight: 30 },
    { key: "salmon", name: "🐠 Neon Salmon", rarity: "Uncommon", value: 75, weight: 20 },
    { key: "puffer", name: "🐡 Pufferfish", rarity: "Rare", value: 150, weight: 12 },
    { key: "shark", name: "🦈 Abyssal Shark", rarity: "Epic", value: 350, weight: 7 },
    { key: "leviathan", name: "🐉 Golden Leviathan", rarity: "Mythic", value: 1200, weight: 3 },
  ],
  hunt: [
    { key: "rabbit", name: "🐇 Forest Rabbit", rarity: "Common", value: 30, weight: 32 },
    { key: "boar", name: "🐗 Wild Boar", rarity: "Uncommon", value: 80, weight: 26 },
    { key: "wolf", name: "🐺 Shadow Wolf", rarity: "Rare", value: 170, weight: 18 },
    { key: "tiger", name: "🐅 Storm Tiger", rarity: "Epic", value: 380, weight: 10 },
    { key: "phoenix", name: "🔥 Ember Phoenix", rarity: "Legendary", value: 750, weight: 5 },
    { key: "dragon", name: "🐲 Starlight Dragon", rarity: "Mythic", value: 1500, weight: 2 },
  ],
  mine: [
    { key: "coal", name: "🪨 Raw Coal", rarity: "Common", value: 25, weight: 32 },
    { key: "iron", name: "⛓️ Iron Ore", rarity: "Uncommon", value: 70, weight: 26 },
    { key: "gold", name: "🪙 Gold Nugget", rarity: "Rare", value: 160, weight: 18 },
    { key: "emerald", name: "💚 Emerald Shard", rarity: "Epic", value: 360, weight: 10 },
    { key: "diamond", name: "💎 Pure Diamond", rarity: "Legendary", value: 800, weight: 5 },
    { key: "starcore", name: "✨ Cosmic Starcore", rarity: "Mythic", value: 1600, weight: 2 },
  ],
};

const HANGMAN_STAGES = [
  "```\n  +---+\n  |   |\n      |\n      |\n      |\n      |\n=========```",
  "```\n  +---+\n  |   |\n  O   |\n      |\n      |\n      |\n=========```",
  "```\n  +---+\n  |   |\n  O   |\n  |   |\n      |\n      |\n=========```",
  "```\n  +---+\n  |   |\n  O   |\n /|   |\n      |\n      |\n=========```",
  "```\n  +---+\n  |   |\n  O   |\n /|\\  |\n      |\n      |\n=========```",
  "```\n  +---+\n  |   |\n  O   |\n /|\\  |\n /    |\n      |\n=========```",
  "```\n  +---+\n  |   |\n  O   |\n /|\\  |\n / \\  |\n      |\n=========```",
];

function randId() {
  return crypto.randomBytes(4).toString("hex");
}

function fmtCoins(n) {
  return `${Number(n || 0).toLocaleString("en-US")} 🪙`;
}

// ============================================================================
// MAIN MODULE INITIALIZER
// ============================================================================

function initGamesModule(ctx) {
  const { client, db, prefix = "%" } = ctx;
  const gdbPath = path.join(__dirname, "..", "games.sqlite");
  const gdb = openSafeDatabase(gdbPath, { label: "games.sqlite" });

  gdb.exec(`
    CREATE TABLE IF NOT EXISTS game_config (
      guild_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      max_bet INTEGER NOT NULL DEFAULT 50000,
      game_channel_id TEXT,
      counting_channel_id TEXT,
      counting_current INTEGER NOT NULL DEFAULT 0,
      counting_last_user TEXT,
      counting_highscore INTEGER NOT NULL DEFAULT 0,
      wordchain_channel_id TEXT,
      wordchain_last_word TEXT,
      wordchain_last_user TEXT,
      wordchain_streak INTEGER NOT NULL DEFAULT 0,
      wordchain_highscore INTEGER NOT NULL DEFAULT 0,
      wordchain_used TEXT NOT NULL DEFAULT '[]',
      drops_enabled INTEGER NOT NULL DEFAULT 0,
      drops_channel_id TEXT,
      drops_counter INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS game_stats (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      wins INTEGER NOT NULL DEFAULT 0,
      losses INTEGER NOT NULL DEFAULT 0,
      ties INTEGER NOT NULL DEFAULT 0,
      coins_won INTEGER NOT NULL DEFAULT 0,
      coins_lost INTEGER NOT NULL DEFAULT 0,
      biggest_win INTEGER NOT NULL DEFAULT 0,
      wordle_wins INTEGER NOT NULL DEFAULT 0,
      wordle_streak INTEGER NOT NULL DEFAULT 0,
      trivia_wins INTEGER NOT NULL DEFAULT 0,
      counting_contrib INTEGER NOT NULL DEFAULT 0,
      rpg_gear_level INTEGER NOT NULL DEFAULT 1,
      PRIMARY KEY (guild_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS rpg_inventory (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      item_key TEXT NOT NULL,
      item_name TEXT NOT NULL,
      rarity TEXT NOT NULL,
      value INTEGER NOT NULL,
      qty INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, user_id, item_key)
    );
  `);

  // ============================================================================
  // ATOMIC WALLET BRIDGE (shares user_xp.coins in antinuke.sqlite!)
  // ============================================================================

  function ensureWalletUser(guildId, userId, username = "Unknown") {
    db.prepare(
      `INSERT INTO user_xp (guild_id, user_id, username, coins)
       VALUES (?, ?, ?, 0)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET username = COALESCE(excluded.username, user_xp.username)`,
    ).run(guildId, userId, username || "Unknown");
  }

  function getBalance(guildId, userId, username = "Unknown") {
    ensureWalletUser(guildId, userId, username);
    const row = db.prepare("SELECT coins FROM user_xp WHERE guild_id = ? AND user_id = ?").get(guildId, userId);
    return Number(row?.coins || 0);
  }

  function creditCoins(guildId, userId, amount, username = "Unknown") {
    const amt = Math.floor(Number(amount) || 0);
    if (amt <= 0) return getBalance(guildId, userId, username);
    ensureWalletUser(guildId, userId, username);
    db.prepare("UPDATE user_xp SET coins = coins + ? WHERE guild_id = ? AND user_id = ?").run(amt, guildId, userId);
    return getBalance(guildId, userId, username);
  }

  function tryDebitCoins(guildId, userId, amount, username = "Unknown") {
    const amt = Math.floor(Number(amount) || 0);
    if (amt < 0) return { ok: false, balance: getBalance(guildId, userId, username) };
    if (amt === 0) return { ok: true, balance: getBalance(guildId, userId, username) };
    ensureWalletUser(guildId, userId, username);
    const info = db
      .prepare("UPDATE user_xp SET coins = coins - ? WHERE guild_id = ? AND user_id = ? AND coins >= ?")
      .run(amt, guildId, userId, amt);
    return { ok: info.changes > 0, balance: getBalance(guildId, userId, username) };
  }

  // ============================================================================
  // CONFIG & STATS HELPERS
  // ============================================================================

  function getConfig(guildId) {
    let row = gdb.prepare("SELECT * FROM game_config WHERE guild_id = ?").get(guildId);
    if (!row) {
      gdb.prepare("INSERT INTO game_config (guild_id) VALUES (?)").run(guildId);
      row = gdb.prepare("SELECT * FROM game_config WHERE guild_id = ?").get(guildId);
    }
    return row;
  }

  function getStats(guildId, userId) {
    let row = gdb.prepare("SELECT * FROM game_stats WHERE guild_id = ? AND user_id = ?").get(guildId, userId);
    if (!row) {
      gdb.prepare("INSERT INTO game_stats (guild_id, user_id) VALUES (?, ?)").run(guildId, userId);
      row = gdb.prepare("SELECT * FROM game_stats WHERE guild_id = ? AND user_id = ?").get(guildId, userId);
    }
    return row;
  }

  function recordOutcome(guildId, userId, { win = 0, loss = 0, tie = 0, wonCoins = 0, lostCoins = 0, wordle = 0, trivia = 0 }) {
    getStats(guildId, userId);
    gdb.prepare(
      `UPDATE game_stats SET
         wins = wins + ?,
         losses = losses + ?,
         ties = ties + ?,
         coins_won = coins_won + ?,
         coins_lost = coins_lost + ?,
         biggest_win = MAX(biggest_win, ?),
         wordle_wins = wordle_wins + ?,
         wordle_streak = CASE WHEN ? > 0 THEN wordle_streak + 1 WHEN ? < 0 THEN 0 ELSE wordle_streak END,
         trivia_wins = trivia_wins + ?
       WHERE guild_id = ? AND user_id = ?`,
    ).run(win, loss, tie, wonCoins, lostCoins, wonCoins, wordle > 0 ? 1 : 0, wordle, wordle, trivia, guildId, userId);
  }

  function parseBet(raw, guildId, userId, username, allowZero = false) {
    const cfg = getConfig(guildId);
    const maxBet = Number(cfg.max_bet || 50000);
    if (!raw && allowZero) return { ok: true, bet: 0 };
    if (!raw) return { ok: false, error: "Specify a bet amount (e.g. `100`, `half`, or `all`)." };
    const low = String(raw).toLowerCase().trim();
    const bal = getBalance(guildId, userId, username);
    let bet = 0;
    if (low === "all" || low === "max") bet = Math.min(bal, maxBet);
    else if (low === "half") bet = Math.min(Math.floor(bal / 2), maxBet);
    else bet = parseInt(low.replace(/,/g, ""), 10);

    if (Number.isNaN(bet) || bet < (allowZero ? 0 : 1)) {
      return { ok: false, error: `Enter a valid bet between **${allowZero ? 0 : 1}** and **${maxBet.toLocaleString()}** coins.` };
    }
    if (bet > maxBet) {
      return { ok: false, error: `Maximum bet on this server is **${fmtCoins(maxBet)}**.` };
    }
    if (bet > bal) {
      return { ok: false, error: `You only have **${fmtCoins(bal)}** (claim \`${prefix}daily\` or play \`${prefix}trivia\` / \`${prefix}fish\` to earn coins!).` };
    }
    return { ok: true, bet };
  }

  // Active game state maps + cooldowns + TTL sweeper
  const activeGames = new Map(); // id -> session
  const cooldowns = new Map(); // `${guildId}:${userId}:${key}` -> expiresAt
  const activeCasinoPlayer = new Set(); // `${guildId}:${userId}`

  function checkCooldown(guildId, userId, key, ms) {
    const k = `${guildId}:${userId}:${key}`;
    const now = Date.now();
    const exp = cooldowns.get(k) || 0;
    if (now < exp) return Math.ceil((exp - now) / 1000);
    cooldowns.set(k, now + ms);
    return 0;
  }

  // Sweep stale games & expired cooldowns every 60s
  const cleaner = setInterval(() => {
    const now = Date.now();
    for (const [k, exp] of cooldowns.entries()) {
      if (now >= exp) cooldowns.delete(k);
    }
    for (const [id, g] of activeGames.entries()) {
      if (now - (g.createdAt || 0) > 6 * 60 * 1000) {
        if (g.timer) clearInterval(g.timer);
        if (g.timeout) clearTimeout(g.timeout);
        if (g.casinoLockKey) activeCasinoPlayer.delete(g.casinoLockKey);
        activeGames.delete(id);
      }
    }
  }, 60 * 1000);
  if (typeof cleaner.unref === "function") cleaner.unref();

  // ============================================================================
  // BLACKJACK HELPERS
  // ============================================================================

  function makeDeck() {
    const suits = ["♠️", "♥️", "♦️", "♣️"];
    const ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
    const deck = [];
    for (const s of suits) for (const r of ranks) deck.push({ r, s });
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    return deck;
  }

  function handValue(hand) {
    let total = 0;
    let aces = 0;
    for (const c of hand) {
      if (c.r === "A") { total += 11; aces++; }
      else if (["K", "Q", "J"].includes(c.r)) total += 10;
      else total += parseInt(c.r, 10);
    }
    while (total > 21 && aces > 0) {
      total -= 10;
      aces--;
    }
    return total;
  }

  function fmtHand(hand, hideSecond = false) {
    if (hideSecond && hand.length >= 2) {
      return `\`${hand[0].r}${hand[0].s}\` \`🂠\``;
    }
    return hand.map((c) => `\`${c.r}${c.s}\``).join(" ");
  }

  // ============================================================================
  // MINES MULTIPLIER HELPER
  // ============================================================================

  function minesMultiplier(safePicked, bombs) {
    if (safePicked <= 0) return 1.0;
    let mult = 1.0;
    for (let i = 0; i < safePicked; i++) {
      const remTiles = 20 - i;
      const remSafe = Math.max(1, 20 - bombs - i);
      mult *= remTiles / remSafe;
    }
    return Number((mult * 0.96).toFixed(2));
  }

  // ============================================================================
  // TIC-TAC-TOE AI & WIN CHECK
  // ============================================================================

  const TTT_LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];

  function checkTttWinner(board) {
    for (const [a, b, c] of TTT_LINES) {
      if (board[a] && board[a] === board[b] && board[a] === board[c]) return board[a];
    }
    if (board.every(Boolean)) return "TIE";
    return null;
  }

  function pickTttBotMove(board) {
    // Win if possible, block if needed, else center/corner/random
    for (const mark of ["O", "X"]) {
      for (const [a, b, c] of TTT_LINES) {
        const line = [board[a], board[b], board[c]];
        if (line.filter((v) => v === mark).length === 2 && line.includes(null)) {
          return [a, b, c][line.indexOf(null)];
        }
      }
    }
    if (!board[4]) return 4;
    const open = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
    return open[Math.floor(Math.random() * open.length)];
  }

  function renderTttComponents(gameId, board, disabled = false) {
    const rows = [];
    for (let r = 0; r < 3; r++) {
      const row = new ActionRowBuilder();
      for (let c = 0; c < 3; c++) {
        const idx = r * 3 + c;
        const val = board[idx];
        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`gm:ttt:${gameId}:${idx}`)
            .setLabel(val === "X" ? "✖" : val === "O" ? "◯" : "·")
            .setStyle(val === "X" ? ButtonStyle.Danger : val === "O" ? ButtonStyle.Primary : ButtonStyle.Secondary)
            .setDisabled(disabled || Boolean(val)),
        );
      }
      rows.push(row);
    }
    return rows;
  }

  // ============================================================================
  // CONNECT 4 HELPERS
  // ============================================================================

  function checkC4Winner(grid) {
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 7; c++) {
        const v = grid[r][c];
        if (!v) continue;
        for (const [dr, dc] of dirs) {
          let ok = true;
          for (let k = 1; k < 4; k++) {
            const nr = r + dr * k;
            const nc = c + dc * k;
            if (nr < 0 || nr >= 6 || nc < 0 || nc >= 7 || grid[nr][nc] !== v) { ok = false; break; }
          }
          if (ok) return v;
        }
      }
    }
    if (grid[0].every(Boolean)) return "TIE";
    return null;
  }

  function renderC4Board(grid) {
    const map = { 0: "⚫", 1: "🔴", 2: "🟡" };
    const lines = grid.map((row) => row.map((v) => map[v]).join(""));
    lines.push("1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣");
    return lines.join("\n");
  }

  function renderC4Buttons(gameId, grid, disabled = false) {
    const r1 = new ActionRowBuilder();
    const r2 = new ActionRowBuilder();
    for (let col = 0; col < 7; col++) {
      const btn = new ButtonBuilder()
        .setCustomId(`gm:c4:${gameId}:${col}`)
        .setLabel(`${col + 1}`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(disabled || grid[0][col] !== 0);
      if (col < 4) r1.addComponents(btn);
      else r2.addComponents(btn);
    }
    return [r1, r2];
  }

  // ============================================================================
  // 24/7 CHANNEL GAMES (Counting, Word Chain, Coin Drops)
  // ============================================================================

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    const cfg = getConfig(message.guild.id);
    if (!cfg.enabled) return;

    const text = message.content.trim();
    if (text.startsWith(prefix)) return; // Don't treat commands as counting/wordchain

    // 1) Counting channel
    if (cfg.counting_channel_id && message.channel.id === cfg.counting_channel_id) {
      if (!/^\d+$/.test(text)) return;
      const num = parseInt(text, 10);
      const expected = Number(cfg.counting_current || 0) + 1;

      if (cfg.counting_last_user === message.author.id) {
        gdb.prepare("UPDATE game_config SET counting_current = 0, counting_last_user = NULL WHERE guild_id = ?").run(message.guild.id);
        await message.react("❌").catch(() => {});
        return message.reply(`💥 ${message.author} counted twice in a row! Count reset to **0** (Next number: **1**). Best record: **${cfg.counting_highscore}**.`);
      }

      if (num !== expected) {
        gdb.prepare("UPDATE game_config SET counting_current = 0, counting_last_user = NULL WHERE guild_id = ?").run(message.guild.id);
        await message.react("❌").catch(() => {});
        return message.reply(`💥 Wrong number! Expected **${expected}** but got **${num}**. Count reset to **0** (Next: **1**). High Score: **${cfg.counting_highscore}**.`);
      }

      const newHigh = Math.max(Number(cfg.counting_highscore || 0), num);
      gdb.prepare("UPDATE game_config SET counting_current = ?, counting_last_user = ?, counting_highscore = ? WHERE guild_id = ?")
        .run(num, message.author.id, newHigh, message.guild.id);
      getStats(message.guild.id, message.author.id);
      gdb.prepare("UPDATE game_stats SET counting_contrib = counting_contrib + 1 WHERE guild_id = ? AND user_id = ?")
        .run(message.guild.id, message.author.id);

      await message.react(num % 100 === 0 ? "💯" : "✅").catch(() => {});
      if (num % 25 === 0) {
        creditCoins(message.guild.id, message.author.id, 50, message.author.username);
        message.channel.send(`🎉 Milestone **${num}** reached! ${message.author} earned **+50 🪙**!`).catch(() => {});
      }
      return;
    }

    // 2) Word Chain channel
    if (cfg.wordchain_channel_id && message.channel.id === cfg.wordchain_channel_id) {
      if (!/^[a-zA-Z]{2,24}$/.test(text)) return;
      const word = text.toLowerCase();
      let used = [];
      try { used = JSON.parse(cfg.wordchain_used || "[]"); } catch { used = []; }

      if (cfg.wordchain_last_user === message.author.id) {
        await message.react("❌").catch(() => {});
        return message.reply("⏳ Wait for someone else to play the next word!").then((m) => setTimeout(() => m.delete().catch(() => {}), 4000));
      }

      if (cfg.wordchain_last_word) {
        const needed = cfg.wordchain_last_word.slice(-1);
        if (word[0] !== needed) {
          gdb.prepare("UPDATE game_config SET wordchain_last_word = NULL, wordchain_last_user = NULL, wordchain_streak = 0, wordchain_used = '[]' WHERE guild_id = ?")
            .run(message.guild.id);
          await message.react("❌").catch(() => {});
          return message.reply(`💥 Word must start with **${needed.toUpperCase()}** (after **${cfg.wordchain_last_word}**)! Chain reset to **0**. High Score: **${cfg.wordchain_highscore}**.`);
        }
      }

      if (used.includes(word)) {
        gdb.prepare("UPDATE game_config SET wordchain_last_word = NULL, wordchain_last_user = NULL, wordchain_streak = 0, wordchain_used = '[]' WHERE guild_id = ?")
          .run(message.guild.id);
        await message.react("❌").catch(() => {});
        return message.reply(`💥 **${word}** was already used in this chain! Chain reset to **0**. High Score: **${cfg.wordchain_highscore}**.`);
      }

      const nextStreak = Number(cfg.wordchain_streak || 0) + 1;
      const nextHigh = Math.max(Number(cfg.wordchain_highscore || 0), nextStreak);
      used.push(word);
      if (used.length > 200) used = used.slice(-200);

      gdb.prepare(
        "UPDATE game_config SET wordchain_last_word = ?, wordchain_last_user = ?, wordchain_streak = ?, wordchain_highscore = ?, wordchain_used = ? WHERE guild_id = ?",
      ).run(word, message.author.id, nextStreak, nextHigh, JSON.stringify(used), message.guild.id);

      await message.react("✅").catch(() => {});
      if (nextStreak % 15 === 0) {
        creditCoins(message.guild.id, message.author.id, 40, message.author.username);
        message.channel.send(`🔥 **${nextStreak}-word chain!** ${message.author} earned **+40 🪙**! Next letter: **${word.slice(-1).toUpperCase()}**`).catch(() => {});
      }
      return;
    }

    // 3) Random Coin Drop Crates in active chat
    if (cfg.drops_enabled && (!cfg.drops_channel_id || cfg.drops_channel_id === message.channel.id)) {
      const nextCnt = Number(cfg.drops_counter || 0) + 1;
      if (nextCnt >= 45) {
        gdb.prepare("UPDATE game_config SET drops_counter = 0 WHERE guild_id = ?").run(message.guild.id);
        const dropId = randId();
        const prize = 50 + Math.floor(Math.random() * 151); // 50-200 coins
        activeGames.set(dropId, {
          type: "drop",
          guildId: message.guild.id,
          prize,
          claimed: false,
          createdAt: Date.now(),
        });
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gm:drop:${dropId}`)
            .setLabel(`Claim ${prize} Coins!`)
            .setEmoji("🎁")
            .setStyle(ButtonStyle.Success),
        );
        message.channel
          .send({
            embeds: [
              new EmbedBuilder()
                .setColor(0xfacc15)
                .setTitle("🎁 A Mystery Coin Crate Dropped!")
                .setDescription(`First person to click **Claim** wins **${fmtCoins(prize)}**!`),
            ],
            components: [row],
          })
          .catch(() => {});
      } else {
        gdb.prepare("UPDATE game_config SET drops_counter = ? WHERE guild_id = ?").run(nextCnt, message.guild.id);
      }
    }
  });

  // ============================================================================
  // INTERACTIVE BUTTON HANDLER FOR ALL GAMES
  // ============================================================================

  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton() || !interaction.guild) return;
    if (!interaction.customId.startsWith("gm:")) return;

    const parts = interaction.customId.split(":");
    const kind = parts[1];
    const gameId = parts[2];
    const action = parts[3];

    try {
      // --- Coin Drop ---
      if (kind === "drop") {
        const g = activeGames.get(gameId);
        if (!g || g.claimed) {
          return interaction.reply({ content: "💨 Too slow! This coin crate was already claimed.", ephemeral: true });
        }
        g.claimed = true;
        activeGames.delete(gameId);
        const bal = creditCoins(interaction.guild.id, interaction.user.id, g.prize, interaction.user.username);
        recordOutcome(interaction.guild.id, interaction.user.id, { win: 1, wonCoins: g.prize });
        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(0x22c55e)
              .setTitle("🎉 Coin Crate Claimed!")
              .setDescription(`${interaction.user} grabbed **${fmtCoins(g.prize)}**!\nNew Balance: **${fmtCoins(bal)}**`),
          ],
          components: [],
        });
      }

      // --- Truth or Dare buttons ---
      if (kind === "tod") {
        const mode = gameId === "random" ? (Math.random() < 0.5 ? "truth" : "dare") : gameId;
        const pool = mode === "truth" ? TRUTHS : DARES;
        const pick = pool[Math.floor(Math.random() * pool.length)];
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("gm:tod:truth").setLabel("Truth").setEmoji("💬").setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId("gm:tod:dare").setLabel("Dare").setEmoji("🔥").setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId("gm:tod:random").setLabel("Random").setEmoji("🎲").setStyle(ButtonStyle.Secondary),
        );
        return interaction.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(mode === "truth" ? 0x38bdf8 : 0xef4444)
              .setTitle(mode === "truth" ? "💬 TRUTH" : "🔥 DARE")
              .setDescription(`**${interaction.user}**, ${pick}`),
          ],
          components: [row],
        });
      }

      // --- Would You Rather vote buttons ---
      if (kind === "wyr") {
        const g = activeGames.get(gameId);
        if (!g) return interaction.reply({ content: "⏳ This poll has expired.", ephemeral: true });
        g.votesA.delete(interaction.user.id);
        g.votesB.delete(interaction.user.id);
        if (action === "a") g.votesA.add(interaction.user.id);
        else g.votesB.add(interaction.user.id);
        const aCnt = g.votesA.size;
        const bCnt = g.votesB.size;
        const tot = Math.max(1, aCnt + bCnt);
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`gm:wyr:${gameId}:a`).setLabel(`Option A (${aCnt})`).setStyle(ButtonStyle.Primary),
          new ButtonBuilder().setCustomId(`gm:wyr:${gameId}:b`).setLabel(`Option B (${bCnt})`).setStyle(ButtonStyle.Success),
        );
        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(0x8b5cf6)
              .setTitle("🤔 Would You Rather...")
              .setDescription(
                `🅰️ **${g.a}** — \`${aCnt}\` vote(s) (${Math.round((aCnt / tot) * 100)}%)\n\n` +
                  `🅱️ **${g.b}** — \`${bCnt}\` vote(s) (${Math.round((bCnt / tot) * 100)}%)`,
              )
              .setFooter({ text: `Total Votes: ${aCnt + bCnt}` }),
          ],
          components: [row],
        });
      }

      const g = activeGames.get(gameId);
      if (!g) {
        return interaction.reply({ content: "⏳ This game has already finished or expired.", ephemeral: true });
      }

      // --- Trivia ---
      if (kind === "trivia") {
        if (g.answered) return interaction.reply({ content: "Already answered!", ephemeral: true });
        if (interaction.user.id !== g.ownerId) {
          return interaction.reply({ content: "Only the person who started this trivia can answer!", ephemeral: true });
        }
        g.answered = true;
        if (g.timeout) clearTimeout(g.timeout);
        activeGames.delete(gameId);

        const picked = parseInt(action, 10);
        const correct = picked === g.item.ans;
        let desc = `**Q:** ${g.item.q}\n\n`;
        if (correct) {
          const reward = 75;
          const bal = creditCoins(interaction.guild.id, interaction.user.id, reward, interaction.user.username);
          recordOutcome(interaction.guild.id, interaction.user.id, { win: 1, wonCoins: reward, trivia: 1 });
          desc += `✅ **Correct!** Answer: **${g.item.opts[g.item.ans]}**\nReward: **+${fmtCoins(reward)}** • Balance: **${fmtCoins(bal)}**`;
        } else {
          recordOutcome(interaction.guild.id, interaction.user.id, { loss: 1 });
          desc += `❌ **Wrong!** You picked **${g.item.opts[picked]}**.\nCorrect answer: **${g.item.opts[g.item.ans]}**`;
        }
        return interaction.update({
          embeds: [new EmbedBuilder().setColor(correct ? 0x22c55e : 0xef4444).setTitle(`🧠 Trivia (${g.item.cat.toUpperCase()})`).setDescription(desc)],
          components: [],
        });
      }

      // --- Blackjack ---
      if (kind === "bj") {
        if (interaction.user.id !== g.playerId) {
          return interaction.reply({ content: "This isn't your Blackjack table!", ephemeral: true });
        }
        if (g.done) return interaction.reply({ content: "Round already ended.", ephemeral: true });

        if (action === "double") {
          const deb = tryDebitCoins(g.guildId, g.playerId, g.bet, interaction.user.username);
          if (!deb.ok) {
            return interaction.reply({ content: `❌ You need another **${fmtCoins(g.bet)}** to Double Down!`, ephemeral: true });
          }
          g.bet *= 2;
          g.player.push(g.deck.pop());
        } else if (action === "hit") {
          g.player.push(g.deck.pop());
        }

        const pVal = handValue(g.player);
        const finishNow = action === "stand" || action === "double" || pVal >= 21;

        if (!finishNow) {
          const row = new ActionRowBuilder().addComponents(
            new ButtonBuilder().setCustomId(`gm:bj:${gameId}:hit`).setLabel("Hit").setEmoji("🃏").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId(`gm:bj:${gameId}:stand`).setLabel("Stand").setEmoji("✋").setStyle(ButtonStyle.Secondary),
          );
          return interaction.update({
            embeds: [
              new EmbedBuilder()
                .setColor(0x38bdf8)
                .setTitle(`🃏 Blackjack — Bet: ${fmtCoins(g.bet)}`)
                .addFields(
                  { name: `Your Hand (${pVal})`, value: fmtHand(g.player), inline: true },
                  { name: `Dealer Hand (?)`, value: fmtHand(g.dealer, true), inline: true },
                ),
            ],
            components: [row],
          });
        }

        // Resolve dealer hand
        g.done = true;
        activeGames.delete(gameId);
        activeCasinoPlayer.delete(g.casinoLockKey);

        while (pVal <= 21 && handValue(g.dealer) < 17) {
          g.dealer.push(g.deck.pop());
        }
        const dVal = handValue(g.dealer);
        let title = "";
        let color = 0xef4444;
        let payout = 0;

        if (pVal > 21) {
          title = `💥 BUST! You lost ${fmtCoins(g.bet)}`;
          recordOutcome(g.guildId, g.playerId, { loss: 1, lostCoins: g.bet });
        } else if (dVal > 21 || pVal > dVal) {
          payout = g.bet * 2;
          creditCoins(g.guildId, g.playerId, payout, interaction.user.username);
          recordOutcome(g.guildId, g.playerId, { win: 1, wonCoins: g.bet });
          title = `🎉 YOU WIN! +${fmtCoins(g.bet)} (Payout: ${fmtCoins(payout)})`;
          color = 0x22c55e;
        } else if (pVal === dVal) {
          payout = g.bet;
          creditCoins(g.guildId, g.playerId, payout, interaction.user.username);
          recordOutcome(g.guildId, g.playerId, { tie: 1 });
          title = `🤝 PUSH! Bet refunded (${fmtCoins(g.bet)})`;
          color = 0xfacc15;
        } else {
          title = `😞 Dealer Wins! You lost ${fmtCoins(g.bet)}`;
          recordOutcome(g.guildId, g.playerId, { loss: 1, lostCoins: g.bet });
        }

        const newBal = getBalance(g.guildId, g.playerId, interaction.user.username);
        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(color)
              .setTitle(`🃏 Blackjack — ${title}`)
              .addFields(
                { name: `Your Hand (${pVal})`, value: fmtHand(g.player), inline: true },
                { name: `Dealer Hand (${dVal})`, value: fmtHand(g.dealer), inline: true },
              )
              .setFooter({ text: `Balance: ${fmtCoins(newBal)}` }),
          ],
          components: [],
        });
      }

      // --- Mines ---
      if (kind === "mines") {
        if (interaction.user.id !== g.playerId) {
          return interaction.reply({ content: "This isn't your Mines board!", ephemeral: true });
        }
        if (g.done) return interaction.reply({ content: "Game already ended.", ephemeral: true });

        if (action === "cashout") {
          g.done = true;
          activeGames.delete(gameId);
          activeCasinoPlayer.delete(g.casinoLockKey);
          const mult = minesMultiplier(g.revealed.size, g.bombs.size);
          const payout = Math.floor(g.bet * mult);
          const profit = Math.max(0, payout - g.bet);
          const bal = creditCoins(g.guildId, g.playerId, payout, interaction.user.username);
          recordOutcome(g.guildId, g.playerId, { win: 1, wonCoins: profit });
          return interaction.update({
            embeds: [
              new EmbedBuilder()
                .setColor(0x22c55e)
                .setTitle(`💎 Mines — Cashed Out at ${mult}x!`)
                .setDescription(`You won **${fmtCoins(payout)}** (Profit: **+${fmtCoins(profit)}**)!\nBalance: **${fmtCoins(bal)}**`),
            ],
            components: renderMinesBoard(gameId, g, true),
          });
        }

        const idx = parseInt(action, 10);
        if (g.revealed.has(idx)) return interaction.deferUpdate();

        if (g.bombs.has(idx)) {
          g.done = true;
          g.hitBomb = idx;
          activeGames.delete(gameId);
          activeCasinoPlayer.delete(g.casinoLockKey);
          recordOutcome(g.guildId, g.playerId, { loss: 1, lostCoins: g.bet });
          const bal = getBalance(g.guildId, g.playerId, interaction.user.username);
          return interaction.update({
            embeds: [
              new EmbedBuilder()
                .setColor(0xef4444)
                .setTitle("💣 BOOM! You hit a mine!")
                .setDescription(`Lost **${fmtCoins(g.bet)}** after revealing **${g.revealed.size}** gem(s).\nBalance: **${fmtCoins(bal)}**`),
            ],
            components: renderMinesBoard(gameId, g, true),
          });
        }

        g.revealed.add(idx);
        const mult = minesMultiplier(g.revealed.size, g.bombs.size);
        const currentPayout = Math.floor(g.bet * mult);

        // Auto-win if all safe tiles revealed
        if (g.revealed.size >= 20 - g.bombs.size) {
          g.done = true;
          activeGames.delete(gameId);
          activeCasinoPlayer.delete(g.casinoLockKey);
          const bal = creditCoins(g.guildId, g.playerId, currentPayout, interaction.user.username);
          recordOutcome(g.guildId, g.playerId, { win: 1, wonCoins: currentPayout - g.bet });
          return interaction.update({
            embeds: [
              new EmbedBuilder()
                .setColor(0x22c55e)
                .setTitle(`👑 PERFECT CLEAR! ${mult}x`)
                .setDescription(`You cleared EVERY gem and won **${fmtCoins(currentPayout)}**!\nBalance: **${fmtCoins(bal)}**`),
            ],
            components: renderMinesBoard(gameId, g, true),
          });
        }

        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(0x38bdf8)
              .setTitle(`💎 Mines (${g.bombs.size} 💣) — Bet: ${fmtCoins(g.bet)}`)
              .setDescription(`Gems Found: **${g.revealed.size}** • Current Multiplier: **${mult}x**\nCash Out Now: **${fmtCoins(currentPayout)}** *(click **Cash Out** below anytime!)*`),
          ],
          components: renderMinesBoard(gameId, g, false),
        });
      }

      // --- Crash ---
      if (kind === "crash") {
        if (interaction.user.id !== g.playerId) {
          return interaction.reply({ content: "This isn't your Crash rocket!", ephemeral: true });
        }
        if (g.done) return interaction.reply({ content: "Rocket already landed!", ephemeral: true });
        g.done = true;
        if (g.timer) clearInterval(g.timer);
        activeGames.delete(gameId);
        activeCasinoPlayer.delete(g.casinoLockKey);

        const payout = Math.floor(g.bet * g.mult);
        const profit = Math.max(0, payout - g.bet);
        const bal = creditCoins(g.guildId, g.playerId, payout, interaction.user.username);
        recordOutcome(g.guildId, g.playerId, { win: 1, wonCoins: profit });
        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(0x22c55e)
              .setTitle(`🚀 CASHED OUT AT ${g.mult.toFixed(2)}x!`)
              .setDescription(
                `Payout: **${fmtCoins(payout)}** (Profit: **+${fmtCoins(profit)}**)\n` +
                  `*(Rocket would have crashed at **${g.crashAt.toFixed(2)}x**)*\nBalance: **${fmtCoins(bal)}**`,
              ),
          ],
          components: [],
        });
      }

      // --- Heist Join ---
      if (kind === "heist") {
        if (g.done) return interaction.reply({ content: "The heist already started!", ephemeral: true });
        if (g.players.has(interaction.user.id)) {
          return interaction.reply({ content: "You're already on the heist crew!", ephemeral: true });
        }
        const deb = tryDebitCoins(g.guildId, interaction.user.id, g.bet, interaction.user.username);
        if (!deb.ok) {
          return interaction.reply({ content: `❌ You need **${fmtCoins(g.bet)}** to join this heist!`, ephemeral: true });
        }
        g.players.set(interaction.user.id, interaction.user.username);
        const crewList = Array.from(g.players.keys()).map((id) => `<@${id}>`).join(", ");
        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(0xf59e0b)
              .setTitle(`🏦 Bank Heist Recruiting! (Entry: ${fmtCoins(g.bet)})`)
              .setDescription(
                `Click **Join Heist** before the timer ends!\n` +
                  `More crew = higher success chance & bigger vault bonus!\n\n` +
                  `**Crew (${g.players.size}):** ${crewList}`,
              ),
          ],
          components: interaction.message.components,
        });
      }

      // --- RPS ---
      if (kind === "rps") {
        if (g.done) return interaction.reply({ content: "Round already ended.", ephemeral: true });
        const isP1 = interaction.user.id === g.p1;
        const isP2 = interaction.user.id === g.p2;
        if (!isP1 && !isP2) return interaction.reply({ content: "This isn't your RPS match!", ephemeral: true });

        if (isP1) g.pick1 = action;
        if (isP2) g.pick2 = action;

        if (!g.pick1 || !g.pick2) {
          return interaction.reply({ content: `✅ Locked in **${action.toUpperCase()}**! Waiting for opponent...`, ephemeral: true });
        }

        g.done = true;
        activeGames.delete(gameId);

        const emoji = { rock: "🪨", paper: "📄", scissors: "✂️" };
        let winner = "TIE";
        if (g.pick1 !== g.pick2) {
          if (
            (g.pick1 === "rock" && g.pick2 === "scissors") ||
            (g.pick1 === "paper" && g.pick2 === "rock") ||
            (g.pick1 === "scissors" && g.pick2 === "paper")
          ) winner = "P1";
          else winner = "P2";
        }

        let resultLine = "";
        if (winner === "TIE") {
          if (g.bet > 0) {
            creditCoins(g.guildId, g.p1, g.bet);
            if (!g.vsBot) creditCoins(g.guildId, g.p2, g.bet);
          }
          recordOutcome(g.guildId, g.p1, { tie: 1 });
          if (!g.vsBot) recordOutcome(g.guildId, g.p2, { tie: 1 });
          resultLine = g.bet > 0 ? `🤝 **It's a Tie!** Bets refunded (${fmtCoins(g.bet)}).` : "🤝 **It's a Tie!**";
        } else if (winner === "P1") {
          const pot = g.bet * 2;
          if (pot > 0) creditCoins(g.guildId, g.p1, pot);
          recordOutcome(g.guildId, g.p1, { win: 1, wonCoins: g.bet });
          if (!g.vsBot) recordOutcome(g.guildId, g.p2, { loss: 1, lostCoins: g.bet });
          resultLine = `🏆 <@${g.p1}> **WINS!**${g.bet > 0 ? ` (+${fmtCoins(g.bet)})` : ""}`;
        } else {
          const pot = g.bet * 2;
          if (!g.vsBot && pot > 0) creditCoins(g.guildId, g.p2, pot);
          recordOutcome(g.guildId, g.p1, { loss: 1, lostCoins: g.bet });
          if (!g.vsBot) recordOutcome(g.guildId, g.p2, { win: 1, wonCoins: g.bet });
          resultLine = g.vsBot
            ? `🤖 **Bot WINS!**${g.bet > 0 ? ` (-${fmtCoins(g.bet)})` : ""}`
            : `🏆 <@${g.p2}> **WINS!**${g.bet > 0 ? ` (+${fmtCoins(g.bet)})` : ""}`;
        }

        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(winner === "TIE" ? 0xfacc15 : 0x22c55e)
              .setTitle("🪨📄✂️ Rock Paper Scissors — Result")
              .setDescription(
                `<@${g.p1}> picked ${emoji[g.pick1]} **${g.pick1.toUpperCase()}**\n` +
                  `${g.vsBot ? "🤖 Bot" : `<@${g.p2}>`} picked ${emoji[g.pick2]} **${g.pick2.toUpperCase()}**\n\n${resultLine}`,
              ),
          ],
          components: [],
        });
      }

      // --- Quickdraw Duel ---
      if (kind === "qd") {
        if (g.done) return interaction.reply({ content: "Duel already ended.", ephemeral: true });
        if (interaction.user.id !== g.p1 && interaction.user.id !== g.p2) {
          return interaction.reply({ content: "This isn't your duel!", ephemeral: true });
        }
        g.done = true;
        if (g.timeout) clearTimeout(g.timeout);
        activeGames.delete(gameId);

        const clicker = interaction.user.id;
        const other = clicker === g.p1 ? g.p2 : g.p1;
        const winnerId = g.ready ? clicker : other;
        const loserId = g.ready ? other : clicker;
        const reactMs = g.ready ? Date.now() - g.readyAt : 0;

        if (g.bet > 0) creditCoins(g.guildId, winnerId, g.bet * 2);
        recordOutcome(g.guildId, winnerId, { win: 1, wonCoins: g.bet });
        recordOutcome(g.guildId, loserId, { loss: 1, lostCoins: g.bet });

        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(g.ready ? 0x22c55e : 0xef4444)
              .setTitle("🤠 Quickdraw Duel — Result")
              .setDescription(
                g.ready
                  ? `⚡ <@${winnerId}> fired first in **${reactMs}ms** and WINS!${g.bet > 0 ? ` (+${fmtCoins(g.bet)})` : ""}`
                  : `🚫 <@${loserId}> fired **TOO EARLY**! <@${winnerId}> wins by forfeit!${g.bet > 0 ? ` (+${fmtCoins(g.bet)})` : ""}`,
              ),
          ],
          components: [],
        });
      }

      // --- Tic-Tac-Toe ---
      if (kind === "ttt") {
        if (g.done) return interaction.reply({ content: "Game already ended.", ephemeral: true });
        const curPlayerId = g.turn === "X" ? g.p1 : g.p2;
        if (interaction.user.id !== curPlayerId) {
          return interaction.reply({ content: "It's not your turn!", ephemeral: true });
        }
        const idx = parseInt(action, 10);
        if (g.board[idx]) return interaction.deferUpdate();
        g.board[idx] = g.turn;

        let win = checkTttWinner(g.board);
        if (!win && g.vsBot) {
          const botMove = pickTttBotMove(g.board);
          if (botMove !== undefined) g.board[botMove] = "O";
          win = checkTttWinner(g.board);
        } else if (!win) {
          g.turn = g.turn === "X" ? "O" : "X";
        }

        if (win) {
          g.done = true;
          activeGames.delete(gameId);
          let desc = "";
          if (win === "TIE") {
            if (g.bet > 0) {
              creditCoins(g.guildId, g.p1, g.bet);
              if (!g.vsBot) creditCoins(g.guildId, g.p2, g.bet);
            }
            recordOutcome(g.guildId, g.p1, { tie: 1 });
            if (!g.vsBot) recordOutcome(g.guildId, g.p2, { tie: 1 });
            desc = `🤝 **Draw!**${g.bet > 0 ? ` Bets refunded (${fmtCoins(g.bet)}).` : ""}`;
          } else {
            const winId = win === "X" ? g.p1 : g.p2;
            const loseId = win === "X" ? g.p2 : g.p1;
            if (g.bet > 0 && winId !== "BOT") creditCoins(g.guildId, winId, g.bet * 2);
            if (winId !== "BOT") recordOutcome(g.guildId, winId, { win: 1, wonCoins: g.bet });
            if (loseId !== "BOT") recordOutcome(g.guildId, loseId, { loss: 1, lostCoins: g.bet });
            desc = winId === "BOT"
              ? `🤖 **Bot (◯) wins!**${g.bet > 0 ? ` (-${fmtCoins(g.bet)})` : ""}`
              : `🏆 <@${winId}> (**${win}**) **WINS!**${g.bet > 0 ? ` (+${fmtCoins(g.bet)})` : ""}`;
          }
          return interaction.update({
            embeds: [new EmbedBuilder().setColor(win === "TIE" ? 0xfacc15 : 0x22c55e).setTitle("❌⭕ Tic-Tac-Toe — Finished").setDescription(desc)],
            components: renderTttComponents(gameId, g.board, true),
          });
        }

        const nextMention = g.turn === "X" ? `<@${g.p1}> (✖)` : `<@${g.p2}> (◯)`;
        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(0x38bdf8)
              .setTitle(`❌⭕ Tic-Tac-Toe${g.bet > 0 ? ` — Pot: ${fmtCoins(g.bet * 2)}` : ""}`)
              .setDescription(`Turn: **${nextMention}**`),
          ],
          components: renderTttComponents(gameId, g.board, false),
        });
      }

      // --- Connect 4 ---
      if (kind === "c4") {
        if (g.done) return interaction.reply({ content: "Game already ended.", ephemeral: true });
        const curPlayerId = g.turn === 1 ? g.p1 : g.p2;
        if (interaction.user.id !== curPlayerId) {
          return interaction.reply({ content: "It's not your turn!", ephemeral: true });
        }
        const col = parseInt(action, 10);
        let placedRow = -1;
        for (let r = 5; r >= 0; r--) {
          if (g.grid[r][col] === 0) { placedRow = r; break; }
        }
        if (placedRow < 0) return interaction.deferUpdate();
        g.grid[placedRow][col] = g.turn;

        const win = checkC4Winner(g.grid);
        if (win) {
          g.done = true;
          activeGames.delete(gameId);
          let desc = "";
          if (win === "TIE") {
            if (g.bet > 0) {
              creditCoins(g.guildId, g.p1, g.bet);
              creditCoins(g.guildId, g.p2, g.bet);
            }
            recordOutcome(g.guildId, g.p1, { tie: 1 });
            recordOutcome(g.guildId, g.p2, { tie: 1 });
            desc = `🤝 **Draw!**${g.bet > 0 ? ` Bets refunded.` : ""}`;
          } else {
            const winId = win === 1 ? g.p1 : g.p2;
            const loseId = win === 1 ? g.p2 : g.p1;
            if (g.bet > 0) creditCoins(g.guildId, winId, g.bet * 2);
            recordOutcome(g.guildId, winId, { win: 1, wonCoins: g.bet });
            recordOutcome(g.guildId, loseId, { loss: 1, lostCoins: g.bet });
            desc = `🏆 <@${winId}> (${win === 1 ? "🔴" : "🟡"}) **WINS!**${g.bet > 0 ? ` (+${fmtCoins(g.bet)})` : ""}`;
          }
          return interaction.update({
            embeds: [
              new EmbedBuilder()
                .setColor(win === "TIE" ? 0xfacc15 : 0x22c55e)
                .setTitle("🔴🟡 Connect 4 — Finished")
                .setDescription(`${desc}\n\n${renderC4Board(g.grid)}`),
            ],
            components: renderC4Buttons(gameId, g.grid, true),
          });
        }

        g.turn = g.turn === 1 ? 2 : 1;
        const nextMention = g.turn === 1 ? `<@${g.p1}> (🔴)` : `<@${g.p2}> (🟡)`;
        return interaction.update({
          embeds: [
            new EmbedBuilder()
              .setColor(0x38bdf8)
              .setTitle(`🔴🟡 Connect 4${g.bet > 0 ? ` — Pot: ${fmtCoins(g.bet * 2)}` : ""}`)
              .setDescription(`Turn: **${nextMention}**\n\n${renderC4Board(g.grid)}`),
          ],
          components: renderC4Buttons(gameId, g.grid, false),
        });
      }
    } catch { }
  });

  // Helper to render 5x5 Mines grid (Discord allows max 5 rows x 5 buttons -> we use 4x5 = 20 tiles + 1 cashout row OR 5 rows where tile 24 isn't needed! Better: 4x5 = 20 tiles + row 5 = Cash Out button! Let's use 20-tile 4x5 grid so Cash Out button is ALWAYS clickable!)
  function renderMinesBoard(gameId, g, revealAll = false) {
    const rows = [];
    for (let r = 0; r < 4; r++) {
      const row = new ActionRowBuilder();
      for (let c = 0; c < 5; c++) {
        const idx = r * 5 + c;
        const isRev = g.revealed.has(idx);
        const isBomb = g.bombs.has(idx);
        let label = "▪";
        let style = ButtonStyle.Secondary;
        if (isRev) { label = "💎"; style = ButtonStyle.Success; }
        else if (revealAll && isBomb) { label = idx === g.hitBomb ? "💥" : "💣"; style = ButtonStyle.Danger; }
        else if (revealAll) { label = "·"; style = ButtonStyle.Secondary; }

        row.addComponents(
          new ButtonBuilder()
            .setCustomId(`gm:mines:${gameId}:${idx}`)
            .setLabel(label)
            .setStyle(style)
            .setDisabled(revealAll || isRev),
        );
      }
      rows.push(row);
    }
    const mult = minesMultiplier(g.revealed.size, g.bombs.size);
    const cashRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`gm:mines:${gameId}:cashout`)
        .setLabel(g.revealed.size > 0 ? `Cash Out (${Math.floor(g.bet * mult).toLocaleString()} coins • ${mult}x)` : "Pick a tile first")
        .setEmoji("💰")
        .setStyle(ButtonStyle.Primary)
        .setDisabled(revealAll || g.revealed.size === 0),
    );
    rows.push(cashRow);
    return rows;
  }

  // ============================================================================
  // COMMAND HANDLER
  // ============================================================================

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    const content = message.content.trim();
    if (!content.startsWith(prefix)) return;

    const args = content.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    const gameCmds = [
      "games", "counting", "wordchain", "drops",
      "ttt", "tictactoe", "c4", "connect4", "rps", "quickdraw", "qd",
      "bj", "blackjack", "mines", "crash", "cf", "coinflip", "slots", "roulette", "heist",
      "wordle", "hangman", "trivia", "scramble", "typerace",
      "fish", "hunt", "mine", "inv", "inventory", "sell", "upgrade",
      "gamestats", "gamelb",
    ];
    if (!gameCmds.includes(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    if (!["games", "counting", "wordchain", "drops"].includes(cmd)) {
      message = await channelRouter.prepareFeatureMessage(message, "games");
      if (!message) return;
    }

    const guildId = message.guild.id;
    const userId = message.author.id;
    const cfg = getConfig(guildId);

    // ==================== ADMIN / WHITELIST CONFIG ====================

    if (cmd === "games") {
      const sub = (args[1] || "status").toLowerCase();
      if (sub === "status") {
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(0x6366f1)
              .setTitle("🎮 Server Games Configuration")
              .addFields(
                { name: "Status", value: cfg.enabled ? "🟢 Enabled" : "🔴 Disabled", inline: true },
                { name: "Max Bet", value: fmtCoins(cfg.max_bet), inline: true },
                { name: "Games Channel", value: cfg.game_channel_id ? `<#${cfg.game_channel_id}>` : "_Any channel_", inline: true },
                { name: "Counting Channel", value: cfg.counting_channel_id ? `<#${cfg.counting_channel_id}> (Current: **${cfg.counting_current}**, Best: **${cfg.counting_highscore}**)` : "_Not set_" },
                { name: "Word Chain Channel", value: cfg.wordchain_channel_id ? `<#${cfg.wordchain_channel_id}> (Streak: **${cfg.wordchain_streak}**, Best: **${cfg.wordchain_highscore}**)` : "_Not set_" },
                { name: "Coin Drops", value: cfg.drops_enabled ? `🟢 ON (${cfg.drops_channel_id ? `<#${cfg.drops_channel_id}>` : "Any active channel"})` : "🔴 OFF" },
              ),
          ],
        });
      }
      if (sub === "on" || sub === "enable" || sub === "off" || sub === "disable") {
        if (!(await perms.requireTierMessage(message, "admin", "toggle server games"))) return;
        const en = sub === "on" || sub === "enable" ? 1 : 0;
        gdb.prepare("UPDATE game_config SET enabled = ? WHERE guild_id = ?").run(en, guildId);
        return message.reply(`🎮 Games module is now **${en ? "🟢 ENABLED" : "🔴 DISABLED"}**.`);
      }
      if (sub === "maxbet") {
        if (!(await perms.requireTierMessage(message, "admin", "change max game bet"))) return;
        const val = parseInt(args[2], 10);
        if (Number.isNaN(val) || val < 100 || val > 10000000) {
          return message.reply(`Usage: \`${prefix}games maxbet <100 - 10000000>\``);
        }
        gdb.prepare("UPDATE game_config SET max_bet = ? WHERE guild_id = ?").run(val, guildId);
        return message.reply(`🪙 Max game bet set to **${fmtCoins(val)}**.`);
      }
      if (sub === "channel") {
        if (!(await perms.requireTierMessage(message, "admin", "set dedicated games channel"))) return;
        if ((args[2] || "").toLowerCase() === "any" || (args[2] || "").toLowerCase() === "clear") {
          gdb.prepare("UPDATE game_config SET game_channel_id = NULL WHERE guild_id = ?").run(guildId);
          return message.reply("✅ Games can now be played in **any channel**.");
        }
        const ch = message.mentions.channels.first();
        if (!ch) return message.reply(`Usage: \`${prefix}games channel #games\` or \`${prefix}games channel any\``);
        gdb.prepare("UPDATE game_config SET game_channel_id = ? WHERE guild_id = ?").run(ch.id, guildId);
        return message.reply(`🎮 Games restricted to ${ch} (Admins/Whitelisted can play anywhere).`);
      }
      if (sub === "reset") {
        if (!(await perms.requireTierMessage(message, "whitelist", "reset game stats and inventories"))) return;
        const target = message.mentions.users.first();
        if ((args[2] || "").toLowerCase() === "all") {
          gdb.prepare("DELETE FROM game_stats WHERE guild_id = ?").run(guildId);
          gdb.prepare("DELETE FROM rpg_inventory WHERE guild_id = ?").run(guildId);
          return message.reply("🗑️ Reset **ALL** game stats & RPG inventories for this server.");
        }
        if (target) {
          gdb.prepare("DELETE FROM game_stats WHERE guild_id = ? AND user_id = ?").run(guildId, target.id);
          gdb.prepare("DELETE FROM rpg_inventory WHERE guild_id = ? AND user_id = ?").run(guildId, target.id);
          return message.reply(`🗑️ Reset game stats & RPG inventory for ${target}.`);
        }
        return message.reply(`Usage: \`${prefix}games reset @User\` or \`${prefix}games reset all\``);
      }
      return message.reply(`Usage: \`${prefix}games <status|on|off|maxbet <amt>|channel #ch|reset @User|all>\``);
    }

    if (cmd === "counting") {
      const sub = (args[1] || "status").toLowerCase();
      if (sub === "status") {
        return message.reply(
          cfg.counting_channel_id
            ? `🔢 **Counting Channel:** <#${cfg.counting_channel_id}> • Current: **${cfg.counting_current}** • High Score: **${cfg.counting_highscore}**`
            : `🔴 Counting is not configured. Admin: \`${prefix}counting set #counting\``,
        );
      }
      if (!(await perms.requireTierMessage(message, "admin", "configure counting channel"))) return;
      if (sub === "off" || sub === "disable") {
        gdb.prepare("UPDATE game_config SET counting_channel_id = NULL WHERE guild_id = ?").run(guildId);
        return message.reply("🔴 Counting channel disabled.");
      }
      const ch = message.mentions.channels.first() || message.channel;
      gdb.prepare("UPDATE game_config SET counting_channel_id = ?, counting_current = 0, counting_last_user = NULL WHERE guild_id = ?")
        .run(ch.id, guildId);
      return message.reply(`🔢 Counting channel set to ${ch}! Start counting from **1**!`);
    }

    if (cmd === "wordchain") {
      const sub = (args[1] || "status").toLowerCase();
      if (sub === "status") {
        return message.reply(
          cfg.wordchain_channel_id
            ? `🔤 **Word Chain Channel:** <#${cfg.wordchain_channel_id}> • Streak: **${cfg.wordchain_streak}** • Best: **${cfg.wordchain_highscore}**${cfg.wordchain_last_word ? ` • Last word: **${cfg.wordchain_last_word}**` : ""}`
            : `🔴 Word Chain is not configured. Admin: \`${prefix}wordchain set #word-chain\``,
        );
      }
      if (!(await perms.requireTierMessage(message, "admin", "configure word chain channel"))) return;
      if (sub === "off" || sub === "disable") {
        gdb.prepare("UPDATE game_config SET wordchain_channel_id = NULL WHERE guild_id = ?").run(guildId);
        return message.reply("🔴 Word Chain channel disabled.");
      }
      const ch = message.mentions.channels.first() || message.channel;
      gdb.prepare("UPDATE game_config SET wordchain_channel_id = ?, wordchain_last_word = NULL, wordchain_last_user = NULL, wordchain_streak = 0, wordchain_used = '[]' WHERE guild_id = ?")
        .run(ch.id, guildId);
      return message.reply(`🔤 Word Chain channel set to ${ch}! Type any English word to start!`);
    }

    if (cmd === "drops") {
      const sub = (args[1] || "status").toLowerCase();
      if (sub === "status") {
        return message.reply(
          `🎁 **Random Coin Drops:** ${cfg.drops_enabled ? "🟢 ON" : "🔴 OFF"} • Channel: ${cfg.drops_channel_id ? `<#${cfg.drops_channel_id}>` : "Any active channel"}`,
        );
      }
      if (!(await perms.requireTierMessage(message, "admin", "configure coin drops"))) return;
      if (sub === "on" || sub === "enable") {
        const ch = message.mentions.channels.first();
        gdb.prepare("UPDATE game_config SET drops_enabled = 1, drops_channel_id = ? WHERE guild_id = ?")
          .run(ch ? ch.id : cfg.drops_channel_id, guildId);
        return message.reply(`🎁 Coin Drops **ENABLED**${ch ? ` in ${ch}` : ""}! Crates spawn automatically in active chat.`);
      }
      if (sub === "off" || sub === "disable") {
        gdb.prepare("UPDATE game_config SET drops_enabled = 0 WHERE guild_id = ?").run(guildId);
        return message.reply("🔴 Coin Drops disabled.");
      }
      if (sub === "channel") {
        const ch = message.mentions.channels.first();
        gdb.prepare("UPDATE game_config SET drops_channel_id = ?, drops_enabled = 1 WHERE guild_id = ?")
          .run(ch ? ch.id : null, guildId);
        return message.reply(ch ? `🎁 Coin Drops locked to ${ch}.` : "🎁 Coin Drops set to any active channel.");
      }
      return message.reply(`Usage: \`${prefix}drops <on|off|channel #ch|status>\``);
    }

    // Check enabled & dedicated channel gate (Admins/Whitelist bypass channel restriction)
    if (!cfg.enabled) {
      return message.reply("🔴 Games are currently disabled on this server.");
    }
    if (cfg.game_channel_id && message.channel.id !== cfg.game_channel_id && !perms.isAdmin(message.member, userId)) {
      return message.reply(`🎮 Please play games in <#${cfg.game_channel_id}>!`);
    }

    // ==================== GAME STATS & LEADERBOARD ====================

    if (cmd === "gamestats") {
      const target = message.mentions.users.first() || message.author;
      const st = getStats(guildId, target.id);
      const total = st.wins + st.losses + st.ties;
      const wr = total > 0 ? ((st.wins / total) * 100).toFixed(1) : "0.0";
      const bal = getBalance(guildId, target.id, target.username);
      const net = st.coins_won - st.coins_lost;

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setAuthor({ name: `${target.username} — Arcade Profile`, iconURL: target.displayAvatarURL({ size: 128 }) })
            .addFields(
              { name: "🪙 Wallet", value: fmtCoins(bal), inline: true },
              { name: "🏆 Record", value: `${st.wins}W / ${st.losses}L / ${st.ties}T (${wr}%)`, inline: true },
              { name: "💰 Net Profit", value: `${net >= 0 ? "+" : ""}${net.toLocaleString()} 🪙`, inline: true },
              { name: "🔥 Biggest Win", value: fmtCoins(st.biggest_win), inline: true },
              { name: "🟩 Wordle", value: `${st.wordle_wins} wins (Streak: ${st.wordle_streak})`, inline: true },
              { name: "🧠 Trivia / 🎣 RPG", value: `${st.trivia_wins} trivia • Gear Lv.${st.rpg_gear_level}`, inline: true },
            )
            .setTimestamp(),
        ],
      });
    }

    if (cmd === "gamelb") {
      const mode = (args[1] || "wins").toLowerCase();
      const colMap = { wins: "wins", coins: "coins_won", wordle: "wordle_wins", trivia: "trivia_wins", counting: "counting_contrib" };
      const col = colMap[mode] || "wins";
      const rows = gdb
        .prepare(`SELECT * FROM game_stats WHERE guild_id = ? AND ${col} > 0 ORDER BY ${col} DESC LIMIT 12`)
        .all(guildId);
      const medals = ["🥇", "🥈", "🥉"];
      const lines = rows.length
        ? rows.map((r, i) => `${medals[i] || `\`${i + 1}.\``} <@${r.user_id}> — **${Number(r[col]).toLocaleString()}** ${mode === "coins" ? "🪙 won" : mode}`).join("\n")
        : "_No game stats recorded yet! Try `%bj`, `%wordle`, `%trivia`, or `%fish`._";
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xf59e0b)
            .setTitle(`🏆 Arcade Leaderboard — ${mode.toUpperCase()}`)
            .setDescription(lines)
            .setFooter({ text: `Modes: ${prefix}gamelb wins | coins | wordle | trivia | counting` }),
        ],
      });
    }

    // ==================== CASINO GAMES ====================

    if (cmd === "cf" || cmd === "coinflip") {
      const cd = checkCooldown(guildId, userId, "cf", 2500);
      if (cd > 0) return message.reply(`⏳ Wait **${cd}s** before flipping again.`);
      const parsed = parseBet(args[1], guildId, userId, message.author.username);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}\nUsage: \`${prefix}cf <bet> <heads|tails>\``);

      const pickRaw = (args[2] || "heads").toLowerCase();
      const pick = pickRaw.startsWith("t") ? "tails" : "heads";
      const deb = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
      if (!deb.ok) return message.reply("❌ Not enough coins!");

      const flip = Math.random() < 0.5 ? "heads" : "tails";
      const won = flip === pick;
      let bal = deb.balance;
      if (won) {
        bal = creditCoins(guildId, userId, parsed.bet * 2, message.author.username);
        recordOutcome(guildId, userId, { win: 1, wonCoins: parsed.bet });
      } else {
        recordOutcome(guildId, userId, { loss: 1, lostCoins: parsed.bet });
      }

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(won ? 0x22c55e : 0xef4444)
            .setTitle(`🪙 Coinflip — Landed on ${flip.toUpperCase()}!`)
            .setDescription(
              `You picked **${pick.toUpperCase()}**.\n` +
                (won ? `🎉 You won **+${fmtCoins(parsed.bet)}**!` : `💸 You lost **-${fmtCoins(parsed.bet)}**.`) +
                `\nBalance: **${fmtCoins(bal)}**`,
            ),
        ],
      });
    }

    if (cmd === "slots") {
      const cd = checkCooldown(guildId, userId, "slots", 3000);
      if (cd > 0) return message.reply(`⏳ Wait **${cd}s** before spinning again.`);
      const parsed = parseBet(args[1], guildId, userId, message.author.username);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}\nUsage: \`${prefix}slots <bet>\``);

      const deb = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
      if (!deb.ok) return message.reply("❌ Not enough coins!");

      const syms = ["🍒", "🍋", "🍇", "🔔", "💎", "7️⃣"];
      const r1 = syms[Math.floor(Math.random() * syms.length)];
      const r2 = syms[Math.floor(Math.random() * syms.length)];
      const r3 = syms[Math.floor(Math.random() * syms.length)];

      let mult = 0;
      if (r1 === "7️⃣" && r2 === "7️⃣" && r3 === "7️⃣") mult = 12;
      else if (r1 === "💎" && r2 === "💎" && r3 === "💎") mult = 8;
      else if (r1 === r2 && r2 === r3) mult = 5;
      else if (r1 === r2 || r2 === r3 || r1 === r3) mult = 1.6;

      const payout = Math.floor(parsed.bet * mult);
      let bal = deb.balance;
      if (payout > 0) {
        bal = creditCoins(guildId, userId, payout, message.author.username);
        recordOutcome(guildId, userId, { win: 1, wonCoins: Math.max(0, payout - parsed.bet) });
      } else {
        recordOutcome(guildId, userId, { loss: 1, lostCoins: parsed.bet });
      }

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(mult >= 5 ? 0xfacc15 : mult > 0 ? 0x22c55e : 0xef4444)
            .setTitle("🎰 Slot Machine")
            .setDescription(
              `╔════════════╗\n║  ${r1} │ ${r2} │ ${r3}  ║\n╚════════════╝\n\n` +
                (mult >= 8
                  ? `👑 **JACKPOT ${mult}x!** Won **${fmtCoins(payout)}**!`
                  : mult > 0
                    ? `🎉 **${mult}x Win!** Payout: **${fmtCoins(payout)}**!`
                    : `💸 No match! Lost **${fmtCoins(parsed.bet)}**.`) +
                `\nBalance: **${fmtCoins(bal)}**`,
            ),
        ],
      });
    }

    if (cmd === "roulette") {
      const cd = checkCooldown(guildId, userId, "roulette", 3000);
      if (cd > 0) return message.reply(`⏳ Wait **${cd}s** before spinning again.`);
      const parsed = parseBet(args[1], guildId, userId, message.author.username);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}\nUsage: \`${prefix}roulette <bet> <red|black|green|odd|even|0-36>\``);

      const choice = (args[2] || "").toLowerCase();
      const validChoice = ["red", "black", "green", "odd", "even"].includes(choice) || (/^\d+$/.test(choice) && Number(choice) >= 0 && Number(choice) <= 36);
      if (!validChoice) return message.reply(`⚠️ Pick \`red\`, \`black\`, \`green\`, \`odd\`, \`even\`, or a number \`0-36\`.`);

      const deb = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
      if (!deb.ok) return message.reply("❌ Not enough coins!");

      const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
      const roll = Math.floor(Math.random() * 37);
      const color = roll === 0 ? "green" : REDS.has(roll) ? "red" : "black";
      const emoji = color === "green" ? "🟢" : color === "red" ? "🔴" : "⚫";

      let mult = 0;
      if (choice === color) mult = color === "green" ? 14 : 2;
      else if (choice === "odd" && roll !== 0 && roll % 2 === 1) mult = 2;
      else if (choice === "even" && roll !== 0 && roll % 2 === 0) mult = 2;
      else if (/^\d+$/.test(choice) && Number(choice) === roll) mult = 36;

      const payout = parsed.bet * mult;
      let bal = deb.balance;
      if (payout > 0) {
        bal = creditCoins(guildId, userId, payout, message.author.username);
        recordOutcome(guildId, userId, { win: 1, wonCoins: payout - parsed.bet });
      } else {
        recordOutcome(guildId, userId, { loss: 1, lostCoins: parsed.bet });
      }

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(payout > 0 ? 0x22c55e : 0xef4444)
            .setTitle(`🎡 Roulette — ${emoji} ${roll} (${color.toUpperCase()})`)
            .setDescription(
              `Your Bet: **${choice.toUpperCase()}** (${fmtCoins(parsed.bet)})\n` +
                (payout > 0 ? `🎉 **${mult}x WIN!** Payout: **${fmtCoins(payout)}**!` : `💸 Lost **${fmtCoins(parsed.bet)}**.`) +
                `\nBalance: **${fmtCoins(bal)}**`,
            ),
        ],
      });
    }

    if (cmd === "bj" || cmd === "blackjack") {
      const lockKey = `${guildId}:${userId}`;
      if (activeCasinoPlayer.has(lockKey)) return message.reply("⏳ Finish your current casino round first!");
      const parsed = parseBet(args[1], guildId, userId, message.author.username);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}\nUsage: \`${prefix}bj <bet>\``);

      const deb = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
      if (!deb.ok) return message.reply("❌ Not enough coins!");

      const deck = makeDeck();
      const player = [deck.pop(), deck.pop()];
      const dealer = [deck.pop(), deck.pop()];
      const pVal = handValue(player);

      if (pVal === 21) {
        const payout = Math.floor(parsed.bet * 2.5);
        const bal = creditCoins(guildId, userId, payout, message.author.username);
        recordOutcome(guildId, userId, { win: 1, wonCoins: payout - parsed.bet });
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(0xfacc15)
              .setTitle(`🃏 NATURAL BLACKJACK! +${fmtCoins(payout - parsed.bet)}`)
              .addFields(
                { name: `Your Hand (21)`, value: fmtHand(player), inline: true },
                { name: `Dealer Hand (${handValue(dealer)})`, value: fmtHand(dealer), inline: true },
              )
              .setFooter({ text: `Balance: ${fmtCoins(bal)}` }),
          ],
        });
      }

      const gameId = randId();
      activeCasinoPlayer.add(lockKey);
      activeGames.set(gameId, {
        type: "bj",
        guildId,
        playerId: userId,
        bet: parsed.bet,
        deck,
        player,
        dealer,
        done: false,
        casinoLockKey: lockKey,
        createdAt: Date.now(),
      });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`gm:bj:${gameId}:hit`).setLabel("Hit").setEmoji("🃏").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`gm:bj:${gameId}:stand`).setLabel("Stand").setEmoji("✋").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`gm:bj:${gameId}:double`).setLabel("Double Down").setEmoji("⚡").setStyle(ButtonStyle.Success),
      );
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle(`🃏 Blackjack — Bet: ${fmtCoins(parsed.bet)}`)
            .addFields(
              { name: `Your Hand (${pVal})`, value: fmtHand(player), inline: true },
              { name: `Dealer Hand (?)`, value: fmtHand(dealer, true), inline: true },
            ),
        ],
        components: [row],
      });
    }

    if (cmd === "mines") {
      const lockKey = `${guildId}:${userId}`;
      if (activeCasinoPlayer.has(lockKey)) return message.reply("⏳ Finish your current casino round first!");
      const parsed = parseBet(args[1], guildId, userId, message.author.username);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}\nUsage: \`${prefix}mines <bet> [bombs 2-12]\``);

      const bombCount = Math.max(2, Math.min(12, parseInt(args[2], 10) || 4));
      const deb = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
      if (!deb.ok) return message.reply("❌ Not enough coins!");

      const bombs = new Set();
      while (bombs.size < bombCount) bombs.add(Math.floor(Math.random() * 20));

      const gameId = randId();
      const g = {
        type: "mines",
        guildId,
        playerId: userId,
        bet: parsed.bet,
        bombs,
        revealed: new Set(),
        done: false,
        casinoLockKey: lockKey,
        createdAt: Date.now(),
      };
      activeCasinoPlayer.add(lockKey);
      activeGames.set(gameId, g);

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle(`💎 Mines (${bombCount} 💣) — Bet: ${fmtCoins(parsed.bet)}`)
            .setDescription("Click tiles to uncover 💎 gems and multiply your bet! Cash out anytime before hitting a 💣."),
        ],
        components: renderMinesBoard(gameId, g, false),
      });
    }

    if (cmd === "crash") {
      const lockKey = `${guildId}:${userId}`;
      if (activeCasinoPlayer.has(lockKey)) return message.reply("⏳ Finish your current casino round first!");
      const parsed = parseBet(args[1], guildId, userId, message.author.username);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}\nUsage: \`${prefix}crash <bet>\``);

      const deb = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
      if (!deb.ok) return message.reply("❌ Not enough coins!");

      // House-balanced crash point (1.10x to 10.0x)
      const r = Math.random();
      const crashAt = Math.min(10.0, Math.max(1.1, Number((0.96 / (1 - r * 0.92)).toFixed(2))));
      const gameId = randId();
      const g = {
        type: "crash",
        guildId,
        playerId: userId,
        bet: parsed.bet,
        mult: 1.0,
        crashAt,
        done: false,
        casinoLockKey: lockKey,
        createdAt: Date.now(),
      };
      activeCasinoPlayer.add(lockKey);
      activeGames.set(gameId, g);

      const makeRow = (m) =>
        new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`gm:crash:${gameId}:cashout`)
            .setLabel(`Cash Out (${Math.floor(parsed.bet * m).toLocaleString()} coins)`)
            .setEmoji("💰")
            .setStyle(ButtonStyle.Success),
        );

      const sent = await message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle("🚀 Crash Rocket Launching!")
            .setDescription(`Bet: **${fmtCoins(parsed.bet)}**\nMultiplier: **1.00x**`),
        ],
        components: [makeRow(1.0)],
      });

      g.timer = setInterval(async () => {
        if (g.done) { clearInterval(g.timer); return; }
        g.mult = Number((g.mult + (g.mult < 2 ? 0.22 : 0.38)).toFixed(2));
        if (g.mult >= g.crashAt) {
          g.done = true;
          clearInterval(g.timer);
          activeGames.delete(gameId);
          activeCasinoPlayer.delete(lockKey);
          recordOutcome(guildId, userId, { loss: 1, lostCoins: parsed.bet });
          const bal = getBalance(guildId, userId, message.author.username);
          await sent
            .edit({
              embeds: [
                new EmbedBuilder()
                  .setColor(0xef4444)
                  .setTitle(`💥 CRASHED AT ${g.crashAt.toFixed(2)}x!`)
                  .setDescription(`You didn't cash out in time and lost **${fmtCoins(parsed.bet)}**.\nBalance: **${fmtCoins(bal)}**`),
              ],
              components: [],
            })
            .catch(() => {});
          return;
        }
        await sent
          .edit({
            embeds: [
              new EmbedBuilder()
                .setColor(0xf59e0b)
                .setTitle(`🚀 Rocket Climbing — ${g.mult.toFixed(2)}x`)
                .setDescription(`Bet: **${fmtCoins(parsed.bet)}**\nCurrent Payout: **${fmtCoins(Math.floor(parsed.bet * g.mult))}**`),
            ],
            components: [makeRow(g.mult)],
          })
          .catch(() => {});
      }, 1600);
      return;
    }

    if (cmd === "heist") {
      const cd = checkCooldown(guildId, userId, "heist", 60000);
      if (cd > 0) return message.reply(`⏳ Bank security is on high alert! Wait **${cd}s**.`);
      const parsed = parseBet(args[1] || "200", guildId, userId, message.author.username);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}\nUsage: \`${prefix}heist [entryBet]\``);

      const deb = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
      if (!deb.ok) return message.reply("❌ Not enough coins to fund the heist!");

      const gameId = randId();
      const players = new Map([[userId, message.author.username]]);
      const g = { type: "heist", guildId, bet: parsed.bet, players, done: false, createdAt: Date.now() };
      activeGames.set(gameId, g);

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`gm:heist:${gameId}:join`)
          .setLabel(`Join Heist (${parsed.bet.toLocaleString()} coins)`)
          .setEmoji("🎭")
          .setStyle(ButtonStyle.Danger),
      );

      const sent = await message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xf59e0b)
            .setTitle(`🏦 Bank Heist Recruiting! (Entry: ${fmtCoins(parsed.bet)})`)
            .setDescription(
              `Click **Join Heist** within **20 seconds**!\n` +
                `More crew = higher success chance & bigger vault bonus!\n\n` +
                `**Crew (1):** <@${userId}>`,
            ),
        ],
        components: [row],
      });

      g.timeout = setTimeout(async () => {
        if (g.done) return;
        g.done = true;
        activeGames.delete(gameId);

        const crewSize = g.players.size;
        const winChance = Math.min(0.78, 0.42 + crewSize * 0.09);
        const success = Math.random() < winChance;
        const mult = Number((1.7 + crewSize * 0.25).toFixed(2));
        const payoutEach = Math.floor(g.bet * mult);
        const crewMentions = Array.from(g.players.keys()).map((id) => `<@${id}>`).join(", ");

        for (const [pid, uname] of g.players.entries()) {
          if (success) {
            creditCoins(guildId, pid, payoutEach, uname);
            recordOutcome(guildId, pid, { win: 1, wonCoins: payoutEach - g.bet });
          } else {
            recordOutcome(guildId, pid, { loss: 1, lostCoins: g.bet });
          }
        }

        await sent
          .edit({
            embeds: [
              new EmbedBuilder()
                .setColor(success ? 0x22c55e : 0xef4444)
                .setTitle(success ? `💰 HEIST SUCCESSFUL! (${mult}x Vault Loot)` : "🚓 HEIST BUSTED!")
                .setDescription(
                  success
                    ? `The crew cracked the vault! Each member received **${fmtCoins(payoutEach)}**!\n**Crew:** ${crewMentions}`
                    : `The alarms tripped and the police caught the crew! Each lost **${fmtCoins(g.bet)}**.\n**Crew:** ${crewMentions}`,
                ),
            ],
            components: [],
          })
          .catch(() => {});
      }, 20000);
      return;
    }

    // ==================== PVP BUTTON GAMES ====================

    if (cmd === "rps") {
      const opp = message.mentions.users.first();
      const vsBot = !opp || opp.id === userId || opp.bot;
      const betArg = opp ? args[2] : args[1];
      const parsed = parseBet(betArg, guildId, userId, message.author.username, true);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}`);

      if (parsed.bet > 0) {
        const d1 = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
        if (!d1.ok) return message.reply("❌ You don't have enough coins for that bet!");
        if (!vsBot) {
          const d2 = tryDebitCoins(guildId, opp.id, parsed.bet, opp.username);
          if (!d2.ok) {
            creditCoins(guildId, userId, parsed.bet, message.author.username);
            return message.reply(`❌ ${opp} doesn't have **${fmtCoins(parsed.bet)}** to match the bet!`);
          }
        }
      }

      const gameId = randId();
      const botPick = ["rock", "paper", "scissors"][Math.floor(Math.random() * 3)];
      activeGames.set(gameId, {
        type: "rps",
        guildId,
        p1: userId,
        p2: vsBot ? "BOT" : opp.id,
        vsBot,
        bet: parsed.bet,
        pick1: null,
        pick2: vsBot ? botPick : null,
        done: false,
        createdAt: Date.now(),
      });

      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`gm:rps:${gameId}:rock`).setLabel("Rock").setEmoji("🪨").setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId(`gm:rps:${gameId}:paper`).setLabel("Paper").setEmoji("📄").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`gm:rps:${gameId}:scissors`).setLabel("Scissors").setEmoji("✂️").setStyle(ButtonStyle.Danger),
      );

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle(`🪨📄✂️ Rock Paper Scissors${parsed.bet > 0 ? ` — Pot: ${fmtCoins(parsed.bet * 2)}` : ""}`)
            .setDescription(`${message.author} vs ${vsBot ? "🤖 **Bot**" : opp}\nClick your secret choice below!`),
        ],
        components: [row],
      });
    }

    if (cmd === "ttt" || cmd === "tictactoe") {
      const opp = message.mentions.users.first();
      const vsBot = !opp || opp.id === userId || opp.bot;
      const betArg = opp ? args[2] : args[1];
      const parsed = parseBet(betArg, guildId, userId, message.author.username, true);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}`);

      if (parsed.bet > 0) {
        const d1 = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
        if (!d1.ok) return message.reply("❌ Not enough coins!");
        if (!vsBot) {
          const d2 = tryDebitCoins(guildId, opp.id, parsed.bet, opp.username);
          if (!d2.ok) {
            creditCoins(guildId, userId, parsed.bet, message.author.username);
            return message.reply(`❌ ${opp} doesn't have **${fmtCoins(parsed.bet)}**!`);
          }
        }
      }

      const gameId = randId();
      const board = Array(9).fill(null);
      activeGames.set(gameId, {
        type: "ttt",
        guildId,
        p1: userId,
        p2: vsBot ? "BOT" : opp.id,
        vsBot,
        bet: parsed.bet,
        board,
        turn: "X",
        done: false,
        createdAt: Date.now(),
      });

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle(`❌⭕ Tic-Tac-Toe${parsed.bet > 0 ? ` — Pot: ${fmtCoins(parsed.bet * 2)}` : ""}`)
            .setDescription(`Turn: **${message.author} (✖)** vs ${vsBot ? "🤖 Bot (◯)" : `${opp} (◯)`}`),
        ],
        components: renderTttComponents(gameId, board, false),
      });
    }

    if (cmd === "c4" || cmd === "connect4") {
      const opp = message.mentions.users.first();
      if (!opp || opp.id === userId || opp.bot) {
        return message.reply(`Usage: \`${prefix}c4 @Opponent [bet]\``);
      }
      const parsed = parseBet(args[2], guildId, userId, message.author.username, true);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}`);

      if (parsed.bet > 0) {
        const d1 = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
        if (!d1.ok) return message.reply("❌ Not enough coins!");
        const d2 = tryDebitCoins(guildId, opp.id, parsed.bet, opp.username);
        if (!d2.ok) {
          creditCoins(guildId, userId, parsed.bet, message.author.username);
          return message.reply(`❌ ${opp} doesn't have **${fmtCoins(parsed.bet)}**!`);
        }
      }

      const gameId = randId();
      const grid = Array.from({ length: 6 }, () => Array(7).fill(0));
      activeGames.set(gameId, {
        type: "c4",
        guildId,
        p1: userId,
        p2: opp.id,
        bet: parsed.bet,
        grid,
        turn: 1,
        done: false,
        createdAt: Date.now(),
      });

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle(`🔴🟡 Connect 4${parsed.bet > 0 ? ` — Pot: ${fmtCoins(parsed.bet * 2)}` : ""}`)
            .setDescription(`Turn: **${message.author} (🔴)** vs ${opp} (🟡)\n\n${renderC4Board(grid)}`),
        ],
        components: renderC4Buttons(gameId, grid, false),
      });
    }

    if (cmd === "quickdraw" || cmd === "qd") {
      const opp = message.mentions.users.first();
      if (!opp || opp.id === userId || opp.bot) {
        return message.reply(`Usage: \`${prefix}quickdraw @Opponent [bet]\``);
      }
      const parsed = parseBet(args[2], guildId, userId, message.author.username, true);
      if (!parsed.ok) return message.reply(`⚠️ ${parsed.error}`);

      if (parsed.bet > 0) {
        const d1 = tryDebitCoins(guildId, userId, parsed.bet, message.author.username);
        if (!d1.ok) return message.reply("❌ Not enough coins!");
        const d2 = tryDebitCoins(guildId, opp.id, parsed.bet, opp.username);
        if (!d2.ok) {
          creditCoins(guildId, userId, parsed.bet, message.author.username);
          return message.reply(`❌ ${opp} doesn't have **${fmtCoins(parsed.bet)}**!`);
        }
      }

      const gameId = randId();
      const g = {
        type: "qd",
        guildId,
        p1: userId,
        p2: opp.id,
        bet: parsed.bet,
        ready: false,
        readyAt: 0,
        done: false,
        createdAt: Date.now(),
      };
      activeGames.set(gameId, g);

      const waitRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`gm:qd:${gameId}:fire`).setLabel("HOLD... DON'T CLICK!").setEmoji("🔴").setStyle(ButtonStyle.Danger),
      );
      const sent = await message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xf59e0b)
            .setTitle(`🤠 Quickdraw Duel${parsed.bet > 0 ? ` — Pot: ${fmtCoins(parsed.bet * 2)}` : ""}`)
            .setDescription(`${message.author} vs ${opp}\nWait for the button to turn **GREEN**, then click first! Clicking early = instant forfeit!`),
        ],
        components: [waitRow],
      });

      const delay = 2200 + Math.floor(Math.random() * 3500);
      g.timeout = setTimeout(async () => {
        if (g.done) return;
        g.ready = true;
        g.readyAt = Date.now();
        const fireRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`gm:qd:${gameId}:fire`).setLabel("FIRE NOW!!").setEmoji("⚡").setStyle(ButtonStyle.Success),
        );
        await sent
          .edit({
            embeds: [
              new EmbedBuilder()
                .setColor(0x22c55e)
                .setTitle("⚡ FIRE NOW!!")
                .setDescription(`${message.author} vs ${opp} — CLICK FIRST TO WIN!`),
            ],
            components: [fireRow],
          })
          .catch(() => {});
      }, delay);
      return;
    }

    // ==================== BRAIN, WORD & PARTY GAMES ====================

    if (cmd === "trivia") {
      const cd = checkCooldown(guildId, userId, "trivia", 5000);
      if (cd > 0) return message.reply(`⏳ Wait **${cd}s** before your next trivia question.`);
      const catArg = (args[1] || "").toLowerCase();
      const pool = catArg ? TRIVIA_BANK.filter((q) => q.cat === catArg) : TRIVIA_BANK;
      const item = (pool.length ? pool : TRIVIA_BANK)[Math.floor(Math.random() * (pool.length || TRIVIA_BANK.length))];
      const gameId = randId();

      const g = { type: "trivia", guildId, ownerId: userId, item, answered: false, createdAt: Date.now() };
      activeGames.set(gameId, g);

      const letters = ["A", "B", "C", "D"];
      const row = new ActionRowBuilder().addComponents(
        item.opts.map((opt, idx) =>
          new ButtonBuilder()
            .setCustomId(`gm:trivia:${gameId}:${idx}`)
            .setLabel(`${letters[idx]}: ${opt.slice(0, 65)}`)
            .setStyle(ButtonStyle.Primary),
        ),
      );

      const sent = await message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x6366f1)
            .setTitle(`🧠 Trivia — ${item.cat.toUpperCase()} (Win +75 🪙)`)
            .setDescription(`**${item.q}**\n\nYou have **15 seconds** to click the right answer!`),
        ],
        components: [row],
      });

      g.timeout = setTimeout(() => {
        if (g.answered) return;
        g.answered = true;
        activeGames.delete(gameId);
        sent.edit({
          embeds: [
            new EmbedBuilder()
              .setColor(0x64748b)
              .setTitle("⌛ Trivia Time Up!")
              .setDescription(`**Q:** ${item.q}\nCorrect answer: **${item.opts[item.ans]}**`),
          ],
          components: [],
        }).catch(() => {});
      }, 15000);
      return;
    }

    if (cmd === "wordle") {
      const cd = checkCooldown(guildId, userId, "wordle", 10000);
      if (cd > 0) return message.reply(`⏳ Wait **${cd}s** before starting another Wordle.`);
      const answer = WORDLE_WORDS[Math.floor(Math.random() * WORDLE_WORDS.length)];
      const guesses = [];

      const renderEmbed = (statusText, color = 0x38bdf8) => {
        const boardLines = guesses.map((g) => `${g.squares}  \`${g.word}\``);
        while (boardLines.length < 6) boardLines.push("⬜⬜⬜⬜⬜");
        return new EmbedBuilder()
          .setColor(color)
          .setTitle("🟩🟨⬛ Wordle (5-Letter Puzzle)")
          .setDescription(`${boardLines.join("\n")}\n\n${statusText}`)
          .setFooter({ text: `Player: ${message.author.username} • Type any 5-letter word in chat (type 'cancel' to quit)` });
      };

      const msg = await message.reply({ embeds: [renderEmbed("Type your first **5-letter** guess in chat! Win up to **+200 🪙**!")] });
      const collector = message.channel.createMessageCollector({
        filter: (m) => m.author.id === userId && (/^[a-zA-Z]{5}$/.test(m.content.trim()) || m.content.trim().toLowerCase() === "cancel"),
        time: 180000,
      });

      collector.on("collect", async (m) => {
        const guess = m.content.trim().toUpperCase();
        if (guess === "CANCEL") {
          collector.stop("cancelled");
          return;
        }
        // Accurate Wordle letter scoring
        const res = Array(5).fill("⬛");
        const remaining = answer.split("");
        for (let i = 0; i < 5; i++) {
          if (guess[i] === answer[i]) { res[i] = "🟩"; remaining[i] = null; }
        }
        for (let i = 0; i < 5; i++) {
          if (res[i] === "🟩") continue;
          const idx = remaining.indexOf(guess[i]);
          if (idx >= 0) { res[i] = "🟨"; remaining[idx] = null; }
        }
        guesses.push({ word: guess, squares: res.join("") });

        if (guess === answer) {
          collector.stop("won");
          const reward = Math.max(80, 220 - guesses.length * 20);
          const bal = creditCoins(guildId, userId, reward, message.author.username);
          recordOutcome(guildId, userId, { win: 1, wonCoins: reward, wordle: 1 });
          await msg.edit({ embeds: [renderEmbed(`🎉 **SOLVED in ${guesses.length}/6!** Earned **+${fmtCoins(reward)}** • Balance: **${fmtCoins(bal)}**`, 0x22c55e)] }).catch(() => {});
          return;
        }
        if (guesses.length >= 6) {
          collector.stop("lost");
          recordOutcome(guildId, userId, { loss: 1, wordle: -1 });
          await msg.edit({ embeds: [renderEmbed(`😞 **Out of guesses!** The word was **${answer}**.`, 0xef4444)] }).catch(() => {});
          return;
        }
        await msg.edit({ embeds: [renderEmbed(`Guesses left: **${6 - guesses.length}** — type your next 5-letter word!`)] }).catch(() => {});
      });

      collector.on("end", (_, reason) => {
        if (reason === "time" || reason === "cancelled") {
          msg.edit({ embeds: [renderEmbed(`⏹️ Game ended. The word was **${answer}**.`, 0x64748b)] }).catch(() => {});
        }
      });
      return;
    }

    if (cmd === "hangman") {
      const cd = checkCooldown(guildId, userId, "hangman", 10000);
      if (cd > 0) return message.reply(`⏳ Wait **${cd}s** before another Hangman round.`);
      const item = HANGMAN_WORDS[Math.floor(Math.random() * HANGMAN_WORDS.length)];
      const word = item.word;
      const guessed = new Set();
      let wrong = 0;

      const makeEmbed = (footer, color = 0x38bdf8) => {
        const display = word.split("").map((ch) => (guessed.has(ch) ? ch : "_")).join(" ");
        return new EmbedBuilder()
          .setColor(color)
          .setTitle("🪢 Hangman")
          .setDescription(
            `${HANGMAN_STAGES[wrong]}\n**Word:** \`${display}\`\n**Hint:** ${item.hint}\n**Guessed:** ${guessed.size ? Array.from(guessed).join(", ") : "_None_"}\n\n${footer}`,
          );
      };

      const msg = await message.reply({ embeds: [makeEmbed("Type a **single letter** (or full word) in chat! Win **+120 🪙**!")] });
      const collector = message.channel.createMessageCollector({
        filter: (m) => m.author.id === userId && (/^[a-zA-Z]$/.test(m.content.trim()) || m.content.trim().toUpperCase() === word || m.content.trim().toLowerCase() === "cancel"),
        time: 180000,
      });

      collector.on("collect", async (m) => {
        const g = m.content.trim().toUpperCase();
        if (g === "CANCEL") { collector.stop("cancelled"); return; }
        if (g === word) {
          for (const ch of word) guessed.add(ch);
        } else if (guessed.has(g)) {
          return;
        } else {
          guessed.add(g);
          if (!word.includes(g)) wrong++;
        }

        const solved = word.split("").every((ch) => guessed.has(ch));
        if (solved) {
          collector.stop("won");
          const bal = creditCoins(guildId, userId, 120, message.author.username);
          recordOutcome(guildId, userId, { win: 1, wonCoins: 120 });
          return msg.edit({ embeds: [makeEmbed(`🎉 **YOU SAVED HIM!** Word: **${word}** • **+120 🪙** (Balance: **${fmtCoins(bal)}**)`, 0x22c55e)] }).catch(() => {});
        }
        if (wrong >= 6) {
          collector.stop("lost");
          recordOutcome(guildId, userId, { loss: 1 });
          return msg.edit({ embeds: [makeEmbed(`💀 **Game Over!** The word was **${word}**.`, 0xef4444)] }).catch(() => {});
        }
        msg.edit({ embeds: [makeEmbed(`Lives left: **${6 - wrong}** — type another letter!`)] }).catch(() => {});
      });
      return;
    }

    if (cmd === "scramble") {
      const cd = checkCooldown(guildId, userId, "scramble", 5000);
      if (cd > 0) return message.reply(`⏳ Wait **${cd}s** before starting another Scramble.`);
      const word = SCRAMBLE_WORDS[Math.floor(Math.random() * SCRAMBLE_WORDS.length)];
      let scrambled = word;
      for (let tries = 0; tries < 10 && scrambled === word; tries++) {
        scrambled = word.split("").sort(() => Math.random() - 0.5).join("");
      }

      const startAt = Date.now();
      await message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xf59e0b)
            .setTitle("🔀 Word Scramble Race! (+80 🪙)")
            .setDescription(`Unscramble this word within **25 seconds**:\n# \`${scrambled}\``),
        ],
      });

      const collector = message.channel.createMessageCollector({
        filter: (m) => !m.author.bot && m.content.trim().toUpperCase() === word,
        max: 1,
        time: 25000,
      });

      collector.on("collect", (m) => {
        const secs = ((Date.now() - startAt) / 1000).toFixed(2);
        const bal = creditCoins(guildId, m.author.id, 80, m.author.username);
        recordOutcome(guildId, m.author.id, { win: 1, wonCoins: 80 });
        m.reply(`🎉 ${m.author} unscrambled **${word}** in **${secs}s** and won **+80 🪙**! (Balance: **${fmtCoins(bal)}**)`);
      });
      collector.on("end", (col) => {
        if (col.size === 0) message.channel.send(`⌛ Time's up! The word was **${word}**.`).catch(() => {});
      });
      return;
    }

    if (cmd === "typerace") {
      const cd = checkCooldown(guildId, userId, "typerace", 8000);
      if (cd > 0) return message.reply(`⏳ Wait **${cd}s** before another Type Race.`);
      const sentence = TYPERACE_SENTENCES[Math.floor(Math.random() * TYPERACE_SENTENCES.length)];
      // Insert invisible zero-width spaces in display to deter lazy copy-paste
      const antiCopy = sentence.split(" ").join(" \u200b");
      const startAt = Date.now();

      await message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x06b6d4)
            .setTitle("⌨️ Fast Typing Race! (+100 🪙)")
            .setDescription(`Type the exact sentence below as fast as you can (35s limit):\n\n> **${antiCopy}**`),
        ],
      });

      const collector = message.channel.createMessageCollector({
        filter: (m) => !m.author.bot && !m.content.includes("\u200b") && m.content.trim().toLowerCase() === sentence.toLowerCase(),
        max: 1,
        time: 35000,
      });

      collector.on("collect", (m) => {
        const elapsedMin = Math.max(0.02, (Date.now() - startAt) / 60000);
        const wpm = Math.round(sentence.split(" ").length / elapsedMin);
        const bal = creditCoins(guildId, m.author.id, 100, m.author.username);
        recordOutcome(guildId, m.author.id, { win: 1, wonCoins: 100 });
        m.reply(`🏆 ${m.author} finished at **${wpm} WPM** and won **+100 🪙**! (Balance: **${fmtCoins(bal)}**)`);
      });
      collector.on("end", (col) => {
        if (col.size === 0) message.channel.send("⌛ Nobody finished the typing race in time!").catch(() => {});
      });
      return;
    }

    if (cmd === "tod") {
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("gm:tod:truth").setLabel("Truth").setEmoji("💬").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId("gm:tod:dare").setLabel("Dare").setEmoji("🔥").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("gm:tod:random").setLabel("Random").setEmoji("🎲").setStyle(ButtonStyle.Secondary),
      );
      return message.reply({
        embeds: [new EmbedBuilder().setColor(0xec4899).setTitle("🎭 Truth or Dare").setDescription("Pick **Truth**, **Dare**, or **Random** below!")],
        components: [row],
      });
    }

    if (cmd === "wyr") {
      const [a, b] = WYR_QUESTIONS[Math.floor(Math.random() * WYR_QUESTIONS.length)];
      const gameId = randId();
      activeGames.set(gameId, { type: "wyr", a, b, votesA: new Set(), votesB: new Set(), createdAt: Date.now() });
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`gm:wyr:${gameId}:a`).setLabel("Option A (0)").setStyle(ButtonStyle.Primary),
        new ButtonBuilder().setCustomId(`gm:wyr:${gameId}:b`).setLabel("Option B (0)").setStyle(ButtonStyle.Success),
      );
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x8b5cf6)
            .setTitle("🤔 Would You Rather...")
            .setDescription(`🅰️ **${a}**\n\n🅱️ **${b}**`),
        ],
        components: [row],
      });
    }

    // ==================== MINI-RPG (%fish, %hunt, %mine, %inv, %sell, %upgrade) ====================

    if (["fish", "hunt", "mine"].includes(cmd)) {
      const cd = checkCooldown(guildId, userId, `rpg_${cmd}`, 20000);
      if (cd > 0) return message.reply(`⏳ Rest for **${cd}s** before you \`${prefix}${cmd}\` again!`);

      const st = getStats(guildId, userId);
      const gearLv = Number(st.rpg_gear_level || 1);
      const table = RPG_LOOT[cmd];
      // Higher gear boosts rare/epic/legendary/mythic weights!
      const weighted = table.map((item) => ({
        ...item,
        w: item.rarity === "Common" ? item.weight : Math.round(item.weight * (1 + (gearLv - 1) * 0.2)),
      }));
      const totalW = weighted.reduce((s, x) => s + x.w, 0);
      let roll = Math.random() * totalW;
      let caught = weighted[0];
      for (const item of weighted) {
        roll -= item.w;
        if (roll <= 0) { caught = item; break; }
      }

      gdb.prepare(
        `INSERT INTO rpg_inventory (guild_id, user_id, item_key, item_name, rarity, value, qty)
         VALUES (?, ?, ?, ?, ?, ?, 1)
         ON CONFLICT(guild_id, user_id, item_key) DO UPDATE SET qty = qty + 1`,
      ).run(guildId, userId, caught.key, caught.name, caught.rarity, caught.value);

      const verb = cmd === "fish" ? "🎣 Cast your rod and caught" : cmd === "hunt" ? "🏹 Tracked down" : "⛏️ Mined";
      const rarityColor = { Common: 0x94a3b8, Uncommon: 0x22c55e, Rare: 0x38bdf8, Epic: 0xa855f7, Legendary: 0xf59e0b, Mythic: 0xef4444 }[caught.rarity] || 0x38bdf8;
      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(rarityColor)
            .setTitle(`${verb} ${caught.name}!`)
            .setDescription(
              `**Rarity:** \`${caught.rarity}\` • **Value:** **${fmtCoins(caught.value)}**\n` +
                `**Gear Level:** \`Lv.${gearLv}\` • Sell anytime with \`${prefix}sell all\` or view \`${prefix}inv\`.`,
            ),
        ],
      });
    }

    if (cmd === "inv" || cmd === "inventory") {
      const target = message.mentions.users.first() || message.author;
      const items = gdb
        .prepare("SELECT * FROM rpg_inventory WHERE guild_id = ? AND user_id = ? AND qty > 0 ORDER BY value DESC")
        .all(guildId, target.id);
      const st = getStats(guildId, target.id);
      const totalVal = items.reduce((s, x) => s + x.value * x.qty, 0);
      const lines = items.length
        ? items.map((i) => `• ${i.item_name} \`[${i.rarity}]\` ×**${i.qty}** — ${fmtCoins(i.value * i.qty)}`).join("\n")
        : `_Empty! Try \`${prefix}fish\`, \`${prefix}hunt\`, or \`${prefix}mine\` to collect loot!_`;

      return message.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0x38bdf8)
            .setTitle(`🎒 ${target.username}'s RPG Inventory (Gear Lv.${st.rpg_gear_level})`)
            .setDescription(`${lines}\n\n💰 **Total Sell Value:** **${fmtCoins(totalVal)}**`)
            .setFooter({ text: `Sell loot: ${prefix}sell all • Upgrade gear: ${prefix}upgrade` }),
        ],
      });
    }

    if (cmd === "sell") {
      const items = gdb
        .prepare("SELECT * FROM rpg_inventory WHERE guild_id = ? AND user_id = ? AND qty > 0")
        .all(guildId, userId);
      if (!items.length) return message.reply(`🎒 Your inventory is empty! Try \`${prefix}fish\`, \`${prefix}hunt\`, or \`${prefix}mine\`.`);
      const totalVal = items.reduce((s, x) => s + x.value * x.qty, 0);
      const totalQty = items.reduce((s, x) => s + x.qty, 0);
      gdb.prepare("DELETE FROM rpg_inventory WHERE guild_id = ? AND user_id = ?").run(guildId, userId);
      const bal = creditCoins(guildId, userId, totalVal, message.author.username);
      recordOutcome(guildId, userId, { wonCoins: totalVal });
      return message.reply(`💰 Sold **${totalQty}** item(s) for **+${fmtCoins(totalVal)}**! New Balance: **${fmtCoins(bal)}**`);
    }

    if (cmd === "upgrade") {
      const st = getStats(guildId, userId);
      const curLv = Number(st.rpg_gear_level || 1);
      if (curLv >= 10) return message.reply("👑 Your RPG gear is already at **MAX Level (Lv.10)**!");
      const cost = curLv * 500;
      const deb = tryDebitCoins(guildId, userId, cost, message.author.username);
      if (!deb.ok) {
        return message.reply(`⚒️ Upgrading Gear **Lv.${curLv} → Lv.${curLv + 1}** costs **${fmtCoins(cost)}** (Your balance: **${fmtCoins(deb.balance)}**).`);
      }
      gdb.prepare("UPDATE game_stats SET rpg_gear_level = rpg_gear_level + 1 WHERE guild_id = ? AND user_id = ?").run(guildId, userId);
      return message.reply(`⚒️ Upgraded RPG Gear to **Lv.${curLv + 1}** for **${fmtCoins(cost)}**! Rare & Mythic loot odds increased! New Balance: **${fmtCoins(deb.balance)}**`);
    }
  });

  function shutdown() {
    clearInterval(cleaner);
    for (const g of activeGames.values()) {
      if (g.timer) clearInterval(g.timer);
      if (g.timeout) clearTimeout(g.timeout);
    }
    try { gdb.close(); } catch { }
  }

  return { db: gdb, getConfig, getStats, shutdown };
}

module.exports = { initGamesModule };
