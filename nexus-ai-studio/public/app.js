// NEXUS AI STUDIO — Frontend Controller
// Multi-chat persistence, Markdown + code copy, Vision attachments, Data/CSV/JSON/SQL tables,
// AI Image + Video generation, and Full FFmpeg Video Editor Studio.

const CHATS_KEY = "nexus_ai_chats_v2";

let chats = JSON.parse(localStorage.getItem(CHATS_KEY) || "[]");
let activeChatId = null;
let currentMode = "chat"; // chat | data | image | video
let pendingAttachment = null; // { name, mimeType, base64, textPreview }
let isBusy = false;

// Video Editor State
let editorVideoUrl = "";
let editorAudioUrl = "";

const $ = (id) => document.getElementById(id);

function saveChats() {
  localStorage.setItem(CHATS_KEY, JSON.stringify(chats.slice(0, 30)));
}

function getActiveChat() {
  return chats.find((c) => c.id === activeChatId) || null;
}

function createNewChat() {
  const id = `chat_${Date.now()}`;
  const chat = { id, title: "New Conversation", messages: [], createdAt: Date.now() };
  chats.unshift(chat);
  activeChatId = id;
  saveChats();
  renderHistory();
  renderMessages();
}

function escapeHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function renderMarkdown(md) {
  let text = String(md || "");
  const codeBlocks = [];
  text = text.replace(/```(\w*)\n([\s\S]*?)```/g, (_m, lang, code) => {
    const idx = codeBlocks.length;
    codeBlocks.push({ lang: lang || "code", code: code.trimEnd() });
    return `@@CODEBLOCK_${idx}@@`;
  });

  let html = escapeHtml(text)
    .replace(/^### (.+)$/gm, "<h3>$1</h3>")
    .replace(/^## (.+)$/gm, "<h2>$1</h2>")
    .replace(/^# (.+)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/^- (.+)$/gm, "<li>$1</li>")
    .replace(/(<li>.*<\/li>)/gs, "<ul>$1</ul>")
    .replace(/\n\n/g, "<br/><br/>")
    .replace(/\n/g, "<br/>");

  html = html.replace(/@@CODEBLOCK_(\d+)@@/g, (_m, i) => {
    const cb = codeBlocks[Number(i)];
    return `<div class="code-block"><div class="code-head"><span>${escapeHtml(
      cb.lang,
    )}</span><button type="button" class="copy-code-btn" data-copy="${encodeURIComponent(
      cb.code,
    )}">Copy</button></div><pre><code>${escapeHtml(cb.code)}</code></pre></div>`;
  });

  return html;
}

function formatDuration(sec) {
  const s = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, "0")}m ${String(r).padStart(2, "0")}s`;
  if (m > 0) return `${m}m ${String(r).padStart(2, "0")}s`;
  return `${r}s`;
}

function downloadTextFile(filename, content, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

function switchView(viewName) {
  document.querySelectorAll(".view").forEach((v) => v.classList.remove("active"));
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.view === viewName));
  $(`view-${viewName}`).classList.add("active");
  if (viewName === "vault") loadVault();
}

function openVideoInEditor(videoUrl, label = "AI Video") {
  editorVideoUrl = videoUrl;
  $("editor-source-video").src = videoUrl;
  $("source-meta").textContent = label;
  $("editor-status").textContent = "Video loaded into Studio! Use AI Magic Edit or Manual Controls.";
  switchView("editor");
}

function renderHistory() {
  const list = $("chat-history-list");
  list.innerHTML = "";
  for (const c of chats) {
    const row = document.createElement("div");
    row.className = `hist-item${c.id === activeChatId ? " active" : ""}`;
    row.innerHTML = `<span class="hist-title">${escapeHtml(c.title)}</span><button class="hist-del" title="Delete">✕</button>`;
    row.querySelector(".hist-title").addEventListener("click", () => {
      activeChatId = c.id;
      switchView("chat");
      renderHistory();
      renderMessages();
    });
    row.querySelector(".hist-del").addEventListener("click", (e) => {
      e.stopPropagation();
      chats = chats.filter((x) => x.id !== c.id);
      if (activeChatId === c.id) activeChatId = chats[0]?.id || null;
      if (!activeChatId) createNewChat();
      else {
        saveChats();
        renderHistory();
        renderMessages();
      }
    });
    list.appendChild(row);
  }
}

function renderMessages() {
  const chat = getActiveChat();
  const container = $("messages-container");
  $("active-chat-title").textContent = chat ? chat.title : "New Conversation";
  container.innerHTML = "";

  if (!chat || chat.messages.length === 0) {
    const hero = document.createElement("div");
    hero.className = "welcome-hero";
    hero.innerHTML = `
      <h2>What will you create today?</h2>
      <p>Chat like Gemini, Claude &amp; ChatGPT · Generate CSV/JSON/SQL data · Create AI images &amp; videos · Edit videos with AI + FFmpeg.</p>
      <div class="starter-grid">
        <button class="starter-card" data-mode="data" data-prompt="Top 15 AI startups in 2026 with valuation, category, headquarters, and annual revenue">
          <strong>📊 Generate Structured Dataset</strong>
          <span>Creates interactive table + downloadable CSV, JSON &amp; SQL</span>
        </button>
        <button class="starter-card" data-mode="image" data-prompt="Neon midnight Tokyo rooftop overlooking glowing holographic skyline in light rain">
          <strong>🎨 Generate 8K AI Image</strong>
          <span>Photorealistic, Anime, Cyberpunk, or 3D Render + Animate to MP4</span>
        </button>
        <button class="starter-card" data-mode="video" data-prompt="An astronaut exploring a bioluminescent alien crystal cavern at twilight">
          <strong>🎥 Generate Multi-Scene AI Video</strong>
          <span>AI storyboard + smooth Ken Burns motion + ambient audio MP4</span>
        </button>
        <button class="starter-card" data-mode="chat" data-prompt="Write a clean REST API rate limiter middleware in Node.js with explanation">
          <strong>💬 Code, Research &amp; Vision Chat</strong>
          <span>Markdown + 1-click Copy Code + attach images for analysis</span>
        </button>
      </div>
    `;
    hero.querySelectorAll(".starter-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        setMode(btn.dataset.mode);
        $("chat-input").value = btn.dataset.prompt;
        $("chat-input").focus();
      });
    });
    container.appendChild(hero);
    return;
  }

  for (const msg of chat.messages) {
    const row = document.createElement("div");
    row.className = `msg ${msg.role}`;

    const avatar = document.createElement("div");
    avatar.className = "msg-avatar";
    avatar.textContent = msg.role === "user" ? "U" : "✦";

    const bubble = document.createElement("div");
    bubble.className = "msg-bubble";

    if (msg.kind === "data" && msg.dataset) {
      const ds = msg.dataset;
      const headCols = ds.columns.map((c) => `<th>${escapeHtml(c)}</th>`).join("");
      const bodyRows = ds.rows
        .slice(0, 50)
        .map((r) => `<tr>${ds.columns.map((c) => `<td>${escapeHtml(r[c])}</td>`).join("")}</tr>`)
        .join("");

      bubble.innerHTML = `
        <div class="media-result">
          <strong>📊 ${escapeHtml(ds.title)} (${ds.rows.length} rows)</strong>
          <p style="font-size:12.5px;color:#94a3b8">${escapeHtml(ds.summary)}</p>
          <div class="data-table-wrap">
            <table class="data-table"><thead><tr>${headCols}</tr></thead><tbody>${bodyRows}</tbody></table>
          </div>
          <div class="result-actions">
            <button type="button" class="action-chip" data-dl="csv">⬇ Download CSV</button>
            <button type="button" class="action-chip" data-dl="json">⬇ Download JSON</button>
            <button type="button" class="action-chip" data-dl="sql">⬇ Download SQL</button>
          </div>
        </div>
      `;
      bubble.querySelector('[data-dl="csv"]').addEventListener("click", () => downloadTextFile(`${ds.tableName}.csv`, ds.csv, "text/csv"));
      bubble.querySelector('[data-dl="json"]').addEventListener("click", () => downloadTextFile(`${ds.tableName}.json`, ds.json, "application/json"));
      bubble.querySelector('[data-dl="sql"]').addEventListener("click", () => downloadTextFile(`${ds.tableName}.sql`, ds.sql, "text/sql"));
    } else if (msg.kind === "image" && (msg.images?.length || msg.image)) {
      const list = msg.images?.length ? msg.images : [msg.image];
      const first = list[0];
      if (list.length === 1) {
        bubble.innerHTML = `
          <div class="media-result">
            <div style="font-size:12px;color:#94a3b8">🎨 Generated with <b>${escapeHtml(first.engine)}</b> (${escapeHtml(first.aspect)} · ${escapeHtml(first.style)})</div>
            <img src="${first.url}" alt="${escapeHtml(first.prompt)}" />
            <div class="result-actions">
              <a class="action-chip" href="${first.url}" download="${first.filename}">⬇ Download Image</a>
              <button type="button" class="action-chip btn-animate-img">🎥 Animate to MP4 Video</button>
            </div>
          </div>
        `;
      } else {
        const tiles = list
          .map(
            (im, idx) =>
              `<div class="batch-img-tile"><img src="${im.url}" alt="${escapeHtml(im.prompt)}" loading="lazy" /><a class="batch-img-dl" href="${im.url}" download="${im.filename}">⬇ #${idx + 1}</a></div>`,
          )
          .join("");
        bubble.innerHTML = `
          <div class="media-result">
            <div style="font-size:12px;color:#94a3b8">🎨 Generated <b>${list.length} unique images</b> with <b>${escapeHtml(first.engine)}</b> (${escapeHtml(first.aspect)})</div>
            <div class="batch-img-grid">${tiles}</div>
            <div class="result-actions">
              <button type="button" class="action-chip btn-dl-all-imgs">⬇ Download All ${list.length} Images</button>
              <button type="button" class="action-chip btn-animate-img">🎥 Turn All ${list.length} Images into Video</button>
            </div>
          </div>
        `;
        bubble.querySelector(".btn-dl-all-imgs").addEventListener("click", () => {
          list.forEach((im, idx) => {
            setTimeout(() => {
              const a = document.createElement("a");
              a.href = im.url;
              a.download = im.filename;
              a.click();
            }, idx * 220);
          });
        });
      }

      bubble.querySelector(".btn-animate-img").addEventListener("click", async (e) => {
        const btn = e.currentTarget;
        const durStr = prompt("Enter video duration (e.g. 30s, 5m, 1h):", "30s");
        if (!durStr) return;
        const m = durStr.trim().toLowerCase().match(/^(\d+(?:\.\d+)?)\s*(h|hr|hours?|m|min|minutes?|s|sec|seconds?)?$/);
        const val = m ? parseFloat(m[1]) : 30;
        const uRaw = m?.[2] || "s";
        const durationUnit = uRaw.startsWith("h") ? "hours" : uRaw.startsWith("m") ? "minutes" : "seconds";

        btn.textContent = "⏳ Rendering MP4...";
        btn.disabled = true;
        try {
          const r = await fetch("/api/video/animate-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              imageUrls: list.map((im) => im.url),
              aspect: first.aspect === "9:16" ? "9:16" : "16:9",
              duration: val,
              durationUnit,
            }),
          });
          const data = await r.json();
          if (!data.ok) throw new Error(data.error);
          chat.messages.push({ role: "assistant", kind: "video", video: data.video, content: "Animated images to MP4 video." });
          saveChats();
          renderMessages();
        } catch (err) {
          btn.textContent = `Error: ${err.message}`;
        }
      });
    } else if (msg.kind === "video" && msg.video) {
      const vid = msg.video;
      const durText = formatDuration(vid.meta?.duration || vid.targetDurationSec || 0);
      const sizeMb = vid.meta?.sizeBytes ? ` · ${(vid.meta.sizeBytes / 1048576).toFixed(1)} MB` : "";
      bubble.innerHTML = `
        <div class="media-result">
          <div style="font-size:12px;color:#94a3b8">🎥 Self-Made Video Rendered · <b>${durText}</b>${sizeMb} (${escapeHtml(vid.aspect || "16:9")})</div>
          <video src="${vid.url}" controls playsinline></video>
          <div class="result-actions">
            <a class="action-chip" href="${vid.url}" download="${vid.filename}">⬇ Download MP4</a>
            <button type="button" class="action-chip btn-send-editor">✂️ Edit in Video Studio</button>
          </div>
        </div>
      `;
      bubble.querySelector(".btn-send-editor").addEventListener("click", () => {
        openVideoInEditor(vid.url, vid.filename);
      });
    } else if (msg.kind === "multi" && Array.isArray(msg.responses)) {
      const cards = msg.responses
        .map(
          (r) => `
          <div class="agent-resp-card">
            <div class="agent-resp-head">
              <span>🤖 ${escapeHtml(r.agentName || r.agent)} (${escapeHtml(r.model || "")})</span>
              <span style="color:#64748b">${r.elapsedMs ? `${(r.elapsedMs / 1000).toFixed(1)}s` : ""}</span>
            </div>
            <div>${renderMarkdown(r.text || "")}</div>
          </div>`,
        )
        .join("");
      bubble.innerHTML = `<div class="multi-agent-grid">${cards}</div>`;
    } else {
      let extra = "";
      if (msg.attachmentPreview) {
        extra = `<div style="margin-bottom:8px"><img src="${msg.attachmentPreview}" style="max-height:180px;border-radius:8px" /></div>`;
      }
      bubble.innerHTML = `${extra}${renderMarkdown(msg.content || "")}`;
      if (msg.model) {
        bubble.innerHTML += `<div style="margin-top:8px;font-size:10.5px;color:#64748b">Model: ${escapeHtml(msg.model)}</div>`;
      }
    }

    bubble.querySelectorAll(".copy-code-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        navigator.clipboard.writeText(decodeURIComponent(btn.dataset.copy));
        btn.textContent = "Copied!";
        setTimeout(() => (btn.textContent = "Copy"), 1300);
      });
    });

    row.appendChild(avatar);
    row.appendChild(bubble);
    container.appendChild(row);
  }

  container.scrollTop = container.scrollHeight;
}

