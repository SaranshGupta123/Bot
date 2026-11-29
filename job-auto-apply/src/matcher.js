// ============================================================
// SMART JOB MATCHING & SCORING ENGINE
// Evaluates jobs on Role, Location/Work-Mode, Salary, Experience,
// Skills, and Exclude Rules (returns 0–100 score + reasons).
// ============================================================

const CURRENCY_TO_USD = {
  USD: 1,
  EUR: 1.09,
  GBP: 1.27,
  CAD: 0.72,
  AUD: 0.65,
  INR: 1 / 84,
};

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokenize(text) {
  return String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

/**
 * Parses salary strings like:
 *  - "$120,000 - $150,000"
 *  - "$120k - $160k"
 *  - "₹12 - 18 LPA" / "10-15 LPA"
 *  - "€65,000/yr"
 *  - "$50/hr" (annualized at 2080 hrs)
 */
function parseSalaryInfo(salaryText, rawMin = null, rawMax = null, rawCurrency = null) {
  if (Number.isFinite(rawMin) || Number.isFinite(rawMax)) {
    const currency = (rawCurrency || "USD").toUpperCase();
    return {
      min: Number(rawMin) || Number(rawMax) || 0,
      max: Number(rawMax) || Number(rawMin) || 0,
      currency,
      listed: true,
    };
  }

  const text = String(salaryText || "").trim();
  if (!text) return { min: 0, max: 0, currency: null, listed: false };

  let currency = "USD";
  if (/₹|inr|rs\.?|lpa|lakhs?/i.test(text)) currency = "INR";
  else if (/€|eur/i.test(text)) currency = "EUR";
  else if (/£|gbp/i.test(text)) currency = "GBP";
  else if (/cad/i.test(text)) currency = "CAD";
  else if (/aud/i.test(text)) currency = "AUD";

  const isLpa = /lpa|lakhs?/i.test(text);
  const isHourly = /\/hr|per\s*hour|hourly/i.test(text);
  const isMonthly = /\/mo|per\s*month|monthly/i.test(text);

  const matches = [...text.matchAll(/(\d+(?:[.,]\d+)?)\s*(k|lpa|lakhs?|m)?/gi)];
  const nums = [];
  for (const m of matches) {
    let val = parseFloat(m[1].replace(/,/g, ""));
    if (!Number.isFinite(val)) continue;
    const suffix = (m[2] || "").toLowerCase();
    if (suffix === "k") val *= 1000;
    else if (suffix === "lpa" || suffix.startsWith("lakh")) val *= 100000;
    else if (suffix === "m") val *= 1000000;
    else if (isLpa && val < 200) val *= 100000;

    if (isHourly && val < 500) val *= 2080;
    else if (isMonthly && val < 100000) val *= 12;

    if (val >= 1000) nums.push(Math.round(val));
  }

  if (nums.length === 0) return { min: 0, max: 0, currency: null, listed: false };
  return {
    min: Math.min(...nums),
    max: Math.max(...nums),
    currency,
    listed: true,
  };
}

function toUsdAnnual(amount, currency) {
  const rate = CURRENCY_TO_USD[(currency || "USD").toUpperCase()] || 1;
  return amount * rate;
}

function detectWorkMode(job) {
  const blob = `${job.title || ""} ${job.location || ""} ${job.workMode || ""} ${job.tags?.join(" ") || ""}`.toLowerCase();
  if (/\bremote\b|\banywhere\b|\bwfh\b|\bdistributed\b/.test(blob)) return "remote";
  if (/\bhybrid\b/.test(blob)) return "hybrid";
  return "onsite";
}

function extractRequiredYears(text) {
  const matches = [...String(text || "").matchAll(/(\d{1,2})\s*(?:\+|to|-|–)?\s*(?:\d{1,2})?\s*(?:years?|yrs?)\s+(?:of\s+)?experience/gi)];
  if (matches.length === 0) return null;
  const mins = matches.map((m) => parseInt(m[1], 10)).filter((n) => n >= 0 && n <= 25);
  return mins.length ? Math.min(...mins) : null;
}

function scoreJobAgainstProfile(job, profile) {
  const prefs = profile?.preferences || {};
  const titleLower = (job.title || "").toLowerCase();
  const companyLower = (job.company || "").toLowerCase();
  const locationLower = (job.location || "").toLowerCase();
  const descClean = stripHtml(job.description || "");
  const fullTextLower = `${titleLower} ${companyLower} ${locationLower} ${(job.tags || []).join(" ").toLowerCase()} ${descClean.toLowerCase()}`;

  const reasons = [];
  const warnings = [];
  let disqualified = false;

  // 1. Exclude checks (hard filters)
  for (const ex of prefs.excludeKeywords || []) {
    if (ex && titleLower.includes(ex.toLowerCase())) {
      disqualified = true;
      warnings.push(`Excluded keyword: "${ex}"`);
    }
  }
  for (const exComp of prefs.excludeCompanies || []) {
    if (exComp && companyLower.includes(exComp.toLowerCase())) {
      disqualified = true;
      warnings.push(`Excluded company: "${exComp}"`);
    }
  }

  // 2. Role Match (0–35 pts)
  let roleScore = 0;
  const targetRoles = (prefs.roles || []).filter(Boolean);
  let bestRoleMatched = null;
  for (const role of targetRoles) {
    const rLower = role.toLowerCase();
    if (titleLower.includes(rLower)) {
      roleScore = 35;
      bestRoleMatched = role;
      break;
    }
    const roleTokens = tokenize(rLower);
    const titleTokens = new Set(tokenize(titleLower));
    const overlap = roleTokens.filter((t) => titleTokens.has(t)).length;
    if (roleTokens.length > 0) {
      const ratio = overlap / roleTokens.length;
      const pts = Math.round(ratio * 32);
      if (pts > roleScore) {
        roleScore = pts;
        bestRoleMatched = role;
      }
    }
  }
  if (roleScore >= 25) {
    reasons.push(`Role match: ${bestRoleMatched}`);
  } else if (roleScore > 0) {
    reasons.push(`Partial role: ${bestRoleMatched}`);
  } else {
    warnings.push("Title does not closely match target roles");
  }

  // 3. Location & Work Mode Match (0–25 pts)
  const workMode = detectWorkMode(job);
  const allowedModes = (prefs.workModes || ["remote", "hybrid", "onsite"]).map((m) =>
    m.toLowerCase(),
  );
  let locationScore = 0;

  if (prefs.remoteOnly && workMode !== "remote") {
    disqualified = true;
    warnings.push("Not Remote (remoteOnly is ON)");
  } else if (!allowedModes.includes(workMode)) {
    warnings.push(`Work mode "${workMode}" not selected`);
  }

  const targetLocations = (prefs.locations || []).map((l) => l.toLowerCase()).filter(Boolean);
  const locationHit = targetLocations.find(
    (loc) => locationLower.includes(loc) || (loc === "remote" && workMode === "remote"),
  );

  if (workMode === "remote" && (targetLocations.includes("remote") || allowedModes.includes("remote"))) {
    // Check if US-only restriction conflicts with non-US user
    const userCountry = (profile?.personal?.country || "").toLowerCase();
    const isUsOnly = /\bus\s+only\b|\bunited\s+states\s+only\b|\busa\s+only\b/.test(locationLower);
    if (isUsOnly && userCountry && !/united states|usa|\bus\b/.test(userCountry)) {
      locationScore = 5;
      warnings.push("Restricted to US only");
    } else {
      locationScore = 25;
      reasons.push("Remote friendly");
    }
  } else if (locationHit) {
    locationScore = 25;
    reasons.push(`Location: ${job.location}`);
  } else if (targetLocations.length === 0) {
    locationScore = 15;
  } else {
    warnings.push(`Location mismatch (${job.location || "unspecified"})`);
  }

  // 4. Salary Match (0–15 pts)
  const salPref = prefs.salary || {};
  const parsedSalary = parseSalaryInfo(
    job.salary,
    job.salaryMin,
    job.salaryMax,
    job.salaryCurrency,
  );
  let salaryScore = 0;

  if (!parsedSalary.listed) {
    if (salPref.includeUnlistedSalary !== false) {
      salaryScore = 10;
    } else {
      disqualified = true;
      warnings.push("Salary not listed");
    }
  } else {
    const jobMaxUsd = toUsdAnnual(parsedSalary.max, parsedSalary.currency);
    const minWantedUsd = toUsdAnnual(salPref.minAnnual || 0, salPref.currency || "USD");
    if (!minWantedUsd || jobMaxUsd >= minWantedUsd * 0.9) {
      salaryScore = 15;
      reasons.push(`Salary fits (${job.salary || `${parsedSalary.currency} ${parsedSalary.max}`})`);
    } else {
      salaryScore = 0;
      warnings.push(`Below min salary (${job.salary})`);
    }
  }

  // 5. Skills Match (0–20 pts)
  const userSkills = (prefs.skills || []).filter(Boolean);
  const matchedSkills = [];
  for (const skill of userSkills) {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, "i");
    if (regex.test(fullTextLower)) {
      matchedSkills.push(skill);
    }
  }
  const skillScore =
    userSkills.length > 0
      ? Math.min(20, Math.round((matchedSkills.length / Math.min(6, userSkills.length)) * 20))
      : 10;
  if (matchedSkills.length > 0) {
    reasons.push(`Skills (${matchedSkills.length}): ${matchedSkills.slice(0, 5).join(", ")}`);
  }

  // 6. Experience Alignment (0–5 pts)
  let expScore = 5;
  const reqYears = extractRequiredYears(descClean);
  const userYears = Number(prefs.experience?.yearsTotal ?? 0);
  if (reqYears !== null) {
    if (userYears + 1 >= reqYears) {
      expScore = 5;
      reasons.push(`Exp fits (${reqYears}+ yrs)`);
    } else if (userYears + 2 >= reqYears) {
      expScore = 2;
      warnings.push(`Stretch exp (${reqYears}+ yrs requested)`);
    } else {
      expScore = 0;
      warnings.push(`Requires ${reqYears}+ yrs exp`);
    }
  }

  const totalScore = disqualified
    ? 0
    : Math.max(0, Math.min(100, roleScore + locationScore + salaryScore + skillScore + expScore));

  return {
    score: totalScore,
    disqualified,
    workMode,
    matchedSkills,
    reasons,
    warnings,
    breakdown: {
      role: roleScore,
      location: locationScore,
      salary: salaryScore,
      skills: skillScore,
      experience: expScore,
    },
  };
}

module.exports = {
  stripHtml,
  parseSalaryInfo,
  detectWorkMode,
  scoreJobAgainstProfile,
};
