const { scoreJobAgainstProfile, stripHtml } = require("./matcher");
const { normalizeJobKey, hasAlreadyApplied, saveDiscoveredJobs } = require("./store");

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function fetchJsonSafe(url, timeoutMs = 15000) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} from ${url}`);
  return res.json();
}

// 1. Remotive (Remote Tech Jobs API)
async function fetchRemotiveJobs(log) {
  try {
    const data = await fetchJsonSafe("https://remotive.com/api/remote-jobs?limit=150");
    const jobs = (data.jobs || []).map((j) => ({
      id: `remotive_${j.id}`,
      source: "remotive",
      title: j.title || "",
      company: j.company_name || "",
      location: j.candidate_required_location || "Remote",
      workMode: "remote",
      salary: j.salary || "",
      tags: Array.isArray(j.tags) ? j.tags : [],
      description: j.description || "",
      url: j.url || "",
      applyUrl: j.url || "",
      publishedAt: j.publication_date || "",
    }));
    log(`📡 Remotive: fetched ${jobs.length} jobs`);
    return jobs;
  } catch (err) {
    log(`⚠️ Remotive fetch skipped: ${err.message}`);
    return [];
  }
}

// 2. Arbeitnow (Tech & Remote Jobs API)
async function fetchArbeitnowJobs(log) {
  try {
    const data = await fetchJsonSafe("https://www.arbeitnow.com/api/job-board-api");
    const jobs = (data.data || []).map((j) => ({
      id: `arbeitnow_${j.slug}`,
      source: "arbeitnow",
      title: j.title || "",
      company: j.company_name || "",
      location: j.location || (j.remote ? "Remote" : ""),
      workMode: j.remote ? "remote" : "onsite",
      salary: "",
      tags: Array.isArray(j.tags) ? j.tags : [],
      description: j.description || "",
      url: j.url || "",
      applyUrl: j.url || "",
      publishedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : "",
    }));
    log(`📡 Arbeitnow: fetched ${jobs.length} jobs`);
    return jobs;
  } catch (err) {
    log(`⚠️ Arbeitnow fetch skipped: ${err.message}`);
    return [];
  }
}

// 3. Jobicy (Remote Jobs API with Salary Data)
async function fetchJobicyJobs(log) {
  try {
    const data = await fetchJsonSafe("https://jobicy.com/api/v2/remote-jobs?count=50");
    const jobs = (data.jobs || []).map((j) => {
      const sal =
        j.annualSalaryMin || j.annualSalaryMax
          ? `${j.salaryCurrency || "USD"} ${j.annualSalaryMin || ""}-${j.annualSalaryMax || ""}`
          : "";
      return {
        id: `jobicy_${j.id}`,
        source: "jobicy",
        title: j.jobTitle || "",
        company: j.companyName || "",
        location: j.jobGeo || "Remote",
        workMode: "remote",
        salary: sal,
        salaryMin: Number(j.annualSalaryMin) || null,
        salaryMax: Number(j.annualSalaryMax) || null,
        salaryCurrency: j.salaryCurrency || null,
        tags: Array.isArray(j.jobIndustry) ? j.jobIndustry : [],
        description: j.jobDescription || j.jobExcerpt || "",
        url: j.url || "",
        applyUrl: j.url || "",
        publishedAt: j.pubDate || "",
      };
    });
    log(`📡 Jobicy: fetched ${jobs.length} jobs`);
    return jobs;
  } catch (err) {
    log(`⚠️ Jobicy fetch skipped: ${err.message}`);
    return [];
  }
}

// 4. Greenhouse Public Company Boards (direct ATS forms — super clean to auto-fill!)
async function fetchGreenhouseBoard(slug, log) {
  try {
    const data = await fetchJsonSafe(
      `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`,
    );
    const jobs = (data.jobs || []).map((j) => ({
      id: `gh_${slug}_${j.id}`,
      source: `greenhouse:${slug}`,
      ats: "greenhouse",
      title: j.title || "",
      company: slug.charAt(0).toUpperCase() + slug.slice(1),
      location: j.location?.name || "",
      salary: "",
      tags: (j.departments || []).map((d) => d.name).filter(Boolean),
      description: j.content || "",
      url: j.absolute_url || "",
      applyUrl: j.absolute_url || "",
      publishedAt: j.updated_at || "",
    }));
    log(`🌱 Greenhouse (${slug}): fetched ${jobs.length} jobs`);
    return jobs;
  } catch (err) {
    log(`⚠️ Greenhouse (${slug}) skipped: ${err.message}`);
    return [];
  }
}

// 5. Lever Public Company Boards (direct ATS forms — super clean to auto-fill!)
async function fetchLeverBoard(slug, log) {
  try {
    const data = await fetchJsonSafe(
      `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`,
    );
    const list = Array.isArray(data) ? data : [];
    const jobs = list.map((j) => ({
      id: `lever_${slug}_${j.id}`,
      source: `lever:${slug}`,
      ats: "lever",
      title: j.text || "",
      company: slug.charAt(0).toUpperCase() + slug.slice(1),
      location: j.categories?.location || "",
      workMode: j.workplaceType || "",
      salary: j.salaryRange
        ? `${j.salaryRange.currency || "USD"} ${j.salaryRange.min || ""}-${j.salaryRange.max || ""}`
        : "",
      salaryMin: j.salaryRange?.min || null,
      salaryMax: j.salaryRange?.max || null,
      salaryCurrency: j.salaryRange?.currency || null,
      tags: [j.categories?.team, j.categories?.department, j.categories?.commitment].filter(Boolean),
      description: j.descriptionPlain || j.description || "",
      url: j.hostedUrl || "",
      applyUrl: j.applyUrl || j.hostedUrl || "",
      publishedAt: j.createdAt ? new Date(j.createdAt).toISOString() : "",
    }));
    log(`🔧 Lever (${slug}): fetched ${jobs.length} jobs`);
    return jobs;
  } catch (err) {
    log(`⚠️ Lever (${slug}) skipped: ${err.message}`);
    return [];
  }
}

// 6. Ashby Public Company Boards (direct ATS forms — super clean to auto-fill!)
async function fetchAshbyBoard(slug, log) {
  try {
    const data = await fetchJsonSafe(
      `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}?includeCompensation=true`,
    );
    const jobs = (data.jobs || []).map((j) => {
      const comp = j.compensation?.compensationTierSummary || "";
      return {
        id: `ashby_${slug}_${j.id}`,
        source: `ashby:${slug}`,
        ats: "ashby",
        title: j.title || "",
        company: slug.charAt(0).toUpperCase() + slug.slice(1),
        location: j.location || (j.isRemote ? "Remote" : ""),
        workMode: j.isRemote ? "remote" : j.workplaceType || "",
        salary: comp,
        tags: [j.department, j.team, j.employmentType].filter(Boolean),
        description: j.descriptionPlain || j.descriptionHtml || "",
        url: j.jobUrl || "",
        applyUrl: j.applyUrl || j.jobUrl || "",
        publishedAt: j.publishedAt || "",
      };
    });
    log(`⚡ Ashby (${slug}): fetched ${jobs.length} jobs`);
    return jobs;
  } catch (err) {
    log(`⚠️ Ashby (${slug}) skipped: ${err.message}`);
    return [];
  }
}

// 7. Custom Site URLs (direct job listing URLs pasted by the user)
function buildCustomUrlJobs(customUrls) {
  return (customUrls || [])
    .map((raw) => String(raw || "").trim())
    .filter((u) => /^https?:\/\//i.test(u))
    .map((u, i) => {
      let host = "Custom Site";
      try {
        host = new URL(u).hostname.replace(/^www\./, "");
      } catch {}
      return {
        id: `custom_${i}_${Date.now()}`,
        source: "custom",
        title: `Custom Job URL (${host})`,
        company: host,
        location: "See posting",
        salary: "",
        tags: [],
        description: "",
        url: u,
        applyUrl: u,
        publishedAt: new Date().toISOString(),
        forceKeep: true,
      };
    });
}

/**
 * Discovers jobs across all enabled sources, deduplicates, scores every job
 * against the user's profile (role, location, salary, skills, experience),
 * sorts by score descending, and saves to data/discovered-jobs.json.
 */
async function discoverJobs(profile, log = console.log) {
  const src = profile?.sources || {};
  const tasks = [];

  if (src.remotive !== false) tasks.push(fetchRemotiveJobs(log));
  if (src.arbeitnow !== false) tasks.push(fetchArbeitnowJobs(log));
  if (src.jobicy !== false) tasks.push(fetchJobicyJobs(log));

  for (const slug of src.greenhouseBoards || []) {
    if (slug && slug.trim()) tasks.push(fetchGreenhouseBoard(slug.trim(), log));
  }
  for (const slug of src.leverBoards || []) {
    if (slug && slug.trim()) tasks.push(fetchLeverBoard(slug.trim(), log));
  }
  for (const slug of src.ashbyBoards || []) {
    if (slug && slug.trim()) tasks.push(fetchAshbyBoard(slug.trim(), log));
  }

  const batches = await Promise.all(tasks);
  const rawJobs = [...buildCustomUrlJobs(src.customJobUrls), ...batches.flat()];

  // Deduplicate by normalized URL
  const seen = new Set();
  const deduped = [];
  for (const job of rawJobs) {
    const key = normalizeJobKey(job.applyUrl || job.url);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    deduped.push(job);
  }

  const minScore = Number(profile?.preferences?.minMatchScore ?? 45);

  const scored = deduped.map((job) => {
    const match = job.forceKeep
      ? {
          score: 100,
          disqualified: false,
          workMode: "unknown",
          matchedSkills: [],
          reasons: ["Custom URL added by you"],
          warnings: [],
          breakdown: { role: 35, location: 25, salary: 15, skills: 20, experience: 5 },
        }
      : scoreJobAgainstProfile(job, profile);

    return {
      ...job,
      descriptionSnippet: stripHtml(job.description || "").slice(0, 260),
      description: undefined, // keep stored JSON lightweight
      matchScore: match.score,
      disqualified: match.disqualified,
      workMode: match.workMode,
      matchedSkills: match.matchedSkills,
      matchReasons: match.reasons,
      matchWarnings: match.warnings,
      breakdown: match.breakdown,
      alreadyApplied: hasAlreadyApplied(job.applyUrl || job.url),
    };
  });

  // Keep matched jobs above minScore (plus top 100 best matches)
  scored.sort((a, b) => b.matchScore - a.matchScore);
  const filtered = scored.filter(
    (j) => j.forceKeep || (!j.disqualified && j.matchScore >= minScore),
  );

  saveDiscoveredJobs(filtered);
  log(
    `✅ Discovery complete: ${deduped.length} total scanned → ${filtered.length} matched (score ≥ ${minScore}%).`,
  );
  return { totalScanned: deduped.length, matched: filtered };
}

/**
 * Scrapes job listing links directly from ANY custom career page or job board
 * search URL using Playwright, then scores them against profile.
 */
async function scrapeJobsFromSiteUrl(context, siteUrl, profile, log = console.log) {
  const page = await context.newPage();
  try {
    log(`🌐 Opening custom site to extract jobs: ${siteUrl}`);
    await page.goto(siteUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(3000);

    // Scroll once to trigger lazy-loaded job lists
    await page.evaluate(() => window.scrollBy(0, 1200)).catch(() => {});
    await page.waitForTimeout(1200);

    const extracted = await page.evaluate(() => {
      const originHost = location.hostname.replace(/^www\./, "");
      const links = Array.from(document.querySelectorAll("a[href]"));
      const jobPattern = /\/(job|jobs|career|careers|position|opening|role|apply|posting|viewjob|job-listings)/i;
      const results = [];
      const seen = new Set();

      for (const a of links) {
        const href = a.href;
        if (!href || !href.startsWith("http") || seen.has(href)) continue;
        const text = (a.innerText || a.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim();
        if (text.length < 4 || text.length > 140) continue;
        if (!jobPattern.test(href) && !/developer|engineer|designer|manager|analyst|intern|architect|devops|qa/i.test(text)) {
          continue;
        }
        seen.add(href);
        const card = a.closest("li, article, tr, [class*='job'], [class*='card'], [class*='posting']") || a.parentElement;
        const cardText = (card?.innerText || "").replace(/\s+/g, " ").trim();
        results.push({
          title: text.split("\n")[0].slice(0, 120),
          company: originHost,
          location: cardText.slice(0, 140),
          description: cardText.slice(0, 500),
          url: href,
          applyUrl: href,
        });
      }
      return results.slice(0, 100);
    });

    const minScore = Number(profile?.preferences?.minMatchScore ?? 45);
    const scored = extracted
      .map((j, idx) => {
        const match = scoreJobAgainstProfile(j, profile);
        return {
          id: `site_${Date.now()}_${idx}`,
          source: "site-scan",
          ...j,
          descriptionSnippet: j.description.slice(0, 240),
          matchScore: match.score,
          disqualified: match.disqualified,
          workMode: match.workMode,
          matchedSkills: match.matchedSkills,
          matchReasons: match.reasons,
          matchWarnings: match.warnings,
          breakdown: match.breakdown,
          alreadyApplied: hasAlreadyApplied(j.applyUrl),
        };
      })
      .filter((j) => !j.disqualified && j.matchScore >= Math.min(minScore, 30))
      .sort((a, b) => b.matchScore - a.matchScore);

    log(`🔎 Site scan found ${extracted.length} links → ${scored.length} matching jobs.`);
    return scored;
  } finally {
    await page.close().catch(() => {});
  }
}

module.exports = {
  discoverJobs,
  scrapeJobsFromSiteUrl,
};