function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll(".mode-pill").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
  const opts = $("mode-options");
  ["data", "image", "video"].forEach((k) => $(`opt-${k}`).classList.add("hidden"));
  if (mode === "chat") {
    opts.classList.add("hidden");
  } else {
    opts.classList.remove("hidden");
    $(`opt-${mode}`).classList.remove("hidden");
  }
}

async function handleSendMessage(e) {
  e.preventDefault();
  if (isBusy) return;

  let text = $("chat-input").value.trim();
  if (!text && !pendingAttachment) return;

  let chat = getActiveChat();
  if (!chat) {
    createNewChat();
    chat = getActiveChat();
  }

  // Detect slash command shortcuts (/image, /video, /data)
  let execMode = currentMode;
  if (/^\/(image|img)\s+/i.test(text)) {
    execMode = "image";
    text = text.replace(/^\/(image|img)\s+/i, "");
  } else if (/^\/(video|vid)\s+/i.test(text)) {
    execMode = "video";
    text = text.replace(/^\/(video|vid)\s+/i, "");
  } else if (/^\/data\s+/i.test(text)) {
    execMode = "data";
    text = text.replace(/^\/data\s+/i, "");
  }

  if (chat.messages.length === 0) {
    chat.title = text.slice(0, 38) || "Media Request";
  }

  const attachmentSnap = pendingAttachment;
  const userMsg = {
    role: "user",
    content: text || `Analyze ${attachmentSnap?.name}`,
    attachmentPreview: attachmentSnap?.mimeType?.startsWith("image/")
      ? `data:${attachmentSnap.mimeType};base64,${attachmentSnap.base64}`
      : null,
  };
  chat.messages.push(userMsg);

  // Loading placeholder
  const loadingMsg = {
    role: "assistant",
    content:
      execMode === "video"
        ? "🎥 Generating multi-scene storyboard images & rendering MP4 video with FFmpeg (this takes ~15–30s)..."
        : execMode === "image"
          ? "🎨 Generating high-resolution AI image..."
          : execMode === "data"
            ? "📊 Generating structured dataset (Table, CSV, JSON, SQL)..."
            : "✦ Thinking...",
  };
  chat.messages.push(loadingMsg);

  $("chat-input").value = "";
  pendingAttachment = null;
  $("attachment-preview").classList.add("hidden");
  $("btn-send").disabled = true;
  isBusy = true;
  renderHistory();
  renderMessages();

  const selectedAgent = $("agent-select")?.value || "auto";

  try {
    if (execMode === "data") {
      const r = await fetch("/api/data", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          rowCount: Number($("data-rows").value) || 15,
          agent: selectedAgent,
        }),
      });
      const data = await r.json();
      if (!data.ok) throw new Error(data.error);
      Object.assign(loadingMsg, { kind: "data", dataset: data.dataset, content: data.dataset.summary });
    } else if (execMode === "image") {
      const r = await fetch("/api/image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          aspect: $("img-aspect").value,
          style: $("img-style").value,
          count: Number($("img-count").value) || 1,
          agent: selectedAgent,
        }),
      });
      const data = await r.json();
      if (!data.ok) throw new Error(data.error);
      Object.assign(loadingMsg, {
        kind: "image",
        image: data.image,
        images: data.images,
        content: `Generated ${data.images?.length || 1} image(s) for: ${text}`,
      });
    } else if (execMode === "video") {
      const r = await fetch("/api/video/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          aspect: $("vid-aspect").value,
          style: $("vid-style").value,
          sceneCount: Number($("vid-scenes").value) || 4,
          durationValue: Number($("vid-duration-val").value) || 15,
          durationUnit: $("vid-duration-unit").value || "seconds",
          withCaptions: $("vid-captions").checked,
          withAudio: $("vid-audio").checked,
        }),
      });
      const data = await r.json();
      if (!data.ok) throw new Error(data.error);
      Object.assign(loadingMsg, { kind: "video", video: data.video, content: `Generated video for: ${text}` });
    } else {
      const historyPayload = chat.messages
        .slice(0, -1)
        .map((m) => ({ role: m.role, content: m.content || "" }));
      if (attachmentSnap?.textPreview) {
        historyPayload[historyPayload.length - 1].content += `\n\n[Attached File: ${attachmentSnap.name}]\n${attachmentSnap.textPreview.slice(0, 12000)}`;
      }
      const r = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          agent: selectedAgent,
          messages: historyPayload,
          attachment: attachmentSnap?.mimeType?.startsWith("image/") ? attachmentSnap : null,
        }),
      });
      const data = await r.json();
      if (!data.ok) throw new Error(data.error);
      if (data.multiAgent && Array.isArray(data.responses)) {
        Object.assign(loadingMsg, { kind: "multi", responses: data.responses, content: data.text, model: data.model });
      } else {
        Object.assign(loadingMsg, { content: data.text, model: `${data.agentName || ""} · ${data.model || ""}` });
      }
    }
  } catch (err) {
    loadingMsg.content = `❌ **Error:** ${err.message}`;
  } finally {
    isBusy = false;
    $("btn-send").disabled = false;
    saveChats();
    renderMessages();
  }
}

