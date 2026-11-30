const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execFile } = require("child_process");
const { promisify } = require("util");

const execFileAsync = promisify(execFile);

function resolveBinary(name) {
  if (process.platform === "win32") {
    const candidates = [
      `C:\\ffmpeg-8.1.2-essentials_build\\bin\\${name}.exe`,
      `C:\\ffmpeg\\bin\\${name}.exe`,
      `${name}.exe`,
    ];
    for (const c of candidates) {
      if (c.includes(":\\") && fs.existsSync(c)) return c;
    }
    return name;
  }
  return name;
}

const FFMPEG = resolveBinary("ffmpeg");
const FFPROBE = resolveBinary("ffprobe");

function findSystemFont() {
  const candidates =
    process.platform === "win32"
      ? ["C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/arial.ttf", "C:/Windows/Fonts/segoeui.ttf"]
      : [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
      ];
  for (const f of candidates) {
    if (fs.existsSync(f)) return f;
  }
  return "";
}

function escapeDrawtext(text) {
  return String(text || "")
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "")
    .replace(/%/g, "\\%")
    .replace(/\r?\n/g, " ")
    .slice(0, 90);
}

async function runFfmpeg(args, timeoutMs = 180000) {
  const { stdout, stderr } = await execFileAsync(FFMPEG, args, {
    timeout: timeoutMs,
    maxBuffer: 15 * 1024 * 1024,
  });
  return { stdout, stderr };
}

async function probeMedia(filePath) {
  try {
    const { stdout } = await execFileAsync(
      FFPROBE,
      ["-v", "quiet", "-print_format", "json", "-show_format", "-show_streams", filePath],
      { timeout: 15000 },
    );
    const info = JSON.parse(stdout || "{}");
    const vStream = (info.streams || []).find((s) => s.codec_type === "video");
    const aStream = (info.streams || []).find((s) => s.codec_type === "audio");
    const stat = fs.statSync(filePath);
    return {
      duration: Number(info.format?.duration || vStream?.duration || 0),
      width: Number(vStream?.width || 0),
      height: Number(vStream?.height || 0),
      codec: vStream?.codec_name || "unknown",
      hasAudio: Boolean(aStream),
      sizeBytes: stat.size,
    };
  } catch {
    const stat = fs.existsSync(filePath) ? fs.statSync(filePath) : { size: 0 };
    return { duration: 0, width: 0, height: 0, codec: "unknown", hasAudio: false, sizeBytes: stat.size };
  }
}

// Chain FFmpeg atempo filters for speeds outside [0.5, 2.0]
function buildAtempoChain(speed) {
  const filters = [];
  let remaining = speed;
  while (remaining > 2.0) {
    filters.push("atempo=2.0");
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    filters.push("atempo=0.5");
    remaining /= 0.5;
  }
  filters.push(`atempo=${remaining.toFixed(3)}`);
  return filters.join(",");
}

