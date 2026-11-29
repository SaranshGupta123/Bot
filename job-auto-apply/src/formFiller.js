const path = require("path");
const {
  SCREENSHOTS_DIR,
  resolveResumeAbsolutePath,
  recordApplication,
  hasAlreadyApplied,
} = require("./store");
const { findBestLearnedAnswer, learnEntries, isSensitiveField } = require("./memory");

// ============================================================
// UNIVERSAL INTELLIGENT ATS FORM FILLER & AUTO-APPLIER
// Supports Greenhouse, Lever, Ashby, Workday, LinkedIn Easy Apply,
// Indeed, Naukri, Internshala, and generic HTML application forms.
// NEVER bypasses CAPTCHA or login walls — pauses cleanly for human.
// ============================================================

function detectAtsFromUrl(url) {
  const lower = String(url || "").toLowerCase();
  if (/greenhouse\.io/.test(lower)) return "greenhouse";
  if (/lever\.co/.test(lower)) return "lever";
  if (/ashbyhq\.com/.test(lower)) return "ashby";
  if (/myworkdayjobs\.com|workday\.com/.test(lower)) return "workday";
  if (/linkedin\.com/.test(lower)) return "linkedin";
  if (/indeed\.com/.test(lower)) return "indeed";
  if (/naukri\.com/.test(lower)) return "naukri";
  if (/internshala\.com/.test(lower)) return "internshala";
  if (/wellfound\.com|angel\.co/.test(lower)) return "wellfound";
  return "generic";
}

function renderCoverLetter(profile, job) {
  const tpl = profile?.coverLetterTemplate || "";
  const p = profile?.personal || {};
  const pref = profile?.preferences || {};
  const exp = pref.experience || {};
  return tpl
    .replace(/\{\{company\}\}/gi, job?.company || "your company")
    .replace(/\{\{role\}\}/gi, job?.title || "this role")
    .replace(/\{\{years\}\}/gi, String(exp.yearsTotal ?? "2"))
    .replace(/\{\{skills\}\}/gi, (pref.skills || []).slice(0, 6).join(", "))
    .replace(/\{\{portfolio\}\}/gi, p.portfolio || p.github || "")
    .replace(/\{\{github\}\}/gi, p.github || "")
    .replace(/\{\{fullName\}\}/gi, p.fullName || `${p.firstName || ""} ${p.lastName || ""}`.trim())
    .replace(/\{\{phone\}\}/gi, p.phone || "")
    .replace(/\{\{email\}\}/gi, p.email || "");
}

/**
 * Resolves the best answer for ANY form field label/name/placeholder using:
 *  1) Custom Q&A keyword bank
 *  2) Standard personal, location, social, compensation, experience, education & screening fields
 *  3) Dynamic cover letter generator
 */
