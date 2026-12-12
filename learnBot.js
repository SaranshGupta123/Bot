// ============================================================================
// MULTI-LANGUAGE & MULTI-SUBJECT LEARNING TUTOR BOT (learnBot.js)
// • 7 Languages: Hindi, Japanese, Spanish, French, German, Korean, English
// • 8 Subjects: Maths (+ infinite problem generator), Science, Physics,
//   Chemistry, Biology, Coding, History, Geography & GK
// • Live %translate (20+ languages, zero API keys!) & %explain (AI/Wiki/Dict)
// • Interactive Lessons, 4-Option MCQ Quizzes, Daily Challenge, XP/Levels/Streaks
// • Persistent SQLite (/root/Bot/data/learnbot.sqlite) — survives PM2 restarts!
// ============================================================================

require("dotenv").config();

const fs = require("fs");
const path = require("path");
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
  StringSelectMenuBuilder,
} = require("discord.js");

const { openSafeDatabase } = require("./modules/safeSqlite");
const botLock = require("./modules/botLock");
const { initMemeModule } = require("./modules/memes");
const { initTruthOrDareModule } = require("./modules/truthOrDare");
const { initPartnerPaymentsModule } = require("./modules/partnerPayments");

const PREFIX = process.env.PREFIX || "%";
const BOT_TOKENS = Array.from(
  new Set(
    [
      process.env.LEARN_BOT_TOKEN,
      process.env.DISCORD_TOKEN1,
      process.env.DISCORD_TOKEN,
    ].filter((t) => typeof t === "string" && t.trim().length > 20),
  ),
);

if (!BOT_TOKENS.length) {
  console.error("❌ Missing DISCORD_TOKEN1 / DISCORD_TOKEN in .env for learnBot.js");
  process.exit(1);
}

const THEME = {
  CRIMSON: 0xdc143c,
  SAPPHIRE: 0xa855f7,
  ELECTRIC: 0x38bdf8,
  MIDNIGHT: 0x1d4ed8,
  SUCCESS: 0x16a34a,
  DIVIDER: "❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️",
  THUMB_NAME: "hinata-midnight-thumb.jpg",
  THUMB_PATH: path.join(__dirname, "assets", "hinata-midnight-thumb.jpg"),
};

const THUMB_BUFFER = fs.existsSync(THEME.THUMB_PATH) ? fs.readFileSync(THEME.THUMB_PATH) : null;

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

