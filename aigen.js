require("dotenv").config();

const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const { promisify } = require("util");
const { GoogleGenAI } = require("@google/genai");
const perms = require("./modules/permissions");
const channelRouter = require("./modules/channelRouter");
const {
  Client,
  GatewayIntentBits,
  Partials,
  EmbedBuilder,
  AttachmentBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  SlashCommandBuilder,
  REST,
  Routes,
  PermissionsBitField,
  MessageFlags,
  Events,
} = require("discord.js");

const execFileAsync = promisify(execFile);

// ============================================================================
// CONFIGURATION
// ============================================================================

const PREFIX = "%";
const BOT_TOKEN = process.env.DISCORD_TOKEN || process.env.DISCORD_TOKEN1;
const CLIENT_ID = process.env.CLIENT_ID1 || process.env.CLIENT_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY || "";
const HF_TOKEN = process.env.HF_TOKEN || "";
const POLLINATIONS_API_KEY = process.env.POLLINATIONS_API_KEY || "";

// Native Gemini Developer API image models (use generateContent, NOT Vertex-only generateImages)
const GEMINI_IMAGE_MODELS = [
  process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image",
  "gemini-2.5-flash-image",
  "gemini-3-pro-image",
];
const HF_IMAGE_MODEL =
  process.env.HF_IMAGE_MODEL || "black-forest-labs/FLUX.1-schnell";
const VEO_MODEL = process.env.VEO_MODEL || "veo-3.0-generate-001";
const VEO_FALLBACK_MODEL = "veo-2.0-generate-001";

const IMAGE_COOLDOWN_MS = 12 * 1000;
const VIDEO_COOLDOWN_MS = 45 * 1000;
const MAX_VIDEO_POLL_MS = 6 * 60 * 1000;
const DISCORD_MAX_UPLOAD_BYTES = 24.5 * 1024 * 1024;
const CONFIG_FILE = path.join(__dirname, "aigen-config.json");

const DEFAULT_OWNER_IDS = ["693808757112569877", "644230438746980355"];
let ownerIDs = [...DEFAULT_OWNER_IDS];
try {
  const cfg = require("./config.js");
  if (Array.isArray(cfg.ownerIDs)) {
    ownerIDs = Array.from(new Set([...DEFAULT_OWNER_IDS, ...cfg.ownerIDs.map(String)]));
  }
} catch {
  ownerIDs = [...DEFAULT_OWNER_IDS];
}
if (process.env.BOT_OWNER_IDS) {
  for (const id of process.env.BOT_OWNER_IDS.split(",")) {
    const clean = id.trim();
    if (clean && !ownerIDs.includes(clean)) ownerIDs.push(clean);
  }
}

if (!BOT_TOKEN) {
  console.error("❌ DISCORD_TOKEN (or DISCORD_TOKEN1) is missing from .env");
  process.exit(1);
}

const ai = GEMINI_API_KEY ? new GoogleGenAI({ apiKey: GEMINI_API_KEY }) : null;

const ASPECT_DIMS = {
  "1:1": { w: 1024, h: 1024 },
  "16:9": { w: 1280, h: 720 },
  "9:16": { w: 720, h: 1280 },
  "4:3": { w: 1024, h: 768 },
  "3:4": { w: 768, h: 1024 },
};

const STYLE_PRESETS = {
  none: "",
  anime:
    ", vibrant high-detail anime illustration, neon midnight crimson and electric cyan rim lighting, studio quality",
  cinematic:
    ", ultra-realistic 8k cinematic photography, dramatic lighting, shallow depth of field, film grain",
  cyberpunk:
    ", futuristic cyberpunk 3D render, volumetric neon rain reflections, Unreal Engine 5, ray tracing",
  digital:
    ", polished digital concept art, painterly brushwork, rich atmosphere, artstation trending",
  pixel:
    ", crisp retro 16-bit pixel art sprite scene, vibrant palette, clean outlines",
  logo:
    ", sleek modern esports vector logo, clean dark background, symmetrical sharp edges, glowing accent",
};

// ============================================================================
// PER-SERVER CONFIG (ENABLE / DISABLE / ACCESS MODE)
// ============================================================================

function loadServerConfigs() {
  try {
    if (!fs.existsSync(CONFIG_FILE)) {
      fs.writeFileSync(CONFIG_FILE, JSON.stringify({}, null, 2));
      return {};
    }
    return JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")) || {};
  } catch {
    return {};
  }
}

const serverConfigs = loadServerConfigs();

function getGuildSettings(guildId) {
  if (!serverConfigs[guildId]) {
    serverConfigs[guildId] = {
      enabled: true,
      mode: "public",
    };
  }
  return serverConfigs[guildId];
}

function saveServerConfigs() {
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(serverConfigs, null, 2));
  } catch (err) {
    console.error("❌ Failed to save aigen-config.json:", err.message);
  }
}

function isAdminOrOwner(member, userId) {
  return perms.isAdmin(member, userId);
}

function canUseGenerator(guildId, member, userId) {
  if (!guildId) return { ok: true };
  const settings = getGuildSettings(guildId);
  if (!settings.enabled) return { ok: false, reason: "disabled" };
  if (settings.mode === "public") return { ok: true };
  if (isAdminOrOwner(member, userId)) return { ok: true };
  return { ok: false, reason: "admin_only" };
}

// ============================================================================
// COOLDOWNS & REGENERATE CACHE
// ============================================================================

const cooldowns = new Map();
const activeJobs = new Set();
const promptCache = new Map();

