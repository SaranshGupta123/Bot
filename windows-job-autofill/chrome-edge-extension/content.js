/**
 * JobMemory AutoFill — Content Script
 * Silently learns job/form answers when the user types them, and automatically
 * fills matching or semantically related fields on future portals without asking.
 */

(function () {
  const JM = window.JobMemoryClient;
  if (!JM) return;

  const IGNORED_CHAT_OR_CODE_HOSTS = /(web\.whatsapp\.com|discord\.com|mail\.google\.com|slack\.com|chatgpt\.com|claude\.ai|gemini\.google\.com|github\.dev)/i;

  const userEditedElements = new WeakSet();
  const autoFilledUndoList = []; // [{ el, prevValue, prevIndex, isCheckbox }]
  let scanTimer = null;
  let hudEl = null;

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function getTextFromIds(idsStr) {
    if (!idsStr) return "";
    return idsStr
      .split(/\s+/)
      .map((id) => document.getElementById(id)?.innerText?.trim() || "")
      .filter(Boolean)
      .join(" ");
  }

  function extractQuestionLabel(el) {
    // 1. aria-labelledby / aria-label
    const labelledBy = getTextFromIds(el.getAttribute("aria-labelledby"));
    if (labelledBy) return labelledBy;

    const ariaLabel = el.getAttribute("aria-label")?.trim();
    if (ariaLabel && ariaLabel.length > 1) return ariaLabel;

    // 2. Explicit <label for="id">
    if (el.id) {
      try {
        const lbl = document.querySelector(`label[for="${CSS.escape(el.id)}"]`);
        if (lbl?.innerText?.trim()) return lbl.innerText.trim();
      } catch {
        // ignore invalid selector edge cases
      }
    }

    // 3. Ancestor <label>
    const parentLabel = el.closest("label");
    if (parentLabel) {
      const clone = parentLabel.cloneNode(true);
      clone.querySelectorAll("input, select, textarea").forEach((n) => n.remove());
      const txt = clone.innerText?.trim();
      if (txt) return txt;
    }

    // 4. Google Forms / Workday / LinkedIn / ATS question container headings
    const gFormItem = el.closest('[role="listitem"], [data-automation-id], .fb-dash-form-element, .application-question, .field, .form-group, tr');
    if (gFormItem) {
      const heading = gFormItem.querySelector('[role="heading"], label, legend, .label, .question, .fb-dash-form-element__label, h3, h4, th');
      if (heading && heading !== el && !heading.contains(el)) {
        const txt = heading.innerText?.trim();
        if (txt && txt.length <= 220) return txt;
      }
    }

    // 5. Previous sibling text or label
    let prev = el.previousElementSibling;
    for (let i = 0; i < 2 && prev; i++) {
      const t = prev.innerText?.trim();
      if (t && t.length <= 160 && !prev.querySelector("input, select, textarea")) return t;
      prev = prev.previousElementSibling;
    }

    return el.getAttribute("placeholder")?.trim() || el.getAttribute("name")?.trim() || el.id || "";
  }

  function extractFieldMeta(el) {
    const tag = el.tagName.toLowerCase();
    const type = tag === "input" ? (el.getAttribute("type") || "text").toLowerCase() : tag;
    const label = extractQuestionLabel(el);
    const meta = {
      label,
      question: label,
      ariaLabel: el.getAttribute("aria-label") || "",
      placeholder: el.getAttribute("placeholder") || "",
      name: el.getAttribute("name") || "",
      id: el.id || "",
      automationId: el.getAttribute("data-automation-id") || "",
      autocomplete: el.getAttribute("autocomplete") || "",
      role: el.getAttribute("role") || "",
      type,
      tagName: tag,
      pageUrl: location.href,
      domain: location.hostname,
    };

    if (tag === "select") {
      meta.options = Array.from(el.options || []).map((o) => (o.text || o.value || "").trim());
    }
    return meta;
  }

  function setNativeValue(el, value, optionIndex) {
    const tag = el.tagName.toLowerCase();

    if (tag === "select") {
      const prevIdx = el.selectedIndex;
      let targetIdx = typeof optionIndex === "number" ? optionIndex : -1;
      if (targetIdx < 0) {
        const norm = JM.normalizeText(value);
        targetIdx = Array.from(el.options).findIndex((o) => {
          const t = JM.normalizeText(o.text);
          const v = JM.normalizeText(o.value);
          return t === norm || v === norm || (norm && (t.includes(norm) || norm.includes(t)));
        });
      }
      if (targetIdx < 0 || targetIdx === el.selectedIndex) return false;
      autoFilledUndoList.push({ el, prevIndex: prevIdx, isSelect: true });
      el.selectedIndex = targetIdx;
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }

    if (tag === "input" || tag === "textarea") {
      const proto = tag === "textarea" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(proto, "value");
      const prevVal = el.value;
      if (prevVal && prevVal.trim() === String(value).trim()) return false;

      autoFilledUndoList.push({ el, prevValue: prevVal, isSelect: false });
      if (descriptor && descriptor.set) {
        descriptor.set.call(el, String(value));
      } else {
        el.value = String(value);
      }
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
      el.dispatchEvent(new Event("blur", { bubbles: true }));
      return true;
    }
    return false;
  }

  function showHud(filledCount) {
    if (filledCount <= 0) return;
    if (!hudEl) {
      hudEl = document.createElement("div");
      hudEl.id = "jm-autofill-hud";
      Object.assign(hudEl.style, {
        position: "fixed",
        bottom: "18px",
        right: "18px",
        zIndex: "2147483647",
        background: "rgba(10, 16, 34, 0.94)",
        color: "#e2e8f0",
        border: "1px solid rgba(56, 189, 248, 0.45)",
        borderRadius: "999px",
        padding: "8px 14px",
        fontFamily: "Segoe UI, system-ui, sans-serif",
        fontSize: "12.5px",
        boxShadow: "0 10px 28px rgba(0, 0, 0, 0.45)",
        display: "flex",
        alignItems: "center",
        gap: "10px",
      });
      document.body.appendChild(hudEl);
    }

    hudEl.innerHTML = "";
    const msg = document.createElement("span");
    msg.textContent = `⚡ JobMemory filled ${filledCount} field${filledCount > 1 ? "s" : ""}`;
    hudEl.appendChild(msg);

    const undoBtn = document.createElement("button");
    undoBtn.textContent = "Undo";
    Object.assign(undoBtn.style, {
      background: "rgba(56, 189, 248, 0.16)",
      color: "#38bdf8",
      border: "1px solid rgba(56, 189, 248, 0.35)",
      borderRadius: "999px",
      padding: "2px 9px",
      cursor: "pointer",
      fontSize: "11.5px",
    });
    undoBtn.onclick = () => {
      while (autoFilledUndoList.length) {
        const item = autoFilledUndoList.pop();
        if (!item?.el?.isConnected) continue;
        if (item.isSelect) {
          item.el.selectedIndex = item.prevIndex;
        } else {
          item.el.value = item.prevValue || "";
        }
        item.el.dispatchEvent(new Event("input", { bubbles: true }));
        item.el.dispatchEvent(new Event("change", { bubbles: true }));
        delete item.el.dataset.jmAutofilled;
      }
      hudEl?.remove();
      hudEl = null;
    };
    hudEl.appendChild(undoBtn);

    const closeBtn = document.createElement("button");
    closeBtn.textContent = "✕";
    Object.assign(closeBtn.style, {
      background: "transparent",
      color: "#94a3b8",
      border: "none",
      cursor: "pointer",
      fontSize: "12px",
    });
    closeBtn.onclick = () => {
      hudEl?.remove();
      hudEl = null;
    };
    hudEl.appendChild(closeBtn);

    clearTimeout(hudEl._hideTimer);
    hudEl._hideTimer = setTimeout(() => {
      hudEl?.remove();
      hudEl = null;
    }, 8500);
  }

  function learnFromElement(el) {
    if (!el || IGNORED_CHAT_OR_CODE_HOSTS.test(location.hostname)) return;
    const tag = el.tagName?.toLowerCase();
    if (!["input", "textarea", "select"].includes(tag)) return;

    const meta = extractFieldMeta(el);
    if (JM.isSensitiveField(meta)) return;
    if (meta.type === "checkbox" || meta.type === "radio") return; // handled explicitly on change

    let val = "";
    if (tag === "select") {
      const opt = el.options[el.selectedIndex];
      val = (opt?.text || opt?.value || "").trim();
      if (!opt || !val || /^(select|choose|--|please select)/i.test(val)) return;
    } else {
      val = String(el.value || "").trim();
    }

    if (!val || (val.length === 1 && !/^\d$/.test(val))) return;

    const concept = JM.classifyConcept(meta);
    const customKey = !concept ? JM.normalizeText(meta.label || meta.name || meta.id) : null;
    const tokens = !concept ? JM.meaningfulTokens(meta.label || meta.name || meta.id) : [];

    chrome.runtime.sendMessage({
      type: "LEARN_FIELD",
      payload: { ...meta, value: val },
      localConcept: concept,
      localCustomKey: customKey,
      localTokens: tokens,
    });
  }

  function learnFromRadio(radioEl) {
    if (!radioEl || !radioEl.checked) return;
    const meta = extractFieldMeta(radioEl);
    if (JM.isSensitiveField(meta)) return;
    const optLabel =
      radioEl.closest("label")?.innerText?.trim() ||
      document.querySelector(`label[for="${CSS.escape(radioEl.id || "")}"]`)?.innerText?.trim() ||
      radioEl.value;
    if (!optLabel || !meta.question) return;

    const concept = JM.classifyConcept(meta);
    chrome.runtime.sendMessage({
      type: "LEARN_FIELD",
      payload: { ...meta, label: meta.question, value: optLabel },
      localConcept: concept,
      localCustomKey: !concept ? JM.normalizeText(meta.question) : null,
      localTokens: !concept ? JM.meaningfulTokens(meta.question) : [],
    });
  }

  async function scanAndAutoFill() {
    if (IGNORED_CHAT_OR_CODE_HOSTS.test(location.hostname)) return;

    const candidates = Array.from(document.querySelectorAll("input, textarea, select")).filter((el) => {
      if (!isElementVisible(el)) return false;
      if (el.disabled || el.readOnly) return false;
      if (userEditedElements.has(el) || el.dataset.jmAutofilled === "1") return false;
      const tag = el.tagName.toLowerCase();
      if (tag === "select") {
        const curText = (el.options[el.selectedIndex]?.text || "").trim();
        return el.selectedIndex <= 0 || /^(select|choose|--|please select)/i.test(curText);
      }
      const type = (el.getAttribute("type") || "text").toLowerCase();
      if (["radio", "checkbox", "password", "hidden", "file", "submit", "button", "search"].includes(type)) {
        return false;
      }
      return !String(el.value || "").trim();
    });

    if (!candidates.length) return;

    const fieldMap = new Map();
    const requestFields = [];

    candidates.forEach((el, idx) => {
      const meta = extractFieldMeta(el);
      if (JM.isSensitiveField(meta)) return;
      if (!meta.label && !meta.name && !meta.id && !meta.placeholder) return;
      const key = `f_${idx}_${Date.now()}`;
      fieldMap.set(key, { el, meta });
      requestFields.push({ fieldKey: key, ...meta });
    });

    if (!requestFields.length) return;

    chrome.runtime.sendMessage({ type: "MATCH_FIELDS", fields: requestFields }, (resp) => {
      if (chrome.runtime.lastError || !resp?.ok) return;

      let matches = resp.matches;
      if (!resp.brainOnline && resp.fallbackState) {
        if (resp.fallbackState.settings?.autoFillEnabled === false) return;
        matches = {};
        for (const f of requestFields) {
          const r = JM.resolveFallback(f, resp.fallbackState);
          if (r) matches[f.fieldKey] = r;
        }
      }

      if (!matches) return;

      let filledCount = 0;
      for (const [key, res] of Object.entries(matches)) {
        const entry = fieldMap.get(key);
        if (!entry || !res?.value) continue;
        const { el, meta } = entry;
        if (document.activeElement === el || userEditedElements.has(el)) continue;

        if (setNativeValue(el, res.value, res.optionIndex)) {
          el.dataset.jmAutofilled = "1";
          el.style.boxShadow = "inset 0 0 0 1.5px rgba(56, 189, 248, 0.55)";
          filledCount++;
          chrome.runtime.sendMessage({
            type: "RECORD_FILL",
            payload: { label: meta.label, value: res.value, concept: res.concept, domain: location.hostname },
          });
        }
      }
      if (filledCount > 0) showHud(filledCount);
    });
  }

  function scheduleScan(delay = 550) {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(scanAndAutoFill, delay);
  }

  // Track user edits so we learn on blur/change AND never fight manual typing
  document.addEventListener(
    "input",
    (e) => {
      if (e.isTrusted && e.target) userEditedElements.add(e.target);
    },
    true
  );

  document.addEventListener(
    "change",
    (e) => {
      if (!e.isTrusted || !e.target) return;
      const el = e.target;
      if (el.matches?.('input[type="radio"]')) {
        learnFromRadio(el);
      } else {
        learnFromElement(el);
      }
    },
    true
  );

  document.addEventListener(
    "blur",
    (e) => {
      if (e.target && userEditedElements.has(e.target)) {
        learnFromElement(e.target);
      }
    },
    true
  );

  document.addEventListener(
    "submit",
    (e) => {
      const form = e.target;
      if (!form?.querySelectorAll) return;
      form.querySelectorAll("input, textarea, select").forEach((el) => learnFromElement(el));
    },
    true
  );

  // Popup manual "Fill Page Now" trigger
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === "FORCE_FILL_PAGE") {
      scanAndAutoFill();
      sendResponse({ ok: true });
    }
  });

  // Watch dynamic SPA / multi-step modals (Workday, LinkedIn Easy Apply, Ashby)
  const observer = new MutationObserver((mutations) => {
    for (const m of mutations) {
      if (m.addedNodes?.length) {
        scheduleScan(700);
        return;
      }
    }
  });

  observer.observe(document.documentElement, { childList: true, subtree: true });
  scheduleScan(500);
})();
