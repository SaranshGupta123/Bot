// ============================================================================
// GEMINI VIDEO FLOW STUDIO — Local Zero-Dependency Studio Web Server
// Runs on http://127.0.0.1:4190
// ============================================================================

import http from "http";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import {
  DEFAULT_TEXT_MODEL,
  DEFAULT_VIDEO_MODEL,
  generateStoryboard,
  runContinuousVideoPipeline,
  mergeClips,
} from "./engine.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "public");
const OUTPUTS_DIR = path.join(__dirname, "outputs");
const PORT = Number(process.env.VIDEO_FLOW_PORT || 4190);

fs.mkdirSync(OUTPUTS_DIR, { recursive: true });

const jobs = new Map(); // jobId -> { id, status, stage, percent, message, logs[], clips[], finalUrl, error }

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

function readJsonBody(req, maxBytes = 120 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > maxBytes) {
        req.destroy();
        return reject(new Error("Upload exceeds 120MB limit."));
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        const str = Buffer.concat(chunks).toString("utf8");
        resolve(str ? JSON.parse(str) : {});
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });
    req.on("error", reject);
  });
}

function extFromDataUrl(dataUrl, fallbackExt) {
  const m = String(dataUrl || "").match(/^data:([^;]+);base64,/i);
  if (!m) return fallbackExt;
  const mime = m[1].toLowerCase();
  if (mime.includes("png")) return ".png";
  if (mime.includes("webp")) return ".webp";
  if (mime.includes("jpeg") || mime.includes("jpg")) return ".jpg";
  if (mime.includes("wav")) return ".wav";
  if (mime.includes("ogg")) return ".ogg";
  if (mime.includes("mp4") || mime.includes("m4a")) return ".m4a";
  return fallbackExt;
}

function saveBase64File(b64DataUrlOrRaw, outPath) {
  const clean = String(b64DataUrlOrRaw || "").replace(/^data:[^;]+;base64,/, "");
  if (!clean) return null;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(clean, "base64"));
  return outPath;
}