function checkCooldown(type, userId, durationMs) {
  if (ownerIDs.includes(userId)) return 0;
  const key = `${type}:${userId}`;
  const exp = cooldowns.get(key) || 0;
  const remaining = exp - Date.now();
  if (remaining > 0) return Math.ceil(remaining / 1000);
  cooldowns.set(key, Date.now() + durationMs);
  return 0;
}

function cachePrompt(payload) {
  const id = crypto.randomBytes(4).toString("hex");
  promptCache.set(id, payload);
  if (promptCache.size > 200) {
    const firstKey = promptCache.keys().next().value;
    promptCache.delete(firstKey);
  }
  return id;
}

// ============================================================================
// MULTI-PROVIDER IMAGE ENGINE (GEMINI NATIVE + HUGGING FACE + POLLINATIONS)
// ============================================================================

async function generateOneImageViaGemini(finalPrompt, aspectRatio) {
  if (!ai) throw new Error("GEMINI_API_KEY not configured");

  let lastErr = null;
  for (const model of GEMINI_IMAGE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: finalPrompt,
        config: {
          responseModalities: ["IMAGE"],
          imageConfig: { aspectRatio },
        },
      });

      const parts = response.candidates?.[0]?.content?.parts || [];
      const imgPart = parts.find((p) => p.inlineData?.data);
      if (imgPart?.inlineData?.data) {
        const mime = imgPart.inlineData.mimeType || "image/png";
        const ext = mime.includes("jpeg") ? "jpg" : mime.includes("webp") ? "webp" : "png";
        return {
          buffer: Buffer.from(imgPart.inlineData.data, "base64"),
          ext,
          provider: `Gemini (${model})`,
        };
      }
      lastErr = new Error(`${model} returned no image bytes (filtered).`);
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Gemini image generation failed");
}

async function generateOneImageViaHuggingFace(finalPrompt, aspectRatio) {
  if (!HF_TOKEN) throw new Error("HF_TOKEN not set");
  const { w, h } = ASPECT_DIMS[aspectRatio] || ASPECT_DIMS["1:1"];

  const res = await fetch(
    `https://router.huggingface.co/hf-inference/models/${HF_IMAGE_MODEL}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${HF_TOKEN}`,
        "Content-Type": "application/json",
        Accept: "image/png",
      },
      body: JSON.stringify({
        inputs: finalPrompt,
        parameters: {
          width: w,
          height: h,
          num_inference_steps: 4,
        },
      }),
      signal: AbortSignal.timeout(60000),
    },
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`HuggingFace HTTP ${res.status}: ${errText.slice(0, 120)}`);
  }

  const ct = (res.headers.get("content-type") || "image/png").toLowerCase();
  const ext = ct.includes("jpeg") ? "jpg" : ct.includes("webp") ? "webp" : "png";
  const buffer = Buffer.from(await res.arrayBuffer());
  return { buffer, ext, provider: `HuggingFace (${HF_IMAGE_MODEL})` };
}

async function generateOneImageViaPollinations(finalPrompt, aspectRatio) {
  if (!POLLINATIONS_API_KEY) throw new Error("POLLINATIONS_API_KEY not set");
  const { w, h } = ASPECT_DIMS[aspectRatio] || ASPECT_DIMS["1:1"];
  const seed = Math.floor(Math.random() * 1_000_000_000);
  const url =
    `https://gen.pollinations.ai/image/${encodeURIComponent(finalPrompt)}` +
    `?model=flux&width=${w}&height=${h}&seed=${seed}&nologo=true`;

  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${POLLINATIONS_API_KEY}` },
    signal: AbortSignal.timeout(60000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Pollinations HTTP ${res.status}: ${errText.slice(0, 120)}`);
  }

  const ct = (res.headers.get("content-type") || "image/jpeg").toLowerCase();
  const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
  const buffer = Buffer.from(await res.arrayBuffer());
  return { buffer, ext, provider: "Pollinations (Flux)" };
}

const GRADIO_IMAGE_SPACES = [
  {
    name: "SD 3.5 Large Turbo",
    base: "https://stabilityai-stable-diffusion-3-5-large-turbo.hf.space",
    endpoint: "/infer",
    buildData: (prompt, w, h) => [prompt, "", 0, true, w, h, 0, 4],
  },
  {
    name: "SD 3.5 Large",
    base: "https://stabilityai-stable-diffusion-3-5-large.hf.space",
    endpoint: "/infer",
    buildData: (prompt, w, h) => [prompt, "", 0, true, w, h, 4.5, 28],
  },
];

