import {
  WEAPON_SKINS,
  ELEMENTS,
  VALORANT_AGENTS,
  MISSION_DEFS,
  getRankForRp,
  getCloudApiBase,
  setCloudApiBase,
} from "./auth";
import { GAME_MODES } from "./modes";

// ============================================================================
// OMNIVERSE HUB & AUTH / OTP / ARMORY / WISH GACHA / MISSIONS / PROFILE UI
// ============================================================================

export function initOmniverseHub(accountSys, callbacks) {
  const { onModeSelected, onSkinEquipped, onCrosshairChanged, onDeploy, onMultiplayerAction, hwInfo, defaultMpUrl } = callbacks;

  let selectedMode = "survival";
  let playType = "single"; // "single" | "multi"
  let otpCountdownTimer = null;

  // Populate Hardware Auto-Detection Pill (GPU + CPU + RAM)
  const hwPill = document.getElementById("hw-detect-pill");
  if (hwPill && hwInfo) {
    const ramStr = hwInfo.ramGb ? `${hwInfo.ramGb}GB RAM` : "RAM Auto";
    hwPill.textContent = `⚡ ${hwInfo.gpuName} (${hwInfo.gpuTier.toUpperCase()}) · ${hwInfo.cpuCores} Cores · ${ramStr}`;
  }

  // Single Player vs Multiplayer Toggle
  const mpBox = document.getElementById("mp-lobby-box");
  const mpUrlInput = document.getElementById("mp-server-url");
  const mpStatus = document.getElementById("mp-status-msg");
  const deployBtn = document.getElementById("btn-deploy");
  if (mpUrlInput && defaultMpUrl) mpUrlInput.value = defaultMpUrl;

  function setMpStatus(text, cls = "") {
    if (!mpStatus) return;
    mpStatus.textContent = text;
    mpStatus.className = `mp-status-msg ${cls}`;
  }

  document.querySelectorAll(".ptype-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      playType = btn.dataset.ptype;
      document.querySelectorAll(".ptype-btn").forEach((b) => b.classList.toggle("active", b === btn));
      mpBox?.classList.toggle("hidden", playType !== "multi");
      if (deployBtn) {
        deployBtn.textContent =
          playType === "multi"
            ? "🌐 CREATE MULTIPLAYER ROOM & DEPLOY"
            : "⚡ DEPLOY SINGLE PLAYER";
      }
    });
  });

  document.getElementById("btn-mp-create")?.addEventListener("click", async () => {
    try {
      setMpStatus("Connecting to Multiplayer Server...", "");
      await onMultiplayerAction?.({
        op: "create",
        url: mpUrlInput?.value.trim(),
        mode: selectedMode,
        fillBots: Boolean(document.getElementById("mp-fill-bots")?.checked),
      });
      setMpStatus("Connected! Launching room...", "ok");
    } catch (err) {
      setMpStatus(err.message, "err");
    }
  });

  document.getElementById("btn-mp-join")?.addEventListener("click", async () => {
    try {
      const code = String(document.getElementById("mp-room-code")?.value || "").trim().toUpperCase();
      if (!code) throw new Error("Enter a 6-character Room Code first.");
      setMpStatus(`Joining room ${code}...`, "");
      await onMultiplayerAction?.({
        op: "join",
        url: mpUrlInput?.value.trim(),
        code,
      });
      setMpStatus(`Joined room ${code}!`, "ok");
    } catch (err) {
      setMpStatus(err.message, "err");
    }
  });

  const authOverlay = document.getElementById("auth-overlay");
  const menuOverlay = document.getElementById("menu-overlay");
  const otpToast = document.getElementById("otp-toast");
  const otpToastMsg = document.getElementById("otp-toast-msg");
  const otpToastCode = document.getElementById("otp-toast-code");
  const otpToastTimer = document.getElementById("otp-toast-timer");

  // Show simulated OTP inbox toast with live countdown & 1-click Copy
  accountSys.onOtpGenerated = ({ purpose, target, code, expiresAt }) => {
    otpToastMsg.textContent = `OTP for ${purpose.toUpperCase()} (${target})`;
    otpToastCode.textContent = code;
    otpToast.classList.add("show");

    if (otpCountdownTimer) clearInterval(otpCountdownTimer);
    const updateClock = () => {
      const rem = Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000));
      otpToastTimer.textContent = `${rem}s`;
      if (rem <= 0) {
        clearInterval(otpCountdownTimer);
        otpToast.classList.remove("show");
      }
    };
    updateClock();
    otpCountdownTimer = setInterval(updateClock, 1000);
  };

  document.getElementById("otp-toast-copy")?.addEventListener("click", () => {
    const code = otpToastCode.textContent;
    navigator.clipboard?.writeText(code).catch(() => { });
    const btn = document.getElementById("otp-toast-copy");
    btn.textContent = "Copied!";
    setTimeout(() => (btn.textContent = "Copy"), 1500);
  });

  document.getElementById("otp-toast-close")?.addEventListener("click", () => {
    otpToast.classList.remove("show");
  });

  function setAuthMessage(text, isError = true) {
    const el = document.getElementById("auth-msg");
    if (!el) return;
    el.textContent = text;
    el.className = `auth-msg ${isError ? "err" : "ok"}`;
    el.style.display = text ? "block" : "none";
  }

  // ==================== AUTH TABS (Login / Sign Up / Reset with OTP) ====================
  document.querySelectorAll(".auth-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tab = btn.dataset.authtab;
      document.querySelectorAll(".auth-tab-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".auth-pane").forEach((p) => p.classList.toggle("active", p.id === `auth-pane-${tab}`));
      setAuthMessage("");
    });
  });

  // Login Submit
  document.getElementById("btn-auth-login")?.addEventListener("click", async () => {
    try {
      const identifier = document.getElementById("login-id").value;
      const password = document.getElementById("login-pass").value;
      await accountSys.login({ identifier, password });
      setAuthMessage("");
      enterHub();
    } catch (err) {
      setAuthMessage(err.message, true);
    }
  });

  // Sign Up Send OTP (Cloud Backend)
  document.getElementById("btn-signup-otp")?.addEventListener("click", async () => {
    try {
      const email = document.getElementById("signup-email").value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email first.");
      setAuthMessage("Requesting 6-digit OTP from cloud backend...", false);
      await accountSys.requestOtp("signup", email);
      setAuthMessage("6-digit OTP sent! Check the OTP Inbox banner at top-right.", false);
    } catch (err) {
      setAuthMessage(err.message, true);
    }
  });

  // Sign Up Submit
  document.getElementById("btn-auth-signup")?.addEventListener("click", async () => {
    try {
      const username = document.getElementById("signup-user").value;
      const email = document.getElementById("signup-email").value;
      const password = document.getElementById("signup-pass").value;
      const otpCode = document.getElementById("signup-otp").value;
      setAuthMessage("Creating cloud account on website backend...", false);
      await accountSys.signUp({ username, email, password, otpCode });
      setAuthMessage("");
      enterHub();
    } catch (err) {
      setAuthMessage(err.message, true);
    }
  });

  // Forgot Password Send OTP (Cloud Backend)
  document.getElementById("btn-reset-otp")?.addEventListener("click", async () => {
    try {
      const identifier = document.getElementById("reset-id").value.trim();
      setAuthMessage("Requesting Reset OTP from cloud backend...", false);
      await accountSys.requestOtp("reset", identifier);
      setAuthMessage("Reset OTP generated! Check the OTP Inbox banner.", false);
    } catch (err) {
      setAuthMessage(err.message, true);
    }
  });

  // Forgot Password Submit
  document.getElementById("btn-auth-reset")?.addEventListener("click", async () => {
    try {
      const identifier = document.getElementById("reset-id").value;
      const otpCode = document.getElementById("reset-otp").value;
      const newPassword = document.getElementById("reset-newpass").value;
      await accountSys.resetPasswordWithOtp({ identifier, otpCode, newPassword });
      setAuthMessage("Password updated on cloud backend! You can now log in.", false);
      document.querySelector('.auth-tab-btn[data-authtab="login"]')?.click();
    } catch (err) {
      setAuthMessage(err.message, true);
    }
  });

  // Cloud Backend Connectivity Check + Auto-Session Restore
  const cloudStatusEl = document.getElementById("cloud-net-status");
  const cloudApiInput = document.getElementById("cloud-api-input");
  if (cloudApiInput) cloudApiInput.value = getCloudApiBase();

  async function verifyCloudOnline() {
    if (cloudStatusEl) {
      cloudStatusEl.className = "auth-msg ok";
      cloudStatusEl.textContent = `🔄 Connecting to ${getCloudApiBase()}...`;
    }
    try {
      const res = await accountSys.checkOnlineAndRestoreSession();
      if (cloudStatusEl) {
        cloudStatusEl.className = "auth-msg ok";
        cloudStatusEl.textContent = `🟢 ONLINE · Connected to ${getCloudApiBase()} (${res.storage})`;
      }
      if (res.restored && res.user) {
        enterHub();
      }
    } catch (err) {
      if (cloudStatusEl) {
        cloudStatusEl.className = "auth-msg err";
        cloudStatusEl.textContent = `🔴 OFFLINE — ${err.message}`;
      }
    }
  }

  document.getElementById("btn-cloud-retry")?.addEventListener("click", () => {
    if (cloudApiInput) setCloudApiBase(cloudApiInput.value);
    verifyCloudOnline();
  });

  // ==================== HUB NAVIGATION TABS ====================
  document.querySelectorAll(".hub-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.hubtab;
      document.querySelectorAll(".hub-tab").forEach((b) => b.classList.toggle("active", b === btn));
      document.querySelectorAll(".hub-panel").forEach((p) => p.classList.toggle("active", p.id === `hub-panel-${target}`));
      refreshHubData();
    });
  });

  document.getElementById("btn-hub-logout")?.addEventListener("click", () => {
    accountSys.logout();
    menuOverlay.classList.remove("visible");
    authOverlay.classList.add("visible");
  });

  // ==================== RENDER MODE CARDS, ELEMENTS & AGENTS ====================
  function renderModes() {
    const grid = document.getElementById("mode-cards-grid");
    if (!grid) return;
    const acc = accountSys.currentUser;
    grid.innerHTML = GAME_MODES.map((m) => {
      const best = acc?.modeBest?.[m.id] || 0;
      const active = selectedMode === m.id;
      return `
        <button type="button" class="mode-card ${active ? "active" : ""}" data-mode="${m.id}" style="--mode-col:${m.color}">
          <div class="mode-card-top">
            <span class="mode-icon">${m.icon}</span>
            <span class="mode-badge">${m.badge}</span>
          </div>
          <strong>${m.name}</strong>
          <p>${m.desc}</p>
          <small>Best Score: ${best.toLocaleString()}</small>
        </button>
      `;
    }).join("");

    grid.querySelectorAll(".mode-card").forEach((btn) => {
      btn.addEventListener("click", () => {
        selectedMode = btn.dataset.mode;
        onModeSelected?.(selectedMode);
        renderModes();
        renderModeOptions();
      });
    });
  }

  function renderModeOptions() {
    const box = document.getElementById("mode-specific-options");
    const acc = accountSys.currentUser;
    if (!box || !acc) return;

    if (selectedMode === "genshin") {
      box.innerHTML = `
        <div class="sub-selector-title">✨ SELECT GENSHIN ELEMENTAL RESONATOR (Press [E] Skill · [Q] Burst · Hold [Space] Wind Glider)</div>
        <div class="selector-chips">
          ${ELEMENTS.map(
            (el) => `
            <button type="button" class="sel-chip ${acc.selectedElement === el.id ? "active" : ""}" data-elem="${el.id}" style="--chip-col:${el.color}">
              ${el.icon} <b>${el.name}</b> <small>${el.skill}</small>
            </button>`,
          ).join("")}
        </div>
      `;
      box.querySelectorAll("[data-elem]").forEach((b) => {
        b.addEventListener("click", () => {
          accountSys.updatePreferences({ selectedElement: b.dataset.elem });
          renderModeOptions();
        });
      });
    } else if (selectedMode === "valorant") {
      box.innerHTML = `
        <div class="sub-selector-title">⚡ SELECT VALORANT AGENT (Press [Q] Flash · [E] Smoke · [X] Ult · [F] Plant Spike · [B] Buy)</div>
        <div class="selector-chips">
          ${VALORANT_AGENTS.map(
            (ag) => `
            <button type="button" class="sel-chip ${acc.selectedAgent === ag.id ? "active" : ""}" data-agent="${ag.id}" style="--chip-col:${ag.color}">
              ⚡ <b>${ag.name}</b> <small>${ag.role}</small>
            </button>`,
          ).join("")}
        </div>
      `;
      box.querySelectorAll("[data-agent]").forEach((b) => {
        b.addEventListener("click", () => {
          accountSys.updatePreferences({ selectedAgent: b.dataset.agent });
          renderModeOptions();
        });
      });
    } else if (selectedMode === "minecraft") {
      box.innerHTML = `
        <div class="sub-selector-title">⛏️ MINECRAFT VOXEL SANDBOX + SURVIVAL CONTROLS</div>
        <div class="mc-tip-bar">
          <span><b>5–0</b> Select Block (Grass, Stone, Wood, Brick, TNT, Glowstone)</span>
          <span><b>RMB</b> Place Block</span>
          <span><b>LMB</b> Shoot Mobs / Mine Voxels</span>
          <span><b>V</b> Toggle Creative Flight</span>
        </div>
      `;
    } else {
      box.innerHTML = "";
    }
  }

  // ==================== ARMORY, SKINS & CROSSHAIR STUDIO ====================
  function renderArmory() {
    const acc = accountSys.currentUser;
    const grid = document.getElementById("armory-skins-grid");
    if (!acc || !grid) return;

    grid.innerHTML = WEAPON_SKINS.map((s) => {
      const owned = acc.unlockedSkins.includes(s.id);
      const equipped = acc.equippedSkin === s.id;
      return `
        <div class="skin-card ${equipped ? "equipped" : ""}" style="--skin-col:${s.hex}">
          <div class="skin-swatch" style="background:linear-gradient(135deg, #111827, ${s.hex})"></div>
          <div class="skin-info">
            <span class="skin-rarity">${s.rarity}</span>
            <strong>${s.name}</strong>
          </div>
          <button type="button" class="skin-btn ${equipped ? "is-eq" : ""}" data-skin="${s.id}">
            ${equipped ? "✓ Equipped" : owned ? "Equip" : `Buy (${s.price} CR)`}
          </button>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-skin]").forEach((btn) => {
      btn.addEventListener("click", () => {
        try {
          const res = accountSys.buySkin(btn.dataset.skin);
          onSkinEquipped?.(res.skin);
          refreshHubData();
        } catch (err) {
          alert(err.message);
        }
      });
    });

    const chColor = document.getElementById("ch-color-picker");
    const chDot = document.getElementById("ch-dot-toggle");
    if (chColor) chColor.value = acc.crosshair?.color || "#00f0ff";
    if (chDot) chDot.checked = acc.crosshair?.dot !== false;
  }

  document.getElementById("ch-color-picker")?.addEventListener("input", (e) => {
    accountSys.updatePreferences({ crosshair: { color: e.target.value } });
    onCrosshairChanged?.(accountSys.currentUser.crosshair);
  });

  document.getElementById("ch-dot-toggle")?.addEventListener("change", (e) => {
    accountSys.updatePreferences({ crosshair: { dot: e.target.checked } });
    onCrosshairChanged?.(accountSys.currentUser.crosshair);
  });

  // ==================== GENSHIN WISH GACHA ====================
  document.getElementById("btn-wish-roll")?.addEventListener("click", () => {
    const out = document.getElementById("wish-result-box");
    try {
      const { drop, duplicateBonus, pity } = accountSys.rollGenshinWish();
      const stars = "★".repeat(drop.rarity);
      out.innerHTML = `
        <div class="wish-pull-card rarity-${drop.rarity}" style="border-color:${drop.color}">
          <span class="wish-stars" style="color:${drop.color}">${stars}</span>
          <strong>${drop.name}</strong>
          ${duplicateBonus ? `<small>Duplicate Converted: +${duplicateBonus} Credits!</small>` : `<small>Unlocked in your Armory / Profile!</small>`}
          <small>5★ Pity Counter: ${pity} / 10</small>
        </div>
      `;
      refreshHubData();
    } catch (err) {
      out.innerHTML = `<div class="wish-err">${err.message}</div>`;
    }
  });

  // ==================== MISSIONS ====================
  function renderMissions() {
    const acc = accountSys.currentUser;
    const list = document.getElementById("missions-list");
    if (!acc || !list) return;

    list.innerHTML = MISSION_DEFS.map((m) => {
      const prog = Math.min(m.target, accountSys.getMissionProgress(m));
      const done = prog >= m.target;
      const claimed = acc.claimedMissions.includes(m.id);
      const pct = Math.round((prog / m.target) * 100);
      return `
        <div class="mission-row ${claimed ? "claimed" : done ? "ready" : ""}">
          <div class="mission-main">
            <strong>${m.title}</strong>
            <p>${m.desc} (${prog}/${m.target})</p>
            <div class="mission-bar"><div style="width:${pct}%"></div></div>
          </div>
          <div class="mission-right">
            <span class="mission-reward">+${m.rewardCredits} CR · +${m.rewardPrimos} ✨</span>
            <button type="button" class="mission-claim-btn" data-claim="${m.id}" ${!done || claimed ? "disabled" : ""}>
              ${claimed ? "Claimed" : done ? "Claim!" : "In Progress"}
            </button>
          </div>
        </div>
      `;
    }).join("");

    list.querySelectorAll("[data-claim]").forEach((btn) => {
      btn.addEventListener("click", () => {
        try {
          accountSys.claimMission(btn.dataset.claim);
          refreshHubData();
        } catch { }
      });
    });
  }

  // ==================== LEADERBOARD ====================
  function renderLeaderboard() {
    const el = document.getElementById("leaderboard-list");
    if (!el) return;
    const rows = accountSys.getLeaderboard();
    el.innerHTML = rows
      .map((r, i) => {
        const tier = getRankForRp(r.rankPoints);
        const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `#${i + 1}`;
        return `
          <div class="lb-row ${r.isMe ? "me" : ""}">
            <span class="lb-pos">${medal}</span>
            <div class="lb-user">
              <strong>${r.username} ${r.isMe ? "(YOU)" : ""}</strong>
              <small>${r.title} · Lvl ${r.level}</small>
            </div>
            <span class="lb-tier" style="color:${tier.color}">${tier.icon} ${tier.name} (${r.rankPoints} RP)</span>
            <span class="lb-kills">${r.kills} Kills · Best ${r.bestScore.toLocaleString()}</span>
          </div>
        `;
      })
      .join("");
  }

  // ==================== PROFILE, MATCH HISTORY & CHANGE PASSWORD WITH OTP ====================
  function renderProfile() {
    const acc = accountSys.currentUser;
    if (!acc) return;
    const s = acc.stats;
    const kd = s.deaths > 0 ? (s.kills / s.deaths).toFixed(2) : s.kills.toFixed(2);
    const accPct = s.shotsFired > 0 ? Math.round((s.shotsHit / s.shotsFired) * 100) : 0;
    const tier = getRankForRp(acc.rankPoints);

    document.getElementById("prof-summary").innerHTML = `
      <div class="prof-stat"><span>RANK</span><strong style="color:${tier.color}">${tier.icon} ${tier.name}</strong></div>
      <div class="prof-stat"><span>KILLS / K/D</span><strong>${s.kills} (${kd})</strong></div>
      <div class="prof-stat"><span>HEADSHOTS</span><strong>${s.headshots}</strong></div>
      <div class="prof-stat"><span>ACCURACY</span><strong>${accPct}%</strong></div>
      <div class="prof-stat"><span>REACTIONS</span><strong>${s.reactionsTriggered || 0}</strong></div>
      <div class="prof-stat"><span>VOXELS</span><strong>${(s.blocksMined || 0) + (s.blocksPlaced || 0)}</strong></div>
    `;

    const hist = document.getElementById("prof-history");
    hist.innerHTML = acc.history.length
      ? acc.history
          .slice(0, 8)
          .map(
            (h) => `
          <div class="hist-row">
            <span class="hist-mode">${h.mode.toUpperCase()}</span>
            <strong>${h.won ? "🏆 WIN" : "⚔️ MATCH"} · ${h.score.toLocaleString()} pts</strong>
            <small>${h.kills}K / ${h.headshots}HS · +${h.creditsGain}CR · +${h.primosGain}✨</small>
          </div>`,
          )
          .join("")
      : `<div class="hist-empty">No matches recorded yet — deploy into any mode!</div>`;
  }

  document.getElementById("btn-chpass-otp")?.addEventListener("click", async () => {
    const msg = document.getElementById("chpass-msg");
    try {
      const acc = accountSys.currentUser;
      if (!acc) throw new Error("Sign in first to use password security.");
      await accountSys.requestOtp("changepass", acc.email);
      msg.textContent = "6-digit OTP sent! Check the OTP Inbox toast.";
      msg.className = "auth-msg ok";
      msg.style.display = "block";
    } catch (err) {
      msg.textContent = err.message;
      msg.className = "auth-msg err";
      msg.style.display = "block";
    }
  });

  document.getElementById("btn-chpass-save")?.addEventListener("click", async () => {
    const msg = document.getElementById("chpass-msg");
    try {
      await accountSys.changePassword({
        currentPassword: document.getElementById("chpass-cur").value,
        newPassword: document.getElementById("chpass-new").value,
        otpCode: document.getElementById("chpass-otp").value,
      });
      document.getElementById("chpass-cur").value = "";
      document.getElementById("chpass-new").value = "";
      document.getElementById("chpass-otp").value = "";
      msg.textContent = "✅ Password changed & SHA-256 hash updated!";
      msg.className = "auth-msg ok";
      msg.style.display = "block";
    } catch (err) {
      msg.textContent = err.message;
      msg.className = "auth-msg err";
      msg.style.display = "block";
    }
  });

  document.getElementById("btn-export-save")?.addEventListener("click", () => {
    const json = accountSys.exportCurrentProfileJson();
    if (!json) return;
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shadow-protocol-${accountSys.currentUser.username}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  document.getElementById("input-import-save")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      accountSys.importProfileStatsJson(text);
      refreshHubData();
      alert("✅ Save profile data imported & merged!");
    } catch (err) {
      alert(`❌ Import failed: ${err.message}`);
    }
  });

  // ==================== SYNC TOP PROFILE BAR & ENTER HUB ====================
  function refreshHubData() {
    const acc = accountSys.currentUser;
    if (!acc) return;
    const tier = getRankForRp(acc.rankPoints);
    document.getElementById("hub-user-name").textContent = `${acc.avatarEmoji || "⚡"} ${acc.username}`;
    document.getElementById("hub-user-rank").textContent = `${tier.icon} ${tier.name} · LVL ${acc.level}`;
    document.getElementById("hub-user-rank").style.color = tier.color;
    const bpEl = document.getElementById("hub-bp");
    if (bpEl) bpEl.textContent = `🎟️ BP T${acc.battlePassTier || 1}/30`;
    document.getElementById("hub-credits").textContent = `${acc.credits.toLocaleString()} CR`;
    document.getElementById("hub-primos").textContent = `${acc.primogems.toLocaleString()} ✨`;
    const wishPityEl = document.getElementById("wish-pity-text");
    if (wishPityEl) wishPityEl.textContent = `5★ Guaranteed Pity: ${acc.wishPity || 0} / 10 · Balance: ${acc.primogems} ✨`;

    const skinObj = WEAPON_SKINS.find((s) => s.id === acc.equippedSkin) || WEAPON_SKINS[0];
    onSkinEquipped?.(skinObj);
    onCrosshairChanged?.(acc.crosshair);

    renderModes();
    renderModeOptions();
    renderArmory();
    renderMissions();
    renderLeaderboard();
    renderProfile();
  }

  function enterHub() {
    authOverlay.classList.remove("visible");
    menuOverlay.classList.add("visible");
    refreshHubData();
  }

  document.getElementById("btn-deploy")?.addEventListener("click", async () => {
    if (playType === "multi") {
      try {
        setMpStatus("Connecting to Multiplayer Server...", "");
        await onMultiplayerAction?.({
          op: "create",
          url: mpUrlInput?.value.trim(),
          mode: selectedMode,
          fillBots: Boolean(document.getElementById("mp-fill-bots")?.checked),
        });
      } catch (err) {
        setMpStatus(err.message, "err");
      }
    } else {
      onDeploy?.(selectedMode);
    }
  });

  // Always verify online connectivity + restore cloud session on startup
  authOverlay.classList.add("visible");
  menuOverlay.classList.remove("visible");
  verifyCloudOnline();

  return {
    getSelectedMode: () => selectedMode,
    refreshHubData,
    openHub: () => enterHub(),
  };
}
