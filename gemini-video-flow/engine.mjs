// ============================================================================
// GEMINI VIDEO FLOW ENGINE — Official Gemini Interactions API (/v1 & /v1beta)
// Storyboard Continuity (Gemini 4 / 3.8) + Gemini Omni 1.2 Flash (3s–15s) / Veo 3.1
// Last-Frame + Character-Reference Chaining + FFmpeg Seamless / Crossfade Merger
// Zero npm dependencies (Node 18+ built-in fetch + ffmpeg/ffprobe)
// ============================================================================

import fs from "fs";
import path from "path";
import { spawn } from "child_process";

const GEMINI_V1BETA_BASE = "https://generativelanguage.googleapis.com/v1beta";
const INTERACTIONS_API_REVISION = "2026-05-20";

export const DEFAULT_TEXT_MODEL = "gemini-4-hydrogen";
export const DEFAULT_VIDEO_MODEL = "gemini-omni-1.2-flash";

const DEPRECATED_TEXT_RE = /^gemini-(1\.0|1\.5|2\.0|2\.5)-/i;

export function normalizeTextModel(model) {
  const m = String(model || "").trim().replace(/^models\//i, "");
  if (!m || DEPRECATED_TEXT_RE.test(m)) return DEFAULT_TEXT_MODEL;
  return m;
}

export function normalizeVideoModel(model) {
  const m = String(model || "").trim().replace(/^models\//i, "");
  if (!m) return DEFAULT_VIDEO_MODEL;
  return m;
}

function getMimeFromPath(filePath) {
  const ext = path.extname(filePath || "").toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  return "image/jpeg";
}

function runProcess(cmd, args, { onStderr } = {}) {
  return new Promise((resolve, reject) => {
    const proc = spawn(cmd, args, { windowsHide: true });
    let stdout = "";
    let stderr = "";
    proc.stdout.on("data", (d) => { stdout += d.toString(); });
    proc.stderr.on("data", (d) => {
      const s = d.toString();
      stderr += s;
      onStderr?.(s);
    });
    proc.on("error", (err) => reject(new Error(`Failed to start ${cmd}: ${err.message}`)));
    proc.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${cmd} exited with code ${code}: ${stderr.slice(-600)}`));
    });
  });
}

export async function probeMediaDuration(filePath) {
  const { stdout } = await runProcess("ffprobe", [
    "-v", "error",
    "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  const val = parseFloat(stdout.trim());
  return Number.isFinite(val) ? val : 0;
}

export async function probeHasAudio(filePath) {
  const { stdout } = await runProcess("ffprobe", [
    "-v", "error",
    "-select_streams", "a",
    "-show_entries", "stream=codec_type",
    "-of", "csv=p=0",
    filePath,
  ]);
  return stdout.trim().length > 0;
}

/**
 * Extract the exact last clear frame of a generated video clip so the NEXT clip
 * starts from that exact visual frame (eliminates jarring cuts & irrational jumps).
 */
export async function extractLastFrame(videoPath, outImagePath) {
  fs.mkdirSync(path.dirname(outImagePath), { recursive: true });
  await runProcess("ffmpeg", [
    "-y",
    "-sseof", "-0.12",
    "-i", videoPath,
    "-update", "1",
    "-frames:v", "1",
    "-q:v", "2",
    outImagePath,
  ]);
  if (!fs.existsSync(outImagePath)) {
    throw new Error("FFmpeg did not produce last-frame image.");
  }
  return outImagePath;
}

/**
 * Extract text output from a Gemini Interactions API response object.
 * Supports current v1/v1beta `steps[].type === "model_output"` schema plus fallbacks.
 */
export function extractInteractionText(interaction) {
  if (!interaction || typeof interaction !== "object") return "";
  if (typeof interaction.output_text === "string" && interaction.output_text.trim()) {
    return interaction.output_text;
  }

  const parts = [];
  if (Array.isArray(interaction.steps)) {
    for (const step of interaction.steps) {
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === "text" && typeof item.text === "string") {
            parts.push(item.text);
          }
        }
      }
    }
  }

  if (!parts.length && Array.isArray(interaction.outputs)) {
    for (const item of interaction.outputs) {
      if (item?.type === "text" && typeof item.text === "string") {
        parts.push(item.text);
      }
    }
  }

  return parts.join("");
}

/**
 * Extract video content item `{ data, uri, mime_type }` from a Gemini Interactions API response.
 */
export function extractInteractionVideo(interaction) {
  if (!interaction || typeof interaction !== "object") return null;

  if (interaction.output_video && (interaction.output_video.data || interaction.output_video.uri)) {
    return interaction.output_video;
  }

  if (Array.isArray(interaction.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i--) {
      const step = interaction.steps[i];
      if (step?.type === "model_output" && Array.isArray(step.content)) {
        for (const item of step.content) {
          if (item?.type === "video" && (item.data || item.uri)) {
            return item;
          }
        }
      }
    }
  }

  if (Array.isArray(interaction.outputs)) {
    for (const item of interaction.outputs) {
      if (item?.type === "video" && (item.data || item.uri)) {
        return item;
      }
    }
  }

  return null;
}

/**
 * Build the official Interactions API payload for Storyboard Planning.
 */
export function buildStoryboardInteractionPayload({
  concept,
  totalSeconds = 60,
  clipSeconds = 10,
  style = "Cinematic 4K, smooth camera motion, natural lighting",
  aspectRatio = "16:9",
  startImageBase64 = null,
  startImageMime = "image/jpeg",
  textModel = DEFAULT_TEXT_MODEL,
}) {
  const model = normalizeTextModel(textModel);
  const clipDur = Math.max(3, Math.min(15, Number(clipSeconds) || 10));
  const targetSec = Math.max(6, Math.min(180, Number(totalSeconds) || 60));
  const numClips = Math.max(2, Math.min(20, Math.ceil(targetSec / clipDur)));

  const systemInstruction = [
    "You are an expert Film Director & AI Video Continuity Supervisor for Gemini Omni Video and Veo.",
    "Your job is to turn a single user video idea into a strictly continuous, smoothly flowing multi-clip storyboard.",
    "Because each clip is generated sequentially and anchored to the LAST FRAME of the previous clip (plus the original reference image when provided):",
    "- Maintain 100% consistent subject appearance, wardrobe, environment, time of day, lighting, and color grading across ALL clips.",
    "- Every clip N must end in a clear, natural physical pose and camera position that flows seamlessly into clip N+1's opening motion.",
    "- Avoid abrupt teleportation, sudden outfit changes, or contradictory locations.",
    "- Write vivid, concrete visual and motion descriptions (subject action, camera movement, lighting, atmosphere).",
    "- Keep all content tasteful, artistic, and safe for standard cinematic video generation.",
  ].join("\n");

  const userText = [
    `USER IDEA: ${concept.trim()}`,
    `TARGET TOTAL DURATION: ${targetSec} seconds (${numClips} continuous clips of ${clipDur}s each)`,
    `VISUAL STYLE: ${style}`,
    `ASPECT RATIO: ${aspectRatio}`,
    startImageBase64
      ? `NOTE: A starting reference image is attached. Match its exact subject, setting, and lighting in Clip 1 and preserve full visual continuity through Clip ${numClips}.`
      : "",
    `Return JSON with title, globalBible, and exactly ${numClips} continuous scenes.`,
  ].filter(Boolean).join("\n");

  const input = [{ type: "text", text: userText }];
  if (startImageBase64) {
    input.push({
      type: "image",
      data: startImageBase64,
      mime_type: startImageMime || "image/jpeg",
    });
  }

  return {
    model,
    clipDur,
    targetSec,
    numClips,
    payload: {
      model,
      system_instruction: systemInstruction,
      input,
      generation_config: {
        temperature: 0.7,
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            title: { type: "string" },
            globalBible: { type: "string" },
            scenes: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  index: { type: "integer" },
                  timeRange: { type: "string" },
                  cameraMove: { type: "string" },
                  actionPrompt: { type: "string" },
                  endState: { type: "string" },
                },
                required: ["index", "timeRange", "cameraMove", "actionPrompt", "endState"],
              },
            },
          },
          required: ["title", "globalBible", "scenes"],
        },
      },
    },
  };
}

/**
 * Step 1: Use Gemini Interactions API (`POST /v1beta/interactions`) to split the user's idea
 * into a cohesive, shot-by-shot continuous storyboard with a locked Global Visual Bible.
 */
export async function generateStoryboard({
  apiKey,
  concept,
  totalSeconds = 60,
  clipSeconds = 10,
  style = "Cinematic 4K, smooth camera motion, natural lighting",
  aspectRatio = "16:9",
  startImageBase64 = null,
  startImageMime = "image/jpeg",
  textModel = DEFAULT_TEXT_MODEL,
}) {
  if (!apiKey) throw new Error("Gemini API Key is required.");
  if (!concept || !concept.trim()) throw new Error("Enter your video concept / prompt first.");

  const { model, clipDur, targetSec, payload } = buildStoryboardInteractionPayload({
    concept,
    totalSeconds,
    clipSeconds,
    style,
    aspectRatio,
    startImageBase64,
    startImageMime,
    textModel,
  });

  const res = await fetch(`${GEMINI_V1BETA_BASE}/interactions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
      "Api-Revision": INTERACTIONS_API_REVISION,
    },
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      data?.error?.message || `Gemini Interactions Storyboard API error (${res.status}) for model ${model}`,
    );
  }

  const rawText = extractInteractionText(data);
  const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error("Gemini Interactions API returned invalid JSON for storyboard. Raw: " + cleaned.slice(0, 260));
  }

  if (!Array.isArray(parsed.scenes) || !parsed.scenes.length) {
    throw new Error("Storyboard contained no scenes.");
  }

  return {
    title: parsed.title || "Untitled Continuous Video",
    globalBible: parsed.globalBible || style,
    clipSeconds: clipDur,
    totalSeconds: targetSec,
    aspectRatio,
    plannerModel: model,
    scenes: parsed.scenes.map((s, idx) => ({
      index: idx + 1,
      timeRange: s.timeRange || `${idx * clipDur}s - ${(idx + 1) * clipDur}s`,
      cameraMove: s.cameraMove || "Smooth cinematic tracking",
      actionPrompt: s.actionPrompt || s.prompt || "",
      endState: s.endState || "",
    })),
  };
}

