const statusEl = document.getElementById("status");
const autoEl = document.getElementById("autoCatch");
const minEl = document.getElementById("minSize");

async function init() {
  const s = await chrome.storage.local.get({ autoCatch: true, minSizeMb: 1 });
  autoEl.checked = Boolean(s.autoCatch);
  minEl.value = String(s.minSizeMb);

  try {
    const res = await fetch("http://127.0.0.1:10810/status");
    const data = await res.json();
    if (data && data.ok) {
      statusEl.innerHTML = `<span class="ok">● Connected to NetMerger.exe</span><br/>Active WANs (${data.count}): ${(data.adapters || []).join(" + ") || "None"}`;
    } else {
      statusEl.innerHTML = `<span class="err">● NetMerger.exe not ready</span>`;
    }
  } catch {
    statusEl.innerHTML = `<span class="err">● Open NetMerger.exe first</span><br/>Bridge port 127.0.0.1:10810 is offline.`;
  }
}

autoEl.addEventListener("change", () => chrome.storage.local.set({ autoCatch: autoEl.checked }));
minEl.addEventListener("change", () => chrome.storage.local.set({ minSizeMb: Number(minEl.value) }));

init();
