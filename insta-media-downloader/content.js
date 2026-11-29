// InstaVault Content Script (ISOLATED world)
// Collects passively captured media per Instagram profile, provides DOM fallback scanning,
// injects sleek 1-click quick-download buttons on posts/stories/reels/PFP, and handles auto-scroll collection.

(() => {
  if (window.__INSTAVAULT_CONTENT_LOADED__) return;
  window.__INSTAVAULT_CONTENT_LOADED__ = true;

  // Store media bucketed by username (plus "__all__" fallback)
  const storeByUser = new Map(); // username -> Map(id -> item)
  let autoScrollTimer = null;
  let autoScrollStallCount = 0;
  let lastScrollHeight = 0;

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
  ]);

  function getActiveUsername() {
    const segs = location.pathname.split("/").filter(Boolean);
    if (segs[0] === "stories" && segs[1]) {
      return segs[1].toLowerCase();
    }
    if (segs[0] && !RESERVED_PATHS.has(segs[0].toLowerCase())) {
      return segs[0].toLowerCase();
    }
    // Fallback: look for profile header link on single post / reel modal
    const headerLink = document.querySelector("article header a[href^='/'], header a[href^='/']");
    if (headerLink) {
      const m = headerLink.getAttribute("href")?.match(/^\/([A-Za-z0-9._]+)\/?$/);
      if (m && !RESERVED_PATHS.has(m[1].toLowerCase())) {
        return m[1].toLowerCase();
      }
    }
    return "instagram";
  }

  function normalizeKey(url) {
    try {
      const u = new URL(url);
      return `${u.hostname}${u.pathname}`;
    } catch {
      return url;
    }
  }

  function upsertItem(raw) {
    if (!raw || !raw.url || !raw.url.startsWith("http")) return;
    const uname = (raw.username || getActiveUsername() || "instagram").toLowerCase();
    if (!storeByUser.has(uname)) storeByUser.set(uname, new Map());
    const bucket = storeByUser.get(uname);

    const urlKey = normalizeKey(raw.url);
    const id = raw.category === "pfp" ? `pfp_${uname}` : raw.id || urlKey;

    // Avoid duplicate same URL under different IDs
    for (const [existingId, existingItem] of bucket.entries()) {
      if (existingId !== id && normalizeKey(existingItem.url) === urlKey) {
        // Upgrade metadata if newer is higher quality
        if ((raw.width || 0) * (raw.height || 0) > (existingItem.width || 0) * (existingItem.height || 0)) {
          bucket.set(existingId, { ...existingItem, ...raw, id: existingId });
        }
        return;
      }
    }

    const prev = bucket.get(id);
    if (prev) {
      // Keep higher resolution PFP or video
      const prevScore = (prev.isHdPfp ? 1e9 : 0) + (prev.width || 0) * (prev.height || 0);
      const newScore = (raw.isHdPfp ? 1e9 : 0) + (raw.width || 0) * (raw.height || 0);
      if (newScore >= prevScore) {
        bucket.set(id, { ...prev, ...raw, id, username: uname });
      }
      return;
    }

    bucket.set(id, {
      id,
      username: uname,
      category: raw.category || (raw.isVideo ? "video" : "photo"),
      isVideo: Boolean(raw.isVideo),
      url: raw.url,
      thumb: raw.thumb || raw.url,
      width: Number(raw.width) || 0,
      height: Number(raw.height) || 0,
      isHdPfp: Boolean(raw.isHdPfp),
      shortcode: raw.shortcode || "",
      caption: raw.caption || "",
      takenAt: Number(raw.takenAt) || Date.now(),
      capturedAt: Date.now(),
    });
  }

  // Listen to passive media items from MAIN-world page-bridge.js
  window.addEventListener("message", (ev) => {
    if (ev.source !== window || ev.data?.source !== "INSTAVAULT_BRIDGE") return;
    if (ev.data.type === "MEDIA_BATCH" && Array.isArray(ev.data.items)) {
      for (const item of ev.data.items) {
        upsertItem(item);
      }
    }
  });

  // DOM Fallback Scanner (captures visible PFP, visible posts, and active story images)
  function scanDomFallback() {
    const uname = getActiveUsername();
    const isStoriesPage = location.pathname.startsWith("/stories/");

    // 1. Profile header avatar
    const headerImgs = document.querySelectorAll("header img");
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
    const imgs = document.querySelectorAll("main img, article img, section img");
    for (const img of imgs) {
      const src = img.currentSrc || img.src;
      if (!src || !src.startsWith("http")) continue;
      if (img.naturalWidth < 280 && img.width < 200) continue;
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

      upsertItem({
        id: shortcode ? `dom_${shortcode}` : `dom_${normalizeKey(src)}`,
        username: uname,
        category: isStoriesPage ? "story" : isReelLink ? "photo" : "photo",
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
        upsertItem({
          id: `dom_vid_${normalizeKey(src)}`,
          username: uname,
          category: isStoriesPage ? "story" : location.pathname.includes("/reel") ? "reel" : "video",
          isVideo: true,
          url: src,
          thumb: v.poster || "",
          width: v.videoWidth || 0,
          height: v.videoHeight || 0,
        });
      }
    }
  }

  function getItemsForActiveProfile() {
    scanDomFallback();
    const activeUser = getActiveUsername();
    const bucket = storeByUser.get(activeUser);
    let items = bucket ? Array.from(bucket.values()) : [];

    // If current view is a post/reel modal where owner differs from URL, include recent items
    if (items.length === 0) {
      const all = [];
      for (const map of storeByUser.values()) {
        for (const it of map.values()) all.push(it);
      }
      items = all;
    }

    // Order: PFP first, then Stories, Reels, Videos, Photos (newest first)
    const order = { pfp: 0, story: 1, reel: 2, video: 3, photo: 4 };
    items.sort((a, b) => {
      const oa = order[a.category] ?? 9;
      const ob = order[b.category] ?? 9;
      if (oa !== ob) return oa - ob;
      return (b.takenAt || 0) - (a.takenAt || 0);
    });

    return {
      username: activeUser,
      url: location.href,
      autoScrolling: Boolean(autoScrollTimer),
      items,
    };
  }

  // ============================================================
  // ON-PAGE QUICK DOWNLOAD BUTTONS (One-by-One directly on Instagram)
  // ============================================================
  function triggerSingleDownload(item, btnEl) {
    if (!item || !item.url) return;
    if (btnEl) {
      btnEl.classList.add("iv-busy");
      btnEl.textContent = "Saving...";
    }
    chrome.runtime.sendMessage({ type: "DOWNLOAD_ONE", item }, (resp) => {
      if (!btnEl) return;
      btnEl.classList.remove("iv-busy");
      btnEl.textContent = resp?.ok ? "Saved!" : "Retry";
      setTimeout(() => {
        if (btnEl) btnEl.textContent = item.category === "pfp" ? "HD PFP" : "Save";
      }, 1600);
    });
  }

  function findBestItemForElement(el) {
    const uname = getActiveUsername();
    const bucket = storeByUser.get(uname);

    // Check if inside a post/reel link with shortcode
    const link = el.closest("a[href*='/p/'], a[href*='/reel/']") || el.querySelector("a[href*='/p/'], a[href*='/reel/']");
    const href = link?.getAttribute("href") || location.pathname;
    const scMatch = href.match(/\/(?:p|reel)\/([^/?#]+)/);
    const shortcode = scMatch ? scMatch[1] : "";

    if (shortcode && bucket) {
      // Prefer video/reel match for that shortcode
      const matches = [];
      for (const it of bucket.values()) {
        if (it.shortcode === shortcode) matches.push(it);
      }
      if (matches.length > 0) {
        return matches.find((m) => m.isVideo) || matches[0];
      }
    }

    // Story viewer: find most recently captured story item matching visible poster/img
    if (location.pathname.startsWith("/stories/") && bucket) {
      const stories = Array.from(bucket.values()).filter((it) => it.category === "story");
      const visImg = el.querySelector("img");
      if (visImg?.src) {
        const k = normalizeKey(visImg.src);
        const exact = stories.find((s) => normalizeKey(s.url) === k || normalizeKey(s.thumb) === k);
        if (exact) return exact;
      }
      if (stories.length > 0) return stories[0];
    }

    // Fallback to visible img src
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

  function injectQuickButtons() {
    // 1. Profile Picture quick-download badge
    const headerImg = document.querySelector("header img[alt*='profile picture' i], header canvas + span img");
    const avatarWrap = headerImg?.closest("button, span, div");
    if (avatarWrap && !avatarWrap.querySelector(".iv-quick-btn")) {
      const style = getComputedStyle(avatarWrap);
      if (style.position === "static") avatarWrap.style.position = "relative";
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
        triggerSingleDownload(pfp, btn);
      });
      avatarWrap.appendChild(btn);
    }

    // 2. Post / Reel grid tiles
    const tiles = document.querySelectorAll("main a[href*='/p/'], main a[href*='/reel/']");
    for (const tile of tiles) {
      if (tile.querySelector(".iv-quick-btn")) continue;
      if (tile.offsetWidth < 120 || tile.offsetHeight < 120) continue;
      if (getComputedStyle(tile).position === "static") tile.style.position = "relative";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "iv-quick-btn";
      btn.textContent = "Save";
      btn.title = "Download with InstaVault";
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        const item = findBestItemForElement(tile);
        if (item) triggerSingleDownload(item, btn);
      });
      tile.appendChild(btn);
    }

    // 3. Active Story Viewer floating save button
    if (location.pathname.startsWith("/stories/")) {
      const storySection = document.querySelector("section");
      if (storySection && !document.getElementById("iv-story-float-btn")) {
        const btn = document.createElement("button");
        btn.id = "iv-story-float-btn";
        btn.type = "button";
        btn.className = "iv-story-float-btn";
        btn.textContent = "⬇ Save Story";
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          scanDomFallback();
          const item = findBestItemForElement(storySection);
          if (item) triggerSingleDownload(item, btn);
        });
        document.body.appendChild(btn);
      }
    } else {
      document.getElementById("iv-story-float-btn")?.remove();
    }
  }

  setInterval(injectQuickButtons, 1500);

  // ============================================================
  // AUTO-SCROLL & COLLECT HELPER (loads profile posts/reels naturally)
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
    }, 1150);
  }

  // ============================================================
  // POPUP MESSAGE HANDLER
  // ============================================================
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || !msg.type) return false;

    if (msg.type === "GET_MEDIA") {
      sendResponse(getItemsForActiveProfile());
      return true;
    }

    if (msg.type === "SCAN_NOW") {
      window.postMessage({ source: "INSTAVAULT_CONTENT", type: "RESCAN_HYDRATION" }, "*");
      setTimeout(() => {
        sendResponse(getItemsForActiveProfile());
      }, 220);
      return true;
    }

    if (msg.type === "START_AUTOSCROLL") {
      startAutoScroll();
      sendResponse({ ok: true, autoScrolling: true });
      return true;
    }

    if (msg.type === "STOP_AUTOSCROLL") {
      stopAutoScroll();
      sendResponse({ ok: true, autoScrolling: false });
      return true;
    }

    if (msg.type === "CLEAR_PROFILE") {
      const uname = getActiveUsername();
      storeByUser.delete(uname);
      sendResponse({ ok: true });
      return true;
    }

    return false;
  });
})();
