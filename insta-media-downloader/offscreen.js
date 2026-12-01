// InstaVault MV3 Offscreen Document
// Fetches multiple media files, packs them into a single ZIP archive using ZipBuilder,
// and exposes a blob: URL for chrome.downloads.download() (since MV3 service workers lack URL.createObjectURL).

let activeCancel = false;
const activeBlobUrls = new Set();

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchMediaBytes(url) {
  // Try standard extension fetch (honors host_permissions in manifest.json)
  const res = await fetch(url, { credentials: "omit", cache: "force-cache" });
  if (!res.ok) {
    // Retry with credentials included if needed
    const res2 = await fetch(url, { credentials: "include" });
    if (!res2.ok) throw new Error(`HTTP ${res2.status}`);
    return new Uint8Array(await res2.arrayBuffer());
  }
  return new Uint8Array(await res.arrayBuffer());
}

async function packItemsIntoZip(entries) {
  activeCancel = false;
  const zip = new ZipBuilder();
  let completed = 0;
  let failed = 0;
  let totalBytes = 0;

  for (let i = 0; i < entries.length; i++) {
    if (activeCancel) break;
    const entry = entries[i];

    chrome.runtime
      .sendMessage({
        type: "OFFSCREEN_ZIP_PROGRESS",
        completed,
        failed,
        total: entries.length,
        currentLabel: `Packing ${entry.label || `#${i + 1}`} (${i + 1}/${entries.length})`,
      })
      .catch(() => {});

    try {
      const bytes = await fetchMediaBytes(entry.url);
      if (bytes.byteLength > 0) {
        const modDate = entry.takenAt
          ? new Date(entry.takenAt > 1e12 ? entry.takenAt : entry.takenAt * 1000)
          : new Date();
        zip.addFile(entry.pathInZip, bytes, modDate);
        completed++;
        totalBytes += bytes.byteLength;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }

    chrome.runtime
      .sendMessage({
        type: "OFFSCREEN_ZIP_PROGRESS",
        completed,
        failed,
        total: entries.length,
        currentLabel: `Packed ${completed}/${entries.length} into ZIP`,
      })
      .catch(() => {});

    // Gentle pacing to avoid CDN throttling
    if (i < entries.length - 1 && !activeCancel) {
      await sleep(120);
    }
  }

  if (completed === 0) {
    return {
      ok: false,
      cancelled: activeCancel,
      completed: 0,
      failed,
      error: activeCancel ? "Cancelled before any files were packed." : "Could not fetch media bytes for ZIP.",
    };
  }

  chrome.runtime
    .sendMessage({
      type: "OFFSCREEN_ZIP_PROGRESS",
      completed,
      failed,
      total: entries.length,
      currentLabel: `Finalizing ZIP (${(totalBytes / (1024 * 1024)).toFixed(1)} MB)...`,
    })
    .catch(() => {});

  const blob = zip.toBlob();
  const blobUrl = URL.createObjectURL(blob);
  activeBlobUrls.add(blobUrl);

  return {
    ok: true,
    blobUrl,
    completed,
    failed,
    cancelled: activeCancel,
    sizeBytes: blob.size,
  };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg || msg.target !== "OFFSCREEN") return false;

  if (msg.type === "BUILD_ZIP") {
    packItemsIntoZip(msg.entries || [])
      .then(sendResponse)
      .catch((err) => sendResponse({ ok: false, error: err?.message || "ZIP creation failed" }));
    return true;
  }

  if (msg.type === "CANCEL_ZIP") {
    activeCancel = true;
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "REVOKE_BLOB" && msg.blobUrl) {
    if (activeBlobUrls.has(msg.blobUrl)) {
      URL.revokeObjectURL(msg.blobUrl);
      activeBlobUrls.delete(msg.blobUrl);
    }
    sendResponse({ ok: true });
    return true;
  }

  return false;
});