function resolveAnswerForField(fieldMeta, profile, job) {
  const label = `${fieldMeta.label || ""} ${fieldMeta.placeholder || ""} ${fieldMeta.name || ""} ${fieldMeta.id || ""} ${fieldMeta.ariaLabel || ""}`
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

  const p = profile?.personal || {};
  const pref = profile?.preferences || {};
  const exp = pref.experience || {};
  const edu = profile?.education || {};
  const scr = profile?.screening || {};

  // 1. Exact personal / contact / social fields first
  if (/\bfirst\s*name\b|\bgiven\s*name\b|\bfname\b/.test(label)) return p.firstName || "";
  if (/\blast\s*name\b|\bsurname\b|\bfamily\s*name\b|\blname\b/.test(label)) return p.lastName || "";
  if (/\bfull\s*name\b|\byour\s*name\b|^name\b|\bcandidate\s*name\b/.test(label) && !/company|school|university|employer|file/.test(label)) {
    return p.fullName || `${p.firstName || ""} ${p.lastName || ""}`.trim();
  }
  if (/\bemail\b|\be-mail\b/.test(label)) return p.email || "";
  if (/\bphone\b|\bmobile\b|\btelephone\b|\bcontact\s*number\b|\bwhatsapp\b/.test(label)) {
    return p.phone || "";
  }
  if (/\blinkedin\b/.test(label)) return p.linkedin || "";
  if (/\bgithub\b|\bgitlab\b/.test(label)) return p.github || "";
  if (/\bportfolio\b|\bwebsite\b|\bpersonal\s*url\b|\bother\s*website\b/.test(label)) {
    return p.portfolio || p.github || "";
  }

  // 2. Location fields
  if (/\bpostal\b|\bzip\b|\bpin\s*code\b/.test(label)) return p.postalCode || "";
  if (/\bcity\b|\bcurrent\s*location\b|\blocation\b/.test(label) && !/relocat/.test(label)) {
    return [p.city, p.country].filter(Boolean).join(", ");
  }
  if (/\bstate\b|\bprovince\b|\bregion\b/.test(label)) return p.state || "";
  if (/\bcountry\b/.test(label) && !/code/.test(label)) return p.country || "";

  // 3. Experience, current employer, notice period, salary
  if (/\bcurrent\s*company\b|\bcurrent\s*employer\b|\bcompany\s*name\b/.test(label)) {
    return exp.currentCompany || "Independent";
  }
  if (/\bcurrent\s*(title|role|designation|position)\b/.test(label)) {
    return exp.currentRole || "Software Developer";
  }
  if (/\bnotice\s*period\b/.test(label)) return String(exp.noticePeriodDays ?? "15");
  if (/\bcurrent\s*(ctc|salary|compensation)\b/.test(label)) return exp.currentCTC || "";
  if (/\bexpected\s*(ctc|salary|compensation)\b|\bsalary\s*expectation\b|\bdesired\s*(salary|pay|compensation)\b/.test(label)) {
    return exp.expectedCTC || String(pref.salary?.minAnnual || "");
  }
  if (/\byears?\s*(of\s*)?(experience|exp)\b|\btotal\s*experience\b/.test(label)) {
    return String(exp.yearsTotal ?? "2");
  }
  if (/\bearliest\s*start\b|\bstart\s*date\b|\bwhen\s*can\s*you\s*(start|join)\b/.test(label)) {
    return exp.earliestStartDate || "Immediate";
  }

  // 4. Education fields
  if (/\buniversity\b|\bcollege\b|\bschool\b|\binstitution\b/.test(label)) return edu.university || "";
  if (/\bdegree\b|\bqualification\b/.test(label)) return edu.degree || "";
  if (/\bmajor\b|\bfield\s*of\s*study\b|\bdiscipline\b|\bbranch\b/.test(label)) return edu.fieldOfStudy || "";
  if (/\bgraduation\b|\bpassing\s*year\b|\bgrad\s*year\b/.test(label)) return edu.graduationYear || "";
  if (/\bgpa\b|\bcgpa\b|\bpercentage\b/.test(label)) return edu.gpa || "";

  // 5. Cover letter / summary / additional info
  if (/\bcover\s*letter\b|\badditional\s*information\b|\bwhy\s*(us|should\s*we|are\s*you\s*interested)\b|\bmessage\s*to\s*hiring\b/.test(label)) {
    return renderCoverLetter(profile, job);
  }

  // 6. Standard ATS screening & demographic fields
  if (/\bsponsorship\b|\bvisa\b/.test(label)) return scr.requireSponsorship || "No";
  if (/\bauthorized\s*to\s*work\b|\blegally\s*authorized\b|\bright\s*to\s*work\b|\bwork\s*authorization\b/.test(label)) {
    return scr.workAuthorization || "Yes";
  }
  if (/\brelocat/.test(label)) return scr.willingToRelocate || "Yes";
  if (/\b18\s*years\b|\bover\s*18\b|\blegal\s*age\b/.test(label)) return scr.over18 || "Yes";
  if (/\bhow\s*did\s*you\s*hear\b|\bsource\b|\breferral\b/.test(label)) return scr.howDidYouHear || "Company Careers Page";
  if (/\bgender\b/.test(label)) return scr.gender || "Decline";
  if (/\bveteran\b/.test(label)) return scr.veteranStatus || "Decline";
  if (/\bdisabilit/.test(label)) return scr.disabilityStatus || "Decline";
  if (/\blanguage/.test(label)) return scr.languages || "English";

  // 7. User's Custom Q&A Keyword Bank
  for (const qa of profile?.customQA || []) {
    if (!qa?.answer || !Array.isArray(qa.keywords)) continue;
    if (qa.keywords.some((kw) => kw && label.includes(kw.toLowerCase()))) {
      return qa.answer;
    }
  }

  // 8. Learned Window Memory Bank (previously typed answers remembered from past forms!)
  const learned = findBestLearnedAnswer(fieldMeta);
  if (learned && learned.value) {
    return learned.value;
  }

  return null;
}

