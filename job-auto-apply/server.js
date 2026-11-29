const fs = require("fs");
const path = require("path");
const express = require("express");
const cors = require("cors");
const multer = require("multer");

const {
  DATA_DIR,
  SCREENSHOTS_DIR,
  ensureDirs,
  loadProfile,
  saveProfile,
  loadDiscoveredJobs,
  saveDiscoveredJobs,
  loadAppliedJobs,
  exportAppliedToCsv,
  resolveResumeAbsolutePath,
} = require("./src/store");
const { discoverJobs, scrapeJobsFromSiteUrl } = require("./src/discovery");
const { launchPersistentBrowser, findSystemChromeExecutable } = require("./src/browser");
const { applyToJob } = require("./src/formFiller");
const { loadMemory, learnEntries, deleteMemoryEntry } = require("./src/memory");

ensureDirs();

const app = express();
const PORT = Number(process.env.JOB_PORT) || 4040;

app.use(cors());
app.use(express.json({ limit: "5mb" }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/screenshots", express.static(SCREENSHOTS_DIR));

// Resume PDF upload storage
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, DATA_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || ".pdf") || ".pdf";
      cb(null, `resume${ext.toLowerCase()}`);
    },
  }),
  limits: { fileSize: 15 * 1024 * 1024 },
});

// ============================================================
// LIVE LOGGING (SSE) & RUNNER STATE
// ============================================================
const sseClients = new Set();
const logHistory = [];

const runnerState = {
  running: false,
  paused: false,
  pauseReason: "",
  stopRequested: false,
  progress: { current: 0, total: 0, submitted: 0, dryRun: 0, skipped: 0, failed: 0 },
  pauseResolver: null,
};

