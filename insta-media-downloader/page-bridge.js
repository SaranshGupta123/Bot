// InstaVault MAIN-world passive media observer
// Passively reads media URLs from JSON payloads already delivered by Instagram to this tab
// (SSR hydration scripts + fetch/XHR responses). Never modifies requests or bypasses access controls.

(() => {
  if (window.__INSTAVAULT_BRIDGE_LOADED__) return;
  window.__INSTAVAULT_BRIDGE_LOADED__ = true;

  const MSG_SOURCE = "INSTAVAULT_BRIDGE";

  function pickBestCandidate(candidates) {
    if (!Array.isArray(candidates) || candidates.length === 0) return null;
    let best = null;
    let bestArea = -1;
    for (const c of candidates) {
      if (!c || typeof c.url !== "string" || !c.url.startsWith("http")) continue;
      const area = (Number(c.width) || 1) * (Number(c.height) || 1);
      if (area > bestArea) {
        bestArea = area;
        best = c;
      }
    }
    return best;
  }

  function pickBestVideo(versions) {
    if (!Array.isArray(versions) || versions.length === 0) return null;
    let best = null;
    let bestScore = -1;
    for (const v of versions) {
      if (!v || typeof v.url !== "string" || !v.url.startsWith("http")) continue;
      const area = (Number(v.width) || 1) * (Number(v.height) || 1);
      // Prefer standard progressive MP4 with highest resolution
      const typeBonus = v.type === 101 || v.type === 102 ? 1.15 : 1.0;
      const score = area * typeBonus;
      if (score > bestScore) {
        bestScore = score;
        best = v;
      }
    }
    return best;
  }

  function cleanUsername(u) {
    if (!u || typeof u !== "string") return "";
    return u.trim().replace(/^@/, "").toLowerCase();
  }

  function detectContextFromPath() {
    const segs = location.pathname.split("/").filter(Boolean);
    if (segs[0] === "stories" && segs[1]) return cleanUsername(segs[1]);
    const reserved = new Set([
      "p",
      "reel",
      "reels",
      "explore",
      "direct",
      "accounts",
      "stories",
      "tv",
      "channel",
    ]);
    if (segs[0] && !reserved.has(segs[0].toLowerCase())) return cleanUsername(segs[0]);
    return "";
  }

  function emitItems(items) {
    if (!items || items.length === 0) return;
    window.postMessage({ source: MSG_SOURCE, type: "MEDIA_BATCH", items }, "*");
  }

  function extractFromPayload(root, contextHint = "") {
    const out = [];
    const visited = new WeakSet();
    let stackOps = 0;
    const MAX_OPS = 18000;

    function pushItem(item) {
      if (!item || !item.url || typeof item.url !== "string" || !item.url.startsWith("http")) return;
      out.push(item);
    }

    function extractMediaNode(node, parentUser, isStoryCtx) {
      if (!node || typeof node !== "object") return;
      const username = cleanUsername(
        node.user?.username ||
          node.owner?.username ||
          parentUser ||
          detectContextFromPath(),
      );
      const baseId = String(node.pk || node.id || node.code || node.shortcode || "");
      const shortcode = String(node.code || node.shortcode || "");
      const caption =
        node.caption?.text ||
        node.edge_media_to_caption?.edges?.[0]?.node?.text ||
        "";
      const takenAt = Number(node.taken_at || node.taken_at_timestamp || 0);

      const isStory =
        isStoryCtx ||
        Boolean(node.expiring_at) ||
        Boolean(node.is_reel_media) ||
        node.product_type === "story";

      const isReel =
        !isStory &&
        (node.product_type === "clips" ||
          Boolean(node.clips_metadata) ||
          node.__typename === "XDTGraphVideo" && location.pathname.includes("/reels"));

      // Carousel / Sidecar children (REST + GraphQL)
      const carousel = node.carousel_media;
      if (Array.isArray(carousel) && carousel.length > 0) {
        carousel.forEach((child, idx) => {
          const vid = pickBestVideo(child.video_versions);
          const img = pickBestCandidate(child.image_versions2?.candidates);
          const childId = `${baseId || shortcode}_slide_${idx + 1}`;
          if (vid) {
            pushItem({
              id: childId,
              username,
              category: isStory ? "story" : "video",
              isVideo: true,
              url: vid.url,
              thumb: img?.url || "",
              width: vid.width || img?.width || 0,
              height: vid.height || img?.height || 0,
              shortcode,
              caption: caption.slice(0, 140),
              takenAt,
            });
          } else if (img) {
            pushItem({
              id: childId,
              username,
              category: isStory ? "story" : "photo",
              isVideo: false,
              url: img.url,
              thumb: img.url,
              width: img.width || 0,
              height: img.height || 0,
              shortcode,
              caption: caption.slice(0, 140),
              takenAt,
            });
          }
        });
        return;
      }

      const sidecarEdges = node.edge_sidecar_to_children?.edges;
      if (Array.isArray(sidecarEdges) && sidecarEdges.length > 0) {
        sidecarEdges.forEach((edge, idx) => {
          const c = edge?.node;
          if (!c) return;
          const childId = `${baseId || shortcode}_slide_${idx + 1}`;
          if (c.is_video && c.video_url) {
            pushItem({
              id: childId,
              username,
              category: isStory ? "story" : "video",
              isVideo: true,
              url: c.video_url,
              thumb: c.display_url || "",
              width: c.dimensions?.width || 0,
              height: c.dimensions?.height || 0,
              shortcode,
              caption: caption.slice(0, 140),
              takenAt,
            });
          } else if (c.display_url) {
            pushItem({
              id: childId,
              username,
              category: isStory ? "story" : "photo",
              isVideo: false,
              url: c.display_url,
              thumb: c.display_url,
              width: c.dimensions?.width || 0,
              height: c.dimensions?.height || 0,
              shortcode,
              caption: caption.slice(0, 140),
              takenAt,
            });
          }
        });
        return;
      }

      // Single video (Reel, Story Video, Feed Video)
      const bestVid = pickBestVideo(node.video_versions);
      const bestImg = pickBestCandidate(node.image_versions2?.candidates);

      if (bestVid) {
        pushItem({
          id: baseId || bestVid.url,
          username,
          category: isStory ? "story" : isReel ? "reel" : "video",
          isVideo: true,
          url: bestVid.url,
          thumb: bestImg?.url || node.display_url || "",
          width: bestVid.width || bestImg?.width || 0,
          height: bestVid.height || bestImg?.height || 0,
          shortcode,
          caption: caption.slice(0, 140),
          takenAt,
        });
        return;
      }

      if (node.video_url && typeof node.video_url === "string") {
        pushItem({
          id: baseId || node.video_url,
          username,
          category: isStory ? "story" : isReel ? "reel" : "video",
          isVideo: true,
          url: node.video_url,
          thumb: node.display_url || bestImg?.url || "",
          width: node.dimensions?.width || 0,
          height: node.dimensions?.height || 0,
          shortcode,
          caption: caption.slice(0, 140),
          takenAt,
        });
        return;
      }

      // Single photo (Story Photo or Feed Photo)
      if (bestImg) {
        pushItem({
          id: baseId || bestImg.url,
          username,
          category: isStory ? "story" : "photo",
          isVideo: false,
          url: bestImg.url,
          thumb: bestImg.url,
          width: bestImg.width || 0,
          height: bestImg.height || 0,
          shortcode,
          caption: caption.slice(0, 140),
          takenAt,
        });
        return;
      }

      if (node.display_url && typeof node.display_url === "string") {
        pushItem({
          id: baseId || node.display_url,
          username,
          category: isStory ? "story" : "photo",
          isVideo: false,
          url: node.display_url,
          thumb: node.display_url,
          width: node.dimensions?.width || 0,
          height: node.dimensions?.height || 0,
          shortcode,
          caption: caption.slice(0, 140),
          takenAt,
        });
      }
    }

    function walk(obj, parentUser, isStoryCtx) {
      if (!obj || typeof obj !== "object" || stackOps > MAX_OPS) return;
      if (visited.has(obj)) return;
      visited.add(obj);
      stackOps++;

      if (Array.isArray(obj)) {
        for (let i = 0; i < obj.length; i++) {
          walk(obj[i], parentUser, isStoryCtx);
        }
        return;
      }

      // Extract HD Profile Pic whenever a user profile object appears
      const uname = cleanUsername(obj.username);
      if (uname) {
        const hdUrl =
          obj.hd_profile_pic_url_info?.url ||
          pickBestCandidate(obj.hd_profile_pic_versions)?.url ||
          obj.profile_pic_url_hd ||
          obj.profile_pic_url;
        if (hdUrl && typeof hdUrl === "string" && hdUrl.startsWith("http")) {
          const isHd = Boolean(
            obj.hd_profile_pic_url_info?.url ||
              obj.hd_profile_pic_versions?.length ||
              obj.profile_pic_url_hd,
          );
          pushItem({
            id: `pfp_${uname}`,
            username: uname,
            category: "pfp",
            isVideo: false,
            url: hdUrl,
            thumb: hdUrl,
            width: obj.hd_profile_pic_url_info?.width || (isHd ? 1080 : 320),
            height: obj.hd_profile_pic_url_info?.height || (isHd ? 1080 : 320),
            isHdPfp: isHd,
            fullName: obj.full_name || "",
            caption: `${obj.full_name || uname} — Profile Picture`,
            takenAt: Date.now(),
          });
        }
      }

      const nextUser = uname || cleanUsername(obj.user?.username || obj.owner?.username) || parentUser;

      // Story container detection (reels_media / reel / items with expiring_at)
      if (
        (Array.isArray(obj.items) && (obj.reel_type || obj.expiring_at || obj.latest_reel_media)) ||
        Array.isArray(obj.reels_media)
      ) {
        const list = obj.reels_media || obj.items;
        for (const entry of list) {
          if (entry && Array.isArray(entry.items)) {
            const storyOwner = cleanUsername(entry.user?.username || entry.owner?.username) || nextUser;
            for (const sItem of entry.items) {
              extractMediaNode(sItem, storyOwner, true);
            }
          } else {
            extractMediaNode(entry, nextUser, true);
          }
        }
      }

      // Detect individual media node
      if (
        obj.image_versions2 ||
        obj.video_versions ||
        obj.carousel_media ||
        obj.edge_sidecar_to_children ||
        (obj.display_url && (obj.shortcode || obj.id))
      ) {
        extractMediaNode(obj, nextUser, isStoryCtx);
      }

      // Continue traversing container keys
      for (const key of Object.keys(obj)) {
        if (
          key === "image_versions2" ||
          key === "video_versions" ||
          key === "hd_profile_pic_versions" ||
          key === "dash_manifest" ||
          key === "video_dash_manifest"
        ) {
          continue;
        }
        const child = obj[key];
        if (child && typeof child === "object") {
          const childStory =
            isStoryCtx ||
            key.toLowerCase().includes("reel_media") ||
            key.toLowerCase().includes("reels_media") ||
            key === "stories";
          walk(child, nextUser, childStory);
        }
      }
    }

    walk(root, contextHint || detectContextFromPath(), location.pathname.startsWith("/stories/"));
    emitItems(out);
  }

  // 1. Passively observe window.fetch JSON responses already requested by Instagram
  const origFetch = window.fetch;
  window.fetch = function (...args) {
    const p = origFetch.apply(this, args);
    p.then((res) => {
      try {
        const ct = res.headers.get("content-type") || "";
        if (!ct.includes("json") && !ct.includes("javascript")) return;
        const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
        if (
          !url.includes("/graphql") &&
          !url.includes("/api/v1/") &&
          !url.includes("instagram.com")
        ) {
          return;
        }
        res
          .clone()
          .text()
          .then((txt) => {
            const cleaned = txt.replace(/^for\s*\(;;\);\s*/, "");
            if (!cleaned.startsWith("{") && !cleaned.startsWith("[")) return;
            const parsed = JSON.parse(cleaned);
            extractFromPayload(parsed, detectContextFromPath());
          })
          .catch(() => {});
      } catch {
        // ignore
      }
    }).catch(() => {});
    return p;
  };

  // 2. Passively observe XMLHttpRequest JSON responses
  const origOpen = XMLHttpRequest.prototype.open;
  const origSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url, ...rest) {
    this.__ivUrl = typeof url === "string" ? url : "";
    return origOpen.call(this, method, url, ...rest);
  };
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener("load", function () {
      try {
        if (!this.responseText) return;
        const ct = this.getResponseHeader("content-type") || "";
        if (!ct.includes("json")) return;
        const cleaned = this.responseText.replace(/^for\s*\(;;\);\s*/, "");
        if (!cleaned.startsWith("{") && !cleaned.startsWith("[")) return;
        const parsed = JSON.parse(cleaned);
        extractFromPayload(parsed, detectContextFromPath());
      } catch {
        // ignore
      }
    });
    return origSend.apply(this, args);
  };

  // 3. Scan initial SSR <script type="application/json"> hydrated payloads once DOM is ready
  function scanHydrationScripts() {
    const scripts = document.querySelectorAll('script[type="application/json"]');
    for (const s of scripts) {
      const txt = s.textContent;
      if (!txt || txt.length < 100) continue;
      if (
        !txt.includes("image_versions2") &&
        !txt.includes("hd_profile_pic") &&
        !txt.includes("profile_pic_url") &&
        !txt.includes("video_versions") &&
        !txt.includes("reels_media")
      ) {
        continue;
      }
      try {
        const parsed = JSON.parse(txt);
        extractFromPayload(parsed, detectContextFromPath());
      } catch {
        // ignore
      }
    }
  }

  window.addEventListener("message", (ev) => {
    if (ev.source !== window || ev.data?.source !== "INSTAVAULT_CONTENT") return;
    if (ev.data.type === "RESCAN_HYDRATION") {
      scanHydrationScripts();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(scanHydrationScripts, 600));
  } else {
    setTimeout(scanHydrationScripts, 300);
  }
})();