// ============================================================
// VIDEO EDITOR STUDIO HANDLERS
// ============================================================
$("editor-video-upload").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  $("editor-status").textContent = "Uploading video...";
  const fd = new FormData();
  fd.append("video", file);
  try {
    const r = await fetch("/api/video/upload", { method: "POST", body: fd });
    const data = await r.json();
    if (!data.ok) throw new Error(data.error);
    editorVideoUrl = data.file.url;
    $("editor-source-video").src = editorVideoUrl;
    const m = data.file.meta;
    $("source-meta").textContent = `${m.width}×${m.height} · ${m.duration.toFixed(1)}s · ${(m.sizeBytes / 1048576).toFixed(1)} MB`;
    $("editor-status").textContent = `Loaded "${file.name}" — ready to edit!`;
  } catch (err) {
    $("editor-status").textContent = `Upload error: ${err.message}`;
  }
});

$("ed-audio-upload").addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) {
    editorAudioUrl = "";
    return;
  }
  const fd = new FormData();
  fd.append("audio", file);
  const r = await fetch("/api/video/upload-audio", { method: "POST", body: fd });
  const data = await r.json();
  if (data.ok) {
    editorAudioUrl = data.file.url;
    $("editor-status").textContent = `Audio track "${file.name}" ready to mix.`;
  }
});