async function generateOneImageViaGradioSpace(finalPrompt, aspectRatio) {
  const { w, h } = ASPECT_DIMS[aspectRatio] || ASPECT_DIMS["1:1"];
  // Clamp to multiples of 64 within 512..1024 for SD 3.5 Turbo speed & compatibility
  const safeW = Math.min(1024, Math.max(512, Math.round(w / 64) * 64));
  const safeH = Math.min(1024, Math.max(512, Math.round(h / 64) * 64));

  let lastErr = null;
  for (const space of GRADIO_IMAGE_SPACES) {
    try {
      const submitRes = await fetch(
        `${space.base}/gradio_api/call${space.endpoint}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            data: space.buildData(finalPrompt, safeW, safeH),
          }),
          signal: AbortSignal.timeout(15000),
        },
      );
      if (!submitRes.ok) {
        throw new Error(`${space.name} submit HTTP ${submitRes.status}`);
      }
      const { event_id: eventId } = await submitRes.json();
      if (!eventId) {
        throw new Error(`${space.name} returned no event_id`);
      }

      const sseRes = await fetch(
        `${space.base}/gradio_api/call${space.endpoint}/${eventId}`,
        { signal: AbortSignal.timeout(75000) },
      );
      if (!sseRes.ok) {
        throw new Error(`${space.name} SSE HTTP ${sseRes.status}`);
      }
      const sseText = await sseRes.text();

      // Parse Gradio SSE "event: complete\ndata: [...]"
      const dataLines = sseText
        .split(/\r?\n/)
        .filter((line) => line.startsWith("data:"))
        .map((line) => line.slice(5).trim());

      let imageUrl = null;
      for (let i = dataLines.length - 1; i >= 0; i--) {
        if (!dataLines[i] || dataLines[i] === "null") continue;
        try {
          const parsed = JSON.parse(dataLines[i]);
          const first = Array.isArray(parsed) ? parsed[0] : parsed;
          if (typeof first === "string" && first.startsWith("http")) {
            imageUrl = first;
            break;
          }
          if (first?.url) {
            imageUrl = first.url;
            break;
          }
          if (first?.path) {
            imageUrl = `${space.base}/gradio_api/file=${first.path}`;
            break;
          }
        } catch {
          // skip non-JSON heartbeat lines
        }
      }

      if (!imageUrl) {
        throw new Error(`${space.name} did not return an image URL`);
      }

      const imgRes = await fetch(imageUrl, {
        signal: AbortSignal.timeout(30000),
      });
      if (!imgRes.ok) {
        throw new Error(`${space.name} file download HTTP ${imgRes.status}`);
      }
      const ct = (imgRes.headers.get("content-type") || "image/webp").toLowerCase();
      const ext = ct.includes("png")
        ? "png"
        : ct.includes("jpeg") || ct.includes("jpg")
          ? "jpg"
          : "webp";
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      if (buffer.length < 1000) {
        throw new Error(`${space.name} returned empty image buffer`);
      }

      return { buffer, ext, provider: space.name };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Public Gradio image spaces are currently busy");
}

async function generateOneImageViaPollinationsFree(finalPrompt, aspectRatio) {
  const { w, h } = ASPECT_DIMS[aspectRatio] || ASPECT_DIMS["1:1"];
  const models = ["flux", "turbo"];
  let lastErr = null;
  for (const model of models) {
    try {
      const seed = Math.floor(Math.random() * 1_000_000_000);
      const url =
        `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}` +
        `?model=${model}&width=${w}&height=${h}&seed=${seed}&nologo=true`;
      const res = await fetch(url, {
        headers: { "User-Agent": "BattamizAIGenBot/2.0" },
        signal: AbortSignal.timeout(45000),
      });
      if (!res.ok) throw new Error(`Pollinations(${model}) HTTP ${res.status}`);
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (!ct.startsWith("image/")) throw new Error(`Pollinations(${model}) non-image response`);
      const ext = ct.includes("png") ? "png" : ct.includes("webp") ? "webp" : "jpg";
      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length < 4000) throw new Error(`Pollinations(${model}) empty image`);
      return { buffer, ext, provider: `Pollinations AI (${model})` };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error("Free Pollinations image generation failed");
}

async function generateSingleImageBestProvider(finalPrompt, aspectRatio) {
  const attempts = [];

  // 1. Explicit API keys if user configured them
  if (HF_TOKEN) {
    attempts.push(() => generateOneImageViaHuggingFace(finalPrompt, aspectRatio));
  }
  if (POLLINATIONS_API_KEY) {
    attempts.push(() => generateOneImageViaPollinations(finalPrompt, aspectRatio));
  }
  // 2. Fast Zero-Key Pollinations Flux/Turbo (verified live, 2–5s generation!)
  attempts.push(() => generateOneImageViaPollinationsFree(finalPrompt, aspectRatio));
  // 3. Gemini Native Image fallback (works if GEMINI_API_KEY has image quota)
  if (ai) {
    attempts.push(() => generateOneImageViaGemini(finalPrompt, aspectRatio));
  }
  // 4. Public Gradio SD 3.5 fallback
  attempts.push(() => generateOneImageViaGradioSpace(finalPrompt, aspectRatio));

  const errors = [];
  for (const fn of attempts) {
    try {
      return await fn();
    } catch (err) {
      errors.push(err.message || String(err));
    }
  }

  throw new Error(errors.join(" | ").slice(0, 320) || "Image generation failed.");
}

async function generateImagesWithAI(
  prompt,
  aspectRatio = "1:1",
  count = 1,
  style = "none",
) {
  const finalPrompt = `${prompt}${STYLE_PRESETS[style] || ""}`.trim();
  const safeCount = Math.min(Math.max(Number(count) || 1, 1), 2);

  const tasks = Array.from({ length: safeCount }, (_, idx) =>
    generateSingleImageBestProvider(finalPrompt, aspectRatio).then((res) => ({
      buffer: res.buffer,
      name: `ai_image_${Date.now()}_${idx + 1}.${res.ext}`,
      provider: res.provider,
    })),
  );

  const images = await Promise.all(tasks);
  return { images, finalPrompt, provider: images[0].provider };
}

// ============================================================================
// MULTI-PROVIDER VIDEO ENGINE (VEO + POLLINATIONS + LOCAL FFMPEG SYNTHESIS)
// ============================================================================

async function fetchImageBuffer(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Failed to download reference image (HTTP ${res.status})`);
  const mimeType = (res.headers.get("content-type") || "image/png").split(";")[0];
  const buffer = Buffer.from(await res.arrayBuffer());
  return { buffer, mimeType };
}

async function tryGenerateVideoViaVeo(prompt, aspectRatio, refImg, onProgress) {
  if (!ai) throw new Error("GEMINI_API_KEY not set");

  const payload = {
    model: VEO_MODEL,
    prompt,
    config: { aspectRatio },
  };
  if (refImg) {
    payload.image = {
      imageBytes: refImg.buffer.toString("base64"),
      mimeType: refImg.mimeType,
    };
  }

  let operation;
  let usedModel = VEO_MODEL;
  try {
    operation = await ai.models.generateVideos(payload);
  } catch (err) {
    if (VEO_MODEL !== VEO_FALLBACK_MODEL) {
      usedModel = VEO_FALLBACK_MODEL;
      operation = await ai.models.generateVideos({
        ...payload,
        model: VEO_FALLBACK_MODEL,
      });
    } else {
      throw err;
    }
  }

  const startedAt = Date.now();
  while (!operation.done) {
    const elapsedSec = Math.floor((Date.now() - startedAt) / 1000);
    if (Date.now() - startedAt > MAX_VIDEO_POLL_MS) {
      throw new Error("Veo timed out after 6 minutes.");
    }
    if (onProgress) await onProgress(elapsedSec, usedModel);
    await new Promise((r) => setTimeout(r, 10000));
    operation = await ai.operations.getVideosOperation({ operation });
  }

  const videoFile = operation.response?.generatedVideos?.[0]?.video;
  if (!videoFile) throw new Error("Veo finished with no video file.");

  const tmpPath = path.join(os.tmpdir(), `battamiz_veo_${Date.now()}.mp4`);
  await ai.files.download({ file: videoFile, downloadPath: tmpPath });
  return {
    filePath: tmpPath,
    fileSize: fs.statSync(tmpPath).size,
    model: `Google Veo (${usedModel})`,
  };
}

async function synthesizeCinematicVideoWithFFmpeg(
  frames,
  aspectRatio = "16:9",
) {
  const isVertical = aspectRatio === "9:16";
  const W = isVertical ? 720 : 1280;
  const H = isVertical ? 1280 : 720;
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "battamiz_vid_"));
  const outPath = path.join(os.tmpdir(), `battamiz_ai_vid_${Date.now()}.mp4`);

  try {
    const clipPaths = [];
    for (let i = 0; i < frames.length; i++) {
      const imgPath = path.join(tmpDir, `frame_${i}.${frames[i].ext || "png"}`);
      const clipPath = path.join(tmpDir, `clip_${i}.mp4`);
      fs.writeFileSync(imgPath, frames[i].buffer);

      // Smooth Ken Burns cinematic zoom/pan per frame (3s each @ 30fps)
      const zoomExpr =
        i % 2 === 0
          ? "min(zoom+0.0018,1.18)"
          : "if(lte(zoom,1.0),1.18,max(1.0,zoom-0.0018))";
      const vf =
        `scale=${W * 2}:${H * 2}:force_original_aspect_ratio=increase,` +
        `crop=${W * 2}:${H * 2},` +
        `zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=90:s=${W}x${H}:fps=30,` +
        `format=yuv420p`;

      await execFileAsync(
        "ffmpeg",
        [
          "-y",
          "-loop",
          "1",
          "-i",
          imgPath,
          "-vf",
          vf,
          "-t",
          "3",
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-preset",
          "veryfast",
          clipPath,
        ],
        { timeout: 60000 },
      );
      clipPaths.push(clipPath);
    }

    if (clipPaths.length === 1) {
      fs.copyFileSync(clipPaths[0], outPath);
    } else {
      // Concatenate clips with smooth crossfades
      const listPath = path.join(tmpDir, "list.txt");
      fs.writeFileSync(
        listPath,
        clipPaths.map((p) => `file '${p.replace(/\\/g, "/")}'`).join("\n"),
      );
      await execFileAsync(
        "ffmpeg",
        [
          "-y",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          listPath,
          "-c:v",
          "libx264",
          "-pix_fmt",
          "yuv420p",
          "-movflags",
          "+faststart",
          outPath,
        ],
        { timeout: 60000 },
      );
    }

    return {
      filePath: outPath,
      fileSize: fs.statSync(outPath).size,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

async function generateVideoWithAI(
  prompt,
  aspectRatio = "16:9",
  refImg = null,
  onProgress = null,
) {
  // 1. Try native Google Veo first if GEMINI_API_KEY is available
  try {
    return await tryGenerateVideoViaVeo(prompt, aspectRatio, refImg, onProgress);
  } catch (veoErr) {
    console.warn("ℹ️ Veo unavailable, falling back to FFmpeg AI Cinema:", veoErr.message?.slice(0, 120));
  }

  // 2. If user attached a reference image, animate it directly into a smooth cinematic MP4 via FFmpeg!
  if (refImg) {
    if (onProgress) await onProgress(2, "FFmpeg Image-to-Video Motion");
    const ext = refImg.mimeType.includes("jpeg") ? "jpg" : "png";
    const video = await synthesizeCinematicVideoWithFFmpeg(
      [{ buffer: refImg.buffer, ext }],
      aspectRatio,
    );
    return { ...video, model: "FFmpeg Cinematic Motion (Image-to-Video)" };
  }

  // 3. Otherwise generate 3 AI storyboard frames & stitch into a real MP4 via FFmpeg!
  if (onProgress) await onProgress(3, "AI Storyboard + FFmpeg MP4");
  const shotPrompts = [
    `${prompt}, opening wide establishing cinematic shot, ultra detailed`,
    `${prompt}, dynamic mid-action cinematic camera movement, dramatic lighting`,
    `${prompt}, dramatic close-up finale shot, cinematic glow`,
  ];

  const frames = [];
  for (let i = 0; i < shotPrompts.length; i++) {
    if (onProgress) {
      await onProgress(5 + i * 5, `Rendering AI Scene ${i + 1}/3 + FFmpeg`);
    }
    const img = await generateSingleImageBestProvider(shotPrompts[i], aspectRatio);
    frames.push(img);
  }

  const video = await synthesizeCinematicVideoWithFFmpeg(frames, aspectRatio);
  return { ...video, model: `${frames[0].provider} + FFmpeg MP4` };
}

// ============================================================================
// SLASH COMMAND DEFINITIONS
// ============================================================================

const slashCommands = [
  new SlashCommandBuilder()
    .setName("imagine")
    .setDescription("Generate high-resolution AI images")
    .setDMPermission(true)
    .addStringOption((o) =>
      o
        .setName("prompt")
        .setDescription("Describe the image you want to generate")
        .setRequired(true),
    )
    .addStringOption((o) =>
      o
        .setName("aspect")
        .setDescription("Image aspect ratio")
        .addChoices(
          { name: "1:1 (Square)", value: "1:1" },
          { name: "16:9 (Widescreen)", value: "16:9" },
          { name: "9:16 (Portrait / Reels)", value: "9:16" },
          { name: "4:3 (Classic)", value: "4:3" },
          { name: "3:4 (Poster)", value: "3:4" },
        ),
    )
    .addStringOption((o) =>
      o
        .setName("style")
        .setDescription("Optional visual style preset")
        .addChoices(
          { name: "Default (Raw Prompt)", value: "none" },
          { name: "Anime / Midnight Neon", value: "anime" },
          { name: "Cinematic Photorealistic", value: "cinematic" },
          { name: "Cyberpunk 3D Render", value: "cyberpunk" },
          { name: "Digital Concept Art", value: "digital" },
          { name: "Retro Pixel Art", value: "pixel" },
          { name: "Esports / Brand Logo", value: "logo" },
        ),
    )
    .addIntegerOption((o) =>
      o
        .setName("count")
        .setDescription("Number of images (1 or 2)")
        .setMinValue(1)
        .setMaxValue(2),
    ),

  new SlashCommandBuilder()
    .setName("animate")
    .setDescription("Generate AI videos from text or an image")
    .setDMPermission(true)
    .addStringOption((o) =>
      o
        .setName("prompt")
        .setDescription("Describe the video scene, camera motion, and action")
        .setRequired(true),
    )
    .addStringOption((o) =>
      o
        .setName("aspect")
        .setDescription("Video aspect ratio")
        .addChoices(
          { name: "16:9 (Landscape)", value: "16:9" },
          { name: "9:16 (Vertical / Shorts)", value: "9:16" },
        ),
    )
    .addAttachmentOption((o) =>
      o
        .setName("image")
        .setDescription("Optional reference image to animate (Image-to-Video)")
        .setRequired(false),
    ),
].map((c) => c.toJSON());

// ============================================================================
// DISCORD CLIENT
// ============================================================================

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent,
  ],
  partials: [Partials.Channel, Partials.Message],
});

