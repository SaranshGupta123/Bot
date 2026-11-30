const $ = (id) => document.getElementById(id);

let currentSysProxyOn = false;

function fmtBytes(b) {
  if (!b) return "0 B";
  if (b >= 1073741824) return `${(b / 1073741824).toFixed(2)} GB`;
  if (b >= 1048576) return `${(b / 1048576).toFixed(2)} MB`;
  if (b >= 1024) return `${(b / 1024).toFixed(1)} KB`;
  return `${b} B`;
}

function renderState(st) {
  const ifaces = st.interfaces || [];
  const onlineCount = ifaces.filter((i) => i.online && i.enabled).length;
  $("stat-online").textContent = `${onlineCount} / ${ifaces.length}`;
  $("stat-http").textContent = `127.0.0.1:${st.ports.httpProxy}`;
  $("stat-socks").textContent = `127.0.0.1:${st.ports.socksProxy}`;

  const totalBytes = ifaces.reduce((a, i) => a + i.bytesDown + i.bytesUp, 0);
  const totalConns = ifaces.reduce((a, i) => a + i.activeConns, 0);
  $("stat-traffic").textContent = fmtBytes(totalBytes);
  $("stat-conns").textContent = `${totalConns} active connections`;

  currentSysProxyOn = Boolean(st.systemProxy?.enabled);
  const sysBtn = $("btn-sys-proxy");
  const pill = $("proxy-status-pill");
  if (currentSysProxyOn) {
    sysBtn.textContent = "🟢 Merged Internet ACTIVE (Click to Turn OFF)";
    sysBtn.classList.add("active-on");
    pill.textContent = `Windows System Proxy: ON (${st.systemProxy.server})`;
    pill.className = "pill on";
  } else {
    sysBtn.textContent = "⚡ Enable Windows Merged Internet";
    sysBtn.classList.remove("active-on");
    pill.textContent = "Windows System Proxy: OFF";
    pill.className = "pill off";
  }

  // Highlight active preset
  document.querySelectorAll(".preset-card").forEach((c) => {
    c.classList.toggle("active", c.dataset.preset === st.preset);
  });
  $("chk-virtual").checked = Boolean(st.includeVirtual);

  // Interfaces Grid
  const grid = $("interfaces-grid");
  if (ifaces.length === 0) {
    grid.innerHTML = `<div style="color:#94a3b8;font-size:13px">No active network adapters detected. Connect Wi-Fi, Ethernet, or USB Tethering and click Rescan.</div>`;
  } else {
    grid.innerHTML = ifaces
      .map((i) => {
        const pingLabel = i.online
          ? `${i.latencyMs}ms${i.jitterMs !== null ? ` ±${i.jitterMs}ms` : ""}${i.speedMbps ? ` · ${i.speedMbps} Mbps` : ""}`
          : "OFFLINE";
        return `
      <div class="iface-card ${i.online ? "online" : ""} ${!i.enabled ? "disabled" : ""}">
        <div class="iface-top">
          <div>
            <div class="iface-name">${i.icon} ${i.name}</div>
            <div class="iface-ip">${i.ip} · ${i.kindLabel}</div>
          </div>
          <span class="pill ${i.online ? "on" : "off"}">${pingLabel}</span>
        </div>
        <div class="iface-metrics">
          <span>Active: <b>${i.activeConns}</b></span>
          <span>Total: <b>${i.totalConns}</b></span>
          <span>Data: <b>${fmtBytes(i.bytesDown + i.bytesUp)}</b></span>
        </div>
        <div class="iface-controls">
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer">
            <input type="checkbox" class="iface-toggle" data-ip="${i.ip}" ${i.enabled ? "checked" : ""} />
            Use in Pool
          </label>
          <label style="display:inline-flex;align-items:center;gap:6px">
            Weight: <b>${i.weight}×</b>
            <input type="range" class="iface-weight" data-ip="${i.ip}" min="1" max="5" value="${i.weight}" style="width:76px" />
          </label>
        </div>
      </div>`;
      })
      .join("");

    grid.querySelectorAll(".iface-toggle").forEach((el) => {
      el.addEventListener("change", () => updateInterface(el.dataset.ip, { enabled: el.checked }));
    });
    grid.querySelectorAll(".iface-weight").forEach((el) => {
      el.addEventListener("change", () => updateInterface(el.dataset.ip, { weight: Number(el.value) }));
    });
  }

  // Sync Rule Dropdown Options
  const ruleSelect = $("rule-iface");
  const prevVal = ruleSelect.value;
  ruleSelect.innerHTML = ifaces
    .map((i) => `<option value="${i.ip}">${i.icon} ${i.name} (${i.ip})</option>`)
    .join("");
  if (prevVal && ifaces.some((i) => i.ip === prevVal)) ruleSelect.value = prevVal;

  // Render Custom Domain Rules
  const rulesList = $("rules-list");
  const rules = st.customRules || [];
  rulesList.innerHTML = rules
    .map((r) => {
      const target = ifaces.find((i) => i.ip === r.ip);
      return `<span class="dl-split-chip">📌 <b>${r.pattern}</b> &rarr; ${target ? target.name : r.ip} <button type="button" class="del-rule" data-id="${r.id}" style="background:none;border:0;color:#fb7185;cursor:pointer;margin-left:4px">✕</button></span>`;
    })
    .join("");
  rulesList.querySelectorAll(".del-rule").forEach((b) => {
    b.addEventListener("click", async () => {
      await fetch(`/api/rules/${encodeURIComponent(b.dataset.id)}`, { method: "DELETE" });
      pollState();
    });
  });

  // Turbo Downloads List
  const dlList = $("downloads-list");
  const jobs = st.downloads || [];
  dlList.innerHTML = jobs
    .map((j) => {
      const pct = j.totalBytes > 0 ? Math.min(100, Math.round((j.downloadedBytes / j.totalBytes) * 100)) : j.status === "done" ? 100 : 0;
      const splits = Object.values(j.perInterface || {})
        .map((p) => `<span class="dl-split-chip">${p.icon} ${p.name}: ${fmtBytes(p.bytes)}</span>`)
        .join("");
      return `
      <div class="dl-card">
        <div class="dl-top">
          <span>${j.filename} (${j.chunkCount} parallel streams)</span>
          <span>${
            j.status === "done"
              ? `✅ Done · Avg ${fmtBytes(j.speedBytesPerSec)}/s`
              : j.status === "error"
                ? `❌ ${j.error}`
                : `${pct}% · ${fmtBytes(j.speedBytesPerSec)}/s`
          }</span>
        </div>
        <div class="dl-bar-bg"><div class="dl-bar-fill" style="width:${pct}%"></div></div>
        <div class="dl-splits">${splits}</div>
      </div>`;
    })
    .join("");
}

