const fs = require("fs");
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const DATA_DIR = path.join(ROOT_DIR, "data");
const SCREENSHOTS_DIR = path.join(DATA_DIR, "screenshots");
const BROWSER_PROFILE_DIR = path.join(DATA_DIR, "browser-profile");
const PROFILE_FILE = path.join(ROOT_DIR, "profile.json");
const DISCOVERED_FILE = path.join(DATA_DIR, "discovered-jobs.json");
const APPLIED_FILE = path.join(DATA_DIR, "applied-jobs.json");

function ensureDirs() {
  for (const dir of [DATA_DIR, SCREENSHOTS_DIR, BROWSER_PROFILE_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  ensureDirs();
  const tmp = `${filePath}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmp, filePath);
}

function loadProfile() {
  ensureDirs();
  return readJson(PROFILE_FILE, {});
}

function saveProfile(profile) {
  writeJsonAtomic(PROFILE_FILE, profile);
  return profile;
}

function loadDiscoveredJobs() {
  ensureDirs();
  return readJson(DISCOVERED_FILE, []);
}

function saveDiscoveredJobs(jobs) {
  writeJsonAtomic(DISCOVERED_FILE, jobs);
  return jobs;
}

function loadAppliedJobs() {
  ensureDirs();
  return readJson(APPLIED_FILE, []);
}

function saveAppliedJobs(records) {
  writeJsonAtomic(APPLIED_FILE, records);
  return records;
}

function normalizeJobKey(jobOrUrl) {
  const raw = typeof jobOrUrl === "string" ? jobOrUrl : jobOrUrl?.applyUrl || jobOrUrl?.url || "";
  try {
    const u = new URL(raw);
    u.hash = "";
    // Remove common tracking query params
    for (const p of ["utm_source", "utm_medium", "utm_campaign", "ref", "gh_src"]) {
      u.searchParams.delete(p);
    }
    return u.toString().replace(/\/+$/, "").toLowerCase();
  } catch {
    return String(raw).trim().toLowerCase();
  }
}

function hasAlreadyApplied(url) {
  const key = normalizeJobKey(url);
  if (!key) return false;
  const records = loadAppliedJobs();
  return records.some(
    (r) =>
      normalizeJobKey(r.applyUrl || r.url) === key &&
      ["submitted", "filled-dry-run"].includes(r.status),
  );
}

function recordApplication(entry) {
  const records = loadAppliedJobs();
  const key = normalizeJobKey(entry.applyUrl || entry.url);
  const existingIdx = records.findIndex(
    (r) => normalizeJobKey(r.applyUrl || r.url) === key,
  );
  const record = {
    id: entry.id || `app_${Date.now()}`,
    title: entry.title || "Unknown Role",
    company: entry.company || "Unknown Company",
    location: entry.location || "",
    salary: entry.salary || "",
    source: entry.source || "custom",
    url: entry.url || entry.applyUrl || "",
    applyUrl: entry.applyUrl || entry.url || "",
    matchScore: entry.matchScore ?? null,
    status: entry.status || "failed", // submitted | filled-dry-run | skipped | failed | captcha-paused
    filledFieldsCount: entry.filledFieldsCount || 0,
    unfilledRequired: entry.unfilledRequired || [],
    screenshot: entry.screenshot || null,
    notes: entry.notes || "",
    appliedAt: new Date().toISOString(),
  };

  if (existingIdx >= 0) {
    records[existingIdx] = record;
  } else {
    records.unshift(record);
  }
  saveAppliedJobs(records);
  return record;
}

function exportAppliedToCsv() {
  const records = loadAppliedJobs();
  const headers = [
    "Applied At",
    "Status",
    "Match Score",
    "Title",
    "Company",
    "Location",
    "Salary",
    "Source",
    "Filled Fields",
    "Apply URL",
    "Notes",
  ];
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = records.map((r) =>
    [
      r.appliedAt,
      r.status,
      r.matchScore ?? "",
      r.title,
      r.company,
      r.location,
      r.salary,
      r.source,
      r.filledFieldsCount,
      r.applyUrl || r.url,
      r.notes,
    ]
      .map(esc)
      .join(","),
  );
  return [headers.join(","), ...rows].join("\n");
}

function resolveResumeAbsolutePath(profile) {
  const raw = profile?.personal?.resumePath || "";
  if (!raw) return null;
  const resolved = path.isAbsolute(raw) ? raw : path.resolve(ROOT_DIR, raw);
  return fs.existsSync(resolved) ? resolved : null;
}

module.exports = {
  ROOT_DIR,
  DATA_DIR,
  SCREENSHOTS_DIR,
  BROWSER_PROFILE_DIR,
  PROFILE_FILE,
  ensureDirs,
  loadProfile,
  saveProfile,
  loadDiscoveredJobs,
  saveDiscoveredJobs,
  loadAppliedJobs,
  saveAppliedJobs,
  normalizeJobKey,
  hasAlreadyApplied,
  recordApplication,
  exportAppliedToCsv,
  resolveResumeAbsolutePath,
};
