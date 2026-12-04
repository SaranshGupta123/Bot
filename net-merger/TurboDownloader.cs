using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Security;
using System.Net.Sockets;
using System.Security.Authentication;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace NetMerger
{
    public class DownloadProgressInfo
    {
        public long DownloadedBytes { get; set; }
        public long TotalBytes { get; set; }
        public double SpeedBytesPerSec { get; set; }
        public int ActiveChunks { get; set; }
        public string StatusText { get; set; }
    }

    public class DownloadRequestOptions
    {
        public string Url { get; set; }
        public string SaveFolder { get; set; }
        public string SuggestedFileName { get; set; }
        public string Cookie { get; set; }
        public string Referer { get; set; }
        public string UserAgent { get; set; }
        public int ChunkCount { get; set; }

        public DownloadRequestOptions()
        {
            ChunkCount = 12;
            UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
        }
    }

    internal class RawHttpResponse : IDisposable
    {
        public Socket Socket;
        public Stream Stream;
        public int StatusCode;
        public Dictionary<string, string> Headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        public byte[] InitialBody;
        public int InitialBodyOffset;
        public int InitialBodyCount;
        public string FinalUrl;

        public long ContentLength
        {
            get
            {
                string v;
                long n;
                if (Headers.TryGetValue("Content-Length", out v) && long.TryParse(v.Trim(), out n)) return n;
                return -1;
            }
        }

        public bool IsChunked
        {
            get
            {
                string v;
                return Headers.TryGetValue("Transfer-Encoding", out v) &&
                       v.IndexOf("chunked", StringComparison.OrdinalIgnoreCase) >= 0;
            }
        }

        public void Dispose()
        {
            try { if (Stream != null) Stream.Dispose(); } catch { }
            try { if (Socket != null) Socket.Close(); } catch { }
        }
    }

    /// <summary>
    /// True IP_UNICAST_IF Multi-WAN Byte-Range Downloader & Speed Tester!
    /// Uses raw TCP sockets pinned via Winsock2 IP_UNICAST_IF + SslStream (TLS 1.2)
    /// so every single chunk genuinely traverses its assigned physical NIC (Ethernet + USB 5G + Wi-Fi).
    /// Supports redirects, Chrome Cookies/Referer, and 4-16 parallel chunks!
    /// </summary>
    public class TurboDownloader
    {
        private readonly AdapterPool _pool;

        public TurboDownloader(AdapterPool pool)
        {
            _pool = pool;
        }

        private async Task<RawHttpResponse> SendBoundHttpAsync(
            string url,
            string method,
            WanAdapter adapter,
            DownloadRequestOptions opts,
            long? rangeStart,
            long? rangeEnd,
            int timeoutMs,
            CancellationToken ct)
        {
            string currentUrl = url;
            for (int redirect = 0; redirect < 8; redirect++)
            {
                Uri uri = new Uri(currentUrl);
                bool isHttps = uri.Scheme.Equals("https", StringComparison.OrdinalIgnoreCase);
                int port = uri.IsDefaultPort ? (isHttps ? 443 : 80) : uri.Port;

                IPAddress[] ips = await BoundSocketFactory.ResolveIpv4Async(uri.Host).ConfigureAwait(false);
                if (ips == null || ips.Length == 0) throw new IOException("DNS resolution failed for " + uri.Host);

                IPAddress targetIp = ips.FirstOrDefault(ip => ip.AddressFamily == AddressFamily.InterNetwork) ?? ips[0];
                Socket sock = await BoundSocketFactory.ConnectSocketAsync(targetIp, port, adapter, timeoutMs, ct).ConfigureAwait(false);
                sock.ReceiveTimeout = timeoutMs;
                sock.SendTimeout = timeoutMs;

                Stream netStream = new NetworkStream(sock, false);
                Stream stream = netStream;
                try
                {
                    if (isHttps)
                    {
                        var ssl = new SslStream(netStream, false, (sender, cert, chain, errs) => true);
                        await ssl.AuthenticateAsClientAsync(uri.Host, null, SslProtocols.Tls12 | (SslProtocols)12288, false).ConfigureAwait(false);
                        stream = ssl;
                    }

                    string hostHeader = uri.IsDefaultPort ? uri.Host : (uri.Host + ":" + port);
                    var sb = new StringBuilder();
                    sb.Append(method).Append(' ').Append(uri.PathAndQuery).Append(" HTTP/1.1\r\n");
                    sb.Append("Host: ").Append(hostHeader).Append("\r\n");
                    sb.Append("User-Agent: ").Append(opts != null && !string.IsNullOrEmpty(opts.UserAgent) ? opts.UserAgent : "NetMerger/2.0").Append("\r\n");
                    sb.Append("Accept: */*\r\n");
                    sb.Append("Accept-Encoding: identity\r\n");
                    sb.Append("Connection: close\r\n");
                    if (opts != null && !string.IsNullOrEmpty(opts.Cookie))
                        sb.Append("Cookie: ").Append(opts.Cookie).Append("\r\n");
                    if (opts != null && !string.IsNullOrEmpty(opts.Referer))
                        sb.Append("Referer: ").Append(opts.Referer).Append("\r\n");
                    if (rangeStart.HasValue)
                    {
                        sb.Append("Range: bytes=").Append(rangeStart.Value).Append("-");
                        if (rangeEnd.HasValue) sb.Append(rangeEnd.Value);
                        sb.Append("\r\n");
                    }
                    sb.Append("\r\n");

                    byte[] reqBytes = Encoding.ASCII.GetBytes(sb.ToString());
                    await stream.WriteAsync(reqBytes, 0, reqBytes.Length, ct).ConfigureAwait(false);
                    await stream.FlushAsync(ct).ConfigureAwait(false);

                    byte[] hdrBuf = new byte[32768];
                    int filled = 0;
                    int hdrEnd = -1;
                    while (filled < hdrBuf.Length)
                    {
                        int n = await stream.ReadAsync(hdrBuf, filled, hdrBuf.Length - filled, ct).ConfigureAwait(false);
                        if (n <= 0) break;
                        filled += n;
                        hdrEnd = FindHeaderEnd(hdrBuf, filled);
                        if (hdrEnd >= 0) break;
                    }
                    if (hdrEnd < 0) throw new IOException("Invalid HTTP response headers.");

                    string hdrText = Encoding.ASCII.GetString(hdrBuf, 0, hdrEnd);
                    string[] lines = hdrText.Split(new[] { "\r\n" }, StringSplitOptions.None);
                    string[] statusParts = lines[0].Split(' ');
                    int statusCode = statusParts.Length >= 2 ? int.Parse(statusParts[1]) : 0;

                    var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
                    for (int i = 1; i < lines.Length; i++)
                    {
                        int col = lines[i].IndexOf(':');
                        if (col > 0)
                        {
                            string k = lines[i].Substring(0, col).Trim();
                            string v = lines[i].Substring(col + 1).Trim();
                            headers[k] = v;
                        }
                    }

                    if ((statusCode == 301 || statusCode == 302 || statusCode == 303 || statusCode == 307 || statusCode == 308) &&
                        headers.ContainsKey("Location"))
                    {
                        string loc = headers["Location"];
                        Uri nextUri = new Uri(uri, loc);
                        currentUrl = nextUri.AbsoluteUri;
                        try { stream.Dispose(); } catch { }
                        try { sock.Close(); } catch { }
                        continue;
                    }

                    return new RawHttpResponse
                    {
                        Socket = sock,
                        Stream = stream,
                        StatusCode = statusCode,
                        Headers = headers,
                        InitialBody = hdrBuf,
                        InitialBodyOffset = hdrEnd + 4,
                        InitialBodyCount = Math.Max(0, filled - (hdrEnd + 4)),
                        FinalUrl = currentUrl
                    };
                }
                catch
                {
                    try { stream.Dispose(); } catch { }
                    try { sock.Close(); } catch { }
                    throw;
                }
            }
            throw new IOException("Too many redirects.");
        }

        public Task<string> DownloadMergedAsync(
            string url,
            string saveFolder,
            int chunkCount,
            IProgress<DownloadProgressInfo> progress,
            CancellationToken ct)
        {
            return DownloadMergedAsync(new DownloadRequestOptions
            {
                Url = url,
                SaveFolder = saveFolder,
                ChunkCount = chunkCount
            }, progress, ct);
        }

        public async Task<string> DownloadMergedAsync(
            DownloadRequestOptions opts,
            IProgress<DownloadProgressInfo> progress,
            CancellationToken ct)
        {
            var adapters = _pool.GetSnapshot().Where(a => a.Enabled && a.Healthy).ToList();
            if (adapters.Count == 0) adapters = _pool.GetSnapshot().Where(a => a.Enabled).ToList();

            Directory.CreateDirectory(opts.SaveFolder);
            if (progress != null) progress.Report(new DownloadProgressInfo { StatusText = "Probing server & adapters..." });

            long totalLength = -1;
            bool supportsRanges = false;
            string resolvedUrl = opts.Url;
            string serverFileName = null;

            // Probe with 1-byte Range GET (works even when servers block HEAD!)
            try
            {
                using (var probe = await SendBoundHttpAsync(opts.Url, "GET", adapters.FirstOrDefault(), opts, 0, 0, 15000, ct).ConfigureAwait(false))
                {
                    resolvedUrl = probe.FinalUrl;
                    string cd;
                    if (probe.Headers.TryGetValue("Content-Disposition", out cd))
                        serverFileName = ParseContentDispositionFileName(cd);

                    if (probe.StatusCode == 206)
                    {
                        string cr;
                        if (probe.Headers.TryGetValue("Content-Range", out cr))
                        {
                            int slash = cr.LastIndexOf('/');
                            long parsedTotal;
                            if (slash > 0 && long.TryParse(cr.Substring(slash + 1).Trim(), out parsedTotal))
                            {
                                totalLength = parsedTotal;
                                supportsRanges = totalLength > 512 * 1024;
                            }
                        }
                    }
                    else if (probe.StatusCode >= 200 && probe.StatusCode < 300)
                    {
                        totalLength = probe.ContentLength;
                        string ar;
                        if (probe.Headers.TryGetValue("Accept-Ranges", out ar) &&
                            ar.IndexOf("bytes", StringComparison.OrdinalIgnoreCase) >= 0 &&
                            totalLength > 512 * 1024)
                        {
                            supportsRanges = true;
                        }
                    }
                }
            }
            catch { }

            string fileName = !string.IsNullOrWhiteSpace(opts.SuggestedFileName)
                ? Path.GetFileName(opts.SuggestedFileName)
                : (!string.IsNullOrWhiteSpace(serverFileName) ? serverFileName : Path.GetFileName(new Uri(resolvedUrl).LocalPath));

            if (string.IsNullOrWhiteSpace(fileName))
                fileName = "merged_download_" + DateTime.Now.ToString("yyyyMMdd_HHmmss") + ".bin";
            foreach (char c in Path.GetInvalidFileNameChars()) fileName = fileName.Replace(c, '_');

            string outPath = GetUniquePath(Path.Combine(opts.SaveFolder, fileName));
            long downloaded = 0;
            var sw = Stopwatch.StartNew();

            if (!supportsRanges || totalLength <= 0 || opts.ChunkCount <= 1)
            {
                var adapter = adapters.FirstOrDefault();
                if (progress != null) progress.Report(new DownloadProgressInfo
                {
                    TotalBytes = Math.Max(0, totalLength),
                    ActiveChunks = 1,
                    StatusText = "Single-stream download via " + (adapter != null ? adapter.Name : "Default") + "..."
                });

                using (var resp = await SendBoundHttpAsync(resolvedUrl, "GET", adapter, opts, null, null, 25000, ct).ConfigureAwait(false))
                using (var fs = new FileStream(outPath, FileMode.Create, FileAccess.Write, FileShare.None, 262144))
                {
                    if (totalLength <= 0 && resp.ContentLength > 0) totalLength = resp.ContentLength;
                    await CopyResponseBodyAsync(resp, fs, (n) =>
                    {
                        downloaded += n;
                        if (adapter != null) Interlocked.Add(ref adapter.ProxyRxBytes, n);
                        if (progress != null) progress.Report(new DownloadProgressInfo
                        {
                            DownloadedBytes = downloaded,
                            TotalBytes = Math.Max(totalLength, downloaded),
                            SpeedBytesPerSec = downloaded / Math.Max(0.1, sw.Elapsed.TotalSeconds),
                            ActiveChunks = 1,
                            StatusText = "Downloading " + Path.GetFileName(outPath) + "..."
                        });
                    }, ct).ConfigureAwait(false);
                }
                return outPath;
            }

            // Build weighted adapter wheel so faster adapters get proportionally more chunks!
            var wheel = new List<WanAdapter>();
            foreach (var a in adapters)
            {
                int w = Math.Max(1, Math.Min(10, a.Weight));
                for (int k = 0; k < w; k++) wheel.Add(a);
            }

            int chunks = Math.Max(2, Math.Min(16, opts.ChunkCount));
            long chunkSize = totalLength / chunks;
            string[] tempFiles = new string[chunks];
            int activeChunks = chunks;

            string adapterSummary = adapters.Count > 0
                ? string.Join(" + ", adapters.Select(a => a.Name))
                : "OS Default";

            var tasks = new List<Task>();
            for (int i = 0; i < chunks; i++)
            {
                int idx = i;
                long start = idx * chunkSize;
                long end = (idx == chunks - 1) ? (totalLength - 1) : ((idx + 1) * chunkSize - 1);
                tempFiles[idx] = outPath + ".part" + idx;
                WanAdapter assigned = wheel.Count > 0 ? wheel[idx % wheel.Count] : null;

                tasks.Add(Task.Run(async () =>
                {
                    try
                    {
                        await DownloadChunkWithRetryAsync(resolvedUrl, start, end, tempFiles[idx], assigned, adapters, opts, (bytesRead, usedAdapter) =>
                        {
                            long tot = Interlocked.Add(ref downloaded, bytesRead);
                            if (usedAdapter != null) Interlocked.Add(ref usedAdapter.ProxyRxBytes, bytesRead);
                            if (progress != null) progress.Report(new DownloadProgressInfo
                            {
                                DownloadedBytes = tot,
                                TotalBytes = totalLength,
                                SpeedBytesPerSec = tot / Math.Max(0.1, sw.Elapsed.TotalSeconds),
                                ActiveChunks = Volatile.Read(ref activeChunks),
                                StatusText = Path.GetFileName(outPath) + " (" + chunks + " chunks via " + adapterSummary + ")"
                            });
                        }, ct).ConfigureAwait(false);
                    }
                    finally
                    {
                        Interlocked.Decrement(ref activeChunks);
                    }
                }, ct));
            }

            try
            {
                await Task.WhenAll(tasks).ConfigureAwait(false);
            }
            catch
            {
                foreach (string tf in tempFiles) { try { if (File.Exists(tf)) File.Delete(tf); } catch { } }
                throw;
            }

            if (progress != null) progress.Report(new DownloadProgressInfo
            {
                DownloadedBytes = totalLength,
                TotalBytes = totalLength,
                SpeedBytesPerSec = totalLength / Math.Max(0.1, sw.Elapsed.TotalSeconds),
                ActiveChunks = 0,
                StatusText = "Assembling " + Path.GetFileName(outPath) + "..."
            });

            using (var finalFs = new FileStream(outPath, FileMode.Create, FileAccess.Write, FileShare.None, 524288))
            {
                byte[] buf = new byte[524288];
                for (int i = 0; i < chunks; i++)
                {
                    using (var partFs = new FileStream(tempFiles[i], FileMode.Open, FileAccess.Read, FileShare.Read, 524288))
                    {
                        int n;
                        while ((n = await partFs.ReadAsync(buf, 0, buf.Length, ct).ConfigureAwait(false)) > 0)
                        {
                            await finalFs.WriteAsync(buf, 0, n, ct).ConfigureAwait(false);
                        }
                    }
                    try { File.Delete(tempFiles[i]); } catch { }
                }
            }

            return outPath;
        }

        private async Task DownloadChunkWithRetryAsync(
            string url, long start, long end, string partPath,
            WanAdapter primary, List<WanAdapter> allAdapters,
            DownloadRequestOptions opts,
            Action<int, WanAdapter> onBytes, CancellationToken ct)
        {
            var tryOrder = new List<WanAdapter>();
            if (primary != null) tryOrder.Add(primary);
            foreach (var a in allAdapters)
            {
                if (primary == null || a.Id != primary.Id) tryOrder.Add(a);
            }
            if (tryOrder.Count == 0) tryOrder.Add(null);

            Exception lastErr = null;
            for (int attempt = 0; attempt < Math.Max(3, tryOrder.Count * 2); attempt++)
            {
                var adapter = tryOrder[attempt % tryOrder.Count];
                try
                {
                    long existing = File.Exists(partPath) ? new FileInfo(partPath).Length : 0;
                    long curStart = start + existing;
                    if (curStart > end) return;

                    using (var resp = await SendBoundHttpAsync(url, "GET", adapter, opts, curStart, end, 25000, ct).ConfigureAwait(false))
                    {
                        if (resp.StatusCode != 206 && resp.StatusCode != 200)
                            throw new IOException("HTTP " + resp.StatusCode + " on chunk");

                        using (var fs = new FileStream(partPath, FileMode.Append, FileAccess.Write, FileShare.None, 262144))
                        {
                            long remaining = (end - curStart) + 1;
                            await CopyExactOrEofAsync(resp, fs, remaining, (n) => onBytes(n, adapter), ct).ConfigureAwait(false);
                        }
                    }

                    long finalSize = File.Exists(partPath) ? new FileInfo(partPath).Length : 0;
                    if (finalSize >= (end - start) + 1) return;
                }
                catch (OperationCanceledException) { throw; }
                catch (Exception ex)
                {
                    lastErr = ex;
                }
            }
            throw lastErr ?? new IOException("Chunk download failed.");
        }

        /// <summary>
        /// True IP_UNICAST_IF Combined Multi-WAN Speed Test!
        /// Downloads parallel streams pinned to EACH physical adapter simultaneously and reports real individual + combined Mbps.
        /// </summary>
        public async Task<string> RunCombinedSpeedTestAsync(CancellationToken ct)
        {
            var adapters = _pool.GetSnapshot().Where(a => a.Enabled).ToList();
            if (adapters.Count == 0) return "Select at least one active adapter first.";

            string testUrl = "https://speed.cloudflare.com/__down?bytes=40000000";
            long totalBytes = 0;
            var perAdapterBytes = new long[adapters.Count];
            var sw = Stopwatch.StartNew();

            using (var linked = CancellationTokenSource.CreateLinkedTokenSource(ct))
            {
                linked.CancelAfter(6500);
                var tasks = new List<Task>();
                int streamsPerAdapter = 3;

                for (int i = 0; i < adapters.Count; i++)
                {
                    int idx = i;
                    var adapter = adapters[idx];
                    for (int s = 0; s < streamsPerAdapter; s++)
                    {
                        tasks.Add(Task.Run(async () =>
                        {
                            try
                            {
                                using (var resp = await SendBoundHttpAsync(testUrl, "GET", adapter, null, null, null, 6000, linked.Token).ConfigureAwait(false))
                                {
                                    if (resp.InitialBodyCount > 0)
                                    {
                                        Interlocked.Add(ref totalBytes, resp.InitialBodyCount);
                                        Interlocked.Add(ref perAdapterBytes[idx], resp.InitialBodyCount);
                                        Interlocked.Add(ref adapter.ProxyRxBytes, resp.InitialBodyCount);
                                    }
                                    byte[] buf = new byte[131072];
                                    while (!linked.Token.IsCancellationRequested)
                                    {
                                        int n = await resp.Stream.ReadAsync(buf, 0, buf.Length, linked.Token).ConfigureAwait(false);
                                        if (n <= 0) break;
                                        Interlocked.Add(ref totalBytes, n);
                                        Interlocked.Add(ref perAdapterBytes[idx], n);
                                        Interlocked.Add(ref adapter.ProxyRxBytes, n);
                                    }
                                }
                            }
                            catch { }
                        }));
                    }
                }
                await Task.WhenAll(tasks).ConfigureAwait(false);
            }

            double secs = Math.Max(0.2, sw.Elapsed.TotalSeconds);
            var lines = new List<string>();
            lines.Add("COMBINED MERGED SPEED: " + FormatHelper.Speed(totalBytes / secs) +
                      "  (" + FormatHelper.BytesPerSec(totalBytes / secs) + ", " + FormatHelper.Bytes(totalBytes) + " in " + secs.ToString("0.0") + "s)");
            lines.Add("");
            for (int i = 0; i < adapters.Count; i++)
            {
                lines.Add("  • " + adapters[i].Name + " [IF#" + adapters[i].InterfaceIndex + " | " + adapters[i].LocalIp + " -> GW " + adapters[i].Gateway + "]:  " +
                          FormatHelper.Speed(perAdapterBytes[i] / secs) + " (" + FormatHelper.BytesPerSec(perAdapterBytes[i] / secs) + ")");
            }
            return string.Join(Environment.NewLine, lines);
        }

        private static async Task CopyExactOrEofAsync(RawHttpResponse resp, Stream dst, long maxBytes, Action<int> onRead, CancellationToken ct)
        {
            long rem = maxBytes;
            if (resp.InitialBodyCount > 0 && rem > 0)
            {
                int take = (int)Math.Min(rem, resp.InitialBodyCount);
                await dst.WriteAsync(resp.InitialBody, resp.InitialBodyOffset, take, ct).ConfigureAwait(false);
                rem -= take;
                onRead(take);
            }
            byte[] buf = new byte[262144];
            while (rem > 0 && !ct.IsCancellationRequested)
            {
                int toRead = (int)Math.Min(buf.Length, rem);
                int n = await resp.Stream.ReadAsync(buf, 0, toRead, ct).ConfigureAwait(false);
                if (n <= 0) break;
                await dst.WriteAsync(buf, 0, n, ct).ConfigureAwait(false);
                rem -= n;
                onRead(n);
            }
        }

        private static async Task CopyResponseBodyAsync(RawHttpResponse resp, Stream dst, Action<int> onRead, CancellationToken ct)
        {
            if (resp.InitialBodyCount > 0)
            {
                await dst.WriteAsync(resp.InitialBody, resp.InitialBodyOffset, resp.InitialBodyCount, ct).ConfigureAwait(false);
                onRead(resp.InitialBodyCount);
            }
            byte[] buf = new byte[262144];
            while (!ct.IsCancellationRequested)
            {
                int n = await resp.Stream.ReadAsync(buf, 0, buf.Length, ct).ConfigureAwait(false);
                if (n <= 0) break;
                await dst.WriteAsync(buf, 0, n, ct).ConfigureAwait(false);
                onRead(n);
            }
        }

        private static int FindHeaderEnd(byte[] buf, int len)
        {
            for (int i = 0; i <= len - 4; i++)
            {
                if (buf[i] == 13 && buf[i + 1] == 10 && buf[i + 2] == 13 && buf[i + 3] == 10)
                    return i;
            }
            return -1;
        }

        private static string ParseContentDispositionFileName(string cd)
        {
            if (string.IsNullOrEmpty(cd)) return null;
            int idx = cd.IndexOf("filename=", StringComparison.OrdinalIgnoreCase);
            if (idx < 0) return null;
            string part = cd.Substring(idx + 9).Trim();
            if (part.StartsWith("\""))
            {
                int end = part.IndexOf('"', 1);
                if (end > 1) return part.Substring(1, end - 1);
            }
            int semi = part.IndexOf(';');
            return semi > 0 ? part.Substring(0, semi).Trim() : part;
        }

        private static string GetUniquePath(string path)
        {
            if (!File.Exists(path)) return path;
            string dir = Path.GetDirectoryName(path);
            string name = Path.GetFileNameWithoutExtension(path);
            string ext = Path.GetExtension(path);
            for (int i = 1; i < 1000; i++)
            {
                string cand = Path.Combine(dir, name + " (" + i + ")" + ext);
                if (!File.Exists(cand)) return cand;
            }
            return path;
        }
    }
}
