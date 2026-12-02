// ============================================================================
// BATTAMIZDILL CLOUD SDK — Mandatory Online Login, Progression & Cloud Saves
// Shared across all 4 standalone games (Web & Downloaded Windows Editions)
// ============================================================================

export const DEFAULT_CLOUD_API = "https://battamizdill.com";
const TOKEN_KEY = "battamizdill_cloud_token_v1";
const API_OVERRIDE_KEY = "battamizdill_cloud_api_v1";

export function isDownloadedLocalClient() {
  const h = window.location.hostname || "";
  return !h || h === "localhost" || h === "127.0.0.1" || window.location.protocol === "file:";
}

export function getCloudApiBase() {
  const override = localStorage.getItem(API_OVERRIDE_KEY);
  if (override && /^https?:\/\//i.test(override.trim())) {
    return override.trim().replace(/\/+$/, "");
  }
  if (!isDownloadedLocalClient()) {
    return window.location.origin.replace(/\/+$/, "");
  }
  return DEFAULT_CLOUD_API;
}

export function setCloudApiBase(url) {
  const clean = String(url || "").trim().replace(/\/+$/, "");
  if (!clean || clean === DEFAULT_CLOUD_API) {
    localStorage.removeItem(API_OVERRIDE_KEY);
  } else {
    localStorage.setItem(API_OVERRIDE_KEY, clean);
  }
}

export function getCloudToken() {
  return localStorage.getItem(TOKEN_KEY) || "";
}

export function setCloudToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

