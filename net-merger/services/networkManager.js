// Network Interface Discovery, Live Latency + Jitter Monitor, Speed Tester,
// Activity Presets (Surfing / Gaming / Max Speed / Failover) & Windows Route Metric Optimizer.

const os = require("os");
const net = require("net");
const https = require("https");
const { execFile, execFileSync, spawn } = require("child_process");

const VIRTUAL_IGNORE = /vethernet|vmware|virtualbox|vbox|hyper-v|wsl|loopback|tailscale|zerotier|wireguard|nordlynx|tap-|tun|docker|hamachi|bluetooth device.*personal area/i;

function classifyAdapter(name) {
  const n = name.toLowerCase();
  if (/wi-?fi|wlan|wireless|802\.11/.test(n)) return { kind: "wifi", icon: "📶", label: "Wi-Fi" };
  if (/rndis|usb|tether|android|iphone|apple mobile|remote ndis|mobile/.test(n)) return { kind: "tether", icon: "📱", label: "USB Tethering" };
  if (/ethernet|eth\d|lan|realtek|intel.*connection|gigabit/.test(n)) return { kind: "ethernet", icon: "🔌", label: "Ethernet" };
  if (/cellular|wwan|lte|5g|4g/.test(n)) return { kind: "cellular", icon: "📡", label: "Cellular" };
  return { kind: "other", icon: "🌐", label: "Network" };
}

function isUsableIPv4(addr) {
  if (!addr || addr.family !== "IPv4" || addr.internal) return false;
  if (addr.address.startsWith("169.254.") || addr.address.startsWith("127.")) return false;
  return true;
}

function probeOnce(localAddress, timeoutMs = 2400) {
  return new Promise((resolve) => {
    const start = Date.now();
    const sock = net.connect({ host: "1.1.1.1", port: 443, localAddress });
    let done = false;
    const finish = (online) => {
      if (done) return;
      done = true;
      sock.destroy();
      resolve(online ? Math.max(1, Date.now() - start) : null);
    };
    sock.setTimeout(timeoutMs);
    sock.once("connect", () => finish(true));
    sock.once("timeout", () => finish(false));
    sock.once("error", () => finish(false));
  });
}

// Measure both latency & jitter (2 quick probes when online)
async function probeInterfaceHealth(localAddress) {
  const t1 = await probeOnce(localAddress, 2400);
  if (t1 === null) return { online: false, latencyMs: null, jitterMs: null };
  const t2 = await probeOnce(localAddress, 2200);
  if (t2 === null) return { online: true, latencyMs: t1, jitterMs: 0 };
  return {
    online: true,
    latencyMs: Math.round((t1 + t2) / 2),
    jitterMs: Math.abs(t2 - t1),
  };
}

// Quick 1.5MB Cloudflare edge download test strictly through one adapter's localAddress
function speedTestInterface(localAddress, bytesToFetch = 1500000) {
  return new Promise((resolve) => {
    const start = Date.now();
    let received = 0;
    const req = https.request(
      {
        hostname: "speed.cloudflare.com",
        port: 443,
        path: `/__down?bytes=${bytesToFetch}`,
        method: "GET",
        localAddress,
        headers: { "User-Agent": "NetMergePro/2.0" },
      },
      (res) => {
        res.on("data", (chunk) => {
          received += chunk.length;
        });
        res.once("end", () => {
          const sec = Math.max(0.1, (Date.now() - start) / 1000);
          const mbps = Number(((received * 8) / sec / 1e6).toFixed(2));
          resolve({ ok: received > 0, mbps, bytes: received, elapsedSec: Number(sec.toFixed(2)) });
        });
        res.once("error", () => resolve({ ok: false, mbps: 0 }));
      },
    );
    req.setTimeout(10000, () => {
      req.destroy();
      resolve({ ok: false, mbps: 0 });
    });
    req.once("error", () => resolve({ ok: false, mbps: 0 }));
    req.end();
  });
}

// Domains that benefit from spreading across multiple networks even in Surfing mode
const MULTI_WAN_MEDIA_RE = /(googlevideo\.com|ytimg\.com|cdninstagram\.com|fbcdn\.net|akamaized\.net|cloudfront\.net|fastly\.net|steamcontent\.com|steamstatic\.com|epicgames\.com|nflxvideo\.net|ttvnw\.net|r2\.cloudflarestorage\.com)/i;

function extractRootDomain(host) {
  const clean = String(host || "").toLowerCase().split(":")[0];
  const parts = clean.split(".").filter(Boolean);
  if (parts.length <= 2) return clean;
  return parts.slice(-2).join(".");
}