/**
 * Build the official Interactions API payload for Gemini Omni 1.2 Flash video generation.
 */
export function buildOmniClipInteractionPayload({
  videoModel = DEFAULT_VIDEO_MODEL,
  prompt,
  imagePath = null,
  referenceImagePath = null,
  aspectRatio = "16:9",
  durationSeconds = 10,
  resolution = "720p",
  background = true,
}) {
  const model = normalizeVideoModel(videoModel);
  const dur = Math.max(3, Math.min(15, Math.round(Number(durationSeconds) || 10)));
  const validRes = ["360p", "720p", "1080p", "4k"].includes(resolution) ? resolution : "720p";
  const validAspect = aspectRatio === "9:16" ? "9:16" : "16:9";

  const hasStartFrame = Boolean(imagePath && fs.existsSync(imagePath));
  const hasDistinctRef = Boolean(
    referenceImagePath &&
    fs.existsSync(referenceImagePath) &&
    (!hasStartFrame || path.resolve(referenceImagePath) !== path.resolve(imagePath)),
  );

  let input;
  if (hasStartFrame && hasDistinctRef) {
    input = [
      {
        type: "image",
        data: fs.readFileSync(imagePath).toString("base64"),
        mime_type: getMimeFromPath(imagePath),
      },
      {
        type: "image",
        data: fs.readFileSync(referenceImagePath).toString("base64"),
        mime_type: getMimeFromPath(referenceImagePath),
      },
      {
        type: "text",
        text: `Use the first image as the exact starting frame of this video clip, and keep the subject's identity, face, and wardrobe strictly consistent with the second reference image. ${prompt}`,
      },
    ];
  } else if (hasStartFrame) {
    input = [
      {
        type: "image",
        data: fs.readFileSync(imagePath).toString("base64"),
        mime_type: getMimeFromPath(imagePath),
      },
      {
        type: "text",
        text: `Use this image as the exact starting frame of this video clip. ${prompt}`,
      },
    ];
  } else {
    input = prompt;
  }

  return {
    model,
    durationSeconds: dur,
    resolution: validRes,
    aspectRatio: validAspect,
    payload: {
      model,
      input,
      background,
      response_format: {
        type: "video",
        aspect_ratio: validAspect,
        duration: `${dur}s`,
        resolution: validRes,
      },
    },
  };
}