// ============================================================================
// STRUCTURED CURRICULUM: 7 LANGUAGES + 8 SUBJECTS
// ============================================================================
const CURRICULUM = {
  hindi: {
    name: "Hindi",
    emoji: "🇮🇳",
    group: "language",
    tagline: "Devanagari script, everyday phrases, grammar & muhavare",
    lessons: [
      {
        title: "Essential Greetings & Politeness (अभिवादन)",
        body:
          "• **नमस्ते (Namaste)** — Hello / Respectful greeting\n" +
          "• **आप कैसे हैं? (Aap kaise hain?)** — How are you? (formal)\n" +
          "• **मैं ठीक हूँ (Main theek hoon)** — I am fine\n" +
          "• **धन्यवाद / शुक्रिया (Dhanyavaad / Shukriya)** — Thank you\n" +
          "• **माफ़ कीजिए (Maaf kijiye)** — Excuse me / Sorry",
        tip: "Use **आप (Aap)** for elders/strangers, **तुम (Tum)** for friends, and **तू (Tu)** only for very close friends.",
      },
      {
        title: "Hindi Sentence Order (SOV Grammar)",
        body:
          "Unlike English (**Subject–Verb–Object**), Hindi uses **Subject–Object–Verb (SOV)**!\n" +
          "• English: *I eat an apple.*\n" +
          "• Hindi: **मैं सेब खाता हूँ** *(Main seb khaata hoon — I apple eat)*\n" +
          "• Female speaker: **मैं सेब खाती हूँ** *(khaati hoon)*\n" +
          "• Question word **क्या (Kya)** at the start turns a statement into a Yes/No question!",
        tip: "Verbs in Hindi change endings by gender: **-ता (-ta)** masculine singular, **-ती (-ti)** feminine, **-ते (-te)** masculine plural.",
      },
      {
        title: "Numbers 1–10 & Everyday Phrases",
        body:
          "• 1 **एक (Ek)** · 2 **दो (Do)** · 3 **तीन (Teen)** · 4 **चार (Chaar)** · 5 **पाँच (Paanch)**\n" +
          "• 6 **छह (Chhah)** · 7 **सात (Saat)** · 8 **आठ (Aath)** · 9 **नौ (Nau)** · 10 **दस (Das)**\n" +
          "• **यह कितने का है? (Yeh kitne ka hai?)** — How much is this?\n" +
          "• **मुझे समझ नहीं आया (Mujhe samajh nahi aaya)** — I didn't understand",
        tip: "Common idiom (मुहावरा): **नौ दो ग्यारह होना (Nau do gyarah hona)** = to run away quickly!",
      },
    ],
    quizzes: [
      { q: "What word order does Hindi grammar follow?", opts: ["SVO (Subject-Verb-Object)", "SOV (Subject-Object-Verb)", "VSO (Verb-Subject-Object)", "OVS"], ans: 1, exp: "Hindi puts the verb at the end: 'Main seb khaata hoon' (I apple eat)." },
      { q: "What does 'धन्यवाद (Dhanyavaad)' mean?", opts: ["Goodbye", "Welcome", "Thank you", "Please"], ans: 2, exp: "धन्यवाद (Dhanyavaad) means Thank you in Hindi." },
      { q: "What does the Hindi idiom 'नौ दो ग्यारह होना' mean?", opts: ["To do maths", "To run away quickly", "To celebrate", "To sleep early"], ans: 1, exp: "Literally 'to become 9+2=11', it idiomatically means to flee or slip away!" },
      { q: "Which pronoun is most respectful/formal in Hindi?", opts: ["तू (Tu)", "तुम (Tum)", "आप (Aap)", "वह (Vah)"], ans: 2, exp: "आप (Aap) is the respectful/formal 'you' in Hindi." },
    ],
  },

  japanese: {
    name: "Japanese",
    emoji: "🇯🇵",
    group: "language",
    tagline: "Hiragana, daily phrases, anime vocabulary & particles",
    lessons: [
      {
        title: "Essential Japanese Greetings (あいさつ)",
        body:
          "• **おはようございます (Ohayou gozaimasu)** — Good morning (polite)\n" +
          "• **こんにちは (Konnichiwa)** — Hello / Good afternoon\n" +
          "• **こんばんは (Konbanwa)** — Good evening\n" +
          "• **ありがとうございます (Arigatou gozaimasu)** — Thank you very much\n" +
          "• **すみません (Sumimasen)** — Excuse me / I'm sorry",
        tip: "Drop **gozaimasu** with close friends: just say **おはよう (Ohayou)** or **ありがとう (Arigatou)**!",
      },
      {
        title: "Key Grammar Particles (は, が, を, に)",
        body:
          "Japanese particles follow the word they mark:\n" +
          "• **は (wa)** — Topic marker: *わたし**は**がくせいです (Watashi wa gakusei desu = I am a student)*\n" +
          "• **を (wo/o)** — Direct object: *みず**を**のみます (Mizu o nomimasu = I drink water)*\n" +
          "• **に (ni)** — Destination / time: *がっこう**に**いきます (Gakkou ni ikimasu = Go to school)*\n" +
          "• **か (ka)** — End of sentence makes it a question!",
        tip: "Even though は is normally read 'ha', as a topic particle it is ALWAYS pronounced **'wa'**!",
      },
      {
        title: "The 3 Japanese Writing Systems",
        body:
          "• **ひらがな (Hiragana)** — 46 phonetic characters for native Japanese words & grammar\n" +
          "• **カタカナ (Katakana)** — 46 angular characters for foreign loanwords (e.g., コーヒー = coffee)\n" +
          "• **漢字 (Kanji)** — Meaning-based characters (e.g., 日 = sun/day, 月 = moon, 火 = fire, 水 = water)",
        tip: "Master **Hiragana** first (takes ~1 week) — it unlocks reading almost all beginner Japanese!",
      },
    ],
    quizzes: [
      { q: "How is the topic particle 'は' pronounced in a Japanese sentence?", opts: ["ha", "wa", "ga", "wo"], ans: 1, exp: "As a topic particle, は is always pronounced 'wa'." },
      { q: "Which Japanese script is mainly used for foreign loanwords like 'coffee'?", opts: ["Hiragana", "Kanji", "Katakana", "Romaji"], ans: 2, exp: "Katakana (カタカナ) is used for foreign words, names, and sound effects." },
      { q: "What does 'すみません (Sumimasen)' mean?", opts: ["Good morning", "Excuse me / Sorry", "Good night", "Welcome"], ans: 1, exp: "Sumimasen is used to say 'Excuse me' or 'I'm sorry'." },
      { q: "Adding which particle to the end of a polite sentence makes it a question?", opts: ["ね (ne)", "よ (yo)", "か (ka)", "の (no)"], ans: 2, exp: "Adding か (ka) at the end turns a statement into a question (like a spoken '?')." },
    ],
  },

  spanish: {
    name: "Spanish",
    emoji: "🇪🇸",
    group: "language",
    tagline: "Core phrases, Ser vs Estar, verbs & conversation",
    lessons: [
      {
        title: "Everyday Spanish Essentials",
        body:
          "• **¡Hola!** — Hello · **Buenos días** — Good morning\n" +
          "• **¿Cómo estás?** — How are you? · **Muy bien, gracias** — Very well, thanks\n" +
          "• **Por favor** — Please · **De nada** — You're welcome\n" +
          "• **¿Dónde está...?** — Where is...?\n" +
          "• **Hasta luego** — See you later",
        tip: "Spanish vowels ALWAYS keep one pure sound: **a** (ah), **e** (eh), **i** (ee), **o** (oh), **u** (oo).",
      },
      {
        title: "Ser vs. Estar (Both mean 'To Be'!)",
        body:
          "• **SER** = Permanent identity, origin, time, profession (**DOCTOR**):\n  *Soy de India* (I am from India) · *Es profesor* (He is a teacher)\n" +
          "• **ESTAR** = Temporary states, emotions, locations (**PLACE**):\n  *Estoy feliz* (I am happy) · *Estoy en casa* (I am at home)",
        tip: "Memory trick: *'How you feel and where you are, always use the verb ESTAR!'*",
      },
    ],
    quizzes: [
      { q: "Which Spanish verb is used for locations and temporary feelings?", opts: ["Ser", "Estar", "Tener", "Hacer"], ans: 1, exp: "Remember: 'How you feel and where you are, always use the verb ESTAR!'" },
      { q: "What does 'De nada' mean in English?", opts: ["Excuse me", "Good night", "You're welcome", "See you soon"], ans: 2, exp: "'De nada' literally means 'of nothing' — used for 'You're welcome'." },
      { q: "How do you say 'Good morning' in Spanish?", opts: ["Buenas noches", "Buenos días", "Hasta mañana", "Por favor"], ans: 1, exp: "'Buenos días' means Good morning." },
    ],
  },

  french: {
    name: "French",
    emoji: "🇫🇷",
    group: "language",
    tagline: "Greetings, pronunciation, articles & daily French",
    lessons: [
      {
        title: "Essential French Greetings & Phrases",
        body:
          "• **Bonjour** — Hello / Good day · **Bonsoir** — Good evening\n" +
          "• **Merci beaucoup** — Thank you very much · **S'il vous plaît** — Please\n" +
          "• **Comment ça va ?** — How's it going? · **Ça va bien** — Going well\n" +
          "• **Je m'appelle...** — My name is...\n" +
          "• **Au revoir** — Goodbye",
        tip: "In French, final consonants **s, t, d, x, z** are usually silent (e.g., *Français* sounds like 'Frahn-seh').",
      },
      {
        title: "French Articles (Le, La, Les, Un, Une)",
        body:
          "Every French noun is either masculine or feminine:\n" +
          "• **Le / Un** (Masculine): *le livre* (the book), *un ami* (a friend)\n" +
          "• **La / Une** (Feminine): *la lune* (the moon), *une maison* (a house)\n" +
          "• **L'** (Before a vowel): *l'eau* (the water) · **Les** (Plural): *les étoiles* (the stars)",
        tip: "Always memorize new French nouns WITH their article (*la table*, not just *table*)!",
      },
    ],
    quizzes: [
      { q: "Which French article is used for singular feminine nouns?", opts: ["Le", "La", "Les", "Un"], ans: 1, exp: "'La' is the feminine singular definite article ('the')." },
      { q: "What does 'Merci beaucoup' mean?", opts: ["See you tomorrow", "Excuse me", "Thank you very much", "My name is"], ans: 2, exp: "'Merci beaucoup' means Thank you very much." },
    ],
  },

  german: {
    name: "German",
    emoji: "🇩🇪",
    group: "language",
    tagline: "Greetings, Der/Die/Das articles & sentence order",
    lessons: [
      {
        title: "Essential German Phrases",
        body:
          "• **Hallo / Guten Tag** — Hello / Good day · **Guten Morgen** — Good morning\n" +
          "• **Danke schön** — Thank you very much · **Bitte** — Please / You're welcome\n" +
          "• **Wie geht es dir?** — How are you? · **Mir geht es gut** — I'm doing well\n" +
          "• **Entschuldigung** — Excuse me · **Tschüss!** — Bye!",
        tip: "In German, **ALL nouns are capitalized** — not just names (e.g., *der Hund*, *das Buch*)!",
      },
      {
        title: "German Gender Articles (Der, Die, Das)",
        body:
          "German has 3 genders:\n" +
          "• **der** (Masculine): *der Tisch* (the table)\n" +
          "• **die** (Feminine & ALL plurals): *die Sonne* (the sun), *die Bücher* (the books)\n" +
          "• **das** (Neuter): *das Wasser* (the water)",
        tip: "Verb-Second Rule (V2): In standard German statements, the conjugated verb is ALWAYS in **position 2**!",
      },
    ],
    quizzes: [
      { q: "What is unique about capitalization in German?", opts: ["Only the first word is capitalized", "All nouns are capitalized", "All verbs are capitalized", "Nothing is capitalized"], ans: 1, exp: "Every noun in German starts with a capital letter!" },
      { q: "Which article is used for ALL plural nouns in German (nominative)?", opts: ["der", "das", "die", "ein"], ans: 2, exp: "'die' is used for feminine singular AND all plural nouns." },
    ],
  },

  korean: {
    name: "Korean",
    emoji: "🇰🇷",
    group: "language",
    tagline: "Hangul basics, polite speech & daily K-phrases",
    lessons: [
      {
        title: "Essential Korean Greetings (인사)",
        body:
          "• **안녕하세요 (Annyeonghaseyo)** — Hello (polite)\n" +
          "• **감사합니다 (Gamsahamnida)** — Thank you (formal)\n" +
          "• **죄송합니다 (Joesonghamnida)** — I'm sorry\n" +
          "• **네 (Ne) / 아니요 (Aniyo)** — Yes / No\n" +
          "• **잘 자요 (Jal jayo)** — Good night",
        tip: "Korean **Hangul (한글)** was scientifically designed in 1443 — you can learn to read all 24 letters in 1 afternoon!",
      },
    ],
    quizzes: [
      { q: "What does '안녕하세요 (Annyeonghaseyo)' mean?", opts: ["Goodbye", "Thank you", "Hello (polite)", "Good night"], ans: 2, exp: "Annyeonghaseyo is the standard polite greeting in Korean." },
      { q: "How do you say 'Yes' in polite Korean?", opts: ["아니요 (Aniyo)", "네 (Ne)", "물 (Mul)", "잘 (Jal)"], ans: 1, exp: "네 (Ne) means Yes; 아니요 (Aniyo) means No." },
    ],
  },

  english: {
    name: "English",
    emoji: "🇬🇧",
    group: "language",
    tagline: "Grammar mastery, tenses, idioms & vocabulary",
    lessons: [
      {
        title: "Commonly Confused Words",
        body:
          "• **Their** (belongs to them) · **There** (place) · **They're** (they are)\n" +
          "• **Affect** (verb = to influence) · **Effect** (noun = the result)\n" +
          "• **Your** (possessive) · **You're** (you are)\n" +
          "• **Fewer** (countable: *fewer bugs*) · **Less** (uncountable: *less water*)",
        tip: "Quick test: If you can replace the word with 'they are', use **they're**!",
      },
      {
        title: "Active vs. Passive Voice",
        body:
          "• **Active Voice** (Subject does the action — stronger & clearer):\n  *The developer fixed the bug.*\n" +
          "• **Passive Voice** (Subject receives the action — used when the doer is unknown):\n  *The bug was fixed by the developer.*",
        tip: "In exams & professional writing, prefer **Active Voice** for crisp, direct sentences.",
      },
    ],
    quizzes: [
      { q: "Choose the correct sentence:", opts: ["The rain had a huge affect on traffic.", "The rain had a huge effect on traffic.", "Their going to the park.", "There is fewer water left."], ans: 1, exp: "'Effect' is the noun meaning result; 'affect' is usually the verb." },
      { q: "Which word should be used for countable items like 'apples'?", opts: ["Less", "Fewer", "Amount", "Much"], ans: 1, exp: "Use 'fewer' for countable nouns (fewer apples) and 'less' for uncountable nouns (less milk)." },
    ],
  },

  maths: {
    name: "Mathematics",
    emoji: "📐",
    group: "subject",
    tagline: "Algebra, Trigonometry, Geometry, Percentages & Live Problem Generator",
    lessons: [
      {
        title: "Quadratic Formula & Algebraic Identities",
        body:
          "• `(a + b)² = a² + 2ab + b²`\n" +
          "• `(a - b)² = a² - 2ab + b²`\n" +
          "• `a² - b² = (a + b)(a - b)`\n" +
          "• **Quadratic Formula** for `ax² + bx + c = 0`:\n  `x = (-b ± √(b² - 4ac)) / 2a`\n" +
          "• Discriminant `D = b² - 4ac`: `D > 0` (2 real roots), `D = 0` (1 root), `D < 0` (complex roots)",
        tip: "Always check if `ax² + bx + c` factors cleanly first before using the full formula!",
      },
      {
        title: "Trigonometry Cheat Sheet (SOH-CAH-TOA)",
        body:
          "In a right-angled triangle:\n" +
          "• `sin(θ) = Opposite / Hypotenuse`\n" +
          "• `cos(θ) = Adjacent / Hypotenuse`\n" +
          "• `tan(θ) = Opposite / Adjacent = sin(θ) / cos(θ)`\n" +
          "• **Pythagorean Identity:** `sin²(θ) + cos²(θ) = 1`\n" +
          "• Key values: `sin(30°) = 1/2`, `sin(45°) = √2/2`, `sin(60°) = √3/2`, `sin(90°) = 1`",
        tip: "Mnemonic: **Some People Have / Curly Brown Hair / Through Proper Brushing** (Sin=P/H, Cos=B/H, Tan=P/B)!",
      },
      {
        title: "Geometry, Mensuration & Percentage Shortcuts",
        body:
          "• **Circle:** Area = `πr²`, Circumference = `2πr`\n" +
          "• **Triangle:** Area = `½ × base × height` · Pythagoras: `a² + b² = c²`\n" +
          "• **Cylinder:** Volume = `πr²h` · **Sphere:** Volume = `(4/3)πr³`\n" +
          "• **Percentage Trick:** `x% of y = y% of x` (e.g., `16% of 50 = 50% of 16 = 8`!)",
        tip: "Flipping percentages (`16% of 50` → `50% of 16`) makes mental maths 10× faster!",
      },
    ],
    quizzes: [
      { q: "What is the value of sin²(θ) + cos²(θ) for any angle θ?", opts: ["0", "1", "2", "tan(θ)"], ans: 1, exp: "By the Pythagorean trigonometric identity, sin²(θ) + cos²(θ) = 1 always." },
      { q: "What is the discriminant D of the quadratic equation 2x² - 4x + 2 = 0?", opts: ["0", "8", "16", "-8"], ans: 0, exp: "D = b² - 4ac = (-4)² - 4(2)(2) = 16 - 16 = 0 (one repeated real root)." },
      { q: "If a triangle has sides 6 cm and 8 cm around a 90° angle, what is the hypotenuse?", opts: ["10 cm", "12 cm", "14 cm", "9 cm"], ans: 0, exp: "√(6² + 8²) = √(36 + 64) = √100 = 10 cm (a 3-4-5 multiple)." },
    ],
  },

  science: {
    name: "Science",
    emoji: "🔬",
    group: "subject",
    tagline: "Core Physics, Chemistry & Biology essentials",
    lessons: [
      {
        title: "Newton's Three Laws of Motion",
        body:
          "1. **First Law (Inertia):** An object stays at rest or constant velocity unless acted on by a net external force.\n" +
          "2. **Second Law (`F = m × a`):** Force equals mass times acceleration (measured in Newtons, N).\n" +
          "3. **Third Law (Action–Reaction):** Every action has an equal and opposite reaction (e.g., rocket thrust).",
        tip: "Seatbelts exist because of **Newton's 1st Law** — your body keeps moving forward when the car suddenly stops!",
      },
      {
        title: "Acids, Bases & the pH Scale (0–14)",
        body:
          "• **pH < 7 (Acidic):** Sour taste, turns blue litmus red (e.g., Lemon juice ~2, HCl ~1)\n" +
          "• **pH = 7 (Neutral):** Pure water\n" +
          "• **pH > 7 (Basic/Alkaline):** Bitter/soapy, turns red litmus blue (e.g., Baking soda ~9, Soap ~10)\n" +
          "• **Neutralization:** `Acid + Base → Salt + Water`",
        tip: "Remember **ABR**: **A**cid turns **B**lue litmus **R**ed!",
      },
      {
        title: "Photosynthesis & Cellular Respiration",
        body:
          "• **Photosynthesis (in Chloroplasts):**\n  `6CO₂ + 6H₂O + Sunlight → C₆H₁₂O₆ (Glucose) + 6O₂`\n" +
          "• **Cellular Respiration (in Mitochondria):**\n  `C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O + ATP Energy`",
        tip: "Mitochondria are called the **powerhouse of the cell** because they generate ATP energy!",
      },
    ],
    quizzes: [
      { q: "Which organelle is known as the 'powerhouse of the cell'?", opts: ["Nucleus", "Ribosome", "Mitochondria", "Golgi body"], ans: 2, exp: "Mitochondria produce ATP energy via cellular respiration." },
      { q: "What is the pH of pure neutral water at 25°C?", opts: ["0", "5", "7", "14"], ans: 2, exp: "pH 7 is neutral; below 7 is acidic and above 7 is basic." },
      { q: "According to Newton's 2nd Law, if mass = 5 kg and acceleration = 4 m/s², what is the force?", opts: ["9 N", "20 N", "1.25 N", "1 N"], ans: 1, exp: "F = m × a = 5 × 4 = 20 Newtons." },
      { q: "Which gas do plants absorb during photosynthesis?", opts: ["Oxygen (O₂)", "Nitrogen (N₂)", "Carbon Dioxide (CO₂)", "Helium"], ans: 2, exp: "Plants take in CO₂ and water using sunlight to produce glucose and release O₂." },
    ],
  },

  physics: {
    name: "Physics",
    emoji: "⚛️",
    group: "subject",
    tagline: "Mechanics, Electricity, Optics & key formulas",
    lessons: [
      {
        title: "Electricity & Ohm's Law",
        body:
          "• **Ohm's Law:** `V = I × R` (Voltage = Current × Resistance)\n" +
          "• **Electrical Power:** `P = V × I = I²R = V²/R` (Watts)\n" +
          "• **Series Resistors:** `R_total = R₁ + R₂ + ...`\n" +
          "• **Parallel Resistors:** `1/R_total = 1/R₁ + 1/R₂ + ...`",
        tip: "House wiring uses **parallel circuits** so switching off one light doesn't turn off every room!",
      },
      {
        title: "Kinematics & Energy Equations",
        body:
          "• `v = u + at` · `s = ut + ½at²` · `v² = u² + 2as`\n" +
          "• **Kinetic Energy:** `KE = ½mv²` · **Potential Energy:** `PE = mgh`\n" +
          "• **Speed of Light:** `c ≈ 3 × 10⁸ m/s` · **Earth Gravity:** `g ≈ 9.8 m/s²`",
        tip: "Total mechanical energy (`KE + PE`) stays constant in an ideal frictionless system!",
      },
    ],
    quizzes: [
      { q: "If a circuit has Voltage = 12V and Resistance = 4Ω, what is the Current (I)?", opts: ["48 A", "3 A", "8 A", "0.33 A"], ans: 1, exp: "By Ohm's Law, I = V / R = 12 / 4 = 3 Amperes." },
      { q: "What is the SI unit of Force?", opts: ["Joule", "Watt", "Newton", "Pascal"], ans: 2, exp: "Force is measured in Newtons (N = kg·m/s²)." },
    ],
  },

  chemistry: {
    name: "Chemistry",
    emoji: "🧪",
    group: "subject",
    tagline: "Periodic table, bonding, reactions & organic basics",
    lessons: [
      {
        title: "Atomic Structure & Periodic Table Basics",
        body:
          "• **Protons (+)** & **Neutrons (0)** live in the nucleus; **Electrons (-)** orbit in shells.\n" +
          "• **Atomic Number (Z)** = number of protons (defines the element!).\n" +
          "• **Mass Number (A)** = protons + neutrons.\n" +
          "• **Noble Gases (Group 18):** He, Ne, Ar, Kr — full outer shells, chemically inert!",
        tip: "Valence electrons (outermost shell) determine how an atom bonds with other atoms.",
      },
      {
        title: "Ionic vs. Covalent Bonding",
        body:
          "• **Ionic Bond:** Transfer of electrons (Metal + Non-metal), e.g., `NaCl` (table salt)\n" +
          "• **Covalent Bond:** Sharing of electrons (Non-metal + Non-metal), e.g., `H₂O`, `CO₂`, `CH₄`",
        tip: "Ionic compounds conduct electricity when dissolved in water because ions are free to move!",
      },
    ],
    quizzes: [
      { q: "What is the chemical symbol for Gold?", opts: ["Gd", "Ag", "Au", "Go"], ans: 2, exp: "Au comes from the Latin word 'Aurum' (Ag is Silver)." },
      { q: "Which type of bond forms when two non-metals SHARE electrons?", opts: ["Ionic bond", "Covalent bond", "Metallic bond", "Magnetic bond"], ans: 1, exp: "Covalent bonds form by sharing valence electron pairs (like in H₂O)." },
    ],
  },

  biology: {
    name: "Biology",
    emoji: "🧬",
    group: "subject",
    tagline: "Cells, DNA & Genetics, Human Body Systems",
    lessons: [
      {
        title: "DNA & Genetics Fundamentals",
        body:
          "• **DNA** (Deoxyribonucleic Acid) is a double helix carrying genetic instructions.\n" +
          "• **Base Pairing Rules:** Adenine (**A**) pairs with Thymine (**T**); Cytosine (**C**) pairs with Guanine (**G**).\n" +
          "• Humans have **46 chromosomes** (23 pairs) in normal body cells.",
        tip: "Mnemonic: **A**pples in the **T**ree (`A–T`), **C**ars in the **G**arage (`C–G`)!",
      },
    ],
    quizzes: [
      { q: "In DNA, Adenine (A) always pairs with which base?", opts: ["Cytosine (C)", "Guanine (G)", "Thymine (T)", "Uracil (U)"], ans: 2, exp: "In DNA, A pairs with T and C pairs with G (Uracil replaces Thymine in RNA)." },
      { q: "How many chromosomes do normal human body cells have?", opts: ["23", "46", "48", "32"], ans: 1, exp: "Humans have 46 chromosomes arranged in 23 pairs." },
    ],
  },

  coding: {
    name: "Coding & CS",
    emoji: "💻",
    group: "subject",
    tagline: "JavaScript, Python, DSA, SQL & Web Dev",
    lessons: [
      {
        title: "Big-O Time Complexity Essentials",
        body:
          "• `O(1)` — Constant (HashMap lookup, array index)\n" +
          "• `O(log n)` — Logarithmic (Binary Search)\n" +
          "• `O(n)` — Linear (Single loop through an array)\n" +
          "• `O(n log n)` — Fast sorting (Merge Sort, Quick Sort average)\n" +
          "• `O(n²)` — Quadratic (Nested loops, Bubble Sort)",
        tip: "Replacing a nested loop `O(n²)` with a HashMap/Set lookup turns it into `O(n)`!",
      },
      {
        title: "JavaScript Async/Await & Closures",
        body:
          "• `async` functions always return a `Promise`.\n" +
          "• Use `Promise.all([a(), b()])` to run independent tasks **in parallel** instead of awaiting one-by-one!\n" +
          "• Always wrap `await` inside `try { ... } catch (err) { ... }` to prevent unhandled rejections.",
        tip: "Use `===` (strict equality) instead of `==` in JavaScript to avoid type coercion bugs!",
      },
    ],
    quizzes: [
      { q: "What is the time complexity of Binary Search on a sorted array?", opts: ["O(1)", "O(log n)", "O(n)", "O(n²)"], ans: 1, exp: "Binary search halves the search space each step → O(log n)." },
      { q: "In JavaScript, which runs two independent promises in parallel?", opts: ["await a(); await b();", "Promise.all([a(), b()])", "JSON.stringify([a, b])", "Array.map()"], ans: 1, exp: "Promise.all() starts both promises simultaneously and resolves when all finish." },
    ],
  },

  history: {
    name: "History",
    emoji: "🏛️",
    group: "subject",
    tagline: "Indian History, World History & key milestones",
    lessons: [
      {
        title: "Key Milestones of Indian History",
        body:
          "• **~2600 BCE:** Indus Valley Civilization (Harappa & Mohenjo-daro — advanced urban drainage!)\n" +
          "• **322 BCE:** Maurya Empire founded by Chandragupta Maurya; Emperor Ashoka spread Buddhism.\n" +
          "• **1857:** First War of Indian Independence.\n" +
          "• **1947 (Aug 15):** Indian Independence · **1950 (Jan 26):** Constitution of India enacted (Republic Day).",
        tip: "Timeline anchors make remembering historical dates effortless!",
      },
    ],
    quizzes: [
      { q: "When did the Constitution of India come into effect (Republic Day)?", opts: ["15 August 1947", "26 January 1950", "2 October 1948", "26 November 1949"], ans: 1, exp: "Adopted on 26 Nov 1949 and enacted on 26 January 1950." },
      { q: "Which ancient civilization is famous for Harappa and Mohenjo-daro?", opts: ["Mesopotamian", "Indus Valley", "Roman", "Mayan"], ans: 1, exp: "Harappa and Mohenjo-daro were major cities of the Indus Valley Civilization." },
    ],
  },

  geography: {
    name: "Geography & GK",
    emoji: "🌍",
    group: "subject",
    tagline: "World Geography, Space, Capitals & General Knowledge",
    lessons: [
      {
        title: "Earth & Solar System Quick Facts",
        body:
          "• **8 Planets in order:** Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune\n" +
          "• **Largest Ocean:** Pacific Ocean · **Longest River:** Nile / Amazon\n" +
          "• **Highest Mountain:** Mount Everest (8,848.86 m) in the Himalayas\n" +
          "• **Atmospheric Layers:** Troposphere → Stratosphere (Ozone!) → Mesosphere → Thermosphere → Exosphere",
        tip: "Planet mnemonic: **M**y **V**ery **E**ducated **M**other **J**ust **S**erved **U**s **N**oodles!",
      },
    ],
    quizzes: [
      { q: "Which layer of Earth's atmosphere contains the protective Ozone layer?", opts: ["Troposphere", "Stratosphere", "Mesosphere", "Exosphere"], ans: 1, exp: "The ozone layer sits in the Stratosphere and absorbs harmful UV radiation." },
      { q: "Which is the largest planet in our Solar System?", opts: ["Saturn", "Earth", "Jupiter", "Neptune"], ans: 2, exp: "Jupiter is the largest planet in our Solar System." },
    ],
  },
};