class NetworkManager {
  constructor() {
    this.interfaces = new Map();
    this.preset = "surfing"; // surfing | gaming | speed | failover
    this.strategy = "weighted"; // weighted | least | fastest | failover
    this.stickyDomains = true; // Keeps logins stable while surfing!
    this.domainPinCache = new Map(); // rootDomain -> { ip, ts }
    this.customRules = []; // [{ pattern, ip }]
    this.rrIndex = 0;
    this.includeVirtual = false;
  }

  applyPreset(presetName) {
    if (presetName === "gaming") {
      this.preset = "gaming";
      this.strategy = "fastest";
      this.stickyDomains = true;
    } else if (presetName === "speed") {
      this.preset = "speed";
      this.strategy = "weighted";
      this.stickyDomains = false;
    } else if (presetName === "failover") {
      this.preset = "failover";
      this.strategy = "failover";
      this.stickyDomains = true;
    } else {
      // Surfing & Streaming default: stable logins + multi-WAN CDNs/streams!
      this.preset = "surfing";
      this.strategy = "weighted";
      this.stickyDomains = true;
    }
    return { preset: this.preset, strategy: this.strategy, stickyDomains: this.stickyDomains };
  }

  async refreshInterfaces() {
    const raw = os.networkInterfaces();
    const currentIps = new Set();

    for (const [name, addrs] of Object.entries(raw)) {
      if (!this.includeVirtual && VIRTUAL_IGNORE.test(name)) continue;
      for (const addr of addrs || []) {
        if (!isUsableIPv4(addr)) continue;
        const ip = addr.address;
        currentIps.add(ip);
        if (!this.interfaces.has(ip)) {
          const meta = classifyAdapter(name);
          this.interfaces.set(ip, {
            id: ip,
            name,
            ip,
            netmask: addr.netmask,
            mac: addr.mac,
            kind: meta.kind,
            icon: meta.icon,
            kindLabel: meta.label,
            enabled: true,
            weight: meta.kind === "ethernet" ? 3 : meta.kind === "wifi" ? 2 : 2,
            online: false,
            latencyMs: null,
            jitterMs: null,
            speedMbps: null,
            activeConns: 0,
            totalConns: 0,
            bytesDown: 0,
            bytesUp: 0,
            lastChecked: 0,
            errors: 0,
          });
        } else {
          this.interfaces.get(ip).name = name;
        }
      }
    }

    for (const ip of Array.from(this.interfaces.keys())) {
      if (!currentIps.has(ip)) this.interfaces.delete(ip);
    }

    await Promise.all(
      Array.from(this.interfaces.values()).map(async (iface) => {
        const res = await probeInterfaceHealth(iface.ip);
        iface.online = res.online;
        iface.latencyMs = res.latencyMs;
        iface.jitterMs = res.jitterMs;
        iface.lastChecked = Date.now();
      }),
    );

    return this.getList();
  }

  async runSpeedTestAll() {
    const list = this.getList().filter((i) => i.online);
    const results = [];
    for (const iface of list) {
      const r = await speedTestInterface(iface.ip);
      if (r.ok) {
        iface.speedMbps = r.mbps;
        // Auto-tune weight proportionally to measured Mbps!
        iface.weight = r.mbps >= 80 ? 5 : r.mbps >= 40 ? 4 : r.mbps >= 20 ? 3 : r.mbps >= 8 ? 2 : 1;
      }
      results.push({ ip: iface.ip, name: iface.name, ...r });
    }
    return results;
  }

  getList() {
    return Array.from(this.interfaces.values()).sort((a, b) => {
      if (a.online !== b.online) return Number(b.online) - Number(a.online);
      const scoreA = (a.latencyMs || 9999) + (a.jitterMs || 0) * 1.5;
      const scoreB = (b.latencyMs || 9999) + (b.jitterMs || 0) * 1.5;
      return scoreA - scoreB;
    });
  }

  getActivePool(excludeIp = null) {
    const all = this.getList().filter((i) => i.enabled && i.online && i.ip !== excludeIp);
    if (all.length > 0) return all;
    return this.getList().filter((i) => i.enabled && i.ip !== excludeIp);
  }