client.once(Events.ClientReady, async (c) => {
  const providers = [
    HF_TOKEN ? `HuggingFace (${HF_IMAGE_MODEL})` : null,
    "Pollinations AI (Flux / Turbo — Free Zero-Key)",
    ai ? `Gemini (${GEMINI_IMAGE_MODELS[0]})` : null,
  ].filter(Boolean);

  console.log(`🎨 AI Image & Video Bot online as ${c.user.tag}`);
  console.log(`🤖 Active Providers: ${providers.join(" → ") || "NONE"}`);

  if (CLIENT_ID) {
    try {
      const rest = new REST({ version: "10" }).setToken(BOT_TOKEN);
      for (const cmd of slashCommands) {
        await rest.post(Routes.applicationCommands(CLIENT_ID), { body: cmd });
      }
      console.log("✅ Registered /imagine and /animate slash commands!");
    } catch (err) {
      console.error("⚠️ Could not register slash commands:", err.message);
    }
  }
});

// ============================================================================
// SHARED EXECUTION HELPERS
// ============================================================================

async function runImageGeneration({
  user,
  prompt,
  aspect = "1:1",
  style = "none",
  count = 1,
  replyFn,
}) {
  const jobKey = `img:${user.id}`;
  if (activeJobs.has(jobKey)) {
    return replyFn({
      content: "⏳ You already have an image generating — please wait a few seconds!",
    });
  }

  const waitSec = checkCooldown("img", user.id, IMAGE_COOLDOWN_MS);
  if (waitSec > 0) {
    return replyFn({
      content: `⏳ Please wait **${waitSec}s** before generating another image.`,
    });
  }

  activeJobs.add(jobKey);
  try {
    const { images, provider } = await generateImagesWithAI(
      prompt,
      aspect,
      count,
      style,
    );
    const files = images.map(
      (img) => new AttachmentBuilder(img.buffer, { name: img.name }),
    );

    const cacheId = cachePrompt({ prompt, style, aspect, count, userId: user.id });
    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`aigen_reroll_${cacheId}`)
        .setLabel("Regenerate")
        .setEmoji("🔄")
        .setStyle(ButtonStyle.Secondary),
    );

    const embed = new EmbedBuilder()
      .setColor(0xa855f7)
      .setTitle("🎨 Midnight × Ino × Hinata × Elsa · AI Image")
      .setDescription(`❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️\n**Prompt:** ${prompt.slice(0, 1000)}`)
      .addFields(
        { name: "📐 Aspect", value: `\`${aspect}\``, inline: true },
        { name: "✨ Style", value: `\`${style}\``, inline: true },
        { name: "🤖 Engine", value: `\`${provider}\``, inline: true },
      )
      .setImage(`attachment://${images[0].name}`)
      .setFooter({
        text: `Requested by ${user.tag} · Midnight × Ino × Hinata × Elsa`,
        iconURL: user.displayAvatarURL({ size: 64 }),
      })
      .setTimestamp();

    await replyFn({ embeds: [embed], files, components: [row] });
  } catch (err) {
    console.error("❌ Image generation error:", err);
    await replyFn({
      content: `❌ Image generation failed: ${err.message?.slice(0, 450) || "Unknown error"}`,
    });
  } finally {
    activeJobs.delete(jobKey);
  }
}