function streamMediaFile(req, res, filePath) {
  if (!fs.existsSync(filePath)) {
    res.writeHead(404);
    return res.end("File not found");
  }
  const ext = path.extname(filePath).toLowerCase();
  const mime =
    ext === ".mp4" ? "video/mp4" :
    ext === ".jpg" || ext === ".jpeg" ? "image/jpeg" :
    ext === ".png" ? "image/png" :
    ext === ".json" ? "application/json; charset=utf-8" :
    "application/octet-stream";

  const stat = fs.statSync(filePath);
  const range = req.headers.range;
  if (range && ext === ".mp4") {
    const [startStr, endStr] = range.replace(/bytes=/, "").split("-");
    const start = parseInt(startStr, 10) || 0;
    const end = endStr ? Math.min(stat.size - 1, parseInt(endStr, 10)) : stat.size - 1;
    res.writeHead(206, {
      "Content-Range": `bytes ${start}-${end}/${stat.size}`,
      "Accept-Ranges": "bytes",
      "Content-Length": end - start + 1,
      "Content-Type": mime,
    });
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }

  res.writeHead(200, {
    "Content-Length": stat.size,
    "Content-Type": mime,
    "Accept-Ranges": "bytes",
  });
  fs.createReadStream(filePath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  try {
    const urlObj = new URL(req.url || "/", `http://127.0.0.1:${PORT}`);
    const pathname = urlObj.pathname;

    // 1. Health check
    if (pathname === "/api/health" && req.method === "GET") {
      return sendJson(res, 200, {
        ok: true,
        service: "gemini-video-flow-studio",
        api: "gemini-interactions-v1",
        defaultTextModel: DEFAULT_TEXT_MODEL,
        defaultVideoModel: DEFAULT_VIDEO_MODEL,
        port: PORT,
      });
    }

    // 2. Generate Editable Continuous Storyboard via Gemini Interactions API
    if (pathname === "/api/storyboard" && req.method === "POST") {
      const body = await readJsonBody(req);
      let startImageBase64 = null;
      let startImageMime = "image/jpeg";
      if (body.startImageDataUrl) {
        const m = String(body.startImageDataUrl).match(/^data:([^;]+);base64,(.+)$/);
        if (m) {
          startImageMime = m[1];
          startImageBase64 = m[2];
        }
      }
      const storyboard = await generateStoryboard({
        apiKey: String(body.apiKey || process.env.GEMINI_API_KEY || "").trim(),
        concept: body.concept,
        totalSeconds: body.totalSeconds || 60,
        clipSeconds: body.clipSeconds || 10,
        style: body.style,
        aspectRatio: body.aspectRatio || "16:9",
        textModel: body.textModel || DEFAULT_TEXT_MODEL,
        startImageBase64,
        startImageMime,
      });
      return sendJson(res, 200, { ok: true, storyboard });
    }

    // 3. Start Full Chained Video Generation (Omni 1.2 Flash / Veo 3.1) + FFmpeg Merge Job
    if (pathname === "/api/generate" && req.method === "POST") {
      const body = await readJsonBody(req);
      const apiKey = String(body.apiKey || process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) return sendJson(res, 400, { ok: false, error: "Gemini API Key is required." });
      if (!body.storyboard?.scenes?.length) {
        return sendJson(res, 400, { ok: false, error: "Generate a storyboard first." });
      }

      const jobId = `flow_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
      const jobDir = path.join(OUTPUTS_DIR, jobId);
      fs.mkdirSync(jobDir, { recursive: true });

      const startImgExt = extFromDataUrl(body.startImageDataUrl, ".jpg");
      const audioExt = extFromDataUrl(body.audioDataUrl, ".mp3");
      const startImagePath = body.startImageDataUrl
        ? saveBase64File(body.startImageDataUrl, path.join(jobDir, `start_frame${startImgExt}`))
        : null;
      const audioPath = body.audioDataUrl
        ? saveBase64File(body.audioDataUrl, path.join(jobDir, `bg_audio${audioExt}`))
        : null;

      const selectedVideoModel = body.videoModel || body.veoModel || DEFAULT_VIDEO_MODEL;
      const job = {
        id: jobId,
        status: "running",
        stage: "starting",
        percent: 2,
        message: `Initializing continuous video flow pipeline (${selectedVideoModel})...`,
        logs: [`[${new Date().toLocaleTimeString()}] Job ${jobId} started (${body.storyboard.scenes.length} clips via ${selectedVideoModel})`],
        clips: [],
        finalUrl: null,
        durationSec: 0,
        error: null,
      };
      jobs.set(jobId, job);

      // Run asynchronously so UI can poll progress smoothly
      runContinuousVideoPipeline({
        apiKey,
        storyboard: body.storyboard,
        videoModel: selectedVideoModel,
        resolution: body.resolution || "720p",
        transition: body.transition || "seamless",
        crossfadeSec: Number(body.crossfadeSec) || 0.45,
        startImagePath,
        audioPath,
        outputDir: jobDir,
        onProgress(p) {
          job.stage = p.stage || job.stage;
          job.percent = p.percent ?? job.percent;
          job.message = p.message || job.message;
          job.logs.push(`[${new Date().toLocaleTimeString()}] ${p.message}`);
          if (job.logs.length > 80) job.logs.shift();
          // Refresh discovered clips
          const clipFiles = fs
            .readdirSync(jobDir)
            .filter((f) => /^clip_\d+\.mp4$/.test(f))
            .sort();
          job.clips = clipFiles.map((f) => `/outputs/${jobId}/${f}`);
        },
      })
        .then((result) => {
          job.status = "done";
          job.percent = 100;
          job.durationSec = result.durationSec;
          job.finalUrl = `/outputs/${jobId}/final_merged_video.mp4`;
          job.clips = result.clipPaths.map((p) => `/outputs/${jobId}/${path.basename(p)}`);
        })
        .catch((err) => {
          job.status = "error";
          job.error = err.message || "Pipeline failed";
          job.logs.push(`[ERROR] ${job.error}`);
        });

      return sendJson(res, 200, { ok: true, jobId });
    }

    // 4. Standalone Mode: Merge User's Existing Local Clips Smoothly + Optional Audio
    if (pathname === "/api/merge-local" && req.method === "POST") {
      const body = await readJsonBody(req);
      const uploads = Array.isArray(body.clips) ? body.clips : [];
      if (uploads.length < 2) {
        return sendJson(res, 400, { ok: false, error: "Select at least 2 video clips to merge." });
      }

      const jobId = `merge_${Date.now().toString(36)}_${crypto.randomBytes(2).toString("hex")}`;
      const jobDir = path.join(OUTPUTS_DIR, jobId);
      fs.mkdirSync(jobDir, { recursive: true });

      const clipPaths = [];
      for (let i = 0; i < uploads.length; i++) {
        const out = path.join(jobDir, `input_${String(i + 1).padStart(2, "0")}.mp4`);
        saveBase64File(uploads[i].dataUrl, out);
        clipPaths.push(out);
      }

      const audioPath = body.audioDataUrl
        ? saveBase64File(body.audioDataUrl, path.join(jobDir, "bg_audio.mp3"))
        : null;

      const dims = body.aspectRatio === "9:16" ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
      const outPath = path.join(jobDir, "final_merged_video.mp4");
      const resMerge = await mergeClips({
        clipPaths,
        outVideoPath: outPath,
        transition: body.transition || "crossfade",
        crossfadeSec: Number(body.crossfadeSec) || 0.45,
        audioPath,
        targetSeconds: Number(body.targetSeconds) || 0,
        width: dims.width,
        height: dims.height,
      });

      return sendJson(res, 200, {
        ok: true,
        jobId,
        finalUrl: `/outputs/${jobId}/final_merged_video.mp4`,
        durationSec: resMerge.durationSec,
        clipCount: resMerge.clipCount,
      });
    }

    // 5. Poll Job Status
    const jobMatch = pathname.match(/^\/api\/job\/([a-z0-9_-]+)$/i);
    if (jobMatch && req.method === "GET") {
      const job = jobs.get(jobMatch[1]);
      if (!job) return sendJson(res, 404, { ok: false, error: "Job not found" });
      return sendJson(res, 200, { ok: true, job });
    }

    // 6. List Previous Final Videos
    if (pathname === "/api/outputs" && req.method === "GET") {
      const list = [];
      for (const dir of fs.readdirSync(OUTPUTS_DIR)) {
        const finalFile = path.join(OUTPUTS_DIR, dir, "final_merged_video.mp4");
        if (fs.existsSync(finalFile)) {
          const st = fs.statSync(finalFile);
          list.push({
            jobId: dir,
            url: `/outputs/${dir}/final_merged_video.mp4`,
            sizeMb: Number((st.size / (1024 * 1024)).toFixed(2)),
            createdAt: st.mtime.toISOString(),
          });
        }
      }
      list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return sendJson(res, 200, { ok: true, outputs: list.slice(0, 20) });
    }

    // 7. Stream Output Media Files
    if (pathname.startsWith("/outputs/")) {
      const rel = pathname.slice("/outputs/".length);
      const safe = path.normalize(path.join(OUTPUTS_DIR, rel));
      if (!safe.startsWith(OUTPUTS_DIR)) {
        res.writeHead(403);
        return res.end("Forbidden");
      }
      return streamMediaFile(req, res, safe);
    }

    // 8. Static Studio UI
    const targetFile = pathname === "/" ? path.join(PUBLIC_DIR, "index.html") : path.join(PUBLIC_DIR, pathname);
    if (targetFile.startsWith(PUBLIC_DIR) && fs.existsSync(targetFile) && fs.statSync(targetFile).isFile()) {
      const ext = path.extname(targetFile).toLowerCase();
      const ct = ext === ".html" ? "text/html; charset=utf-8" : ext === ".css" ? "text/css" : "application/javascript";
      res.writeHead(200, { "Content-Type": ct });
      return fs.createReadStream(targetFile).pipe(res);
    }

    res.writeHead(404);
    res.end("Not found");
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message || "Server error" });
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`🎬 Gemini Video Flow Studio running at http://127.0.0.1:${PORT}`);
  console.log(`📁 Videos saved to: ${OUTPUTS_DIR}`);
});