  pickInterface(excludeIp = null, targetHost = "") {
    const pool = this.getActivePool(excludeIp);
    if (pool.length === 0) return null;
    if (pool.length === 1) return pool[0];

    const hostLower = String(targetHost || "").toLowerCase();

    // 1. Check explicit user custom domain rules (e.g., "youtube.com" -> specific adapter)
    if (hostLower && this.customRules.length > 0) {
      for (const rule of this.customRules) {
        if (hostLower.includes(rule.pattern.toLowerCase())) {
          const match = pool.find((p) => p.ip === rule.ip);
          if (match) return match;
        }
      }
    }

    // 2. Gaming / Fastest / Failover: pick lowest (latency + 1.5 * jitter) adapter
    if (this.strategy === "fastest" || this.strategy === "failover") {
      return [...pool].sort(
        (a, b) =>
          (a.latencyMs || 9999) + (a.jitterMs || 0) * 1.5 -
          ((b.latencyMs || 9999) + (b.jitterMs || 0) * 1.5),
      )[0];
    }

    // 3. Surfing Mode: Keep logged-in sites sticky to 1 adapter while spreading CDN/media domains across ALL adapters!
    if (this.stickyDomains && hostLower && !MULTI_WAN_MEDIA_RE.test(hostLower)) {
      const root = extractRootDomain(hostLower);
      const cached = this.domainPinCache.get(root);
      if (cached && Date.now() - cached.ts < 10 * 60 * 1000) {
        const pinned = pool.find((p) => p.ip === cached.ip);
        if (pinned) return pinned;
      }
      const chosen = this._pickBalanced(pool);
      this.domainPinCache.set(root, { ip: chosen.ip, ts: Date.now() });
      if (this.domainPinCache.size > 500) {
        const firstKey = this.domainPinCache.keys().next().value;
        this.domainPinCache.delete(firstKey);
      }
      return chosen;
    }

    return this._pickBalanced(pool);
  }

  _pickBalanced(pool) {
    if (this.strategy === "least") {
      return [...pool].sort(
        (a, b) => a.activeConns / Math.max(1, a.weight) - b.activeConns / Math.max(1, b.weight),
      )[0];
    }

    const expanded = [];
    for (const iface of pool) {
      const w = Math.max(1, Math.min(5, Math.round(iface.weight || 1)));
      for (let k = 0; k < w; k++) expanded.push(iface);
    }
    const chosen = expanded[this.rrIndex % expanded.length];
    this.rrIndex = (this.rrIndex + 1) % 1000000;
    return chosen;
  }

  updateConfig(ip, patch = {}) {
    const iface = this.interfaces.get(ip);
    if (!iface) return null;
    if (typeof patch.enabled === "boolean") iface.enabled = patch.enabled;
    if (patch.weight !== undefined) iface.weight = Math.max(1, Math.min(5, Number(patch.weight) || 1));
    return iface;
  }

  setStrategy(strategy) {
    if (["weighted", "least", "fastest", "failover"].includes(strategy)) {
      this.strategy = strategy;
    }
    return this.strategy;
  }

  addRule(pattern, ip) {
    const clean = String(pattern || "").trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0];
    if (!clean || !this.interfaces.has(ip)) return null;
    this.customRules = this.customRules.filter((r) => r.pattern !== clean);
    const rule = { id: `r_${Date.now()}`, pattern: clean, ip };
    this.customRules.push(rule);
    return rule;
  }

  deleteRule(id) {
    this.customRules = this.customRules.filter((r) => r.id !== id);
  }
}

// ============================================================
// WINDOWS SYSTEM PROXY & GAMING INTERFACE METRIC OPTIMIZER
// ============================================================
function runCmd(bin, args) {
  return new Promise((resolve, reject) => {
    execFile(bin, args, { windowsHide: true }, (err, stdout, stderr) => {
      if (err) return reject(new Error(stderr || stdout || err.message));
      resolve(stdout || "");
    });
  });
}

const REG_KEY = "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Internet Settings";

// Uses Windows PAC AutoConfigURL ("PROXY 127.0.0.1:8080; DIRECT") instead of hard ProxyEnable=1!
// Why: If NetMerge is closed via the X button or crashes, Windows/Chrome automatically falls back to DIRECT!
async function setWindowsSystemProxy(enable, pacUrl = "http://127.0.0.1:8090/proxy.pac") {
  if (process.platform !== "win32") {
    throw new Error("Windows System Proxy toggle is only available on Windows.");
  }
  // Always ensure hard-blocking ProxyEnable stays 0 so internet can NEVER get stuck offline!
  await runCmd("reg.exe", ["add", REG_KEY, "/v", "ProxyEnable", "/t", "REG_DWORD", "/d", "0", "/f"]);

  if (enable) {
    await runCmd("reg.exe", ["add", REG_KEY, "/v", "AutoConfigURL", "/t", "REG_SZ", "/d", pacUrl, "/f"]);
    spawnExitWatchdog(process.pid);
  } else {
    try {
      await runCmd("reg.exe", ["delete", REG_KEY, "/v", "AutoConfigURL", "/f"]);
    } catch {}
  }
  return { enabled: Boolean(enable), server: enable ? pacUrl : "" };
}

