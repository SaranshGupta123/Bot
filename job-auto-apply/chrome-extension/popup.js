const statusEl = document.getElementById("status");
const memListEl = document.getElementById("memList");
const memCountEl = document.getElementById("memCount");
const searchEl = document.getElementById("searchMem");
const chkAutoLearn = document.getElementById("chkAutoLearn");

let allMemory = [];

function setStatus(msg) {
  statusEl.textContent = msg;
}

function renderMemory() {
  const q = searchEl.value.trim().toLowerCase();
  const filtered = q
    ? allMemory.filter(
        (m) =>
          (m.label || "").toLowerCase().includes(q) ||
          (m.value || "").toLowerCase().includes(q),
      )
    : allMemory;

  memCountEl.textContent = allMemory.length;
  if (!filtered.length) {
    memListEl.innerHTML = `<div style="padding:10px;color:#93a4cc;font-size:12px;">No learned answers yet. Fill any form and click "Learn Answers" (or submit a form)!</div>`;
    return;
  }

  memListEl.innerHTML = filtered
    .slice(0, 60)
    .map(
      (m) => `
      <div class="mem-item">
        <div style="flex:1;">
          <div class="mem-label">${escapeHtml(m.label)}</div>
          <div class="mem-val">${escapeHtml(String(m.value).slice(0, 120))}</div>
        </div>
        <button class="del-btn" data-id="${m.id}" title="Delete">✕</button>
      </div>
    `,
    )
    .join("");

  memListEl.querySelectorAll(".del-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.dataset.id;
      allMemory = allMemory.filter((m) => m.id !== id);
      await chrome.storage.local.set({ memory: allMemory });
      renderMemory();
    });
  });
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function loadState() {
  const data = await chrome.storage.local.get(["memory", "autoLearn"]);
  allMemory = Array.isArray(data.memory) ? data.memory : [];
  chkAutoLearn.checked = data.autoLearn !== false;
  renderMemory();
}

async function sendToActiveTab(action) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) return setStatus("⚠️ No active browser tab found.");
  try {
    const res = await chrome.tabs.sendMessage(tab.id, { action });
    if (action === "AUTOFILL_WINDOW") {
      setStatus(
        res?.filled > 0
          ? `✅ Autofilled ${res.filled} field(s) in this window!`
          : "ℹ️ No matching empty fields found on this page.",
      );
    } else if (action === "LEARN_WINDOW") {
      await loadState();
      setStatus(
        `🧠 Learned +${res?.added || 0} new, ${res?.updated || 0} updated field(s)!`,
      );
    }
  } catch {
    setStatus("⚠️ Refresh this tab once so the extension can attach, then try again.");
  }
}

document.getElementById("btnFill").addEventListener("click", () => sendToActiveTab("AUTOFILL_WINDOW"));
document.getElementById("btnLearn").addEventListener("click", () => sendToActiveTab("LEARN_WINDOW"));
document.getElementById("btnSync").addEventListener("click", async () => {
  setStatus("🔄 Syncing with http://localhost:4040...");
  const res = await chrome.runtime.sendMessage({ type: "SYNC_BACKEND" });
  if (res?.ok) {
    await loadState();
    setStatus(`✅ Synced! ${res.memoryCount} learned field(s) ready.`);
  } else {
    setStatus("⚠️ Dashboard not running (start `npm start` in job-auto-apply to sync).");
  }
});

chkAutoLearn.addEventListener("change", () => {
  chrome.storage.local.set({ autoLearn: chkAutoLearn.checked });
});

searchEl.addEventListener("input", renderMemory);
loadState();
