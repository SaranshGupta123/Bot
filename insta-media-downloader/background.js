// InstaVault Background Service Worker (Manifest V3)
// - Single file downloads save directly into Downloads/InstaVault/<username>/<category>/
// - Multi-file downloads (2+ items) automatically pack into ONE clean .zip archive via MV3 Offscreen Document.

let batchState = {
  running: false,
  cancelRequested: false,
  mode: "zip", // "zip" | "single"
  total: 0,
  completed: 0,
  failed: 0,
  currentLabel: "",
  zipFilename: "",
};

// Track blob URLs owned by offscreen.js so we revoke them once Chrome finishes writing the ZIP
const pendingZipBlobs = new Map(); // downloadId -> blobUrl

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

function getCategoryFolder(category) {
  const folderMap = {
    pfp: "pfp",
    story: "stories",
    highlight: "highlights",
    reel: "reels",
    video: "videos",
    photo: "photos",
  };
  return folderMap[category] || "media";
}

function getSubfolderPath(item) {
  const folder = getCategoryFolder(item.category);
  if (item.category === "highlight" && item.highlightTitle) {
    const hlFolder = sanitizeSegment(item.highlightTitle, "Highlight");
    return `${folder}/${hlFolder}`;
  }
  return folder;
}

function buildFilename(item, index = 0) {
  const user = sanitizeSegment(item.username, "instagram");
  const folderPath = getSubfolderPath(item);
  const folderTag = getCategoryFolder(item.category);
  const ext = guessExtension(item);
  const shortId = sanitizeSegment(
    item.shortcode || String(item.id || "").replace(/^dom_|^pfp_/, ""),
    `item_${index + 1}`,
  ).slice(0, 28);
  const stamp = item.takenAt
    ? new Date(item.takenAt > 1e12 ? item.takenAt : item.takenAt * 1000).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  return `InstaVault/${user}/${folderPath}/${user}_${folderTag}_${stamp}_${shortId}.${ext}`;
}

function buildZipEntryPath(item, index = 0) {
  const user = sanitizeSegment(item.username, "instagram");
  const folderPath = getSubfolderPath(item);
  const folderTag = getCategoryFolder(item.category);
  const ext = guessExtension(item);
  const shortId = sanitizeSegment(
    item.shortcode || String(item.id || "").replace(/^dom_|^pfp_/, ""),
    `item_${index + 1}`,
  ).slice(0, 28);
  const stamp = item.takenAt
    ? new Date(item.takenAt > 1e12 ? item.takenAt : item.takenAt * 1000).toISOString().slice(0, 10)
    : new Date().toISOString().slice(0, 10);
  const num = String(index + 1).padStart(3, "0");

  return `${folderPath}/${num}_${user}_${folderTag}_${stamp}_${shortId}.${ext}`;
}

function buildZipArchiveName(items) {
  const firstUser = sanitizeSegment(items[0]?.username, "instagram");
  const cats = new Set(items.map((it) => it.category || "media"));
  let tag = "full_profile";
  if (cats.size === 1) {
    tag = getCategoryFolder(Array.from(cats)[0]);
  } else if (cats.size === 2 && cats.has("reel") && cats.has("video")) {
    tag = "reels_videos";
  } else if (cats.size === 2 && cats.has("story") && cats.has("highlight")) {
    tag = "stories_highlights";
  }
  const stamp = new Date().toISOString().slice(0, 10);
  return `InstaVault/${firstUser}/${firstUser}_${tag}_${items.length}files_${stamp}.zip`;
}

