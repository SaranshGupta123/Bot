const zlib = require("zlib");
const { EmbedBuilder, AttachmentBuilder, Events } = require("discord.js");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const rolePolicy = require("./rolePolicy");

// ============================================================================
// ZERO-DEPENDENCY PURE-JS PNG RANK CARD RENDERER (Works on Windows & Linux!)
// ============================================================================
const FONT_5X7 = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  "#": ["01010", "11111", "01010", "01010", "11111", "01010", "00000"],
  "/": ["00001", "00010", "00100", "00100", "01000", "10000", "00000"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "%": ["11001", "11010", "00100", "00100", "01011", "10011", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderRankCardPng({ username, rank, level, currentXp, neededXp, voiceMins, coins, streak }) {
  const W = 760;
  const H = 220;
  const rgba = Buffer.alloc(W * H * 4);

  const setPx = (x, y, r, g, b, a = 255) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const i = (y * W + x) * 4;
    if (a >= 255) {
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255;
    } else {
      const f = a / 255;
      rgba[i] = Math.round(rgba[i] * (1 - f) + r * f);
      rgba[i + 1] = Math.round(rgba[i + 1] * (1 - f) + g * f);
      rgba[i + 2] = Math.round(rgba[i + 2] * (1 - f) + b * f);
      rgba[i + 3] = 255;
    }
  };

  // Midnight neon gradient background
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const fx = x / W;
      const fy = y / H;
      const r = Math.round(10 + fx * 24 + fy * 10);
      const g = Math.round(12 + (1 - fx) * 18 + fy * 8);
      const b = Math.round(28 + fx * 26 + fy * 16);
      setPx(x, y, r, g, b, 255);
    }
  }

  // Subtle glow border
  for (let x = 0; x < W; x++) {
    const t = x / W;
    const cr = Math.round(255 * (1 - t));
    const cg = Math.round(30 + t * 199);
    const cb = Math.round(75 + t * 180);
    for (let b = 0; b < 4; b++) {
      setPx(x, b, cr, cg, cb, 255);
      setPx(x, H - 1 - b, cr, cg, cb, 255);
    }
  }

  // Left badge circle (Rank Emblem)
  const cx = 100;
  const cy = 110;
  for (let y = cy - 64; y <= cy + 64; y++) {
    for (let x = cx - 64; x <= cx + 64; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= 62 && d >= 56) setPx(x, y, 0, 229, 255, 255);
      else if (d < 56) setPx(x, y, 22, 16, 40, 255);
    }
  }

  const drawText = (str, startX, startY, scale, r, g, b) => {
    const upper = String(str || "").toUpperCase();
    let penX = startX;
    for (const ch of upper) {
      const glyph = FONT_5X7[ch] || FONT_5X7[" "];
      for (let gy = 0; gy < 7; gy++) {
        for (let gx = 0; gx < 5; gx++) {
          if (glyph[gy][gx] === "1") {
            for (let sy = 0; sy < scale; sy++) {
              for (let sx = 0; sx < scale; sx++) {
                setPx(penX + gx * scale + sx, startY + gy * scale + sy, r, g, b, 255);
              }
            }
          }
        }
      }
      penX += 6 * scale;
    }
  };

  // Rank inside emblem
  const rankStr = `#${rank}`;
  const rankScale = rankStr.length > 3 ? 3 : 4;
  drawText(rankStr, cx - Math.round((rankStr.length * 6 * rankScale) / 2), cy - 14, rankScale, 0, 229, 255);

  // Username & Level
  const safeName = String(username || "PLAYER").replace(/[^a-zA-Z0-9 ._-]/g, "").slice(0, 18) || "MEMBER";
  drawText(safeName, 190, 36, 4, 248, 239, 244);
  drawText(`LVL ${level}`, 580, 38, 4, 255, 30, 75);

  // Stats row
  drawText(`VOICE: ${voiceMins}M`, 190, 86, 2, 168, 198, 225);
  drawText(`COINS: ${coins}`, 380, 86, 2, 250, 204, 21);
  drawText(`STREAK: ${streak}D`, 560, 86, 2, 74, 222, 128);

  // XP Progress Bar
  const barX = 190;
  const barY = 132;
  const barW = 530;
  const barH = 30;
  const pct = Math.max(0, Math.min(1, neededXp > 0 ? currentXp / neededXp : 0));
  const fillW = Math.round(barW * pct);

  for (let y = barY; y < barY + barH; y++) {
    for (let x = barX; x < barX + barW; x++) {
      if (x - barX < fillW) {
        const f = (x - barX) / barW;
        setPx(x, y, Math.round(255 * (1 - f)), Math.round(40 + f * 189), Math.round(120 + f * 135), 255);
      } else {
        setPx(x, y, 24, 30, 50, 255);
      }
    }
  }

  drawText(
    `${currentXp} / ${neededXp} XP (${Math.round(pct * 100)}%)`,
    barX,
    174,
    2,
    203,
    213,
    225,
  );

  // Encode PNG
  const rawScanlines = Buffer.alloc((W * 4 + 1) * H);
  for (let y = 0; y < H; y++) {
    rawScanlines[y * (W * 4 + 1)] = 0; // filter type 0
    rgba.copy(rawScanlines, y * (W * 4 + 1) + 1, y * W * 4, (y + 1) * W * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(W, 0);
  ihdr.writeUInt32BE(H, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(rawScanlines, { level: 6 })),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function xpNeededForLevel(level) {
  return 100 + level * level * 45 + level * 55;
}

function computeLevelFromXp(totalXp) {
  let level = 0;
  let remaining = Math.max(0, totalXp);
  while (remaining >= xpNeededForLevel(level)) {
    remaining -= xpNeededForLevel(level);
    level++;
  }
  return { level, currentXp: remaining, neededXp: xpNeededForLevel(level) };
}

function initLevelingModule(ctx) {
  const { client, db, prefix, isAdmin, logEvent } = ctx;

  db.exec(`
    CREATE TABLE IF NOT EXISTS level_config (
      guild_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      announce_channel_id TEXT,
      announce_enabled INTEGER NOT NULL DEFAULT 1,
      role_rewards_enabled INTEGER NOT NULL DEFAULT 1,
      xp_multiplier REAL NOT NULL DEFAULT 1.0,
      voice_xp_per_min INTEGER NOT NULL DEFAULT 12
    );

    CREATE TABLE IF NOT EXISTS user_xp (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      username TEXT,
      avatar TEXT,
      xp INTEGER NOT NULL DEFAULT 0,
      level INTEGER NOT NULL DEFAULT 0,
      messages INTEGER NOT NULL DEFAULT 0,
      voice_minutes INTEGER NOT NULL DEFAULT 0,
      coins INTEGER NOT NULL DEFAULT 0,
      daily_streak INTEGER NOT NULL DEFAULT 0,
      last_daily_at TEXT,
      PRIMARY KEY (guild_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS level_roles (
      guild_id TEXT NOT NULL,
      level INTEGER NOT NULL,
      role_id TEXT NOT NULL,
      PRIMARY KEY (guild_id, level)
    );

    CREATE TABLE IF NOT EXISTS shop_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      name TEXT NOT NULL,
      price INTEGER NOT NULL,
      role_id TEXT,
      description TEXT
    );
  `);

  // Safe schema migration for existing DBs
  try { db.exec("ALTER TABLE level_config ADD COLUMN announce_enabled INTEGER NOT NULL DEFAULT 1"); } catch { }
  try { db.exec("ALTER TABLE level_config ADD COLUMN role_rewards_enabled INTEGER NOT NULL DEFAULT 1"); } catch { }

  const xpCooldowns = new Map(); // `${guildId}:${userId}` -> timestamp

  function getConfig(guildId) {
    let row = db.prepare("SELECT * FROM level_config WHERE guild_id = ?").get(guildId);
    if (!row) {
      db.prepare("INSERT INTO level_config (guild_id) VALUES (?)").run(guildId);
      row = db.prepare("SELECT * FROM level_config WHERE guild_id = ?").get(guildId);
    }
    const routedCh = channelRouter.getRouteChannelId(guildId, "levelup");
    return {
      guildId,
      enabled: Boolean(row.enabled),
      announceChannelId: routedCh || row.announce_channel_id || null,
      announceEnabled: row.announce_enabled === undefined ? true : Boolean(row.announce_enabled),
      roleRewardsEnabled: row.role_rewards_enabled === undefined ? true : Boolean(row.role_rewards_enabled),
      xpMultiplier: Number(row.xp_multiplier || 1.0),
      voiceXpPerMin: Number(row.voice_xp_per_min || 12),
    };
  }

  function saveConfig(guildId, patch) {
    const cur = getConfig(guildId);
    const next = {
      enabled: patch.enabled !== undefined ? Boolean(patch.enabled) : cur.enabled,
      announceChannelId:
        patch.announceChannelId !== undefined ? patch.announceChannelId || null : cur.announceChannelId,
      announceEnabled:
        patch.announceEnabled !== undefined ? Boolean(patch.announceEnabled) : cur.announceEnabled,
      roleRewardsEnabled:
        patch.roleRewardsEnabled !== undefined ? Boolean(patch.roleRewardsEnabled) : cur.roleRewardsEnabled,
      xpMultiplier:
        patch.xpMultiplier !== undefined
          ? Math.max(0.25, Math.min(5, Number(patch.xpMultiplier) || 1))
          : cur.xpMultiplier,
      voiceXpPerMin:
        patch.voiceXpPerMin !== undefined
          ? Math.max(0, Math.min(100, Number(patch.voiceXpPerMin) || 12))
          : cur.voiceXpPerMin,
    };
    db.prepare(
      `UPDATE level_config
       SET enabled = ?, announce_channel_id = ?, announce_enabled = ?, role_rewards_enabled = ?, xp_multiplier = ?, voice_xp_per_min = ?
       WHERE guild_id = ?`,
    ).run(
      next.enabled ? 1 : 0,
      next.announceChannelId,
      next.announceEnabled ? 1 : 0,
      next.roleRewardsEnabled ? 1 : 0,
      next.xpMultiplier,
      next.voiceXpPerMin,
      guildId,
    );
    if (patch.announceChannelId !== undefined) {
      channelRouter.setRoute(guildId, "levelup", next.announceChannelId);
    }
    return getConfig(guildId);
  }

  function ensureUserRow(guildId, user) {
    let row = db.prepare("SELECT * FROM user_xp WHERE guild_id = ? AND user_id = ?").get(guildId, user.id);
    if (!row) {
      db.prepare(
        `INSERT INTO user_xp (guild_id, user_id, username, avatar) VALUES (?, ?, ?, ?)`,
      ).run(guildId, user.id, user.username || user.tag, user.displayAvatarURL?.({ size: 64 }) || null);
      row = db.prepare("SELECT * FROM user_xp WHERE guild_id = ? AND user_id = ?").get(guildId, user.id);
    }
    return row;
  }

  async function syncMilestoneRoles(member, newLevel) {
    if (!member) return [];
    if (!rolePolicy.isAutoRoleAllowed(member.guild.id, "leveling")) return [];
    const cfg = getConfig(member.guild.id);
    if (!cfg.roleRewardsEnabled) return [];
    const rewards = db
      .prepare("SELECT level, role_id FROM level_roles WHERE guild_id = ? AND level <= ? ORDER BY level ASC")
      .all(member.guild.id, newLevel);
    const granted = [];
    for (const r of rewards) {
      if (!member.roles.cache.has(r.role_id) && member.guild.roles.cache.has(r.role_id)) {
        await member.roles.add(r.role_id, `Reached Level ${r.level}`).then(() => granted.push(r.role_id)).catch(() => { });
      }
    }
    return granted;
  }

  async function grantXpAndCoins(guild, member, xpGain, coinGain, incMessages = 0, incVoiceMins = 0, fallbackChannel = null) {
    if (!member || member.user.bot) return;
    const row = ensureUserRow(guild.id, member.user);
    const newXp = row.xp + xpGain;
    const { level: newLevel } = computeLevelFromXp(newXp);
    const leveledUp = newLevel > row.level;

    db.prepare(
      `UPDATE user_xp
       SET username = ?, avatar = ?, xp = ?, level = ?, messages = messages + ?, voice_minutes = voice_minutes + ?, coins = coins + ?
       WHERE guild_id = ? AND user_id = ?`,
    ).run(
      member.user.username,
      member.user.displayAvatarURL({ size: 64 }),
      newXp,
      newLevel,
      incMessages,
      incVoiceMins,
      coinGain,
      guild.id,
      member.id,
    );

    if (leveledUp) {
      const cfg = getConfig(guild.id);
      const grantedRoles = await syncMilestoneRoles(member, newLevel);
      if (cfg.announceEnabled) {
        const announceCh =
          channelRouter.resolveRouteChannel(guild, "levelup", null) ||
          (cfg.announceChannelId && guild.channels.cache.get(cfg.announceChannelId)) ||
          fallbackChannel;
        if (announceCh?.isTextBased?.()) {
          const embed = new EmbedBuilder()
            .setColor(0x00e5ff)
            .setTitle("🎉 Level Up!")
            .setDescription(
              `${member} climbed to **Level ${newLevel}**! (+${newLevel * 25} bonus coins)` +
                (grantedRoles.length ? `\n🏅 Unlocked Role(s): ${grantedRoles.map((id) => `<@&${id}>`).join(", ")}` : ""),
            )
            .setThumbnail(member.user.displayAvatarURL({ size: 128 }))
            .setTimestamp();
          announceCh.send({ embeds: [embed] }).catch(() => { });
        }
      }
      if (typeof logEvent === "function") {
        logEvent(
          guild,
          "commands",
          new EmbedBuilder()
            .setColor(0x00e5ff)
            .setTitle("⚡ Member Leveled Up")
            .setDescription(
              `${member} reached **Level ${newLevel}**` +
                (grantedRoles.length ? ` and earned ${grantedRoles.map((id) => `<@&${id}>`).join(", ")}` : ""),
            )
            .setTimestamp(),
        );
      }
      db.prepare("UPDATE user_xp SET coins = coins + ? WHERE guild_id = ? AND user_id = ?").run(
        newLevel * 25,
        guild.id,
        member.id,
      );
    }
  }

  // Voice XP Ticker (every 60s awards active non-AFK/non-self-deafened voice members)
  setInterval(async () => {
    try {
      for (const guild of client.guilds.cache.values()) {
        const cfg = getConfig(guild.id);
        if (!cfg.enabled || cfg.voiceXpPerMin <= 0) continue;
        for (const vs of guild.voiceStates.cache.values()) {
          if (!vs.channelId || !vs.member || vs.member.user.bot) continue;
          if (vs.channelId === guild.afkChannelId) continue;
          if (vs.selfDeaf || vs.serverDeaf) continue;
          // Require at least 2 humans in the channel or allow solo if not muted
          if (vs.selfMute && vs.channel && vs.channel.members.filter((m) => !m.user.bot).size < 2) continue;

          const gain = Math.round(cfg.voiceXpPerMin * cfg.xpMultiplier);
          await grantXpAndCoins(guild, vs.member, gain, 5, 0, 1, null);
        }
      }
    } catch { }
  }, 60_000);

  // ============================================================================
  // MESSAGE XP + COMMANDS (%rank, %lb, %daily, %bal, %pay, %shop, %buy, %levelrole)
  // ============================================================================
  client.on(Events.MessageCreate, async (message) => {
    if (!message.guild || message.author.bot) return;
    if (botLock.checkConflict(message.guild.id, "leveling", "antinuke-leveling")) return;
    const cfg = getConfig(message.guild.id);

    // 1. Passive Text XP (60s anti-spam cooldown)
    if (cfg.enabled && !message.content.startsWith(prefix)) {
      const ck = `${message.guild.id}:${message.author.id}`;
      const now = Date.now();
      if (now - (xpCooldowns.get(ck) || 0) >= 60_000) {
        xpCooldowns.set(ck, now);
        const baseXp = 15 + Math.floor(Math.random() * 11);
        const gain = Math.round(baseXp * cfg.xpMultiplier);
        await grantXpAndCoins(message.guild, message.member, gain, 4, 1, 0, message.channel);
      }
      return;
    }

    if (!message.content.startsWith(prefix)) return;
    const args = message.content.slice(prefix.length).trim().split(/\s+/);
    const cmd = (args[0] || "").toLowerCase();

    if (cmd === "xp") {
      const sub = (args[1] || "").toLowerCase();
      if (sub === "set" || sub === "reset") {
        if (!(await perms.requireTierMessage(message, "whitelist", "modify or reset server XP/leaderboard"))) return;
        if (sub === "reset") {
          const target = message.mentions.users.first();
          if ((args[2] || "").toLowerCase() === "all") {
            db.prepare("DELETE FROM user_xp WHERE guild_id = ?").run(message.guild.id);
            return message.reply("🗑️ **Full Server XP & Leveling Leaderboard Reset** completed.");
          }
          if (!target) return message.reply("Usage: `%xp reset @user` or `%xp reset all`");
          db.prepare("DELETE FROM user_xp WHERE guild_id = ? AND user_id = ?").run(message.guild.id, target.id);
          return message.reply(`🗑️ Reset XP & level data for ${target}.`);
        }
        const target = message.mentions.users.first();
        const amount = parseInt(args[3], 10);
        if (!target || Number.isNaN(amount) || amount < 0) return message.reply("Usage: `%xp set @user <xpAmount>`");
        ensureUserRow(message.guild.id, target);
        const { level } = computeLevelFromXp(amount);
        db.prepare("UPDATE user_xp SET xp = ?, level = ? WHERE guild_id = ? AND user_id = ?").run(amount, level, message.guild.id, target.id);
        return message.reply(`✅ Set ${target}'s XP to **${amount.toLocaleString()}** (Level **${level}**).`);
      }
      // Member shortcut: `%xp [@user]` shows rank card!
      const targetUser = message.mentions.users.first() || message.author;
      const row = ensureUserRow(message.guild.id, targetUser);
      const { level, currentXp, neededXp } = computeLevelFromXp(row.xp);
      return message.reply(
        `⚡ **${targetUser.username}** — Level **${level}** (${currentXp}/${neededXp} XP · Total: **${row.xp.toLocaleString()} XP** · Voice: **${row.voice_minutes}m** · 🪙 **${row.coins.toLocaleString()} coins**)`,
      );
    }

    if (cmd === "rank" || cmd === "level") {
      const targetUser = message.mentions.users.first() || message.author;
      const row = ensureUserRow(message.guild.id, targetUser);
      const { level, currentXp, neededXp } = computeLevelFromXp(row.xp);
      const rankRow = db
        .prepare("SELECT COUNT(*) + 1 AS rank FROM user_xp WHERE guild_id = ? AND xp > ?")
        .get(message.guild.id, row.xp);
      const rank = rankRow?.rank || 1;

      const png = renderRankCardPng({
        username: targetUser.username,
        rank,
        level,
        currentXp,
        neededXp,
        voiceMins: row.voice_minutes,
        coins: row.coins,
        streak: row.daily_streak,
      });

      const att = new AttachmentBuilder(png, { name: `rank-${targetUser.id}.png` });
      const embed = new EmbedBuilder()
        .setColor(0x00e5ff)
        .setTitle(`⚡ ${targetUser.username} — Rank #${rank}`)
        .setImage(`attachment://rank-${targetUser.id}.png`)
        .setFooter({ text: `Total XP: ${row.xp.toLocaleString()} • Messages: ${row.messages} • Voice: ${row.voice_minutes}m` });
      return channelRouter.sendRoutedEmbed(message, "levelcmds", { embeds: [embed], files: [att] });
    }

    if (cmd === "lb" || cmd === "leaderboard" || cmd === "top") {
      const mode = (args[1] || "xp").toLowerCase();
      const orderCol = mode === "voice" ? "voice_minutes" : mode === "coins" ? "coins" : "xp";
      const rows = db
        .prepare(`SELECT * FROM user_xp WHERE guild_id = ? ORDER BY ${orderCol} DESC LIMIT 10`)
        .all(message.guild.id);

      if (!rows.length) return message.reply("📭 No leaderboard activity recorded yet.");
      const medals = ["🥇", "🥈", "🥉"];
      const lines = rows.map((r, i) => {
        const badge = medals[i] || `**#${i + 1}**`;
        const metric =
          mode === "voice"
            ? `🎙️ **${r.voice_minutes}m** voice`
            : mode === "coins"
              ? `🪙 **${r.coins.toLocaleString()}** coins`
              : `⚡ **Lvl ${r.level}** · ${r.xp.toLocaleString()} XP`;
        return `${badge} <@${r.user_id}> — ${metric}`;
      });

      const embed = new EmbedBuilder()
        .setColor(0xa855f7)
        .setTitle(`🏆 ${message.guild.name} — Top 10 (${mode.toUpperCase()})`)
        .setDescription(lines.join("\n"))
        .setFooter({ text: "Modes: %lb xp | %lb voice | %lb coins • Live on battamizdill.com" })
        .setTimestamp();
      return channelRouter.sendRoutedEmbed(message, "levelcmds", { embeds: [embed] });
    }

    if (cmd === "daily") {
      const row = ensureUserRow(message.guild.id, message.author);
      const now = Date.now();
      const last = row.last_daily_at ? new Date(row.last_daily_at).getTime() : 0;
      const diff = now - last;
      if (diff < 22 * 60 * 60 * 1000) {
        const nextTs = Math.floor((last + 22 * 60 * 60 * 1000) / 1000);
        return message.reply(`⏳ You already claimed your daily reward! Come back <t:${nextTs}:R>.`);
      }

      const keptStreak = diff <= 48 * 60 * 60 * 1000 && last > 0;
      const streak = keptStreak ? row.daily_streak + 1 : 1;
      const reward = Math.min(600, 150 + (streak - 1) * 50);

      db.prepare(
        "UPDATE user_xp SET coins = coins + ?, daily_streak = ?, last_daily_at = ? WHERE guild_id = ? AND user_id = ?",
      ).run(reward, streak, new Date(now).toISOString(), message.guild.id, message.author.id);

      return message.reply(
        `🪙 **Daily Claimed!** You received **+${reward} coins**!\n🔥 Streak: **${streak} day(s)** (Next streak bonus: +50/day up to 600).`,
      );
    }

    if (cmd === "bal" || cmd === "balance" || cmd === "coins") {
      const target = message.mentions.users.first() || message.author;
      const row = ensureUserRow(message.guild.id, target);
      return message.reply(
        `🪙 **${target.username}'s Wallet:** **${row.coins.toLocaleString()} coins** · 🔥 Daily Streak: **${row.daily_streak}d**`,
      );
    }

    if (cmd === "pay" || cmd === "give") {
      const target = message.mentions.users.first();
      const amount = parseInt(args[2], 10);
      if (!target || target.bot || target.id === message.author.id || Number.isNaN(amount) || amount <= 0) {
        return message.reply("Usage: `%pay @user <amount>`");
      }
      const sender = ensureUserRow(message.guild.id, message.author);
      if (sender.coins < amount) {
        return message.reply(`❌ Insufficient coins! You have **${sender.coins.toLocaleString()} coins**.`);
      }
      ensureUserRow(message.guild.id, target);
      const tx = db.transaction(() => {
        db.prepare("UPDATE user_xp SET coins = coins - ? WHERE guild_id = ? AND user_id = ?").run(
          amount,
          message.guild.id,
          message.author.id,
        );
        db.prepare("UPDATE user_xp SET coins = coins + ? WHERE guild_id = ? AND user_id = ?").run(
          amount,
          message.guild.id,
          target.id,
        );
      });
      tx();
      return message.reply(`💸 Sent **${amount.toLocaleString()} coins** to ${target}!`);
    }

    if (cmd === "shop") {
      const sub = (args[1] || "list").toLowerCase();
      if (sub === "add") {
        if (!(await perms.requireTierMessage(message, "admin", "add shop items"))) return;
        const price = parseInt(args[2], 10);
        const role = message.mentions.roles.first();
        const name = role ? role.name : args.slice(3).join(" ");
        if (Number.isNaN(price) || price <= 0 || !name) {
          return message.reply("Usage: `%shop add <price> <@role or Item Name>`");
        }
        db.prepare(
          "INSERT INTO shop_items (guild_id, name, price, role_id, description) VALUES (?, ?, ?, ?, ?)",
        ).run(message.guild.id, name.slice(0, 60), price, role?.id || null, role ? `Unlocks ${role.name} role` : "Custom server perk");
        return message.reply(`🛒 Added **${name}** to the server shop for **${price.toLocaleString()} coins**.`);
      }

      const items = db.prepare("SELECT * FROM shop_items WHERE guild_id = ? ORDER BY price ASC").all(message.guild.id);
      if (!items.length) {
        return message.reply("🛒 Server shop is empty! Admins can add items with `%shop add <price> <@role>`.");
      }
      const embed = new EmbedBuilder()
        .setColor(0xfacc15)
        .setTitle(`🛒 ${message.guild.name} — Server Coin Shop`)
        .setDescription(
          items
            .map(
              (it) =>
                `**#${it.id}** — **${it.name}** ${it.role_id ? `(<@&${it.role_id}>)` : ""}\n└ 🪙 **${it.price.toLocaleString()} coins** · Buy with \`%buy ${it.id}\``,
            )
            .join("\n\n"),
        );
      return message.reply({ embeds: [embed] });
    }

    if (cmd === "buy") {
      const itemId = parseInt(args[1], 10);
      if (Number.isNaN(itemId)) return message.reply("Usage: `%buy <itemId>`");
      const item = db
        .prepare("SELECT * FROM shop_items WHERE guild_id = ? AND id = ?")
        .get(message.guild.id, itemId);
      if (!item) return message.reply("❌ Shop item not found.");
      const buyer = ensureUserRow(message.guild.id, message.author);
      if (buyer.coins < item.price) {
        return message.reply(`❌ You need **${item.price.toLocaleString()} coins** (you have ${buyer.coins.toLocaleString()}).`);
      }
      if (item.role_id && !rolePolicy.isAutoRoleAllowed(message.guild.id, "shop")) {
        return message.reply(
          "🔒 **Role Shop Locked:** Automatic role grants are disabled by server policy. Ask a **Whitelisted** user to assign the role (`%role give`) or unlock shop roles (`%rolepolicy unlock shop`).",
        );
      }
      db.prepare("UPDATE user_xp SET coins = coins - ? WHERE guild_id = ? AND user_id = ?").run(
        item.price,
        message.guild.id,
        message.author.id,
      );
      if (item.role_id) {
        await message.member.roles.add(item.role_id, `Purchased shop item #${item.id}`).catch(() => { });
      }
      return message.reply(`🎉 Purchased **${item.name}** for **${item.price.toLocaleString()} coins**!`);
    }

    if (cmd === "levelchannel" || cmd === "leveling") {
      const sub = (args[1] || "status").toLowerCase();
      if (sub === "status" || sub === "config") {
        const cur = getConfig(message.guild.id);
        return message.reply({
          embeds: [
            new EmbedBuilder()
              .setColor(cur.enabled ? 0x22c55e : 0xef4444)
              .setTitle(`⚡ ${message.guild.name} — Leveling Configuration`)
              .addFields(
                { name: "Leveling System", value: cur.enabled ? "🟢 ON" : "🔴 OFF", inline: true },
                { name: "Level-Up Embeds", value: cur.announceEnabled ? "🟢 ON" : "🔴 OFF (Silent)", inline: true },
                { name: "Auto Role Rewards", value: cur.roleRewardsEnabled ? "🟢 ON" : "🔴 OFF", inline: true },
                { name: "Level-Up Embed Channel", value: cur.announceChannelId ? `<#${cur.announceChannelId}>` : "_Current chat channel_", inline: true },
                { name: "XP Multiplier", value: `**${cur.xpMultiplier}x**`, inline: true },
                { name: "Voice XP / Min", value: `**${cur.voiceXpPerMin}**`, inline: true },
                {
                  name: "📌 Admin Commands",
                  value:
                    "`%levelchannel set #channel` — Push all level-up embeds to a specific channel\n" +
                    "`%levelchannel current` — Send level-up embeds in active chat channel\n" +
                    "`%levelchannel off` — Turn OFF level-up embeds completely\n" +
                    "`%leveling on | off` · `%leveling multiplier <0.5-5>`\n" +
                    "`%levelrole enable | disable | add <lvl> @Role | remove <lvl> | list`",
                },
              ),
          ],
        });
      }

      if (!(await perms.requireTierMessage(message, "admin", "configure the leveling system"))) return;

      if (cmd === "levelchannel") {
        if (sub === "off" || sub === "disable") {
          saveConfig(message.guild.id, { announceEnabled: false });
          return message.reply("🔇 **Level-up embed announcements disabled** (members still earn XP silently).");
        }
        if (sub === "current" || sub === "reset" || sub === "default") {
          saveConfig(message.guild.id, { announceEnabled: true, announceChannelId: null });
          return message.reply("✅ Level-up embeds will now appear in the **current channel** where members chat.");
        }
        const ch = message.mentions.channels.first() || message.guild.channels.cache.get((args[2] || args[1] || "").replace(/\D/g, ""));
        if (!ch || !ch.isTextBased()) {
          return message.reply("Usage: `%levelchannel set #level-ups` | `%levelchannel current` | `%levelchannel off`");
        }
        saveConfig(message.guild.id, { announceEnabled: true, announceChannelId: ch.id });
        return message.reply(`✅ All **Level-Up Embeds** will now be pushed to ${ch}!`);
      }

      if (sub === "on" || sub === "enable") {
        saveConfig(message.guild.id, { enabled: true });
        return message.reply("🟢 **Leveling system ENABLED!**");
      }
      if (sub === "off" || sub === "disable") {
        saveConfig(message.guild.id, { enabled: false });
        return message.reply("🔴 **Leveling system DISABLED.**");
      }
      if (sub === "multiplier" || sub === "mult") {
        const val = parseFloat(args[2]);
        if (Number.isNaN(val) || val < 0.25 || val > 5) return message.reply("Usage: `%leveling multiplier <0.25 - 5>`");
        saveConfig(message.guild.id, { xpMultiplier: val });
        return message.reply(`⚡ XP Multiplier set to **${val}x**!`);
      }
      if (sub === "voicexp") {
        const val = parseInt(args[2], 10);
        if (Number.isNaN(val) || val < 0 || val > 100) return message.reply("Usage: `%leveling voicexp <0 - 100>`");
        saveConfig(message.guild.id, { voiceXpPerMin: val });
        return message.reply(`🎙️ Voice XP per minute set to **${val}**.`);
      }
      return message.reply("Usage: `%leveling <status|on|off|multiplier|voicexp>` or `%levelchannel <set #ch|current|off|status>`");
    }

    if (cmd === "levelrole") {
      const sub = (args[1] || "list").toLowerCase();
      if (["add", "remove", "enable", "disable", "on", "off"].includes(sub)) {
        if (!(await perms.requireTierMessage(message, "admin", "manage milestone level roles"))) return;
      }
      if (sub === "enable" || sub === "on") {
        saveConfig(message.guild.id, { roleRewardsEnabled: true });
        return message.reply("🟢 **Level Role Rewards ENABLED!** Members will automatically receive configured milestone roles.");
      }
      if (sub === "disable" || sub === "off") {
        saveConfig(message.guild.id, { roleRewardsEnabled: false });
        return message.reply("🔴 **Level Role Rewards DISABLED.** Saved roles are kept, and no roles will be given on level-up until re-enabled (`%levelrole enable`).");
      }
      if (sub === "add") {
        const lvl = parseInt(args[2], 10);
        const role = message.mentions.roles.first();
        if (Number.isNaN(lvl) || lvl < 1 || lvl > 200 || !role) {
          return message.reply("Usage: `%levelrole add <level> <@role>`");
        }
        db.prepare(
          `INSERT INTO level_roles (guild_id, level, role_id) VALUES (?, ?, ?)
           ON CONFLICT(guild_id, level) DO UPDATE SET role_id = excluded.role_id`,
        ).run(message.guild.id, lvl, role.id);
        return message.reply(`🏅 Level **${lvl}** will now auto-assign ${role} (Toggle on/off anytime with \`%levelrole enable|disable\`).`);
      }
      if (sub === "remove") {
        const lvl = parseInt(args[2], 10);
        if (Number.isNaN(lvl)) return message.reply("Usage: `%levelrole remove <level>`");
        db.prepare("DELETE FROM level_roles WHERE guild_id = ? AND level = ?").run(message.guild.id, lvl);
        return message.reply(`🗑️ Removed milestone role for Level **${lvl}**.`);
      }
      const curCfg = getConfig(message.guild.id);
      const list = db.prepare("SELECT * FROM level_roles WHERE guild_id = ? ORDER BY level ASC").all(message.guild.id);
      const statusHdr = `🏅 **Milestone Level Roles** — Auto-Give: **${curCfg.roleRewardsEnabled ? "🟢 ON" : "🔴 OFF"}**\n`;
      if (!list.length) return message.reply(`${statusHdr}📭 No milestone level roles configured. Add one with \`%levelrole add 5 @Active\`.`);
      return message.reply(
        statusHdr + list.map((r) => `• Level **${r.level}** ➔ <@&${r.role_id}>`).join("\n"),
      );
    }
  });

  function getLeaderboard(guildId, sort = "xp", limit = 25) {
    const col = sort === "voice" ? "voice_minutes" : sort === "coins" ? "coins" : "xp";
    return db
      .prepare(`SELECT * FROM user_xp WHERE guild_id = ? ORDER BY ${col} DESC LIMIT ?`)
      .all(guildId, Math.min(50, Math.max(1, limit)));
  }

  function getOverview(guildId) {
    return {
      config: getConfig(guildId),
      leaderboard: getLeaderboard(guildId, "xp", 25),
      levelRoles: db.prepare("SELECT * FROM level_roles WHERE guild_id = ? ORDER BY level ASC").all(guildId),
      shopItems: db.prepare("SELECT * FROM shop_items WHERE guild_id = ? ORDER BY price ASC").all(guildId),
    };
  }

  function setLevelRole(guildId, level, roleId) {
    db.prepare(
      `INSERT INTO level_roles (guild_id, level, role_id) VALUES (?, ?, ?)
       ON CONFLICT(guild_id, level) DO UPDATE SET role_id = excluded.role_id`,
    ).run(guildId, level, roleId);
  }

  function deleteLevelRole(guildId, level) {
    db.prepare("DELETE FROM level_roles WHERE guild_id = ? AND level = ?").run(guildId, level);
  }

  return { getConfig, saveConfig, getLeaderboard, getOverview, setLevelRole, deleteLevelRole };
}

module.exports = { initLevelingModule };
