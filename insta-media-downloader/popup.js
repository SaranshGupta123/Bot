// InstaVault Popup Controller
// Supports One-by-One, Selected, and All-at-Once downloads + Auto-Scroll Collection.

let activeTabId = null;
let allItems = [];
let activeCategory = "all";
let selectedIds = new Set();
let autoScrolling = false;
let pollTimer = null;

const els = {
  notIgView: document.getElementById("not-ig-view"),
  mainView: document.getElementById("main-view"),
  btnOpenIg: document.getElementById("btn-open-ig"),
  btnFetchSH: document.getElementById("btn-fetch-sh"),
  btnRescan: document.getElementById("btn-rescan"),
  btnAutoscroll: document.getElementById("btn-autoscroll"),
  profileAvatar: document.getElementById("profile-avatar"),
  profileUsername: document.getElementById("profile-username"),
  profileStats: document.getElementById("profile-stats"),
  btnDlPfp: document.getElementById("btn-dl-pfp"),
  tabs: Array.from(document.querySelectorAll("#category-tabs .tab")),
  btnSelectVisible: document.getElementById("btn-select-visible"),
  btnClearSel: document.getElementById("btn-clear-sel"),
  btnDlSelected: document.getElementById("btn-dl-selected"),
  btnDlAll: document.getElementById("btn-dl-all"),
  selCount: document.getElementById("sel-count"),
  allCount: document.getElementById("all-count"),
  progressBox: document.getElementById("progress-box"),
  progressText: document.getElementById("progress-text"),
  progressFill: document.getElementById("progress-fill"),
  btnCancelBatch: document.getElementById("btn-cancel-batch"),
  mediaGrid: document.getElementById("media-grid"),
  emptyState: document.getElementById("empty-state"),
  tipBar: document.getElementById("tip-bar"),
};

function getVisibleItems() {
  if (activeCategory === "all") return allItems;
  return allItems.filter((it) => it.category === activeCategory);
}

function updateCounts() {
  const counts = { all: allItems.length, pfp: 0, story: 0, highlight: 0, reel: 0, photo: 0, video: 0 };
  for (const it of allItems) {
    if (counts[it.category] !== undefined) counts[it.category]++;
  }
  for (const [k, v] of Object.entries(counts)) {
    const el = document.getElementById(`cnt-${k}`);
    if (el) el.textContent = String(v);
  }

  const visible = getVisibleItems();
  const validSelected = allItems.filter((it) => selectedIds.has(it.id));
  els.selCount.textContent = String(validSelected.length);
  els.allCount.textContent = String(visible.length);
  els.btnDlSelected.disabled = validSelected.length === 0;
  els.btnDlAll.disabled = visible.length === 0;

  const pfpItem = allItems.find((it) => it.category === "pfp");
  els.btnDlPfp.disabled = !pfpItem;
  if (pfpItem?.thumb) {
    els.profileAvatar.src = pfpItem.thumb;
  }
  els.profileStats.textContent = `${counts.all} captured · ${counts.story} stories · ${counts.highlight} highlights · ${counts.reel} reels · ${counts.photo} pics`;
}