async function runVideoGeneration({
  user,
  prompt,
  aspect = "16:9",
  referenceAttachment = null,
  updateStatusFn,
  finishFn,
}) {
  const jobKey = `vid:${user.id}`;
  if (activeJobs.has(jobKey)) {
    return finishFn({
      content: "⏳ You already have a video rendering — please wait for it to finish!",
    });
  }

  const waitSec = checkCooldown("vid", user.id, VIDEO_COOLDOWN_MS);
  if (waitSec > 0) {
    return finishFn({
      content: `⏳ Please wait **${waitSec}s** before generating another video.`,
    });
  }

  activeJobs.add(jobKey);
  let tempFilePath = null;

  try {
    let refImg = null;
    if (referenceAttachment?.url) {
      refImg = await fetchImageBuffer(referenceAttachment.url);
    }

    const result = await generateVideoWithAI(
      prompt,
      aspect,
      refImg,
      async (elapsedSec, stageLabel) => {
        if (typeof updateStatusFn === "function") {
          await updateStatusFn(
            `🎬 Generating AI video (**${stageLabel}** · **${elapsedSec}s** elapsed)\n> **Prompt:** ${prompt.slice(0, 180)}`,
          ).catch(() => {});
        }
      },
    );

    tempFilePath = result.filePath;

    if (result.fileSize > DISCORD_MAX_UPLOAD_BYTES) {
      return finishFn({
        content: `⚠️ Video generated (${(result.fileSize / 1024 / 1024).toFixed(1)} MB), which exceeds Discord's 25 MB upload limit.`,
      });
    }

    const attachment = new AttachmentBuilder(tempFilePath, {
      name: `ai_video_${Date.now()}.mp4`,
    });

    const embed = new EmbedBuilder()
      .setColor(0x38bdf8)
      .setTitle("🎬 Midnight × Ino × Hinata × Elsa · AI Video")
      .setDescription(`❄️💜━━━━━━━━🔴━━━━━━━━🔵❄️\n**Prompt:** ${prompt.slice(0, 1000)}`)
      .addFields(
        { name: "📐 Aspect", value: `\`${aspect}\``, inline: true },
        {
          name: "🖼️ Mode",
          value: refImg ? "Image-to-Video" : "Text-to-Video",
          inline: true,
        },
        { name: "🤖 Engine", value: `\`${result.model}\``, inline: true },
      )
      .setFooter({
        text: `Requested by ${user.tag} · Midnight × Ino × Hinata × Elsa`,
        iconURL: user.displayAvatarURL({ size: 64 }),
      })
      .setTimestamp();

    await finishFn({ content: null, embeds: [embed], files: [attachment] });
  } catch (err) {
    console.error("❌ Video generation error:", err);
    await finishFn({
      content: `❌ Video generation failed: ${err.message?.slice(0, 450) || "Unknown error"}`,
      embeds: [],
    });
  } finally {
    activeJobs.delete(jobKey);
    if (tempFilePath && fs.existsSync(tempFilePath)) {
      fs.unlink(tempFilePath, () => {});
    }
  }
}

