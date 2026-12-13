let currentAutoFill = true;

function refresh() {
  chrome.runtime.sendMessage({ type: "GET_STATUS" }, (resp) => {
    if (!resp) return;
    const h = resp.health;
    const f = resp.fallback || {};
    const online = !!h?.ok;
    const brainEl = document.getElementById("brainStatus");
    brainEl.textContent = online ? "Connected" : "Browser Offline Mode";
    brainEl.className = online ? "ok" : "warn";

    document.getElementById("conceptCount").textContent = online
      ? h.conceptCount
      : Object.keys(f.concepts || {}).length;
    document.getElementById("customCount").textContent = online
      ? h.customCount
      : Object.keys(f.customFields || {}).length;

    const settings = online ? h.settings : f.settings || {};
    currentAutoFill = settings.autoFillEnabled !== false;
    const fs = document.getElementById("fillStatus");
    fs.textContent = currentAutoFill ? "ON" : "PAUSED";
    fs.className = currentAutoFill ? "ok" : "warn";
  });
}

document.getElementById("btnFillNow").onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: "FORCE_FILL_PAGE" });
  }
  window.close();
};

document.getElementById("btnToggleFill").onclick = () => {
  chrome.runtime.sendMessage(
    { type: "UPDATE_SETTINGS", patch: { autoFillEnabled: !currentAutoFill } },
    refresh
  );
};

document.getElementById("btnOpenDash").onclick = () => {
  chrome.tabs.create({ url: "http://127.0.0.1:47892/" });
};

refresh();
