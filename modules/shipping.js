// ============================================================================
// SHIPPING & MARRIAGE BOT MODULE — %ship, %soulmate, %randomship, %marry,
// %divorce, %couple, %shiplb, %couplelb & Anime Reaction GIFs (%hug/%kiss/etc.)
// Works inside antinuke.js suite AND standalone (`node modules/shipping.js`).
// Zero API keys required — uses SQLite + nekos.best / waifu.pics SFW GIFs.
// ============================================================================

const path = require("path");
const crypto = require("crypto");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  AttachmentBuilder,
  Events,
} = require("discord.js");
let createCanvas = null;
let loadImage = null;
try {
  ({ createCanvas, loadImage } = require("@napi-rs/canvas"));
} catch {
  // Optional fallback to embed-only mode if canvas binary is unavailable
}

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const { BoundedMap } = require("./suiteGuards");

const ACTION_CONFIG = {
  hug: { verb: "gave a warm hug to", emoji: "🤗", color: 0xf472b6, endpoint: "hug" },
  kiss: { verb: "sent a sweet kiss to", emoji: "💋", color: 0xec4899, endpoint: "kiss" },
  pat: { verb: "gently head-patted", emoji: "🥰", color: 0xfbbf24, endpoint: "pat" },
  cuddle: { verb: "cuddled up with", emoji: "💞", color: 0xf9a8d4, endpoint: "cuddle" },
  slap: { verb: "playfully slapped", emoji: "👋", color: 0xef4444, endpoint: "slap" },
  bonk: { verb: "bonked", emoji: "🔨", color: 0xf97316, endpoint: "bonk" },
};

function canonicalPair(idA, idB) {
  const a = String(idA);
  const b = String(idB);
  return a <= b ? [a, b] : [b, a];
}

function makePairKey(idA, idB) {
  const [first, second] = canonicalPair(idA, idB);
  return `${first}:${second}`;
}

function generateShipName(nameA, nameB) {
  const a = String(nameA || "User1").replace(/[^a-zA-Z0-9]/g, "") || "Star";
  const b = String(nameB || "User2").replace(/[^a-zA-Z0-9]/g, "") || "Moon";
  const cutA = Math.max(2, Math.ceil(a.length * 0.55));
  const cutB = Math.floor(b.length * 0.45);
  const combined = a.slice(0, cutA) + b.slice(cutB);
  return combined.charAt(0).toUpperCase() + combined.slice(1).toLowerCase();
}

function computeBaseCompatibility(keyA, keyB) {
  if (String(keyA).toLowerCase() === String(keyB).toLowerCase()) return 100;
  const [a, b] = canonicalPair(String(keyA).toLowerCase(), String(keyB).toLowerCase());
  const hash = crypto.createHash("sha256").update(`ship_v2::${a}::${b}`).digest();
  const raw = hash.readUInt16BE(0);
  return raw % 101; // 0..100 deterministic per pair
}

function getTierInfo(score) {
  if (score >= 95) {
    return {
      title: "👑 True Soulmates",
      color: 0xec4899,
      blurb: "Written in the stars! Start planning the wedding already.",
    };
  }
  if (score >= 80) {
    return {
      title: "💘 Power Couple",
      color: 0xf43f5e,
      blurb: "Off-the-charts chemistry — everyone in the server ships it!",
    };
  }
  if (score >= 65) {
    return {
      title: "🔥 Sparks Flying",
      color: 0xf97316,
      blurb: "Big romantic energy! Just one duo queue away from dating.",
    };
  }
  if (score >= 45) {
    return {
      title: "🤝 Cute Potential",
      color: 0xf59e0b,
      blurb: "Solid vibes — could stay besties or turn into something spicy.",
    };
  }
  if (score >= 25) {
    return {
      title: "😬 Friendzone Territory",
      color: 0x6366f1,
      blurb: "More chaotic sibling energy than romance… unless you boost it!",
    };
  }
  return {
    title: "💔 Chaotic Disaster",
    color: 0x64748b,
    blurb: "Opposites attract? Maybe… or maybe keep the fire extinguisher ready!",
  };
}

function buildHeartBar(score) {
  const filled = Math.round(Math.max(0, Math.min(100, score)) / 10);
  const heart = score >= 75 ? "💖" : score >= 45 ? "❤️" : "💔";
  return `${heart.repeat(filled)}${"🖤".repeat(10 - filled)} **${score}%**`;
}

function computeVibeStats(pairKey, totalScore) {
  const h = crypto.createHash("md5").update(pairKey).digest();
  const chem = Math.min(100, Math.max(10, Math.round(totalScore * 0.8 + (h[0] % 25))));
  const loyalty = Math.min(100, Math.max(15, Math.round(totalScore * 0.75 + (h[1] % 30))));
  const chaos = Math.min(100, Math.max(10, 100 - Math.round(totalScore * 0.4) + (h[2] % 35)));
  return { chem, loyalty, chaos };
}

function getRingTier(lovePoints) {
  if (lovePoints >= 1000) return "👑 Eternal Royal Ring";
  if (lovePoints >= 500) return "💎 Diamond Halo Ring";
  if (lovePoints >= 200) return "🌹 Rose Gold Ring";
  if (lovePoints >= 75) return "✨ Sterling Silver Ring";
  return "💍 Promise Ring";
}

async function fetchReactionGif(action) {
  const ep = ACTION_CONFIG[action]?.endpoint || "hug";
  // 1) Try nekos.best (fast, zero-key, SFW)
  try {
    const c1 = new AbortController();
    const t1 = setTimeout(() => c1.abort(), 5500);
    const res = await fetch(`https://nekos.best/api/v2/${ep}`, {
      headers: { "User-Agent": "RainfallShipBot/2.0" },
      signal: c1.signal,
    });
    clearTimeout(t1);
    if (res.ok) {
      const data = await res.json();
      const url = data?.results?.[0]?.url;
      if (url) return { url, anime: data.results[0].anime_name || null };
    }
  } catch { }

  // 2) Fallback: waifu.pics SFW
  try {
    const c2 = new AbortController();
    const t2 = setTimeout(() => c2.abort(), 5500);
    const res = await fetch(`https://api.waifu.pics/sfw/${ep}`, {
      headers: { "User-Agent": "RainfallShipBot/2.0" },
      signal: c2.signal,
    });
    clearTimeout(t2);
    if (res.ok) {
      const data = await res.json();
      if (data?.url) return { url: data.url, anime: null };
    }
  } catch { }

  return { url: null, anime: null };
}

function initShippingModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%" }) {
  const dbPath = path.join(dataDir, "shipping.sqlite");
  const sdb = openSafeDatabase(dbPath, { label: "ShippingBot" });

  sdb.exec(`
    CREATE TABLE IF NOT EXISTS ship_records (
      guild_id TEXT NOT NULL,
      pair_key TEXT NOT NULL,
      id_a TEXT NOT NULL,
      id_b TEXT NOT NULL,
      name_a TEXT NOT NULL,
      name_b TEXT NOT NULL,
      ship_name TEXT NOT NULL,
      base_score INTEGER NOT NULL,
      boost_points INTEGER NOT NULL DEFAULT 0,
      ship_count INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (guild_id, pair_key)
    );
    CREATE TABLE IF NOT EXISTS ship_boosts (
      guild_id TEXT NOT NULL,
      pair_key TEXT NOT NULL,
      booster_id TEXT NOT NULL,
      last_boost_at INTEGER NOT NULL,
      PRIMARY KEY (guild_id, pair_key, booster_id)
    );
    CREATE TABLE IF NOT EXISTS marriages (
      guild_id TEXT NOT NULL,
      pair_key TEXT NOT NULL,
      user_a TEXT NOT NULL,
      user_b TEXT NOT NULL,
      ship_name TEXT NOT NULL,
      married_at INTEGER NOT NULL,
      love_points INTEGER NOT NULL DEFAULT 50,
      last_checkin_a INTEGER NOT NULL DEFAULT 0,
      last_checkin_b INTEGER NOT NULL DEFAULT 0,
      bio TEXT NOT NULL DEFAULT 'Happily married in Discord!',
      PRIMARY KEY (guild_id, pair_key)
    );
    CREATE TABLE IF NOT EXISTS action_counts (
      guild_id TEXT NOT NULL,
      actor_id TEXT NOT NULL,
      target_id TEXT NOT NULL,
      action TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, actor_id, target_id, action)
    );
  `);

  // In-memory active button trackers (memory-bounded with TTL for 24/7 VPS)
  const activeShipMsgs = new BoundedMap(350, 6 * 60 * 60 * 1000);
  const activeProposals = new BoundedMap(150, 2 * 60 * 60 * 1000);
  const activeDivorces = new BoundedMap(100, 30 * 60 * 1000);

  function upsertShipRecord(guildId, idA, idB, nameA, nameB) {
    const [ca, cb] = canonicalPair(idA, idB);
    const pairKey = `${ca}:${cb}`;
    const baseScore = computeBaseCompatibility(ca, cb);
    const shipName = generateShipName(nameA, nameB);
    const now = new Date().toISOString();

    const existing = sdb
      .prepare("SELECT * FROM ship_records WHERE guild_id = ? AND pair_key = ?")
      .get(String(guildId), pairKey);

    if (existing) {
      sdb
        .prepare(
          `UPDATE ship_records SET name_a = ?, name_b = ?, ship_name = ?, ship_count = ship_count + 1, updated_at = ?
           WHERE guild_id = ? AND pair_key = ?`,
        )
        .run(nameA, nameB, shipName, now, String(guildId), pairKey);
      return {
        ...existing,
        name_a: nameA,
        name_b: nameB,
        ship_name: shipName,
        ship_count: existing.ship_count + 1,
        total_score: Math.min(100, existing.base_score + existing.boost_points),
      };
    }

    sdb
      .prepare(
        `INSERT INTO ship_records (guild_id, pair_key, id_a, id_b, name_a, name_b, ship_name, base_score, boost_points, ship_count, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?)`,
      )
      .run(String(guildId), pairKey, ca, cb, nameA, nameB, shipName, baseScore, now);

    return {
      guild_id: String(guildId),
      pair_key: pairKey,
      id_a: ca,
      id_b: cb,
      name_a: nameA,
      name_b: nameB,
      ship_name: shipName,
      base_score: baseScore,
      boost_points: 0,
      ship_count: 1,
      total_score: baseScore,
    };
  }

  function boostShip(guildId, pairKey, boosterId) {
    const now = Date.now();
    const cooldownMs = 24 * 60 * 60 * 1000;
    const prev = sdb
      .prepare("SELECT last_boost_at FROM ship_boosts WHERE guild_id = ? AND pair_key = ? AND booster_id = ?")
      .get(String(guildId), pairKey, String(boosterId));

    if (prev && now - prev.last_boost_at < cooldownMs) {
      const remHrs = Math.ceil((cooldownMs - (now - prev.last_boost_at)) / (60 * 60 * 1000));
      return { ok: false, waitHours: remHrs };
    }

    sdb
      .prepare(
        `INSERT INTO ship_boosts (guild_id, pair_key, booster_id, last_boost_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(guild_id, pair_key, booster_id) DO UPDATE SET last_boost_at = excluded.last_boost_at`,
      )
      .run(String(guildId), pairKey, String(boosterId), now);

    sdb
      .prepare(
        `UPDATE ship_records SET boost_points = MIN(100 - base_score, boost_points + 2), updated_at = ?
         WHERE guild_id = ? AND pair_key = ?`,
      )
      .run(new Date().toISOString(), String(guildId), pairKey);

    const updated = sdb
      .prepare("SELECT * FROM ship_records WHERE guild_id = ? AND pair_key = ?")
      .get(String(guildId), pairKey);

    return {
      ok: true,
      record: updated ? { ...updated, total_score: Math.min(100, updated.base_score + updated.boost_points) } : null,
    };
  }

  function getMarriage(guildId, userId) {
    return sdb
      .prepare("SELECT * FROM marriages WHERE guild_id = ? AND (user_a = ? OR user_b = ?)")
      .get(String(guildId), String(userId), String(userId));
  }

  function createMarriage(guildId, userA, userB, shipName) {
    const [ca, cb] = canonicalPair(userA, userB);
    const pairKey = `${ca}:${cb}`;
    sdb
      .prepare(
        `INSERT OR REPLACE INTO marriages (guild_id, pair_key, user_a, user_b, ship_name, married_at, love_points, last_checkin_a, last_checkin_b, bio)
         VALUES (?, ?, ?, ?, ?, ?, 50, 0, 0, 'Happily married in Discord!')`,
      )
      .run(String(guildId), pairKey, ca, cb, shipName, Date.now());
    return getMarriage(guildId, ca);
  }

  function deleteMarriage(guildId, pairKey) {
    return sdb.prepare("DELETE FROM marriages WHERE guild_id = ? AND pair_key = ?").run(String(guildId), pairKey).changes;
  }

  function bumpActionCount(guildId, actorId, targetId, action) {
    sdb
      .prepare(
        `INSERT INTO action_counts (guild_id, actor_id, target_id, action, count) VALUES (?, ?, ?, ?, 1)
         ON CONFLICT(guild_id, actor_id, target_id, action) DO UPDATE SET count = count + 1`,
      )
      .run(String(guildId), String(actorId), String(targetId), action);
    const row = sdb
      .prepare("SELECT count FROM action_counts WHERE guild_id = ? AND actor_id = ? AND target_id = ? AND action = ?")
      .get(String(guildId), String(actorId), String(targetId), action);
    return row ? row.count : 1;
  }

  async function fetchAvatarImage(url) {
    if (!url || !loadImage) return null;
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      return await loadImage(buf);
    } catch {
      return null;
    }
  }

  function drawAvatarCircle(ctx, img, cx, cy, r, ringColor, fallbackName) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r + 5, 0, Math.PI * 2);
    ctx.fillStyle = ringColor;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    if (img) {
      ctx.drawImage(img, cx - r, cy - r, r * 2, r * 2);
    } else {
      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, "#1e3a8a");
      grad.addColorStop(1, "#9f1239");
      ctx.fillStyle = grad;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 46px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(fallbackName || "?").slice(0, 1).toUpperCase(), cx, cy + 2);
    }
    ctx.restore();
  }

  async function renderShipCardPng({ nameA, nameB, avatarUrlA, avatarUrlB, score, shipName, married }) {
    if (!createCanvas) return null;
    try {
      const w = 760;
      const h = 280;
      const canvas = createCanvas(w, h);
      const ctx = canvas.getContext("2d");

      // Midnight Blue x Royal Purple x Crimson background
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#050a1f");
      bg.addColorStop(0.5, "#170b33");
      bg.addColorStop(1, "#2a081d");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Subtle glowing orbs
      const g1 = ctx.createRadialGradient(165, 130, 10, 165, 130, 150);
      g1.addColorStop(0, "rgba(56, 189, 248, 0.28)");
      g1.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, 340, h);

      const g2 = ctx.createRadialGradient(595, 130, 10, 595, 130, 150);
      g2.addColorStop(0, "rgba(244, 63, 94, 0.30)");
      g2.addColorStop(1, "rgba(244, 63, 94, 0)");
      ctx.fillStyle = g2;
      ctx.fillRect(420, 0, 340, h);

      const [imgA, imgB] = await Promise.all([
        fetchAvatarImage(avatarUrlA),
        fetchAvatarImage(avatarUrlB),
      ]);

      drawAvatarCircle(ctx, imgA, 155, 122, 68, "#38bdf8", nameA);
      drawAvatarCircle(ctx, imgB, 605, 122, 68, "#f43f5e", nameB);

      // Center compatibility badge
      ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
      ctx.beginPath();
      ctx.roundRect(285, 62, 190, 96, 22);
      ctx.fill();
      ctx.strokeStyle = "rgba(244, 114, 182, 0.7)";
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#f472b6";
      ctx.font = "bold 42px sans-serif";
      ctx.fillText(`${score}%`, 380, 112);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(married ? `💍 ${shipName}` : `💘 ${shipName}`, 380, 142);

      // Compatibility bar under badge
      const barW = 210;
      const barX = 275;
      const barY = 176;
      ctx.fillStyle = "rgba(148, 163, 184, 0.25)";
      ctx.beginPath();
      ctx.roundRect(barX, barY, barW, 14, 7);
      ctx.fill();

      const fillGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY);
      fillGrad.addColorStop(0, "#38bdf8");
      fillGrad.addColorStop(0.5, "#a855f7");
      fillGrad.addColorStop(1, "#f43f5e");
      ctx.fillStyle = fillGrad;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(14, Math.round((score / 100) * barW)), 14, 7);
      ctx.fill();

      // Usernames under PFPs
      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 20px sans-serif";
      ctx.fillText(String(nameA || "User 1").slice(0, 18), 155, 226);
      ctx.fillText(String(nameB || "User 2").slice(0, 18), 605, 226);

      return canvas.toBuffer("image/png");
    } catch {
      return null;
    }
  }

  function buildShipEmbed(rec, displayA, displayB, married = false, { nameA = "", nameB = "", avatarUrlA = null, avatarUrlB = null, hasCard = false } = {}) {
    const score = rec.total_score;
    const tier = getTierInfo(score);
    const vibes = computeVibeStats(rec.pair_key, score);
    const embed = new EmbedBuilder()
      .setColor(tier.color)
      .setTitle(`💘 Ship Compatibility — ${rec.ship_name}`)
      .setDescription(
        `### ${displayA} 💞 ${displayB}\n\n` +
          `${buildHeartBar(score)}\n` +
          `**Verdict:** ${tier.title}${married ? " · 💍 **MARRIED!**" : ""}\n` +
          `*${tier.blurb}*`,
      )
      .addFields(
        { name: "✨ Ship Name", value: `**${rec.ship_name}**`, inline: true },
        { name: "🔥 Chemistry", value: `**${vibes.chem}%**`, inline: true },
        { name: "🛡️ Loyalty", value: `**${vibes.loyalty}%**`, inline: true },
        { name: "🌪️ Chaos Level", value: `**${vibes.chaos}%**`, inline: true },
        { name: "💖 Server Boosts", value: `**+${rec.boost_points}%**`, inline: true },
        { name: "🔁 Times Shipped", value: `**${rec.ship_count}x**`, inline: true },
      )
      .setFooter({ text: `Boost this ship daily (+2%) or check ${prefix}shiplb!` })
      .setTimestamp();

    if (nameA && nameB) {
      embed.setAuthor({
        name: `${nameA} 💞 ${nameB}`,
        ...(avatarUrlA ? { iconURL: avatarUrlA } : {}),
      });
    }
    if (avatarUrlB || avatarUrlA) {
      embed.setThumbnail(avatarUrlB || avatarUrlA);
    }
    if (hasCard) {
      embed.setImage("attachment://ship-card.png");
    }
    return embed;
  }

  async function buildShipPayload({ rec, displayA, displayB, nameA, nameB, avatarUrlA, avatarUrlB, married, isUserPair, isSelf }) {
    const cardBuf = await renderShipCardPng({
      nameA,
      nameB,
      avatarUrlA,
      avatarUrlB,
      score: rec.total_score,
      shipName: rec.ship_name,
      married,
    });
    const embed = buildShipEmbed(rec, displayA, displayB, married, {
      nameA,
      nameB,
      avatarUrlA,
      avatarUrlB,
      hasCard: Boolean(cardBuf),
    });
    return {
      embeds: [embed],
      components: [buildShipButtons(isUserPair, isSelf, married)],
      ...(cardBuf ? { files: [new AttachmentBuilder(cardBuf, { name: "ship-card.png" })] } : {}),
    };
  }

  function buildShipButtons(isUserPair, isSelf, married) {
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("ship_boost").setLabel("Boost Ship (+2%)").setEmoji("💖").setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId("ship_random").setLabel("Random Ship").setEmoji("🎲").setStyle(ButtonStyle.Secondary),
    );
    if (isUserPair && !isSelf && !married) {
      row.addComponents(
        new ButtonBuilder().setCustomId("ship_propose").setLabel("Propose!").setEmoji("💍").setStyle(ButtonStyle.Primary),
      );
    }
    return row;
  }

  function buildCoupleEmbed(marriage, guildName) {
    const days = Math.max(0, Math.floor((Date.now() - marriage.married_at) / (24 * 60 * 60 * 1000)));
    const base = computeBaseCompatibility(marriage.user_a, marriage.user_b);
    const rec = sdb
      .prepare("SELECT boost_points FROM ship_records WHERE guild_id = ? AND pair_key = ?")
      .get(marriage.guild_id, marriage.pair_key);
    const compat = Math.min(100, base + (rec?.boost_points || 0));
    const ring = getRingTier(marriage.love_points);

    return new EmbedBuilder()
      .setColor(0xec4899)
      .setTitle(`💍 Married Couple — ${marriage.ship_name}`)
      .setDescription(
        `### <@${marriage.user_a}> 💞 <@${marriage.user_b}>\n` +
          `> *${marriage.bio}*\n\n` +
          `${buildHeartBar(compat)}`,
      )
      .addFields(
        { name: "💍 Ring Tier", value: ring, inline: true },
        { name: "💝 Love Points", value: `**${marriage.love_points.toLocaleString()}**`, inline: true },
        { name: "📅 Together For", value: `**${days} day(s)**`, inline: true },
        { name: "🗓️ Wedding Date", value: `<t:${Math.floor(marriage.married_at / 1000)}:D>`, inline: true },
      )
      .setFooter({ text: `${guildName} • Update bio: ${prefix}couple bio <text>` })
      .setTimestamp();
  }

  // ── Message Commands ─────────────────────────────────────────────────────
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = args[0].toLowerCase();

    const handled = new Set([
      "ship",
      "love",
      "soulmate",
      "randomship",
      "marry",
      "propose",
      "divorce",
      "couple",
      "anniversary",
      "shiplb",
      "couplelb",
      "shipadmin",
      ...Object.keys(ACTION_CONFIG),
    ]);
    if (!handled.has(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    if (cmd !== "shipadmin") {
      message = await channelRouter.prepareFeatureMessage(message, "shipping");
      if (!message) return;
    }

    // 1) %ship / %love (@u1 [@u2] OR Name1 | Name2)
    if (cmd === "ship" || cmd === "love") {
      const mentions = Array.from(message.mentions.users.values());
      const rest = raw.slice(args[0].length).trim();

      let idA, idB, nameA, nameB, displayA, displayB, avatarUrlA = null, avatarUrlB = null, isUserPair = true;

      if (mentions.length >= 2) {
        idA = mentions[0].id;
        idB = mentions[1].id;
        nameA = mentions[0].username;
        nameB = mentions[1].username;
        displayA = `${mentions[0]}`;
        displayB = `${mentions[1]}`;
        avatarUrlA = mentions[0].displayAvatarURL({ extension: "png", size: 256 });
        avatarUrlB = mentions[1].displayAvatarURL({ extension: "png", size: 256 });
      } else if (mentions.length === 1) {
        idA = message.author.id;
        idB = mentions[0].id;
        nameA = message.author.username;
        nameB = mentions[0].username;
        displayA = `${message.author}`;
        displayB = `${mentions[0]}`;
        avatarUrlA = message.author.displayAvatarURL({ extension: "png", size: 256 });
        avatarUrlB = mentions[0].displayAvatarURL({ extension: "png", size: 256 });
      } else if (rest.includes("|")) {
        const [p1, p2] = rest.split("|").map((s) => s.trim()).filter(Boolean);
        if (!p1 || !p2) {
          return message.reply(`💘 Usage: \`${prefix}ship @User1 @User2\` or \`${prefix}ship Name1 | Name2\``);
        }
        isUserPair = false;
        idA = `name:${p1.toLowerCase()}`;
        idB = `name:${p2.toLowerCase()}`;
        nameA = p1;
        nameB = p2;
        displayA = `**${p1}**`;
        displayB = `**${p2}**`;
      } else {
        // Ship author with a random human member in the server!
        const humans = message.guild.members.cache.filter((m) => !m.user.bot && m.id !== message.author.id);
        const pick = humans.size ? humans.random().user : message.author;
        idA = message.author.id;
        idB = pick.id;
        nameA = message.author.username;
        nameB = pick.username;
        displayA = `${message.author}`;
        displayB = `${pick}`;
        avatarUrlA = message.author.displayAvatarURL({ extension: "png", size: 256 });
        avatarUrlB = pick.displayAvatarURL({ extension: "png", size: 256 });
      }

      const rec = upsertShipRecord(message.guild.id, idA, idB, nameA, nameB);
      const married = isUserPair && Boolean(sdb.prepare("SELECT 1 FROM marriages WHERE guild_id = ? AND pair_key = ?").get(message.guild.id, rec.pair_key));

      const shipPayload = await buildShipPayload({
        rec,
        displayA,
        displayB,
        nameA,
        nameB,
        avatarUrlA,
        avatarUrlB,
        married,
        isUserPair,
        isSelf: idA === idB,
      });
      const sent = await message.reply(shipPayload);
      activeShipMsgs.set(sent.id, {
        guildId: message.guild.id,
        pairKey: rec.pair_key,
        idA,
        idB,
        nameA,
        nameB,
        displayA,
        displayB,
        avatarUrlA,
        avatarUrlB,
        isUserPair,
      });
      if (activeShipMsgs.size > 400) activeShipMsgs.delete(activeShipMsgs.keys().next().value);
      return;
    }

    // 2) %randomship — Ship 2 random members in the server
    if (cmd === "randomship") {
      const humans = Array.from(message.guild.members.cache.filter((m) => !m.user.bot).values());
      if (humans.length < 2) {
        return message.reply("ℹ️ Need at least 2 human members cached in the server for `%randomship`!");
      }
      const idx1 = Math.floor(Math.random() * humans.length);
      let idx2 = Math.floor(Math.random() * (humans.length - 1));
      if (idx2 >= idx1) idx2 += 1;
      const u1 = humans[idx1].user;
      const u2 = humans[idx2].user;
      const avatarUrlA = u1.displayAvatarURL({ extension: "png", size: 256 });
      const avatarUrlB = u2.displayAvatarURL({ extension: "png", size: 256 });
      const rec = upsertShipRecord(message.guild.id, u1.id, u2.id, u1.username, u2.username);
      const married = Boolean(sdb.prepare("SELECT 1 FROM marriages WHERE guild_id = ? AND pair_key = ?").get(message.guild.id, rec.pair_key));
      const shipPayload = await buildShipPayload({
        rec,
        displayA: `${u1}`,
        displayB: `${u2}`,
        nameA: u1.username,
        nameB: u2.username,
        avatarUrlA,
        avatarUrlB,
        married,
        isUserPair: true,
        isSelf: false,
      });
      const sent = await message.reply(shipPayload);
      activeShipMsgs.set(sent.id, {
        guildId: message.guild.id,
        pairKey: rec.pair_key,
        idA: u1.id,
        idB: u2.id,
        nameA: u1.username,
        nameB: u2.username,
        displayA: `${u1}`,
        displayB: `${u2}`,
        avatarUrlA,
        avatarUrlB,
        isUserPair: true,
      });
      return;
    }

    // 3) %soulmate [@user] — Find best server match!
    if (cmd === "soulmate") {
      const target = message.mentions.users.first() || message.author;
      const candidates = Array.from(
        message.guild.members.cache.filter((m) => !m.user.bot && m.id !== target.id).values(),
      );
      if (!candidates.length) {
        return message.reply("ℹ️ Not enough server members cached to scan for soulmates right now!");
      }
      const scored = candidates
        .map((m) => {
          const pk = makePairKey(target.id, m.id);
          const base = computeBaseCompatibility(target.id, m.id);
          const rec = sdb.prepare("SELECT boost_points FROM ship_records WHERE guild_id = ? AND pair_key = ?").get(message.guild.id, pk);
          return {
            user: m.user,
            score: Math.min(100, base + (rec?.boost_points || 0)),
            shipName: generateShipName(target.username, m.user.username),
          };
        })
        .sort((a, b) => b.score - a.score);

      const best = scored[0];
      const runners = scored
        .slice(1, 4)
        .map((r, i) => `**#${i + 2}** ${r.user} — **${r.score}%** (*${r.shipName}*)`)
        .join("\n");

      const embed = new EmbedBuilder()
        .setColor(0xec4899)
        .setAuthor({
          name: `${target.username} 💞 ${best.user.username}`,
          iconURL: target.displayAvatarURL({ extension: "png", size: 128 }),
        })
        .setTitle(`✨ ${target.username}'s Server Soulmate Match!`)
        .setThumbnail(best.user.displayAvatarURL({ dynamic: true }))
        .setDescription(
          `### 👑 #1 Match: ${best.user}\n` +
            `${buildHeartBar(best.score)}\n` +
            `**Ship Name:** **${best.shipName}**\n\n` +
            (runners ? `**Runner-Up Matches:**\n${runners}` : ""),
        )
        .setFooter({ text: `Scanned ${candidates.length} server member(s)` })
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    // 4) %marry / %propose @user
    if (cmd === "marry" || cmd === "propose") {
      const target = message.mentions.users.first();
      if (!target) return message.reply(`💍 Usage: \`${prefix}marry @User\``);
      if (target.bot) return message.reply("🤖 Bots can't get married — try proposing to a human!");
      if (target.id === message.author.id) return message.reply("💛 Self-love is great, but pick someone else to marry!");

      const existingA = getMarriage(message.guild.id, message.author.id);
      if (existingA) {
        const partner = existingA.user_a === message.author.id ? existingA.user_b : existingA.user_a;
        return message.reply(`💍 You're already married to <@${partner}>! Use \`${prefix}divorce\` first if you want a fresh start.`);
      }
      const existingB = getMarriage(message.guild.id, target.id);
      if (existingB) {
        const partner = existingB.user_a === target.id ? existingB.user_b : existingB.user_a;
        return message.reply(`💔 ${target} is already happily married to <@${partner}>!`);
      }

      const shipName = generateShipName(message.author.username, target.username);
      const embed = new EmbedBuilder()
        .setColor(0xec4899)
        .setTitle("💍 Marriage Proposal!")
        .setDescription(
          `${message.author} got down on one knee and proposed to **${target}**! 💐\n\n` +
            `✨ **Couple Ship Name:** **${shipName}**\n` +
            `${target}, do you accept?`,
        )
        .setThumbnail(message.author.displayAvatarURL({ dynamic: true }))
        .setTimestamp();
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("ship_marry_yes").setLabel("I Do! (Accept)").setEmoji("💍").setStyle(ButtonStyle.Success),
        new ButtonBuilder().setCustomId("ship_marry_no").setLabel("Decline").setEmoji("💔").setStyle(ButtonStyle.Danger),
      );
      const sent = await message.reply({ content: `${target}`, embeds: [embed], components: [row] });
      activeProposals.set(sent.id, {
        guildId: message.guild.id,
        proposerId: message.author.id,
        targetId: target.id,
        shipName,
      });
      return;
    }

    // 5) %couple [@user | bio <text>] / %anniversary
    if (cmd === "couple" || cmd === "anniversary") {
      if (args[1]?.toLowerCase() === "bio") {
        const m = getMarriage(message.guild.id, message.author.id);
        if (!m) return message.reply(`💔 You aren't married yet! Propose with \`${prefix}marry @User\`.`);
        const newBio = raw.split(/\s+/).slice(2).join(" ").trim().slice(0, 160);
        if (!newBio) return message.reply(`Usage: \`${prefix}couple bio <your cute couple quote>\``);
        sdb.prepare("UPDATE marriages SET bio = ? WHERE guild_id = ? AND pair_key = ?").run(newBio, message.guild.id, m.pair_key);
        return message.reply(`✅ Updated your couple bio to: *${newBio}*`);
      }

      const target = message.mentions.users.first() || message.author;
      const m = getMarriage(message.guild.id, target.id);
      if (!m) {
        return message.reply(
          target.id === message.author.id
            ? `💔 You're currently single! Find your match with \`${prefix}soulmate\` or propose with \`${prefix}marry @User\`.`
            : `ℹ️ ${target} is currently single!`,
        );
      }
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`ship_checkin_${m.pair_key}`).setLabel("Daily Love Check-In (+25)").setEmoji("💝").setStyle(ButtonStyle.Success),
      );
      return message.reply({ embeds: [buildCoupleEmbed(m, message.guild.name)], components: [row] });
    }

    // 6) %divorce
    if (cmd === "divorce") {
      const m = getMarriage(message.guild.id, message.author.id);
      if (!m) return message.reply("ℹ️ You're not currently married in this server.");
      const partnerId = m.user_a === message.author.id ? m.user_b : m.user_a;
      const embed = new EmbedBuilder()
        .setColor(0xef4444)
        .setTitle("💔 Confirm Divorce?")
        .setDescription(`Are you sure you want to divorce <@${partnerId}> (**${m.ship_name}**)?\nAll **${m.love_points} Love Points** will be lost.`);
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("ship_divorce_yes").setLabel("Yes, Divorce").setEmoji("💔").setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("ship_divorce_no").setLabel("Stay Together").setEmoji("❤️").setStyle(ButtonStyle.Success),
      );
      const sent = await message.reply({ embeds: [embed], components: [row] });
      activeDivorces.set(sent.id, {
        guildId: message.guild.id,
        requesterId: message.author.id,
        pairKey: m.pair_key,
        partnerId,
      });
      return;
    }

    // 7) %shiplb — Top Server Ships
    if (cmd === "shiplb") {
      const rows = sdb
        .prepare(
          `SELECT *, MIN(100, base_score + boost_points) AS total_score
           FROM ship_records WHERE guild_id = ?
           ORDER BY total_score DESC, ship_count DESC LIMIT 10`,
        )
        .all(message.guild.id);
      if (!rows.length) {
        return message.reply(`💘 No ships yet! Start shipping with \`${prefix}ship @User1 @User2\`!`);
      }
      const medals = ["🥇", "🥈", "🥉"];
      const desc = rows
        .map((r, i) => {
          const isUser = !r.id_a.startsWith("name:");
          const pairText = isUser ? `<@${r.id_a}> 💞 <@${r.id_b}>` : `**${r.name_a}** 💞 **${r.name_b}**`;
          return `${medals[i] || `**#${i + 1}**`} **${r.ship_name}** (${pairText}) — **${r.total_score}%** *(+${r.boost_points}% boosted)*`;
        })
        .join("\n");
      const embed = new EmbedBuilder()
        .setColor(0xec4899)
        .setTitle(`💘 ${message.guild.name} — Top Ship Leaderboard`)
        .setDescription(desc)
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    // 8) %couplelb — Top Married Couples
    if (cmd === "couplelb") {
      const rows = sdb
        .prepare("SELECT * FROM marriages WHERE guild_id = ? ORDER BY love_points DESC, married_at ASC LIMIT 10")
        .all(message.guild.id);
      if (!rows.length) {
        return message.reply(`💍 No married couples yet! Propose with \`${prefix}marry @User\`.`);
      }
      const medals = ["🥇", "🥈", "🥉"];
      const desc = rows
        .map((r, i) => {
          const days = Math.max(0, Math.floor((Date.now() - r.married_at) / (24 * 60 * 60 * 1000)));
          return `${medals[i] || `**#${i + 1}**`} **${r.ship_name}** (<@${r.user_a}> 💍 <@${r.user_b}>) — **${r.love_points} 💝** · ${days}d`;
        })
        .join("\n");
      const embed = new EmbedBuilder()
        .setColor(0xf43f5e)
        .setTitle(`💍 ${message.guild.name} — Married Couples Leaderboard`)
        .setDescription(desc)
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    // 9) %shipadmin <status | force-divorce @user | reset all> (Whitelist)
    if (cmd === "shipadmin") {
      if (!(await perms.requireTierMessage(message, "whitelist", "manage Shipping Bot admin controls"))) return;
      const sub = (args[1] || "status").toLowerCase();
      if (sub === "status") {
        const ships = sdb.prepare("SELECT COUNT(*) AS n FROM ship_records WHERE guild_id = ?").get(message.guild.id).n;
        const married = sdb.prepare("SELECT COUNT(*) AS n FROM marriages WHERE guild_id = ?").get(message.guild.id).n;
        return message.reply(`💘 **Shipping Bot Status:** **${ships}** ship record(s), **${married}** married couple(s) in this server.`);
      }
      if (sub === "force-divorce" || sub === "divorce") {
        const target = message.mentions.users.first();
        if (!target) return message.reply(`Usage: \`${prefix}shipadmin force-divorce @User\``);
        const m = getMarriage(message.guild.id, target.id);
        if (!m) return message.reply(`ℹ️ ${target} is not married.`);
        deleteMarriage(message.guild.id, m.pair_key);
        return message.reply(`🧹 Ended marriage **${m.ship_name}** for ${target}.`);
      }
      if (sub === "reset" && args[2]?.toLowerCase() === "all") {
        sdb.prepare("DELETE FROM ship_records WHERE guild_id = ?").run(message.guild.id);
        sdb.prepare("DELETE FROM ship_boosts WHERE guild_id = ?").run(message.guild.id);
        return message.reply("🧹 Cleared all ship leaderboard records for this server.");
      }
      return message.reply(`Usage: \`${prefix}shipadmin status\`, \`${prefix}shipadmin force-divorce @User\`, or \`${prefix}shipadmin reset all\``);
    }

    // 10) Cute Reaction Commands (%hug, %kiss, %pat, %cuddle, %slap, %bonk)
    if (ACTION_CONFIG[cmd]) {
      const cfg = ACTION_CONFIG[cmd];
      const target = message.mentions.users.first();
      if (!target) return message.reply(`${cfg.emoji} Usage: \`${prefix}${cmd} @User\``);
      const count = bumpActionCount(message.guild.id, message.author.id, target.id, cmd);
      const gif = await fetchReactionGif(cmd);
      const embed = new EmbedBuilder()
        .setColor(cfg.color)
        .setDescription(`${cfg.emoji} ${message.author} ${cfg.verb} **${target}**!`)
        .setFooter({
          text: `Total ${cmd}s between you two: ${count}${gif.anime ? ` • Anime: ${gif.anime}` : ""}`,
        })
        .setTimestamp();
      if (gif.url) embed.setImage(gif.url);
      return message.reply({ embeds: [embed] });
    }
  });

  // ── Button Interactions ──────────────────────────────────────────────────
  client.on(Events.InteractionCreate, async (interaction) => {
    if (!interaction.isButton()) return;
    const id = interaction.customId;
    if (!id.startsWith("ship_")) return;

    try {
      // Boost Ship (+2% daily)
      if (id === "ship_boost") {
        const meta = activeShipMsgs.get(interaction.message.id);
        if (!meta) {
          return interaction.reply({ content: `ℹ️ Run \`${prefix}ship\` again to boost this pair!`, ephemeral: true });
        }
        const res = boostShip(meta.guildId, meta.pairKey, interaction.user.id);
        if (!res.ok) {
          return interaction.reply({ content: `⏳ You already boosted this ship today! Try again in **${res.waitHours}h**.`, ephemeral: true });
        }
        const married = meta.isUserPair && Boolean(sdb.prepare("SELECT 1 FROM marriages WHERE guild_id = ? AND pair_key = ?").get(meta.guildId, meta.pairKey));
        const shipPayload = await buildShipPayload({
          rec: res.record,
          displayA: meta.displayA,
          displayB: meta.displayB,
          nameA: meta.nameA,
          nameB: meta.nameB,
          avatarUrlA: meta.avatarUrlA,
          avatarUrlB: meta.avatarUrlB,
          married,
          isUserPair: meta.isUserPair,
          isSelf: meta.idA === meta.idB,
        });
        await interaction.update(shipPayload);
        return interaction.followUp({ content: `💖 ${interaction.user} boosted **${res.record.ship_name}** to **${res.record.total_score}%**!`, ephemeral: true });
      }

      // Random Ship Button
      if (id === "ship_random") {
        const humans = Array.from(interaction.guild.members.cache.filter((m) => !m.user.bot).values());
        if (humans.length < 2) {
          return interaction.reply({ content: "ℹ️ Need 2+ human members cached in the server!", ephemeral: true });
        }
        const i1 = Math.floor(Math.random() * humans.length);
        let i2 = Math.floor(Math.random() * (humans.length - 1));
        if (i2 >= i1) i2 += 1;
        const u1 = humans[i1].user;
        const u2 = humans[i2].user;
        const avatarUrlA = u1.displayAvatarURL({ extension: "png", size: 256 });
        const avatarUrlB = u2.displayAvatarURL({ extension: "png", size: 256 });
        const rec = upsertShipRecord(interaction.guildId, u1.id, u2.id, u1.username, u2.username);
        const married = Boolean(sdb.prepare("SELECT 1 FROM marriages WHERE guild_id = ? AND pair_key = ?").get(interaction.guildId, rec.pair_key));
        const shipPayload = await buildShipPayload({
          rec,
          displayA: `${u1}`,
          displayB: `${u2}`,
          nameA: u1.username,
          nameB: u2.username,
          avatarUrlA,
          avatarUrlB,
          married,
          isUserPair: true,
          isSelf: false,
        });
        const sent = await interaction.reply({ ...shipPayload, fetchReply: true });
        activeShipMsgs.set(sent.id, {
          guildId: interaction.guildId,
          pairKey: rec.pair_key,
          idA: u1.id,
          idB: u2.id,
          nameA: u1.username,
          nameB: u2.username,
          displayA: `${u1}`,
          displayB: `${u2}`,
          avatarUrlA,
          avatarUrlB,
          isUserPair: true,
        });
        return;
      }

      // Propose directly from a Ship card
      if (id === "ship_propose") {
        const meta = activeShipMsgs.get(interaction.message.id);
        if (!meta || !meta.isUserPair) {
          return interaction.reply({ content: `ℹ️ Use \`${prefix}marry @User\` to propose!`, ephemeral: true });
        }
        if (interaction.user.id !== meta.idA && interaction.user.id !== meta.idB) {
          return interaction.reply({ content: "💍 Only one of the two shipped members can propose on this card!", ephemeral: true });
        }
        const targetId = interaction.user.id === meta.idA ? meta.idB : meta.idA;
        if (getMarriage(meta.guildId, interaction.user.id) || getMarriage(meta.guildId, targetId)) {
          return interaction.reply({ content: "💍 One of you is already married in this server!", ephemeral: true });
        }
        const shipName = generateShipName(meta.nameA, meta.nameB);
        const embed = new EmbedBuilder()
          .setColor(0xec4899)
          .setTitle("💍 Marriage Proposal!")
          .setDescription(`<@${interaction.user.id}> proposed to <@${targetId}>!\n✨ **Ship Name:** **${shipName}**`);
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId("ship_marry_yes").setLabel("I Do! (Accept)").setEmoji("💍").setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId("ship_marry_no").setLabel("Decline").setEmoji("💔").setStyle(ButtonStyle.Danger),
        );
        const sent = await interaction.reply({ content: `<@${targetId}>`, embeds: [embed], components: [row], fetchReply: true });
        activeProposals.set(sent.id, { guildId: meta.guildId, proposerId: interaction.user.id, targetId, shipName });
        return;
      }

      // Proposal Accept / Decline
      if (id === "ship_marry_yes" || id === "ship_marry_no") {
        const prop = activeProposals.get(interaction.message.id);
        if (!prop) return interaction.reply({ content: "ℹ️ This proposal has expired.", ephemeral: true });
        if (interaction.user.id !== prop.targetId) {
          return interaction.reply({ content: `💍 Only <@${prop.targetId}> can answer this proposal!`, ephemeral: true });
        }
        activeProposals.delete(interaction.message.id);

        if (id === "ship_marry_no") {
          const declined = new EmbedBuilder()
            .setColor(0x64748b)
            .setTitle("💔 Proposal Declined")
            .setDescription(`<@${prop.targetId}> politely declined <@${prop.proposerId}>'s proposal. Stay strong!`);
          return interaction.update({ embeds: [declined], components: [] });
        }

        if (getMarriage(prop.guildId, prop.proposerId) || getMarriage(prop.guildId, prop.targetId)) {
          return interaction.update({ content: "ℹ️ One of you got married before accepting!", components: [] });
        }
        const m = createMarriage(prop.guildId, prop.proposerId, prop.targetId, prop.shipName);
        const congrats = new EmbedBuilder()
          .setColor(0xec4899)
          .setTitle(`🎉 CONGRATULATIONS! ${prop.shipName} ARE MARRIED! 💍`)
          .setDescription(
            `<@${prop.proposerId}> 💞 <@${prop.targetId}> are now officially married in **${interaction.guild.name}**!\n\n` +
              `View your Couple Card & claim daily Love Points with \`${prefix}couple\`!`,
          )
          .setTimestamp();
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`ship_checkin_${m.pair_key}`).setLabel("Daily Love Check-In (+25)").setEmoji("💝").setStyle(ButtonStyle.Success),
        );
        return interaction.update({ embeds: [congrats], components: [row] });
      }

      // Daily Couple Love Check-In
      if (id.startsWith("ship_checkin_")) {
        const pairKey = id.replace("ship_checkin_", "");
        const m = sdb.prepare("SELECT * FROM marriages WHERE guild_id = ? AND pair_key = ?").get(interaction.guildId, pairKey);
        if (!m) return interaction.reply({ content: "💔 This marriage no longer exists.", ephemeral: true });
        if (interaction.user.id !== m.user_a && interaction.user.id !== m.user_b) {
          return interaction.reply({ content: "💝 Only the married partners can claim their Daily Love Check-In!", ephemeral: true });
        }
        const isA = interaction.user.id === m.user_a;
        const last = isA ? m.last_checkin_a : m.last_checkin_b;
        const now = Date.now();
        const dayMs = 24 * 60 * 60 * 1000;
        if (now - last < dayMs) {
          const hrs = Math.ceil((dayMs - (now - last)) / (60 * 60 * 1000));
          return interaction.reply({ content: `⏳ You already checked in today! Come back in **${hrs}h**.`, ephemeral: true });
        }
        const col = isA ? "last_checkin_a" : "last_checkin_b";
        sdb
          .prepare(`UPDATE marriages SET love_points = love_points + 25, ${col} = ? WHERE guild_id = ? AND pair_key = ?`)
          .run(now, interaction.guildId, pairKey);
        const updated = sdb.prepare("SELECT * FROM marriages WHERE guild_id = ? AND pair_key = ?").get(interaction.guildId, pairKey);
        await interaction.update({ embeds: [buildCoupleEmbed(updated, interaction.guild.name)] });
        return interaction.followUp({ content: `💝 +25 Love Points for **${updated.ship_name}**! Total: **${updated.love_points} 💝**`, ephemeral: true });
      }

      // Divorce confirmation
      if (id === "ship_divorce_yes" || id === "ship_divorce_no") {
        const div = activeDivorces.get(interaction.message.id);
        if (!div) return interaction.reply({ content: "ℹ️ This divorce prompt expired.", ephemeral: true });
        if (interaction.user.id !== div.requesterId) {
          return interaction.reply({ content: "ℹ️ Only the person who ran `%divorce` can confirm.", ephemeral: true });
        }
        activeDivorces.delete(interaction.message.id);
        if (id === "ship_divorce_no") {
          return interaction.update({ content: "❤️ Divorce cancelled — love wins!", embeds: [], components: [] });
        }
        deleteMarriage(div.guildId, div.pairKey);
        return interaction.update({
          content: `💔 <@${div.requesterId}> and <@${div.partnerId}> are now divorced.`,
          embeds: [],
          components: [],
        });
      }
    } catch (err) {
      console.error("[ShippingBot] Interaction error:", err.message);
    }
  });

  function shutdown() {
    try {
      sdb.close();
    } catch { }
  }

  return {
    db: sdb,
    generateShipName,
    computeBaseCompatibility,
    upsertShipRecord,
    boostShip,
    createMarriage,
    getMarriage,
    deleteMarriage,
    fetchReactionGif,
    shutdown,
  };
}

module.exports = {
  initShippingModule,
  generateShipName,
  computeBaseCompatibility,
  fetchReactionGif,
};

// ============================================================================
// STANDALONE RUNNER (`node modules/shipping.js`)
// ============================================================================
if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.SHIP_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) {
    console.error("❌ Set DISCORD_TOKEN or SHIP_BOT_TOKEN in .env to run Shipping Bot standalone.");
    process.exit(1);
  }
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });
  const mod = initShippingModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => {
    console.log(`💘 Standalone Shipping Bot online as ${c.user.tag} (${c.guilds.cache.size} servers)`);
  });
  process.on("SIGINT", () => {
    mod.shutdown();
    process.exit(0);
  });
  client.login(token);
}