// ============================================================================
// INTERACTIONS (/imagine, /animate, Regenerate button)
// ============================================================================

client.on(Events.InteractionCreate, async (interaction) => {
  if (interaction.isButton() && interaction.customId.startsWith("aigen_reroll_")) {
    const cacheId = interaction.customId.replace("aigen_reroll_", "");
    const saved = promptCache.get(cacheId);
    if (!saved) {
      return interaction.reply({
        content: "⚠️ That prompt expired from cache — run `/imagine` again.",
        flags: MessageFlags.Ephemeral,
      });
    }

    const access = canUseGenerator(
      interaction.guildId,
      interaction.member,
      interaction.user.id,
    );
    if (!access.ok) {
      return interaction.reply({
        content:
          access.reason === "disabled"
            ? "🛑 AI Media Generator is currently stopped in this server."
            : "❌ Only Administrators can use the AI generator in this server.",
        flags: MessageFlags.Ephemeral,
      });
    }

    await interaction.deferReply();
    await runImageGeneration({
      user: interaction.user,
      prompt: saved.prompt,
      aspect: saved.aspect,
      style: saved.style,
      count: saved.count,
      replyFn: (payload) => interaction.editReply(payload),
    });
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === "imagine") {
    const access = canUseGenerator(
      interaction.guildId,
      interaction.member,
      interaction.user.id,
    );
    if (!access.ok) {
      return interaction.reply({
        content:
          access.reason === "disabled"
            ? "🛑 AI Media Generator is stopped in this server (`%aigenstart` to re-enable)."
            : "❌ You need **Administrator** permission to use `/imagine` (`%aigen mode public` opens it to everyone).",
        flags: MessageFlags.Ephemeral,
      });
    }

    const prompt = interaction.options.getString("prompt", true);
    const aspect = interaction.options.getString("aspect") || "1:1";
    const style = interaction.options.getString("style") || "none";
    const count = interaction.options.getInteger("count") || 1;

    const routedCh = interaction.guild
      ? channelRouter.resolveRouteChannel(interaction.guild, "aiimage", null)
      : null;
    await interaction.deferReply({
      flags: routedCh && routedCh.id !== interaction.channelId
        ? MessageFlags.Ephemeral
        : undefined,
    });
    await runImageGeneration({
      user: interaction.user,
      prompt,
      aspect,
      style,
      count,
      replyFn: async (payload) => {
        if (routedCh && routedCh.id !== interaction.channelId) {
          const sent = await routedCh.send({ ...payload, content: `👤 ${interaction.user}${payload.content ? ` — ${payload.content}` : ""}` }).catch(() => null);
          return interaction.editReply(sent ? `🖼️ Generated image posted in ${routedCh} ([Jump](${sent.url}))` : "❌ Failed to send to AI Image channel.");
        }
        return interaction.editReply(payload);
      },
    });
    return;
  }

  if (interaction.commandName === "animate") {
    const access = canUseGenerator(
      interaction.guildId,
      interaction.member,
      interaction.user.id,
    );
    if (!access.ok) {
      return interaction.reply({
        content:
          access.reason === "disabled"
            ? "🛑 AI Media Generator is stopped in this server (`%aigenstart` to re-enable)."
            : "❌ You need **Administrator** permission to use `/animate`.",
        flags: MessageFlags.Ephemeral,
      });
    }

    const prompt = interaction.options.getString("prompt", true);
    const aspect = interaction.options.getString("aspect") || "16:9";
    const refAttachment = interaction.options.getAttachment("image");

    await interaction.reply({
      content: `🎬 Starting AI video generation…\n> **Prompt:** ${prompt.slice(0, 180)}`,
    });

    await runVideoGeneration({
      user: interaction.user,
      prompt,
      aspect,
      referenceAttachment: refAttachment,
      updateStatusFn: (text) => interaction.editReply({ content: text }),
      finishFn: (payload) => interaction.editReply(payload),
    });
  }
});