async function runVideoEdit(useAiPrompt = false) {
  if (!editorVideoUrl) {
    $("editor-status").textContent = "Please upload a video (or send one from Chat/Vault) first.";
    return;
  }
  const aiPrompt = useAiPrompt ? $("ai-edit-prompt").value.trim() : "";
  if (useAiPrompt && !aiPrompt) {
    $("editor-status").textContent = "Type your editing instructions in the AI Magic Video Edit box.";
    return;
  }

  $("editor-status").textContent = useAiPrompt
    ? "✨ AI is planning your FFmpeg pipeline & rendering..."
    : "🎬 Rendering edited video with FFmpeg...";
  $("btn-apply-edit").disabled = true;
  $("btn-ai-edit").disabled = true;

  try {
    const payload = {
      videoUrl: editorVideoUrl,
      audioUrl: editorAudioUrl || null,
      aiPrompt,
      startSec: $("ed-start").value || null,
      endSec: $("ed-end").value || null,
      speed: Number($("ed-speed").value) || 1,
      filter: $("ed-filter").value,
      aspect: $("ed-aspect").value,
      overlayText: $("ed-text").value,
      textPosition: $("ed-text-pos").value,
      audioMode: $("ed-audio").value,
      reverse: $("ed-reverse").checked,
      outputFormat: $("ed-format").value,
    };

    const r = await fetch("/api/video/edit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await r.json();
    if (!data.ok) throw new Error(data.error);

    const out = data.edited;
    const wrap = $("edited-preview-wrap");
    if (out.format === "gif") {
      wrap.innerHTML = `<img src="${out.url}" alt="Edited GIF" />`;
    } else if (out.format === "mp3") {
      wrap.innerHTML = `<audio src="${out.url}" controls style="width:92%"></audio>`;
    } else {
      wrap.innerHTML = `<video src="${out.url}" controls playsinline></video>`;
    }

    const dl = $("btn-download-edited");
    dl.href = out.url;
    dl.download = out.filename;
    dl.classList.remove("hidden");
    $("editor-status").textContent = `✅ Done! ${data.plan?.explanation || "Rendered successfully."} (${out.filename})`;
  } catch (err) {
    $("editor-status").textContent = `❌ Edit failed: ${err.message}`;
  } finally {
    $("btn-apply-edit").disabled = false;
    $("btn-ai-edit").disabled = false;
  }
}

$("btn-apply-edit").addEventListener("click", () => runVideoEdit(false));
$("btn-ai-edit").addEventListener("click", () => runVideoEdit(true));

$("btn-render-reel").addEventListener("click", async () => {
  const mediaFiles = $("reel-media-input").files;
  if (!mediaFiles || mediaFiles.length === 0) {
    $("editor-status").textContent = "Please select at least 1 photo or video clip for your Influencer Reel Edit.";
    return;
  }
  const btn = $("btn-render-reel");
  btn.disabled = true;
  btn.textContent = "⏳ Rendering Reel Edit with Transitions & FX...";
  $("editor-status").textContent = `✨ Rendering ${$("reel-duration").value}s Reel Edit (${mediaFiles.length} media files)...`;

  const fd = new FormData();
  for (const f of mediaFiles) fd.append("media", f);
  const songFile = $("reel-song-input").files?.[0];
  if (songFile) fd.append("song", songFile);
  fd.append("durationSec", $("reel-duration").value);
  fd.append("aspect", "9:16");
  fd.append("vibe", $("reel-vibe").value);
  fd.append("transitionStyle", $("reel-transitions").value);
  fd.append("titleText", $("reel-title").value.trim());

  try {
    const r = await fetch("/api/video/reels-edit", { method: "POST", body: fd });
    const data = await r.json();
    if (!data.ok) throw new Error(data.error);

    $("edited-preview-wrap").innerHTML = `<video src="${data.video.url}" controls playsinline></video>`;
    const dl = $("btn-download-edited");
    dl.href = data.video.url;
    dl.download = data.video.filename;
    dl.classList.remove("hidden");
    editorVideoUrl = data.video.url;
    $("editor-source-video").src = data.video.url;
    $("editor-status").textContent = `✅ Influencer Reel Edit Ready (${data.video.meta?.duration?.toFixed(1) || 60}s MP4)! Click Download Output above.`;
  } catch (err) {
    $("editor-status").textContent = `❌ Reel render failed: ${err.message}`;
  } finally {
    btn.disabled = false;
    btn.textContent = "🎬 Render 1-Min Influencer Edit";
  }
});

$("btn-merge-videos").addEventListener("click", async () => {
  const files = $("merge-files-input").files;
  if (!files || files.length < 2) {
    $("editor-status").textContent = "Select at least 2 video files to merge.";
    return;
  }
  $("editor-status").textContent = `🎞️ Merging ${files.length} clips into one MP4...`;
  const fd = new FormData();
  for (const f of files) fd.append("videos", f);
  fd.append("aspect", $("merge-aspect").value);

  try {
    const r = await fetch("/api/video/merge", { method: "POST", body: fd });
    const data = await r.json();
    if (!data.ok) throw new Error(data.error);
    $("edited-preview-wrap").innerHTML = `<video src="${data.video.url}" controls playsinline></video>`;
    const dl = $("btn-download-edited");
    dl.href = data.video.url;
    dl.download = data.video.filename;
    dl.classList.remove("hidden");
    editorVideoUrl = data.video.url;
    $("editor-source-video").src = data.video.url;
    $("editor-status").textContent = `✅ Merged ${files.length} clips! Ready to download or edit further.`;
  } catch (err) {
    $("editor-status").textContent = `❌ Merge failed: ${err.message}`;
  }
});

// ============================================================
// MEDIA VAULT
// ============================================================
async function loadVault() {
  const el = $("vault-content");
  el.innerHTML = "<p style='color:#94a3b8'>Loading saved media...</p>";
  try {
    const r = await fetch("/api/gallery");
    const data = await r.json();
    let html = "";
    if (data.videos?.length) {
      html += `<h3>🎥 Videos &amp; Edited Clips (${data.videos.length})</h3><div class="vault-grid">`;
      for (const v of data.videos) {
        const isMp3 = v.filename.endsWith(".mp3");
        const isGif = v.filename.endsWith(".gif");
        const preview = isGif
          ? `<img src="${v.url}" />`
          : isMp3
            ? `<div style="height:180px;display:grid;place-items:center"><audio src="${v.url}" controls></audio></div>`
            : `<video src="${v.url}" controls preload="metadata"></video>`;
        html += `<div class="vault-card">${preview}<div class="vault-card-foot"><a class="action-chip" href="${v.url}" download="${v.filename}">⬇ Download</a>${
          !isMp3 && !isGif ? `<button class="action-chip vault-edit" data-url="${v.url}" data-name="${v.filename}">✂️ Edit</button>` : ""
        }</div></div>`;
      }
      html += "</div>";
    }
    if (data.images?.length) {
      html += `<h3>🎨 Generated Images (${data.images.length})</h3><div class="vault-grid">`;
      for (const im of data.images) {
        html += `<div class="vault-card"><img src="${im.url}" loading="lazy" /><div class="vault-card-foot"><a class="action-chip" href="${im.url}" download="${im.filename}">⬇ Download</a></div></div>`;
      }
      html += "</div>";
    }
    el.innerHTML = html || "<p style='color:#94a3b8'>No generated images or videos yet. Create something in AI Chat or Video Studio!</p>";
    el.querySelectorAll(".vault-edit").forEach((btn) => {
      btn.addEventListener("click", () => openVideoInEditor(btn.dataset.url, btn.dataset.name));
    });
  } catch (err) {
    el.innerHTML = `<p style='color:#f43f5e'>Failed to load vault: ${err.message}</p>`;
  }
}

// ============================================================
// ATTACHMENTS, SETTINGS & INIT
// ============================================================
$("chat-file-input").addEventListener("change", (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  if (file.type.startsWith("image/")) {
    reader.onload = () => {
      const dataUrl = reader.result;
      pendingAttachment = {
        name: file.name,
        mimeType: file.type,
        base64: dataUrl.split(",")[1],
      };
      $("attachment-preview").innerHTML = `<img src="${dataUrl}" /><span>${escapeHtml(file.name)}</span><button type="button" id="rm-att" class="close-btn" style="margin-left:auto">✕</button>`;
      $("attachment-preview").classList.remove("hidden");
      $("rm-att").addEventListener("click", () => {
        pendingAttachment = null;
        $("attachment-preview").classList.add("hidden");
      });
    };
    reader.readAsDataURL(file);
  } else {
    reader.onload = () => {
      pendingAttachment = { name: file.name, mimeType: file.type || "text/plain", textPreview: String(reader.result || "") };
      $("attachment-preview").innerHTML = `<span>📄 ${escapeHtml(file.name)}</span><button type="button" id="rm-att" class="close-btn" style="margin-left:auto">✕</button>`;
      $("attachment-preview").classList.remove("hidden");
      $("rm-att").addEventListener("click", () => {
        pendingAttachment = null;
        $("attachment-preview").classList.add("hidden");
      });
    };
    reader.readAsText(file);
  }
  e.target.value = "";
});

$("chat-form").addEventListener("submit", handleSendMessage);
$("chat-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    handleSendMessage(e);
  }
});

