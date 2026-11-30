// TRUE Combined-Speed Multi-WAN Parallel Range Downloader
// Splits a single file download across ALL active laptop interfaces (Wi-Fi + Ethernet + USB Tethering)
// simultaneously using HTTP Range chunks bound to each interface's localAddress!

const fs = require("fs");
const path = require("path");
const http = require("http");
const https = require("https");
const { URL } = require("url");

function sanitizeFile(name) {
  return String(name || "download.bin")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, "_")
    .slice(0, 90) || "download.bin";
}

function requestWithRedirects(rawUrl, opts, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    const parsed = new URL(rawUrl);
    const mod = parsed.protocol === "https:" ? https : http;
    const req = mod.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === "https:" ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: opts.method || "GET",
        headers: {
          "User-Agent": "NetMergePro/1.0",
          ...(opts.headers || {}),
        },
        localAddress: opts.localAddress || undefined,
      },
      (res) => {
        if (
          res.statusCode >= 300 &&
          res.statusCode < 400 &&
          res.headers.location &&
          maxRedirects > 0
        ) {
          res.resume();
          const nextUrl = new URL(res.headers.location, rawUrl).toString();
          requestWithRedirects(nextUrl, opts, maxRedirects - 1).then(resolve, reject);
          return;
        }
        resolve({ res, finalUrl: rawUrl });
      },
    );
    req.setTimeout(20000, () => req.destroy(new Error("Connection timed out")));
    req.once("error", reject);
    req.end();
  });
}

class TurboDownloadManager {
  constructor(netMgr, downloadDir) {
    this.netMgr = netMgr;
    this.downloadDir = downloadDir;
    fs.mkdirSync(downloadDir, { recursive: true });
    this.jobs = new Map();
  }

  getJobs() {
    return Array.from(this.jobs.values()).sort((a, b) => b.startedAt - a.startedAt);
  }

  async startDownload(rawUrl, streamsPerInterface = 2) {
    const pool = this.netMgr.getActivePool();
    if (pool.length === 0) throw new Error("No active online network interfaces found.");

    // Probe file metadata & Range support
    const { res: probeRes, finalUrl } = await requestWithRedirects(rawUrl, {
      method: "HEAD",
      localAddress: pool[0].ip,
    });
    probeRes.resume();

    let totalBytes = Number(probeRes.headers["content-length"] || 0);
    const acceptRanges = String(probeRes.headers["accept-ranges"] || "").toLowerCase() === "bytes";
    const dispMatch = String(probeRes.headers["content-disposition"] || "").match(/filename="?([^";]+)"?/i);
    const urlPathName = path.basename(new URL(finalUrl).pathname || "") || "merged_download.bin";
    const filename = sanitizeFile(dispMatch ? dispMatch[1] : urlPathName);
    const destPath = path.join(this.downloadDir, `${Date.now()}_${filename}`);

    const id = `dl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const job = {
      id,
      url: finalUrl,
      filename,
      destPath,
      totalBytes,
      downloadedBytes: 0,
      speedBytesPerSec: 0,
      status: "running", // running | done | error
      error: "",
      startedAt: Date.now(),
      finishedAt: null,
      chunkCount: 1,
      perInterface: {},
    };
    for (const iface of pool) {
      job.perInterface[iface.ip] = {
        name: iface.name,
        icon: iface.icon,
        ip: iface.ip,
        bytes: 0,
      };
    }
    this.jobs.set(id, job);

    // Run download asynchronously so API returns job ID immediately
    this._executeJob(job, pool, acceptRanges, streamsPerInterface).catch((err) => {
      job.status = "error";
      job.error = err.message || "Download failed";
    });

    return job;
  }

  async _executeJob(job, pool, acceptRanges, streamsPerInterface) {
    const canSplit = acceptRanges && job.totalBytes >= 512 * 1024; // Split files >= 512KB
    const totalChunks = canSplit
      ? Math.min(12, Math.max(pool.length, pool.length * Math.max(1, Math.min(4, streamsPerInterface))))
      : 1;
    job.chunkCount = totalChunks;

    let lastSampleTime = Date.now();
    let lastSampleBytes = 0;
    const speedTimer = setInterval(() => {
      const now = Date.now();
      const dt = Math.max(0.2, (now - lastSampleTime) / 1000);
      job.speedBytesPerSec = Math.round((job.downloadedBytes - lastSampleBytes) / dt);
      lastSampleTime = now;
      lastSampleBytes = job.downloadedBytes;
    }, 600);

    try {
      if (!canSplit) {
        const iface = pool[0];
        const { res } = await requestWithRedirects(job.url, { localAddress: iface.ip });
        if (res.headers["content-length"] && !job.totalBytes) {
          job.totalBytes = Number(res.headers["content-length"]);
        }
        const ws = fs.createWriteStream(job.destPath);
        await new Promise((resolve, reject) => {
          res.on("data", (chunk) => {
            job.downloadedBytes += chunk.length;
            job.perInterface[iface.ip].bytes += chunk.length;
            iface.bytesDown += chunk.length;
          });
          res.pipe(ws);
          ws.once("finish", resolve);
          ws.once("error", reject);
          res.once("error", reject);
        });
      } else {
        // Pre-open file descriptor for parallel offset writes (combines ALL networks simultaneously!)
        const fd = fs.openSync(job.destPath, "w");
        const chunkSize = Math.ceil(job.totalBytes / totalChunks);

        const downloadChunk = async (chunkIdx) => {
          const start = chunkIdx * chunkSize;
          const end = Math.min(job.totalBytes - 1, start + chunkSize - 1);
          if (start > end) return;

          // Distribute chunks round-robin across ALL active interfaces (Wi-Fi, Ethernet, USB Tethering...)
          let iface = pool[chunkIdx % pool.length];
          let writePos = start;

          const runOnIface = async (targetIface) => {
            const { res } = await requestWithRedirects(job.url, {
              localAddress: targetIface.ip,
              headers: { Range: `bytes=${writePos}-${end}` },
            });
            if (res.statusCode !== 206 && res.statusCode !== 200) {
              res.resume();
              throw new Error(`HTTP ${res.statusCode} on chunk ${chunkIdx}`);
            }
            await new Promise((resolve, reject) => {
              res.on("data", (buf) => {
                fs.writeSync(fd, buf, 0, buf.length, writePos);
                writePos += buf.length;
                job.downloadedBytes += buf.length;
                if (job.perInterface[targetIface.ip]) {
                  job.perInterface[targetIface.ip].bytes += buf.length;
                }
                targetIface.bytesDown += buf.length;
              });
              res.once("end", resolve);
              res.once("error", reject);
            });
          };

          try {
            await runOnIface(iface);
          } catch {
            // Instant failover to another active interface if this network drops mid-chunk!
            const backup = pool.find((p) => p.ip !== iface.ip);
            if (!backup) throw new Error(`Chunk ${chunkIdx} failed on ${iface.name}`);
            await runOnIface(backup);
          }
        };

        try {
          await Promise.all(Array.from({ length: totalChunks }, (_, i) => downloadChunk(i)));
        } finally {
          fs.closeSync(fd);
        }
      }

      job.status = "done";
      job.finishedAt = Date.now();
      const elapsedSec = Math.max(0.1, (job.finishedAt - job.startedAt) / 1000);
      job.speedBytesPerSec = Math.round(job.downloadedBytes / elapsedSec);
    } finally {
      clearInterval(speedTimer);
    }
  }
}

module.exports = { TurboDownloadManager };