function emitLog(message) {
  const entry = { ts: new Date().toISOString(), message };
  logHistory.push(entry);
  if (logHistory.length > 300) logHistory.shift();
  console.log(message);
  const payload = `data: ${JSON.stringify({ type: "log", entry })}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

function broadcastState() {
  const snapshot = {
    running: runnerState.running,
    paused: runnerState.paused,
    pauseReason: runnerState.pauseReason,
    progress: runnerState.progress,
  };
  const payload = `data: ${JSON.stringify({ type: "state", state: snapshot })}\n\n`;
  for (const res of sseClients) {
    res.write(payload);
  }
}

function waitForHumanResume(reason) {
  return new Promise((resolve) => {
    runnerState.paused = true;
    runnerState.pauseReason = reason;
    runnerState.pauseResolver = resolve;
    broadcastState();
  });
}

// ============================================================
// REST API ENDPOINTS
// ============================================================
app.get("/api/health", (_req, res) => {
  const profile = loadProfile();
  res.json({
    ok: true,
    chromeFound: Boolean(findSystemChromeExecutable()),
    chromePath: findSystemChromeExecutable(),
    resumeFound: Boolean(resolveResumeAbsolutePath(profile)),
    runner: {
      running: runnerState.running,
      paused: runnerState.paused,
      pauseReason: runnerState.pauseReason,
      progress: runnerState.progress,
    },
  });
});

app.get("/api/logs/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  res.write(`data: ${JSON.stringify({ type: "init", logs: logHistory })}\n\n`);
  sseClients.add(res);
  broadcastState();

  req.on("close", () => {
    sseClients.delete(res);
  });
});

app.get("/api/profile", (_req, res) => {
  res.json(loadProfile());
});

app.put("/api/profile", (req, res) => {
  try {
    const saved = saveProfile(req.body);
    emitLog("💾 Saved updated candidate profile & job preferences.");
    res.json({ ok: true, profile: saved });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/resume", upload.single("resume"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ ok: false, error: "No resume file uploaded." });
  }
  const profile = loadProfile();
  profile.personal = profile.personal || {};
  profile.personal.resumePath = `./data/${req.file.filename}`;
  saveProfile(profile);
  emitLog(`📎 Uploaded resume: ${req.file.originalname} → ./data/${req.file.filename}`);
  res.json({ ok: true, resumePath: profile.personal.resumePath, filename: req.file.filename });
});

app.get("/api/jobs", (_req, res) => {
  res.json(loadDiscoveredJobs());
});

app.post("/api/discover", async (_req, res) => {
  try {
    const profile = loadProfile();
    emitLog("🔎 Starting multi-platform job discovery & profile scoring...");
    const result = await discoverJobs(profile, emitLog);
    res.json({ ok: true, totalScanned: result.totalScanned, count: result.matched.length, jobs: result.matched });
  } catch (err) {
    emitLog(`❌ Discovery failed: ${err.message}`);
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/scan-site", async (req, res) => {
  const { url } = req.body || {};
  if (!url || !/^https?:\/\//i.test(url)) {
    return res.status(400).json({ ok: false, error: "Please provide a valid http(s) site URL." });
  }
  if (runnerState.running) {
    return res.status(409).json({ ok: false, error: "Auto-apply runner is currently active." });
  }

  let context;
  try {
    const profile = loadProfile();
    context = await launchPersistentBrowser({ headless: false });
    const found = await scrapeJobsFromSiteUrl(context, url.trim(), profile, emitLog);
    const existing = loadDiscoveredJobs();
    const merged = [...found, ...existing];
    saveDiscoveredJobs(merged);
    res.json({ ok: true, count: found.length, jobs: found });
  } catch (err) {
    emitLog(`❌ Site scan failed: ${err.message}`);
    res.status(500).json({ ok: false, error: err.message });
  } finally {
    if (context) await context.close().catch(() => {});
  }
});

app.post("/api/browser/login", async (req, res) => {
  const startUrl = req.body?.url || "https://www.linkedin.com/login";
  if (runnerState.running) {
    return res.status(409).json({ ok: false, error: "Stop the auto-apply runner before opening login browser." });
  }
  try {
    emitLog(`🔐 Opening persistent Chrome session at ${startUrl} — log in, then close the browser window when done.`);
    const context = await launchPersistentBrowser({ headless: false });
    const page = await context.newPage();
    await page.goto(startUrl, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
    context.on("close", () => emitLog("🔐 Login browser closed — sessions saved in data/browser-profile."));
    res.json({ ok: true, message: "Browser opened. Log in to your job portals and close the browser when finished." });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.post("/api/apply/start", async (req, res) => {
  if (runnerState.running) {
    return res.status(409).json({ ok: false, error: "Auto-apply runner is already running." });
  }

  const profile = loadProfile();
  const mode = req.body?.mode || profile?.automation?.mode || "dry-run";
  const directUrl = (req.body?.directUrl || "").trim();
  const jobIds = Array.isArray(req.body?.jobIds) ? req.body.jobIds : null;
  const maxApps = Number(req.body?.maxApplications || profile?.automation?.maxApplicationsPerRun || 15);

  let targets = [];
  if (directUrl && /^https?:\/\//i.test(directUrl)) {
    let host = "Direct Site";
    try {
      host = new URL(directUrl).hostname.replace(/^www\./, "");
    } catch {}
    targets = [
      {
        id: `direct_${Date.now()}`,
        title: req.body?.title || `Application on ${host}`,
        company: req.body?.company || host,
        location: "",
        salary: "",
        source: "direct-url",
        url: directUrl,
        applyUrl: directUrl,
        matchScore: 100,
      },
    ];
  } else {
    const discovered = loadDiscoveredJobs();
    if (jobIds && jobIds.length > 0) {
      const idSet = new Set(jobIds);
      targets = discovered.filter((j) => idSet.has(j.id));
    } else {
      targets = discovered.filter((j) => !j.alreadyApplied).slice(0, maxApps);
    }
  }

  if (targets.length === 0) {
    return res.status(400).json({
      ok: false,
      error: "No target jobs selected. Run Discover Jobs first or paste a direct job URL.",
    });
  }

  runnerState.running = true;
  runnerState.paused = false;
  runnerState.pauseReason = "";
  runnerState.stopRequested = false;
  runnerState.progress = {
    current: 0,
    total: targets.length,
    submitted: 0,
    dryRun: 0,
    skipped: 0,
    failed: 0,
  };
  broadcastState();

  res.json({ ok: true, queued: targets.length, mode });

  // Run asynchronously in background while streaming live logs to dashboard
  (async () => {
    let context;
    try {
      emitLog(
        `🤖 Auto-Apply Runner started (${mode.toUpperCase()}) — ${targets.length} job(s) queued.`,
      );
      context = await launchPersistentBrowser({
        headless: Boolean(profile?.automation?.headless),
      });

      const delayMs = Number(profile?.automation?.delayBetweenAppsMs ?? 4000);

      for (let i = 0; i < targets.length; i++) {
        if (runnerState.stopRequested) {
          emitLog("🛑 Runner stopped by user.");
          break;
        }
        const job = targets[i];
        runnerState.progress.current = i + 1;
        broadcastState();

        const result = await applyToJob(context, job, profile, {
          mode,
          log: emitLog,
          waitForHuman: waitForHumanResume,
        });

        if (result.status === "submitted") runnerState.progress.submitted++;
        else if (result.status === "filled-dry-run") runnerState.progress.dryRun++;
        else if (result.status === "skipped") runnerState.progress.skipped++;
        else runnerState.progress.failed++;
        broadcastState();

        if (i < targets.length - 1 && !runnerState.stopRequested && delayMs > 0) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }

      emitLog(
        `🏁 Run finished! Submitted: ${runnerState.progress.submitted} | Dry-Run Filled: ${runnerState.progress.dryRun} | Skipped: ${runnerState.progress.skipped} | Failed: ${runnerState.progress.failed}`,
      );
    } catch (err) {
      emitLog(`❌ Runner error: ${err.message}`);
    } finally {
      if (context) await context.close().catch(() => {});
      runnerState.running = false;
      runnerState.paused = false;
      runnerState.pauseReason = "";
      runnerState.pauseResolver = null;
      broadcastState();
    }
  })();
});

app.post("/api/apply/resume", (_req, res) => {
  if (runnerState.paused && runnerState.pauseResolver) {
    const fn = runnerState.pauseResolver;
    runnerState.paused = false;
    runnerState.pauseReason = "";
    runnerState.pauseResolver = null;
    broadcastState();
    emitLog("▶️ Resuming after human verification...");
    fn(true);
    return res.json({ ok: true });
  }
  res.json({ ok: false, error: "Runner is not paused." });
});

app.post("/api/apply/skip", (_req, res) => {
  if (runnerState.paused && runnerState.pauseResolver) {
    const fn = runnerState.pauseResolver;
    runnerState.paused = false;
    runnerState.pauseReason = "";
    runnerState.pauseResolver = null;
    broadcastState();
    emitLog("⏭️ Skipping paused job...");
    fn(false);
    return res.json({ ok: true });
  }
  res.json({ ok: false, error: "Runner is not paused." });
});

app.post("/api/apply/stop", (_req, res) => {
  runnerState.stopRequested = true;
  if (runnerState.paused && runnerState.pauseResolver) {
    const fn = runnerState.pauseResolver;
    runnerState.paused = false;
    runnerState.pauseReason = "";
    runnerState.pauseResolver = null;
    fn(false);
  }
  broadcastState();
  emitLog("🛑 Stop signal received — finishing current step...");
  res.json({ ok: true });
});

app.get("/api/applied", (_req, res) => {
  res.json(loadAppliedJobs());
});

app.get("/api/applied/csv", (_req, res) => {
  const csv = exportAppliedToCsv();
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", 'attachment; filename="applied-jobs.csv"');
  res.send(csv);
});

// ============================================================
// LEARNED WINDOW MEMORY & CHROME EXTENSION SYNC APIs
// ============================================================
app.get("/api/memory", (_req, res) => {
  res.json(loadMemory());
});

app.post("/api/memory/learn", (req, res) => {
  try {
    const items = Array.isArray(req.body) ? req.body : req.body?.entries || [req.body];
    const result = learnEntries(items);
    if (result.added > 0 || result.updated > 0) {
      emitLog(
        `🧠 Learned Memory updated: +${result.added} new, ${result.updated} updated (${result.total} total remembered fields).`,
      );
    }
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

app.delete("/api/memory/:id", (req, res) => {
  const result = deleteMemoryEntry(req.params.id);
  res.json({ ok: true, ...result });
});

app.get("/api/extension/bundle", (_req, res) => {
  res.json({
    ok: true,
    profile: loadProfile(),
    memory: loadMemory(),
  });
});

app.listen(PORT, () => {
  console.log(`\n🚀 Smart Job Auto-Fill & Auto-Apply Dashboard running at:`);
  console.log(`   👉 http://localhost:${PORT}\n`);
});
