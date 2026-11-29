const fs = require("fs");
const path = require("path");
const { DATA_DIR, ensureDirs } = require("./store");

const MEMORY_FILE = path.join(DATA_DIR, "learned-memory.json");

// Never auto-learn sensitive secrets like passwords, OTPs, or payment card info
const SENSITIVE_PATTERN =
  /\b(password|passwd|passcode|otp|one[- ]?time|cvv|cvc|security\s*code|card\s*number|credit\s*card|debit\s*card|expir|pin\s*number|atm\s*pin|secret|token|captcha)\b/i;

function isSensitiveField(meta) {
  const type = String(meta?.type || "").toLowerCase();
  if (type === "password" || type === "hidden" || type === "file") return true;
  const blob = `${meta?.label || ""} ${meta?.name || ""} ${meta?.id || ""} ${meta?.placeholder || ""} ${meta?.ariaLabel || ""}`;
  return SENSITIVE_PATTERN.test(blob);
}

function normalizeLabel(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[*():?.,/\\|[\]{}]+/g, " ")
    .replace(/\b(required|optional|please|enter|your|the|a|an|select|choose|type|provide)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenizeLabel(text) {
  return normalizeLabel(text)
    .split(" ")
    .filter((w) => w.length >= 2);
}

function loadMemory() {
  ensureDirs();
  try {
    if (!fs.existsSync(MEMORY_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(MEMORY_FILE, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMemory(entries) {
  ensureDirs();
  const tmp = `${MEMORY_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(entries, null, 2), "utf8");
  fs.renameSync(tmp, MEMORY_FILE);
  return entries;
}

/**
 * Learns one or more { label, name, placeholder, value, fieldType, domain } items
 * captured from an open browser window, deduplicating by normalized label key.
 */
function learnEntries(incomingList) {
  const list = Array.isArray(incomingList) ? incomingList : [incomingList];
  const memory = loadMemory();
  let added = 0;
  let updated = 0;

  for (const raw of list) {
    if (!raw || isSensitiveField(raw)) continue;
    const val = String(raw.value ?? "").trim();
    if (!val || val.length > 2500) continue;

    const rawLabel = (raw.label || raw.ariaLabel || raw.placeholder || raw.name || raw.id || "").trim();
    const norm = normalizeLabel(rawLabel);
    if (!norm || norm.length < 2) continue;

    const existing = memory.find((m) => m.normalizedLabel === norm);
    const now = new Date().toISOString();

    if (existing) {
      if (existing.value !== val) {
        existing.value = val;
        existing.updatedAt = now;
        updated++;
      }
      if (raw.domain && !existing.domains.includes(raw.domain)) {
        existing.domains.push(raw.domain);
      }
      existing.useCount = (existing.useCount || 1) + 1;
    } else {
      memory.unshift({
        id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        label: rawLabel.slice(0, 140),
        normalizedLabel: norm,
        tokens: tokenizeLabel(rawLabel),
        value: val,
        fieldType: raw.fieldType || raw.type || "text",
        domains: raw.domain ? [raw.domain] : [],
        useCount: 1,
        createdAt: now,
        updatedAt: now,
      });
      added++;
    }
  }

  saveMemory(memory);
  return { added, updated, total: memory.length, entries: memory };
}

function deleteMemoryEntry(id) {
  const memory = loadMemory();
  const next = memory.filter((m) => m.id !== id);
  saveMemory(next);
  return { deleted: memory.length - next.length, total: next.length };
}

/**
 * Finds the best matching learned answer for a form field currently showing
 * in a browser window using exact normalized match -> substring -> Jaccard token similarity.
 */
function findBestLearnedAnswer(fieldMeta, memoryList = null) {
  if (isSensitiveField(fieldMeta)) return null;
  const memory = memoryList || loadMemory();
  if (!memory.length) return null;

  const candidatesText = [
    fieldMeta.label,
    fieldMeta.ariaLabel,
    fieldMeta.placeholder,
    fieldMeta.name,
    fieldMeta.id,
  ]
    .filter(Boolean)
    .map((s) => normalizeLabel(s))
    .filter((s) => s.length >= 2);

  if (!candidatesText.length) return null;

  // 1. Exact normalized label match
  for (const cand of candidatesText) {
    const exact = memory.find((m) => m.normalizedLabel === cand);
    if (exact) return { value: exact.value, confidence: 1.0, matchedLabel: exact.label };
  }

  // 2. Fuzzy token similarity + containment
  let best = null;
  let bestScore = 0;

  for (const cand of candidatesText) {
    const candTokens = tokenizeLabel(cand);
    if (!candTokens.length) continue;
    const candSet = new Set(candTokens);

    for (const entry of memory) {
      const memTokens = entry.tokens?.length ? entry.tokens : tokenizeLabel(entry.label);
      if (!memTokens.length) continue;

      let overlap = 0;
      for (const t of memTokens) {
        if (candSet.has(t)) overlap++;
      }
      if (overlap === 0) continue;

      const unionSize = new Set([...candTokens, ...memTokens]).size;
      let score = overlap / unionSize;

      // Boost strong containment (e.g. "college name" inside "enter your college name")
      if (
        (cand.includes(entry.normalizedLabel) || entry.normalizedLabel.includes(cand)) &&
        Math.min(cand.length, entry.normalizedLabel.length) >= 5
      ) {
        score = Math.max(score, 0.82);
      }

      if (score > bestScore) {
        bestScore = score;
        best = entry;
      }
    }
  }

  if (best && bestScore >= 0.65) {
    return { value: best.value, confidence: Number(bestScore.toFixed(2)), matchedLabel: best.label };
  }
  return null;
}

module.exports = {
  MEMORY_FILE,
  isSensitiveField,
  normalizeLabel,
  loadMemory,
  saveMemory,
  learnEntries,
  deleteMemoryEntry,
  findBestLearnedAnswer,
};