const SUBJECT_ALIASES = {
  math: "maths",
  mathematics: "maths",
  ganit: "maths",
  vigyan: "science",
  sci: "science",
  phy: "physics",
  chem: "chemistry",
  bio: "biology",
  code: "coding",
  programming: "coding",
  cs: "coding",
  js: "coding",
  python: "coding",
  hist: "history",
  geo: "geography",
  gk: "geography",
  jp: "japanese",
  jpn: "japanese",
  es: "spanish",
  fr: "french",
  de: "german",
  kr: "korean",
  kor: "korean",
  hi: "hindi",
  en: "english",
  eng: "english",
};

const TRANSLATE_LANG_CODES = {
  hindi: "hi", hi: "hi",
  english: "en", en: "en",
  japanese: "ja", ja: "ja", jp: "ja",
  spanish: "es", es: "es",
  french: "fr", fr: "fr",
  german: "de", de: "de",
  korean: "ko", ko: "ko", kr: "ko",
  arabic: "ar", ar: "ar",
  russian: "ru", ru: "ru",
  chinese: "zh-CN", zh: "zh-CN",
  italian: "it", it: "it",
  portuguese: "pt", pt: "pt",
  tamil: "ta", ta: "ta",
  telugu: "te", te: "te",
  bengali: "bn", bn: "bn",
  marathi: "mr", mr: "mr",
  punjabi: "pa", pa: "pa",
  urdu: "ur", ur: "ur",
  gujarati: "gu", gu: "gu",
};

