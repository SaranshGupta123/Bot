// ============================================================================
// GAME INTELLIGENCE ENGINE — Cross-Platform (VPS Linux, Windows, Discord & Web)
// Zero-Key Live APIs:
//   • CheapShark API (25+ stores: Steam, Epic, GOG, Humble, GMG, Fanatical...)
//     -> Real-time Price Drops, Historical All-Time Lows, Multi-Store Compare
//   • Epic Games Store Free Promotions API -> Live Weekly 100% Free Games
//   • GamerPower Public API -> Live Free Giveaways (Steam, Epic, PC, Mobile)
//   • FreeToGame Public API -> Top Free-to-Play PC/Browser Games by Genre
// Built-In Pro Coach Engine (+ optional Gemini AI deep coaching):
//   • Aim & eDPI Analyzer, Optimal Game Config, Thinking/Game-Sense,
//     Daily Training Routine, Smart Budget Buyer (BP, Skins, Packs, Gear)
//     & Personalized "What Game Should I Play?" Recommender
// ============================================================================

const { GoogleGenAI } = require("@google/genai");

const USD_TO_INR = Number(process.env.USD_TO_INR || 84.5);

// Simple TTL memory cache so APIs stay fast and never rate-limit
const intelCache = new Map(); // key -> { ts, data }
function getCached(key, ttlMs) {
  const hit = intelCache.get(key);
  if (hit && Date.now() - hit.ts < ttlMs) return hit.data;
  return null;
}
function setCached(key, data) {
  intelCache.set(key, { ts: Date.now(), data });
  if (intelCache.size > 200) intelCache.delete(intelCache.keys().next().value);
  return data;
}

async function fetchJsonSafe(url, headers = {}, timeoutMs = 11000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "BattamizGameStatsHub/3.0 (https://github.com/SaranshGupta123/Bot)",
        Accept: "application/json",
        ...headers,
      },
      signal: ctrl.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch { }
    return { ok: res.ok, status: res.status, json };
  } catch (err) {
    return { ok: false, status: 0, json: null, error: err.message };
  } finally {
    clearTimeout(t);
  }
}

function fmtUsdInr(usd) {
  const n = Number(usd) || 0;
  if (n <= 0) return "**FREE** ($0 / ₹0)";
  const inr = Math.round(n * USD_TO_INR);
  return `$${n.toFixed(2)} (~₹${inr.toLocaleString("en-IN")})`;
}

// ============================================================================
// 1. MULTI-STORE PRICE COMPARISON & PRICE-DROP TRACKER (CheapShark — 25+ Stores)
// ============================================================================

async function getStoreMap() {
  const cached = getCached("cs_stores", 6 * 60 * 60 * 1000);
  if (cached) return cached;
  const res = await fetchJsonSafe("https://www.cheapshark.com/api/1.0/stores");
  const map = {};
  if (res.ok && Array.isArray(res.json)) {
    for (const s of res.json) {
      map[String(s.storeID)] = {
        id: String(s.storeID),
        name: s.storeName,
        active: Boolean(s.isActive),
        icon: s.images?.icon ? `https://www.cheapshark.com${s.images.icon}` : "",
      };
    }
  }
  return setCached("cs_stores", map);
}

/**
 * Fetches hottest live price drops across 25+ PC game stores right now.
 */
async function getHotPriceDrops({ maxPrice = 30, sortBy = "Savings", limit = 12, storeId = "" } = {}) {
  const cacheKey = `hot_${maxPrice}_${sortBy}_${limit}_${storeId}`;
  const cached = getCached(cacheKey, 5 * 60 * 1000);
  if (cached) return cached;

  const stores = await getStoreMap();
  const params = new URLSearchParams({
    onSale: "1",
    upperPrice: String(Math.max(1, Math.min(100, Number(maxPrice) || 30))),
    sortBy: ["Savings", "Deal Rating", "Price", "Metacritic", "Recent"].includes(sortBy) ? sortBy : "Savings",
    pageSize: String(Math.max(5, Math.min(25, Number(limit) || 12))),
  });
  if (storeId) params.set("storeID", String(storeId));

  const res = await fetchJsonSafe(`https://www.cheapshark.com/api/1.0/deals?${params.toString()}`);
  if (!res.ok || !Array.isArray(res.json)) {
    return { ok: false, error: `Deals API unavailable (HTTP ${res.status || "timeout"})`, deals: [] };
  }

  const deals = res.json.map((d) => {
    const saleUsd = Number(d.salePrice || 0);
    const normalUsd = Number(d.normalPrice || 0);
    const savings = Math.round(Number(d.savings || 0));
    const store = stores[String(d.storeID)] || { name: `Store #${d.storeID}`, icon: "" };
    const status =
      saleUsd === 0
        ? "🎁 100% FREE RIGHT NOW!"
        : savings >= 75
          ? "🔥 MASSIVE PRICE DROP"
          : savings >= 50
            ? "📉 STRONG SALE"
            : "💛 MODERATE DISCOUNT";
    return {
      dealId: d.dealID,
      gameId: d.gameID,
      title: d.title,
      storeId: String(d.storeID),
      storeName: store.name,
      saleUsd,
      saleInr: Math.round(saleUsd * USD_TO_INR),
      normalUsd,
      normalInr: Math.round(normalUsd * USD_TO_INR),
      savings,
      dealRating: Number(d.dealRating || 0),
      metacritic: Number(d.metacriticScore || 0),
      steamRatingPercent: Number(d.steamRatingPercent || 0),
      thumb: d.thumb || "",
      status,
      dealUrl: `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(d.dealID)}`,
    };
  });

  return setCached(cacheKey, { ok: true, usdToInr: USD_TO_INR, deals });
}