function renderGrid() {
  updateCounts();
  const visible = getVisibleItems();
  els.mediaGrid.innerHTML = "";

  if (visible.length === 0) {
    els.emptyState.classList.remove("hidden");
    return;
  }
  els.emptyState.classList.add("hidden");

  const frag = document.createDocumentFragment();
  visible.forEach((item, idx) => {
    const isSel = selectedIds.has(item.id);
    const card = document.createElement("div");
    card.className = `media-card${isSel ? " selected" : ""}`;
    card.dataset.id = item.id;

    const img = document.createElement("img");
    img.src = item.thumb || item.url;
    img.alt = item.caption || item.category;
    img.loading = "lazy";
    img.referrerPolicy = "no-referrer";
    card.appendChild(img);

    const check = document.createElement("div");
    check.className = "card-check";
    check.textContent = isSel ? "✓" : "";
    card.appendChild(check);

    const badge = document.createElement("span");
    badge.className = `card-badge ${item.category}`;
    badge.textContent =
      item.category === "highlight"
        ? item.isVideo
          ? "HL MP4"
          : "HIGHLIGHT"
        : item.isVideo && item.category === "story"
          ? "STORY MP4"
          : item.category;
    card.appendChild(badge);

    const actions = document.createElement("div");
    actions.className = "card-actions";

    const resSpan = document.createElement("span");
    resSpan.className = "card-res";
    resSpan.textContent = item.width && item.height ? `${item.width}×${item.height}` : item.isVideo ? "MP4" : "IMG";
    actions.appendChild(resSpan);

    const btnGroup = document.createElement("div");
    btnGroup.className = "card-btns";

    const openBtn = document.createElement("button");
    openBtn.type = "button";
    openBtn.className = "card-open-btn";
    openBtn.title = "Open full media in new tab";
    openBtn.textContent = "↗";
    openBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      chrome.tabs.create({ url: item.url });
    });

    const dlBtn = document.createElement("button");
    dlBtn.type = "button";
    dlBtn.className = "card-dl-btn";
    dlBtn.title = "Download this file now";
    dlBtn.textContent = "⬇";
    dlBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      dlBtn.textContent = "…";
      chrome.runtime.sendMessage({ type: "DOWNLOAD_ONE", item, index: idx }, (resp) => {
        dlBtn.textContent = resp?.ok ? "✓" : "!";
        setTimeout(() => {
          dlBtn.textContent = "⬇";
        }, 1400);
      });
    });

    btnGroup.appendChild(openBtn);
    btnGroup.appendChild(dlBtn);
    actions.appendChild(btnGroup);
    card.appendChild(actions);

    // Clicking the card toggles multi-select
    card.addEventListener("click", () => {
      if (selectedIds.has(item.id)) selectedIds.delete(item.id);
      else selectedIds.add(item.id);
      renderGrid();
    });

    frag.appendChild(card);
  });

  els.mediaGrid.appendChild(frag);
}

function updateAutoScrollBtn() {
  if (autoScrolling) {
    els.btnAutoscroll.textContent = "■ Stop Scroll";
    els.btnAutoscroll.classList.add("running");
  } else {
    els.btnAutoscroll.textContent = "⬇ Auto-Scroll";
    els.btnAutoscroll.classList.remove("running");
  }
}

function applyProgress(st) {
  if (!st) return;
  if (st.running) {
    els.progressBox.classList.remove("hidden");
    const done = st.completed + st.failed;
    const pct = st.total > 0 ? Math.round((done / st.total) * 100) : 0;
    const prefix = st.mode === "zip" ? "📦 Packing ZIP" : "Downloading";
    els.progressText.textContent = `${prefix} ${done}/${st.total} (${st.currentLabel})...`;
    els.progressFill.style.width = `${pct}%`;
  } else if (st.total > 0 && st.completed + st.failed > 0) {
    els.progressBox.classList.remove("hidden");
    els.progressFill.style.width = "100%";
    if (st.mode === "zip" && st.zipFilename) {
      els.progressText.textContent = `✓ Saved ZIP (${st.completed} files${
        st.failed ? `, ${st.failed} skipped` : ""
      }) → Downloads/${st.zipFilename}`;
    } else {
      els.progressText.textContent = `Done! Saved ${st.completed} file${st.completed === 1 ? "" : "s"}${
        st.failed ? ` (${st.failed} failed)` : ""
      } to Downloads/InstaVault/`;
    }
    setTimeout(() => {
      els.progressBox.classList.add("hidden");
    }, 5000);
  } else {
    els.progressBox.classList.add("hidden");
  }
}

function fetchMediaFromTab(type = "GET_MEDIA") {
  if (!activeTabId) return;
  chrome.tabs.sendMessage(activeTabId, { type }, (resp) => {
    if (chrome.runtime.lastError || !resp) {
      els.tipBar.innerHTML =
        "Refresh this Instagram tab once (<b>F5</b>) so InstaVault attaches cleanly to the page.";
      return;
    }
    els.profileUsername.textContent = `@${resp.username || "instagram"}`;
    allItems = Array.isArray(resp.items) ? resp.items : [];
    autoScrolling = Boolean(resp.autoScrolling);
    updateAutoScrollBtn();
    renderGrid();
  });
}

