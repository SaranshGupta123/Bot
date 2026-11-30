// NetMerge Pro — Zero-Dependency Multi-WAN Network Merger for Windows Laptops
// Combines Wi-Fi + Ethernet + USB Tethering + Mobile Hotspots into 1 unified proxy & parallel downloader.

const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");
const {
  NetworkManager,
  setWindowsSystemProxy,
  setWindowsSystemProxySync,
  getWindowsSystemProxyStatus,
  optimizeWindowsGamingRoute,
} = require("./services/networkManager");
const { createHttpProxy, createSocks5Proxy } = require("./services/multiWanProxy");
const { TurboDownloadManager } = require("./services/turboDownloader");

const DASHBOARD_PORT = Number(process.env.DASHBOARD_PORT || 8090);
const HTTP_PROXY_PORT = Number(process.env.HTTP_PROXY_PORT || 8080);
const SOCKS_PROXY_PORT = Number(process.env.SOCKS_PROXY_PORT || 1080);
const PUBLIC_DIR = path.join(__dirname, "public");
const DOWNLOADS_DIR = path.join(__dirname, "downloads");

const netMgr = new NetworkManager();
const downloader = new TurboDownloadManager(netMgr, DOWNLOADS_DIR);
let enabledSystemProxyHere = false;

// Start Unified HTTP/HTTPS (:8080) & SOCKS5 (:1080) Multi-WAN Proxies
const httpProxy = createHttpProxy(netMgr, HTTP_PROXY_PORT);
const socksProxy = createSocks5Proxy(netMgr, SOCKS_PROXY_PORT);

// Periodically refresh & health-check all laptop interfaces (hot-plug USB tethering / Ethernet automatically!)
netMgr.refreshInterfaces();
const healthInterval = setInterval(() => {
  netMgr.refreshInterfaces().catch(() => {});
}, 12000);

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 2 * 1024 * 1024) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(data));
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
};