function resolveSubjectKey(raw) {
  const k = String(raw || "").trim().toLowerCase();
  if (CURRICULUM[k]) return k;
  if (SUBJECT_ALIASES[k]) return SUBJECT_ALIASES[k];
  return null;
}

// Infinite Dynamic Maths Quiz Generator!
function generateDynamicMathQuiz() {
  const kind = Math.floor(Math.random() * 4);
  if (kind === 0) {
    // Linear equation ax + b = c
    const a = 2 + Math.floor(Math.random() * 8);
    const x = 2 + Math.floor(Math.random() * 12);
    const b = 1 + Math.floor(Math.random() * 15);
    const c = a * x + b;
    const wrong = [x + 1, x - 1, x + 2].map((v) => `x = ${v}`);
    const opts = [`x = ${x}`, ...wrong].sort(() => Math.random() - 0.5);
    return {
      q: `Solve for x:  \`${a}x + ${b} = ${c}\``,
      opts,
      ans: opts.indexOf(`x = ${x}`),
      exp: `${a}x = ${c} - ${b} = ${c - b} → x = ${c - b}/${a} = ${x}.`,
    };
  }
  if (kind === 1) {
    // Percentage calculation
    const pcts = [10, 15, 20, 25, 30, 40, 50, 75];
    const p = pcts[Math.floor(Math.random() * pcts.length)];
    const base = (2 + Math.floor(Math.random() * 18)) * 20;
    const ansVal = (p * base) / 100;
    const wrong = [ansVal + 10, Math.max(1, ansVal - 10), ansVal + 20].map(String);
    const opts = [String(ansVal), ...wrong].sort(() => Math.random() - 0.5);
    return {
      q: `What is **${p}% of ${base}**?`,
      opts,
      ans: opts.indexOf(String(ansVal)),
      exp: `(${p} / 100) × ${base} = ${ansVal}.`,
    };
  }
  if (kind === 2) {
    // Area of triangle / rectangle
    const b = 4 + Math.floor(Math.random() * 14);
    const h = 4 + Math.floor(Math.random() * 12);
    const evenH = h % 2 === 0 ? h : h + 1;
    const area = (b * evenH) / 2;
    const wrong = [b * evenH, area + b, Math.max(2, area - 4)].map((v) => `${v} cm²`);
    const opts = [`${area} cm²`, ...wrong].sort(() => Math.random() - 0.5);
    return {
      q: `What is the area of a triangle with base **${b} cm** and height **${evenH} cm**?`,
      opts,
      ans: opts.indexOf(`${area} cm²`),
      exp: `Area = ½ × base × height = ½ × ${b} × ${evenH} = ${area} cm².`,
    };
  }
  // Squares / Cubes mental math
  const n = 11 + Math.floor(Math.random() * 14);
  const sq = n * n;
  const wrong = [sq + 10, sq - 10, sq + 2].map(String);
  const opts = [String(sq), ...wrong].sort(() => Math.random() - 0.5);
  return {
    q: `What is **${n}²** (${n} × ${n})?`,
    opts,
    ans: opts.indexOf(String(sq)),
    exp: `${n} × ${n} = ${sq}.`,
  };
}