/**
 * Extracts all currently filled non-sensitive fields showing in the browser window
 * so anything the user typed manually is automatically learned for future forms!
 */
async function captureVisibleFilledFields(page) {
  const captured = [];
  let domain = "";
  try {
    domain = new URL(page.url()).hostname.replace(/^www\./, "");
  } catch {}

  for (const frame of page.frames()) {
    const items = await frame
      .evaluate(() => {
        const els = Array.from(
          document.querySelectorAll(
            'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="password"]), textarea, select',
          ),
        );
        const out = [];
        for (const el of els) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const type = (el.type || "").toLowerCase();
          let val = "";
          if (el.tagName === "SELECT") {
            val = el.options[el.selectedIndex]?.text?.trim() || el.value || "";
          } else if (type === "radio") {
            if (!el.checked) continue;
            val = el.value || "";
          } else if (type === "checkbox") {
            continue;
          } else {
            val = (el.value || "").trim();
          }
          if (!val) continue;

          let label = "";
          if (el.id) {
            const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
            if (l) label = l.innerText;
          }
          if (!label) {
            const wrap = el.closest("label");
            if (wrap) label = wrap.innerText;
          }
          if (!label) {
            const container = el.closest(".field, .form-group, .application-question, fieldset, div");
            const lbl = container?.querySelector("label, legend, .label, [class*='label']");
            if (lbl) label = lbl.innerText;
          }
          out.push({
            label: (label || "").replace(/\s+/g, " ").trim().slice(0, 140),
            name: el.name || "",
            id: el.id || "",
            placeholder: el.placeholder || "",
            ariaLabel: el.getAttribute("aria-label") || "",
            type: el.tagName === "SELECT" ? "select" : type || "text",
            value: val,
          });
        }
        return out;
      })
      .catch(() => []);

    for (const item of items) {
      if (!isSensitiveField(item)) {
        captured.push({ ...item, domain });
      }
    }
  }
  return captured;
}

/**
 * Detects CAPTCHA / Cloudflare Turnstile / reCAPTCHA / hCaptcha / Login gates.
 * We strictly NEVER bypass these — we pause cleanly so the user completes them in the visible Chrome tab.
 */
async function detectHumanGate(page) {
  return page
    .evaluate(() => {
      const bodyText = (document.body?.innerText || "").toLowerCase();
      const url = location.href.toLowerCase();

      const hasCaptchaFrame = Boolean(
        document.querySelector(
          'iframe[src*="recaptcha"], iframe[src*="hcaptcha"], iframe[src*="challenges.cloudflare.com"], .g-recaptcha, .h-captcha, .cf-turnstile, #turnstile-wrapper',
        ),
      );
      if (
        hasCaptchaFrame ||
        /verify you are human|checking your browser|are you a robot|complete the captcha/i.test(
          bodyText.slice(0, 1500),
        )
      ) {
        return { blocked: true, reason: "CAPTCHA / Human verification detected" };
      }

      const isLoginPage =
        /\/(login|signin|sign-in|auth|checkpoint|uas\/login)/.test(url) ||
        (Boolean(document.querySelector('input[type="password"]')) &&
          !/create\s*account|confirm\s*password/i.test(bodyText.slice(0, 1000)) &&
          /sign\s*in|log\s*in/i.test(bodyText.slice(0, 800)));

      if (isLoginPage) {
        return { blocked: true, reason: "Login / Sign-in required on this site" };
      }

      return { blocked: false, reason: null };
    })
    .catch(() => ({ blocked: false, reason: null }));
}

