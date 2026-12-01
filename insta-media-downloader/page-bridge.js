// InstaVault MAIN-world media observer & same-session Story/Highlight collector
// - Passively extracts HD PFP, Stories, Highlights, Reels, Photos & Videos from Instagram JSON payloads.
// - On explicit user action, fetches the active profile's visible Stories & Highlights using the user's own session.

(() => {
  if (window.__INSTAVAULT_BRIDGE_LOADED__) return;
  window.__INSTAVAULT_BRIDGE_LOADED__ = true;

  const MSG_SOURCE = "INSTAVAULT_BRIDGE";
  const IG_APP_ID = "936619743392459";

  // Cache discovered profile metadata per username: { userId, highlights: Map(id -> { id, title }) }
  const profileMeta = new Map();

  function getOrCreateMeta(username) {
    const u = cleanUsername(username);
    if (!u) return null;
    if (!profileMeta.has(u)) {
      profileMeta.set(u, { userId: "", highlights: new Map() });
    }
    return profileMeta.get(u);
  }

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
    if (segs[0] === "stories" && segs[1] && segs[1] !== "highlights") {
      return cleanUsername(segs[1]);
    }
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

  function emitProfileMeta(username) {
    const u = cleanUsername(username);
    const m = profileMeta.get(u);
    if (!m) return;
    window.postMessage(
      {
        source: MSG_SOURCE,
        type: "PROFILE_META",
        username: u,
        userId: m.userId,
        highlightCount: m.highlights.size,
      },
      "*",
    );
  }

  function registerHighlightTrayEntry(username, rawId, rawTitle) {
    const idStr = String(rawId || "");
    if (!idStr) return;
    const normId = idStr.startsWith("highlight:") ? idStr : `highlight:${idStr.replace(/\D+/g, "")}`;
    if (!/^highlight:\d+$/.test(normId)) return;
    const meta = getOrCreateMeta(username || detectContextFromPath());
    if (!meta) return;
    const prev = meta.highlights.get(normId);
    meta.highlights.set(normId, {
      id: normId,
      title: String(rawTitle || prev?.title || "Highlight").trim() || "Highlight",
    });
  }

  function extractFromPayload(root, contextHint = "", forcedCategory = "", forcedHighlightTitle = "") {
    const out = [];
    const visited = new WeakSet();
    let stackOps = 0;
    const MAX_OPS = 42000;

    function pushItem(item) {
      if (!item || !item.url || typeof item.url !== "string" || !item.url.startsWith("http")) return;
      out.push(item);
    }

    function extractMediaNode(node, parentUser, ctxKind, hlTitle) {
      if (!node || typeof node !== "object") return;
      const username = cleanUsername(
        node.user?.username ||
          node.owner?.username ||
          parentUser ||
          detectContextFromPath(),
      );
      const baseId = String(node.pk || node.id || node.code || node.shortcode || "");
      const mediaId = String(node.pk || node.id || "").split("_")[0];
      const shortcode = String(node.code || node.shortcode || "");
      const caption =
        node.caption?.text ||
        node.edge_media_to_caption?.edges?.[0]?.node?.text ||
        "";
      const takenAt = Number(node.taken_at || node.taken_at_timestamp || 0);

      const isHighlight =
        forcedCategory === "highlight" ||
        ctxKind === "highlight" ||
        location.pathname.startsWith("/stories/highlights/");

      const isStory =
        !isHighlight &&
        (forcedCategory === "story" ||
          ctxKind === "story" ||
          Boolean(node.expiring_at) ||
          Boolean(node.is_reel_media) ||
          node.product_type === "story");

      const isReel =
        !isHighlight &&
        !isStory &&
        (node.product_type === "clips" ||
          Boolean(node.clips_metadata) ||
          (node.media_type === 2 && location.pathname.includes("/reel")) ||
          (node.__typename === "XDTGraphVideo" && location.pathname.includes("/reel")));

      const highlightTitle = isHighlight ? String(hlTitle || forcedHighlightTitle || "Highlight").trim() : "";

      const bestThumbUrl =
        pickBestCandidate(node.image_versions2?.candidates)?.url ||
        node.display_url ||
        node.thumbnail_src ||
        "";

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
              mediaId: String(child.pk || child.id || mediaId || "").split("_")[0],
              username,
              category: isHighlight ? "highlight" : isStory ? "story" : "video",
              highlightTitle,
              isVideo: true,
              url: vid.url,
              thumb: img?.url || "",
              altThumbs: Array.isArray(child.image_versions2?.candidates)
                ? child.image_versions2.candidates.map((c) => c?.url).filter(Boolean).slice(0, 6)
                : [],
              width: vid.width || img?.width || 0,
              height: vid.height || img?.height || 0,
              shortcode,
              caption: caption.slice(0, 140),
              takenAt,
            });
          } else if (img) {
            pushItem({
              id: childId,
              mediaId: String(child.pk || child.id || mediaId || "").split("_")[0],
              username,
              category: isHighlight ? "highlight" : isStory ? "story" : "photo",
              highlightTitle,
              isVideo: false,
              url: img.url,
              thumb: img.url,
              altThumbs: Array.isArray(child.image_versions2?.candidates)
                ? child.image_versions2.candidates.map((c) => c?.url).filter(Boolean).slice(0, 6)
                : [],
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
              category: isHighlight ? "highlight" : isStory ? "story" : "video",
              highlightTitle,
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
              category: isHighlight ? "highlight" : isStory ? "story" : "photo",
              highlightTitle,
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

      // Single video (Highlight Video, Story Video, Reel, Feed Video)
      const bestVid = pickBestVideo(node.video_versions);
      const bestImg = pickBestCandidate(node.image_versions2?.candidates);
      const allThumbs = [];
      if (Array.isArray(node.image_versions2?.candidates)) {
        for (const c of node.image_versions2.candidates) {
          if (c?.url && typeof c.url === "string") allThumbs.push(c.url);
        }
      }
      if (node.display_url) allThumbs.push(node.display_url);
      if (node.thumbnail_src) allThumbs.push(node.thumbnail_src);

      const resolvedCategory = isHighlight ? "highlight" : isStory ? "story" : isReel ? "reel" : "video";

      if (bestVid) {
        pushItem({
          id: baseId || bestVid.url,
          mediaId,
          username,
          category: resolvedCategory,
          highlightTitle,
          isVideo: true,
          url: bestVid.url,
          thumb: bestThumbUrl || bestImg?.url || node.display_url || "",
          altThumbs: allThumbs.slice(0, 6),
          width: bestVid.width || bestImg?.width || 0,
          height: bestVid.height || bestImg?.height || 0,
          shortcode,
          caption: (highlightTitle ? `[${highlightTitle}] ` : "") + caption.slice(0, 120),
          takenAt,
        });
        return;
      }

      if (node.video_url && typeof node.video_url === "string") {
        pushItem({
          id: baseId || node.video_url,
          mediaId,
          username,
          category: resolvedCategory,
          highlightTitle,
          isVideo: true,
          url: node.video_url,
          thumb: bestThumbUrl || node.display_url || bestImg?.url || "",
          altThumbs: allThumbs.slice(0, 6),
          width: node.dimensions?.width || 0,
          height: node.dimensions?.height || 0,
          shortcode,
          caption: (highlightTitle ? `[${highlightTitle}] ` : "") + caption.slice(0, 120),
          takenAt,
        });
        return;
      }

      // Single photo (Highlight Photo, Story Photo, Feed Photo)
      const photoCat = isHighlight ? "highlight" : isStory ? "story" : "photo";
      if (bestImg) {
        pushItem({
          id: baseId || bestImg.url,
          mediaId,
          username,
          category: photoCat,
          highlightTitle,
          isVideo: false,
          url: bestImg.url,
          thumb: bestImg.url,
          altThumbs: allThumbs.slice(0, 6),
          width: bestImg.width || 0,
          height: bestImg.height || 0,
          shortcode,
          caption: (highlightTitle ? `[${highlightTitle}] ` : "") + caption.slice(0, 120),
          takenAt,
        });
        return;
      }

      if (node.display_url && typeof node.display_url === "string") {
        pushItem({
          id: baseId || node.display_url,
          mediaId,
          username,
          category: photoCat,
          highlightTitle,
          isVideo: false,
          url: node.display_url,
          thumb: node.display_url,
          altThumbs: allThumbs.slice(0, 6),
          width: node.dimensions?.width || 0,
          height: node.dimensions?.height || 0,
          shortcode,
          caption: (highlightTitle ? `[${highlightTitle}] ` : "") + caption.slice(0, 120),
          takenAt,
        });
      }
    }

    function walk(obj, parentUser, ctxKind, hlTitle) {
      if (!obj || typeof obj !== "object" || stackOps > MAX_OPS) return;
      if (visited.has(obj)) return;
      visited.add(obj);
      stackOps++;

      if (Array.isArray(obj)) {
        for (let i = 0; i < obj.length; i++) {
          walk(obj[i], parentUser, ctxKind, hlTitle);
        }
        return;
      }

      // Capture user ID + HD Profile Pic whenever a user profile object appears
      const uname = cleanUsername(obj.username);
      if (uname) {
        const uid = String(obj.pk || obj.id || "");
        if (/^\d{4,}$/.test(uid)) {
          const meta = getOrCreateMeta(uname);
          if (meta && !meta.userId) meta.userId = uid;
        }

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

      // Capture Highlight tray entries (e.g. id: "highlight:179..." or reel_type: "highlight_reel" or GraphHighlightReel)
      const objIdStr = String(obj.id || "");
      const isHighlightEntry =
        objIdStr.startsWith("highlight:") ||
        obj.reel_type === "highlight_reel" ||
        obj.__typename === "GraphHighlightReel" ||
        obj.__typename === "XDTHighlightReel";

      if (isHighlightEntry) {
        const title = String(obj.title || hlTitle || "Highlight").trim() || "Highlight";
        registerHighlightTrayEntry(nextUser || contextHint, objIdStr, title);

        if (Array.isArray(obj.items) && obj.items.length > 0) {
          for (const hItem of obj.items) {
            extractMediaNode(hItem, nextUser, "highlight", title);
          }
        }
      }

      // Story / Highlight reel container detection (reels_media array, reels dictionary, or Relay node.items)
      if (Array.isArray(obj.reels_media)) {
        for (const entry of obj.reels_media) {
          if (!entry || typeof entry !== "object") continue;
          const eId = String(entry.id || "");
          const entryIsHl = eId.startsWith("highlight:") || entry.reel_type === "highlight_reel";
          const entryTitle = entryIsHl ? String(entry.title || "Highlight").trim() : "";
          const entryUser = cleanUsername(entry.user?.username || entry.owner?.username) || nextUser;
          if (entryIsHl) registerHighlightTrayEntry(entryUser || contextHint, eId, entryTitle);
          if (Array.isArray(entry.items)) {
            for (const sItem of entry.items) {
              extractMediaNode(sItem, entryUser, entryIsHl ? "highlight" : "story", entryTitle);
            }
          }
        }
      } else if (obj.reels && typeof obj.reels === "object" && !Array.isArray(obj.reels)) {
        for (const entry of Object.values(obj.reels)) {
          if (!entry || typeof entry !== "object" || !Array.isArray(entry.items)) continue;
          const eId = String(entry.id || "");
          const entryIsHl = eId.startsWith("highlight:") || entry.reel_type === "highlight_reel";
          const entryTitle = entryIsHl ? String(entry.title || "Highlight").trim() : "";
          const entryUser = cleanUsername(entry.user?.username || entry.owner?.username) || nextUser;
          if (entryIsHl) registerHighlightTrayEntry(entryUser || contextHint, eId, entryTitle);
          for (const sItem of entry.items) {
            extractMediaNode(sItem, entryUser, entryIsHl ? "highlight" : "story", entryTitle);
          }
        }
      } else if (
        Array.isArray(obj.items) &&
        obj.items.length > 0 &&
        (obj.reel_type ||
          obj.expiring_at ||
          obj.latest_reel_media ||
          obj.seen !== undefined ||
          obj.__typename === "XDTReelDict" ||
          ctxKind === "story" ||
          ctxKind === "highlight")
      ) {
        const entryIsHl = isHighlightEntry || ctxKind === "highlight";
        const entryTitle = entryIsHl ? String(obj.title || hlTitle || "Highlight").trim() : "";
        const entryUser = cleanUsername(obj.user?.username || obj.owner?.username) || nextUser;
        for (const sItem of obj.items) {
          extractMediaNode(sItem, entryUser, entryIsHl ? "highlight" : "story", entryTitle);
        }
      }

      // Detect individual media node
      if (
        obj.image_versions2 ||
        obj.video_versions ||
        obj.video_url ||
        obj.carousel_media ||
        obj.edge_sidecar_to_children ||
        (obj.display_url && (obj.shortcode || obj.id))
      ) {
        extractMediaNode(obj, nextUser, ctxKind, hlTitle);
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
          let nextCtx = ctxKind;
          const kl = key.toLowerCase();
          if (kl.includes("highlight")) nextCtx = "highlight";
          else if (!nextCtx && (kl.includes("reel_media") || kl.includes("reels_media") || key === "stories")) {
            nextCtx = "story";
          }
          walk(child, nextUser, nextCtx, isHighlightEntry ? obj.title || hlTitle : hlTitle);
        }
      }
    }

    const startCtx = forcedCategory || (location.pathname.startsWith("/stories/highlights/") ? "highlight" : location.pathname.startsWith("/stories/") ? "story" : "");
    walk(root, contextHint || detectContextFromPath(), startCtx, forcedHighlightTitle);
    emitItems(out);
    const activeU = contextHint || detectContextFromPath();
    if (activeU) emitProfileMeta(activeU);
    return out.length;
  }

  // ============================================================
  // SAME-SESSION STORIES & HIGHLIGHTS COLLECTOR (On User Click)
  // Uses the user's own logged-in browser session on the viewed profile.
  // ============================================================
  function getCsrfToken() {
    const m = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : "";
  }

  async function igApiJson(url) {
    const headers = {
      "x-ig-app-id": IG_APP_ID,
      "x-requested-with": "XMLHttpRequest",
      accept: "*/*",
    };
    const csrf = getCsrfToken();
    if (csrf) headers["x-csrftoken"] = csrf;

    const res = await origFetch(url, {
      method: "GET",
      credentials: "include",
      headers,
    });
    if (!res.ok) return null;
    const txt = await res.text();
    const cleaned = txt.replace(/^for\s*\(;;\);\s*/, "");
    return JSON.parse(cleaned);
  }

  function scanDomHighlightLinks(username) {
    const links = document.querySelectorAll('a[href*="/stories/highlights/"]');
    for (const a of links) {
      const m = (a.getAttribute("href") || "").match(/\/stories\/highlights\/(\d+)/);
      if (m) {
        const title = (a.textContent || a.getAttribute("aria-label") || "Highlight").trim().slice(0, 60);
        registerHighlightTrayEntry(username, `highlight:${m[1]}`, title);
      }
    }
  }

  async function collectStoriesAndHighlightsForUser(targetUsername) {
    const uname = cleanUsername(targetUsername || detectContextFromPath());
    if (!uname) return { ok: false, error: "Could not detect profile username." };

    scanHydrationScripts();
    scanDomHighlightLinks(uname);
    let meta = getOrCreateMeta(uname);
    let totalFound = 0;

    // 1. Resolve userId if we don't have it yet from hydration/GraphQL
    if (!meta.userId) {
      try {
        const info = await igApiJson(`/api/v1/users/web_profile_info/?username=${encodeURIComponent(uname)}`);
        if (info) {
          extractFromPayload(info, uname);
          const uid = String(info?.data?.user?.id || info?.data?.user?.pk || "");
          if (/^\d{4,}$/.test(uid)) meta.userId = uid;
        }
      } catch {
        // ignore if blocked or logged out
      }
    }

    // 2. Discover ALL highlights from the profile's highlights tray
    if (meta.userId) {
      try {
        const tray = await igApiJson(`/api/v1/highlights/${encodeURIComponent(meta.userId)}/highlights_tray/`);
        if (tray && Array.isArray(tray.tray)) {
          for (const h of tray.tray) {
            if (h?.id) registerHighlightTrayEntry(uname, h.id, h.title || "Highlight");
          }
          emitProfileMeta(uname);
        }
      } catch {
        // ignore
      }
    }

    // 3. Fetch active Stories (if present) using user's session
    if (meta.userId) {
      try {
        const storyRes = await igApiJson(`/api/v1/feed/reels_media/?reel_ids=${encodeURIComponent(meta.userId)}`);
        if (storyRes) {
          totalFound += extractFromPayload(storyRes, uname, "story");
        }
      } catch {
        // ignore
      }
    }

    // 4. Fetch ALL Highlights in gentle chunks of 4 reels at a time
    const hlList = Array.from(meta.highlights.values());
    const CHUNK_SIZE = 4;
    for (let i = 0; i < hlList.length; i += CHUNK_SIZE) {
      const chunk = hlList.slice(i, i + CHUNK_SIZE);
      const qs = chunk.map((h) => `reel_ids=${encodeURIComponent(h.id)}`).join("&");
      window.postMessage(
        {
          source: MSG_SOURCE,
          type: "STORIES_HIGHLIGHTS_STATUS",
          username: uname,
          text: `Collecting highlights ${Math.min(i + chunk.length, hlList.length)}/${hlList.length}...`,
        },
        "*",
      );
      try {
        const hlRes = await igApiJson(`/api/v1/feed/reels_media/?${qs}`);
        if (hlRes) {
          // Process each reel entry with its exact title
          const reelsArr = Array.isArray(hlRes.reels_media)
            ? hlRes.reels_media
            : hlRes.reels && typeof hlRes.reels === "object"
              ? Object.values(hlRes.reels)
              : [];
          if (reelsArr.length > 0) {
            for (const reel of reelsArr) {
              const title = reel?.title || meta.highlights.get(String(reel?.id || ""))?.title || "Highlight";
              totalFound += extractFromPayload(reel, uname, "highlight", title);
            }
          } else {
            totalFound += extractFromPayload(hlRes, uname, "highlight");
          }
        }
      } catch {
        // ignore individual chunk error
      }
      if (i + CHUNK_SIZE < hlList.length) {
        await new Promise((r) => setTimeout(r, 320));
      }
    }

    return {
      ok: true,
      username: uname,
      userId: meta.userId,
      highlightReelsChecked: hlList.length,
      itemsCaptured: totalFound,
    };
  }

  // Fast on-demand fetcher for the currently viewed Story user OR specific Highlight ID (SPA navigation without refresh!)
  async function collectCurrentStoryOrHighlight(targetUsername, highlightId) {
    let totalFound = 0;

    // Case A: Specific Highlight currently open (/stories/highlights/<id>/)
    if (highlightId && /^\d+$/.test(String(highlightId))) {
      const fullHlId = `highlight:${highlightId}`;
      try {
        const hlRes = await igApiJson(`/api/v1/feed/reels_media/?reel_ids=${encodeURIComponent(fullHlId)}`);
        if (hlRes) {
          const reelsArr = Array.isArray(hlRes.reels_media)
            ? hlRes.reels_media
            : hlRes.reels && typeof hlRes.reels === "object"
              ? Object.values(hlRes.reels)
              : [];
          for (const reel of reelsArr) {
            const owner = cleanUsername(reel?.user?.username || targetUsername || detectContextFromPath());
            const title = reel?.title || "Highlight";
            totalFound += extractFromPayload(reel, owner, "highlight", title);
          }
          if (reelsArr.length === 0) {
            totalFound += extractFromPayload(hlRes, cleanUsername(targetUsername), "highlight");
          }
        }
      } catch {
        // ignore
      }
      return { ok: true, highlightId: fullHlId, itemsCaptured: totalFound };
    }

    // Case B: Specific User's active Stories currently open (/stories/<username>/...)
    const uname = cleanUsername(targetUsername || detectContextFromPath());
    if (!uname) return { ok: false, error: "No story username detected." };

    let meta = getOrCreateMeta(uname);
    if (!meta.userId) {
      try {
        const info = await igApiJson(`/api/v1/users/web_profile_info/?username=${encodeURIComponent(uname)}`);
        if (info) {
          extractFromPayload(info, uname);
          const uid = String(info?.data?.user?.id || info?.data?.user?.pk || "");
          if (/^\d{4,}$/.test(uid)) meta.userId = uid;
        }
      } catch {
        // ignore
      }
    }

    if (meta.userId) {
      try {
        const storyRes = await igApiJson(`/api/v1/feed/reels_media/?reel_ids=${encodeURIComponent(meta.userId)}`);
        if (storyRes) {
          totalFound += extractFromPayload(storyRes, uname, "story");
        }
      } catch {
        // ignore
      }
    }

    return { ok: true, username: uname, userId: meta.userId, itemsCaptured: totalFound };
  }

  // Parse single JSON OR multi-line NDJSON / Relay streaming GraphQL responses (critical for live SPA Stories!)
  function parseAndExtractResponseText(txt, contextHint = "") {
    if (!txt || txt.length < 40) return;
    // Quick pre-filter so we don't waste CPU on tiny telemetry responses
    if (
      !txt.includes("image_versions2") &&
      !txt.includes("video_versions") &&
      !txt.includes("reels_media") &&
      !txt.includes("profile_pic_url") &&
      !txt.includes("display_url") &&
      !txt.includes("video_url") &&
      !txt.includes("highlight:")
    ) {
      return;
    }
    const cleaned = txt.replace(/^for\s*\(;;\);\s*/, "").trim();
    if (!cleaned) return;

    // 1. Try normal single JSON first
    try {
      const parsed = JSON.parse(cleaned);
      extractFromPayload(parsed, contextHint);
      return;
    } catch {
      // Fall through to NDJSON line-by-line parser
    }

    // 2. Parse NDJSON / multi-JSON-chunk GraphQL responses line by line
    const lines = cleaned.split(/\r?\n/);
    for (const line of lines) {
      const l = line.replace(/^for\s*\(;;\);\s*/, "").trim();
      if (!l || (l[0] !== "{" && l[0] !== "[")) continue;
      try {
        const chunk = JSON.parse(l);
        extractFromPayload(chunk, contextHint);
      } catch {
        // ignore non-JSON chunk
      }
    }
  }

  // 1. Passively observe window.fetch JSON / NDJSON responses already requested by Instagram
  const origFetch = window.fetch;
  window.fetch = function (...args) {
    const p = origFetch.apply(this, args);
    p.then((res) => {
      try {
        const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
        if (
          !url.includes("/graphql") &&
          !url.includes("/api/v1/") &&
          !url.includes("instagram.com")
        ) {
          return;
        }
        const ct = (res.headers.get("content-type") || "").toLowerCase();
        if (
          ct &&
          !ct.includes("json") &&
          !ct.includes("javascript") &&
          !ct.includes("text/plain") &&
          !ct.includes("octet-stream")
        ) {
          return;
        }
        res
          .clone()
          .text()
          .then((txt) => {
            parseAndExtractResponseText(txt, detectContextFromPath());
          })
          .catch(() => {});
      } catch {
        // ignore
      }
    }).catch(() => {});
    return p;
  };

  // 2. Passively observe XMLHttpRequest JSON / NDJSON responses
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
        const ct = (this.getResponseHeader("content-type") || "").toLowerCase();
        if (
          ct &&
          !ct.includes("json") &&
          !ct.includes("javascript") &&
          !ct.includes("text/plain")
        ) {
          return;
        }
        parseAndExtractResponseText(this.responseText, detectContextFromPath());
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
        !txt.includes("reels_media") &&
        !txt.includes("highlight")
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
      const u = detectContextFromPath();
      if (u) {
        scanDomHighlightLinks(u);
        emitProfileMeta(u);
      }
    }
    if (ev.data.type === "COLLECT_CURRENT_STORY_OR_HIGHLIGHT") {
      const reqId = ev.data.reqId;
      collectCurrentStoryOrHighlight(ev.data.username, ev.data.highlightId)
        .then((result) => {
          window.postMessage(
            { source: MSG_SOURCE, type: "STORIES_HIGHLIGHTS_DONE", reqId, result },
            "*",
          );
        })
        .catch((err) => {
          window.postMessage(
            {
              source: MSG_SOURCE,
              type: "STORIES_HIGHLIGHTS_DONE",
              reqId,
              result: { ok: false, error: err?.message || "Failed to load current story/highlight" },
            },
            "*",
          );
        });
    }
    if (ev.data.type === "COLLECT_STORIES_AND_HIGHLIGHTS") {
      const reqId = ev.data.reqId;
      collectStoriesAndHighlightsForUser(ev.data.username)
        .then((result) => {
          window.postMessage(
            { source: MSG_SOURCE, type: "STORIES_HIGHLIGHTS_DONE", reqId, result },
            "*",
          );
        })
        .catch((err) => {
          window.postMessage(
            {
              source: MSG_SOURCE,
              type: "STORIES_HIGHLIGHTS_DONE",
              reqId,
              result: { ok: false, error: err?.message || "Failed to collect stories/highlights" },
            },
            "*",
          );
        });
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(scanHydrationScripts, 600));
  } else {
    setTimeout(scanHydrationScripts, 300);
  }
})();
