/**
 * Background service worker bridging the Chrome/Edge extension with
 * the Windows local JobMemory daemon (http://127.0.0.1:47892) and chrome.storage.local.
 */

const LOCAL_BRAIN_URL = "http://127.0.0.1:47892";
const STORAGE_KEY = "jobMemoryState_v1";

async function getLocalFallbackState() {
  const res = await chrome.storage.local.get(STORAGE_KEY);
  return (
    res[STORAGE_KEY] || {
      settings: {
        autoFillEnabled: true,
        autoLearnEnabled: true,
        excludedDomains: [],
      },
      concepts: {},
      customFields: {},
    }
  );
}

async function saveLocalFallbackState(state) {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
}

async function callBrain(path, method = "GET", body = null) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1400);
    const opts = {
      method,
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
    };
    if (body !== null) opts.body = JSON.stringify(body);
    const res = await fetch(`${LOCAL_BRAIN_URL}${path}`, opts);
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  (async () => {
    if (!msg || !msg.type) {
      sendResponse({ ok: false });
      return;
    }

    if (msg.type === "LEARN_FIELD") {
      const brainRes = await callBrain("/api/learn", "POST", msg.payload);
      // Mirror to extension storage too so offline browser fallback stays synced
      const state = await getLocalFallbackState();
      if (msg.localConcept && msg.payload?.value) {
        state.concepts[msg.localConcept] = {
          value: msg.payload.value,
          updatedAt: Date.now(),
        };
      } else if (msg.localCustomKey && msg.payload?.value) {
        state.customFields[msg.localCustomKey] = {
          label: msg.payload.label || msg.localCustomKey,
          tokens: msg.localTokens || [],
          value: msg.payload.value,
          updatedAt: Date.now(),
        };
      }
      await saveLocalFallbackState(state);
      sendResponse({ ok: true, brainOnline: !!brainRes, brainRes });
      return;
    }

    if (msg.type === "MATCH_FIELDS") {
      const brainRes = await callBrain("/api/match", "POST", { fields: msg.fields || [] });
      if (brainRes && brainRes.ok) {
        sendResponse({ ok: true, brainOnline: true, matches: brainRes.matches || {} });
        return;
      }
      const state = await getLocalFallbackState();
      sendResponse({ ok: true, brainOnline: false, fallbackState: state });
      return;
    }

    if (msg.type === "RECORD_FILL") {
      await callBrain("/api/record-fill", "POST", msg.payload || {});
      sendResponse({ ok: true });
      return;
    }

    if (msg.type === "GET_STATUS") {
      const health = await callBrain("/api/health", "GET");
      const fallback = await getLocalFallbackState();
      sendResponse({ ok: true, health, fallback });
      return;
    }

    if (msg.type === "UPDATE_SETTINGS") {
      const patch = msg.patch || {};
      const state = await getLocalFallbackState();
      state.settings = { ...(state.settings || {}), ...patch };
      await saveLocalFallbackState(state);
      await callBrain("/api/settings", "POST", patch);
      sendResponse({ ok: true, settings: state.settings });
      return;
    }

    sendResponse({ ok: false });
  })();
  return true;
});