/**
 * Clicks initial "Apply" / "Apply Now" / "Easy Apply" button if the page is still on a job description.
 */
async function tryClickInitialApplyButton(page, log) {
  const applySelectors = [
    'button:has-text("Easy Apply")',
    'button:has-text("Apply for this job")',
    'a:has-text("Apply for this job")',
    'button:has-text("Apply Now")',
    'a:has-text("Apply Now")',
    'button:has-text("Apply")',
    'a:has-text("Apply"):not([href*="login"])',
    '[data-qa="btn-apply"]',
    "#apply_button",
    ".jobs-apply-button",
  ];

  for (const sel of applySelectors) {
    try {
      const loc = page.locator(sel).first();
      if ((await loc.count()) > 0 && (await loc.isVisible())) {
        const text = (await loc.innerText()).trim();
        if (text.length <= 35 && !/applied/i.test(text)) {
          log(`🖱️ Clicking apply trigger: "${text}"`);
          await loc.click({ timeout: 5000 });
          await page.waitForTimeout(2000);
          return true;
        }
      }
    } catch {
      // Try next selector
    }
  }
  return false;
}

/**
 * Fills all visible inputs, textareas, selects, radios, checkboxes, and file uploads
 * in a single Frame (main page OR embedded ATS iframe).
 */
async function fillFieldsInFrame(frame, profile, job, resumeAbsPath, log) {
  let filledCount = 0;
  const unfilledRequired = [];

  // 1. Upload Resume PDF to file input(s)
  if (resumeAbsPath) {
    try {
      const fileInputs = frame.locator('input[type="file"]');
      const count = await fileInputs.count();
      for (let i = 0; i < count; i++) {
        const input = fileInputs.nth(i);
        const meta = await input
          .evaluate((el) => {
            const lbl = el.id ? document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.innerText : "";
            const parentTxt = el.closest("div, section, fieldset")?.innerText?.slice(0, 120) || "";
            return `${el.name} ${el.id} ${lbl} ${parentTxt}`.toLowerCase();
          })
          .catch(() => "");

        // Attach resume to resume/cv upload inputs (or first file input if unspecified)
        if (/resume|cv|curriculum|attach/i.test(meta) || i === 0) {
          if (!/cover\s*letter/i.test(meta) || count === 1) {
            await input.setInputFiles(resumeAbsPath);
            filledCount++;
            log(`📎 Attached resume: ${path.basename(resumeAbsPath)}`);
          }
        }
      }
    } catch (err) {
      log(`⚠️ Resume upload notice: ${err.message}`);
    }
  }

  // 2. Inspect text / email / tel / url / number / textarea / select elements
  const controls = await frame
    .evaluate(() => {
      const els = Array.from(
        document.querySelectorAll(
          'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="image"]), textarea, select',
        ),
      );
      return els.map((el, idx) => {
        const rect = el.getBoundingClientRect();
        const visible = rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== "hidden";
        let label = "";
        if (el.id) {
          const l = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
          if (l) label = l.innerText;
        }
        if (!label) {
          const wrapLabel = el.closest("label");
          if (wrapLabel) label = wrapLabel.innerText;
        }
        if (!label) {
          const container = el.closest(".field, .form-group, .application-question, fieldset, div");
          const lbl = container?.querySelector("label, legend, .label, [class*='label']");
          if (lbl) label = lbl.innerText;
        }
        const options =
          el.tagName === "SELECT"
            ? Array.from(el.options).map((o) => ({ value: o.value, text: o.text.trim() }))
            : [];
        return {
          idx,
          tag: el.tagName.toLowerCase(),
          type: (el.type || "").toLowerCase(),
          name: el.name || "",
          id: el.id || "",
          placeholder: el.placeholder || "",
          ariaLabel: el.getAttribute("aria-label") || "",
          label: (label || "").replace(/\s+/g, " ").trim().slice(0, 180),
          required: Boolean(el.required || el.getAttribute("aria-required") === "true" || /\*/.test(label)),
          value: el.value || "",
          checked: Boolean(el.checked),
          visible,
          disabled: Boolean(el.disabled || el.readOnly),
          options,
        };
      });
    })
    .catch(() => []);

  const selectorAll =
    'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="image"]), textarea, select';
  const locatorAll = frame.locator(selectorAll);

  for (const field of controls) {
    if (!field.visible || field.disabled) continue;

    // Skip already filled text inputs (unless default empty)
    if (
      ["text", "email", "tel", "url", "number", "search", ""].includes(field.type) &&
      field.tag !== "select" &&
      field.value.trim().length > 0
    ) {
      continue;
    }

    const answer = resolveAnswerForField(field, profile, job);
    const el = locatorAll.nth(field.idx);

    try {
      if (field.tag === "select") {
        if (answer && field.options.length > 0) {
          const ansLower = String(answer).toLowerCase();
          const bestOpt =
            field.options.find((o) => o.text.toLowerCase() === ansLower) ||
            field.options.find((o) => o.text.toLowerCase().includes(ansLower)) ||
            field.options.find((o) => ansLower.includes(o.text.toLowerCase()) && o.value);
          if (bestOpt) {
            await el.selectOption(bestOpt.value);
            filledCount++;
          } else if (field.required) {
            unfilledRequired.push(field.label || field.name || "select");
          }
        }
      } else if (field.type === "checkbox") {
        // Check consent / terms / privacy checkboxes automatically if required
        const lblLower = field.label.toLowerCase();
        if (
          !field.checked &&
          (field.required || /agree|consent|acknowledge|privacy|terms|confirm/i.test(lblLower))
        ) {
          await el.check({ force: true });
          filledCount++;
        }
      } else if (field.type === "radio") {
        if (answer) {
          const ansLower = String(answer).toLowerCase();
          const optText = `${field.label} ${field.value}`.toLowerCase();
          if (
            (ansLower === "yes" && /\byes\b|\btrue\b/.test(optText)) ||
            (ansLower === "no" && /\bno\b|\bfalse\b/.test(optText)) ||
            optText.includes(ansLower)
          ) {
            await el.check({ force: true });
            filledCount++;
          }
        }
      } else {
        // Text, email, tel, url, number, textarea
        if (answer !== null && String(answer).trim().length > 0) {
          const cleanVal =
            field.type === "number"
              ? String(answer).replace(/[^\d.]/g, "") || "2"
              : String(answer);
          await el.fill(cleanVal);
          filledCount++;
        } else if (field.required) {
          unfilledRequired.push(field.label || field.placeholder || field.name || "required field");
        }
      }
    } catch {
      // Element may have re-rendered dynamically
    }
  }

  return { filledCount, unfilledRequired };
}