document.querySelectorAll(".mode-pill").forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));
document.querySelectorAll(".nav-btn").forEach((b) => b.addEventListener("click", () => switchView(b.dataset.view)));
$("btn-new-chat").addEventListener("click", () => {
  switchView("chat");
  createNewChat();
});
$("btn-refresh-vault").addEventListener("click", loadVault);

async function refreshBrainList() {
  const box = $("brain-list");
  try {
    const r = await fetch("/api/brain");
    const data = await r.json();
    const items = data.items || [];
    if (items.length === 0) {
      box.innerHTML = `<div style="font-size:12px;color:#64748b">No custom memories yet. Add one above!</div>`;
      return;
    }
    box.innerHTML = items
      .map(
        (it, idx) =>
          `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 9px;border-radius:8px;background:rgba(255,255,255,0.04);font-size:11.5px">
            <div style="min-width:0;overflow:hidden;text-overflow:ellipsis"><b>${escapeHtml(it.q)}</b> &rarr; ${escapeHtml(it.a)}</div>
            <button type="button" class="hist-del brain-del" data-id="${escapeHtml(it.id || String(idx))}">✕</button>
          </div>`,
      )
      .join("");
    box.querySelectorAll(".brain-del").forEach((b) => {
      b.addEventListener("click", async () => {
        await fetch(`/api/brain/${encodeURIComponent(b.dataset.id)}`, { method: "DELETE" });
        refreshBrainList();
      });
    });
  } catch {
    box.innerHTML = "";
  }
}