// ============================================================================
// PERSISTENT SQLITE PROGRESS TRACKING (/root/Bot/data/learnbot.sqlite)
// ============================================================================
const DATA_DIR = path.join(__dirname, "data");
const ldb = openSafeDatabase(path.join(DATA_DIR, "learnbot.sqlite"), { label: "LearnBot" });

ldb.exec(`
  CREATE TABLE IF NOT EXISTS learn_users (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    xp INTEGER NOT NULL DEFAULT 0,
    lessons_done INTEGER NOT NULL DEFAULT 0,
    quiz_correct INTEGER NOT NULL DEFAULT 0,
    quiz_total INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    last_daily TEXT NOT NULL DEFAULT '',
    PRIMARY KEY (guild_id, user_id)
  );
  CREATE TABLE IF NOT EXISTS learn_mastery (
    guild_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    subject TEXT NOT NULL,
    points INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (guild_id, user_id, subject)
  );
`);

function getUserStats(guildId, userId) {
  return (
    ldb.prepare("SELECT * FROM learn_users WHERE guild_id = ? AND user_id = ?").get(String(guildId), String(userId)) || {
      guild_id: String(guildId),
      user_id: String(userId),
      xp: 0,
      lessons_done: 0,
      quiz_correct: 0,
      quiz_total: 0,
      streak: 0,
      last_daily: "",
    }
  );
}

function awardProgress(guildId, userId, { xp = 0, lesson = 0, correct = 0, total = 0, subject = null, dailyDate = null }) {
  const g = String(guildId);
  const u = String(userId);
  const cur = getUserStats(g, u);
  let nextStreak = cur.streak;
  let nextDaily = cur.last_daily;

  if (dailyDate) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    nextStreak = cur.last_daily === yesterday ? cur.streak + 1 : cur.last_daily === dailyDate ? cur.streak : 1;
    nextDaily = dailyDate;
  } else if (correct > 0) {
    nextStreak = Math.max(1, cur.streak);
  }

  ldb
    .prepare(
      `INSERT INTO learn_users (guild_id, user_id, xp, lessons_done, quiz_correct, quiz_total, streak, last_daily)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(guild_id, user_id) DO UPDATE SET
         xp = xp + ?,
         lessons_done = lessons_done + ?,
         quiz_correct = quiz_correct + ?,
         quiz_total = quiz_total + ?,
         streak = ?,
         last_daily = ?`,
    )
    .run(
      g,
      u,
      xp,
      lesson,
      correct,
      total,
      nextStreak,
      nextDaily,
      xp,
      lesson,
      correct,
      total,
      nextStreak,
      nextDaily,
    );

  if (subject && xp > 0) {
    ldb
      .prepare(
        `INSERT INTO learn_mastery (guild_id, user_id, subject, points)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(guild_id, user_id, subject) DO UPDATE SET points = points + ?`,
      )
      .run(g, u, String(subject), xp, xp);
  }
  return getUserStats(g, u);
}

