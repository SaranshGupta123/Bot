const BRIDGE_BASE = "http://127.0.0.1:10810";

async function getSettings() {
  const res = await chrome.storage.local.get({ autoCatch: true, minSizeMb: 1 });
  return res;
}

async function isNetMergerAlive() {
  try {
    const r = await fetch(BRIDGE_BASE + "/status", { method: "GET" });
    if (!r.ok) return false;
    const j = await r.json();
    return Boolean(j && j.ok);
  } catch {
    return false;
  }
}

async function getCookieHeader(url) {
  try {
    const cookies = await chrome.cookies.getAll({ url });
    if (!cookies || !cookies.length) return "";
    return cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  } catch {
    return "";
  }
}

async function sendToNetMerger({ url, filename, referer }) {
  const cookie = await getCookieHeader(url);
  const res = await fetch(BRIDGE_BASE + "/download", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      url,
      filename: filename || "",
      cookie,
      referer: referer || "",
      userAgent: navigator.userAgent || "",
    }),
  });
  return res.ok;
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "netmerger-download-link",
    title: "⬇ Download with NetMerger (Merged Multi-WAN Speed)",
    contexts: ["link", "video", "audio", "image"],
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== "netmerger-download-link") return;
  const targetUrl = info.linkUrl || info.srcUrl;
  if (!targetUrl || !/^https?:\/\//i.test(targetUrl)) return;
  await sendToNetMerger({
    url: targetUrl,
    filename: "",
    referer: tab && tab.url ? tab.url : "",
  });
});

chrome.downloads.onCreated.addListener(async (item) => {
  try {
    const url = item.finalUrl || item.url;
    if (!url || !/^https?:\/\//i.test(url)) return;

    const { autoCatch, minSizeMb } = await getSettings();
    if (!autoCatch) return;

    // Skip tiny files (< minSizeMb) if size is known; unknown (-1) still gets accelerated!
    const minBytes = Math.max(0, Number(minSizeMb) || 0) * 1024 * 1024;
    if (item.fileSize > 0 && item.fileSize < minBytes) return;

    const alive = await isNetMergerAlive();
    if (!alive) return; // NetMerger app not running -> let Chrome download normally

    const ok = await sendToNetMerger({
      url,
      filename: item.filename || "",
      referer: item.referrer || "",
    });

    if (ok) {
      // Cancel Chrome's slow 1-connection download & erase from bar since NetMerger is blasting it across all NICs!
      await chrome.downloads.cancel(item.id);
      await chrome.downloads.erase({ id: item.id });
    }
  } catch {
    // Never break Chrome downloads on any bridge error
  }
});