/**
 * Compares a specific game's live prices across Steam, Epic, GOG, Humble, GMG, Fanatical, etc.,
 * PLUS shows Historical Cheapest Ever Price vs Current Price so you know whether to BUY or WAIT!
 */
async function compareGamePrices(query) {
  const q = String(query || "").trim();
  if (!q) return { ok: false, error: "Provide a game title to compare prices (e.g. `Cyberpunk 2077`, `GTA V`, `Elden Ring`)." };

  const cacheKey = `cmp_${q.toLowerCase()}`;
  const cached = getCached(cacheKey, 5 * 60 * 1000);
  if (cached) return cached;

  const [searchRes, steamInRes] = await Promise.all([
    fetchJsonSafe(`https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(q)}&limit=15`),
    fetchJsonSafe(`https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(q)}&l=english&cc=IN`),
  ]);

  const steamInItem = steamInRes.ok && Array.isArray(steamInRes.json?.items) ? steamInRes.json.items[0] : null;
  const steamInOffer = steamInItem?.price
    ? {
        storeId: "steam-in",
        storeName: "Steam (India Regional ₹)",
        priceUsd: Number((steamInItem.price.final / 100 / USD_TO_INR).toFixed(2)),
        priceInr: Math.round(steamInItem.price.final / 100),
        retailUsd: Number((steamInItem.price.initial / 100 / USD_TO_INR).toFixed(2)),
        retailInr: Math.round(steamInItem.price.initial / 100),
        savings: steamInItem.price.initial > 0 ? Math.round((1 - steamInItem.price.final / steamInItem.price.initial) * 100) : 0,
        dealUrl: `https://store.steampowered.com/app/${steamInItem.id}`,
      }
    : null;

  if (!searchRes.ok || !Array.isArray(searchRes.json) || !searchRes.json.length) {
    if (steamInOffer) {
      return setCached(cacheKey, {
        ok: true,
        gameId: String(steamInItem.id),
        title: steamInItem.name,
        thumb: steamInItem.tiny_image || "",
        steamAppId: String(steamInItem.id),
        usdToInr: USD_TO_INR,
        cheapestEverUsd: steamInOffer.priceUsd,
        cheapestEverInr: steamInOffer.priceInr,
        cheapestEverDate: "Steam India Live",
        currentBest: steamInOffer,
        trendBadge: steamInOffer.savings >= 50 ? "PRICE DROP" : steamInOffer.savings > 0 ? "ON SALE" : "STEAM LIVE",
        trendVerdict:
          steamInOffer.savings > 0
            ? `🔥 Steam India is -${steamInOffer.savings}% off right now (₹${steamInOffer.priceInr.toLocaleString("en-IN")})!`
            : `🇮🇳 Steam India Regional Price: ₹${steamInOffer.priceInr.toLocaleString("en-IN")}.`,
        offers: [steamInOffer],
        otherMatches: [],
      });
    }
    return { ok: false, error: `No store listings found for \`${q}\`. Try a shorter title like \`Cyberpunk\` or \`Witcher 3\`.` };
  }

  // Pick the closest exact title match (avoid random DLC/SFX packs when searching full games)
  const qNorm = q.toLowerCase().replace(/[^a-z0-9]/g, "");
  const bestMatch =
    searchRes.json.find((m) => String(m.external || "").toLowerCase().replace(/[^a-z0-9]/g, "") === qNorm) ||
    searchRes.json.find((m) => String(m.external || "").toLowerCase().includes(q.toLowerCase()) && !/sfx|soundtrack|dlc|pack/i.test(m.external)) ||
    searchRes.json[0];
  const [detailRes, stores] = await Promise.all([
    fetchJsonSafe(`https://www.cheapshark.com/api/1.0/games?id=${encodeURIComponent(bestMatch.gameID)}`),
    getStoreMap(),
  ]);

  if (!detailRes.ok || !detailRes.json) {
    return { ok: false, error: "Failed to fetch detailed store comparison." };
  }

  const info = detailRes.json.info || {};
  const cheapEver = detailRes.json.cheapestPriceEver || {};
  const cheapestEverUsd = Number(cheapEver.price || 0);
  const cheapestEverDate = cheapEver.date ? new Date(Number(cheapEver.date) * 1000).toISOString().slice(0, 10) : "Unknown";

  const offers = (detailRes.json.deals || [])
    .map((d) => {
      const priceUsd = Number(d.price || 0);
      const retailUsd = Number(d.retailPrice || 0);
      const savings = Math.round(Number(d.savings || 0));
      const store = stores[String(d.storeID)] || { name: `Store #${d.storeID}` };
      return {
        storeId: String(d.storeID),
        storeName: store.name,
        priceUsd,
        priceInr: Math.round(priceUsd * USD_TO_INR),
        retailUsd,
        retailInr: Math.round(retailUsd * USD_TO_INR),
        savings,
        dealUrl: `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(d.dealID)}`,
      };
    });

  if (steamInOffer) {
    offers.push(steamInOffer);
  }
  offers.sort((a, b) => a.priceInr - b.priceInr);

  const currentBest = offers[0] || null;
  let trendVerdict = "⏳ WAIT FOR SALE — Currently near full retail price.";
  let trendBadge = "HIGH / FULL PRICE";
  if (currentBest) {
    if (currentBest.priceUsd === 0) {
      trendVerdict = "🎁 FREE RIGHT NOW — Claim it immediately!";
      trendBadge = "FREE";
    } else if (cheapestEverUsd > 0 && currentBest.priceUsd <= cheapestEverUsd * 1.05) {
      trendVerdict = "📉 ALL-TIME LOW! Best possible time to buy right now.";
      trendBadge = "ALL-TIME LOW";
    } else if (currentBest.savings >= 50) {
      trendVerdict = `🔥 GREAT DROP (-${currentBest.savings}%) — Strong buy! (Historical low was $${cheapestEverUsd.toFixed(2)})`;
      trendBadge = "PRICE DROP";
    } else if (currentBest.savings >= 20) {
      trendVerdict = `💛 MODERATE SALE (-${currentBest.savings}%) — Good, or wait for Steam/Epic seasonal sale (~$${cheapestEverUsd.toFixed(2)}).`;
      trendBadge = "ON SALE";
    }
  }

  const result = {
    ok: true,
    gameId: String(bestMatch.gameID),
    title: info.title || bestMatch.external,
    thumb: info.thumb || bestMatch.thumb || "",
    steamAppId: info.steamAppID || null,
    usdToInr: USD_TO_INR,
    cheapestEverUsd,
    cheapestEverInr: Math.round(cheapestEverUsd * USD_TO_INR),
    cheapestEverDate,
    currentBest,
    trendBadge,
    trendVerdict,
    offers: offers.slice(0, 12),
    otherMatches: searchRes.json.slice(1, 5).map((m) => ({
      gameId: m.gameID,
      title: m.external,
      cheapestUsd: Number(m.cheapest || 0),
    })),
  };

  return setCached(cacheKey, result);
}