// ============================================================================
// LIVE ZERO-KEY EXPLAINER & TRANSLATOR
// ============================================================================
async function explainTopic(topic) {
  const clean = String(topic || "").trim();
  const key = resolveSubjectKey(clean);
  if (key && CURRICULUM[key]) {
    const subj = CURRICULUM[key];
    const l = subj.lessons[0];
    return {
      title: `${subj.emoji} ${subj.name} — ${l.title}`,
      body: `${l.body}\n\n💡 **Tip:** ${l.tip}`,
      source: "Built-in Tutor",
    };
  }

  // Try Dictionary API for single English words
  if (/^[a-zA-Z-]{2,28}$/.test(clean)) {
    try {
      const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(clean)}`, {
        signal: AbortSignal.timeout(5000),
      });
      if (r.ok) {
        const d = await r.json();
        const entry = d?.[0];
        const meaning = entry?.meanings?.[0];
        const def = meaning?.definitions?.[0];
        if (def?.definition) {
          return {
            title: `📖 ${entry.word} ${entry.phonetic ? `(${entry.phonetic})` : ""}`,
            body:
              `**Part of Speech:** *${meaning.partOfSpeech}*\n` +
              `**Definition:** ${def.definition}` +
              (def.example ? `\n**Example:** *"${def.example}"*` : ""),
            source: "Dictionary",
          };
        }
      }
    } catch { }
  }

  // Wikipedia Live Summary for any topic (Science, History, Maths, Languages, People, Tech!)
  try {
    const sRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(clean)}&limit=1&namespace=0&format=json`,
      { signal: AbortSignal.timeout(6000) },
    );
    if (sRes.ok) {
      const sData = await sRes.json();
      const best = sData?.[1]?.[0];
      if (best) {
        const sumRes = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(best)}`,
          { signal: AbortSignal.timeout(6000) },
        );
        if (sumRes.ok) {
          const sum = await sumRes.json();
          if (sum?.extract) {
            return {
              title: `📚 ${sum.title}`,
              body: sum.extract.slice(0, 1400),
              url: sum.content_urls?.desktop?.page || null,
              source: "Wikipedia Live",
            };
          }
        }
      }
    }
  } catch { }

  return null;
}

async function translateText(targetLangRaw, text) {
  const code = TRANSLATE_LANG_CODES[String(targetLangRaw || "").toLowerCase()];
  if (!code) return { error: `Unsupported language "${targetLangRaw}". Try: \`hindi\`, \`japanese\`, \`spanish\`, \`french\`, \`german\`, \`korean\`, \`english\`, \`arabic\`, \`tamil\`, \`bengali\`.` };

  const sourceCode = code === "en" ? "autodetect" : "en";
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 450))}&langpair=${encodeURIComponent(`${sourceCode}|${code}`)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) return { error: `Translation service returned HTTP ${res.status}` };
  const data = await res.json();
  const translated = data?.responseData?.translatedText;
  if (!translated) return { error: "Could not translate that phrase." };
  return { translated, code };
}

// ============================================================================
// UI BUILDERS
// ============================================================================
function buildHubPayload(botUser) {
  const langs = Object.entries(CURRICULUM)
    .filter(([, v]) => v.group === "language")
    .map(([k, v]) => `${v.emoji} \`${k}\``)
    .join(" · ");
  const subjs = Object.entries(CURRICULUM)
    .filter(([, v]) => v.group === "subject")
    .map(([k, v]) => `${v.emoji} \`${k}\``)
    .join(" · ");

  const embed = new EmbedBuilder()
    .setColor(THEME.CRIMSON)
    .setAuthor({ name: "🎓 Midnight Academy • Interactive Learning Bot", iconURL: botUser?.displayAvatarURL?.() })
    .setTitle("🔴🔵 Learn Languages, Maths, Science & More!")
    .setDescription(
      `${THEME.DIVIDER}\n` +
        "Pick any **Language** or **Subject** from the menu below to start an interactive lesson or quiz — earn **XP**, level up, and build daily streaks!\n\n" +
        `**🗣️ Languages:**\n${langs}\n\n` +
        `**📚 Subjects:**\n${subjs}`,
    )
    .addFields({
      name: "📌 Quick Commands",
      value:
        `\`${PREFIX}lesson <topic>\` — Start interactive lesson (e.g. \`${PREFIX}lesson hindi\`, \`${PREFIX}lesson maths\`)\n` +
        `\`${PREFIX}lquiz <topic>\` — Take 4-option MCQ quiz (infinite dynamic Maths!)\n` +
        `\`${PREFIX}translate <lang> <text>\` — Translate into 20+ languages live\n` +
        `\`${PREFIX}explain <anything>\` — Instant explanation of any concept or word\n` +
        `\`${PREFIX}dailylearn\` · \`${PREFIX}lstats\` · \`${PREFIX}learnlb\``,
    })
    .setFooter({ text: "🌙 Hinata Midnight Academy • Persistent XP & Mastery" })
    .setTimestamp();

  const select = new StringSelectMenuBuilder()
    .setCustomId("learn_pick_subject")
    .setPlaceholder("📚 Choose a Language or Subject to start learning...")
    .addOptions(
      Object.entries(CURRICULUM).map(([k, v]) => ({
        label: `${v.name} (${v.group === "language" ? "Language" : "Subject"})`,
        description: v.tagline.slice(0, 95),
        value: k,
        emoji: v.emoji,
      })),
    );

  const btnRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("learn_daily").setLabel("Daily Challenge (+50 XP)").setEmoji("🎯").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId("learn_random_quiz").setLabel("Surprise Quiz").setEmoji("🎲").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId("learn_stats").setLabel("My Progress").setEmoji("📊").setStyle(ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("learn_lb").setLabel("Leaderboard").setEmoji("🏆").setStyle(ButtonStyle.Secondary),
  );

  return withThumb(embed, { components: [new ActionRowBuilder().addComponents(select), btnRow] });
}

function buildLessonPayload(subjectKey, lessonIdx, botUser) {
  const subj = CURRICULUM[subjectKey];
  const safeIdx = ((lessonIdx % subj.lessons.length) + subj.lessons.length) % subj.lessons.length;
  const lesson = subj.lessons[safeIdx];

  const embed = new EmbedBuilder()
    .setColor(safeIdx % 2 === 0 ? THEME.SAPPHIRE : THEME.CRIMSON)
    .setAuthor({
      name: `🎓 ${subj.emoji} ${subj.name} • Lesson ${safeIdx + 1}/${subj.lessons.length}`,
      iconURL: botUser?.displayAvatarURL?.(),
    })
    .setTitle(`✦ ${lesson.title}`)
    .setDescription(`${THEME.DIVIDER}\n${lesson.body}\n\n💡 **Pro Tip:** ${lesson.tip}`)
    .setFooter({ text: "🌙 +15 XP earned! Click Next Lesson or Quiz Me to practice!" })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`learn_lesson_${subjectKey}_${safeIdx + 1}`)
      .setLabel("Next Lesson")
      .setEmoji("📖")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId(`learn_quiz_${subjectKey}`)
      .setLabel(`Quiz: ${subj.name}`)
      .setEmoji("🧠")
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId("learn_hub")
      .setLabel("All Subjects")
      .setEmoji("📚")
      .setStyle(ButtonStyle.Secondary),
  );

  return withThumb(embed, { components: [row] });
}

const activeQuizzes = new Map(); // quizId -> { subjectKey, quiz, userId, isDaily, createdAt }
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of activeQuizzes.entries()) {
    if (now - v.createdAt > 15 * 60 * 1000) activeQuizzes.delete(k);
  }
}, 5 * 60 * 1000).unref?.();

function createQuizSession(subjectKey, userId, isDaily = false) {
  const subj = CURRICULUM[subjectKey];
  let qObj;
  if (subjectKey === "maths" && Math.random() < 0.65) {
    qObj = generateDynamicMathQuiz();
  } else {
    qObj = subj.quizzes[Math.floor(Math.random() * subj.quizzes.length)];
  }
  const qid = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  activeQuizzes.set(qid, { subjectKey, quiz: qObj, userId, isDaily, createdAt: Date.now() });
  return { qid, subj, qObj };
}

function buildQuizPayload(subjectKey, userId, botUser, isDaily = false) {
  const { qid, subj, qObj } = createQuizSession(subjectKey, userId, isDaily);
  const letters = ["A", "B", "C", "D"];
  const optsText = qObj.opts.map((o, i) => `**${letters[i]}.** ${o}`).join("\n");

  const embed = new EmbedBuilder()
    .setColor(isDaily ? THEME.CRIMSON : THEME.ELECTRIC)
    .setAuthor({
      name: isDaily ? `🎯 Daily Challenge • ${subj.emoji} ${subj.name}` : `🧠 ${subj.emoji} ${subj.name} Quiz`,
      iconURL: botUser?.displayAvatarURL?.(),
    })
    .setTitle(isDaily ? "🔥 Daily Bonus Quiz (+50 XP!)" : `✦ ${subj.name} Practice Question`)
    .setDescription(`${THEME.DIVIDER}\n**${qObj.q}**\n\n${optsText}`)
    .setFooter({ text: "🌙 Pick A, B, C, or D below!" })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    letters.map((L, i) =>
      new ButtonBuilder()
        .setCustomId(`lqa_${qid}_${i}`)
        .setLabel(L)
        .setStyle(i % 2 === 0 ? ButtonStyle.Primary : ButtonStyle.Secondary),
    ),
  );

  return withThumb(embed, { components: [row] });
}