$("btn-open-brain").addEventListener("click", () => {
  $("brain-modal").classList.remove("hidden");
  refreshBrainList();
});
$("btn-close-brain").addEventListener("click", () => $("brain-modal").classList.add("hidden"));
$("btn-save-brain").addEventListener("click", async () => {
  const q = $("brain-q").value.trim();
  const a = $("brain-a").value.trim();
  if (!q || !a) return;
  await fetch("/api/brain", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ question: q, answer: a }),
  });
  $("brain-q").value = "";
  $("brain-a").value = "";
  refreshBrainList();
});

// Connect AI Agents (.env Auto-Saver Modal)
async function renderAgentsModal() {
  const box = $("agents-key-list");
  const r = await fetch("/api/agents");
  const data = await r.json();
  const agents = (data.agents || []).filter((a) => a.envKey);
  box.innerHTML = agents
    .map(
      (a) => `
      <div class="agent-key-row">
        <div class="agent-key-top">
          <span>
            <b>${escapeHtml(a.name)}</b>
            <span style="margin-left:6px;font-size:11px;color:${a.connected ? "#4ade80" : "#94a3b8"}">
              ${a.connected ? `● Connected (${escapeHtml(a.maskedKey)})` : "○ Not set"}
            </span>
          </span>
          <a href="${a.keyUrl}" target="_blank" rel="noopener noreferrer" class="agent-get-link">Get Key ↗</a>
        </div>
        <input type="password" class="agent-key-input" data-env="${a.envKey}" placeholder="${
          a.connected ? "Already saved in .env (paste new key to replace)" : `Paste ${a.envKey} here...`
        }" />
      </div>`,
    )
    .join("");
}