// ============================================================================
// 2. LIVE FREE GAMES & GIVEAWAYS (Epic Games + GamerPower + FreeToGame)
// ============================================================================

async function fetchFreeGames({ category = "all" } = {}) {
  const cacheKey = `free_${category}`;
  const cached = getCached(cacheKey, 10 * 60 * 1000);
  if (cached) return cached;

  const [epicRes, gpRes, ftgRes] = await Promise.all([
    fetchJsonSafe("https://store-site-backend-static.ak.epicgames.com/freeGamesPromotions?locale=en-US&country=IN&allowCountries=IN"),
    fetchJsonSafe("https://www.gamerpower.com/api/giveaways?sort-by=popularity"),
    fetchJsonSafe("https://www.freetogame.com/api/games?platform=pc&sort-by=popularity"),
  ]);

  // 1) Parse Epic Games Store weekly freebies (current + upcoming)
  const epicFreeNow = [];
  const epicUpcoming = [];
  const elements = epicRes.ok ? epicRes.json?.data?.Catalog?.searchStore?.elements || [] : [];
  for (const el of elements) {
    const promos = el.promotions;
    if (!promos) continue;
    const slug = el.catalogNs?.mappings?.[0]?.pageSlug || el.productSlug || el.urlSlug || "";
    const url = slug ? `https://store.epicgames.com/en-US/p/${slug}` : "https://store.epicgames.com/en-US/free-games";
    const img = (el.keyImages || []).find((i) => i.type === "OfferImageWide" || i.type === "Thumbnail")?.url || "";
    const origPrice = el.price?.totalPrice?.fmtPrice?.originalPrice || "$0";

    const curOffer = promos.promotionalOffers?.[0]?.promotionalOffers?.[0];
    const upOffer = promos.upcomingPromotionalOffers?.[0]?.promotionalOffers?.[0];

    if (curOffer && curOffer.discountSetting?.discountPercentage === 0) {
      epicFreeNow.push({
        title: el.title,
        store: "Epic Games Store",
        originalPrice: origPrice,
        endsAt: curOffer.endDate || "",
        image: img,
        url,
      });
    } else if (upOffer && upOffer.discountSetting?.discountPercentage === 0) {
      epicUpcoming.push({
        title: el.title,
        store: "Epic Games Store (Upcoming)",
        originalPrice: origPrice,
        startsAt: upOffer.startDate || "",
        image: img,
        url,
      });
    }
  }

  // 2) Parse GamerPower Live Giveaways (Steam, Epic, GOG, PC, Mobile, Loot)
  const giveaways = (gpRes.ok && Array.isArray(gpRes.json) ? gpRes.json : [])
    .filter((g) => g && g.status === "Active")
    .slice(0, 14)
    .map((g) => ({
      id: g.id,
      title: g.title,
      worth: g.worth && g.worth !== "N/A" ? g.worth : "Free",
      platforms: g.platforms || "PC",
      type: g.type || "Game",
      endsAt: g.end_date || "Limited Time",
      image: g.thumbnail || "",
      url: g.open_giveaway_url || g.gamerpower_url || "",
    }));

  // 3) Parse FreeToGame Top Free-To-Play PC Games
  const catLower = String(category || "all").toLowerCase();
  const f2pRaw = ftgRes.ok && Array.isArray(ftgRes.json) ? ftgRes.json : [];
  const f2pFiltered = f2pRaw
    .filter((g) => {
      if (!g) return false;
      if (catLower === "all" || catLower === "pc" || catLower === "epic" || catLower === "giveaways") return true;
      return String(g.genre || "").toLowerCase().includes(catLower);
    })
    .slice(0, 12)
    .map((g) => ({
      title: g.title,
      genre: g.genre || "Action",
      platform: g.platform || "PC",
      desc: g.short_description || "",
      image: g.thumbnail || "",
      url: g.game_url || "",
    }));

  return setCached(cacheKey, {
    ok: true,
    epicFreeNow,
    epicUpcoming,
    giveaways,
    freeToPlay: f2pFiltered,
    fetchedAt: new Date().toISOString(),
  });
}