/**
 * Step 2A (Recommended): Generate a single video clip (3s–15s) via Gemini Interactions API
 * using `gemini-omni-1.2-flash` with background polling, first-frame anchoring, and optional
 * persistent character reference image.
 */
export async function generateOmniClip({
  apiKey,
  videoModel = DEFAULT_VIDEO_MODEL,
  prompt,
  imagePath = null,
  referenceImagePath = null,
  aspectRatio = "16:9",
  durationSeconds = 10,
  resolution = "720p",
  outVideoPath,
  onStatus,
}) {
  if (!apiKey) throw new Error("Gemini API Key is required.");
  fs.mkdirSync(path.dirname(outVideoPath), { recursive: true });

  const { model, durationSeconds: dur, payload } = buildOmniClipInteractionPayload({
    videoModel,
    prompt,
    imagePath,
    referenceImagePath,
    aspectRatio,
    durationSeconds,
    resolution,
    background: true,
  });

  onStatus?.(`Submitting ${dur}s clip to ${model} (Interactions API)...`);
  const createRes = await fetch(`${GEMINI_V1BETA_BASE}/interactions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
      "Api-Revision": INTERACTIONS_API_REVISION,
    },
    body: JSON.stringify(payload),
  });

  let interaction = await createRes.json().catch(() => ({}));
  if (!createRes.ok) {
    throw new Error(
      interaction?.error?.message ||
        `Gemini Omni Interactions API error (${createRes.status}): ${JSON.stringify(interaction).slice(0, 260)}`,
    );
  }

  const interactionId = interaction.id;
  if (interaction.status === "in_progress" || interaction.status === "queued") {
    if (!interactionId) {
      throw new Error("Background interaction started without an interaction ID.");
    }
    onStatus?.(`Interaction ${interactionId.slice(-10)} queued. Rendering ${dur}s clip...`);

    for (let attempt = 1; attempt <= 120; attempt++) {
      await new Promise((r) => setTimeout(r, 5000));
      const pollRes = await fetch(
        `${GEMINI_V1BETA_BASE}/interactions/${encodeURIComponent(interactionId)}`,
        {
          headers: {
            "x-goog-api-key": apiKey,
            "Api-Revision": INTERACTIONS_API_REVISION,
          },
        },
      );
      interaction = await pollRes.json().catch(() => ({}));
      if (!pollRes.ok) {
        throw new Error(interaction?.error?.message || `Interaction poll failed (${pollRes.status})`);
      }
      if (interaction.status !== "in_progress" && interaction.status !== "queued") {
        break;
      }
      onStatus?.(`Rendering with ${model}... (${attempt * 5}s elapsed, status: ${interaction.status})`);
    }
  }

  if (interaction.status === "in_progress" || interaction.status === "queued") {
    throw new Error(`Gemini Omni clip timed out while ${interaction.status}.`);
  }
  if (interaction.status === "failed" || interaction.status === "cancelled") {
    throw new Error(
      interaction?.error?.message || `Gemini Omni generation ${interaction.status} (id: ${interactionId || "unknown"}).`,
    );
  }

  const videoItem = extractInteractionVideo(interaction);
  if (videoItem?.data) {
    fs.writeFileSync(outVideoPath, Buffer.from(videoItem.data, "base64"));
    onStatus?.(`Saved ${dur}s clip from ${model}.`);
    return outVideoPath;
  }

  if (videoItem?.uri) {
    onStatus?.("Downloading rendered Omni video clip...");
    const dlRes = await fetch(videoItem.uri, {
      headers: { "x-goog-api-key": apiKey },
    });
    if (!dlRes.ok) {
      throw new Error(`Failed to download Omni video clip (${dlRes.status})`);
    }
    fs.writeFileSync(outVideoPath, Buffer.from(await dlRes.arrayBuffer()));
    return outVideoPath;
  }

  const textNote = extractInteractionText(interaction);
  throw new Error(
    textNote
      ? `${model} returned text instead of video: ${textNote.slice(0, 260)}`
      : `${model} completed (status: ${interaction.status || "unknown"}) without returning video data.`,
  );
}

/**
 * Step 2B (Optional Secondary Engine): Generate a single Veo 3.1 clip via `predictLongRunning`.
 */
export async function generateVeoClip({
  apiKey,
  veoModel = "veo-3.1-fast-generate-preview",
  prompt,
  imagePath = null,
  aspectRatio = "16:9",
  durationSeconds = 8,
  resolution = "720p",
  outVideoPath,
  onStatus,
}) {
  if (!apiKey) throw new Error("Gemini API Key is required.");
  fs.mkdirSync(path.dirname(outVideoPath), { recursive: true });

  const instance = { prompt };
  if (imagePath && fs.existsSync(imagePath)) {
    instance.image = {
      bytesBase64Encoded: fs.readFileSync(imagePath).toString("base64"),
      mimeType: getMimeFromPath(imagePath),
    };
  }

  // Veo 3.1 supports 4, 6, or 8 second clips
  const rawDur = Number(durationSeconds) || 8;
  const veoDur = rawDur <= 5 ? 4 : rawDur <= 7 ? 6 : 8;
  const veoRes = resolution === "1080p" ? "1080p" : "720p";

  const parameters = {
    sampleCount: 1,
    aspectRatio,
    durationSeconds: veoDur,
    resolution: veoRes,
  };

  onStatus?.(`Submitting ${veoDur}s clip to ${veoModel}...`);
  const startRes = await fetch(
    `${GEMINI_V1BETA_BASE}/models/${encodeURIComponent(veoModel)}:predictLongRunning`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({ instances: [instance], parameters }),
    },
  );

  const startData = await startRes.json().catch(() => ({}));
  if (!startRes.ok || !startData.name) {
    throw new Error(
      startData?.error?.message || `Veo API start error (${startRes.status}): ${JSON.stringify(startData).slice(0, 260)}`,
    );
  }

  const opName = startData.name;
  onStatus?.(`Operation started (${opName.split("/").pop()}). Waiting for Veo render...`);

  let pollData = null;
  for (let attempt = 1; attempt <= 90; attempt++) {
    await new Promise((r) => setTimeout(r, 6000));
    const pollRes = await fetch(`${GEMINI_V1BETA_BASE}/${opName}`, {
      headers: { "x-goog-api-key": apiKey },
    });
    pollData = await pollRes.json().catch(() => ({}));
    if (!pollRes.ok) {
      throw new Error(pollData?.error?.message || `Veo poll failed (${pollRes.status})`);
    }
    if (pollData.done) break;
    onStatus?.(`Rendering with Veo... (${attempt * 6}s elapsed)`);
  }

  if (!pollData?.done) throw new Error("Veo operation timed out.");
  if (pollData.error) throw new Error(pollData.error.message || "Veo generation failed.");

  const sample =
    pollData?.response?.generateVideoResponse?.generatedSamples?.[0] ||
    pollData?.response?.generatedSamples?.[0];

  const videoUri = sample?.video?.uri;
  const inlineB64 = sample?.video?.bytesBase64Encoded;

  if (inlineB64) {
    fs.writeFileSync(outVideoPath, Buffer.from(inlineB64, "base64"));
    onStatus?.("Saved clip directly from Veo response.");
    return outVideoPath;
  }

  if (!videoUri) {
    const reasons = pollData?.response?.generateVideoResponse?.raiMediaFilteredReasons;
    if (Array.isArray(reasons) && reasons.length) {
      throw new Error(`Veo safety filter blocked this clip: ${reasons.join("; ")}`);
    }
    throw new Error("Veo completed without returning a downloadable video URI.");
  }

  onStatus?.("Downloading rendered Veo clip...");
  const dlRes = await fetch(videoUri, {
    headers: { "x-goog-api-key": apiKey },
  });
  if (!dlRes.ok) {
    throw new Error(`Failed to download Veo clip (${dlRes.status})`);
  }
  const buf = Buffer.from(await dlRes.arrayBuffer());
  fs.writeFileSync(outVideoPath, buf);
  return outVideoPath;
}

/**
 * Step 3: Merge all clips into one smooth final MP4 using FFmpeg!
 * - Normalizes resolution, pixel format & 30fps across every clip
 * - Mode "seamless": trims 0.08s duplicate join frame from clips 2..N so last-frame chains flow with ZERO stutter
 * - Mode "crossfade": smooth FFmpeg xfade dissolve between clips
 * - Optional background audio track (trimmed & softly faded out to exact final duration)
 * - Optional targetSeconds trim (e.g., exact 60.0s)
 */
export async function mergeClips({
  clipPaths,
  outVideoPath,
  transition = "seamless", // "seamless" | "crossfade"
  crossfadeSec = 0.45,
  audioPath = null,
  targetSeconds = 0,
  width = 1280,
  height = 720,
  fps = 30,
  onStatus,
}) {
  if (!Array.isArray(clipPaths) || clipPaths.length === 0) {
    throw new Error("No video clips provided to merge.");
  }
  for (const p of clipPaths) {
    if (!fs.existsSync(p)) throw new Error(`Missing clip file: ${p}`);
  }
  fs.mkdirSync(path.dirname(outVideoPath), { recursive: true });

  onStatus?.(`Probing ${clipPaths.length} clip(s) with ffprobe...`);
  const durations = [];
  for (const p of clipPaths) {
    const d = await probeMediaDuration(p);
    durations.push(Math.max(0.5, d || 8));
  }

  const args = ["-y"];
  for (const p of clipPaths) args.push("-i", p);
  const hasExternalAudio = Boolean(audioPath && fs.existsSync(audioPath));
  if (hasExternalAudio) args.push("-i", audioPath);

  const filters = [];
  const normLabels = [];
  const trimDup = transition === "seamless" && clipPaths.length > 1 ? 0.08 : 0;

  for (let i = 0; i < clipPaths.length; i++) {
    const startTrim = i > 0 && trimDup > 0 ? `trim=start=${trimDup},setpts=PTS-STARTPTS,` : "setpts=PTS-STARTPTS,";
    filters.push(
      `[${i}:v]${startTrim}scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2:black,fps=${fps},format=yuv420p[v${i}]`,
    );
    normLabels.push(`[v${i}]`);
  }

  let finalVideoLabel = "[v0]";
  let estimatedTotalDur = durations[0];

  if (clipPaths.length > 1) {
    if (transition === "crossfade") {
      const fade = Math.max(0.15, Math.min(1.5, Number(crossfadeSec) || 0.45));
      let prevLabel = "[v0]";
      let offset = Math.max(0.2, durations[0] - fade);
      for (let i = 1; i < clipPaths.length; i++) {
        const outLbl = i === clipPaths.length - 1 ? "[vout]" : `[vx${i}]`;
        filters.push(
          `${prevLabel}[v${i}]xfade=transition=fade:duration=${fade.toFixed(2)}:offset=${offset.toFixed(2)}${outLbl}`,
        );
        prevLabel = outLbl;
        offset += Math.max(0.2, durations[i] - fade);
      }
      finalVideoLabel = "[vout]";
      estimatedTotalDur = offset + fade;
    } else {
      filters.push(`${normLabels.join("")}concat=n=${clipPaths.length}:v=1:a=0[vout]`);
      finalVideoLabel = "[vout]";
      estimatedTotalDur = durations.reduce((acc, d, idx) => acc + Math.max(0.2, d - (idx > 0 ? trimDup : 0)), 0);
    }
  }

  const finalDur = targetSeconds > 0 ? Math.min(targetSeconds, estimatedTotalDur) : estimatedTotalDur;

  if (hasExternalAudio) {
    const audioIdx = clipPaths.length;
    const fadeStart = Math.max(0, finalDur - 1.5);
    filters.push(
      `[${audioIdx}:a]atrim=0:${finalDur.toFixed(2)},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=0.4,afade=t=out:st=${fadeStart.toFixed(2)}:d=1.5[aout]`,
    );
  }

  args.push("-filter_complex", filters.join(";"));
  args.push("-map", finalVideoLabel);

  if (hasExternalAudio) {
    args.push("-map", "[aout]", "-c:a", "aac", "-b:a", "192k", "-shortest");
  } else {
    args.push("-an");
  }

  if (targetSeconds > 0) {
    args.push("-t", String(targetSeconds));
  }

  args.push(
    "-c:v", "libx264",
    "-preset", "medium",
    "-crf", "20",
    "-pix_fmt", "yuv420p",
    "-movflags", "+faststart",
    outVideoPath,
  );

  onStatus?.(`Merging ${clipPaths.length} clips (${transition}) with FFmpeg...`);
  await runProcess("ffmpeg", args);
  const actualDuration = await probeMediaDuration(outVideoPath);
  return { outVideoPath, durationSec: actualDuration, clipCount: clipPaths.length };
}

function getMergeDimensions(aspectRatio, resolution) {
  const vertical = aspectRatio === "9:16";
  if (resolution === "1080p") {
    return vertical ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 };
  }
  if (resolution === "360p") {
    return vertical ? { width: 360, height: 640 } : { width: 640, height: 360 };
  }
  return vertical ? { width: 720, height: 1280 } : { width: 1280, height: 720 };
}

/**
 * Full Automated Pipeline:
 * Takes an approved storyboard -> Generates Clip 1..N chained via Last-Frame Image-to-Video
 * (plus original subject reference anchor on Omni 1.2 Flash!) -> Merges all clips + optional audio
 * into one continuous 1-minute MP4.
 */
export async function runContinuousVideoPipeline({
  apiKey,
  storyboard,
  videoModel,
  veoModel,
  resolution = "720p",
  transition = "seamless",
  crossfadeSec = 0.45,
  startImagePath = null,
  audioPath = null,
  outputDir,
  onProgress,
}) {
  fs.mkdirSync(outputDir, { recursive: true });
  fs.writeFileSync(path.join(outputDir, "storyboard.json"), JSON.stringify(storyboard, null, 2), "utf8");

  const scenes = storyboard.scenes || [];
  if (!scenes.length) throw new Error("Storyboard has no scenes.");

  const chosenVideoModel = normalizeVideoModel(videoModel || veoModel || DEFAULT_VIDEO_MODEL);
  const useOmni = chosenVideoModel.toLowerCase().startsWith("gemini-omni");

  const clipPaths = [];
  const originalRefPath = startImagePath && fs.existsSync(startImagePath) ? startImagePath : null;
  let prevLastFramePath = originalRefPath;

  for (let i = 0; i < scenes.length; i++) {
    const sc = scenes[i];
    const num = i + 1;
    const clipOut = path.join(outputDir, `clip_${String(num).padStart(2, "0")}.mp4`);
    const lastFrameOut = path.join(outputDir, `clip_${String(num).padStart(2, "0")}_last.jpg`);

    // Continuity-locked prompt combining Global Visual Bible + Scene Action + End State
    const fullPrompt = [
      `VISUAL CONTINUITY BIBLE (maintain exact consistency): ${storyboard.globalBible}`,
      i > 0 ? "SEAMLESS CONTINUATION: Continue directly from the provided starting frame with smooth motion and zero jump cut." : "",
      `SCENE ${num}/${scenes.length} (${sc.timeRange}): ${sc.actionPrompt}`,
      sc.cameraMove ? `CAMERA MOTION: ${sc.cameraMove}` : "",
      sc.endState ? `END FRAME TRANSITION: Finish smoothly in this state — ${sc.endState}` : "",
    ].filter(Boolean).join("\n");

    onProgress?.({
      stage: "generating",
      currentClip: num,
      totalClips: scenes.length,
      percent: Math.round((i / (scenes.length + 1)) * 100),
      message: `Generating Clip ${num}/${scenes.length} via ${chosenVideoModel}${prevLastFramePath ? " (chained from previous frame)" : ""}...`,
    });

    const statusHandler = (msg) =>
      onProgress?.({
        stage: "generating",
        currentClip: num,
        totalClips: scenes.length,
        percent: Math.round(((i + 0.4) / (scenes.length + 1)) * 100),
        message: `Clip ${num}/${scenes.length}: ${msg}`,
      });

    if (useOmni) {
      await generateOmniClip({
        apiKey,
        videoModel: chosenVideoModel,
        prompt: fullPrompt,
        imagePath: prevLastFramePath,
        referenceImagePath: originalRefPath,
        aspectRatio: storyboard.aspectRatio || "16:9",
        durationSeconds: storyboard.clipSeconds || 10,
        resolution,
        outVideoPath: clipOut,
        onStatus: statusHandler,
      });
    } else {
      await generateVeoClip({
        apiKey,
        veoModel: chosenVideoModel,
        prompt: fullPrompt,
        imagePath: prevLastFramePath,
        aspectRatio: storyboard.aspectRatio || "16:9",
        durationSeconds: storyboard.clipSeconds || 8,
        resolution,
        outVideoPath: clipOut,
        onStatus: statusHandler,
      });
    }

    clipPaths.push(clipOut);

    if (i < scenes.length - 1) {
      onProgress?.({
        stage: "extracting",
        currentClip: num,
        totalClips: scenes.length,
        percent: Math.round(((i + 0.85) / (scenes.length + 1)) * 100),
        message: `Extracting final frame from Clip ${num} to chain Clip ${num + 1}...`,
      });
      await extractLastFrame(clipOut, lastFrameOut);
      prevLastFramePath = lastFrameOut;
    }
  }

  onProgress?.({
    stage: "merging",
    currentClip: scenes.length,
    totalClips: scenes.length,
    percent: 92,
    message: `Merging all ${clipPaths.length} clips into final continuous video...`,
  });

  const dims = getMergeDimensions(storyboard.aspectRatio || "16:9", resolution);
  const finalOut = path.join(outputDir, "final_merged_video.mp4");
  const mergeRes = await mergeClips({
    clipPaths,
    outVideoPath: finalOut,
    transition,
    crossfadeSec,
    audioPath,
    targetSeconds: storyboard.totalSeconds || 0,
    width: dims.width,
    height: dims.height,
    onStatus: (msg) => onProgress?.({ stage: "merging", percent: 95, message: msg }),
  });

  onProgress?.({
    stage: "done",
    currentClip: scenes.length,
    totalClips: scenes.length,
    percent: 100,
    message: `Done! Merged ${mergeRes.clipCount} clips (${mergeRes.durationSec.toFixed(1)}s) seamlessly.`,
  });

  return {
    finalVideoPath: finalOut,
    clipPaths,
    durationSec: mergeRes.durationSec,
    videoModel: chosenVideoModel,
  };
}