async function pollState() {
  try {
    const r = await fetch("/api/state");
    const st = await r.json();
    if (st.ok) renderState(st);
  } catch {}
}

async function updateInterface(ip, patch) {
  await fetch("/api/interface", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ip, ...patch }),
  });
  pollState();
}

$("btn-refresh").addEventListener("click", async () => {
  $("btn-refresh").textContent = "⏳ Scanning...";
  await fetch("/api/refresh", { method: "POST" });
  $("btn-refresh").textContent = "↻ Rescan Networks";
  pollState();
});

$("btn-sys-proxy").addEventListener("click", async () => {
  const r = await fetch("/api/system-proxy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ enable: !currentSysProxyOn }),
  });
  const d = await r.json();
  if (!d.ok) $("action-banner").textContent = `❌ ${d.error}`;
  pollState();
});

document.querySelectorAll(".preset-card").forEach((card) => {
  card.addEventListener("click", async () => {
    const preset = card.dataset.preset;
    await fetch("/api/preset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preset }),
    });
    $("action-banner").textContent = `✅ Switched to ${card.querySelector(".preset-title").textContent} mode.`;
    pollState();
  });
});

$("btn-speedtest").addEventListener("click", async () => {
  const btn = $("btn-speedtest");
  btn.textContent = "⏳ Testing each network...";
  btn.disabled = true;
  $("action-banner").textContent = "Measuring real download speed (Mbps) on each adapter individually...";
  try {
    const r = await fetch("/api/speedtest", { method: "POST" });
    const d = await r.json();
    const summary = (d.results || [])
      .map((x) => `${x.name}: ${x.ok ? x.mbps + " Mbps" : "timeout"}`)
      .join(" | ");
    $("action-banner").textContent = `⚡ Speed Test Complete & Weights Auto-Tuned -> ${summary}`;
  } finally {
    btn.textContent = "⚡ Speed Test All Networks";
    btn.disabled = false;
    pollState();
  }
});

async function runGamingRoute(resetAuto = false) {
  $("action-banner").textContent = resetAuto
    ? "Resetting Windows adapter routing metrics to Automatic..."
    : "Setting lowest Windows route metric on your fastest-ping adapter for PC games...";
  const r = await fetch("/api/gaming-route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ resetAuto }),
  });
  const d = await r.json();
  if (!d.ok) {
    $("action-banner").textContent = `⚠️ ${d.error}`;
  } else if (resetAuto) {
    $("action-banner").textContent = "✅ Windows interface metrics reset to Automatic.";
  } else {
    $("action-banner").textContent = `🎮 Gaming Route Optimized! Primary PC game traffic -> ${d.primary} (${d.primaryLatency}ms).`;
  }
}

$("btn-gaming-route").addEventListener("click", () => runGamingRoute(false));
$("btn-reset-route").addEventListener("click", () => runGamingRoute(true));

$("chk-virtual").addEventListener("change", async (e) => {
  await fetch("/api/strategy", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ includeVirtual: e.target.checked }),
  });
  pollState();
});

$("rule-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const pattern = $("rule-domain").value.trim();
  const ip = $("rule-iface").value;
  if (!pattern || !ip) return;
  await fetch("/api/rules", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pattern, ip }),
  });
  $("rule-domain").value = "";
  pollState();
});

$("turbo-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("turbo-error").textContent = "";
  const url = $("turbo-url").value.trim();
  const streamsPerInterface = Number($("turbo-streams").value) || 2;
  const r = await fetch("/api/download", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, streamsPerInterface }),
  });
  const d = await r.json();
  if (!d.ok) {
    $("turbo-error").textContent = d.error || "Download failed to start.";
    return;
  }
  $("turbo-url").value = "";
  pollState();
});

pollState();
setInterval(pollState, 1800);