// ============================================================================
// 3. PRO GAMING COACH, AIM / CONFIG / THINKING / TRAINING / BUDGET ADVISOR
// ============================================================================

const GAME_PROFILES = {
  valorant: {
    name: "Valorant",
    emoji: "🎯",
    edpiSweetSpot: [200, 360],
    proConfig: {
      dpi: "800 DPI (1000Hz polling)",
      sens: "0.28 – 0.42 (eDPI 224–336)",
      crosshair: "0;P;c;5;h;0;f;0;0l;4;0o;2;0a;1;0f;0;1b;0 (Cyan Inner-Lines 1-4-2-2)",
      graphics: "All Low + Multithreaded Rendering ON + NVIDIA Reflex ON + Boost + RawInputBuffer ON",
      audio: "HRTF ON (crucial for vertical footsteps)",
    },
    thinking: [
      "Pre-aim head-level BEFORE swinging every angle (80% of aim is crosshair placement, not flicking).",
      "Never dry-peek an Operator or multiple enemies — always jump-spot, jiggle, or ask for a flash/smoke.",
      "Trade your entry fragger within 1.5 seconds; playing bait loses rounds even with high K/D.",
      "Economy discipline: Full buy or full eco with your team — never force solo with 2,400 creds.",
      "After planting spike, play crossfires and time — stop hunting solo kills in 3v1 post-plants.",
    ],
    training: [
      "5 min — Practice Range: 100 Bots Strafe + Burst (2-bullet vandal bursts, zero crouching).",
      "8 min — Medium/Hard Bots OR Aim Lab Gridshot + Sixshot + Microflex (focus on 95%+ accuracy, not speed).",
      "10 min — 2 Deathmatches: 1 with Guardian/Sheriff (head-level discipline), 1 with Vandal/Phantom (stop-shoot movement).",
      "5 min — Review your last 2 deaths in Replay/Tracker: ask 'Was I exposed to 2 angles? Did I swing without util?'",
    ],
    budgets: {
      zero: [
        "₹0 / $0 (100% Free): Grind Agent Contracts for free Sidearm skins (Omen Ghost, Chamber Classic, Reyna Ghost).",
        "Use free Aim Lab / Practice Range — skins do NOT boost aim; invest time in crosshair placement & comms.",
      ],
      low: [
        "₹800–₹1,000 ($10): **Battle Pass (1,000 VP)** is #1 best value — gives 12+ skins, 1 Knife, AND ~160 Radianite Points!",
        "Avoid buying single 875 VP filler skins without VFX/finishers.",
      ],
      mid: [
        "₹1,800–₹2,500 ($20–$30): Wait for **Night Market** (30–49% off Premium skins like Prime/Reaver/Ion/Oni Vandal/Phantom at ~1,100–1,400 VP) + 1 Battle Pass for Radianite.",
        "Hardware priority: Upgrade to a large 450×400mm cloth mousepad (₹500–₹1,200) before buying expensive skins!",
      ],
      high: [
        "₹4,000+ ($50+): Pick ONE top-tier Vandal/Phantom with clean sound (Kuronami, Prime, Reaver, Prelude to Chaos) + Battle Pass for Radianite — skip full 8,700 VP bundles unless you love the knife too.",
        "Best real performance upgrade: Lightweight 60g gaming mouse (Logitech G304 / Razer Viper / VXE R1) + 144Hz+ monitor.",
      ],
    },
  },
  cs2: {
    name: "Counter-Strike 2",
    emoji: "💣",
    edpiSweetSpot: [600, 1000],
    proConfig: {
      dpi: "800 DPI (1000Hz polling)",
      sens: "0.85 – 1.20 (eDPI 680–960)",
      crosshair: "CSGO-O4J9x-3bQ5v-8mK2r-7nH4d-9pL1A (Static Small Green/Cyan)",
      graphics: "4:3 1280×960 or 16:9 Native, Boost Player Contrast ON, Shadows High, Reflex ON+Boost",
      audio: "EQ Crisp, L/R Isolation 50–70%",
    },
    thinking: [
      "Master counter-strafing (tap opposite movement key before shooting) — moving shots ruin accuracy.",
      "Learn 3 essential smokes per map (Mirage Window/Stairs/Jungle, Inferno Coffin/CT) — utility wins rounds.",
      "Play off-angles only when you can fall back; hold common angles with slight width for reaction time.",
      "Track enemy loss bonus to predict force-buys and eco rushes.",
    ],
    training: [
      "10 min — Workshop Aim Botz: 200 AK taps + 100 counter-strafe bursts + 50 spray transfers.",
      "10 min — Recoil Master workshop map (first 10 bullets of AK-47 & M4A1-S).",
      "10 min — Community FFA DM (Headshot-only or Multicfg).",
    ],
    budgets: {
      zero: ["₹0: Weekly Care Package drops free Cases + Skins — sell spare cases on Steam Market to save up for Prime or Steam games!"],
      low: ["₹1,250 ($15): **CS2 Prime Status** is mandatory #1 buy (weekly drops pay it back over time + unlocks Premier)."],
      mid: ["₹2,000–₹3,500 ($25–$40): Buy liquid Field-Tested play skins on third-party/Steam sale (AK Redline/Slate, AWP Atheris, USP Printstream) — NEVER open weapon cases (terrible ROI)."],
      high: ["₹5,000+ ($60+): Never gamble on cases — buy exact playskins directly + invest in a 144Hz/240Hz monitor and rapid-trigger keyboard."],
    },
  },
  genshin: {
    name: "Genshin Impact",
    emoji: "✨",
    edpiSweetSpot: [800, 1600],
    proConfig: {
      dpi: "800–1200 DPI",
      sens: "Camera Sens 3–4 (PC) / High Gyro (Mobile)",
      crosshair: "N/A (Action RPG)",
      graphics: "60 FPS ON, Bloom/Motion Blur OFF (clearer combat readability), Crowd Density Low for Spiral Abyss FPS",
      audio: "Voice 100%, SFX 80%, Music 70%",
    },
    thinking: [
      "NEVER spend Primogems on Standard Banner (Wanderlust Invocation) — 100% Limited Character Banner only!",
      "Build 2 cohesive 4-character teams (e.g., Hyperbloom + National/Vaporize) instead of leveling 15 half-built units.",
      "Follow strict Resin priority: Character Lv 80/90 -> Weapon Lv 90 -> Key Talents Lv 8–9 -> Artifacts LAST (only after AR 45!).",
      "Energy Recharge (ER%) is #1 stat on supports — bursting every rotation beats +15% Crit DMG.",
    ],
    training: [
      "5 min — Daily Commissions + Spend 160 Resin in Emblem/Deepwood/Golden Troupe/Marechaussee domains.",
      "10 min — Practice rotation order in Spiral Abyss Floor 12 (Funnel particles to main carry, cancel dash/jump animations).",
      "5 min — Weekly Bosses (3 discounted 30-resin runs) + Serenitea Pot Transient Resin.",
    ],
    budgets: {
      zero: ["₹0 (F2P): Save 180 wishes (28,800 Primos) for guaranteed meta anchors (Furina, Nahida, Kazuha, Neuvillette, Arlecchino). Use 4★ beasts: Xingqiu, Bennett, Xiangling, Fischl, Kuki."],
      low: ["₹450 / $4.99: **Blessing of the Welkin Moon** is 10x better value than Genesis Crystals (3,000 Primos per ₹450!)."],
      mid: ["₹1,300 / $15: **Welkin Moon + Gnostic Hymn Battle Pass** (gets top 4★ weapons like Serpent Spine, Deathmatch, Sacrificial Jade + huge Mora/Books)."],
      high: ["₹3,000+ ($35+): Stack Welkin + Battle Pass — avoid raw Crystal top-ups unless first-time 2x bonus is active and you're close to pity."],
    },
  },
  cod: {
    name: "Call of Duty / Warzone",
    emoji: "🪖",
    edpiSweetSpot: [3200, 5600],
    proConfig: {
      dpi: "800 DPI (Mouse) or 6-6 Dynamic Response Curve (Controller)",
      sens: "4.0 – 6.5 (ADS Relative, Monitor Distance 1.33)",
      crosshair: "Center Dot ON (Large) — reduces visual recoil fatigue",
      graphics: "FOV 115–120 (Affected ADS FOV), World & Weapon Motion Blur OFF, Depth of Field OFF, FidelityFX CAS 75%",
      audio: "Loudness Equalization ON (Windows) / Home Theater or Headphones Bass Boost",
    },
    thinking: [
      "Always rotate EARLY to power positions / high ground before zone 4–5 closes.",
      "Center your dot on doorways and head-glitches while sliding/tactical sprinting.",
      "Break line of sight immediately after plating — never re-chall the same corner at 1 HP.",
      "Watch minimap after every kill to track red dots and UAV sweeps.",
    ],
    training: [
      "10 min — Private Match vs Recruit Bots (Radar Always ON, 150 HP): practice slide-cancel into centering + snapping.",
      "10 min — Firing Range recoil control at 25m & 50m with your meta AR/SMG loadout.",
      "10 min — Resurgence aggressive drop for high-rep gunfights & rapid plating discipline.",
    ],
    budgets: {
      zero: ["₹0: Warzone & COD Mobile are 100% Free! Level meta guns in Plunder/Resurgence — free Battle Pass tiers unlock new meta weapons."],
      low: ["₹850 ($10): **1,100 CP Battle Pass** — completing it gives back 1,100–1,400 CP so you get EVERY future Battle Pass FREE forever!"],
      mid: ["₹2,000 ($20): Battle Pass + 1 clean Pro Pack bundle (gives 2,400 CP back + operator + blueprint!)."],
      high: ["₹4,000+ ($50+): Skip random tracer bundles — invest in a hall-effect controller with back paddles (GameSir G7 SE) or lightweight mouse + good headset for footsteps."],
    },
  },
  bgmi: {
    name: "BGMI / PUBG Mobile",
    emoji: "🔫",
    edpiSweetSpot: [300, 400],
    proConfig: {
      dpi: "4-Finger Claw + Always-On Gyroscope",
      sens: "Gyro Red Dot 320–360% · 3x 220–260% · 4x 180–210% · Camera 100–120%",
      crosshair: "Red Dot / Holo bright green or cyan",
      graphics: "Smooth + Extreme / 90 FPS (NEVER HDR in ranked!), Colorful Style, Anti-Aliasing OFF, Auto-Adjust OFF",
      audio: "Ultra SFX + Wired Earphones / Low-latency IEMs (zero Bluetooth delay!)",
    },
    thinking: [
      "Jiggle-peek with cover — never stand in the open spraying full mags.",
      "Carry 4+ Smokes & 2+ Nades for final circles; utility wins chicken dinners more than aim.",
      "Pre-fire corners when you hear close footsteps and use TPP camera peek before swinging.",
    ],
    training: [
      "8 min — Training Grounds: 40m & 100m M416 3x/4x Gyro spray drills (crouch + lean).",
      "7 min — Close-range hip-fire tracking on moving targets while jiggling.",
      "10 min — 2 TDM Warehouse matches focusing ONLY on head-level hip-fire & quick cover peeks.",
    ],
    budgets: {
      zero: ["₹0: Grind Classic Crate coupons & achievements — skill + 4-finger gyro beats any Glacier M416."],
      low: ["₹380–₹750 ($5–$9): **Royale Pass (RP)** — returns 100% of your UC when you hit max RP so you only ever pay ONCE!"],
      mid: ["₹1,500–₹2,500 ($20–$30): Skip Lucky Spins/Crates (predatory odds!). Buy Royale Pass + wired IEM earphones (KZ EDX Pro / Moondrop Chu II) + thumb sleeves (₹150) for huge gameplay boost!"],
      high: ["₹4,000+ ($50+): Phone cooler fan + good IEMs improve FPS stability & audio far more than upgrading gun labs."],
    },
  },
  minecraft: {
    name: "Minecraft (Java / PvP / Survival)",
    emoji: "⛏️",
    edpiSweetSpot: [600, 1200],
    proConfig: {
      dpi: "800 DPI",
      sens: "45%–70% In-Game (Raw Input ON)",
      crosshair: "Clean thin cross (Lunar/Badlion or Sodium + Iris)",
      graphics: "Fabric + Sodium + Lithium + FerriteCore (3x–5x FPS!), Render Dist 12, Entity Shadows OFF, FOV 85–95",
      audio: "Subtitles ON (free directional radar for caves, creepers & PvP footsteps!)",
    },
    thinking: [
      "In 1.9+ PvP: Always time full sword charge + Sprint-Reset (W-tap) + Shield disable with Axe.",
      "In BedWars/1.8 PvP: Master W-tapping, block-hitting, and safe speed-bridging (Ninja bridge) before rushing.",
      "In Survival: Rush Iron -> Villager Trading Hall (Mending!) -> Fortune III Diamond Pickaxe early.",
    ],
    training: [
      "10 min — PvP Legacy / Minemen Club duels: focus on W-tap spacing & crit timing.",
      "10 min — BedWars Practice server: 50 clean Ninja Bridges + fireball/TNT jumps.",
      "5 min — Hotkey muscle memory (1=Sword, 2=Blocks/Axe, 3=Bow/Rod, 4=Water Bucket MLG).",
    ],
    budgets: {
      zero: ["₹0: Use free Fabric + Sodium + Prism Launcher + free community shaders (BSL / Complementary) & texture packs!"],
      low: ["₹1,000–₹2,000 ($15–$29): Buy official **Minecraft Java & Bedrock Edition** (permanent lifetime access to Hypixel, SMPs, mods & capes)."],
      mid: ["₹2,500+: Never pay for random server P2W ranks unless you play daily — use Aternos/Oracle Free Tier or ₹400/mo VPS for your own friend SMP!"],
      high: ["₹5,000+: Good mechanical keyboard & lightweight mouse for faster hotbar switching & bridging."],
    },
  },
};