$("btn-open-agents").addEventListener("click", () => {
  $("agents-save-msg").textContent = "";
  $("agents-modal").classList.remove("hidden");
  renderAgentsModal();
});
$("btn-close-agents").addEventListener("click", () => $("agents-modal").classList.add("hidden"));
$("btn-save-agents").addEventListener("click", async () => {
  const keys = {};
  document.querySelectorAll(".agent-key-input").forEach((inp) => {
    const val = inp.value.trim();
    if (val) keys[inp.dataset.env] = val;
  });
  const r = await fetch("/api/agents/keys", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keys }),
  });
  const d = await r.json();
  if (d.ok) {
    $("agents-save-msg").textContent = "✅ Saved directly to nexus-ai-studio/.env!";
    renderAgentsModal();
    refreshStatusBadge();
  }
});

$("agent-select").addEventListener("change", () => {
  const sel = $("agent-select");
  $("active-provider-pill").textContent = sel.options[sel.selectedIndex]?.text.replace(/^[^\w]+/, "").trim() || "Auto";
});

async function refreshStatusBadge() {
  try {
    const r = await fetch("/api/status");
    const st = await r.json();
    const activeNames = (st.agents || []).filter((a) => a.connected).map((a) => a.id.toUpperCase());
    $("status-badge").textContent = st.ok
      ? `● Ready: ${activeNames.join(" + ")}`
      : "● Server offline";
  } catch {
    $("status-badge").textContent = "● Server offline";
  }
}

// Boot
async function boot() {
  if (chats.length === 0) createNewChat();
  else {
    activeChatId = chats[0].id;
    renderHistory();
    renderMessages();
  }
  refreshStatusBadge();
}
boot();
