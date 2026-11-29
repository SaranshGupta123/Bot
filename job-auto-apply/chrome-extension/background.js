const API_BASE = "http://localhost:4040";

async function syncFromLocalBackend() {
  try {
    const res = await fetch(`${API_BASE}/api/extension/bundle`);
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const data = await res.json();
    const existing = await chrome.storage.local.get(["memory", "profile", "autoLearn"]);

    // Merge local Chrome memory with backend memory
    const mergedMap = new Map();
    for (const item of [...(data.memory || []), ...(existing.memory || [])]) {
      if (!item?.normalizedLabel) continue;
      if (!mergedMap.has(item.normalizedLabel)) {
        mergedMap.set(item.normalizedLabel, item);
      }
    }
    const mergedMemory = Array.from(mergedMap.values());

    await chrome.storage.local.set({
      profile: data.profile || existing.profile || {},
      memory: mergedMemory,
      autoLearn: existing.autoLearn !== false,
      lastSyncedAt: new Date().toISOString(),
    });

    // Push any extension-only learned entries back to local server
    if (mergedMemory.length > (data.memory || []).length) {
      await fetch(`${API_BASE}/api/memory/learn`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entries: mergedMemory }),
      }).catch(() => {});
    }

    return { ok: true, memoryCount: mergedMemory.length };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

async function pushLearnedToBackend(entries) {
  try {
    await fetch(`${API_BASE}/api/memory/learn`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entries }),
    });
  } catch {
    // Local dashboard server might not be running — extension still works standalone!
  }
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(["autoLearn"], (res) => {
    if (res.autoLearn === undefined) {
      chrome.storage.local.set({ autoLearn: true });
    }
  });
  syncFromLocalBackend();
});

chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return;
  if (command === "autofill-window") {
    chrome.tabs.sendMessage(tab.id, { action: "AUTOFILL_WINDOW" }).catch(() => {});
  } else if (command === "learn-window") {
    chrome.tabs.sendMessage(tab.id, { action: "LEARN_WINDOW" }).catch(() => {});
  }
});

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg?.type === "SYNC_BACKEND") {
    syncFromLocalBackend().then(sendResponse);
    return true;
  }
  if (msg?.type === "PUSH_LEARNED") {
    pushLearnedToBackend(msg.entries || []).then(() => sendResponse({ ok: true }));
    return true;
  }
});
