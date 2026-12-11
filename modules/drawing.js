// ============================================================================
// DRAWING BOT MODULE — Interactive Pixel-Art Studio (%draw), Server r/place
// Collaborative Canvas (%place), Vector Shape Renderer (%canvas), Saved Art
// Gallery (%gallery), Artist Leaderboard (%artlb) & Art Prompts (%artprompt)
// 100% Pure Node.js PNG Renderer (built-in zlib — zero native canvas deps!).
// Works inside antinuke.js suite AND standalone (`node modules/drawing.js`).
// ============================================================================

const path = require("path");
const zlib = require("zlib");
const {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  AttachmentBuilder,
  Events,
} = require("discord.js");

const { openSafeDatabase } = require("./safeSqlite");
const botLock = require("./botLock");
const perms = require("./permissions");
const channelRouter = require("./channelRouter");
const { BoundedMap } = require("./suiteGuards");

// ── 16-Color Palette ─────────────────────────────────────────────────────────
const PALETTE = [
  { id: "white", name: "White", emoji: "⬜", hex: "#FFFFFF", rgb: [255, 255, 255] },
  { id: "black", name: "Black", emoji: "⬛", hex: "#111827", rgb: [17, 24, 39] },
  { id: "gray", name: "Gray", emoji: "🌫️", hex: "#9CA3AF", rgb: [156, 163, 175] },
  { id: "red", name: "Red", emoji: "🟥", hex: "#EF4444", rgb: [239, 68, 68] },
  { id: "orange", name: "Orange", emoji: "🟧", hex: "#F97316", rgb: [249, 115, 22] },
  { id: "yellow", name: "Yellow", emoji: "🟨", hex: "#FACC15", rgb: [250, 204, 21] },
  { id: "gold", name: "Gold", emoji: "🌟", hex: "#F59E0B", rgb: [245, 158, 11] },
  { id: "lime", name: "Lime", emoji: "🟢", hex: "#84CC16", rgb: [132, 204, 22] },
  { id: "green", name: "Green", emoji: "🟩", hex: "#22C55E", rgb: [34, 197, 94] },
  { id: "mint", name: "Neon Mint", emoji: "🧊", hex: "#2DD4BF", rgb: [45, 212, 191] },
  { id: "cyan", name: "Cyan", emoji: "🩵", hex: "#06B6D4", rgb: [6, 182, 212] },
  { id: "blue", name: "Blue", emoji: "🟦", hex: "#3B82F6", rgb: [59, 130, 246] },
  { id: "indigo", name: "Indigo", emoji: "🌌", hex: "#6366F1", rgb: [99, 102, 241] },
  { id: "purple", name: "Purple", emoji: "🟪", hex: "#A855F7", rgb: [168, 85, 247] },
  { id: "pink", name: "Pink", emoji: "🩷", hex: "#EC4899", rgb: [236, 72, 153] },
  { id: "brown", name: "Brown", emoji: "🟫", hex: "#92400E", rgb: [146, 64, 14] },
];

const PALETTE_BY_ID = Object.fromEntries(PALETTE.map((c, idx) => [c.id, { ...c, index: idx }]));