function downloadUrlToFile(url, filename) {
  return new Promise((resolve) => {
    chrome.downloads.download(
      {
        url,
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

function downloadSingle(item, index = 0) {
  if (!item || !item.url || !item.url.startsWith("http")) {
    return Promise.resolve({ ok: false, error: "Invalid media URL" });
  }
  return downloadUrlToFile(item.url, buildFilename(item, index));
}

function broadcastBatchProgress() {
  const payload = { type: "BATCH_PROGRESS", state: { ...batchState } };
  chrome.runtime.sendMessage(payload).catch(() => {});
  chrome.tabs.query({ url: "https://www.instagram.com/*" }, (tabs) => {
    if (!Array.isArray(tabs)) return;
    for (const tab of tabs) {
      if (tab.id) {
        chrome.tabs.sendMessage(tab.id, payload).catch(() => {});
      }
    }
  });
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL("offscreen.html");
  if (typeof chrome.runtime.getContexts === "function") {
    const existing = await chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [offscreenUrl],
    });
    if (existing.length > 0) return;
  }
  try {
    await chrome.offscreen.createDocument({
      url: "offscreen.html",
      reasons: ["BLOBS"],
      justification: "Create a ZIP archive blob URL for multi-file Instagram media downloads.",
    });
  } catch (err) {
    // Ignore if already created in parallel
    if (!String(err?.message || "").toLowerCase().includes("single offscreen")) {
      throw err;
    }
  }
}

function revokeOffscreenBlob(blobUrl) {
  if (!blobUrl) return;
  chrome.runtime
    .sendMessage({ target: "OFFSCREEN", type: "REVOKE_BLOB", blobUrl })
    .catch(() => {});
}

// Clean up ZIP blob URLs once Chrome finishes or interrupts the download
chrome.downloads.onChanged.addListener((delta) => {
  if (!delta || !pendingZipBlobs.has(delta.id)) return;
  const st = delta.state?.current;
  if (st === "complete" || st === "interrupted") {
    const blobUrl = pendingZipBlobs.get(delta.id);
    pendingZipBlobs.delete(delta.id);
    setTimeout(() => revokeOffscreenBlob(blobUrl), 2500);
  }
});

async function runIndividualFallback(items) {
  batchState.mode = "single";
  batchState.completed = 0;
  batchState.failed = 0;

  for (let i = 0; i < items.length; i++) {
    if (batchState.cancelRequested) break;
    const item = items[i];
    batchState.currentLabel = `${(item.category || "MEDIA").toUpperCase()} #${i + 1}`;
    broadcastBatchProgress();

    const res = await downloadSingle(item, i);
    if (res.ok) batchState.completed++;
    else batchState.failed++;

    broadcastBatchProgress();
    if (i < items.length - 1 && !batchState.cancelRequested) {
      await sleep(320);
    }
  }

  return {
    ok: true,
    isZip: false,
    completed: batchState.completed,
    failed: batchState.failed,
    cancelled: batchState.cancelRequested,
  };
}

async function runBatchDownload(items) {
  if (batchState.running) return { ok: false, error: "A batch download is already running." };
  if (!Array.isArray(items) || items.length === 0) {
    return { ok: false, error: "No items selected." };
  }

  // If only 1 item is requested, save that single file directly (no ZIP wrapper needed)
  if (items.length === 1) {
    const singleRes = await downloadSingle(items[0], 0);
    return {
      ok: singleRes.ok,
      isZip: false,
      completed: singleRes.ok ? 1 : 0,
      failed: singleRes.ok ? 0 : 1,
      filename: singleRes.filename || "",
      error: singleRes.error,
    };
  }

  // Multiple files (2+) -> Automatically bundle into ONE .zip archive!
  const zipFilename = buildZipArchiveName(items);
  batchState = {
    running: true,
    cancelRequested: false,
    mode: "zip",
    total: items.length,
    completed: 0,
    failed: 0,
    currentLabel: `Preparing ZIP for ${items.length} files...`,
    zipFilename,
  };
  broadcastBatchProgress();

  try {
    await ensureOffscreenDocument();

    const entries = items.map((item, idx) => ({
      url: item.url,
      pathInZip: buildZipEntryPath(item, idx),
      label: `${(item.category || "MEDIA").toUpperCase()} #${idx + 1}`,
      takenAt: item.takenAt || 0,
    }));

    const zipRes = await chrome.runtime.sendMessage({
      target: "OFFSCREEN",
      type: "BUILD_ZIP",
      entries,
    });

    if (batchState.cancelRequested) {
      if (zipRes?.blobUrl) revokeOffscreenBlob(zipRes.blobUrl);
      const cancelledRes = {
        ok: false,
        isZip: true,
        cancelled: true,
        completed: 0,
        failed: 0,
        error: "ZIP download cancelled.",
      };
      batchState.running = false;
      batchState.cancelRequested = false;
      batchState.completed = 0;
      batchState.failed = 0;
      broadcastBatchProgress();
      return cancelledRes;
    }

    if (zipRes?.ok && zipRes.blobUrl) {
      batchState.completed = zipRes.completed;
      batchState.failed = zipRes.failed;
      batchState.currentLabel = "Saving ZIP file...";
      broadcastBatchProgress();

      const dl = await downloadUrlToFile(zipRes.blobUrl, zipFilename);
      if (dl.ok && dl.downloadId) {
        pendingZipBlobs.set(dl.downloadId, zipRes.blobUrl);
        // Safety revoke after 5 minutes even if onChanged is missed
        setTimeout(() => {
          if (pendingZipBlobs.has(dl.downloadId)) {
            pendingZipBlobs.delete(dl.downloadId);
            revokeOffscreenBlob(zipRes.blobUrl);
          }
        }, 5 * 60 * 1000);

        const finished = {
          ok: true,
          isZip: true,
          completed: zipRes.completed,
          failed: zipRes.failed,
          zipFilename: dl.filename || zipFilename,
          sizeBytes: zipRes.sizeBytes || 0,
        };
        batchState.running = false;
        batchState.cancelRequested = false;
        batchState.zipFilename = finished.zipFilename;
        broadcastBatchProgress();
        return finished;
      }

      revokeOffscreenBlob(zipRes.blobUrl);
    }

    // Fallback to individual downloads only if ZIP packing couldn't fetch bytes
    const fallback = await runIndividualFallback(items);
    batchState.running = false;
    batchState.cancelRequested = false;
    broadcastBatchProgress();
    return fallback;
  } catch (err) {
    // Graceful fallback if offscreen API is unavailable
    const fallback = await runIndividualFallback(items);
    batchState.running = false;
    batchState.cancelRequested = false;
    broadcastBatchProgress();
    return { ...fallback, zipFallbackReason: err?.message || "" };
  }
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || !msg.type) return false;

  // Live packing progress from offscreen.js
  if (msg.type === "OFFSCREEN_ZIP_PROGRESS") {
    if (batchState.running && batchState.mode === "zip") {
      batchState.completed = msg.completed ?? batchState.completed;
      batchState.failed = msg.failed ?? batchState.failed;
      batchState.total = msg.total ?? batchState.total;
      batchState.currentLabel = msg.currentLabel || batchState.currentLabel;
      broadcastBatchProgress();
    }
    return false;
  }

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
    chrome.runtime.sendMessage({ target: "OFFSCREEN", type: "CANCEL_ZIP" }).catch(() => {});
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