// ============================================================================
// DUAL-BOT DISCORD CLIENTS & HANDLERS (SERVERS + DMs ON BOTH BOTS!)
// ============================================================================
const learnWorkers = [];
const dmBridgeModules = [];

function createLearnWorker(token, idx) {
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

  const worker = { idx, token, client, ready: false };

  client.once(Events.ClientReady, (c) => {
    worker.ready = true;
    console.log(`🎓 [Learn Bot #${idx + 1}] Online as ${c.user.tag} (${c.guilds.cache.size} servers | DMs ENABLED)`);
    if (idx === 0) {
      console.log(`📚 Loaded ${Object.keys(CURRICULUM).length} topics (7 Languages + 8 Subjects) | Prefix: ${PREFIX}`);
    }
  });

  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot) return;
    if (!message.content.startsWith(PREFIX)) return;

    // Prevent duplicate replies inside shared servers — BOTH bots reply in DMs!
    if (message.guild && idx > 0) {
      const primaryInGuild = learnWorkers.some(
        (w) => w.idx < idx && w.ready && w.client.guilds.cache.has(message.guild.id),
      );
      if (primaryInGuild) return;
    }

    const scopeGuildId = message.guild?.id || "dm";
    const raw = message.content.slice(PREFIX.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();
    const rest = args.slice(1).join(" ").trim();

    if (cmd === "learn" || cmd === "tutor") {
      const key = resolveSubjectKey(args[1]);
      if (key) {
        awardProgress(scopeGuildId, message.author.id, { xp: 15, lesson: 1, subject: key });
        return message.reply(buildLessonPayload(key, 0, client.user));
      }
      return message.reply(buildHubPayload(client.user));
    }

    if (cmd === "lesson" || cmd === "lang" || cmd === "subject") {
      const key = resolveSubjectKey(args[1]);
      if (!key) {
        return message.reply(buildHubPayload(client.user));
      }
      const idxNum = Math.max(0, (parseInt(args[2], 10) || 1) - 1);
      awardProgress(scopeGuildId, message.author.id, { xp: 15, lesson: 1, subject: key });
      return message.reply(buildLessonPayload(key, idxNum, client.user));
    }

    if (cmd === "lquiz" || cmd === "practice") {
      const keys = Object.keys(CURRICULUM);
      const key = resolveSubjectKey(args[1]) || keys[Math.floor(Math.random() * keys.length)];
      return message.reply(buildQuizPayload(key, message.author.id, client.user, false));
    }

    if (cmd === "dailylearn") {
      const today = new Date().toISOString().slice(0, 10);
      const st = getUserStats(scopeGuildId, message.author.id);
      if (st.last_daily === today) {
        return message.reply(
          `✅ You already completed today's Daily Challenge! Current streak: **🔥 ${st.streak} day(s)** · Practice more anytime with \`${PREFIX}lquiz\`.`,
        );
      }
      const keys = Object.keys(CURRICULUM);
      const pick = keys[Math.floor(Math.random() * keys.length)];
      return message.reply(buildQuizPayload(pick, message.author.id, client.user, true));
    }

    if (cmd === "explain") {
      if (!rest) return message.reply(`Usage: \`${PREFIX}explain <any word, science/maths/history/coding topic>\``);
      const loading = await message.reply(`🔎 Looking up **${rest.slice(0, 80)}**...`);
      const info = await explainTopic(rest);
      if (!info) {
        return loading.edit(`❌ Couldn't find a summary for \`${rest.slice(0, 80)}\`. Try \`${PREFIX}learn\` to browse built-in lessons!`);
      }
      const embed = new EmbedBuilder()
        .setColor(THEME.SAPPHIRE)
        .setAuthor({ name: `🎓 Midnight Academy • ${info.source}`, iconURL: client.user?.displayAvatarURL?.() })
        .setTitle(info.title.slice(0, 240))
        .setURL(info.url || null)
        .setDescription(`${THEME.DIVIDER}\n${info.body}`)
        .setFooter({ text: `Requested by ${message.author.username} • +10 XP` });
      awardProgress(scopeGuildId, message.author.id, { xp: 10 });
      return loading.edit({ content: null, ...withThumb(embed) });
    }

    if (cmd === "translate") {
      const targetLang = args[1];
      const phrase = args.slice(2).join(" ").trim();
      if (!targetLang || !phrase) {
        return message.reply(`Usage: \`${PREFIX}translate <hindi|japanese|spanish|french|german|korean|...> <text>\``);
      }
      const res = await translateText(targetLang, phrase).catch(() => ({ error: "Translation request timed out." }));
      if (res.error) return message.reply(`❌ ${res.error}`);
      awardProgress(scopeGuildId, message.author.id, { xp: 5, subject: resolveSubjectKey(targetLang) || null });
      const embed = new EmbedBuilder()
        .setColor(THEME.CRIMSON)
        .setAuthor({ name: "🌐 Midnight Academy • Live Translator", iconURL: client.user?.displayAvatarURL?.() })
        .setDescription(
          `${THEME.DIVIDER}\n` +
            `**Original:** ${phrase.slice(0, 400)}\n` +
            `**Translated (${targetLang.toUpperCase()} · \`${res.code}\`):**\n### ${res.translated}`,
        )
        .setFooter({ text: `Requested by ${message.author.username} • +5 XP` });
      return message.reply(withThumb(embed));
    }

    if (cmd === "learnprofile" || cmd === "lstats") {
      const target = message.mentions.users.first() || message.author;
      const st = getUserStats(scopeGuildId, target.id);
      const level = Math.floor(st.xp / 100) + 1;
      const acc = st.quiz_total > 0 ? Math.round((st.quiz_correct / st.quiz_total) * 100) : 0;
      const topSubjs = ldb
        .prepare("SELECT subject, points FROM learn_mastery WHERE guild_id = ? AND user_id = ? ORDER BY points DESC LIMIT 5")
        .all(scopeGuildId, target.id);
      const masteryText = topSubjs.length
        ? topSubjs
            .map((r) => {
              const s = CURRICULUM[r.subject];
              return `${s?.emoji || "📘"} **${s?.name || r.subject}** — ${r.points} XP`;
            })
            .join("\n")
        : "*Start your first lesson with `%learn`!*";

      const embed = new EmbedBuilder()
        .setColor(THEME.SAPPHIRE)
        .setAuthor({ name: `🎓 ${target.username}'s Learning Profile`, iconURL: target.displayAvatarURL?.() })
        .setDescription(
          `${THEME.DIVIDER}\n` +
            `⭐ **Level ${level}** (\`${st.xp} XP\`) · 🔥 **Streak:** ${st.streak} day(s)\n` +
            `📖 **Lessons:** ${st.lessons_done} · 🧠 **Quiz Accuracy:** ${acc}% (${st.quiz_correct}/${st.quiz_total})\n\n` +
            `**Top Subjects:**\n${masteryText}`,
        )
        .setFooter({ text: "🌙 Hinata Midnight Academy" });
      return message.reply(withThumb(embed));
    }

    if (cmd === "learnlb") {
      const rows = ldb
        .prepare("SELECT * FROM learn_users WHERE guild_id = ? ORDER BY xp DESC LIMIT 10")
        .all(scopeGuildId);
      if (!rows.length) {
        return message.reply(`🏆 No learners yet! Run \`${PREFIX}learn\` or \`${PREFIX}lquiz\` to take #1!`);
      }
      const medals = ["🥇", "🥈", "🥉"];
      const desc = rows
        .map((r, i) => {
          const lvl = Math.floor(r.xp / 100) + 1;
          return `${medals[i] || `**#${i + 1}**`} <@${r.user_id}> — **Lvl ${lvl}** (\`${r.xp} XP\` · 🔥 ${r.streak}d · 🧠 ${r.quiz_correct}/${r.quiz_total})`;
        })
        .join("\n");
      const lbTitle = message.guild ? `${message.guild.name} — Learning Leaderboard` : "DM Learning Leaderboard";
      const embed = new EmbedBuilder()
        .setColor(THEME.CRIMSON)
        .setAuthor({ name: `🏆 ${lbTitle}`, iconURL: client.user?.displayAvatarURL?.() })
        .setDescription(`${THEME.DIVIDER}\n${desc}`)
        .setFooter({ text: "🌙 Earn XP with %learn, %lquiz, %dailylearn & %translate" });
      return message.reply(withThumb(embed));
    }
  });

  // ── Interactive Dropdown & Quiz/Lesson Buttons ──────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      const scopeGuildId = interaction.guildId || "dm";

      if (interaction.isStringSelectMenu() && interaction.customId === "learn_pick_subject") {
        const key = interaction.values[0];
        if (!CURRICULUM[key]) return;
        awardProgress(scopeGuildId, interaction.user.id, { xp: 15, lesson: 1, subject: key });
        return interaction.reply(buildLessonPayload(key, 0, client.user));
      }

      if (!interaction.isButton()) return;
      const id = interaction.customId;

      if (id === "learn_hub") {
        return interaction.reply(buildHubPayload(client.user));
      }

      if (id === "learn_daily") {
        const today = new Date().toISOString().slice(0, 10);
        const st = getUserStats(scopeGuildId, interaction.user.id);
        if (st.last_daily === today) {
          return interaction.reply({ content: `✅ Daily Challenge already done today! Streak: 🔥 **${st.streak} day(s)**`, ephemeral: true });
        }
        const keys = Object.keys(CURRICULUM);
        return interaction.reply(buildQuizPayload(keys[Math.floor(Math.random() * keys.length)], interaction.user.id, client.user, true));
      }

      if (id === "learn_random_quiz") {
        const keys = Object.keys(CURRICULUM);
        return interaction.reply(buildQuizPayload(keys[Math.floor(Math.random() * keys.length)], interaction.user.id, client.user, false));
      }

      if (id === "learn_stats") {
        const st = getUserStats(scopeGuildId, interaction.user.id);
        const lvl = Math.floor(st.xp / 100) + 1;
        const acc = st.quiz_total > 0 ? Math.round((st.quiz_correct / st.quiz_total) * 100) : 0;
        return interaction.reply({
          content: `📊 **${interaction.user.username}** — Level **${lvl}** (\`${st.xp} XP\`) · 📖 **${st.lessons_done}** lessons · 🧠 **${acc}%** quiz accuracy · 🔥 **${st.streak}d** streak`,
          ephemeral: true,
        });
      }

      if (id === "learn_lb") {
        const rows = ldb.prepare("SELECT * FROM learn_users WHERE guild_id = ? ORDER BY xp DESC LIMIT 10").all(scopeGuildId);
        const text = rows.length
          ? rows.map((r, i) => `**#${i + 1}** <@${r.user_id}> — **${r.xp} XP** (Lvl ${Math.floor(r.xp / 100) + 1})`).join("\n")
          : "No learners yet! Take a quiz to claim #1!";
        return interaction.reply({ content: `🏆 **Top Learners:**\n${text}`, ephemeral: true });
      }

      if (id.startsWith("learn_lesson_")) {
        const [, , subjectKey, idxStr] = id.split("_");
        if (!CURRICULUM[subjectKey]) return;
        awardProgress(scopeGuildId, interaction.user.id, { xp: 15, lesson: 1, subject: subjectKey });
        return interaction.update(buildLessonPayload(subjectKey, parseInt(idxStr, 10) || 0, client.user));
      }

      if (id.startsWith("learn_quiz_")) {
        const subjectKey = id.replace("learn_quiz_", "");
        if (!CURRICULUM[subjectKey]) return;
        return interaction.reply(buildQuizPayload(subjectKey, interaction.user.id, client.user, false));
      }

      if (id.startsWith("lqa_")) {
        const [, qid, choiceStr] = id.split("_");
        const session = activeQuizzes.get(qid);
        if (!session) {
          return interaction.reply({ content: "⏱️ This quiz expired — start a fresh one with `%lquiz`!", ephemeral: true });
        }
        activeQuizzes.delete(qid);
        const choice = parseInt(choiceStr, 10);
        const isRight = choice === session.quiz.ans;
        const letters = ["A", "B", "C", "D"];
        const earnedXp = isRight ? (session.isDaily ? 50 : 25) : 5;
        const today = session.isDaily ? new Date().toISOString().slice(0, 10) : null;
        const updated = awardProgress(scopeGuildId, interaction.user.id, {
          xp: earnedXp,
          correct: isRight ? 1 : 0,
          total: 1,
          subject: session.subjectKey,
          dailyDate: today,
        });
        const subj = CURRICULUM[session.subjectKey];
        const lvl = Math.floor(updated.xp / 100) + 1;

        const resEmbed = new EmbedBuilder()
          .setColor(isRight ? THEME.SUCCESS : THEME.CRIMSON)
          .setAuthor({
            name: `${subj.emoji} ${subj.name} • ${isRight ? "CORRECT!" : "NICE TRY!"}`,
            iconURL: interaction.user.displayAvatarURL?.(),
          })
          .setTitle(isRight ? `✅ Correct! +${earnedXp} XP` : `❌ Answer was ${letters[session.quiz.ans]} (+${earnedXp} XP for trying)`)
          .setDescription(
            `${THEME.DIVIDER}\n` +
              `**Question:** ${session.quiz.q}\n` +
              `**Correct Answer:** **${letters[session.quiz.ans]}. ${session.quiz.opts[session.quiz.ans]}**\n\n` +
              `💡 **Explanation:** ${session.quiz.exp}`,
          )
          .setFooter({ text: `⭐ Level ${lvl} (${updated.xp} XP) • 🔥 Streak: ${updated.streak}d` });

        const nextRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId(`learn_quiz_${session.subjectKey}`)
            .setLabel(`Next ${subj.name} Question`)
            .setEmoji("➡️")
            .setStyle(ButtonStyle.Primary),
          new ButtonBuilder()
            .setCustomId(`learn_lesson_${session.subjectKey}_0`)
            .setLabel("Review Lesson")
            .setEmoji("📖")
            .setStyle(ButtonStyle.Secondary),
          new ButtonBuilder()
            .setCustomId("learn_hub")
            .setLabel("Change Subject")
            .setEmoji("📚")
            .setStyle(ButtonStyle.Secondary),
        );

        return interaction.update(withThumb(resEmbed, { components: [nextRow] }));
      }
    } catch (err) {
      console.error("[LearnBot] Interaction error:", err.message);
    }
  });

  // On Bot 2 (DISCORD_TOKEN1, idx === 0 when distinct from Bot 1), attach DM-only bridges for Memes & ToD
  // plus Partner/UPI Payments for Bot 2 DMs & Bot 2-only servers (zero duplicate server replies!)
  if (idx === 0 && process.env.DISCORD_TOKEN1 && token === process.env.DISCORD_TOKEN1 && process.env.DISCORD_TOKEN1 !== process.env.DISCORD_TOKEN) {
    dmBridgeModules.push(
      initMemeModule({ client, prefix: PREFIX, dmOnly: true }),
      initTruthOrDareModule({ client, prefix: PREFIX, dmOnly: true }),
      initPartnerPaymentsModule({
        client,
        prefix: PREFIX,
        skipSuiteLock: true,
        shouldSkipGuild: (gid) =>
          learnWorkers.some((w) => w.idx > 0 && w.ready && w.client.guilds.cache.has(gid)),
      }),
    );
  }

  botLock.attachClientLockGuard(client, `learnBot.js#${idx + 1}`, { scope: idx === 0 ? "learn" : `learn_b${idx + 1}` });
  learnWorkers.push(worker);
  client.login(token).catch((err) => {
    console.error(`❌ [Learn Bot #${idx + 1}] Login failed:`, err.message);
  });
}

BOT_TOKENS.forEach((tok, i) => createLearnWorker(tok, i));

function shutdown(sig) {
  console.log(`🛑 [LearnBot] Shutting down (${sig})...`);
  for (const mod of dmBridgeModules) {
    try { mod.shutdown?.(); } catch { }
  }
  try { ldb.close(); } catch { }
  for (const w of learnWorkers) {
    try { w.client.destroy(); } catch { }
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