// ============================================================================
// PREFIX COMMANDS (%imagine, %img, %video, %vid, %animate, %aigen, %aigenstop, %aigenstart)
// ============================================================================

async function handleAigenMessage(message) {
  if (message.author.bot) return;
  const trimmed = message.content.trim();
  if (!trimmed.startsWith(PREFIX)) return;

  const args = trimmed.slice(PREFIX.length).trim().split(/\s+/);
  const cmd = (args.shift() || "").toLowerCase();
  const isDM = !message.guild;
  const guildId = message.guild?.id || null;

  if (cmd === "aigenstop" || cmd === "aigenstart" || cmd === "aigen") {
    if (isDM) {
      return message.reply("🎨 In DMs, AI image & video generation is always enabled! Try `%imagine <prompt>` or `%video <prompt>`.");
    }
    if (!isAdminOrOwner(message.member, message.author.id)) {
      return message.reply("❌ Only **Administrators** can configure AI Generator settings.");
    }

    const settings = getGuildSettings(guildId);

    if (cmd === "aigenstop") {
      settings.enabled = false;
      saveServerConfigs();
      return message.reply("🛑 AI Image & Video Generator **STOPPED** in this server only.");
    }

    if (cmd === "aigenstart") {
      settings.enabled = true;
      saveServerConfigs();
      return message.reply("🟢 AI Image & Video Generator **ENABLED** in this server.");
    }

    const sub = (args[0] || "").toLowerCase();
    if (sub === "mode" && ["admin", "public"].includes((args[1] || "").toLowerCase())) {
      settings.mode = args[1].toLowerCase();
      saveServerConfigs();
      return message.reply(
        `✅ AI Media Generator access mode set to **${settings.mode.toUpperCase()}** for this server.`,
      );
    }

    const activeProviders = [
      HF_TOKEN ? `HuggingFace (\`${HF_IMAGE_MODEL}\`)` : null,
      POLLINATIONS_API_KEY ? "Pollinations (`flux`)" : null,
      "SD 3.5 Large Turbo (`Free Zero-Key`)",
      ai ? `Gemini (\`${GEMINI_IMAGE_MODELS[0]}\`)` : null,
    ].filter(Boolean);

    return message.reply(
      `🎨 **AI Generator Status (${message.guild.name})**\n` +
        `• Status: **${settings.enabled ? "🟢 Active" : "🔴 Stopped"}**\n` +
        `• Access Mode: **${settings.mode.toUpperCase()}**\n` +
        `• Providers: ${activeProviders.join(" → ") || "None"}\n\n` +
        `**Commands:** \`%imagine <prompt>\`, \`%video <prompt>\`, \`%animate <prompt>\`, \`/imagine\`, \`/animate\`, \`%aigen mode admin|public\`, \`%aigenstop\`, \`%aigenstart\``,
    );
  }

  if (cmd === "imagine" || cmd === "img" || cmd === "genimg" || cmd === "generate" || cmd === "drawai") {
    const access = canUseGenerator(guildId, message.member, message.author.id);
    if (!access.ok) {
      if (access.reason === "disabled") return;
      return message.reply("❌ You need **Administrator** permission to use `%imagine` (`%aigen mode public` opens it to everyone).");
    }
    if (!isDM) {
      message = await channelRouter.prepareFeatureMessage(message, "aiimage");
      if (!message) return;
    }

    // Parse optional inline flags: --anime, --cinematic, --cyberpunk, --digital, --pixel, --logo, --16:9, --9:16, --4:3, --3:4
    let style = "none";
    let aspect = "1:1";
    const promptParts = [];
    for (const tok of args) {
      const low = tok.toLowerCase();
      if (low.startsWith("--")) {
        const flag = low.slice(2);
        if (STYLE_PRESETS[flag] !== undefined) {
          style = flag;
          continue;
        }
        if (ASPECT_DIMS[flag]) {
          aspect = flag;
          continue;
        }
      }
      promptParts.push(tok);
    }

    const prompt = promptParts.join(" ").trim();
    if (!prompt) {
      return message.reply(
        "⚠️ Usage: `%imagine [--anime|--cinematic|--cyberpunk|--pixel|--logo] [--16:9|--9:16] <description>`\n**Example:** `%imagine --anime --16:9 Hinata under a glowing crimson midnight moon`",
      );
    }

    const statusMsg = await message.reply("🎨 Generating your AI image…");
    await runImageGeneration({
      user: message.author,
      prompt,
      aspect,
      style,
      count: 1,
      replyFn: (payload) => statusMsg.edit({ content: null, ...payload }),
    });
    return;
  }

  if (cmd === "video" || cmd === "vid" || cmd === "animate") {
    const access = canUseGenerator(guildId, message.member, message.author.id);
    if (!access.ok) {
      if (access.reason === "disabled") return;
      return message.reply("❌ You need **Administrator** permission to use `%video`.");
    }

    const prompt = args.join(" ").trim();
    const refAttachment = message.attachments.find((a) =>
      (a.contentType || "").startsWith("image/"),
    );

    if (!prompt && !refAttachment) {
      return message.reply(
        "⚠️ Usage: `%video <description>` (or attach an image for Image-to-Video)\n**Example:** `%video Slow-motion neon cherry blossoms falling over a midnight samurai city`",
      );
    }

    const statusMsg = await message.reply(
      `🎬 Starting AI video generation…\n> **Prompt:** ${(prompt || "Cinematic motion").slice(0, 180)}`,
    );

    await runVideoGeneration({
      user: message.author,
      prompt: prompt || "Cinematic camera motion",
      aspect: "16:9",
      referenceAttachment: refAttachment || null,
      updateStatusFn: (text) => statusMsg.edit({ content: text }),
      finishFn: (payload) => statusMsg.edit(payload),
    });
  }
}