async function fillAllFrames(page, profile, job, resumeAbsPath, log) {
  let totalFilled = 0;
  const allUnfilled = [];

  for (const frame of page.frames()) {
    const res = await fillFieldsInFrame(frame, profile, job, resumeAbsPath, log);
    totalFilled += res.filledCount;
    allUnfilled.push(...res.unfilledRequired);
  }
  return { totalFilled, unfilledRequired: [...new Set(allUnfilled)] };
}

async function clickNextOrContinueButton(page) {
  const nextSelectors = [
    'button:has-text("Next")',
    'button:has-text("Continue")',
    'button:has-text("Save and Continue")',
    'button:has-text("Review")',
    'button[aria-label*="Continue"]',
    'button[aria-label*="Review"]',
  ];
  for (const frame of page.frames()) {
    for (const sel of nextSelectors) {
      try {
        const btn = frame.locator(sel).first();
        if ((await btn.count()) > 0 && (await btn.isVisible()) && (await btn.isEnabled())) {
          await btn.click({ timeout: 4000 });
          await page.waitForTimeout(1800);
          return true;
        }
      } catch {}
    }
  }
  return false;
}

async function findSubmitButton(page) {
  const submitSelectors = [
    'button[type="submit"]:has-text("Submit")',
    'button:has-text("Submit Application")',
    'button:has-text("Submit application")',
    'button:has-text("Submit")',
    'input[type="submit"][value*="Submit" i]',
    'button[aria-label*="Submit application" i]',
    'button:has-text("Send Application")',
  ];
  for (const frame of page.frames()) {
    for (const sel of submitSelectors) {
      try {
        const btn = frame.locator(sel).first();
        if ((await btn.count()) > 0 && (await btn.isVisible()) && (await btn.isEnabled())) {
          return btn;
        }
      } catch {}
    }
  }
  return null;
}