function resolveCoachProfile(gameInput) {
  const g = String(gameInput || "valorant").toLowerCase().trim();
  if (["val", "valo", "valorant"].includes(g)) return GAME_PROFILES.valorant;
  if (["cs", "cs2", "csgo", "counterstrike"].includes(g)) return GAME_PROFILES.cs2;
  if (["genshin", "gi", "genshinimpact"].includes(g)) return GAME_PROFILES.genshin;
  if (["cod", "warzone", "mw", "mw3", "codm"].includes(g)) return GAME_PROFILES.cod;
  if (["bgmi", "pubg", "pubgm"].includes(g)) return GAME_PROFILES.bgmi;
  if (["mc", "minecraft"].includes(g)) return GAME_PROFILES.minecraft;
  return {
    ...GAME_PROFILES.valorant,
    name: gameInput ? String(gameInput).trim() : "Competitive FPS",
    emoji: "🎮",
  };
}

function parseBudgetToInr(rawBudget) {
  const s = String(rawBudget || "0").toLowerCase().trim();
  const num = parseFloat(s.replace(/[^0-9.]/g, "")) || 0;
  if (s.includes("$") || s.includes("usd")) return Math.round(num * USD_TO_INR);
  return Math.round(num);
}

function analyzeEdpi(profile, dpi, sens) {
  const d = Number(dpi) || 0;
  const s = Number(sens) || 0;
  if (!d || !s) return null;
  const edpi = Math.round(d * s * 10) / 10;
  const [low, high] = profile.edpiSweetSpot || [200, 400];
  let verdict = "✅ Perfect Pro Sweet-Spot!";
  if (edpi > high) {
    const recSens = (high / d).toFixed(3);
    verdict = `⚠️ Too High (shaky micro-aim) — Lower sensitivity toward **${recSens}** (target eDPI ${low}–${high}).`;
  } else if (edpi < low) {
    const recSens = (low / d).toFixed(3);
    verdict = `⚠️ Too Low (slow 180° turns) — Raise sensitivity toward **${recSens}** (target eDPI ${low}–${high}).`;
  }
  return { dpi: d, sens: s, edpi, sweetSpot: `${low}–${high}`, verdict };
}

