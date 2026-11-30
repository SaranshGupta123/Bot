// NEXUS AI STUDIO — 100% Self-Made Offline Server (ZERO External APIs, ZERO API Keys!)

const path = require("path");
const fs = require("fs");
const express = require("express");
const multer = require("multer");
const selfEngine = require("./services/selfEngine");
const multiAgent = require("./services/multiAgentEngine");
const videoEngine = require("./services/videoEngine");

const PORT = Number(process.env.PORT || 5180);
const UPLOADS_DIR = path.join(__dirname, "uploads");
const IMAGES_DIR = path.join(__dirname, "outputs", "images");
const VIDEOS_DIR = path.join(__dirname, "outputs", "videos");

[UPLOADS_DIR, IMAGES_DIR, VIDEOS_DIR].forEach((d) => fs.mkdirSync(d, { recursive: true }));

const app = express();
app.use(express.json({ limit: "25mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/outputs", express.static(path.join(__dirname, "outputs")));
app.use("/uploads", express.static(UPLOADS_DIR));

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || ".bin").toLowerCase().slice(0, 10) || ".bin";
    cb(null, `up_${Date.now()}_${Math.random().toString(36).slice(2, 8)}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 250 * 1024 * 1024 },
});

function resolveSafeLocalFile(webUrl) {
  if (!webUrl || typeof webUrl !== "string") return null;
  const rel = webUrl.trim();
  if (rel.startsWith("/uploads/")) {
    const full = path.resolve(UPLOADS_DIR, path.basename(rel));
    return full.startsWith(UPLOADS_DIR) && fs.existsSync(full) ? full : null;
  }
  if (rel.startsWith("/outputs/images/")) {
    const full = path.resolve(IMAGES_DIR, path.basename(rel));
    return full.startsWith(IMAGES_DIR) && fs.existsSync(full) ? full : null;
  }
  if (rel.startsWith("/outputs/videos/")) {
    const full = path.resolve(VIDEOS_DIR, path.basename(rel));
    return full.startsWith(VIDEOS_DIR) && fs.existsSync(full) ? full : null;
  }
  return null;
}

// Health & Multi-Agent Status
app.get("/api/status", (_req, res) => {
  const agents = multiAgent.getAgentsStatus();
  res.json({
    ok: true,
    engine: "Nexus Multi-Agent AI Studio v3.0",
    bestAgent: multiAgent.getBestConnectedAgent(),
    agents,
    brainCount: selfEngine.getBrainItems().length,
    ffmpeg: videoEngine.FFMPEG,
  });
});

// Live .env Key Manager (writes pasted keys straight into nexus-ai-studio/.env with zero restart!)
app.get("/api/agents", (_req, res) => {
  res.json({ ok: true, agents: multiAgent.getAgentsStatus(), bestAgent: multiAgent.getBestConnectedAgent() });
});

app.post("/api/agents/keys", (req, res) => {
  try {
    const agents = multiAgent.saveKeysToEnv(req.body?.keys || {});
    res.json({ ok: true, agents, bestAgent: multiAgent.getBestConnectedAgent() });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Local Brain Training Endpoints (Teach & Manage Custom Knowledge)
app.get("/api/brain", (_req, res) => {
  res.json({ ok: true, items: selfEngine.getBrainItems() });
});

app.post("/api/brain", (req, res) => {
  try {
    const { question, answer } = req.body || {};
    const entry = selfEngine.trainBrainPair(question, answer);
    res.json({ ok: true, entry, total: selfEngine.getBrainItems().length });
  } catch (err) {
    res.status(400).json({ ok: false, error: err.message });
  }
});

app.delete("/api/brain/:id", (req, res) => {
  const remaining = selfEngine.deleteBrainItem(req.params.id);
  res.json({ ok: true, remaining });
});

// Multi-Agent Chat (Auto, All Active Agents, Gemini, ChatGPT, Claude, Groq, OpenRouter, DeepSeek, or Self-Made)
app.post("/api/chat", async (req, res) => {
  try {
    const { agent = "auto", messages = [], attachment = null } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ ok: false, error: "Messages array is required." });
    }
    const result = await multiAgent.runMultiAgentChat({ agent, messages, attachment });
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Chat error." });
  }
});

// Multi-Agent Structured Data Generator (Table + CSV + JSON + SQL)
app.post("/api/data", async (req, res) => {
  try {
    const { prompt, rowCount = 15, agent = "auto" } = req.body || {};
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ ok: false, error: "Dataset prompt is required." });
    }
    const dataset = await multiAgent.generateMultiAgentData({ prompt, rowCount, agent });
    res.json({ ok: true, dataset });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Data generation failed." });
  }
});

function parseDurationFromPrompt(prompt) {
  const s = String(prompt || "").toLowerCase();
  const hrMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/);
  if (hrMatch) return Math.round(parseFloat(hrMatch[1]) * 3600);
  const minMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:min|mins|minute|minutes)\b/);
  if (minMatch) return Math.round(parseFloat(minMatch[1]) * 60);
  const secMatch = s.match(/(\d+(?:\.\d+)?)\s*(?:sec|secs|second|seconds)\b/);
  if (secMatch) return Math.round(parseFloat(secMatch[1]));
  return null;
}

function parseImageCountFromPrompt(prompt) {
  const s = String(prompt || "").toLowerCase();
  const m = s.match(/\b(\d{1,2})\s*(?:images?|pics?|pictures?|photos?|wallpapers?|artworks?|renders?)\b/);
  if (m) {
    const n = parseInt(m[1], 10);
    if (n >= 1 && n <= 20) return n;
  }
  return null;
}

// Multi-Agent Image Generator (Gemini Native + Self-Made Procedural Renderer, 1 to 20 Images)
app.post("/api/image", async (req, res) => {
  try {
    const { prompt, aspect = "16:9", style = "cinematic", count = null, agent = "auto" } = req.body || {};
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ ok: false, error: "Image prompt is required." });
    }
    const promptCount = parseImageCountFromPrompt(prompt);
    const total = Math.min(20, Math.max(1, Number(count) || promptCount || 1));
    const baseSeed = Math.floor(Math.random() * 90000);
    const images = [];
    for (let i = 0; i < total; i++) {
      const img = await multiAgent.generateMultiAgentImage({
        prompt,
        aspect,
        style,
        agent,
        outputDir: IMAGES_DIR,
        seedOffset: baseSeed + i * 313,
      });
      images.push(img);
    }
    res.json({ ok: true, image: images[0], images, count: images.length });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Image generation failed." });
  }
});

// Self-Made Multi-Scene MP4 Video Generator (Supports Seconds, Minutes, OR Hours!)
app.post("/api/video/generate", async (req, res) => {
  try {
    const {
      prompt,
      aspect = "16:9",
      style = "cinematic",
      sceneCount = 4,
      durationValue = null,
      durationUnit = "seconds", // seconds | minutes | hours
      secPerScene = 4,
      withCaptions = true,
      withAudio = true,
    } = req.body || {};
    if (!prompt || !prompt.trim()) {
      return res.status(400).json({ ok: false, error: "Video prompt is required." });
    }

    // Resolve exact target duration from UI controls OR prompt text (e.g. "1 hour", "15 minutes")
    let targetDurationSec = parseDurationFromPrompt(prompt);
    if (durationValue !== null && durationValue !== "" && Number(durationValue) > 0) {
      const val = Number(durationValue);
      const mult = durationUnit === "hours" ? 3600 : durationUnit === "minutes" ? 60 : 1;
      targetDurationSec = Math.round(val * mult);
    }
    if (!targetDurationSec || targetDurationSec < 2) {
      targetDurationSec = 12;
    }
    targetDurationSec = Math.min(36000, Math.max(2, targetDurationSec)); // Up to 10 hours max

    const clampedScenes = Math.min(10, Math.max(1, Number(sceneCount) || (targetDurationSec >= 60 ? 6 : 3)));
    const storyboard = selfEngine.selfExpandStoryboard(prompt, clampedScenes);

    const renderedScenes = [];
    for (let i = 0; i < storyboard.length; i++) {
      const scene = storyboard[i];
      const img = selfEngine.selfGenerateImage({
        prompt: scene.scenePrompt,
        aspect,
        style,
        outputDir: IMAGES_DIR,
        seedOffset: i * 173 + Math.floor(Math.random() * 50),
      });
      renderedScenes.push({
        imagePath: img.filePath,
        imageUrl: img.url,
        caption: withCaptions ? scene.caption : "",
      });
    }

    const video = await videoEngine.createVideoFromImages({
      scenes: renderedScenes,
      outputDir: VIDEOS_DIR,
      aspect,
      secPerScene: Math.min(8, Math.max(2.5, Number(secPerScene) || 4)),
      targetDurationSec,
      withAmbientAudio: Boolean(withAudio),
    });

    res.json({
      ok: true,
      video: {
        ...video,
        prompt: prompt.trim(),
        aspect,
        targetDurationSec,
        engine: "Nexus Self-Made Video Engine (100% Offline)",
        scenes: renderedScenes.map((s) => ({ imageUrl: s.imageUrl, caption: s.caption })),
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Video generation failed." });
  }
});

// Animate One OR Multiple Local Images to Video of ANY Duration (Seconds / Minutes / Hours)
app.post("/api/video/animate-image", async (req, res) => {
  try {
    const {
      imageUrl,
      imageUrls = [],
      caption = "",
      aspect = "16:9",
      duration = 10,
      durationUnit = "seconds",
      withAudio = true,
    } = req.body || {};

    const urls = Array.isArray(imageUrls) && imageUrls.length > 0 ? imageUrls : imageUrl ? [imageUrl] : [];
    const scenes = urls
      .map((u) => resolveSafeLocalFile(u))
      .filter(Boolean)
      .map((imagePath) => ({ imagePath, caption }));

    if (scenes.length === 0) {
      return res.status(400).json({ ok: false, error: "Valid local imageUrl(s) required." });
    }

    const mult = durationUnit === "hours" ? 3600 : durationUnit === "minutes" ? 60 : 1;
    const targetDurationSec = Math.min(36000, Math.max(2, Math.round((Number(duration) || 10) * mult)));

    const video = await videoEngine.createVideoFromImages({
      scenes,
      outputDir: VIDEOS_DIR,
      aspect,
      secPerScene: 4,
      targetDurationSec,
      withAmbientAudio: Boolean(withAudio),
    });
    res.json({ ok: true, video });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Image animation failed." });
  }
});

// Local FFmpeg Video Studio (Upload, Natural-Language Self-Edit, Manual Edit, Merge)
app.post("/api/video/upload", upload.single("video"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: "No video file uploaded." });
    const meta = await videoEngine.probeMedia(req.file.path);
    res.json({
      ok: true,
      file: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        url: `/uploads/${req.file.filename}`,
        meta,
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Upload failed." });
  }
});

app.post("/api/video/upload-audio", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ ok: false, error: "No audio file uploaded." });
    res.json({
      ok: true,
      file: {
        filename: req.file.filename,
        originalName: req.file.originalname,
        url: `/uploads/${req.file.filename}`,
      },
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Audio upload failed." });
  }
});

app.post("/api/video/edit", async (req, res) => {
  try {
    const body = req.body || {};
    const inputPath = resolveSafeLocalFile(body.videoUrl);
    if (!inputPath) {
      return res.status(400).json({ ok: false, error: "Please upload or select a video first." });
    }

    const audioPath = body.audioUrl ? resolveSafeLocalFile(body.audioUrl) : null;
    let plan = {
      startSec: body.startSec ?? null,
      endSec: body.endSec ?? null,
      speed: body.speed ?? 1,
      filter: body.filter || "none",
      aspect: body.aspect || "original",
      overlayText: body.overlayText || "",
      textPosition: body.textPosition || "bottom",
      audioMode: body.audioMode || "keep",
      reverse: Boolean(body.reverse),
      outputFormat: body.outputFormat || "mp4",
      explanation: "Applied manual studio edits.",
    };

    if (body.aiPrompt && body.aiPrompt.trim()) {
      const parsed = selfEngine.selfParseVideoEditCommand(body.aiPrompt.trim());
      plan = { ...plan, ...parsed };
    }

    const edited = await videoEngine.editVideo({
      inputPath,
      audioPath,
      outputDir: VIDEOS_DIR,
      ...plan,
    });

    res.json({ ok: true, edited, plan });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Video editing failed." });
  }
});

app.post("/api/video/merge", upload.array("videos", 8), async (req, res) => {
  try {
    const files = req.files || [];
    if (files.length < 2) {
      return res.status(400).json({ ok: false, error: "Upload at least 2 videos to merge." });
    }
    const aspect = req.body?.aspect || "16:9";
    const merged = await videoEngine.mergeVideos({
      inputPaths: files.map((f) => f.path),
      outputDir: VIDEOS_DIR,
      aspect,
    });
    res.json({ ok: true, video: merged });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message || "Video merge failed." });
  }
});

// Influencer / Reels Edit Maker (Photos & Clips + xfade Transitions + FX + Custom Song -> 1-Min MP4!)
app.post(
  "/api/video/reels-edit",
  upload.fields([
    { name: "media", maxCount: 20 },
    { name: "song", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const mediaUploads = req.files?.media || [];
      if (mediaUploads.length === 0) {
        return res.status(400).json({ ok: false, error: "Upload at least 1 photo or video clip." });
      }
      const songFile = req.files?.song?.[0]?.path || null;
      const mediaFiles = mediaUploads.map((f) => ({
        path: f.path,
        isVideo: /^video\//i.test(f.mimetype || "") || /\.(mp4|mov|webm|mkv|avi)$/i.test(f.originalname || ""),
      }));

      const result = await videoEngine.createInfluencerReelEdit({
        mediaFiles,
        audioPath: songFile,
        outputDir: VIDEOS_DIR,
        targetDurationSec: Number(req.body?.durationSec) || 60,
        aspect: req.body?.aspect || "9:16",
        vibe: req.body?.vibe || "pink_neon",
        transitionStyle: req.body?.transitionStyle || "mix",
        titleText: req.body?.titleText || "",
        clipSeconds: Number(req.body?.clipSeconds) || 3.2,
      });

      res.json({ ok: true, video: result });
    } catch (err) {
      res.status(500).json({ ok: false, error: err.message || "Reel edit render failed." });
    }
  },
);

// Media Vault
app.get("/api/gallery", (_req, res) => {
  const listDir = (dir, prefix, type) => {
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir)
      .filter((f) => !f.startsWith("tmp_"))
      .map((f) => {
        const stat = fs.statSync(path.join(dir, f));
        return { filename: f, url: `${prefix}${f}`, type, size: stat.size, mtime: stat.mtimeMs };
      })
      .sort((a, b) => b.mtime - a.mtime)
      .slice(0, 60);
  };

  res.json({
    ok: true,
    images: listDir(IMAGES_DIR, "/outputs/images/", "image"),
    videos: listDir(VIDEOS_DIR, "/outputs/videos/", "video"),
  });
});

app.listen(PORT, () => {
  console.log(`\n✨ NEXUS SELF-MADE STUDIO running at http://localhost:${PORT}`);
  console.log(`   Mode   : 100% Self-Made Local Engine (ZERO external APIs, ZERO API keys)`);
  console.log(`   FFmpeg : ${videoEngine.FFMPEG}\n`);
});