/**
 * Applies to a single job using Playwright:
 *  - Opens job URL in persistent browser
 *  - Pauses cleanly if login or CAPTCHA is detected (never bypasses)
 *  - Clicks Apply / Easy Apply trigger
 *  - Walks multi-step wizard forms filling all fields + attaching resume
 *  - Submits automatically in "auto-submit" mode OR stops before submit in "dry-run" mode
 *  - Saves proof screenshot & records outcome in applied-jobs.json
 */
async function applyToJob(context, job, profile, hooks = {}) {
  const log = hooks.log || console.log;
  const waitForHuman = hooks.waitForHuman || null; // async (reason) => boolean (true = continue, false = skip)
  const mode = hooks.mode || profile?.automation?.mode || "dry-run";
  const saveScreenshots = profile?.automation?.saveScreenshots !== false;

  const targetUrl = job.applyUrl || job.url;
  if (!targetUrl) {
    return recordApplication({ ...job, status: "failed", notes: "Missing apply URL" });
  }

  if (profile?.automation?.skipAlreadyApplied !== false && hasAlreadyApplied(targetUrl)) {
    log(`⏭️ Already applied — skipping: ${job.title} @ ${job.company}`);
    return { ...job, status: "skipped", notes: "Already applied previously" };
  }

  const ats = job.ats || detectAtsFromUrl(targetUrl);
  const resumeAbsPath = resolveResumeAbsolutePath(profile);
  if (!resumeAbsPath) {
    log("⚠️ No resume PDF found at profile.personal.resumePath — filling text fields only.");
  }

  const page = await context.newPage();
  let totalFilledAllSteps = 0;
  let finalUnfilled = [];

  try {
    log(`🚀 [${ats.toUpperCase()}] Opening: ${job.title} @ ${job.company}`);
    await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 35000 });
    await page.waitForTimeout(2500);

    // Check for login wall or CAPTCHA immediately
    let gate = await detectHumanGate(page);
    if (gate.blocked) {
      log(`🛑 PAUSED (${gate.reason}) on ${job.company} — complete it in Chrome, then click Resume.`);
      if (waitForHuman) {
        const shouldContinue = await waitForHuman(
          `${gate.reason} on ${job.company} (${job.title}). Complete it in the Chrome window and click Resume.`,
        );
        if (!shouldContinue) {
          return recordApplication({
            ...job,
            status: "skipped",
            notes: `Skipped at human gate: ${gate.reason}`,
          });
        }
        await page.waitForTimeout(1500);
      } else {
        return recordApplication({
          ...job,
          status: "captcha-paused",
          notes: gate.reason,
        });
      }
    }

    // Try clicking "Apply" / "Easy Apply" button if we landed on job description page
    await tryClickInitialApplyButton(page, log);

    // Re-check gate in case clicking Apply redirected to login/CAPTCHA
    gate = await detectHumanGate(page);
    if (gate.blocked && waitForHuman) {
      log(`🛑 PAUSED (${gate.reason}) after clicking Apply.`);
      const shouldContinue = await waitForHuman(
        `${gate.reason} on ${job.company}. Complete it in Chrome and click Resume.`,
      );
      if (!shouldContinue) {
        return recordApplication({
          ...job,
          status: "skipped",
          notes: `Skipped at ${gate.reason}`,
        });
      }
    }

    // Multi-step form filling loop (up to 6 wizard pages)
    let submitBtn = null;
    for (let step = 1; step <= 6; step++) {
      const { totalFilled, unfilledRequired } = await fillAllFrames(
        page,
        profile,
        job,
        resumeAbsPath,
        log,
      );
      totalFilledAllSteps += totalFilled;
      finalUnfilled = unfilledRequired;

      if (totalFilled > 0) {
        log(`✍️ Step ${step}: filled ${totalFilled} field(s)`);
      }

      submitBtn = await findSubmitButton(page);
      if (submitBtn) break;

      const movedNext = await clickNextOrContinueButton(page);
      if (!movedNext) break;
    }

    // Learn any answers currently visible in the window (including ones the user typed manually!)
    const visibleFilled = await captureVisibleFilledFields(page).catch(() => []);
    if (visibleFilled.length > 0) {
      const learnedRes = learnEntries(visibleFilled);
      if (learnedRes.added > 0) {
        log(`🧠 Learned ${learnedRes.added} new answer(s) from this window for future autofill!`);
      }
    }

    // Save proof screenshot before/after submit
    let screenshotFile = null;
    if (saveScreenshots) {
      screenshotFile = `app_${Date.now()}_${ats}.png`;
      await page
        .screenshot({ path: path.join(SCREENSHOTS_DIR, screenshotFile), fullPage: false })
        .catch(() => {
          screenshotFile = null;
        });
    }

    if (mode === "dry-run") {
      log(
        `🧪 [DRY-RUN] Filled ${totalFilledAllSteps} field(s) for ${job.title} @ ${job.company}. Not clicking Submit (switch to Auto-Submit mode to submit automatically).`,
      );
      return recordApplication({
        ...job,
        status: "filled-dry-run",
        filledFieldsCount: totalFilledAllSteps,
        unfilledRequired: finalUnfilled,
        screenshot: screenshotFile,
        notes:
          finalUnfilled.length > 0
            ? `Dry-run filled. Unfilled required: ${finalUnfilled.slice(0, 4).join(", ")}`
            : "Dry-run filled cleanly (ready to submit).",
      });
    }

    // AUTO-SUBMIT MODE
    if (!submitBtn) {
      log(`⚠️ Could not locate Submit button on ${job.company} (filled ${totalFilledAllSteps} fields).`);
      return recordApplication({
        ...job,
        status: "failed",
        filledFieldsCount: totalFilledAllSteps,
        unfilledRequired: finalUnfilled,
        screenshot: screenshotFile,
        notes: "No visible Submit button found (external redirect or custom flow).",
      });
    }

    // Final check for CAPTCHA before clicking Submit
    gate = await detectHumanGate(page);
    if (gate.blocked && waitForHuman) {
      log(`🛑 PAUSED before submit: ${gate.reason}`);
      const ok = await waitForHuman(
        `${gate.reason} before submitting to ${job.company}. Solve it in Chrome then click Resume.`,
      );
      if (!ok) {
        return recordApplication({
          ...job,
          status: "skipped",
          filledFieldsCount: totalFilledAllSteps,
          screenshot: screenshotFile,
          notes: "Skipped before submit at CAPTCHA.",
        });
      }
    }

    log(`📨 Submitting application for ${job.title} @ ${job.company}...`);
    await submitBtn.click({ timeout: 6000 });
    await page.waitForTimeout(3500);

    // Take post-submit confirmation screenshot
    if (saveScreenshots) {
      screenshotFile = `submitted_${Date.now()}_${ats}.png`;
      await page
        .screenshot({ path: path.join(SCREENSHOTS_DIR, screenshotFile), fullPage: false })
        .catch(() => {});
    }

    log(`✅ Submitted application: ${job.title} @ ${job.company}!`);
    return recordApplication({
      ...job,
      status: "submitted",
      filledFieldsCount: totalFilledAllSteps,
      unfilledRequired: finalUnfilled,
      screenshot: screenshotFile,
      notes: "Submitted automatically.",
    });
  } catch (err) {
    log(`❌ Failed on ${job.title} @ ${job.company}: ${err.message}`);
    return recordApplication({
      ...job,
      status: "failed",
      filledFieldsCount: totalFilledAllSteps,
      unfilledRequired: finalUnfilled,
      notes: err.message,
    });
  } finally {
    // In dry-run single URL mode keep closed only after screenshot; otherwise always clean up tab
    await page.close().catch(() => {});
  }
}

module.exports = {
  detectAtsFromUrl,
  renderCoverLetter,
  resolveAnswerForField,
  applyToJob,
};