async function generateCoachingReport({
  game = "valorant",
  rank = "",
  kd = "",
  hsPct = "",
  dpi = "",
  sens = "",
  budget = "0",
  notes = "",
  useAi = true,
} = {}) {
  const profile = resolveCoachProfile(game);
  const budgetInr = parseBudgetToInr(budget);
  const budgetUsd = Math.round((budgetInr / USD_TO_INR) * 100) / 100;
  const edpiInfo = analyzeEdpi(profile, dpi, sens);

  // Diagnose concrete weaknesses from user's numbers
  const improvements = [];
  const kdNum = parseFloat(String(kd || "").replace(/[^0-9.]/g, ""));
  const hsNum = parseFloat(String(hsPct || "").replace(/[^0-9.]/g, ""));

  if (!Number.isNaN(kdNum)) {
    if (kdNum < 0.9) {
      improvements.push(`**Low K/D (${kdNum}):** You are taking too many 50/50 dry fights. Fight WITH teammates for trades, use cover, and stop wide-swinging without utility.`);
    } else if (kdNum < 1.15) {
      improvements.push(`**Average K/D (${kdNum}):** Solid baseline! Push past 1.2+ by improving first-bullet accuracy and isolating 1v1 duels using angle slicing.`);
    } else {
      improvements.push(`**Strong K/D (${kdNum}):** Your fragging is already strong — convert kills into **Round Wins** via comms, objective timing, and trading teammates.`);
    }
  } else {
    improvements.push(`**Consistency & First-Blood Impact:** Focus on surviving opening duels and winning 1v1s using proper crosshair placement.`);
  }

  if (!Number.isNaN(hsNum)) {
    if (hsNum < 18) {
      improvements.push(`**Headshot % (${hsNum}%) Needs Work:** Keep your crosshair locked at head-height (use map boxes/door frames as guides) and stop crouch-spraying immediately!`);
    } else if (hsNum < 26) {
      improvements.push(`**Decent HS% (${hsNum}%):** Good fundamentals — work on calm 2-shot strafe bursts at medium/long range to push 28%+ HS.`);
    } else {
      improvements.push(`**Crisp HS% (${hsNum}%):** Great aim precision! Focus more on mid-round game sense, positioning, and utility combos.`);
    }
  }

  if (edpiInfo) {
    improvements.push(`**Aim Sensitivity (eDPI ${edpiInfo.edpi}):** ${edpiInfo.verdict}`);
  }

  if (rank) {
    improvements.push(`**Rank Progression (${rank}):** Limit ranked sessions to 3–4 focused games/day; stop after 2 losses in a row to protect RR & mental.`);
  }

  // Pick budget tier advice
  let budgetTier = "zero";
  if (budgetInr >= 4000) budgetTier = "high";
  else if (budgetInr >= 1500) budgetTier = "mid";
  else if (budgetInr >= 350) budgetTier = "low";

  const budgetAdvice = profile.budgets[budgetTier] || profile.budgets.zero;

  // Optional Gemini AI personalized coaching bonus (never blocks if key missing)
  let aiTip = "";
  if (useAi && process.env.GEMINI_API_KEY && (rank || kd || hsPct || notes)) {
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const resp = await ai.models.generateContent({
        model: process.env.COACH_GEMINI_MODEL || "gemini-2.5-flash-lite",
        contents:
          `You are a radiant/pro esports coach. Give 3 ultra-specific, actionable bullet points (max 90 words total) for a ${profile.name} player with: Rank=${rank || "unranked"}, KD=${kd || "unknown"}, HS%=${hsPct || "unknown"}, DPI=${dpi || "?"}, Sens=${sens || "?"}, Budget=₹${budgetInr}, Notes=${notes || "none"}. Be direct, practical, no fluff.`,
      });
      aiTip = (resp.text || "").trim().slice(0, 650);
    } catch { }
  }

  return {
    ok: true,
    game: profile.name,
    emoji: profile.emoji,
    rank: rank || "General",
    edpiInfo,
    improvements,
    proConfig: profile.proConfig,
    thinking: profile.thinking,
    training: profile.training,
    budget: {
      inr: budgetInr,
      usd: budgetUsd,
      tier: budgetTier,
      advice: budgetAdvice,
      avoid: [
        "Avoid random lootboxes/crates & overpriced day-1 skins (always wait for Night Market / Steam Seasonal Sales / Battle Passes).",
        "Never buy cosmetic bundles before fixing basic hardware bottlenecks (144Hz monitor, cloth mousepad, wired earphones).",
      ],
    },
    aiTip,
  };
}