// ============================================================
// 1. REAL FFMPEG VIDEO EDITOR
// ============================================================
async function editVideo({
  inputPath,
  audioPath = null,
  outputDir,
  startSec = null,
  endSec = null,
  speed = 1,
  filter = "none",
  aspect = "original",
  overlayText = "",
  textPosition = "bottom",
  audioMode = "keep",
  reverse = false,
  outputFormat = "mp4",
}) {
  fs.mkdirSync(outputDir, { recursive: true });
  const meta = await probeMedia(inputPath);
  const id = crypto.randomBytes(5).toString("hex");
  const safeFormat = ["mp4", "gif", "mp3"].includes(outputFormat) ? outputFormat : "mp4";
  const filename = `edited_${Date.now()}_${id}.${safeFormat}`;
  const outPath = path.join(outputDir, filename);

  const args = ["-y"];

  // Trim start / end
  const start = startSec !== null && startSec !== "" && Number(startSec) > 0 ? Number(startSec) : null;
  const end = endSec !== null && endSec !== "" && Number(endSec) > 0 ? Number(endSec) : null;
  if (start !== null) args.push("-ss", String(start));
  args.push("-i", inputPath);
  if (end !== null && (start === null || end > start)) {
    const dur = start !== null ? end - start : end;
    args.push("-t", String(dur));
  }

  // Optional custom audio replacement/mix input
  const hasCustomAudio = Boolean(audioPath && fs.existsSync(audioPath));
  if (hasCustomAudio) {
    args.push("-i", audioPath);
  }

  // Audio extraction to MP3
  if (safeFormat === "mp3") {
    args.push("-vn", "-c:a", "libmp3lame", "-q:a", "2", outPath);
    await runFfmpeg(args);
    return {
      filename,
      filePath: outPath,
      url: `/outputs/videos/${filename}`,
      format: "mp3",
      meta: await probeMedia(outPath),
    };
  }

  // Build video filter chain
  const vFilters = [];

  // Aspect ratio / resize
  if (aspect === "9:16") {
    vFilters.push("scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280");
  } else if (aspect === "16:9") {
    vFilters.push("scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720");
  } else if (aspect === "1:1") {
    vFilters.push("scale=1080:1080:force_original_aspect_ratio=increase,crop=1080:1080");
  } else if (aspect === "720p") {
    vFilters.push("scale=-2:720");
  } else {
    // Ensure even dimensions required by H.264 yuv420p
    vFilters.push("scale=trunc(iw/2)*2:trunc(ih/2)*2");
  }

  // Visual / Color grading filters
  const colorMap = {
    cinematic: "eq=contrast=1.18:brightness=-0.03:saturation=1.22,curves=preset=cross_process",
    bw: "hue=s=0,eq=contrast=1.15",
    vintage: "colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,eq=contrast=1.08",
    neon: "eq=contrast=1.25:saturation=1.85:brightness=0.02",
    warm: "colorbalance=rs=.12:gs=.04:bs=-.10,eq=saturation=1.15",
    cool: "colorbalance=rs=-.10:gs=.02:bs=.14,eq=contrast=1.08",
    sharpen: "unsharp=5:5:1.2:5:5:0.0",
    blur: "boxblur=4:2",
    mirror: "hflip",
  };
  if (colorMap[filter]) vFilters.push(colorMap[filter]);

  // Speed adjustment
  const spd = Math.min(4, Math.max(0.25, Number(speed) || 1));
  if (Math.abs(spd - 1) > 0.02) {
    vFilters.push(`setpts=${(1 / spd).toFixed(4)}*PTS`);
  }

  // Reverse video
  if (reverse) {
    vFilters.push("reverse");
  }

  // Text / Watermark overlay
  if (overlayText && overlayText.trim()) {
    const safeTxt = escapeDrawtext(overlayText.trim());
    const yExpr =
      textPosition === "top" ? "44" : textPosition === "center" ? "(h-text_h)/2" : "h-text_h-48";
    const fontPath = findSystemFont();
    const fontArg = fontPath ? `fontfile='${fontPath.replace(/:/g, "\\:")}':` : "";
    vFilters.push(
      `drawtext=${fontArg}text='${safeTxt}':fontcolor=white:fontsize=42:borderw=3:bordercolor=black@0.85:box=1:boxcolor=black@0.35:boxborderw=10:x=(w-text_w)/2:y=${yExpr}`,
    );
  }

  // GIF Export (high-quality palette)
  if (safeFormat === "gif") {
    vFilters.push("fps=12,scale=min(540\\,iw):-2:flags=lanczos,split[s0][s1];[s0]palettegen[p];[s1][p]paletteuse");
    args.push("-vf", vFilters.join(","), "-loop", "0", outPath);
    await runFfmpeg(args);
    return {
      filename,
      filePath: outPath,
      url: `/outputs/videos/${filename}`,
      format: "gif",
      meta: await probeMedia(outPath),
    };
  }

  // MP4 Export (H.264 + AAC)
  args.push("-vf", vFilters.join(","));

  if (audioMode === "mute") {
    args.push("-an");
  } else if (hasCustomAudio) {
    args.push("-map", "0:v:0", "-map", "1:a:0", "-shortest", "-c:a", "aac", "-b:a", "192k");
  } else if (meta.hasAudio) {
    const aFilters = [];
    if (Math.abs(spd - 1) > 0.02) aFilters.push(buildAtempoChain(spd));
    if (reverse) aFilters.push("areverse");
    if (audioMode === "boost") aFilters.push("volume=1.65");
    if (audioMode === "fade") aFilters.push("afade=t=in:st=0:d=1");
    if (aFilters.length > 0) args.push("-af", aFilters.join(","));
    args.push("-c:a", "aac", "-b:a", "192k");
  } else {
    args.push("-an");
  }

  args.push(
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "21",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    outPath,
  );

  await runFfmpeg(args);
  return {
    filename,
    filePath: outPath,
    url: `/outputs/videos/${filename}`,
    format: "mp4",
    meta: await probeMedia(outPath),
  };
}