// Live Control Dashboard & REST API (:8090)
const dashServer = http.createServer(async (req, res) => {
  const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${DASHBOARD_PORT}`);
  const pathname = reqUrl.pathname;

  try {
    if (pathname === "/api/state" && req.method === "GET") {
      const sysProxy = await getWindowsSystemProxyStatus();
      return sendJson(res, 200, {
        ok: true,
        ports: { dashboard: DASHBOARD_PORT, httpProxy: HTTP_PROXY_PORT, socksProxy: SOCKS_PROXY_PORT },
        preset: netMgr.preset,
        strategy: netMgr.strategy,
        stickyDomains: netMgr.stickyDomains,
        includeVirtual: netMgr.includeVirtual,
        systemProxy: sysProxy,
        interfaces: netMgr.getList(),
        customRules: netMgr.customRules,
        downloads: downloader.getJobs(),
        downloadsDir: DOWNLOADS_DIR,
      });
    }

    if (pathname === "/api/preset" && req.method === "POST") {
      const body = await readJsonBody(req);
      const applied = netMgr.applyPreset(body.preset);
      return sendJson(res, 200, { ok: true, ...applied });
    }

    if (pathname === "/api/speedtest" && req.method === "POST") {
      const results = await netMgr.runSpeedTestAll();
      return sendJson(res, 200, { ok: true, results, interfaces: netMgr.getList() });
    }

    if (pathname === "/api/gaming-route" && req.method === "POST") {
      const body = await readJsonBody(req);
      const resOpt = await optimizeWindowsGamingRoute(netMgr.getList(), Boolean(body.resetAuto));
      return sendJson(res, 200, { ok: true, ...resOpt });
    }

    if (pathname === "/api/rules" && req.method === "POST") {
      const body = await readJsonBody(req);
      const rule = netMgr.addRule(body.pattern, body.ip);
      return sendJson(res, rule ? 200 : 400, { ok: Boolean(rule), rule, customRules: netMgr.customRules });
    }

    if (pathname.startsWith("/api/rules/") && req.method === "DELETE") {
      const id = pathname.slice("/api/rules/".length);
      netMgr.deleteRule(id);
      return sendJson(res, 200, { ok: true, customRules: netMgr.customRules });
    }

    if (pathname === "/api/refresh" && req.method === "POST") {
      const list = await netMgr.refreshInterfaces();
      return sendJson(res, 200, { ok: true, interfaces: list });
    }

    if (pathname === "/api/interface" && req.method === "POST") {
      const body = await readJsonBody(req);
      const updated = netMgr.updateConfig(body.ip, body);
      return sendJson(res, updated ? 200 : 404, { ok: Boolean(updated), iface: updated });
    }

    if (pathname === "/api/strategy" && req.method === "POST") {
      const body = await readJsonBody(req);
      if (typeof body.includeVirtual === "boolean") {
        netMgr.includeVirtual = body.includeVirtual;
        await netMgr.refreshInterfaces();
      }
      const strat = netMgr.setStrategy(body.strategy);
      return sendJson(res, 200, { ok: true, strategy: strat });
    }

    // Serve PAC Auto-Fallback Script (automatically falls back to DIRECT if NetMerge closes!)
    if (pathname === "/proxy.pac" && req.method === "GET") {
      const pacBody = `function FindProxyForURL(url, host) {
  if (
    isPlainHostName(host) ||
    shExpMatch(host, "localhost") ||
    shExpMatch(host, "127.*") ||
    shExpMatch(host, "10.*") ||
    shExpMatch(host, "192.168.*")
  ) {
    return "DIRECT";
  }
  return "PROXY 127.0.0.1:${HTTP_PROXY_PORT}; DIRECT";
}
`;
      res.writeHead(200, {
        "Content-Type": "application/x-ns-proxy-autoconfig; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(pacBody);
      return;
    }

    if (pathname === "/api/system-proxy" && req.method === "POST") {
      const body = await readJsonBody(req);
      const enable = Boolean(body.enable);
      const result = await setWindowsSystemProxy(
        enable,
        `http://127.0.0.1:${DASHBOARD_PORT}/proxy.pac`,
      );
      enabledSystemProxyHere = enable;
      return sendJson(res, 200, { ok: true, systemProxy: result });
    }

    if (pathname === "/api/download" && req.method === "POST") {
      const body = await readJsonBody(req);
      if (!body.url || !/^https?:\/\//i.test(body.url)) {
        return sendJson(res, 400, { ok: false, error: "Enter a valid http:// or https:// direct file URL." });
      }
      const job = await downloader.startDownload(body.url.trim(), Number(body.streamsPerInterface) || 2);
      return sendJson(res, 200, { ok: true, job });
    }

    // Serve Dashboard Static Files
    const fileRel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    const safeFile = path.resolve(PUBLIC_DIR, fileRel);
    if (safeFile.startsWith(PUBLIC_DIR) && fs.existsSync(safeFile) && fs.statSync(safeFile).isFile()) {
      const ext = path.extname(safeFile).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(safeFile).pipe(res);
      return;
    }

    res.writeHead(404);
    res.end("Not Found");
  } catch (err) {
    sendJson(res, 500, { ok: false, error: err.message || "Internal error" });
  }
});

dashServer.listen(DASHBOARD_PORT, "127.0.0.1", () => {
  console.log(`\n=============================================================`);
  console.log(`  NETMERGE PRO — MULTI-WAN NETWORK MERGER (ZERO DEPENDENCIES)`);
  console.log(`=============================================================`);
  console.log(`  Live Dashboard     : http://localhost:${DASHBOARD_PORT}`);
  console.log(`  HTTP/HTTPS Proxy   : 127.0.0.1:${HTTP_PROXY_PORT}`);
  console.log(`  SOCKS5 Proxy       : 127.0.0.1:${SOCKS_PROXY_PORT}`);
  console.log(`  Downloads Folder   : ${DOWNLOADS_DIR}`);
  console.log(`  Press Ctrl+C to stop (auto-restores Windows System Proxy).\n`);
});

function shutdown() {
  clearInterval(healthInterval);
  if (enabledSystemProxyHere) {
    setWindowsSystemProxySync(false);
    console.log("\n[NetMerge] Restored Windows System Proxy to normal.");
  }
  httpProxy.close();
  socksProxy.close();
  dashServer.close();
  process.exit(0);
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
process.on("SIGBREAK", shutdown);
process.on("SIGHUP", shutdown);
process.on("exit", () => {
  if (enabledSystemProxyHere) setWindowsSystemProxySync(false);
});