async function apiFetch(action, { method = "GET", body = null, token = null, timeoutMs = 9000 } = {}) {
  const base = getCloudApiBase();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const headers = { Accept: "application/json" };
  if (body) headers["Content-Type"] = "application/json";
  const authToken = token || getCloudToken();
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  try {
    const res = await fetch(`${base}/api/game/${action}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
    if (!res.ok || data.ok === false) {
      const err = new Error(data.error || `Server error (${res.status})`);
      err.status = res.status;
      throw err;
    }
    return data;
  } catch (err) {
    if (err.name === "AbortError") {
      const netErr = new Error("Connection timed out. Internet connection to battamizdill.com is required.");
      netErr.isNetwork = true;
      throw netErr;
    }
    if (err instanceof TypeError) {
      const netErr = new Error(`Cannot reach ${base}. Please connect to the internet to log in & save progress.`);
      netErr.isNetwork = true;
      throw netErr;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const CloudAPI = {
  health: () => apiFetch("health"),
  requestOtp: (purpose, target) => apiFetch("otp", { method: "POST", body: { purpose, target } }),
  register: (payload) => apiFetch("register", { method: "POST", body: payload }),
  login: (identifier, password) => apiFetch("login", { method: "POST", body: { identifier, password } }),
  resetPassword: (payload) => apiFetch("reset-password", { method: "POST", body: payload }),
  getProfile: (token) => apiFetch("profile", { token }),
  saveProgress: (gameId, gameData, progressionDelta = {}) =>
    apiFetch("save", { method: "POST", body: { gameId, gameData, progressionDelta } }),
  getLeaderboard: () => apiFetch("leaderboard"),
};

// ============================================================================
// INJECTED CLOUD LOGIN GATE + LIVE PROGRESSION HUD BAR FOR STANDALONE GAMES
// ============================================================================
function injectCloudStyles() {
  if (document.getElementById("bd-cloud-styles")) return;
  const st = document.createElement("style");
  st.id = "bd-cloud-styles";
  st.textContent = `
    #bd-cloud-gate {
      position: fixed; inset: 0; z-index: 9999;
      background: radial-gradient(circle at 50% 25%, rgba(12, 22, 46, 0.96), rgba(4, 8, 18, 0.99));
      display: flex; align-items: center; justify-content: center; padding: 16px;
      font-family: "Segoe UI", system-ui, sans-serif; color: #f8fafc;
    }
    #bd-cloud-gate.hidden { display: none !important; }
    .bd-card {
      width: min(460px, 95vw); background: linear-gradient(155deg, #0f1b33, #171230);
      border: 2px solid #38bdf8; border-radius: 18px; padding: 22px 24px;
      box-shadow: 0 24px 70px rgba(0, 0, 0, 0.8); text-align: center;
    }
    .bd-badge {
      display: inline-block; padding: 4px 12px; border-radius: 999px;
      background: rgba(56, 189, 248, 0.16); border: 1px solid #38bdf8;
      color: #7dd3fc; font-size: 10.5px; font-weight: 900; letter-spacing: 0.1em; margin-bottom: 8px;
    }
    .bd-card h2 { font-size: 24px; margin: 0 0 6px; letter-spacing: 0.04em; }
    .bd-card h2 span { color: #38bdf8; }
    .bd-sub { font-size: 12.5px; color: #cbd5e1; margin-bottom: 12px; line-height: 1.45; }
    .bd-net-pill {
      display: flex; align-items: center; justify-content: center; gap: 8px;
      padding: 7px 12px; border-radius: 10px; font-size: 12px; font-weight: 800;
      margin-bottom: 12px; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(148,163,184,0.3);
    }
    .bd-net-pill.ok { border-color: #4ade80; color: #86efac; background: rgba(34, 197, 94, 0.14); }
    .bd-net-pill.err { border-color: #fb7185; color: #fda4af; background: rgba(244, 63, 94, 0.16); }
    .bd-tabs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; margin-bottom: 12px; }
    .bd-tab {
      padding: 8px; border-radius: 9px; border: 1px solid rgba(148, 163, 184, 0.3);
      background: rgba(8, 14, 28, 0.85); color: #94a3b8; font-weight: 800; font-size: 12px; cursor: pointer;
    }
    .bd-tab.active { background: rgba(56, 189, 248, 0.22); border-color: #38bdf8; color: #fff; }
    .bd-pane { display: none; flex-direction: column; gap: 8px; }
    .bd-pane.active { display: flex; }
    .bd-inp {
      width: 100%; padding: 10px 12px; border-radius: 9px;
      border: 1px solid rgba(148, 163, 184, 0.35); background: #070d1a;
      color: #f8fafc; font-size: 13px; outline: none;
    }
    .bd-inp:focus { border-color: #38bdf8; }
    .bd-otp-row { display: flex; gap: 6px; }
    .bd-btn {
      padding: 11px 16px; border: 0; border-radius: 10px;
      background: linear-gradient(135deg, #38bdf8, #6366f1); color: #fff;
      font-weight: 900; font-size: 13.5px; cursor: pointer; letter-spacing: 0.04em;
    }
    .bd-btn:disabled { opacity: 0.5; cursor: not-allowed; }
    .bd-btn-sec {
      padding: 9px 12px; border: 1px solid #38bdf8; border-radius: 9px;
      background: rgba(56, 189, 248, 0.15); color: #7dd3fc; font-weight: 800;
      font-size: 12px; cursor: pointer; white-space: nowrap;
    }
    .bd-msg { font-size: 12px; font-weight: 800; min-height: 18px; margin-top: 8px; }
    .bd-msg.err { color: #fda4af; }
    .bd-msg.ok { color: #86efac; }
    .bd-otp-box {
      margin-top: 8px; padding: 8px 10px; border-radius: 10px;
      background: rgba(250, 204, 21, 0.15); border: 1px solid #facc15;
      color: #fde047; font-size: 12px; font-weight: 800; display: none;
      align-items: center; justify-content: space-between; gap: 8px;
    }
    .bd-otp-box.show { display: flex; }
    .bd-otp-box code { font-size: 16px; letter-spacing: 0.18em; color: #fff; }
    .bd-server-cfg { margin-top: 10px; font-size: 11px; color: #94a3b8; }
    .bd-server-cfg summary { cursor: pointer; }
    .bd-server-cfg .bd-otp-row { margin-top: 6px; }

    /* Live Cloud Progression Pill inside Menu */
    #bd-cloud-pill {
      position: fixed; bottom: 12px; left: 12px; z-index: 60;
      display: flex; align-items: center; gap: 10px; padding: 7px 12px;
      border-radius: 12px; background: rgba(8, 14, 28, 0.92);
      border: 1px solid rgba(56, 189, 248, 0.55); color: #f8fafc;
      font-family: "Segoe UI", system-ui, sans-serif; font-size: 11.5px;
      box-shadow: 0 8px 26px rgba(0,0,0,0.55);
    }
    #bd-cloud-pill.hidden { display: none !important; }
    .bd-xp-bar { width: 76px; height: 6px; border-radius: 99px; background: rgba(255,255,255,0.14); overflow: hidden; margin-top: 2px; }
    .bd-xp-fill { height: 100%; background: linear-gradient(90deg, #38bdf8, #a855f7); width: 20%; }
    .bd-pill-btn {
      padding: 4px 8px; border-radius: 6px; border: 1px solid rgba(148,163,184,0.35);
      background: rgba(30, 41, 59, 0.85); color: #cbd5e1; font-size: 10.5px; font-weight: 800; cursor: pointer;
    }
    .bd-pill-btn:hover { border-color: #38bdf8; color: #fff; }
    #bd-level-toast {
      position: fixed; top: 18px; right: 18px; z-index: 9998;
      padding: 10px 16px; border-radius: 12px;
      background: linear-gradient(135deg, rgba(16, 28, 54, 0.96), rgba(38, 16, 62, 0.96));
      border: 2px solid #facc15; color: #fde047; font-weight: 900; font-size: 13px;
      box-shadow: 0 14px 36px rgba(0,0,0,0.65); opacity: 0; pointer-events: none;
      transform: translateY(-10px); transition: all 0.25s ease;
      font-family: "Segoe UI", system-ui, sans-serif;
    }
    #bd-level-toast.show { opacity: 1; transform: translateY(0); }
  `;
  document.head.appendChild(st);
}

export function createCloudGameClient({ gameId, gameTitle, onUserReady }) {
  injectCloudStyles();

  let currentUser = null;
  let onlineReady = false;
  let saveQueueTimer = null;
  let pendingData = null;
  let pendingDelta = {};

  // Build Cloud Login Gate Overlay
  const gate = document.createElement("div");
  gate.id = "bd-cloud-gate";
  gate.innerHTML = `
    <div class="bd-card">
      <div class="bd-badge">☁️ BATTAMIZDILL CLOUD ACCOUNT · INTERNET LOGIN REQUIRED</div>
      <h2>${gameTitle} <span>CLOUD</span></h2>
      <p class="bd-sub">
        Log in with your <strong>battamizdill.com</strong> account to sync your
        <strong>Level, Rank, Battle Pass (Tier 1–30)</strong> &amp; game saves between the Website and Windows PC!
      </p>
      <div id="bd-net-pill" class="bd-net-pill">🔄 Checking internet &amp; website backend...</div>
      <div class="bd-tabs">
        <button type="button" class="bd-tab active" data-t="login">🔑 Login</button>
        <button type="button" class="bd-tab" data-t="signup">✨ Sign Up (OTP)</button>
        <button type="button" class="bd-tab" data-t="reset">🔐 Reset Pass</button>
      </div>
      <div id="bd-pane-login" class="bd-pane active">
        <input id="bd-l-id" class="bd-inp" placeholder="Username or Email" autocomplete="username" />
        <input id="bd-l-pw" class="bd-inp" type="password" placeholder="Password" autocomplete="current-password" />
        <button id="bd-btn-login" type="button" class="bd-btn">⚡ LOG IN &amp; SYNC CLOUD SAVE</button>
      </div>
      <div id="bd-pane-signup" class="bd-pane">
        <input id="bd-s-user" class="bd-inp" placeholder="Choose Username (3-20 chars)" maxlength="20" />
        <input id="bd-s-email" class="bd-inp" type="email" placeholder="Email Address" />
        <input id="bd-s-pw" class="bd-inp" type="password" placeholder="Password (min 6 chars)" />
        <div class="bd-otp-row">
          <input id="bd-s-otp" class="bd-inp" placeholder="6-Digit OTP" maxlength="6" />
          <button id="bd-btn-s-otp" type="button" class="bd-btn-sec">Send OTP</button>
        </div>
        <button id="bd-btn-signup" type="button" class="bd-btn">✨ CREATE CLOUD ACCOUNT</button>
      </div>
      <div id="bd-pane-reset" class="bd-pane">
        <input id="bd-r-id" class="bd-inp" placeholder="Account Email or Username" />
        <div class="bd-otp-row">
          <input id="bd-r-otp" class="bd-inp" placeholder="6-Digit OTP" maxlength="6" />
          <button id="bd-btn-r-otp" type="button" class="bd-btn-sec">Send OTP</button>
        </div>
        <input id="bd-r-pw" class="bd-inp" type="password" placeholder="New Password (min 6 chars)" />
        <button id="bd-btn-reset" type="button" class="bd-btn">🔐 UPDATE CLOUD PASSWORD</button>
      </div>
      <div id="bd-otp-box" class="bd-otp-box">
        <span>🔐 Your 6-Digit OTP: <code id="bd-otp-val">000000</code></span>
        <button id="bd-otp-copy" type="button" class="bd-btn-sec" style="padding:4px 9px">Use</button>
      </div>
      <div id="bd-msg" class="bd-msg"></div>
      <details class="bd-server-cfg">
        <summary>⚙️ Backend URL (${getCloudApiBase()})</summary>
        <div class="bd-otp-row">
          <input id="bd-api-url" class="bd-inp" value="${getCloudApiBase()}" style="padding:6px 8px;font-size:11.5px" />
          <button id="bd-api-save" type="button" class="bd-btn-sec">Retry</button>
        </div>
      </details>
    </div>
  `;
  document.body.appendChild(gate);

  // Build Live Cloud Progression Pill
  const pill = document.createElement("div");
  pill.id = "bd-cloud-pill";
  pill.className = "hidden";
  pill.innerHTML = `
    <div>
      <div><strong id="bd-p-user">☁️ Player</strong> · <span id="bd-p-rank" style="color:#facc15">🪨 IRON</span></div>
      <div style="font-size:10px;color:#94a3b8" id="bd-p-sub">LVL 1 · BP Tier 1/30 · Cloud Synced</div>
      <div class="bd-xp-bar"><div class="bd-xp-fill" id="bd-p-xp"></div></div>
    </div>
    <button type="button" id="bd-p-sync" class="bd-pill-btn" title="Sync Now">☁️ Sync</button>
    <button type="button" id="bd-p-logout" class="bd-pill-btn" title="Switch Account">Logout</button>
  `;
  document.body.appendChild(pill);

  const toast = document.createElement("div");
  toast.id = "bd-level-toast";
  document.body.appendChild(toast);

  let toastTimer = null;
  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
  }

  const netPill = gate.querySelector("#bd-net-pill");
  const msgEl = gate.querySelector("#bd-msg");
  const otpBox = gate.querySelector("#bd-otp-box");
  const otpVal = gate.querySelector("#bd-otp-val");
  let lastOtpPurpose = "signup";

  function setMsg(text, ok = false) {
    msgEl.textContent = text || "";
    msgEl.className = `bd-msg ${text ? (ok ? "ok" : "err") : ""}`;
  }

  function updatePill(syncStatus = "Cloud Synced") {
    if (!currentUser) {
      pill.classList.add("hidden");
      return;
    }
    const p = currentUser.progression;
    pill.classList.remove("hidden");
    pill.querySelector("#bd-p-user").textContent = `☁️ ${currentUser.username}`;
    pill.querySelector("#bd-p-rank").textContent = `${p.rank.icon} ${p.rank.name} (${p.rankPoints} RP)`;
    pill.querySelector("#bd-p-sub").textContent = `LVL ${p.level} · BP Tier ${p.battlePassTier}/30 · ${syncStatus}`;
    const pct = Math.min(100, Math.round((p.xp / Math.max(1, p.xpToNext)) * 100));
    pill.querySelector("#bd-p-xp").style.width = `${pct}%`;
  }

  function completeLogin(token, user) {
    setCloudToken(token);
    currentUser = user;
    gate.classList.add("hidden");
    updatePill("Cloud Synced");
    onUserReady?.(user);
  }

  // Tab switching
  gate.querySelectorAll(".bd-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const t = btn.dataset.t;
      gate.querySelectorAll(".bd-tab").forEach((b) => b.classList.toggle("active", b === btn));
      gate.querySelectorAll(".bd-pane").forEach((p) => p.classList.toggle("active", p.id === `bd-pane-${t}`));
      setMsg("");
    });
  });

  gate.querySelector("#bd-otp-copy").addEventListener("click", () => {
    const code = otpVal.textContent;
    const targetInp = lastOtpPurpose === "reset" ? gate.querySelector("#bd-r-otp") : gate.querySelector("#bd-s-otp");
    if (targetInp) targetInp.value = code;
    navigator.clipboard?.writeText(code).catch(() => {});
  });

  async function checkBackendAndAutoLogin() {
    netPill.className = "bd-net-pill";
    netPill.textContent = `🔄 Connecting to ${getCloudApiBase()}...`;
    try {
      const h = await CloudAPI.health();
      onlineReady = true;
      netPill.className = "bd-net-pill ok";
      netPill.textContent = `🟢 ONLINE · Connected to ${getCloudApiBase()} (${h.storage})`;
      // Auto-login if valid token already exists!
      const savedToken = getCloudToken();
      if (savedToken) {
        try {
          const prof = await CloudAPI.getProfile(savedToken);
          if (prof.user) {
            completeLogin(savedToken, prof.user);
            return;
          }
        } catch {
          setCloudToken("");
        }
      }
    } catch (err) {
      onlineReady = false;
      netPill.className = "bd-net-pill err";
      netPill.textContent = `🔴 OFFLINE — Internet required to reach ${getCloudApiBase()}`;
      setMsg(err.message, false);
    }
  }

  gate.querySelector("#bd-api-save").addEventListener("click", () => {
    setCloudApiBase(gate.querySelector("#bd-api-url").value);
    checkBackendAndAutoLogin();
  });

  gate.querySelector("#bd-btn-login").addEventListener("click", async () => {
    if (!onlineReady) { await checkBackendAndAutoLogin(); if (!onlineReady) return; }
    setMsg("Signing in to website backend...", true);
    try {
      const res = await CloudAPI.login(
        gate.querySelector("#bd-l-id").value.trim(),
        gate.querySelector("#bd-l-pw").value,
      );
      completeLogin(res.token, res.user);
    } catch (err) {
      setMsg(err.message, false);
    }
  });

  gate.querySelector("#bd-btn-s-otp").addEventListener("click", async () => {
    if (!onlineReady) { await checkBackendAndAutoLogin(); if (!onlineReady) return; }
    try {
      const email = gate.querySelector("#bd-s-email").value.trim();
      const res = await CloudAPI.requestOtp("signup", email);
      lastOtpPurpose = "signup";
      otpVal.textContent = res.code;
      otpBox.classList.add("show");
      setMsg("6-Digit OTP generated by cloud backend!", true);
    } catch (err) {
      setMsg(err.message, false);
    }
  });

  gate.querySelector("#bd-btn-signup").addEventListener("click", async () => {
    if (!onlineReady) { await checkBackendAndAutoLogin(); if (!onlineReady) return; }
    setMsg("Creating cloud account...", true);
    try {
      const res = await CloudAPI.register({
        username: gate.querySelector("#bd-s-user").value.trim(),
        email: gate.querySelector("#bd-s-email").value.trim(),
        password: gate.querySelector("#bd-s-pw").value,
        otpCode: gate.querySelector("#bd-s-otp").value.trim(),
      });
      otpBox.classList.remove("show");
      completeLogin(res.token, res.user);
    } catch (err) {
      setMsg(err.message, false);
    }
  });

  gate.querySelector("#bd-btn-r-otp").addEventListener("click", async () => {
    if (!onlineReady) { await checkBackendAndAutoLogin(); if (!onlineReady) return; }
    try {
      const id = gate.querySelector("#bd-r-id").value.trim();
      const res = await CloudAPI.requestOtp("reset", id);
      lastOtpPurpose = "reset";
      otpVal.textContent = res.code;
      otpBox.classList.add("show");
      setMsg("Reset OTP generated by cloud backend!", true);
    } catch (err) {
      setMsg(err.message, false);
    }
  });

  gate.querySelector("#bd-btn-reset").addEventListener("click", async () => {
    if (!onlineReady) { await checkBackendAndAutoLogin(); if (!onlineReady) return; }
    try {
      await CloudAPI.resetPassword({
        identifier: gate.querySelector("#bd-r-id").value.trim(),
        otpCode: gate.querySelector("#bd-r-otp").value.trim(),
        newPassword: gate.querySelector("#bd-r-pw").value,
      });
      otpBox.classList.remove("show");
      setMsg("✅ Password updated! Switch to Login tab.", true);
    } catch (err) {
      setMsg(err.message, false);
    }
  });

  pill.querySelector("#bd-p-logout").addEventListener("click", () => {
    setCloudToken("");
    currentUser = null;
    pill.classList.add("hidden");
    gate.classList.remove("hidden");
    document.exitPointerLock?.();
    setMsg("Signed out. Log in to continue.", true);
  });

  async function flushSave(immediate = false) {
    if (!currentUser) return null;
    if (!immediate) {
      clearTimeout(saveQueueTimer);
      saveQueueTimer = setTimeout(() => flushSave(true), 800);
      return null;
    }
    const dataToSend = pendingData;
    const deltaToSend = pendingDelta;
    pendingData = null;
    pendingDelta = {};
    updatePill("Syncing...");
    try {
      const res = await CloudAPI.saveProgress(gameId, dataToSend, deltaToSend);
      currentUser = res.user;
      updatePill("Cloud Synced ✓");
      const pr = res.progressionResult;
      if (pr?.leveledUp) showToast(`⬆️ LEVEL UP! Account Level ${currentUser.progression.level} (+120 CR & +80 ✨)`);
      else if (pr?.newBattlePassTier) showToast(`🎟️ BATTLE PASS TIER ${currentUser.progression.battlePassTier} UNLOCKED!`);
      else if (pr?.unlockedNow?.length) showToast(`🏆 UNLOCKED: ${pr.unlockedNow[0]}`);
      return res;
    } catch {
      updatePill("Retry Pending ⚠️");
      return null;
    }
  }

  pill.querySelector("#bd-p-sync").addEventListener("click", () => flushSave(true));

  // Kick off online check immediately
  checkBackendAndAutoLogin();

  return {
    getUser: () => currentUser,
    isLoggedIn: () => Boolean(currentUser),
    setPillVisible(visible) {
      if (currentUser) pill.classList.toggle("hidden", !visible);
    },
    sync(gameData, progressionDelta = {}, immediate = false) {
      if (!currentUser) return Promise.resolve(null);
      pendingData = { ...(pendingData || {}), ...(gameData || {}) };
      for (const [k, v] of Object.entries(progressionDelta || {})) {
        pendingDelta[k] = (pendingDelta[k] || 0) + Number(v || 0);
      }
      return flushSave(immediate);
    },
  };
}