// ============================================================
// 2. AI STORYBOARD / IMAGE-TO-VIDEO GENERATOR (Seconds, Minutes, or Hours!)
// Uses animated unique Ken Burns scenes + instant FFmpeg stream-copy loop for long durations!
// ============================================================
async function createVideoFromImages({
  scenes, // [{ imagePath, caption }]
  outputDir,
  aspect = "16:9",
  secPerScene = 4,
  targetDurationSec = null, // Supports seconds, minutes, or hours (up to 10 hours = 36000s)!
  withAmbientAudio = true,
}) {
  fs.mkdirSync(outputDir, { recursive: true });
  const dims =
    aspect === "9:16"
      ? { w: 720, h: 1280 }
      : aspect === "1:1"
        ? { w: 1080, h: 1080 }
        : { w: 1280, h: 720 };

  const fps = 24;
  const clampedTarget = targetDurationSec
    ? Math.min(36000, Math.max(2, Number(targetDurationSec)))
    : scenes.length * secPerScene;

  // Pick optimal per-scene length so short videos match exact duration without extra looping
  const effectiveSecPerScene =
    clampedTarget < scenes.length * secPerScene
      ? Math.max(1.5, clampedTarget / scenes.length)
      : Math.min(8, Math.max(2.5, Number(secPerScene) || 4));

  const framesPerScene = Math.round(effectiveSecPerScene * fps);
  const clipPaths = [];
  const tempId = crypto.randomBytes(4).toString("hex");
  const fontPath = findSystemFont();
  const basePath = path.join(outputDir, `tmp_base_${tempId}.mp4`);
  const concatFile = path.join(outputDir, `tmp_concat_${tempId}.txt`);

  const cleanupTemps = () => {
    for (const p of [concatFile, basePath, ...clipPaths]) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch { }
    }
  };

  try {
    // 1. Render each unique scene once with smooth Ken Burns zoom/pan motion
    for (let i = 0; i < scenes.length; i++) {
      const sc = scenes[i];
      const clipPath = path.join(outputDir, `tmp_clip_${tempId}_${i}.mp4`);
      const zoomExpr =
        i % 2 === 0
          ? `min(zoom+0.0014,1.15)`
          : `if(lte(zoom,1.0),1.14,max(1.001,zoom-0.0013))`;

      const fadeDur = Math.min(0.45, effectiveSecPerScene * 0.22);
      const filters = [
        `scale=${dims.w * 2}:${dims.h * 2}:force_original_aspect_ratio=increase`,
        `crop=${dims.w * 2}:${dims.h * 2}`,
        `zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${framesPerScene}:s=${dims.w}x${dims.h}:fps=${fps}`,
        `fade=t=in:st=0:d=${fadeDur.toFixed(2)}`,
        `fade=t=out:st=${Math.max(0.4, effectiveSecPerScene - fadeDur).toFixed(2)}:d=${fadeDur.toFixed(2)}`,
      ];

      if (sc.caption && sc.caption.trim()) {
        const safeCap = escapeDrawtext(sc.caption.trim());
        const fontArg = fontPath ? `fontfile='${fontPath.replace(/:/g, "\\:")}':` : "";
        filters.push(
          `drawtext=${fontArg}text='${safeCap}':fontcolor=white:fontsize=34:borderw=2:bordercolor=black@0.85:box=1:boxcolor=black@0.42:boxborderw=10:x=(w-text_w)/2:y=h-text_h-44`,
        );
      }

      const isLongForm = clampedTarget >= 180;
      const encodeArgs = isLongForm
        ? ["-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-maxrate", "1200k", "-bufsize", "2400k", "-pix_fmt", "yuv420p"]
        : ["-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-pix_fmt", "yuv420p"];

      await runFfmpeg([
        "-y",
        "-loop",
        "1",
        "-i",
        sc.imagePath,
        "-vf",
        filters.join(","),
        "-t",
        String(effectiveSecPerScene),
        ...encodeArgs,
        clipPath,
      ]);
      clipPaths.push(clipPath);
    }

    const baseDuration = scenes.length * effectiveSecPerScene;
    fs.writeFileSync(
      concatFile,
      clipPaths.map((p) => `file '${p.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n"),
    );

    // 2. Build seamless base loop clip (video + looping ambient synth audio)
    const baseArgs = ["-y", "-f", "concat", "-safe", "0", "-i", concatFile];
    if (withAmbientAudio) {
      const aFade = Math.min(1.0, baseDuration * 0.2);
      baseArgs.push(
        "-f",
        "lavfi",
        "-i",
        `aevalsrc=0.05*sin(2*PI*110*t)+0.035*sin(2*PI*164.81*t)+0.03*sin(2*PI*220*t)+0.02*sin(2*PI*277.18*t):d=${baseDuration}`,
        "-af",
        `afade=t=in:st=0:d=${aFade.toFixed(2)},afade=t=out:st=${Math.max(0.2, baseDuration - aFade).toFixed(2)}:d=${aFade.toFixed(2)}`,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-shortest",
      );
    } else {
      baseArgs.push("-c", "copy");
    }
    baseArgs.push(basePath);
    await runFfmpeg(baseArgs);

    // 3. Final output: stream-copy directly (or ultra-fast zero-reencode loop up to exact minutes/hours!)
    const filename = `aivid_${Date.now()}_${tempId}.mp4`;
    const outPath = path.join(outputDir, filename);

    if (clampedTarget > baseDuration + 0.5) {
      // Zero-reencode stream-copy loop: renders a 1-hour or 3-hour MP4 in seconds!
      await runFfmpeg(
        [
          "-y",
          "-stream_loop",
          "-1",
          "-i",
          basePath,
          "-t",
          String(clampedTarget),
          "-c",
          "copy",
          "-movflags",
          "+faststart",
          outPath,
        ],
        300000,
      );
    } else {
      await runFfmpeg([
        "-y",
        "-i",
        basePath,
        "-t",
        String(clampedTarget),
        "-c",
        "copy",
        "-movflags",
        "+faststart",
        outPath,
      ]);
    }

    cleanupTemps();
    return {
      filename,
      filePath: outPath,
      url: `/outputs/videos/${filename}`,
      requestedDurationSec: clampedTarget,
      meta: await probeMedia(outPath),
    };
  } catch (err) {
    cleanupTemps();
    throw err;
  }
}

// ============================================================
// 3. MERGE MULTIPLE VIDEO CLIPS
// ============================================================
async function mergeVideos({ inputPaths, outputDir, aspect = "16:9" }) {
  fs.mkdirSync(outputDir, { recursive: true });
  const dims = aspect === "9:16" ? { w: 720, h: 1280 } : aspect === "1:1" ? { w: 1080, h: 1080 } : { w: 1280, h: 720 };
  const tempId = crypto.randomBytes(4).toString("hex");
  const normalized = [];

  try {
    for (let i = 0; i < inputPaths.length; i++) {
      const tmp = path.join(outputDir, `tmp_norm_${tempId}_${i}.mp4`);
      const meta = await probeMedia(inputPaths[i]);
      const args = ["-y", "-i", inputPaths[i]];
      if (!meta.hasAudio) {
        args.push("-f", "lavfi", "-i", "anullsrc=r=44100:cl=stereo");
      }
      args.push(
        "-vf",
        `scale=${dims.w}:${dims.h}:force_original_aspect_ratio=decrease,pad=${dims.w}:${dims.h}:(ow-iw)/2:(oh-ih)/2:black,fps=30`,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "22",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-ar",
        "44100",
        "-ac",
        "2",
        "-shortest",
        tmp,
      );
      await runFfmpeg(args);
      normalized.push(tmp);
    }

    const concatFile = path.join(outputDir, `tmp_merge_${tempId}.txt`);
    fs.writeFileSync(
      concatFile,
      normalized.map((p) => `file '${p.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n"),
    );

    const filename = `merged_${Date.now()}_${tempId}.mp4`;
    const outPath = path.join(outputDir, filename);
    await runFfmpeg([
      "-y",
      "-f",
      "concat",
      "-safe",
      "0",
      "-i",
      concatFile,
      "-c",
      "copy",
      "-movflags",
      "+faststart",
      outPath,
    ]);

    try {
      fs.unlinkSync(concatFile);
    } catch { }
    for (const f of normalized) {
      try {
        fs.unlinkSync(f);
      } catch { }
    }

    return {
      filename,
      filePath: outPath,
      url: `/outputs/videos/${filename}`,
      meta: await probeMedia(outPath),
    };
  } catch (err) {
    for (const f of normalized) {
      try {
        fs.unlinkSync(f);
      } catch { }
    }
    throw err;
  }
}