// ============================================================================
// 4. "WHAT GAME SHOULD I PLAY?" SMART RECOMMENDER
// ============================================================================

const GAME_RECOMMENDATIONS = [
  { title: "Valorant", price: "FREE", specs: "Low-End PC", mood: "competitive", genres: ["fps", "shooter", "tactical"], why: "Runs 120+ FPS on almost any PC, zero pay-to-win, huge Indian/APAC playerbase." },
  { title: "Counter-Strike 2", price: "FREE (Prime $15)", specs: "Mid PC", mood: "competitive", genres: ["fps", "shooter", "tactical"], why: "Pure mechanical skill ceiling + weekly item drops that pay for other Steam games." },
  { title: "Genshin Impact", price: "FREE", specs: "Low/Mid PC & Mobile", mood: "story", genres: ["rpg", "openworld", "anime"], why: "Massive 100+ hr open world, gorgeous soundtrack, completely playable 100% F2P." },
  { title: "Wuthering Waves", price: "FREE", specs: "Mid PC & Mobile", mood: "action", genres: ["rpg", "openworld", "anime"], why: "Fast parry/dodge combat system, generous gacha pulls, fluid traversal." },
  { title: "Warframe", price: "FREE", specs: "Low-End PC", mood: "grind", genres: ["action", "coop", "shooter"], why: "Best F2P monetization in gaming — you can even earn premium currency by trading." },
  { title: "Minecraft (Java/Bedrock)", price: "~₹1,999 / $29", specs: "Low-End PC (with Sodium)", mood: "chill", genres: ["sandbox", "coop", "survival"], why: "Infinite replayability — SMPs with friends, Hypixel BedWars, modded tech/RPG packs." },
  { title: "Terraria", price: "~₹240 on Sale ($5)", specs: "Potato PC", mood: "adventure", genres: ["sandbox", "coop", "survival"], why: "100+ hours of bosses, loot & co-op chaos for the price of a snack during Steam sales." },
  { title: "Hades", price: "~₹400 on Sale ($8)", specs: "Low-End PC", mood: "action", genres: ["roguelike", "story", "indie"], why: "Masterpiece combat loop, insane replay value & god-tier story/music." },
  { title: "The Witcher 3: Complete Edition", price: "~₹399 on Sale ($9.99)", specs: "Mid PC", mood: "story", genres: ["rpg", "openworld", "story"], why: "Arguably the highest-value RPG ever made when it drops -80% on Steam/GOG." },
  { title: "GTA V / FiveM RP", price: "~₹999 on Sale ($14.99)", specs: "Mid PC", mood: "openworld", genres: ["openworld", "action", "coop"], why: "Endless sandbox fun + Online Heists + FiveM Roleplay servers with friends." },
  { title: "Apex Legends", price: "FREE", specs: "Mid PC", mood: "competitive", genres: ["fps", "br", "shooter"], why: "High-speed movement Battle Royale with strong team synergy." },
  { title: "Rocket League", price: "FREE", specs: "Low-End PC", mood: "coop", genres: ["sports", "competitive", "coop"], why: "Instant 5-minute matches, zero pay-to-win, crazy skill ceiling with friends." },
  { title: "Stardew Valley", price: "~₹240 on Sale ($7.50)", specs: "Potato PC", mood: "chill", genres: ["chill", "coop", "indie"], why: "Ultimate stress-free co-op farming/mining RPG." },
  { title: "Hollow Knight", price: "~₹340 on Sale ($7.50)", specs: "Potato PC", mood: "adventure", genres: ["indie", "metroidvania", "story"], why: "50+ hours of hand-drawn exploration & unforgettable boss fights." },
];

function recommendGames({ filter = "all" } = {}) {
  const q = String(filter || "all").toLowerCase().trim();
  if (!q || q === "all") return GAME_RECOMMENDATIONS.slice(0, 8);
  const hits = GAME_RECOMMENDATIONS.filter((g) => {
    if (q === "free" || q === "f2p") return g.price.toUpperCase().startsWith("FREE");
    if (q === "lowpc" || q === "potato" || q === "low") return /low|potato/i.test(g.specs);
    if (q === "budget" || q === "cheap") return g.price.toUpperCase().startsWith("FREE") || /240|340|399|400/.test(g.price);
    return (
      g.mood.includes(q) ||
      g.genres.some((x) => x.includes(q)) ||
      g.title.toLowerCase().includes(q) ||
      g.why.toLowerCase().includes(q)
    );
  });
  return hits.length ? hits : GAME_RECOMMENDATIONS.slice(0, 6);
}

module.exports = {
  USD_TO_INR,
  GAME_PROFILES,
  GAME_RECOMMENDATIONS,
  fmtUsdInr,
  getHotPriceDrops,
  compareGamePrices,
  fetchFreeGames,
  generateCoachingReport,
  recommendGames,
  analyzeEdpi,
  resolveCoachProfile,
};