// Listen for live batch download progress from background.js
chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "BATCH_PROGRESS") {
    applyProgress(msg.state);
  }
});

// UI Event Listeners
els.btnOpenIg.addEventListener("click", () => {
  chrome.tabs.create({ url: "https://www.instagram.com/" });
});

els.btnFetchSH.addEventListener("click", () => {
  if (!activeTabId) return;
  els.btnFetchSH.textContent = "⏳ Fetching...";
  els.btnFetchSH.disabled = true;
  chrome.tabs.sendMessage(activeTabId, { type: "COLLECT_STORIES_HIGHLIGHTS" }, (resp) => {
    els.btnFetchSH.textContent = "✨ Stories/HL";
    els.btnFetchSH.disabled = false;
    if (!chrome.runtime.lastError && resp) {
      allItems = Array.isArray(resp.items) ? resp.items : allItems;
      renderGrid();
    }
  });
});

els.btnRescan.addEventListener("click", () => fetchMediaFromTab("SCAN_NOW"));

els.btnAutoscroll.addEventListener("click", () => {
  if (!activeTabId) return;
  const cmd = autoScrolling ? "STOP_AUTOSCROLL" : "START_AUTOSCROLL";
  chrome.tabs.sendMessage(activeTabId, { type: cmd }, (resp) => {
    if (resp) {
      autoScrolling = Boolean(resp.autoScrolling);
      updateAutoScrollBtn();
    }
  });
});

els.btnDlPfp.addEventListener("click", () => {
  const pfp = allItems.find((it) => it.category === "pfp");
  if (!pfp) return;
  els.btnDlPfp.textContent = "Saving...";
  chrome.runtime.sendMessage({ type: "DOWNLOAD_ONE", item: pfp, index: 0 }, (resp) => {
    els.btnDlPfp.textContent = resp?.ok ? "✓ Saved!" : "Retry";
    setTimeout(() => {
      els.btnDlPfp.textContent = "⬇ HD PFP";
    }, 1500);
  });
});

els.tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    els.tabs.forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    activeCategory = tab.dataset.cat;
    renderGrid();
  });
});

els.btnSelectVisible.addEventListener("click", () => {
  for (const it of getVisibleItems()) selectedIds.add(it.id);
  renderGrid();
});

els.btnClearSel.addEventListener("click", () => {
  selectedIds.clear();
  renderGrid();
});

els.btnDlSelected.addEventListener("click", () => {
  const toDownload = allItems.filter((it) => selectedIds.has(it.id));
  if (toDownload.length === 0) return;
  chrome.runtime.sendMessage({ type: "DOWNLOAD_BATCH", items: toDownload });
});

els.btnDlAll.addEventListener("click", () => {
  const toDownload = getVisibleItems();
  if (toDownload.length === 0) return;
  chrome.runtime.sendMessage({ type: "DOWNLOAD_BATCH", items: toDownload });
});

els.btnCancelBatch.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "CANCEL_BATCH" });
});

// Initialize popup against active browser tab
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tab = tabs?.[0];
  if (!tab || !tab.url || !tab.url.startsWith("https://www.instagram.com/")) {
    els.notIgView.classList.remove("hidden");
    els.mainView.classList.add("hidden");
    return;
  }

  activeTabId = tab.id;
  els.notIgView.classList.add("hidden");
  els.mainView.classList.remove("hidden");

  fetchMediaFromTab("SCAN_NOW");
  chrome.runtime.sendMessage({ type: "GET_BATCH_STATE" }, (res) => {
    if (res?.state?.running) applyProgress(res.state);
  });

  // Live refresh while popup is open (automatically updates when switching users/stories or auto-scrolling!)
  pollTimer = setInterval(() => {
    fetchMediaFromTab("GET_MEDIA");
  }, 1600);
});

window.addEventListener("unload", () => {
  if (pollTimer) clearInterval(pollTimer);
});