// ============================================================
// 4. INFLUENCER / REELS EDIT MAKER (Photos/Videos + xfade Transitions + FX + Custom Audio)
// ============================================================
async function createInfluencerReelEdit({
  mediaFiles, // [{ path, isVideo }]
  audioPath = null,
  outputDir,
  targetDurationSec = 60,
  aspect = "9:16",
  vibe = "pink_neon", // pink_neon | cinematic | y2k_flash | moody | soft_glow
  transitionStyle = "mix", // mix | flash | slide | zoom | fade
  titleText = "",
  clipSeconds = 3.2,
}) {
  if (!Array.isArray(mediaFiles) || mediaFiles.length === 0) {
    throw new Error("Please upload at least 1 photo or video clip.");
  }
  fs.mkdirSync(outputDir, { recursive: true });

  const dims =
    aspect === "16:9"
      ? { w: 1280, h: 720 }
      : aspect === "1:1"
        ? { w: 1080, h: 1080 }
        : { w: 720, h: 1280 };

  const fps = 30;
  const targetSec = Math.min(300, Math.max(5, Number(targetDurationSec) || 60));
  const transDur = 0.45;
  const segDur = Math.max(1.8, Math.min(6, Number(clipSeconds) || 3.2));
  const stepDur = segDur - transDur;
  const neededClips = Math.min(24, Math.max(2, Math.ceil((targetSec + transDur) / stepDur)));

  const vibeFilters = {
    pink_neon: "eq=contrast=1.18:saturation=1.42:brightness=0.02,colorbalance=rs=.14:gs=-.04:bs=.12",
    cinematic: "eq=contrast=1.2:saturation=1.22:brightness=-0.02,curves=preset=cross_process",
    y2k_flash: "eq=contrast=1.26:saturation=1.55:brightness=0.04,unsharp=5:5:1.1:5:5:0",
    moody: "eq=contrast=1.24:saturation=0.88:brightness=-0.05,colorbalance=rs=-.06:gs=.02:bs=.12",
    soft_glow: "eq=contrast=1.06:saturation=1.18:brightness=0.05,colorbalance=rs=.08:gs=.02:bs=.06",
  };
  const gradeFilter = vibeFilters[vibe] || vibeFilters.pink_neon;

  const transPools = {
    mix: ["fadewhite", "smoothleft", "circleopen", "wipeup", "radial", "smoothright", "dissolve", "zoomin"],
    flash: ["fadewhite", "fade", "fadewhite", "dissolve"],
    slide: ["smoothleft", "smoothright", "smoothup", "smoothdown"],
    zoom: ["zoomin", "circleopen", "radial", "circleclose"],
    fade: ["fade", "dissolve"],
  };
  const pool = transPools[transitionStyle] || transPools.mix;

  const tempId = crypto.randomBytes(4).toString("hex");
  const clipPaths = [];
  const mergedNoAudio = path.join(outputDir, `tmp_reel_vid_${tempId}.mp4`);
  const fontPath = findSystemFont();

  const cleanup = () => {
    for (const p of [mergedNoAudio, ...clipPaths]) {
      try {
        if (fs.existsSync(p)) fs.unlinkSync(p);
      } catch {}
    }
  };

  try {
    // 1. Render up to 10 unique styled motion clips (reused cyclically if target duration is long)
    const uniqueCount = Math.min(10, Math.max(mediaFiles.length, Math.min(neededClips, mediaFiles.length * 2)));
    const uniqueClips = [];

    for (let i = 0; i < uniqueCount; i++) {
      const src = mediaFiles[i % mediaFiles.length];
      const clipPath = path.join(outputDir, `tmp_reel_seg_${tempId}_${i}.mp4`);
      const frames = Math.round(segDur * fps);

      if (src.isVideo) {
        const vf = [
          `scale=${dims.w}:${dims.h}:force_original_aspect_ratio=increase`,
          `crop=${dims.w}:${dims.h}`,
          `fps=${fps}`,
          gradeFilter,
          "vignette=PI/5",
        ].join(",");
        await runFfmpeg([
          "-y",
          "-stream_loop",
          "-1",
          "-i",
          src.path,
          "-t",
          String(segDur),
          "-vf",
          vf,
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "22",
          "-pix_fmt",
          "yuv420p",
          clipPath,
        ]);
      } else {
        // Dynamic zoom-in / zoom-out / slight pan motion on photos
        const zoomExpr =
          i % 3 === 0
            ? "min(zoom+0.0022,1.18)"
            : i % 3 === 1
              ? "if(lte(zoom,1.0),1.17,max(1.001,zoom-0.0020))"
              : "min(zoom+0.0018,1.15)";
        const xExpr =
          i % 2 === 0
            ? "iw/2-(iw/zoom/2)+sin(on/25)*18"
            : "iw/2-(iw/zoom/2)-sin(on/25)*18";

        const vf = [
          `scale=${dims.w * 2}:${dims.h * 2}:force_original_aspect_ratio=increase`,
          `crop=${dims.w * 2}:${dims.h * 2}`,
          `zoompan=z='${zoomExpr}':x='${xExpr}':y='ih/2-(ih/zoom/2)':d=${frames}:s=${dims.w}x${dims.h}:fps=${fps}`,
          gradeFilter,
          "vignette=PI/5",
        ].join(",");
        await runFfmpeg([
          "-y",
          "-loop",
          "1",
          "-i",
          src.path,
          "-t",
          String(segDur),
          "-vf",
          vf,
          "-c:v",
          "libx264",
          "-preset",
          "veryfast",
          "-crf",
          "22",
          "-pix_fmt",
          "yuv420p",
          clipPath,
        ]);
      }
      clipPaths.push(clipPath);
      uniqueClips.push(clipPath);
    }

    // 2. Chain clips with real FFmpeg xfade transitions (flash/slide/zoom/radial)
    const seq = [];
    const chainCount = Math.min(10, Math.max(2, neededClips));
    for (let i = 0; i < chainCount; i++) {
      seq.push(uniqueClips[i % uniqueClips.length]);
    }

    const xfadeInputs = [];
    for (const p of seq) xfadeInputs.push("-i", p);

    const filterParts = [];
    let prevLabel = "0:v";
    for (let i = 1; i < seq.length; i++) {
      const tr = pool[(i - 1) % pool.length];
      const offset = Number((i * stepDur).toFixed(3));
      const outLabel = i === seq.length - 1 ? "vout" : `v${i}`;
      filterParts.push(`[${prevLabel}][${i}:v]xfade=transition=${tr}:duration=${transDur}:offset=${offset}[${outLabel}]`);
      prevLabel = outLabel;
    }

    // Optional @handle / title overlay on final video stream
    let finalMap = "[vout]";
    if (titleText && titleText.trim()) {
      const safeTxt = escapeDrawtext(titleText.trim());
      const fontArg = fontPath ? `fontfile='${fontPath.replace(/:/g, "\\:")}':` : "";
      filterParts.push(
        `[vout]drawtext=${fontArg}text='${safeTxt}':fontcolor=white:fontsize=38:borderw=3:bordercolor=0xff2a7a@0.9:box=1:boxcolor=black@0.35:boxborderw=10:x=(w-text_w)/2:y=h-text_h-72[vtxt]`,
      );
      finalMap = "[vtxt]";
    }

    await runFfmpeg(
      [
        "-y",
        ...xfadeInputs,
        "-filter_complex",
        filterParts.join(";"),
        "-map",
        finalMap,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "21",
        "-pix_fmt",
        "yuv420p",
        mergedNoAudio,
      ],
      240000,
    );

    // 3. Match exact target duration (e.g., 60.0s = 1 min) + mix user's song (or upbeat synth beat)
    const filename = `reel_edit_${Date.now()}_${tempId}.mp4`;
    const outPath = path.join(outputDir, filename);

    const finalArgs = ["-y", "-stream_loop", "-1", "-i", mergedNoAudio];
    if (audioPath && fs.existsSync(audioPath)) {
      finalArgs.push("-stream_loop", "-1", "-i", audioPath);
      finalArgs.push(
        "-t",
        String(targetSec),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-af",
        `afade=t=in:st=0:d=0.8,afade=t=out:st=${Math.max(1, targetSec - 1.5).toFixed(2)}:d=1.5`,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
      );
    } else {
      // Built-in upbeat rhythmic synth pad if user didn't upload an MP3 yet
      finalArgs.push(
        "-f",
        "lavfi",
        "-i",
        `aevalsrc=0.06*(0.5+0.5*sin(2*PI*2*t))*(sin(2*PI*220*t)+0.6*sin(2*PI*277.18*t)+0.5*sin(2*PI*329.63*t)):d=${targetSec}`,
        "-t",
        String(targetSec),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-af",
        `afade=t=in:st=0:d=0.8,afade=t=out:st=${Math.max(1, targetSec - 1.5).toFixed(2)}:d=1.5`,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "160k",
      );
    }
    finalArgs.push("-movflags", "+faststart", outPath);

    await runFfmpeg(finalArgs);
    cleanup();

    return {
      filename,
      filePath: outPath,
      url: `/outputs/videos/${filename}`,
      vibe,
      transitionStyle,
      meta: await probeMedia(outPath),
    };
  } catch (err) {
    cleanup();
    throw err;
  }
}

module.exports = {
  FFMPEG,
  probeMedia,
  editVideo,
  createVideoFromImages,
  mergeVideos,
  createInfluencerReelEdit,
};