function parseColorRgb(input) {
  const s = String(input || "").trim().toLowerCase();
  if (PALETTE_BY_ID[s]) return PALETTE_BY_ID[s].rgb;
  const hexMatch = s.match(/^#?([0-9a-f]{6})$/i);
  if (hexMatch) {
    const h = hexMatch[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  const shortHex = s.match(/^#?([0-9a-f]{3})$/i);
  if (shortHex) {
    const h = shortHex[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  return null;
}

function parsePaletteIndex(input) {
  const s = String(input || "").trim().toLowerCase();
  if (PALETTE_BY_ID[s]) return PALETTE_BY_ID[s].index;
  const idx = parseInt(s, 10);
  if (!Number.isNaN(idx) && idx >= 0 && idx < PALETTE.length) return idx;
  return -1;
}

// ── Pure-JS PNG Encoder (Zero external dependencies!) ────────────────────────
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbPng(width, height, rgbBuf) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB color type
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter type 0 (None)
    rgbBuf.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 6 });

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

// ── Pixel Surface Drawing Helpers ────────────────────────────────────────────
class Surface {
  constructor(width, height, bgRgb = [255, 255, 255]) {
    this.width = width;
    this.height = height;
    this.buf = Buffer.alloc(width * height * 3);
    this.fill(bgRgb);
  }

  fill(rgb) {
    for (let i = 0; i < this.buf.length; i += 3) {
      this.buf[i] = rgb[0];
      this.buf[i + 1] = rgb[1];
      this.buf[i + 2] = rgb[2];
    }
  }

  setPixel(x, y, rgb) {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const off = (iy * this.width + ix) * 3;
    this.buf[off] = rgb[0];
    this.buf[off + 1] = rgb[1];
    this.buf[off + 2] = rgb[2];
  }

  fillRect(x, y, w, h, rgb) {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(this.width, Math.floor(x + w));
    const y1 = Math.min(this.height, Math.floor(y + h));
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const off = (py * this.width + px) * 3;
        this.buf[off] = rgb[0];
        this.buf[off + 1] = rgb[1];
        this.buf[off + 2] = rgb[2];
      }
    }
  }

  strokeRect(x, y, w, h, rgb, thickness = 2) {
    this.fillRect(x, y, w, thickness, rgb);
    this.fillRect(x, y + h - thickness, w, thickness, rgb);
    this.fillRect(x, y, thickness, h, rgb);
    this.fillRect(x + w - thickness, y, thickness, h, rgb);
  }

  drawLine(x0, y0, x1, y1, rgb, thickness = 2) {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    const r = Math.max(0, Math.floor(thickness / 2));

    while (true) {
      if (r === 0) this.setPixel(ix0, iy0, rgb);
      else this.fillRect(ix0 - r, iy0 - r, thickness, thickness, rgb);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  fillCircle(cx, cy, radius, rgb) {
    const r2 = radius * radius;
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(this.width - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(this.height - 1, Math.ceil(cy + radius));
    for (let y = y0; y <= y1; y++) {
      const dy = y - cy;
      for (let x = x0; x <= x1; x++) {
        const dx = x - cx;
        if (dx * dx + dy * dy <= r2) this.setPixel(x, y, rgb);
      }
    }
  }

  toPngBuffer() {
    return encodeRgbPng(this.width, this.height, this.buf);
  }
}

/**
 * Renders an N×N palette-indexed grid into a crisp upscaled PNG buffer
 * with subtle grid lines and optional cursor highlight.
 */
function renderGridToPng(grid, size, { scale = 20, showGrid = true, cursor = null, cursorColor = [245, 158, 11] } = {}) {
  const pad = 6;
  const imgW = size * scale + pad * 2;
  const imgH = size * scale + pad * 2;
  const surf = new Surface(imgW, imgH, [30, 41, 59]);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = grid[y * size + x] ?? 0;
      const rgb = PALETTE[idx]?.rgb || PALETTE[0].rgb;
      surf.fillRect(pad + x * scale, pad + y * scale, scale, scale, rgb);
      if (showGrid && scale >= 8) {
        // Subtle 1px grid border
        const border = [
          Math.max(0, rgb[0] - 22),
          Math.max(0, rgb[1] - 22),
          Math.max(0, rgb[2] - 22),
        ];
        surf.fillRect(pad + x * scale, pad + y * scale, scale, 1, border);
        surf.fillRect(pad + x * scale, pad + y * scale, 1, scale, border);
      }
    }
  }

  if (cursor && cursor.x >= 0 && cursor.y >= 0 && cursor.x < size && cursor.y < size) {
    const cx = pad + cursor.x * scale;
    const cy = pad + cursor.y * scale;
    surf.strokeRect(cx, cy, scale, scale, [17, 24, 39], 3);
    surf.strokeRect(cx + 2, cy + 2, scale - 4, scale - 4, cursorColor, 2);
  }

  return surf.toPngBuffer();
}

function floodFillGrid(grid, size, startX, startY, newColorIdx) {
  const targetIdx = grid[startY * size + startX];
  if (targetIdx === newColorIdx) return false;
  const stack = [[startX, startY]];
  const visited = new Set();
  while (stack.length) {
    const [x, y] = stack.pop();
    const key = y * size + x;
    if (x < 0 || y < 0 || x >= size || y >= size || visited.has(key)) continue;
    if (grid[key] !== targetIdx) continue;
    visited.add(key);
    grid[key] = newColorIdx;
    stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return true;
}

/**
 * Renders scriptable shape commands into a 256×256 PNG buffer.
 * Supported: bg <color>; rect x y w h <color>; circle x y r <color>; line x1 y1 x2 y2 <color> [width]
 */
function renderVectorScript(scriptText) {
  const surf = new Surface(256, 256, [15, 23, 42]);
  const statements = String(scriptText || "")
    .split(/;|\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 60);

  let ops = 0;
  for (const stmt of statements) {
    const parts = stmt.split(/\s+/);
    const op = (parts[0] || "").toLowerCase();
    if (op === "bg" && parts[1]) {
      const c = parseColorRgb(parts[1]);
      if (c) {
        surf.fill(c);
        ops++;
      }
    } else if (op === "rect" && parts.length >= 6) {
      const [x, y, w, h] = parts.slice(1, 5).map(Number);
      const c = parseColorRgb(parts[5]);
      if (c && [x, y, w, h].every((n) => !Number.isNaN(n))) {
        surf.fillRect(x, y, w, h, c);
        ops++;
      }
    } else if (op === "circle" && parts.length >= 5) {
      const [cx, cy, r] = parts.slice(1, 4).map(Number);
      const c = parseColorRgb(parts[4]);
      if (c && [cx, cy, r].every((n) => !Number.isNaN(n))) {
        surf.fillCircle(cx, cy, Math.max(1, Math.min(200, r)), c);
        ops++;
      }
    } else if (op === "line" && parts.length >= 6) {
      const [x1, y1, x2, y2] = parts.slice(1, 5).map(Number);
      const c = parseColorRgb(parts[5]);
      const thick = Math.max(1, Math.min(24, Number(parts[6]) || 3));
      if (c && [x1, y1, x2, y2].every((n) => !Number.isNaN(n))) {
        surf.drawLine(x1, y1, x2, y2, c, thick);
        ops++;
      }
    }
  }
  return { png: surf.toPngBuffer(), ops };
}

const PROMPT_SUBJECTS = [
  "A cyberpunk samurai cat",
  "A tiny frog wearing a wizard hat",
  "A sleepy dragon hoarding video game controllers",
  "An astronaut drinking iced coffee on Mars",
  "A retro arcade cabinet coming alive",
  "A glowing jellyfish floating over a neon city",
  "A shiba inu driving a sports car",
  "A haunted ramen shop at midnight",
  "A knight fighting a giant slice of pizza",
  "A robot learning how to paint a sunset",
  "A penguin DJ at an underwater rave",
  "A mystical crystal fox in a bamboo forest",
];

const PROMPT_STYLES = [
  "in crisp 16x16 pixel art",
  "using only 4 colors",
  "with a synthwave neon color palette",
  "in cute chibi style",
  "as a minimalist logo",
  "with dramatic anime lighting",
  "in cozy lo-fi aesthetic",
];

function generateArtPrompt() {
  const s = PROMPT_SUBJECTS[Math.floor(Math.random() * PROMPT_SUBJECTS.length)];
  const st = PROMPT_STYLES[Math.floor(Math.random() * PROMPT_STYLES.length)];
  return `${s} **${st}**!`;
}

function initDrawingModule({ client, dataDir = path.join(__dirname, "..", "data"), prefix = "%", isAdmin = null }) {
  const dbPath = path.join(dataDir, "drawing.sqlite");
  const ddb = openSafeDatabase(dbPath, { label: "DrawingBot" });

  ddb.exec(`
    CREATE TABLE IF NOT EXISTS place_canvas (
      guild_id TEXT PRIMARY KEY,
      size INTEGER NOT NULL DEFAULT 32,
      grid_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS place_stats (
      guild_id TEXT NOT NULL,
      user_id TEXT NOT NULL,
      pixels_placed INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (guild_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS art_gallery (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guild_id TEXT NOT NULL,
      author_id TEXT NOT NULL,
      title TEXT NOT NULL,
      size INTEGER NOT NULL,
      grid_json TEXT NOT NULL,
      likes INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS art_likes (
      art_id INTEGER NOT NULL,
      user_id TEXT NOT NULL,
      PRIMARY KEY (art_id, user_id)
    );
  `);

  // Active interactive studio sessions (memory-bounded with 4h TTL)
  const studioSessions = new BoundedMap(150, 4 * 60 * 60 * 1000);

  function getPlaceGrid(guildId) {
    const size = 32;
    const row = ddb.prepare("SELECT * FROM place_canvas WHERE guild_id = ?").get(String(guildId));
    if (row) {
      try {
        const parsed = JSON.parse(row.grid_json);
        if (Array.isArray(parsed) && parsed.length === size * size) {
          return { size, grid: parsed };
        }
      } catch { }
    }
    const fresh = new Array(size * size).fill(0);
    ddb
      .prepare("INSERT OR REPLACE INTO place_canvas (guild_id, size, grid_json, updated_at) VALUES (?, ?, ?, ?)")
      .run(String(guildId), size, JSON.stringify(fresh), new Date().toISOString());
    return { size, grid: fresh };
  }

  function savePlaceGrid(guildId, grid, size = 32) {
    ddb
      .prepare("INSERT OR REPLACE INTO place_canvas (guild_id, size, grid_json, updated_at) VALUES (?, ?, ?, ?)")
      .run(String(guildId), size, JSON.stringify(grid), new Date().toISOString());
  }

  function bumpPlacePixels(guildId, userId, count = 1) {
    ddb
      .prepare(
        `INSERT INTO place_stats (guild_id, user_id, pixels_placed) VALUES (?, ?, ?)
         ON CONFLICT(guild_id, user_id) DO UPDATE SET pixels_placed = pixels_placed + ?`,
      )
      .run(String(guildId), String(userId), count, count);
  }

  function saveArtwork(guildId, authorId, title, size, grid) {
    const info = ddb
      .prepare(
        `INSERT INTO art_gallery (guild_id, author_id, title, size, grid_json, likes, created_at)
         VALUES (?, ?, ?, ?, ?, 0, ?)`,
      )
      .run(String(guildId), String(authorId), String(title || "Untitled Pixel Art").slice(0, 80), size, JSON.stringify(grid), new Date().toISOString());
    return Number(info.lastInsertRowid);
  }

  function buildStudioPayload(session) {
    const colorObj = PALETTE[session.colorIdx] || PALETTE[3];
    const png = renderGridToPng(session.grid, session.size, {
      scale: session.size <= 16 ? 22 : 16,
      showGrid: true,
      cursor: { x: session.cx, y: session.cy },
      cursorColor: colorObj.rgb,
    });
    const file = new AttachmentBuilder(png, { name: "drawing-studio.png" });

    const embed = new EmbedBuilder()
      .setColor(colorObj.hex)
      .setTitle(`🎨 Interactive Pixel Studio (${session.size}×${session.size})`)
      .setDescription(
        `Artist: <@${session.userId}> · Cursor: **(${session.cx}, ${session.cy})** · Brush: ${colorObj.emoji} **${colorObj.name}**`,
      )
      .setImage("attachment://drawing-studio.png")
      .setFooter({ text: "Move cursor with arrows, Paint/Fill/Erase, switch color, or Save to Gallery!" });

    const rowMove = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("draw_left").setEmoji("⬅️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("draw_up").setEmoji("⬆️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("draw_down").setEmoji("⬇️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("draw_right").setEmoji("➡️").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("draw_paint").setLabel("Paint").setEmoji("🖌️").setStyle(ButtonStyle.Primary),
    );

    const rowTools = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("draw_fill").setLabel("Fill").setEmoji("🪣").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("draw_erase").setLabel("Erase").setEmoji("🧹").setStyle(ButtonStyle.Secondary),
      new ButtonBuilder().setCustomId("draw_undo").setLabel("Undo").setEmoji("↩️").setStyle(ButtonStyle.Secondary).setDisabled(session.history.length === 0),
      new ButtonBuilder().setCustomId("draw_clear").setLabel("Clear").setEmoji("🗑️").setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId("draw_save").setLabel("Save Art").setEmoji("💾").setStyle(ButtonStyle.Success),
    );

    const colorSelect = new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId("draw_color_select")
        .setPlaceholder(`🎨 Brush Color: ${colorObj.name}`)
        .addOptions(
          PALETTE.map((c, i) => ({
            label: c.name,
            value: String(i),
            emoji: c.emoji,
            default: i === session.colorIdx,
          })),
        ),
    );

    return { embeds: [embed], files: [file], components: [rowMove, rowTools, colorSelect] };
  }

  function buildPlacePayload(guildId, guildName, statusNote = null) {
    const { size, grid } = getPlaceGrid(guildId);
    const png = renderGridToPng(grid, size, { scale: 14, showGrid: true });
    const file = new AttachmentBuilder(png, { name: "server-place.png" });
    const totalPixels = ddb.prepare("SELECT COALESCE(SUM(pixels_placed), 0) AS n FROM place_stats WHERE guild_id = ?").get(String(guildId)).n;

    const embed = new EmbedBuilder()
      .setColor(0x6366f1)
      .setTitle(`🗺️ ${guildName} — Live Collaborative Canvas (32×32)`)
      .setDescription(
        `${statusNote ? `${statusNote}\n\n` : ""}` +
          `Coordinates: **X: 0–31**, **Y: 0–31** · Total Pixels Placed: **${totalPixels.toLocaleString()}**\n` +
          `Paint quickly: \`${prefix}place set <x> <y> <color>\` or click **🖌️ Paint Pixel** below!`,
      )
      .setImage("attachment://server-place.png")
      .setFooter({ text: `Colors: ${PALETTE.map((p) => p.id).join(", ")}` })
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId("place_paint_modal").setLabel("Paint Pixel").setEmoji("🖌️").setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId("place_refresh").setLabel("Refresh Canvas").setEmoji("🔄").setStyle(ButtonStyle.Secondary),
    );
    return { embeds: [embed], files: [file], components: [row] };
  }

  async function canAdminDraw(message) {
    if (typeof isAdmin === "function" && isAdmin(message.member, message.author.id)) return true;
    if (perms.isAdmin(message.member, message.author.id)) return true;
    await message.reply("🔒 Only **Admins** or **Whitelisted/Owner** members can run that command.");
    return false;
  }

  // ── Message Commands ─────────────────────────────────────────────────────
  client.on(Events.MessageCreate, async (message) => {
    if (message.author.bot || !message.guild) return;
    if (!message.content.startsWith(prefix)) return;

    const raw = message.content.slice(prefix.length).trim();
    if (!raw) return;
    const args = raw.split(/\s+/);
    const cmd = args[0].toLowerCase();

    const handled = new Set(["draw", "doodle", "pixel", "place", "canvas", "gallery", "artlb", "artprompt"]);
    if (!handled.has(cmd)) return;

    if (botLock.checkConflict(message.guild.id, "global", "antinuke-suite")) return;
    const isAdminPlaceClear = cmd === "place" && ["clear", "reset"].includes((args[1] || "").toLowerCase());
    if (!isAdminPlaceClear) {
      message = await channelRouter.prepareFeatureMessage(message, "drawing");
      if (!message) return;
    }

    // 1) %draw / %doodle / %pixel [12|16|24]
    if (cmd === "draw" || cmd === "doodle" || cmd === "pixel") {
      const reqSize = parseInt(args[1], 10);
      const size = [8, 12, 16, 20, 24].includes(reqSize) ? reqSize : 16;
      const session = {
        guildId: message.guild.id,
        userId: message.author.id,
        size,
        grid: new Array(size * size).fill(0),
        cx: Math.floor(size / 2),
        cy: Math.floor(size / 2),
        colorIdx: 3, // Red default brush
        history: [],
      };
      const sent = await message.reply(buildStudioPayload(session));
      studioSessions.set(sent.id, session);
      if (studioSessions.size > 150) studioSessions.delete(studioSessions.keys().next().value);
      return;
    }

    // 2) %place [set <x> <y> <color> | rect <x1> <y1> <x2> <y2> <color> | stats | clear]
    if (cmd === "place") {
      const sub = (args[1] || "").toLowerCase();

      if (sub === "set" || sub === "paint") {
        const x = parseInt(args[2], 10);
        const y = parseInt(args[3], 10);
        const colorIdx = parsePaletteIndex(args[4]);
        if (Number.isNaN(x) || Number.isNaN(y) || x < 0 || x >= 32 || y < 0 || y >= 32 || colorIdx === -1) {
          return message.reply(
            `🖌️ **Usage:** \`${prefix}place set <x 0-31> <y 0-31> <color>\`\nColors: ${PALETTE.map((p) => `\`${p.id}\``).join(", ")}`,
          );
        }
        const { size, grid } = getPlaceGrid(message.guild.id);
        grid[y * size + x] = colorIdx;
        savePlaceGrid(message.guild.id, grid, size);
        bumpPlacePixels(message.guild.id, message.author.id, 1);
        return message.reply(
          buildPlacePayload(
            message.guild.id,
            message.guild.name,
            `🖌️ ${message.author} painted **(${x}, ${y})** ${PALETTE[colorIdx].emoji} **${PALETTE[colorIdx].name}**!`,
          ),
        );
      }

      if (sub === "rect") {
        const x1 = parseInt(args[2], 10);
        const y1 = parseInt(args[3], 10);
        const x2 = parseInt(args[4], 10);
        const y2 = parseInt(args[5], 10);
        const colorIdx = parsePaletteIndex(args[6]);
        if ([x1, y1, x2, y2].some((n) => Number.isNaN(n) || n < 0 || n >= 32) || colorIdx === -1) {
          return message.reply(`🖌️ **Usage:** \`${prefix}place rect <x1> <y1> <x2> <y2> <color>\` (max 25 px per command)`);
        }
        const minX = Math.min(x1, x2);
        const maxX = Math.max(x1, x2);
        const minY = Math.min(y1, y2);
        const maxY = Math.max(y1, y2);
        const count = (maxX - minX + 1) * (maxY - minY + 1);
        const isStaff = perms.isAdmin(message.member, message.author.id);
        if (!isStaff && count > 25) {
          return message.reply(`⚠️ Rectangle too large (${count} px). Max **25 pixels** per turn for members!`);
        }
        const { size, grid } = getPlaceGrid(message.guild.id);
        for (let py = minY; py <= maxY; py++) {
          for (let px = minX; px <= maxX; px++) {
            grid[py * size + px] = colorIdx;
          }
        }
        savePlaceGrid(message.guild.id, grid, size);
        bumpPlacePixels(message.guild.id, message.author.id, count);
        return message.reply(
          buildPlacePayload(
            message.guild.id,
            message.guild.name,
            `🖌️ ${message.author} painted a **${count}px** ${PALETTE[colorIdx].emoji} rectangle!`,
          ),
        );
      }

      if (sub === "stats") {
        const rows = ddb
          .prepare("SELECT * FROM place_stats WHERE guild_id = ? ORDER BY pixels_placed DESC LIMIT 10")
          .all(message.guild.id);
        if (!rows.length) return message.reply(`ℹ️ No pixels placed yet! Run \`${prefix}place\` to start!`);
        const desc = rows.map((r, i) => `**#${i + 1}** <@${r.user_id}> — **${r.pixels_placed.toLocaleString()} px**`).join("\n");
        const embed = new EmbedBuilder()
          .setColor(0x6366f1)
          .setTitle(`🗺️ ${message.guild.name} — Top r/place Pixel Artists`)
          .setDescription(desc);
        return message.reply({ embeds: [embed] });
      }

      if (sub === "clear" || sub === "reset") {
        if (!(await canAdminDraw(message))) return;
        savePlaceGrid(message.guild.id, new Array(32 * 32).fill(0), 32);
        return message.reply(buildPlacePayload(message.guild.id, message.guild.name, `🧹 Canvas reset by ${message.author}.`));
      }

      return message.reply(buildPlacePayload(message.guild.id, message.guild.name));
    }

    // 3) %canvas <shape script> — Instant 256×256 Vector Art PNG Renderer
    if (cmd === "canvas") {
      const script = raw.slice(args[0].length).trim();
      if (!script) {
        return message.reply(
          `🖼️ **Vector Shape Renderer (256×256 PNG):**\n` +
            `Example:\n\`${prefix}canvas bg #0f172a; circle 128 115 65 #ec4899; circle 105 100 10 white; circle 151 100 10 white; rect 98 140 60 12 #fbbf24\`\n` +
            `Supported ops: \`bg <color>\`, \`rect x y w h <color>\`, \`circle x y r <color>\`, \`line x1 y1 x2 y2 <color> [width]\``,
        );
      }
      const { png, ops } = renderVectorScript(script);
      if (ops === 0) {
        return message.reply("❌ No valid drawing ops found! Use `bg`, `rect`, `circle`, or `line` separated by `;`.");
      }
      const file = new AttachmentBuilder(png, { name: "vector-art.png" });
      const embed = new EmbedBuilder()
        .setColor(0x8b5cf6)
        .setTitle(`🖼️ Vector Canvas by ${message.author.username}`)
        .setImage("attachment://vector-art.png")
        .setFooter({ text: `Rendered ${ops} shape command(s) • 256×256 PNG` });
      return message.reply({ embeds: [embed], files: [file] });
    }

    // 4) %gallery [#id | @user]
    if (cmd === "gallery") {
      const idArg = args[1] ? parseInt(args[1].replace(/^#/, ""), 10) : NaN;
      if (!Number.isNaN(idArg) && idArg > 0) {
        const art = ddb.prepare("SELECT * FROM art_gallery WHERE guild_id = ? AND id = ?").get(message.guild.id, idArg);
        if (!art) return message.reply(`❌ Artwork **#${idArg}** not found in this server's gallery.`);
        const grid = JSON.parse(art.grid_json);
        const png = renderGridToPng(grid, art.size, { scale: art.size <= 16 ? 22 : 16, showGrid: false });
        const file = new AttachmentBuilder(png, { name: `art-${art.id}.png` });
        const embed = new EmbedBuilder()
          .setColor(0xec4899)
          .setTitle(`🖼️ #${art.id} — ${art.title}`)
          .setDescription(`Created by <@${art.author_id}> · **${art.size}×${art.size}** Pixel Art`)
          .setImage(`attachment://art-${art.id}.png`)
          .setFooter({ text: `❤️ ${art.likes} like(s)` })
          .setTimestamp(new Date(art.created_at));
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`art_like_${art.id}`).setLabel(`Like (${art.likes})`).setEmoji("❤️").setStyle(ButtonStyle.Success),
        );
        return message.reply({ embeds: [embed], files: [file], components: [row] });
      }

      const target = message.mentions.users.first();
      const rows = target
        ? ddb.prepare("SELECT * FROM art_gallery WHERE guild_id = ? AND author_id = ? ORDER BY id DESC LIMIT 10").all(message.guild.id, target.id)
        : ddb.prepare("SELECT * FROM art_gallery WHERE guild_id = ? ORDER BY likes DESC, id DESC LIMIT 10").all(message.guild.id);

      if (!rows.length) {
        return message.reply(`🖼️ No saved artworks yet! Create pixel art with \`${prefix}draw\` and click **💾 Save Art**!`);
      }

      const latest = rows[0];
      const png = renderGridToPng(JSON.parse(latest.grid_json), latest.size, { scale: latest.size <= 16 ? 20 : 14, showGrid: false });
      const file = new AttachmentBuilder(png, { name: "featured-art.png" });
      const list = rows
        .map((r) => `**#${r.id}** · **${r.title}** by <@${r.author_id}> *(❤️ ${r.likes})*`)
        .join("\n");
      const embed = new EmbedBuilder()
        .setColor(0xec4899)
        .setTitle(target ? `🖼️ ${target.username}'s Art Gallery` : `🖼️ ${message.guild.name} — Server Art Gallery`)
        .setDescription(`${list}\n\nView any artwork full-size: \`${prefix}gallery #<id>\``)
        .setImage("attachment://featured-art.png")
        .setFooter({ text: `Featured above: #${latest.id} — ${latest.title}` });
      return message.reply({ embeds: [embed], files: [file] });
    }

    // 5) %artlb — Top Server Artists Leaderboard
    if (cmd === "artlb") {
      const rows = ddb
        .prepare(
          `SELECT author_id, COUNT(*) AS artworks, COALESCE(SUM(likes), 0) AS total_likes
           FROM art_gallery WHERE guild_id = ?
           GROUP BY author_id ORDER BY total_likes DESC, artworks DESC LIMIT 10`,
        )
        .all(message.guild.id);
      if (!rows.length) {
        return message.reply(`🏆 No gallery artworks yet! Use \`${prefix}draw\` and save your masterpiece!`);
      }
      const medals = ["🥇", "🥈", "🥉"];
      const desc = rows
        .map((r, i) => `${medals[i] || `**#${i + 1}**`} <@${r.author_id}> — **${r.total_likes} ❤️** · ${r.artworks} artwork(s)`)
        .join("\n");
      const embed = new EmbedBuilder()
        .setColor(0xf59e0b)
        .setTitle(`🏆 ${message.guild.name} — Top Pixel Artists`)
        .setDescription(desc)
        .setTimestamp();
      return message.reply({ embeds: [embed] });
    }

    // 6) %artprompt — Random Creative Drawing Challenge
    if (cmd === "artprompt") {
      const embed = new EmbedBuilder()
        .setColor(0x14b8a6)
        .setTitle("💡 Creative Drawing Prompt")
        .setDescription(`### ${generateArtPrompt()}\n\nStart drawing right now with \`${prefix}draw\`!`)
        .setTimestamp();
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId("draw_new_prompt").setLabel("New Prompt").setEmoji("🎲").setStyle(ButtonStyle.Primary),
      );
      return message.reply({ embeds: [embed], components: [row] });
    }
  });

  // ── Interactive Studio, Place Modal, Gallery Likes & Prompt Interactions ─
  client.on(Events.InteractionCreate, async (interaction) => {
    try {
      // Studio Color Select
      if (interaction.isStringSelectMenu() && interaction.customId === "draw_color_select") {
        const sess = studioSessions.get(interaction.message.id);
        if (!sess) return interaction.reply({ content: `ℹ️ Studio session expired — run \`${prefix}draw\` for a new canvas!`, ephemeral: true });
        if (interaction.user.id !== sess.userId) {
          return interaction.reply({ content: `🎨 Only <@${sess.userId}> can control this canvas! Start yours with \`${prefix}draw\`.`, ephemeral: true });
        }
        sess.colorIdx = Math.max(0, Math.min(PALETTE.length - 1, parseInt(interaction.values[0], 10) || 0));
        return interaction.update(buildStudioPayload(sess));
      }

      // Studio Save Modal Submit
      if (interaction.isModalSubmit() && interaction.customId.startsWith("draw_save_modal_")) {
        const msgId = interaction.customId.replace("draw_save_modal_", "");
        const sess = studioSessions.get(msgId);
        if (!sess) return interaction.reply({ content: "ℹ️ Studio session expired.", ephemeral: true });
        const title = interaction.fields.getTextInputValue("art_title").trim() || "Untitled Pixel Art";
        const artId = saveArtwork(sess.guildId, sess.userId, title, sess.size, sess.grid);
        const png = renderGridToPng(sess.grid, sess.size, { scale: sess.size <= 16 ? 22 : 16, showGrid: false });
        const file = new AttachmentBuilder(png, { name: `art-${artId}.png` });
        const embed = new EmbedBuilder()
          .setColor(0xec4899)
          .setTitle(`🖼️ Saved to Gallery #${artId} — ${title}`)
          .setDescription(`Masterpiece by <@${sess.userId}>!`)
          .setImage(`attachment://art-${artId}.png`)
          .setFooter({ text: `❤️ 0 likes • View anytime with ${prefix}gallery #${artId}` })
          .setTimestamp();
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`art_like_${artId}`).setLabel("Like (0)").setEmoji("❤️").setStyle(ButtonStyle.Success),
        );
        return interaction.reply({ embeds: [embed], files: [file], components: [row] });
      }

      // r/place Paint Modal Submit
      if (interaction.isModalSubmit() && interaction.customId === "place_paint_submit") {
        const x = parseInt(interaction.fields.getTextInputValue("px_x").trim(), 10);
        const y = parseInt(interaction.fields.getTextInputValue("px_y").trim(), 10);
        const colorIdx = parsePaletteIndex(interaction.fields.getTextInputValue("px_color").trim());
        if (Number.isNaN(x) || Number.isNaN(y) || x < 0 || x >= 32 || y < 0 || y >= 32 || colorIdx === -1) {
          return interaction.reply({
            content: `❌ Invalid input! X & Y must be **0–31** and Color must be one of: ${PALETTE.map((p) => `\`${p.id}\``).join(", ")}`,
            ephemeral: true,
          });
        }
        const { size, grid } = getPlaceGrid(interaction.guildId);
        grid[y * size + x] = colorIdx;
        savePlaceGrid(interaction.guildId, grid, size);
        bumpPlacePixels(interaction.guildId, interaction.user.id, 1);
        return interaction.reply(
          buildPlacePayload(
            interaction.guildId,
            interaction.guild.name,
            `🖌️ ${interaction.user} painted **(${x}, ${y})** ${PALETTE[colorIdx].emoji} **${PALETTE[colorIdx].name}**!`,
          ),
        );
      }

      if (!interaction.isButton()) return;
      const id = interaction.customId;

      // Studio Controls
      if (
        ["draw_left", "draw_right", "draw_up", "draw_down", "draw_paint", "draw_fill", "draw_erase", "draw_undo", "draw_clear", "draw_save"].includes(
          id,
        )
      ) {
        const sess = studioSessions.get(interaction.message.id);
        if (!sess) return interaction.reply({ content: `ℹ️ Studio session expired — run \`${prefix}draw\`!`, ephemeral: true });
        if (interaction.user.id !== sess.userId) {
          return interaction.reply({ content: `🎨 Only <@${sess.userId}> can control this canvas! Run \`${prefix}draw\` for your own.`, ephemeral: true });
        }

        if (id === "draw_save") {
          const modal = new ModalBuilder()
            .setCustomId(`draw_save_modal_${interaction.message.id}`)
            .setTitle("💾 Save Pixel Art to Server Gallery");
          const titleInput = new TextInputBuilder()
            .setCustomId("art_title")
            .setLabel("Artwork Title")
            .setPlaceholder("e.g. Neon Sunset, Pixel Dragon...")
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(80);
          modal.addComponents(new ActionRowBuilder().addComponents(titleInput));
          return interaction.showModal(modal);
        }

        if (id === "draw_left") sess.cx = (sess.cx - 1 + sess.size) % sess.size;
        else if (id === "draw_right") sess.cx = (sess.cx + 1) % sess.size;
        else if (id === "draw_up") sess.cy = (sess.cy - 1 + sess.size) % sess.size;
        else if (id === "draw_down") sess.cy = (sess.cy + 1) % sess.size;
        else if (id === "draw_paint") {
          sess.history.push([...sess.grid]);
          if (sess.history.length > 25) sess.history.shift();
          sess.grid[sess.cy * sess.size + sess.cx] = sess.colorIdx;
        } else if (id === "draw_erase") {
          sess.history.push([...sess.grid]);
          if (sess.history.length > 25) sess.history.shift();
          sess.grid[sess.cy * sess.size + sess.cx] = 0;
        } else if (id === "draw_fill") {
          const snap = [...sess.grid];
          if (floodFillGrid(sess.grid, sess.size, sess.cx, sess.cy, sess.colorIdx)) {
            sess.history.push(snap);
            if (sess.history.length > 25) sess.history.shift();
          }
        } else if (id === "draw_undo") {
          if (sess.history.length) sess.grid = sess.history.pop();
        } else if (id === "draw_clear") {
          sess.history.push([...sess.grid]);
          if (sess.history.length > 25) sess.history.shift();
          sess.grid.fill(0);
        }

        return interaction.update(buildStudioPayload(sess));
      }

      // r/place buttons
      if (id === "place_paint_modal") {
        const modal = new ModalBuilder().setCustomId("place_paint_submit").setTitle("🖌️ Paint on Server r/place (32×32)");
        const xIn = new TextInputBuilder().setCustomId("px_x").setLabel("X Coordinate (0 to 31)").setPlaceholder("e.g. 15").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(2);
        const yIn = new TextInputBuilder().setCustomId("px_y").setLabel("Y Coordinate (0 to 31)").setPlaceholder("e.g. 12").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(2);
        const cIn = new TextInputBuilder().setCustomId("px_color").setLabel("Color Name (red, blue, pink, gold, black...)").setPlaceholder("pink").setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(16);
        modal.addComponents(
          new ActionRowBuilder().addComponents(xIn),
          new ActionRowBuilder().addComponents(yIn),
          new ActionRowBuilder().addComponents(cIn),
        );
        return interaction.showModal(modal);
      }

      if (id === "place_refresh") {
        return interaction.update(buildPlacePayload(interaction.guildId, interaction.guild.name, `🔄 Refreshed by ${interaction.user}`));
      }

      // Gallery Like Button
      if (id.startsWith("art_like_")) {
        const artId = parseInt(id.replace("art_like_", ""), 10);
        const art = ddb.prepare("SELECT * FROM art_gallery WHERE id = ?").get(artId);
        if (!art) return interaction.reply({ content: "ℹ️ Artwork not found.", ephemeral: true });
        const exists = ddb.prepare("SELECT 1 FROM art_likes WHERE art_id = ? AND user_id = ?").get(artId, interaction.user.id);
        if (exists) {
          ddb.prepare("DELETE FROM art_likes WHERE art_id = ? AND user_id = ?").run(artId, interaction.user.id);
        } else {
          ddb.prepare("INSERT INTO art_likes (art_id, user_id) VALUES (?, ?)").run(artId, interaction.user.id);
        }
        const total = ddb.prepare("SELECT COUNT(*) AS n FROM art_likes WHERE art_id = ?").get(artId).n;
        ddb.prepare("UPDATE art_gallery SET likes = ? WHERE id = ?").run(total, artId);
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`art_like_${artId}`).setLabel(`Like (${total})`).setEmoji("❤️").setStyle(ButtonStyle.Success),
        );
        return interaction.update({ components: [row] });
      }

      // New Art Prompt button
      if (id === "draw_new_prompt") {
        const embed = new EmbedBuilder()
          .setColor(0x14b8a6)
          .setTitle("💡 Creative Drawing Prompt")
          .setDescription(`### ${generateArtPrompt()}\n\nStart drawing right now with \`${prefix}draw\`!`)
          .setTimestamp();
        return interaction.update({ embeds: [embed] });
      }
    } catch (err) {
      console.error("[DrawingBot] Interaction error:", err.message);
    }
  });

  function shutdown() {
    try {
      ddb.close();
    } catch { }
  }

  return {
    db: ddb,
    PALETTE,
    renderGridToPng,
    renderVectorScript,
    floodFillGrid,
    getPlaceGrid,
    savePlaceGrid,
    saveArtwork,
    generateArtPrompt,
    shutdown,
  };
}

module.exports = {
  initDrawingModule,
  PALETTE,
  renderGridToPng,
  renderVectorScript,
  floodFillGrid,
  parseColorRgb,
  generateArtPrompt,
};

// ============================================================================
// STANDALONE RUNNER (`node modules/drawing.js`)
// ============================================================================
if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const { Client, GatewayIntentBits } = require("discord.js");
  const token = process.env.DRAW_BOT_TOKEN || process.env.DISCORD_TOKEN;
  if (!token) {
    console.error("❌ Set DISCORD_TOKEN or DRAW_BOT_TOKEN in .env to run Drawing Bot standalone.");
    process.exit(1);
  }
  const client = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
    ],
  });
  const mod = initDrawingModule({ client, prefix: process.env.PREFIX || "%" });
  client.once(Events.ClientReady, (c) => {
    console.log(`🎨 Standalone Drawing Bot online as ${c.user.tag} (${c.guilds.cache.size} servers)`);
  });
  process.on("SIGINT", () => {
    mod.shutdown();
    process.exit(0);
  });
  client.login(token);
}