function setWindowsSystemProxySync(enable) {
  if (process.platform !== "win32") return;
  try {
    execFileSync("reg.exe", ["add", REG_KEY, "/v", "ProxyEnable", "/t", "REG_DWORD", "/d", "0", "/f"], {
      windowsHide: true,
      stdio: "ignore",
    });
  } catch {}
  if (!enable) {
    try {
      execFileSync("reg.exe", ["delete", REG_KEY, "/v", "AutoConfigURL", "/f"], {
        windowsHide: true,
        stdio: "ignore",
      });
    } catch {}
  }
}

// Detached lightweight watchdog: waits for node.exe PID to exit (even if user clicks X!),
// then cleanly deletes AutoConfigURL & resets ProxyEnable=0.
let watchdogSpawned = false;
function spawnExitWatchdog(pid) {
  if (process.platform !== "win32" || watchdogSpawned) return;
  watchdogSpawned = true;
  const psScript = `try { Wait-Process -Id ${Number(pid)} -ErrorAction SilentlyContinue } catch {}; reg.exe add "${REG_KEY}" /v ProxyEnable /t REG_DWORD /d 0 /f | Out-Null; reg.exe delete "${REG_KEY}" /v AutoConfigURL /f 2>$null | Out-Null`;
  try {
    const child = spawn("powershell.exe", ["-NoProfile", "-WindowStyle", "Hidden", "-Command", psScript], {
      detached: true,
      stdio: "ignore",
      windowsHide: true,
    });
    child.unref();
  } catch {}
}

async function getWindowsSystemProxyStatus() {
  if (process.platform !== "win32") return { enabled: false, server: "" };
  try {
    let pacUrl = "";
    try {
      const pOut = await runCmd("reg.exe", ["query", REG_KEY, "/v", "AutoConfigURL"]);
      const m = pOut.match(/AutoConfigURL\s+REG_SZ\s+(.+)/);
      if (m) pacUrl = m[1].trim();
    } catch {}
    if (pacUrl.includes("127.0.0.1")) {
      return { enabled: true, server: pacUrl, mode: "PAC Auto-Fallback" };
    }

    const out = await runCmd("reg.exe", ["query", REG_KEY, "/v", "ProxyEnable"]);
    const enabled = /0x1\b/.test(out);
    let server = "";
    try {
      const sOut = await runCmd("reg.exe", ["query", REG_KEY, "/v", "ProxyServer"]);
      const m = sOut.match(/ProxyServer\s+REG_SZ\s+(.+)/);
      if (m) server = m[1].trim();
    } catch {}
    return { enabled, server, mode: enabled ? "Manual" : "OFF" };
  } catch {
    return { enabled: false, server: "", mode: "OFF" };
  }
}

// Optimizes Windows OS routing table metric so non-proxy games (Genshin, Valorant, CS2, Discord Voice)
// automatically route over the lowest-ping adapter! (Requires Administrator terminal)
async function optimizeWindowsGamingRoute(interfaces, resetAuto = false) {
  if (process.platform !== "win32") {
    throw new Error("Windows Route Optimizer is only supported on Windows.");
  }
  const online = interfaces.filter((i) => i.online && i.enabled);
  if (online.length === 0) throw new Error("No online interfaces to optimize.");

  const sorted = [...online].sort(
    (a, b) =>
      (a.latencyMs || 9999) + (a.jitterMs || 0) * 1.5 -
      ((b.latencyMs || 9999) + (b.jitterMs || 0) * 1.5),
  );

  const applied = [];
  for (let idx = 0; idx < sorted.length; idx++) {
    const iface = sorted[idx];
    const metricArg = resetAuto ? "metric=auto" : `metric=${idx === 0 ? 5 : 40 + idx * 15}`;
    try {
      await runCmd("netsh.exe", [
        "interface",
        "ipv4",
        "set",
        "interface",
        iface.name,
        metricArg,
      ]);
      applied.push({ name: iface.name, ip: iface.ip, latencyMs: iface.latencyMs, metric: metricArg });
    } catch (err) {
      throw new Error(
        `Administrator permission required to change Windows routing priority. Right-click start-netmerge.bat -> Run as administrator. (${err.message.trim()})`,
      );
    }
  }
  return {
    primary: sorted[0].name,
    primaryLatency: sorted[0].latencyMs,
    applied,
    resetAuto,
  };
}

module.exports = {
  NetworkManager,
  setWindowsSystemProxy,
  setWindowsSystemProxySync,
  getWindowsSystemProxyStatus,
  optimizeWindowsGamingRoute,
};
