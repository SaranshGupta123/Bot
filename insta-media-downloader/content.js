// InstaVault Content Script (ISOLATED world)
// - Passively collects HD PFP, Photos, Videos, Reels & Stories from Instagram pages the user views.
// - Injects a 1-Click Full Profile Action Bar right near the profile header (Download Full Profile, HD PFP, Pics, Reels/Videos).
// - Injects 1-Click Single Video / Single Photo / Carousel download buttons on posts, modals, tiles, stories, and the Reels player.

(() => {
  if (window.__INSTAVAULT_CONTENT_LOADED__) return;
  window.__INSTAVAULT_CONTENT_LOADED__ = true;

  // Store media bucketed by username
  const storeByUser = new Map(); // username -> Map(id -> item)
  let autoScrollTimer = null;
  let autoScrollStallCount = 0;
  let lastScrollHeight = 0;

  // 1-Click Full Profile Download workflow state
  let fullProfileJob = {
    active: false,
    username: "",
    phase: "", // "posts" | "reels" | "downloading"
    visitedReelsTab: false,
    timer: null,
    stallCount: 0,
    lastHeight: 0,
  };

  let latestBatchState = {
    running: false,
    total: 0,
    completed: 0,
    failed: 0,
    currentLabel: "",
  };

  const RESERVED_PATHS = new Set([
    "p",
    "reel",
    "reels",
    "explore",
    "direct",
    "accounts",
    "stories",
    "tv",
    "channel",
    "about",
    "legal",
    "developer",
    "nametag",
  ]);

  function getActiveUsername() {
    const segs = location.pathname.split("/").filter(Boolean);
    if (segs[0] === "stories" && segs[1] && segs[1].toLowerCase() !== "highlights") {
      return segs[1].toLowerCase();
    }
    if (segs[0] && !RESERVED_PATHS.has(segs[0].toLowerCase())) {
      return segs[0].toLowerCase();
    }
    // Fallback: look for profile header link on single post / reel / highlight viewer
    const headerLink = document.querySelector(
      'div[role="dialog"] header a[href^="/"], article header a[href^="/"], section header a[href^="/"], header a[href^="/"]',
    );
    if (headerLink) {
      const m = headerLink.getAttribute("href")?.match(/^\/([A-Za-z0-9._]+)\/?$/);
      if (m && !RESERVED_PATHS.has(m[1].toLowerCase())) {
        return m[1].toLowerCase();
      }
    }
    return "instagram";
  }

  function isProfilePage() {
    const segs = location.pathname.split("/").filter(Boolean);
    if (segs.length === 0) return false;
    if (RESERVED_PATHS.has(segs[0].toLowerCase())) return false;
    // Allowed profile sub-tabs: /<user>/, /<user>/reels/, /<user>/tagged/, /<user>/saved/
    if (segs.length > 2) return false;
    if (segs.length === 2 && !["reels", "tagged", "saved", "channel", "feed"].includes(segs[1].toLowerCase())) {
      return false;
    }
    return Boolean(document.querySelector("main header"));
  }

  function normalizeKey(url) {
    try {
      const u = new URL(url);
      return `${u.hostname}${u.pathname}`;
    } catch {
      return String(url || "");
    }
  }

  function upsertItem(raw) {
    if (!raw || !raw.url || !raw.url.startsWith("http")) return;
    const uname = (raw.username || getActiveUsername() || "instagram").toLowerCase();
    if (!storeByUser.has(uname)) storeByUser.set(uname, new Map());
    const bucket = storeByUser.get(uname);

    const urlKey = normalizeKey(raw.url);
    const id = raw.category === "pfp" ? `pfp_${uname}` : raw.id || urlKey;

    // If a real video arrives for a shortcode that previously only had a DOM cover photo, upgrade/replace it
    if (raw.isVideo && raw.shortcode) {
      const domId = `dom_${raw.shortcode}`;
      if (bucket.has(domId) && !bucket.get(domId).isVideo) {
        bucket.delete(domId);
      }
    }

    // Avoid duplicate same URL under different IDs
    for (const [existingId, existingItem] of bucket.entries()) {
      if (existingId !== id && normalizeKey(existingItem.url) === urlKey) {
        if ((raw.width || 0) * (raw.height || 0) > (existingItem.width || 0) * (existingItem.height || 0)) {
          bucket.set(existingId, { ...existingItem, ...raw, id: existingId });
        }
        return;
      }
    }

    const prev = bucket.get(id);
    if (prev) {
      const prevScore = (prev.isHdPfp ? 1e9 : 0) + (prev.isVideo ? 1e8 : 0) + (prev.width || 0) * (prev.height || 0);
      const newScore = (raw.isHdPfp ? 1e9 : 0) + (raw.isVideo ? 1e8 : 0) + (raw.width || 0) * (raw.height || 0);
      if (newScore >= prevScore) {
        bucket.set(id, {
          ...prev,
          ...raw,
          id,
          username: uname,
          altThumbs: Array.from(new Set([...(prev.altThumbs || []), ...(raw.altThumbs || [])])).slice(0, 8),
        });
      }
      return;
    }

    bucket.set(id, {
      id,
      mediaId: String(raw.mediaId || "").split("_")[0],
      username: uname,
      category: raw.category || (raw.isVideo ? "video" : "photo"),
      highlightTitle: raw.highlightTitle || "",
      isVideo: Boolean(raw.isVideo),
      url: raw.url,
      thumb: raw.thumb || raw.url,
      altThumbs: Array.isArray(raw.altThumbs) ? raw.altThumbs : [],
      width: Number(raw.width) || 0,
      height: Number(raw.height) || 0,
      isHdPfp: Boolean(raw.isHdPfp),
      shortcode: raw.shortcode || "",
      caption: raw.caption || "",
      takenAt: Number(raw.takenAt) || Date.now(),
      capturedAt: Date.now(),
    });
  }

  function getAllCapturedItems() {
    const out = [];
    for (const bucket of storeByUser.values()) {
      for (const it of bucket.values()) out.push(it);
    }
    return out;
  }

  // Pending bridge requests for on-demand Story & Highlight collection
  const pendingBridgeReqs = new Map();
  const profileHighlightMeta = new Map(); // username -> { highlightCount }
  let isCollectingStoriesHighlights = false;

  function requestStoriesAndHighlights(username) {
    const uname = (username || getActiveUsername()).toLowerCase();
    return new Promise((resolve) => {
      const reqId = `sh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const timeout = setTimeout(() => {
        if (pendingBridgeReqs.has(reqId)) {
          pendingBridgeReqs.delete(reqId);
          resolve({ ok: true, timedOut: true, username: uname });
        }
      }, 45000);

      pendingBridgeReqs.set(reqId, (result) => {
        clearTimeout(timeout);
        resolve(result || { ok: true, username: uname });
      });

      window.postMessage(
        {
          source: "INSTAVAULT_CONTENT",
          type: "COLLECT_STORIES_AND_HIGHLIGHTS",
          username: uname,
          reqId,
        },
        "*",
      );
    });
  }

  function requestCurrentStoryOrHighlight(username, highlightId = "") {
    const uname = (username || getActiveUsername()).toLowerCase();
    return new Promise((resolve) => {
      const reqId = `cursh_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      const timeout = setTimeout(() => {
        if (pendingBridgeReqs.has(reqId)) {
          pendingBridgeReqs.delete(reqId);
          resolve({ ok: true, timedOut: true, username: uname });
        }
      }, 15000);

      pendingBridgeReqs.set(reqId, (result) => {
        clearTimeout(timeout);
        resolve(result || { ok: true, username: uname });
      });

      window.postMessage(
        {
          source: "INSTAVAULT_CONTENT",
          type: "COLLECT_CURRENT_STORY_OR_HIGHLIGHT",
          username: uname,
          highlightId: String(highlightId || ""),
          reqId,
        },
        "*",
      );
    });
  }

  // SPA Story & Highlight Route Auto-Sync: automatically fetches stories/highlights whenever you switch users without refreshing!
  let lastStoryRouteKey = "";
  const recentAutoFetchTimestamps = new Map(); // routeKey -> timestamp

  function getCurrentStoryRouteInfo() {
    if (!location.pathname.startsWith("/stories/")) return null;
    const segs = location.pathname.split("/").filter(Boolean);
    if (segs[1] === "highlights" && segs[2] && /^\d+$/.test(segs[2])) {
      return { isHighlight: true, highlightId: segs[2], username: getActiveUsername(), key: `hl:${segs[2]}` };
    }
    if (segs[1] && segs[1] !== "highlights") {
      const uname = segs[1].toLowerCase();
      return { isHighlight: false, highlightId: "", username: uname, key: `story:${uname}` };
    }
    return null;
  }

  function checkStoryRouteAutoSync() {
    const info = getCurrentStoryRouteInfo();
    if (!info) {
      lastStoryRouteKey = "";
      return;
    }
    if (info.key === lastStoryRouteKey) return;
    lastStoryRouteKey = info.key;

    const now = Date.now();
    const prevFetch = recentAutoFetchTimestamps.get(info.key) || 0;
    if (now - prevFetch < 15000) return;

    // Wait briefly for passive NDJSON GraphQL capture; if still missing, auto-fetch via user's own session
    setTimeout(() => {
      const stillSame = getCurrentStoryRouteInfo()?.key === info.key;
      if (!stillSame) return;

      const { stories, highlights } = getProfileCounts(info.username);
      const alreadyHave = info.isHighlight ? highlights.length > 0 : stories.length > 0;
      if (!alreadyHave) {
        recentAutoFetchTimestamps.set(info.key, Date.now());
        requestCurrentStoryOrHighlight(info.username, info.highlightId).then(() => {
          refreshStoryFloatUI();
        });
      }
    }, 400);
  }

  // Listen to passive media items & Story/Highlight responses from MAIN-world page-bridge.js
  window.addEventListener("message", (ev) => {
    if (ev.source !== window || ev.data?.source !== "INSTAVAULT_BRIDGE") return;
    if (ev.data.type === "MEDIA_BATCH" && Array.isArray(ev.data.items)) {
      for (const item of ev.data.items) {
        upsertItem(item);
      }
      refreshProfileBarUI();
      refreshStoryFloatUI();
    }
    if (ev.data.type === "PROFILE_META" && ev.data.username) {
      profileHighlightMeta.set(ev.data.username.toLowerCase(), {
        userId: ev.data.userId || "",
        highlightCount: Number(ev.data.highlightCount) || 0,
      });
      refreshProfileBarUI();
    }
    if (ev.data.type === "STORIES_HIGHLIGHTS_STATUS" && ev.data.text) {
      showToast(`✨ ${ev.data.text}`);
    }
    if (ev.data.type === "STORIES_HIGHLIGHTS_DONE" && ev.data.reqId) {
      const cb = pendingBridgeReqs.get(ev.data.reqId);
      if (cb) {
        pendingBridgeReqs.delete(ev.data.reqId);
        cb(ev.data.result);
      }
      refreshProfileBarUI();
    }
  });

  // ============================================================
  // TOAST NOTIFICATION
  // ============================================================
  let toastTimer = null;
  function showToast(text, isError = false) {
    let toast = document.getElementById("iv-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "iv-toast";
      document.body.appendChild(toast);
    }
    toast.textContent = text;
    toast.className = `iv-toast iv-toast-show${isError ? " iv-toast-err" : ""}`;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove("iv-toast-show");
    }, 3200);
  }

  // ============================================================
  // DOM FALLBACK SCANNER
  // ============================================================
  function scanDomFallback() {
    const uname = getActiveUsername();
    const isStoriesPage = location.pathname.startsWith("/stories/");

    // 1. Profile header avatar
    const headerImgs = document.querySelectorAll("main header img, header img");
    for (const img of headerImgs) {
      const src = img.currentSrc || img.src;
      if (!src || !src.startsWith("http")) continue;
      const alt = (img.alt || "").toLowerCase();
      if (alt.includes("profile picture") || alt.includes(uname) || img.width >= 70) {
        upsertItem({
          id: `pfp_${uname}`,
          username: uname,
          category: "pfp",
          isVideo: false,
          url: src,
          thumb: src,
          width: img.naturalWidth || 320,
          height: img.naturalHeight || 320,
          caption: `${uname} — Profile Picture`,
        });
        break;
      }
    }

    // 2. Visible high-res images inside posts / stories
    const imgs = document.querySelectorAll("main img, article img, section img, div[role='dialog'] img");
    for (const img of imgs) {
      const src = img.currentSrc || img.src;
      if (!src || !src.startsWith("http")) continue;
      if (img.naturalWidth < 260 && img.width < 180) continue;
      const alt = (img.alt || "").toLowerCase();
      if (alt.includes("profile picture")) continue;

      const parentLink = img.closest("a[href*='/p/'], a[href*='/reel/']");
      const href = parentLink?.getAttribute("href") || "";
      const isReelLink = href.includes("/reel/");
      const scMatch = href.match(/\/(?:p|reel)\/([^/?#]+)/);
      const shortcode = scMatch ? scMatch[1] : "";

      // Skip overwriting a captured video/reel with just its cover thumbnail
      if (shortcode) {
        const bucket = storeByUser.get(uname);
        if (bucket) {
          let alreadyHasVideo = false;
          for (const it of bucket.values()) {
            if (it.shortcode === shortcode && it.isVideo) {
              alreadyHasVideo = true;
              break;
            }
          }
          if (alreadyHasVideo) continue;
        }
      }

      // Skip adding reel grid cover thumbnails as "photo" when clearly a /reel/ tile
      if (isReelLink) continue;

      upsertItem({
        id: shortcode ? `dom_${shortcode}` : `dom_${normalizeKey(src)}`,
        username: uname,
        category: isStoriesPage ? "story" : "photo",
        isVideo: false,
        url: src,
        thumb: src,
        width: img.naturalWidth || img.width || 0,
        height: img.naturalHeight || img.height || 0,
        shortcode,
        caption: (img.alt || "").slice(0, 140),
      });
    }

    // 3. Direct non-blob <video> src if present
    const videos = document.querySelectorAll("video");
    for (const v of videos) {
      const src = v.currentSrc || v.src;
      if (src && src.startsWith("http") && !src.startsWith("blob:")) {
        const scMatch = location.pathname.match(/\/(?:p|reel|reels)\/([^/?#]+)/);
        upsertItem({
          id: `dom_vid_${normalizeKey(src)}`,
          username: uname,
          category: isStoriesPage ? "story" : location.pathname.includes("/reel") ? "reel" : "video",
          isVideo: true,
          url: src,
          thumb: v.poster || "",
          shortcode: scMatch ? scMatch[1] : "",
          width: v.videoWidth || 0,
          height: v.videoHeight || 0,
        });
      }
    }
  }

  function getItemsForProfile(targetUsername) {
    scanDomFallback();
    const activeUser = (targetUsername || getActiveUsername()).toLowerCase();
    const bucket = storeByUser.get(activeUser);
    let items = bucket ? Array.from(bucket.values()) : [];

    // Fallback if on a standalone /p/ or /reel/ page where owner differs from path
    if (items.length === 0 && !targetUsername) {
      items = getAllCapturedItems();
    }

    const order = { pfp: 0, story: 1, highlight: 2, reel: 3, video: 4, photo: 5 };
    items.sort((a, b) => {
      const oa = order[a.category] ?? 9;
      const ob = order[b.category] ?? 9;
      if (oa !== ob) return oa - ob;
      return (b.takenAt || 0) - (a.takenAt || 0);
    });

    return {
      username: activeUser,
      url: location.href,
      autoScrolling: Boolean(autoScrollTimer || fullProfileJob.active),
      items,
    };
  }

  // ============================================================
  // SINGLE DOWNLOAD & BATCH DOWNLOAD HELPERS
  // ============================================================
  function triggerSingleDownload(item, btnEl, defaultLabel) {
    if (!item || !item.url) {
      showToast("Media not captured yet — play or scroll slightly, then try again.", true);
      return;
    }
    const origText = defaultLabel || (btnEl ? btnEl.dataset.origLabel || btnEl.textContent : "Save");
    if (btnEl) {
      btnEl.dataset.origLabel = origText;
      btnEl.classList.add("iv-busy");
      btnEl.textContent = "Saving...";
    }
    chrome.runtime.sendMessage({ type: "DOWNLOAD_ONE", item }, (resp) => {
      if (resp?.ok) {
        const kind = item.category === "pfp" ? "HD Profile Pic" : item.isVideo ? "Video (MP4)" : "Photo";
        showToast(`✓ Saved ${kind} → Downloads/${resp.filename || "InstaVault/"}`);
      } else {
        showToast(resp?.error || "Download failed — please retry.", true);
      }
      if (!btnEl) return;
      btnEl.classList.remove("iv-busy");
      btnEl.textContent = resp?.ok ? "✓ Saved!" : "Retry";
      setTimeout(() => {
        if (btnEl) btnEl.textContent = origText;
      }, 1700);
    });
  }

  function triggerBatchDownload(items, label = "media") {
    if (!Array.isArray(items) || items.length === 0) {
      showToast(`No ${label} captured yet — scroll the page a bit first.`, true);
      return;
    }
    if (items.length === 1) {
      triggerSingleDownload(items[0]);
      return;
    }
    showToast(`📦 Packing ${items.length} ${label} into a single .ZIP archive...`);
    chrome.runtime.sendMessage({ type: "DOWNLOAD_BATCH", items }, (resp) => {
      if (resp && !resp.ok && resp.error) {
        showToast(resp.error, true);
      }
    });
  }

  // ============================================================
  // SMART ITEM MATCHING (Exact Current Visible Photo / Video / Slide / Story / Highlight)
  // ============================================================
  function getUrlStem(url) {
    if (!url || typeof url !== "string") return "";
    try {
      const p = new URL(url).pathname;
      const base = p.split("/").pop() || "";
      return base.toLowerCase();
    } catch {
      return "";
    }
  }

  function matchByThumbUrl(candidates, imgUrl) {
    if (!imgUrl) return null;
    const k = normalizeKey(imgUrl);
    const stem = getUrlStem(imgUrl);
    for (const it of candidates) {
      if (it.url && (normalizeKey(it.url) === k || (stem && getUrlStem(it.url) === stem))) return it;
      if (it.thumb && (normalizeKey(it.thumb) === k || (stem && getUrlStem(it.thumb) === stem))) return it;
      if (Array.isArray(it.altThumbs)) {
        for (const t of it.altThumbs) {
          if (normalizeKey(t) === k || (stem && getUrlStem(t) === stem)) return it;
        }
      }
    }
    return null;
  }

  function isElTrulyVisible(el) {
    if (!el || !el.isConnected) return false;
    let cur = el;
    for (let i = 0; i < 6 && cur && cur !== document.body; i++) {
      if (cur.getAttribute && cur.getAttribute("aria-hidden") === "true") return false;
      const st = window.getComputedStyle(cur);
      if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity || "1") < 0.25) {
        return false;
      }
      cur = cur.parentElement;
    }
    return true;
  }

  function isLargeContentImg(img) {
    if (!img) return false;
    const alt = (img.alt || "").toLowerCase();
    if (alt.includes("profile picture")) return false;
    const r = img.getBoundingClientRect();
    if (r.width < 180 || r.height < 180) return false;
    // Ignore tiny hidden/offscreen carousel slides
    if (r.right <= 0 || r.left >= window.innerWidth || r.bottom <= 0 || r.top >= window.innerHeight) return false;
    if (!isElTrulyVisible(img)) return false;
    return true;
  }

  // Returns the single <video> or large content <img> currently centered on screen inside scopeEl
  function getMostCenteredVisibleMedia(scopeEl = document) {
    const root = scopeEl || document;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scopeRect = root === document ? { left: 0, top: 0, right: vw, bottom: vh } : root.getBoundingClientRect();
    const cx = (Math.max(0, scopeRect.left) + Math.min(vw, scopeRect.right)) / 2;
    const cy = (Math.max(0, scopeRect.top) + Math.min(vh, scopeRect.bottom)) / 2;

    let bestEl = null;
    let bestScore = -1;

    const candidates = [
      ...Array.from(root.querySelectorAll("video")),
      ...Array.from(root.querySelectorAll("img")),
    ];

    for (const el of candidates) {
      const isVid = el.tagName === "VIDEO";
      if (!isElTrulyVisible(el)) continue;
      if (!isVid && !isLargeContentImg(el)) continue;

      const r = el.getBoundingClientRect();
      if (r.width < 180 || r.height < 180) continue;

      const visL = Math.max(0, Math.max(scopeRect.left, r.left));
      const visR = Math.min(vw, Math.min(scopeRect.right, r.right));
      const visT = Math.max(0, Math.max(scopeRect.top, r.top));
      const visB = Math.min(vh, Math.min(scopeRect.bottom, r.bottom));
      const visW = Math.max(0, visR - visL);
      const visH = Math.max(0, visB - visT);
      const visArea = visW * visH;
      if (visArea < 25000) continue;

      const elCx = (r.left + r.right) / 2;
      const elCy = (r.top + r.bottom) / 2;
      const dist = Math.hypot(elCx - cx, elCy - cy);
      // Strongly prefer the slide closest to center (prevents picking previous/next preloaded carousel slides!)
      const centerFactor = 1 / (1 + Math.pow(dist / 160, 2));

      // Playing video beats its own underlying poster <img> at the same spot
      const typeBonus = isVid ? (!el.paused ? 2.8 : 1.6) : 1.0;
      const score = visArea * centerFactor * typeBonus;
      if (score > bestScore) {
        bestScore = score;
        bestEl = el;
      }
    }
    return bestEl;
  }

  // Resolve the EXACT media item the user is currently looking at right now (Story, Highlight, Reel, Video, Carousel Slide, Photo)
  function findExactCurrentVisibleMedia(scopeEl) {
    scanDomFallback();
    const uname = getActiveUsername();
    const userItems = storeByUser.get(uname) ? Array.from(storeByUser.get(uname).values()) : [];
    const allItems = [...userItems, ...getAllCapturedItems()];
    const videoItems = allItems.filter((it) => it.isVideo);

    const activeDialog = !scopeEl ? document.querySelector('div[role="dialog"]') : null;
    const root = scopeEl || activeDialog || document;

    // 1. Story / Highlight viewer: ALWAYS match the ACTUAL visible DOM slide first (handles rapid Next/Prev before URL updates!)
    if (location.pathname.startsWith("/stories/")) {
      const segs = location.pathname.split("/").filter(Boolean);
      const isHlPath = segs[1] === "highlights";
      const urlMediaId = !isHlPath && segs[2] && /^\d{6,}$/.test(segs[2]) ? segs[2] : "";
      const shPool = allItems.filter((it) => it.category === "story" || it.category === "highlight");

      const visEl = getMostCenteredVisibleMedia(document.querySelector("section") || document);
      if (visEl?.tagName === "VIDEO") {
        const directSrc = visEl.currentSrc || visEl.src;
        if (directSrc && directSrc.startsWith("http") && !directSrc.startsWith("blob:")) {
          return {
            id: `cur_sh_vid_${Date.now()}`,
            username: uname,
            category: isHlPath ? "highlight" : "story",
            isVideo: true,
            url: directSrc,
            thumb: visEl.poster || "",
          };
        }
        const shVideos = shPool.filter((it) => it.isVideo);
        if (visEl.poster) {
          const m = matchByThumbUrl(shVideos, visEl.poster);
          if (m) return m;
        }
        const localWrap = visEl.parentElement?.parentElement || visEl.parentElement;
        if (localWrap) {
          for (const im of localWrap.querySelectorAll("img")) {
            if (!isLargeContentImg(im)) continue;
            const m = matchByThumbUrl(shVideos, im.currentSrc || im.src);
            if (m) return m;
          }
        }
      } else if (visEl?.tagName === "IMG") {
        const src = visEl.currentSrc || visEl.src;
        const matched = matchByThumbUrl(shPool, src);
        if (matched) return matched;
        if (src?.startsWith("http")) {
          return {
            id: `cur_sh_img_${Date.now()}`,
            username: uname,
            category: isHlPath ? "highlight" : "story",
            isVideo: false,
            url: src,
            thumb: src,
          };
        }
      }

      // Secondary fallback: match numeric mediaId in URL path ONLY if DOM match failed
      if (urlMediaId) {
        const exactById = shPool.find(
          (it) => it.mediaId === urlMediaId || String(it.id || "").split("_")[0] === urlMediaId,
        );
        if (exactById) return exactById;
      }
    }

    // 2. Find the single centered <video> or <img> currently on screen (handles Carousels, Reels feed, Feed, Modals!)
    const visEl = getMostCenteredVisibleMedia(root);
    if (!visEl) return null;

    if (visEl.tagName === "VIDEO") {
      // 2a. Direct MP4 src
      const directSrc = visEl.currentSrc || visEl.src;
      if (directSrc && directSrc.startsWith("http") && !directSrc.startsWith("blob:")) {
        return {
          id: `cur_vid_${Date.now()}`,
          username: uname,
          category: location.pathname.includes("/reel") ? "reel" : "video",
          isVideo: true,
          url: directSrc,
          thumb: visEl.poster || "",
        };
      }

      // 2b. Match by poster or immediate local slide container <img> (up to 4 parent hops only!)
      if (visEl.poster) {
        const m = matchByThumbUrl(videoItems, visEl.poster);
        if (m) return m;
      }
      let curParent = visEl.parentElement;
      for (let hop = 0; hop < 4 && curParent && curParent !== document.body; hop++) {
        for (const im of curParent.querySelectorAll("img")) {
          const alt = (im.alt || "").toLowerCase();
          if (alt.includes("profile picture")) continue;
          const m = matchByThumbUrl(videoItems, im.currentSrc || im.src);
          if (m) return m;
        }
        curParent = curParent.parentElement;
      }

      // 2c. Match by closest post/reel link shortcode or current URL shortcode
      const localCard = visEl.closest('div[role="dialog"], article, li') || visEl.parentElement;
      const link = localCard?.querySelector("a[href*='/reel/'], a[href*='/p/']");
      const href = link?.getAttribute("href") || location.pathname;
      const scMatch = href.match(/\/(?:p|reel|reels)\/([^/?#]+)/);
      const shortcode = scMatch ? scMatch[1] : "";
      if (shortcode) {
        const scVid = videoItems.find((it) => it.shortcode === shortcode);
        if (scVid) return scVid;
      }

      // 2d. Strict shortcode fallback ONLY for single /reel/<code>/ page (never grab wrong preloaded reel!)
      const singleReelMatch = location.pathname.match(/^\/(?:reel|reels)\/([^/?#]+)/);
      if (singleReelMatch && videoItems.length > 0) {
        const byUrlSc = videoItems.find((it) => it.shortcode === singleReelMatch[1]);
        if (byUrlSc) return byUrlSc;
      }
      return null;
    }

    // 3. Visible element is a large <img> (Photo post, Carousel photo slide, Explore photo, or paused video cover)
    if (visEl.tagName === "IMG") {
      const src = visEl.currentSrc || visEl.src;
      // First check if a captured HD photo OR video matches this exact image URL/stem
      const exactVideo = matchByThumbUrl(videoItems, src);
      if (exactVideo) return exactVideo;
      const exactPhoto = matchByThumbUrl(allItems, src);
      if (exactPhoto) return exactPhoto;
      if (src?.startsWith("http")) {
        const localCard = visEl.closest('div[role="dialog"], article') || root;
        const link = localCard !== document ? localCard.querySelector("a[href*='/p/'], a[href*='/reel/']") : null;
        const scMatch = (link?.getAttribute("href") || location.pathname).match(/\/(?:p|reel)\/([^/?#]+)/);
        return {
          id: `cur_img_${Date.now()}`,
          username: uname,
          category: "photo",
          isVideo: false,
          url: src,
          thumb: src,
          shortcode: scMatch ? scMatch[1] : "",
        };
      }
    }

    return null;
  }

  function findBestVideoForElement(containerEl) {
    scanDomFallback();
    window.postMessage({ source: "INSTAVAULT_CONTENT", type: "RESCAN_HYDRATION" }, "*");

    const uname = getActiveUsername();
    const userItems = storeByUser.get(uname) ? Array.from(storeByUser.get(uname).values()) : [];
    const allItems = [...userItems, ...getAllCapturedItems()];
    const videoItems = allItems.filter((it) => it.isVideo);

    // 1. Direct non-blob <video> URL inside container
    const vidEl = containerEl?.tagName === "VIDEO" ? containerEl : containerEl?.querySelector("video");
    if (vidEl) {
      const directSrc = vidEl.currentSrc || vidEl.src;
      if (directSrc && directSrc.startsWith("http") && !directSrc.startsWith("blob:")) {
        return {
          id: `vid_${Date.now()}`,
          username: uname,
          category: location.pathname.includes("/reel") ? "reel" : "video",
          isVideo: true,
          url: directSrc,
          thumb: vidEl.poster || "",
        };
      }
    }

    // 2. Match by shortcode from link inside container or current URL
    const link =
      containerEl?.closest("a[href*='/reel/'], a[href*='/p/']") ||
      containerEl?.querySelector("a[href*='/reel/'], a[href*='/p/']");
    const href = link?.getAttribute("href") || location.pathname;
    const scMatch = href.match(/\/(?:p|reel|reels)\/([^/?#]+)/);
    const shortcode = scMatch ? scMatch[1] : "";

    if (shortcode) {
      const scVideo = videoItems.find((it) => it.shortcode === shortcode);
      if (scVideo) return scVideo;
    }

    // 3. Match by <video poster> or sibling/nearby <img> thumbnail URL
    if (vidEl?.poster) {
      const m = matchByThumbUrl(videoItems, vidEl.poster);
      if (m) return m;
    }
    const imgs = containerEl ? Array.from(containerEl.querySelectorAll("img")) : [];
    for (const img of imgs) {
      const src = img.currentSrc || img.src;
      const m = matchByThumbUrl(videoItems, src);
      if (m) return m;
    }

    // 4. Strict shortcode match ONLY for single /reel/<code>/ page (never download a wrong preloaded reel!)
    const singleReelMatch = location.pathname.match(/^\/(?:reel|reels)\/([^/?#]+)/);
    if (singleReelMatch && videoItems.length > 0) {
      const exactReel = videoItems.find((it) => it.shortcode === singleReelMatch[1]);
      if (exactReel) return exactReel;
    }

    return null;
  }

  function findBestItemsForArticle(articleEl) {
    scanDomFallback();
    const uname = getActiveUsername();
    const allItems = [
      ...(storeByUser.get(uname) ? Array.from(storeByUser.get(uname).values()) : []),
      ...getAllCapturedItems(),
    ];

    const link = articleEl.querySelector("a[href*='/p/'], a[href*='/reel/']");
    const href = link?.getAttribute("href") || location.pathname;
    const scMatch = href.match(/\/(?:p|reel|reels)\/([^/?#]+)/);
    const shortcode = scMatch ? scMatch[1] : "";

    if (shortcode) {
      const matches = [];
      const seenUrls = new Set();
      for (const it of allItems) {
        if (it.shortcode === shortcode && !seenUrls.has(normalizeKey(it.url))) {
          seenUrls.add(normalizeKey(it.url));
          matches.push(it);
        }
      }
      if (matches.length > 0) return matches;
    }

    const vid = findBestVideoForElement(articleEl);
    if (vid) return [vid];

    // Best photo inside article
    const imgs = Array.from(articleEl.querySelectorAll("img")).filter((im) => {
      const alt = (im.alt || "").toLowerCase();
      return !alt.includes("profile picture") && (im.naturalWidth >= 250 || im.width >= 200);
    });
    if (imgs.length > 0) {
      const best = imgs.sort((a, b) => b.naturalWidth * b.naturalHeight - a.naturalWidth * a.naturalHeight)[0];
      const src = best.currentSrc || best.src;
      if (src?.startsWith("http")) {
        return [
          {
            id: `post_${shortcode || Date.now()}`,
            username: uname,
            category: "photo",
            isVideo: false,
            url: src,
            thumb: src,
            shortcode,
          },
        ];
      }
    }
    return [];
  }

  function findBestItemForElement(el) {
    const uname = getActiveUsername();
    const bucket = storeByUser.get(uname);

    const link = el.closest("a[href*='/p/'], a[href*='/reel/']") || el.querySelector("a[href*='/p/'], a[href*='/reel/']");
    const href = link?.getAttribute("href") || location.pathname;
    const scMatch = href.match(/\/(?:p|reel)\/([^/?#]+)/);
    const shortcode = scMatch ? scMatch[1] : "";

    if (shortcode) {
      const pool = bucket ? Array.from(bucket.values()) : getAllCapturedItems();
      const matches = pool.filter((it) => it.shortcode === shortcode);
      if (matches.length > 0) {
        return matches.find((m) => m.isVideo) || matches[0];
      }
    }

    if (location.pathname.startsWith("/stories/")) {
      const exactVis = findExactCurrentVisibleMedia(el);
      if (exactVis) return exactVis;
      if (bucket) {
        const isHlPath = location.pathname.startsWith("/stories/highlights/");
        const pool = Array.from(bucket.values()).filter((it) =>
          isHlPath ? it.category === "highlight" || it.category === "story" : it.category === "story" || it.category === "highlight",
        );
        const visImg = el.querySelector("img");
        if (visImg?.src) {
          const k = normalizeKey(visImg.src);
          const exact = pool.find((s) => normalizeKey(s.url) === k || normalizeKey(s.thumb) === k);
          if (exact) return exact;
        }
      }
    }

    const vid = findBestVideoForElement(el);
    if (vid) return vid;

    const img = el.querySelector("img");
    if (img?.currentSrc || img?.src) {
      const src = img.currentSrc || img.src;
      return {
        id: `quick_${Date.now()}`,
        username: uname,
        category: location.pathname.startsWith("/stories/") ? "story" : "photo",
        isVideo: false,
        url: src,
        thumb: src,
        shortcode,
      };
    }
    return null;
  }

  // Find the <video> currently centered in the viewport (essential for /reels/ vertical feed!)
  function getMostVisibleVideo() {
    const videos = Array.from(document.querySelectorAll("video"));
    if (videos.length === 0) return null;
    const vh = window.innerHeight;
    let best = null;
    let bestScore = -1;
    for (const v of videos) {
      const r = v.getBoundingClientRect();
      if (r.width < 120 || r.height < 120) continue;
      const visTop = Math.max(0, r.top);
      const visBot = Math.min(vh, r.bottom);
      const visH = Math.max(0, visBot - visTop);
      if (visH <= 0) continue;
      const playBonus = !v.paused ? 1.5 : 1.0;
      const score = visH * r.width * playBonus;
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  // ============================================================
  // 1-CLICK FULL PROFILE DOWNLOAD WORKFLOW
  // ============================================================
  function stopFullProfileJob(shouldDownloadNow = false) {
    if (fullProfileJob.timer) {
      clearInterval(fullProfileJob.timer);
      fullProfileJob.timer = null;
    }
    const targetUser = fullProfileJob.username || getActiveUsername();
    const wasActive = fullProfileJob.active;
    fullProfileJob.active = false;
    fullProfileJob.phase = "";
    fullProfileJob.stallCount = 0;
    refreshProfileBarUI();

    if (wasActive && shouldDownloadNow) {
      const data = getItemsForProfile(targetUser);
      if (data.items.length > 0) {
        triggerBatchDownload(data.items, `@${targetUser} full profile files`);
      } else {
        showToast("No media captured yet on this profile.", true);
      }
    }
  }

  async function startFullProfileOneClick() {
    if (fullProfileJob.active) {
      // Clicking again stops collecting and starts downloading immediately!
      stopFullProfileJob(true);
      return;
    }
    if (latestBatchState.running) {
      showToast("A batch download is already running — wait or cancel it first.", true);
      return;
    }

    stopAutoScroll();
    const uname = getActiveUsername();
    window.postMessage({ source: "INSTAVAULT_CONTENT", type: "RESCAN_HYDRATION" }, "*");
    scanDomFallback();

    const alreadyOnReels = location.pathname.toLowerCase().includes("/reels");
    fullProfileJob = {
      active: true,
      username: uname,
      phase: "stories_highlights",
      visitedReelsTab: alreadyOnReels,
      timer: null,
      stallCount: 0,
      lastHeight: document.documentElement.scrollHeight,
    };

    showToast(`✨ Collecting Stories & Highlights for @${uname}...`);
    refreshProfileBarUI();

    // Phase 1: Collect all present active Stories & Highlights for this profile
    isCollectingStoriesHighlights = true;
    await requestStoriesAndHighlights(uname);
    isCollectingStoriesHighlights = false;

    // If user clicked Stop & Save Now during phase 1, abort scrolling cleanly
    if (!fullProfileJob.active || getActiveUsername() !== fullProfileJob.username) {
      return;
    }

    fullProfileJob.phase = alreadyOnReels ? "reels" : "posts";
    fullProfileJob.lastHeight = document.documentElement.scrollHeight;
    showToast(`🚀 Collecting Posts, Reels & Videos for @${uname}...`);
    refreshProfileBarUI();

    fullProfileJob.timer = setInterval(() => {
      if (!fullProfileJob.active) return;

      // Stop safely if user navigated away to another profile
      if (getActiveUsername() !== fullProfileJob.username) {
        stopFullProfileJob(false);
        return;
      }

      window.scrollBy({ top: Math.round(window.innerHeight * 0.9), behavior: "smooth" });
      scanDomFallback();
      refreshProfileBarUI();

      const nowH = document.documentElement.scrollHeight;
      const atBottom = window.scrollY + window.innerHeight >= nowH - 60;

      if (nowH <= fullProfileJob.lastHeight && atBottom) {
        fullProfileJob.stallCount++;
        if (fullProfileJob.stallCount >= 4) {
          // Finished scrolling current tab! Try switching to the profile's Reels tab once to grab Reels MP4s too
          if (!fullProfileJob.visitedReelsTab) {
            const reelsTab = document.querySelector(
              `a[href="/${fullProfileJob.username}/reels/"], a[href$="/reels/"]`,
            );
            if (reelsTab) {
              fullProfileJob.visitedReelsTab = true;
              fullProfileJob.phase = "reels";
              fullProfileJob.stallCount = -2; // Give Reels tab extra time to load
              window.scrollTo({ top: 0, behavior: "instant" });
              reelsTab.click();
              fullProfileJob.lastHeight = 0;
              showToast(`🎬 Now collecting Reels & Videos for @${fullProfileJob.username}...`);
              refreshProfileBarUI();
              return;
            }
          }
          // All done collecting -> scroll back near top and download everything!
          window.scrollTo({ top: 0, behavior: "smooth" });
          stopFullProfileJob(true);
        }
      } else {
        fullProfileJob.stallCount = 0;
        fullProfileJob.lastHeight = nowH;
      }
    }, 1050);
  }

  // ============================================================
  // ON-PAGE PROFILE 1-CLICK ACTION BAR (Injected right near profile header)
  // ============================================================
  function getProfileCounts(uname) {
    const bucket = storeByUser.get(uname);
    const items = bucket ? Array.from(bucket.values()) : [];
    const pfp = items.find((it) => it.category === "pfp") || null;
    const photos = items.filter((it) => it.category === "photo");
    const videosAndReels = items.filter((it) => it.category === "reel" || it.category === "video");
    const stories = items.filter((it) => it.category === "story");
    const highlights = items.filter((it) => it.category === "highlight");
    const storiesAndHighlights = [...stories, ...highlights];
    return { items, pfp, photos, videosAndReels, stories, highlights, storiesAndHighlights };
  }

  function refreshProfileBarUI() {
    const bar = document.getElementById("iv-profile-bar");
    if (!bar) return;

    const uname = getActiveUsername();
    bar.dataset.username = uname;
    const { items, pfp, photos, videosAndReels, stories, highlights, storiesAndHighlights } = getProfileCounts(uname);

    const userEl = bar.querySelector(".iv-pb-user");
    const statsEl = bar.querySelector(".iv-pb-stats");
    const btnFull = bar.querySelector("#iv-pb-full");
    const btnPfp = bar.querySelector("#iv-pb-pfp");
    const btnSH = bar.querySelector("#iv-pb-sh");
    const btnPics = bar.querySelector("#iv-pb-pics");
    const btnVideos = bar.querySelector("#iv-pb-videos");
    const progWrap = bar.querySelector("#iv-pb-progress");
    const progText = bar.querySelector("#iv-pb-progress-text");
    const progFill = bar.querySelector("#iv-pb-progress-fill");

    if (userEl) userEl.textContent = `@${uname}`;
    if (statsEl) {
      const hlTrayCount = profileHighlightMeta.get(uname)?.highlightCount || 0;
      const hlLabel = highlights.length > 0 ? `${highlights.length} highlights` : hlTrayCount > 0 ? `${hlTrayCount} highlight albums` : "0 highlights";
      statsEl.textContent = `${items.length} ready · ${pfp ? "HD PFP ✓" : "PFP"} · ${stories.length} stories · ${hlLabel} · ${photos.length} pics · ${videosAndReels.length} reels/videos`;
    }

    if (btnFull) {
      if (fullProfileJob.active) {
        btnFull.classList.add("iv-pb-running");
        btnFull.textContent = `⏹ Stop & ZIP Now (${items.length})`;
      } else {
        btnFull.classList.remove("iv-pb-running");
        btnFull.textContent = `⬇ Download Full Profile (${items.length || "All"})`;
      }
    }
    if (btnPfp) btnPfp.textContent = pfp?.isHdPfp ? "🖼 HD PFP" : "🖼 PFP";
    if (btnSH) {
      if (isCollectingStoriesHighlights && !fullProfileJob.active) {
        btnSH.textContent = "⏳ Fetching Stories/Highlights...";
      } else {
        const countLabel = storiesAndHighlights.length > 0 ? ` (${storiesAndHighlights.length})` : "";
        btnSH.textContent = `✨ Stories & Highlights${countLabel}`;
      }
    }
    if (btnPics) btnPics.textContent = `📸 Pics (${photos.length})`;
    if (btnVideos) btnVideos.textContent = `🎬 Reels & Videos (${videosAndReels.length})`;

    if (progWrap && progText && progFill) {
      if (latestBatchState.running) {
        progWrap.classList.remove("iv-hidden");
        const done = latestBatchState.completed + latestBatchState.failed;
        const pct = latestBatchState.total > 0 ? Math.round((done / latestBatchState.total) * 100) : 0;
        const prefix = latestBatchState.mode === "zip" ? "📦 ZIP:" : "⬇ Downloading";
        progText.textContent = `${prefix} ${done}/${latestBatchState.total} — ${latestBatchState.currentLabel}`;
        progFill.style.width = `${pct}%`;
      } else {
        progWrap.classList.add("iv-hidden");
      }
    }
  }

  function injectProfileBar() {
    if (!isProfilePage()) {
      document.getElementById("iv-profile-bar")?.remove();
      return;
    }

    const header = document.querySelector("main header");
    if (!header) return;

    let bar = document.getElementById("iv-profile-bar");
    if (!bar) {
      bar = document.createElement("section");
      bar.id = "iv-profile-bar";
      bar.className = "iv-profile-bar";
      bar.innerHTML = `
        <div class="iv-pb-top">
          <div class="iv-pb-brand">
            <span class="iv-pb-logo">⬇</span>
            <div class="iv-pb-meta">
              <div class="iv-pb-title">InstaVault <span class="iv-pb-user">@instagram</span></div>
              <div class="iv-pb-stats">Scanning profile media...</div>
            </div>
          </div>
          <div class="iv-pb-actions">
            <button type="button" id="iv-pb-full" class="iv-pb-btn iv-pb-primary" title="Auto-collect and download HD PFP + all Stories + Highlights + Pics + Reels + Videos in 1 ZIP">
              ⬇ Download Full Profile
            </button>
            <button type="button" id="iv-pb-sh" class="iv-pb-btn iv-pb-sh" title="Fetch & download all active Stories and Highlights on this profile as a ZIP">
              ✨ Stories & Highlights
            </button>
            <button type="button" id="iv-pb-pfp" class="iv-pb-btn" title="Download HD Profile Picture">
              🖼 HD PFP
            </button>
            <button type="button" id="iv-pb-pics" class="iv-pb-btn" title="Download all captured photos on this profile (ZIP if multiple)">
              📸 Pics (0)
            </button>
            <button type="button" id="iv-pb-videos" class="iv-pb-btn" title="Download all captured Reels & Videos on this profile (ZIP if multiple)">
              🎬 Reels & Videos (0)
            </button>
          </div>
        </div>
        <div id="iv-pb-progress" class="iv-pb-progress iv-hidden">
          <div class="iv-pb-prog-row">
            <span id="iv-pb-progress-text">Downloading...</span>
            <button type="button" id="iv-pb-cancel" class="iv-pb-cancel">Cancel</button>
          </div>
          <div class="iv-pb-prog-track"><div id="iv-pb-progress-fill" class="iv-pb-prog-fill"></div></div>
        </div>
      `;

      // Wire 1-click button handlers
      bar.querySelector("#iv-pb-full").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        startFullProfileOneClick();
      });

      bar.querySelector("#iv-pb-sh").addEventListener("click", async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isCollectingStoriesHighlights) return;
        const uname = getActiveUsername();
        isCollectingStoriesHighlights = true;
        refreshProfileBarUI();
        showToast(`✨ Fetching all Stories & Highlights for @${uname}...`);
        await requestStoriesAndHighlights(uname);
        isCollectingStoriesHighlights = false;
        refreshProfileBarUI();

        const { storiesAndHighlights } = getProfileCounts(uname);
        if (storiesAndHighlights.length === 0) {
          showToast(`No active Stories or Highlights found for @${uname} (or login required).`, true);
          return;
        }
        triggerBatchDownload(storiesAndHighlights, `@${uname} stories & highlights`);
      });

      bar.querySelector("#iv-pb-pfp").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        scanDomFallback();
        const uname = getActiveUsername();
        const { pfp } = getProfileCounts(uname);
        const headerImg = document.querySelector("main header img");
        const target = pfp || (headerImg?.src ? {
          id: `pfp_${uname}`,
          username: uname,
          category: "pfp",
          isVideo: false,
          url: headerImg.currentSrc || headerImg.src,
        } : null);
        triggerSingleDownload(target, e.currentTarget, e.currentTarget.textContent);
      });

      bar.querySelector("#iv-pb-pics").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        scanDomFallback();
        const uname = getActiveUsername();
        const { photos } = getProfileCounts(uname);
        triggerBatchDownload(photos, `@${uname} photos`);
      });

      bar.querySelector("#iv-pb-videos").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        scanDomFallback();
        const uname = getActiveUsername();
        const { videosAndReels } = getProfileCounts(uname);
        if (videosAndReels.length === 0) {
          const reelsTab = document.querySelector(`a[href="/${uname}/reels/"], a[href$="/reels/"]`);
          if (reelsTab && !location.pathname.includes("/reels")) {
            showToast("Opening Reels tab to capture videos — click Reels & Videos again in 2s!");
            reelsTab.click();
            return;
          }
        }
        triggerBatchDownload(videosAndReels, `@${uname} reels & videos`);
      });

      bar.querySelector("#iv-pb-cancel").addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        chrome.runtime.sendMessage({ type: "CANCEL_BATCH" });
        showToast("Download cancelled.");
      });

      // Insert directly below the profile <header> so it sits right near the profile info & avatar
      header.insertAdjacentElement("afterend", bar);
    }

    refreshProfileBarUI();
  }

  // ============================================================
  // ON-PAGE SINGLE VIDEO / POST / TILE / PFP / STORY BUTTONS
  // ============================================================
  function injectQuickButtons() {
    scanDomFallback();
    injectProfileBar();

    // 1. Profile Picture quick-download badge on avatar (Profile pages ONLY — never on Home Feed posts)
    if (isProfilePage()) {
      const headerImg = document.querySelector("main header img[alt*='profile picture' i], main header canvas + span img");
      const avatarWrap = headerImg?.closest("button, span, div");
      if (avatarWrap && !avatarWrap.querySelector(".iv-quick-btn")) {
        if (getComputedStyle(avatarWrap).position === "static") avatarWrap.style.position = "relative";
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "iv-quick-btn iv-pfp-btn";
        btn.textContent = "HD PFP";
        btn.title = "Download HD Profile Picture (InstaVault)";
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          scanDomFallback();
          const uname = getActiveUsername();
          const pfp = storeByUser.get(uname)?.get(`pfp_${uname}`) || {
            id: `pfp_${uname}`,
            username: uname,
            category: "pfp",
            isVideo: false,
            url: headerImg.currentSrc || headerImg.src,
          };
          triggerSingleDownload(pfp, btn, "HD PFP");
        });
        avatarWrap.appendChild(btn);
      }
    }

    // 2. Post / Reel grid tiles (Single Photo or Single Video quick save)
    const tiles = document.querySelectorAll("main a[href*='/p/'], main a[href*='/reel/']");
    for (const tile of tiles) {
      if (tile.querySelector(".iv-quick-btn")) continue;
      if (tile.offsetWidth < 110 || tile.offsetHeight < 110) continue;
      if (getComputedStyle(tile).position === "static") tile.style.position = "relative";

      const href = tile.getAttribute("href") || "";
      const isReelOrVid =
        href.includes("/reel/") ||
        Boolean(tile.querySelector('svg[aria-label*="Reel" i], svg[aria-label*="Clip" i], svg[aria-label*="Video" i]'));

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `iv-quick-btn${isReelOrVid ? " iv-vid-pill" : ""}`;
      btn.textContent = isReelOrVid ? "⬇ Video" : "⬇ Photo";
      btn.title = isReelOrVid ? "Download this single video (InstaVault)" : "Download this photo (InstaVault)";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const item = findBestItemForElement(tile);
        if (isReelOrVid && (!item || !item.isVideo)) {
          showToast("Open this Reel once (or open the Reels tab) to capture its MP4, then click ⬇ Download Video!", true);
          return;
        }
        if (item) triggerSingleDownload(item, btn, btn.textContent);
      });
      tile.appendChild(btn);
    }

    // 3. Single Post / Video / Feed <article> & Dialog modal download bar (Save Current + All Slides ZIP for carousels)
    const articles = document.querySelectorAll('article, div[role="dialog"]');
    for (const art of articles) {
      if (art.tagName === "ARTICLE" && art.closest('div[role="dialog"]')) continue;
      if (art.offsetWidth < 260 || art.offsetHeight < 260) continue;
      const hasMedia = Boolean(art.querySelector("video, img[src*='cdninstagram'], img[src*='fbcdn']"));
      if (!hasMedia) continue;

      const curVis = getMostCenteredVisibleMedia(art);
      const isCurVideo = curVis?.tagName === "VIDEO";
      const isCarousel = Boolean(
        art.querySelector('button[aria-label="Next" i], button[aria-label="Go Back" i], ul li img'),
      );

      const existingBar = art.querySelector(":scope > .iv-single-media-bar");
      if (existingBar) {
        const curBtn = existingBar.querySelector(".iv-cur-btn");
        if (curBtn && !curBtn.classList.contains("iv-busy")) {
          const wantLabel = isCurVideo ? "⬇ Save Current Video" : "⬇ Save Current Photo";
          if (curBtn.textContent !== "✓ Saved!" && curBtn.textContent !== wantLabel) {
            curBtn.textContent = wantLabel;
          }
        }
        continue;
      }

      const isDialog = art.getAttribute("role") === "dialog";
      const bar = document.createElement("div");
      bar.className = isDialog
        ? "iv-single-media-bar iv-dialog-media-bar"
        : "iv-single-media-bar iv-feed-inline-bar";

      const curBtn = document.createElement("button");
      curBtn.type = "button";
      curBtn.className = "iv-single-media-btn iv-cur-btn";
      curBtn.textContent = isCurVideo ? "⬇ Save Current Video" : "⬇ Save Current Photo";
      curBtn.title = "Save the exact photo or video slide you are looking at right now";
      curBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const item = findExactCurrentVisibleMedia(art);
        if (item) {
          triggerSingleDownload(item, curBtn, curBtn.textContent);
        } else {
          showToast("Wait 1 second for media to buffer, then click Save Current again.", true);
        }
      });
      bar.appendChild(curBtn);

      if (isCarousel) {
        const allBtn = document.createElement("button");
        allBtn.type = "button";
        allBtn.className = "iv-single-media-btn iv-slides-btn";
        allBtn.textContent = "📦 All Slides";
        allBtn.title = "Download every slide in this carousel post as a ZIP";
        allBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const items = findBestItemsForArticle(art);
          if (items.length >= 2) {
            triggerBatchDownload(items, `carousel slides (${items.length})`);
          } else if (items.length === 1) {
            triggerSingleDownload(items[0], allBtn, "📦 All Slides");
          } else {
            showToast("Click Next once on the carousel so Instagram loads all slides, then click All Slides.", true);
          }
        });
        bar.appendChild(allBtn);
      }

      if (isDialog && getComputedStyle(art).position === "static") art.style.position = "relative";
      art.appendChild(bar);
    }

    // 4. Universal Floating "⬇ Save Current" button whenever viewing ANY Reel, Video, Photo, Post, or Modal
    const isStoryView = location.pathname.startsWith("/stories/");
    const currentScreenMedia = !isStoryView ? getMostCenteredVisibleMedia(document.querySelector('div[role="dialog"]') || document) : null;
    const isReelView = location.pathname.startsWith("/reel/") || location.pathname.startsWith("/reels");

    if (!isStoryView && (isReelView || currentScreenMedia)) {
      const isVidNow = isReelView || currentScreenMedia?.tagName === "VIDEO";
      const wantFloatLabel = isVidNow ? "⬇ Save Current Video" : "⬇ Save Current Photo";
      let floatBtn = document.getElementById("iv-current-float-btn");
      if (!floatBtn) {
        floatBtn = document.createElement("button");
        floatBtn.id = "iv-current-float-btn";
        floatBtn.type = "button";
        floatBtn.className = "iv-float-btn iv-video-float-btn";
        floatBtn.textContent = wantFloatLabel;
        floatBtn.title = "Save the exact photo/video/reel you are seeing right now (Shortcut: Alt+S)";
        floatBtn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const item = findExactCurrentVisibleMedia();
          if (item) {
            triggerSingleDownload(item, floatBtn, floatBtn.textContent);
          } else {
            showToast("Media still buffering — let it load 1s, then click Save Current again.", true);
          }
        });
        document.body.appendChild(floatBtn);
      } else if (!floatBtn.classList.contains("iv-busy") && floatBtn.textContent !== "✓ Saved!") {
        floatBtn.textContent = wantFloatLabel;
      }
    } else {
      document.getElementById("iv-current-float-btn")?.remove();
    }

    // 5. Active Story / Highlight Viewer floating save buttons (Exact Current Slide + All Slides ZIP, live-updated on user switch!)
    if (isStoryView) {
      const storySection = document.querySelector("section");
      if (storySection && !document.getElementById("iv-story-float-group")) {
        const group = document.createElement("div");
        group.id = "iv-story-float-group";
        group.className = "iv-story-float-group";

        const btnOne = document.createElement("button");
        btnOne.id = "iv-story-one-btn";
        btnOne.type = "button";
        btnOne.className = "iv-float-btn iv-story-float-btn";
        btnOne.title = "Save the exact slide currently shown on screen (Shortcut: Alt+S)";
        btnOne.addEventListener("click", async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const sec = document.querySelector("section") || document;
          let item = findExactCurrentVisibleMedia(sec);
          // If viewing a video or uncached story/highlight after SPA navigation, auto-fetch on the spot without refresh!
          const info = getCurrentStoryRouteInfo();
          if ((!item || (sec.querySelector("video") && !item.isVideo)) && info) {
            btnOne.textContent = "Loading...";
            await requestCurrentStoryOrHighlight(info.username, info.highlightId);
            item = findExactCurrentVisibleMedia(sec);
          }
          if (item) triggerSingleDownload(item, btnOne, btnOne.dataset.baseLabel || "⬇ Save Current Story");
          else {
            refreshStoryFloatUI();
            showToast("Could not detect current slide yet — wait 1s and click again.", true);
          }
        });

        const btnAll = document.createElement("button");
        btnAll.id = "iv-story-all-btn";
        btnAll.type = "button";
        btnAll.className = "iv-float-btn iv-story-all-btn";
        btnAll.addEventListener("click", async (e) => {
          e.preventDefault();
          e.stopPropagation();
          const info = getCurrentStoryRouteInfo();
          const isHlView = Boolean(info?.isHighlight || location.pathname.startsWith("/stories/highlights/"));
          const uname = info?.username || getActiveUsername();
          showToast(`✨ Collecting all ${isHlView ? "Highlights" : "Stories"} for @${uname}...`);
          if (isHlView && info?.highlightId) {
            await requestCurrentStoryOrHighlight(uname, info.highlightId);
          } else {
            await requestCurrentStoryOrHighlight(uname, "");
          }
          const { stories, highlights, storiesAndHighlights } = getProfileCounts(uname);
          const list = isHlView
            ? highlights.length > 0 ? highlights : storiesAndHighlights
            : stories.length > 0 ? stories : storiesAndHighlights;
          if (list.length === 0) {
            // Try broader collector as fallback
            await requestStoriesAndHighlights(uname);
            const retry = getProfileCounts(uname);
            const retryList = isHlView ? retry.highlights : retry.stories;
            triggerBatchDownload(retryList.length ? retryList : retry.storiesAndHighlights, isHlView ? `@${uname} highlights` : `@${uname} stories`);
            return;
          }
          triggerBatchDownload(list, isHlView ? `@${uname} highlights` : `@${uname} stories`);
        });

        group.appendChild(btnAll);
        group.appendChild(btnOne);
        document.body.appendChild(group);
      }
      refreshStoryFloatUI();
    } else {
      document.getElementById("iv-story-float-group")?.remove();
    }
  }

  function refreshStoryFloatUI() {
    const btnOne = document.getElementById("iv-story-one-btn");
    const btnAll = document.getElementById("iv-story-all-btn");
    if (!btnOne || !btnAll) return;

    const info = getCurrentStoryRouteInfo();
    const isHlView = Boolean(info?.isHighlight || location.pathname.startsWith("/stories/highlights/"));
    const uname = info?.username || getActiveUsername();
    const { stories, highlights } = getProfileCounts(uname);
    const count = isHlView ? highlights.length : stories.length;

    const oneLabel = isHlView ? "⬇ Save Current Highlight" : "⬇ Save Current Story";
    btnOne.dataset.baseLabel = oneLabel;
    if (!btnOne.classList.contains("iv-busy") && btnOne.textContent !== "✓ Saved!" && btnOne.textContent !== "Loading...") {
      btnOne.textContent = oneLabel;
    }

    const allLabel = isHlView
      ? `📦 Save Highlight${count ? ` (${count})` : ""}`
      : `📦 Save @${uname} Stories${count ? ` (${count})` : ""}`;
    if (!btnAll.classList.contains("iv-busy")) {
      btnAll.textContent = allLabel;
    }
  }

  // Keyboard shortcut: Alt + S saves the exact photo / video / reel / story / highlight currently on screen!
  window.addEventListener("keydown", async (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "s") {
      e.preventDefault();
      let item = findExactCurrentVisibleMedia();
      const info = getCurrentStoryRouteInfo();
      if (!item && info) {
        await requestCurrentStoryOrHighlight(info.username, info.highlightId);
        item = findExactCurrentVisibleMedia();
      }
      if (item) {
        triggerSingleDownload(item);
      } else {
        showToast("No visible photo or video detected on screen right now.", true);
      }
    }
  });

  // Fast 600ms SPA route watcher + 1100ms UI injector
  setInterval(checkStoryRouteAutoSync, 600);
  setInterval(injectQuickButtons, 1100);

  // ============================================================
  // AUTO-SCROLL & COLLECT HELPER (for popup button)
  // ============================================================
  function stopAutoScroll() {
    if (autoScrollTimer) {
      clearInterval(autoScrollTimer);
      autoScrollTimer = null;
    }
    autoScrollStallCount = 0;
  }

  function startAutoScroll() {
    stopAutoScroll();
    lastScrollHeight = document.documentElement.scrollHeight;
    autoScrollStallCount = 0;
    autoScrollTimer = setInterval(() => {
      window.scrollBy({ top: Math.round(window.innerHeight * 0.85), behavior: "smooth" });
      scanDomFallback();
      refreshProfileBarUI();
      const nowH = document.documentElement.scrollHeight;
      if (nowH <= lastScrollHeight && window.scrollY + window.innerHeight >= nowH - 40) {
        autoScrollStallCount++;
        if (autoScrollStallCount >= 5) {
          stopAutoScroll();
        }
      } else {
        autoScrollStallCount = 0;
        lastScrollHeight = nowH;
      }
    }, 1100);
  }

  // ============================================================
  // POPUP & BACKGROUND MESSAGE HANDLER
  // ============================================================
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return false;

    if (msg.type === "BATCH_PROGRESS" && msg.state) {
      const wasRunning = latestBatchState.running;
      latestBatchState = { ...msg.state };
      refreshProfileBarUI();
      if (wasRunning && !latestBatchState.running && latestBatchState.completed > 0) {
        if (latestBatchState.mode === "zip" && latestBatchState.zipFilename) {
          showToast(
            `✓ Saved ZIP (${latestBatchState.completed} files) → Downloads/${latestBatchState.zipFilename}`,
          );
        } else {
          showToast(
            `✓ Finished! Saved ${latestBatchState.completed} file${latestBatchState.completed === 1 ? "" : "s"} to Downloads/InstaVault/`,
          );
        }
      }
      return false;
    }

    if (msg.type === "GET_MEDIA") {
      sendResponse(getItemsForProfile());
      return true;
    }

    if (msg.type === "SCAN_NOW") {
      window.postMessage({ source: "INSTAVAULT_CONTENT", type: "RESCAN_HYDRATION" }, "*");
      const info = getCurrentStoryRouteInfo();
      if (info) {
        requestCurrentStoryOrHighlight(info.username, info.highlightId).then(() => {
          refreshStoryFloatUI();
          sendResponse(getItemsForProfile(info.username));
        });
      } else {
        setTimeout(() => {
          sendResponse(getItemsForProfile());
        }, 220);
      }
      return true;
    }

    if (msg.type === "COLLECT_STORIES_HIGHLIGHTS") {
      const uname = getActiveUsername();
      requestStoriesAndHighlights(uname).then(() => {
        sendResponse(getItemsForProfile(uname));
      });
      return true;
    }

    if (msg.type === "START_AUTOSCROLL") {
      startAutoScroll();
      sendResponse({ ok: true, autoScrolling: true });
      return true;
    }

    if (msg.type === "STOP_AUTOSCROLL") {
      stopAutoScroll();
      stopFullProfileJob(false);
      sendResponse({ ok: true, autoScrolling: false });
      return true;
    }

    if (msg.type === "CLEAR_PROFILE") {
      const uname = getActiveUsername();
      storeByUser.delete(uname);
      refreshProfileBarUI();
      sendResponse({ ok: true });
      return true;
    }

    return false;
  });
})();
