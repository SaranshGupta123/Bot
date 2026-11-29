(() => {
  if (window.__AUTOAPPLY_PRO_LOADED__) return;
  window.__AUTOAPPLY_PRO_LOADED__ = true;

  const SENSITIVE_PATTERN =
    /\b(password|passwd|passcode|otp|one[- ]?time|cvv|cvc|security\s*code|card\s*number|credit\s*card|debit\s*card|expir|pin\s*number|atm\s*pin|secret|token|captcha)\b/i;

  function isSensitive(meta) {
    const type = String(meta.type || "").toLowerCase();
    if (type === "password" || type === "hidden" || type === "file") return true;
    const blob = `${meta.label} ${meta.name} ${meta.id} ${meta.placeholder} ${meta.ariaLabel}`;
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

  function tokenize(text) {
    return normalizeLabel(text)
      .split(" ")
      .filter((w) => w.length >= 2);
  }

  function isVisible(el) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return false;
    const style = getComputedStyle(el);
    return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
  }

  function extractFieldLabel(el) {
    // 1. Google Forms support ([role="listitem"] -> [role="heading"])
    const gFormItem = el.closest('[role="listitem"]');
    if (gFormItem) {
      const heading = gFormItem.querySelector('[role="heading"]');
      if (heading?.innerText) return heading.innerText.replace(/\s+/g, " ").trim().slice(0, 140);
    }

    // 2. Explicit <label for="id">
    if (el.id) {
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl?.innerText) return lbl.innerText.replace(/\s+/g, " ").trim().slice(0, 140);
      } catch {}
    }

    // 3. Wrapping <label>
    const wrap = el.closest("label");
    if (wrap?.innerText) return wrap.innerText.replace(/\s+/g, " ").trim().slice(0, 140);

    // 4. aria-labelledby
    const labelledBy = el.getAttribute("aria-labelledby");
    if (labelledBy) {
      const text = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.innerText || "")
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
      if (text) return text.slice(0, 140);
    }

    // 5. Nearest form container label / legend / heading
    const container = el.closest(
      ".field, .form-group, .application-question, fieldset, [class*='field'], [class*='question'], div",
    );
    if (container) {
      const lbl = container.querySelector("label, legend, [class*='label'], h3, h4");
      if (lbl?.innerText) return lbl.innerText.replace(/\s+/g, " ").trim().slice(0, 140);
    }

    return (
      el.getAttribute("aria-label") ||
      el.placeholder ||
      el.name ||
      el.id ||
      ""
    )
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140);
  }

  // Native value setter so React / Next.js / Vue / Angular controlled inputs update cleanly!
  function setNativeValue(el, value) {
    const proto =
      el.tagName === "TEXTAREA"
        ? window.HTMLTextAreaElement.prototype
        : el.tagName === "SELECT"
          ? window.HTMLSelectElement.prototype
          : window.HTMLInputElement.prototype;
    const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
    if (descriptor && descriptor.set) {
      descriptor.set.call(el, value);
    } else {
      el.value = value;
    }
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    el.dispatchEvent(new Event("blur", { bubbles: true }));
  }

  function flashHighlight(el) {
    const prev = el.style.outline;
    const prevBg = el.style.backgroundColor;
    el.style.outline = "2px solid #22c55e";
    el.style.backgroundColor = "rgba(34, 197, 94, 0.12)";
    setTimeout(() => {
      el.style.outline = prev;
      el.style.backgroundColor = prevBg;
    }, 1800);
  }

  function showToast(text, color = "#22c55e") {
    if (window !== window.top) return;
    let toast = document.getElementById("__autoapply_toast__");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "__autoapply_toast__";
      Object.assign(toast.style, {
        position: "fixed",
        bottom: "20px",
        right: "20px",
        zIndex: "2147483647",
        background: "#0f172a",
        color: "#f8fafc",
        padding: "11px 16px",
        borderRadius: "10px",
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontSize: "13px",
        fontWeight: "600",
        boxShadow: "0 10px 30px rgba(0,0,0,0.45)",
        border: `1px solid ${color}`,
        transition: "opacity 0.25s ease",
      });
      document.body.appendChild(toast);
    }
    toast.style.borderColor = color;
    toast.textContent = text;
    toast.style.opacity = "1";
    clearTimeout(toast.__timer);
    toast.__timer = setTimeout(() => {
      toast.style.opacity = "0";
    }, 3400);
  }

  function resolveFromProfile(meta, profile) {
    const label = `${meta.label} ${meta.placeholder} ${meta.name} ${meta.id} ${meta.ariaLabel}`
      .toLowerCase()
      .replace(/\s+/g, " ");
    const p = profile?.personal || {};
    const exp = profile?.preferences?.experience || {};
    const edu = profile?.education || {};
    const scr = profile?.screening || {};

    if (/\bfirst\s*name\b|\bgiven\s*name\b|\bfname\b/.test(label)) return p.firstName || "";
    if (/\blast\s*name\b|\bsurname\b|\bfamily\s*name\b|\blname\b/.test(label)) return p.lastName || "";
    if (/\bfull\s*name\b|\byour\s*name\b|^name\b|\bcandidate\s*name\b/.test(label) && !/company|school|college|university|employer/.test(label)) {
      return p.fullName || `${p.firstName || ""} ${p.lastName || ""}`.trim();
    }
    if (/\bemail\b|\be-mail\b/.test(label)) return p.email || "";
    if (/\bphone\b|\bmobile\b|\btelephone\b|\bcontact\s*number\b|\bwhatsapp\b/.test(label)) return p.phone || "";
    if (/\blinkedin\b/.test(label)) return p.linkedin || "";
    if (/\bgithub\b|\bgitlab\b/.test(label)) return p.github || "";
    if (/\bportfolio\b|\bwebsite\b|\bpersonal\s*url\b/.test(label)) return p.portfolio || p.github || "";
    if (/\bpostal\b|\bzip\b|\bpin\s*code\b/.test(label)) return p.postalCode || "";
    if (/\bcity\b|\bcurrent\s*location\b|\blocation\b/.test(label) && !/relocat/.test(label)) {
      return [p.city, p.country].filter(Boolean).join(", ");
    }
    if (/\bstate\b|\bprovince\b/.test(label)) return p.state || "";
    if (/\bcountry\b/.test(label) && !/code/.test(label)) return p.country || "";
    if (/\bcurrent\s*company\b|\bemployer\b/.test(label)) return exp.currentCompany || "";
    if (/\bcurrent\s*(title|role|designation)\b/.test(label)) return exp.currentRole || "";
    if (/\bnotice\s*period\b/.test(label)) return String(exp.noticePeriodDays ?? "");
    if (/\bcurrent\s*(ctc|salary)\b/.test(label)) return exp.currentCTC || "";
    if (/\bexpected\s*(ctc|salary)\b|\bsalary\s*expectation\b/.test(label)) return exp.expectedCTC || "";
    if (/\byears?\s*(of\s*)?(experience|exp)\b/.test(label)) return String(exp.yearsTotal ?? "");
    if (/\buniversity\b|\bcollege\b|\bschool\b/.test(label)) return edu.university || "";
    if (/\bdegree\b|\bqualification\b/.test(label)) return edu.degree || "";
    if (/\bmajor\b|\bfield\s*of\s*study\b|\bbranch\b/.test(label)) return edu.fieldOfStudy || "";
    if (/\bgraduation\b|\bpassing\s*year\b/.test(label)) return edu.graduationYear || "";
    if (/\bgpa\b|\bcgpa\b/.test(label)) return edu.gpa || "";
    if (/\bsponsorship\b|\bvisa\b/.test(label)) return scr.requireSponsorship || "No";
    if (/\bauthorized\s*to\s*work\b|\blegally\s*authorized\b/.test(label)) return scr.workAuthorization || "Yes";
    if (/\brelocat/.test(label)) return scr.willingToRelocate || "Yes";

    for (const qa of profile?.customQA || []) {
      if (!qa?.answer || !Array.isArray(qa.keywords)) continue;
      if (qa.keywords.some((kw) => kw && label.includes(kw.toLowerCase()))) return qa.answer;
    }
    return null;
  }

  function resolveFromMemory(meta, memory) {
    if (!Array.isArray(memory) || !memory.length) return null;
    const cands = [meta.label, meta.ariaLabel, meta.placeholder, meta.name, meta.id]
      .filter(Boolean)
      .map(normalizeLabel)
      .filter((s) => s.length >= 2);

    for (const c of cands) {
      const exact = memory.find((m) => m.normalizedLabel === c);
      if (exact) return exact.value;
    }

    let best = null;
    let bestScore = 0;
    for (const c of cands) {
      const cTok = tokenize(c);
      if (!cTok.length) continue;
      const cSet = new Set(cTok);
      for (const m of memory) {
        const mTok = m.tokens?.length ? m.tokens : tokenize(m.label);
        if (!mTok.length) continue;
        let overlap = 0;
        for (const t of mTok) if (cSet.has(t)) overlap++;
        if (!overlap) continue;
        let score = overlap / new Set([...cTok, ...mTok]).size;
        if (
          (c.includes(m.normalizedLabel) || m.normalizedLabel.includes(c)) &&
          Math.min(c.length, m.normalizedLabel.length) >= 5
        ) {
          score = Math.max(score, 0.82);
        }
        if (score > bestScore) {
          bestScore = score;
          best = m;
        }
      }
    }
    return best && bestScore >= 0.65 ? best.value : null;
  }

  // ============================================================
  // 1. AUTOFILL EVERYTHING CURRENTLY SHOWING IN THIS WINDOW
  // ============================================================
  async function autofillCurrentWindow() {
    const store = await chrome.storage.local.get(["profile", "memory"]);
    const profile = store.profile || {};
    const memory = store.memory || [];

    const els = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="image"]), textarea, select',
      ),
    );

    let filled = 0;

    for (const el of els) {
      if (!isVisible(el) || el.disabled || el.readOnly) continue;
      const type = (el.type || "").toLowerCase();
      const meta = {
        label: extractFieldLabel(el),
        name: el.name || "",
        id: el.id || "",
        placeholder: el.placeholder || "",
        ariaLabel: el.getAttribute("aria-label") || "",
        type,
      };
      if (isSensitive(meta)) continue;

      // Prefer exact learned memory first (user's own learned answer!), then profile fallback
      const answer = resolveFromMemory(meta, memory) || resolveFromProfile(meta, profile);
      if (answer === null || answer === undefined || String(answer).trim() === "") continue;

      if (el.tagName === "SELECT") {
        const ansLower = String(answer).toLowerCase();
        const opt = Array.from(el.options).find(
          (o) =>
            o.text.trim().toLowerCase() === ansLower ||
            o.text.trim().toLowerCase().includes(ansLower) ||
            (o.value && ansLower.includes(o.text.trim().toLowerCase())),
        );
        if (opt && el.value !== opt.value) {
          setNativeValue(el, opt.value);
          flashHighlight(el);
          filled++;
        }
      } else if (type === "radio") {
        const ansLower = String(answer).toLowerCase();
        const optTxt = `${meta.label} ${el.value}`.toLowerCase();
        if (!el.checked && (optTxt.includes(ansLower) || (ansLower === "yes" && /\byes\b/.test(optTxt)) || (ansLower === "no" && /\bno\b/.test(optTxt)))) {
          el.click();
          flashHighlight(el);
          filled++;
        }
      } else if (type === "checkbox") {
        continue;
      } else {
        if (!el.value || el.value.trim() === "") {
          const finalVal = type === "number" ? String(answer).replace(/[^\d.]/g, "") : String(answer);
          if (finalVal) {
            setNativeValue(el, finalVal);
            flashHighlight(el);
            filled++;
          }
        }
      }
    }

    // Google Forms clickable ARIA radio options
    const gFormItems = document.querySelectorAll('[role="listitem"]');
    for (const item of gFormItems) {
      const heading = item.querySelector('[role="heading"]')?.innerText?.trim();
      if (!heading) continue;
      const radios = Array.from(item.querySelectorAll('[role="radio"]'));
      if (!radios.length) continue;
      const meta = { label: heading, name: "", id: "", placeholder: "", ariaLabel: heading, type: "radio" };
      const answer = resolveFromMemory(meta, memory) || resolveFromProfile(meta, profile);
      if (!answer) continue;
      const ansLower = String(answer).toLowerCase();
      const targetRadio = radios.find((r) => {
        const val = (r.getAttribute("data-value") || r.getAttribute("aria-label") || r.innerText || "").toLowerCase();
        return val === ansLower || val.includes(ansLower);
      });
      if (targetRadio && targetRadio.getAttribute("aria-checked") !== "true") {
        targetRadio.click();
        flashHighlight(targetRadio);
        filled++;
      }
    }

    showToast(
      filled > 0
        ? `⚡ AutoApply Pro: Filled ${filled} field(s) in this window!`
        : "ℹ️ No matching empty fields found on this window.",
      filled > 0 ? "#22c55e" : "#4f8cff",
    );
    return { ok: true, filled };
  }

  // ============================================================
  // 2. LEARN & SAVE EVERYTHING YOU FILLED IN THIS WINDOW FOR FUTURE USE
  // ============================================================
  async function learnFromCurrentWindow(silent = false) {
    const domain = location.hostname.replace(/^www\./, "");
    const els = Array.from(
      document.querySelectorAll(
        'input:not([type="hidden"]):not([type="file"]):not([type="submit"]):not([type="button"]):not([type="password"]), textarea, select',
      ),
    );

    const captured = [];

    for (const el of els) {
      if (!isVisible(el)) continue;
      const type = (el.type || "").toLowerCase();
      let value = "";
      if (el.tagName === "SELECT") {
        value = el.options[el.selectedIndex]?.text?.trim() || el.value || "";
      } else if (type === "radio") {
        if (!el.checked) continue;
        value = el.value || "";
      } else if (type === "checkbox") {
        continue;
      } else {
        value = (el.value || "").trim();
      }
      if (!value || value.length > 2500) continue;

      const label = extractFieldLabel(el);
      const meta = {
        label,
        name: el.name || "",
        id: el.id || "",
        placeholder: el.placeholder || "",
        ariaLabel: el.getAttribute("aria-label") || "",
        type: el.tagName === "SELECT" ? "select" : type || "text",
        value,
        domain,
      };
      if (isSensitive(meta)) continue;
      const norm = normalizeLabel(label);
      if (!norm || norm.length < 2) continue;

      captured.push({
        ...meta,
        normalizedLabel: norm,
        tokens: tokenize(label),
      });
    }

    // Also learn selected Google Forms radio choices
    document.querySelectorAll('[role="listitem"]').forEach((item) => {
      const heading = item.querySelector('[role="heading"]')?.innerText?.replace(/\s+/g, " ").trim();
      const checked = item.querySelector('[role="radio"][aria-checked="true"]');
      if (!heading || !checked) return;
      const val = (checked.getAttribute("data-value") || checked.getAttribute("aria-label") || checked.innerText || "").trim();
      const norm = normalizeLabel(heading);
      if (!val || !norm) return;
      captured.push({
        label: heading.slice(0, 140),
        normalizedLabel: norm,
        tokens: tokenize(heading),
        type: "radio",
        value: val,
        domain,
      });
    });

    if (captured.length === 0) {
      if (!silent) showToast("ℹ️ No filled non-sensitive fields found to learn.", "#f59e0b");
      return { ok: true, added: 0, updated: 0 };
    }

    const store = await chrome.storage.local.get(["memory"]);
    const memory = Array.isArray(store.memory) ? store.memory : [];
    let added = 0;
    let updated = 0;
    const now = new Date().toISOString();

    for (const item of captured) {
      const existing = memory.find((m) => m.normalizedLabel === item.normalizedLabel);
      if (existing) {
        if (existing.value !== item.value) {
          existing.value = item.value;
          existing.updatedAt = now;
          updated++;
        }
        if (domain && !existing.domains.includes(domain)) existing.domains.push(domain);
        existing.useCount = (existing.useCount || 1) + 1;
      } else {
        memory.unshift({
          id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          label: item.label,
          normalizedLabel: item.normalizedLabel,
          tokens: item.tokens,
          value: item.value,
          fieldType: item.type,
          domains: [domain],
          useCount: 1,
          createdAt: now,
          updatedAt: now,
        });
        added++;
      }
    }

    await chrome.storage.local.set({ memory });
    chrome.runtime.sendMessage({ type: "PUSH_LEARNED", entries: captured }).catch(() => {});

    if (!silent) {
      showToast(
        added > 0 || updated > 0
          ? `🧠 Learned +${added} new, ${updated} updated field(s) for future autofill!`
          : `🧠 All ${captured.length} field(s) already saved in memory.`,
        "#7c5cff",
      );
    }
    return { ok: true, added, updated, total: memory.length };
  }

  // Optional Auto-Learn when user submits any form in the window
  document.addEventListener(
    "submit",
    () => {
      chrome.storage.local.get(["autoLearn"], (res) => {
        if (res.autoLearn !== false) {
          learnFromCurrentWindow(true);
        }
      });
    },
    true,
  );

  // Also trigger auto-learn on Next/Submit button clicks in SPA wizards (React/Google Forms)
  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target?.closest?.('button, input[type="submit"], [role="button"]');
      if (!btn) return;
      const txt = (btn.innerText || btn.value || "").trim().toLowerCase();
      if (/^(submit|next|continue|save|apply|send|register)$/.test(txt) || /submit\s*application/.test(txt)) {
        chrome.storage.local.get(["autoLearn"], (res) => {
          if (res.autoLearn !== false) {
            learnFromCurrentWindow(true);
          }
        });
      }
    },
    true,
  );

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.action === "AUTOFILL_WINDOW") {
      autofillCurrentWindow().then(sendResponse);
      return true;
    }
    if (msg?.action === "LEARN_WINDOW") {
      learnFromCurrentWindow(false).then(sendResponse);
      return true;
    }
  });
})();