client.on(Events.MessageCreate, handleAigenMessage);

require("./modules/botLock").attachClientLockGuard(client, "aigen.js", { scope: "ai" });
client.login(BOT_TOKEN);

// Secondary Dual-Bot worker on Bot 2 so %imagine / %img / %video work in Bot 2 DMs AND Bot 2-only servers (zero dupes!)
const BOT2_TOKEN = process.env.DISCORD_TOKEN1;
if (BOT2_TOKEN && BOT2_TOKEN !== BOT_TOKEN) {
  const dmClient2 = new Client({
    intents: [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.MessageContent,
    ],
    partials: [Partials.Channel, Partials.Message],
  });
  dmClient2.once(Events.ClientReady, (c) => {
    console.log(`🎨 [AI Gen Bot #2] Online as ${c.user.tag} (${c.guilds.cache.size} servers | DMs ENABLED)`);
  });
  dmClient2.on(Events.MessageCreate, (msg) => {
    if (msg.guild && client.isReady() && client.guilds.cache.has(msg.guild.id)) return;
    handleAigenMessage(msg).catch((err) => console.error("[AIGen Bot2]", err.message));
  });
  dmClient2.on(Events.InteractionCreate, async (interaction) => {
    if (interaction.guildId && client.isReady() && client.guilds.cache.has(interaction.guildId)) return;
    try {
      if (interaction.isButton() && interaction.customId.startsWith("aigen_reroll_")) {
        const cacheId = interaction.customId.replace("aigen_reroll_", "");
        const saved = promptCache.get(cacheId);
        if (!saved) {
          return interaction.reply({
            content: "⚠️ That prompt expired from cache — run `%imagine` again.",
            flags: MessageFlags.Ephemeral,
          });
        }
        await interaction.deferReply();
        await runImageGeneration({
          user: interaction.user,
          prompt: saved.prompt,
          aspect: saved.aspect,
          style: saved.style,
          count: saved.count,
          replyFn: (payload) => interaction.editReply(payload),
        });
      }
    } catch (err) {
      if (err?.code === 10062 || err?.code === 40060) return;
      console.error("[AIGen Bot2 Interaction]", err.message);
    }
  });
  dmClient2.login(BOT2_TOKEN).catch((err) => {
    console.error("❌ [AI Gen Bot #2] Login failed:", err.message);
  });
}
