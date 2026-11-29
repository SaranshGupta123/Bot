// InstaVault Background Service Worker (Manifest V3)
// Manages single & paced batch downloads into organized Downloads/InstaVault/<username>/<category>/ folders.

let batchState = {
  running: false,
  cancelRequested: false,
  total: 0,
  completed: 0,
  failed: 0,
  currentLabel: "",
};

function sanitizeSegment(str, fallback = "media") {
  const cleaned = String(str || "")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .replace(/\.+$/g, "")
    .trim()
    .slice(0, 48);
  return cleaned || fallback;
}

function guessExtension(item) {
  if (item.isVideo) return "mp4";
  try {
    const pathname = new URL(item.url).pathname.toLowerCase();
    if (pathname.endsWith(".mp4")) return "mp4";
    if (pathname.endsWith(".webp")) return "webp";
    if (pathname.endsWith(".png")) return "png";
    if (pathname.endsWith(".jpeg") || pathname.endsWith(".jpg")) return "jpg";
  } catch {
    // ignore
  }
  return "jpg";
}

function buildFilename(item, index = 0) {
  const user = sanitizeSegment(item.username, "instagram");
  const folderMap = {
    pfp: "pfp",
    story: "stories",
    reel: "reels",
    video: "videos",
    photo: "photos",
  };
  const folder = folderMap[item.category] || "media";
  const ext = guessExtension(item);
  const shortId = sanitizeSegment(
    item.shortcode || String(item.id || "").replace(/^dom_|^pfp_/, ""),
    `item_${index + 1}`,
  ).slice(0, 28);
  const stamp = item.takenAt
    ? new Date(item.takenAt > 1e12 ? item.takenAt : item.takenAt * 1000)
        .toISOString()
        .slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  return `InstaVault/${user}/${folder}/${user}_${folder}_${stamp}_${shortId}.${ext}`;
}

function downloadSingle(item, index = 0) {
  return new Promise((resolve) => {
    if (!item || !item.url || !item.url.startsWith("http")) {
      resolve({ ok: false, error: "Invalid media URL" });
      return;
    }

    const filename = buildFilename(item, index);
    chrome.downloads.download(
      {
        url: item.url,
        filename,
        saveAs: false,
        conflictAction: "uniquify",
      },
      (downloadId) => {
        if (chrome.runtime.lastError || !downloadId) {
          resolve({
            ok: false,
            error: chrome.runtime.lastError?.message || "Download failed",
          });
          return;
        }
        resolve({ ok: true, downloadId, filename });
      },
    );
  });
}

function broadcastBatchProgress() {
  chrome.runtime.sendMessage({ type: "BATCH_PROGRESS", state: { ...batchState } }).catch(() => {});
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runBatchDownload(items) {
  if (batchState.running) return { ok: false, error: "A batch download is already running." };
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "No items selected." };
  }

  batchState = {
    running: true,
    cancelRequested: false,
    total: items.length,
    completed: 0,
    failed: 0,
    currentLabel: "",
  };
  broadcastBatchProgress();

  for (let i = 0; i < items.length; i++) {
    if (batchState.cancelRequested) break;
    const item = items[i];
    batchState.currentLabel = `${item.category.toUpperCase()} #${i + 1}`;
    broadcastBatchProgress();

    const res = await downloadSingle(item, i);
    if (res.ok) batchState.completed++;
    else batchState.failed++;

    broadcastBatchProgress();
    if (i < items.length - 1 && !batchState.cancelRequested) {
      await sleep(320); // Gentle pacing prevents Chrome download throttling
    }
  }

  const finished = {
    ok: true,
    completed: batchState.completed,
    failed: batchState.failed,
    cancelled: batchState.cancelRequested,
  };
  batchState.running = false;
  batchState.cancelRequested = false;
  broadcastBatchProgress();
  return finished;
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  if (msg.type === "DOWNLOAD_ONE") {
    downloadSingle(msg.item, msg.index || 0).then(sendResponse);
    return true;
  }

  if (msg.type === "DOWNLOAD_BATCH") {
    runBatchDownload(msg.items).then(sendResponse);
    return true;
  }

  if (msg.type === "CANCEL_BATCH") {
    batchState.cancelRequested = true;
    broadcastBatchProgress();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "GET_BATCH_STATE") {
    sendResponse({ state: { ...batchState } });
    return true;
  }

  return false;
});
