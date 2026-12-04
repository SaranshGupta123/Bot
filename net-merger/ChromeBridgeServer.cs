using System;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

namespace NetMerger
{
    /// <summary>
    /// Lightweight local HTTP Bridge on 127.0.0.1:10810 so the NetMerger Chrome Extension
    /// can hand off any Chrome download (with cookies, referer, and filename) straight into
    /// NetMerger's 16-chunk Multi-WAN Turbo Downloader!
    /// </summary>
    public class ChromeBridgeServer : IDisposable
    {
        private readonly AdapterPool _pool;
        private readonly Action<DownloadRequestOptions> _onIncomingDownload;
        private TcpListener _listener;
        private CancellationTokenSource _cts;
        public bool IsRunning { get; private set; }
        public int Port { get; private set; }

        public ChromeBridgeServer(AdapterPool pool, Action<DownloadRequestOptions> onIncomingDownload)
        {
            _pool = pool;
            _onIncomingDownload = onIncomingDownload;
        }

        public void Start(int port = 10810)
        {
            if (IsRunning) return;
            Port = port;
            _cts = new CancellationTokenSource();
            _listener = new TcpListener(IPAddress.Loopback, port);
            _listener.Start(64);
            IsRunning = true;
            var token = _cts.Token;
            Task.Run(() => AcceptLoopAsync(token));
        }

        public void Stop()
        {
            if (!IsRunning) return;
            IsRunning = false;
            try { _cts.Cancel(); } catch { }
            try { _listener.Stop(); } catch { }
        }

        private async Task AcceptLoopAsync(CancellationToken ct)
        {
            while (!ct.IsCancellationRequested)
            {
                TcpClient cli = null;
                try
                {
                    cli = await _listener.AcceptTcpClientAsync().ConfigureAwait(false);
                    var captured = cli;
                    var _ = Task.Run(() => HandleClientAsync(captured, ct));
                }
                catch
                {
                    if (cli != null) { try { cli.Close(); } catch { } }
                    if (ct.IsCancellationRequested) break;
                }
            }
        }

        private async Task HandleClientAsync(TcpClient cli, CancellationToken ct)
        {
            using (cli)
            {
                try
                {
                    var s = cli.GetStream();
                    byte[] buf = new byte[65536];
                    int filled = 0;
                    int hdrEnd = -1;
                    while (filled < buf.Length)
                    {
                        int n = await s.ReadAsync(buf, filled, buf.Length - filled, ct).ConfigureAwait(false);
                        if (n <= 0) return;
                        filled += n;
                        for (int i = 0; i <= filled - 4; i++)
                        {
                            if (buf[i] == 13 && buf[i + 1] == 10 && buf[i + 2] == 13 && buf[i + 3] == 10)
                            {
                                hdrEnd = i;
                                break;
                            }
                        }
                        if (hdrEnd >= 0) break;
                    }
                    if (hdrEnd < 0) return;

                    string hdr = Encoding.UTF8.GetString(buf, 0, hdrEnd);
                    string[] lines = hdr.Split(new[] { "\r\n" }, StringSplitOptions.None);
                    string[] parts = lines[0].Split(' ');
                    string method = parts.Length > 0 ? parts[0].ToUpperInvariant() : "GET";
                    string path = parts.Length > 1 ? parts[1] : "/";

                    int contentLen = 0;
                    foreach (string ln in lines)
                    {
                        if (ln.StartsWith("Content-Length:", StringComparison.OrdinalIgnoreCase))
                        {
                            int.TryParse(ln.Substring(15).Trim(), out contentLen);
                        }
                    }

                    int bodyStart = hdrEnd + 4;
                    var ms = new MemoryStream();
                    if (filled > bodyStart) ms.Write(buf, bodyStart, filled - bodyStart);
                    while (ms.Length < contentLen)
                    {
                        int n = await s.ReadAsync(buf, 0, Math.Min(buf.Length, contentLen - (int)ms.Length), ct).ConfigureAwait(false);
                        if (n <= 0) break;
                        ms.Write(buf, 0, n);
                    }
                    string bodyStr = Encoding.UTF8.GetString(ms.ToArray());

                    if (method == "OPTIONS")
                    {
                        await WriteJsonAsync(s, 200, "{\"ok\":true}", ct).ConfigureAwait(false);
                        return;
                    }

                    if (path == "/status")
                    {
                        var enabled = _pool.GetSnapshot().Where(a => a.Enabled).Select(a => a.Name).ToList();
                        string namesJson = string.Join(",", enabled.Select(n => "\"" + EscapeJson(n) + "\""));
                        await WriteJsonAsync(s, 200, "{\"ok\":true,\"adapters\":[" + namesJson + "],\"count\":" + enabled.Count + "}", ct).ConfigureAwait(false);
                        return;
                    }

                    if (method == "POST" && path == "/download")
                    {
                        string url = ExtractJsonString(bodyStr, "url");
                        if (string.IsNullOrWhiteSpace(url))
                        {
                            await WriteJsonAsync(s, 400, "{\"ok\":false,\"error\":\"missing url\"}", ct).ConfigureAwait(false);
                            return;
                        }
                        var req = new DownloadRequestOptions
                        {
                            Url = url,
                            SuggestedFileName = ExtractJsonString(bodyStr, "filename"),
                            Cookie = ExtractJsonString(bodyStr, "cookie"),
                            Referer = ExtractJsonString(bodyStr, "referer"),
                            UserAgent = ExtractJsonString(bodyStr, "userAgent"),
                            ChunkCount = 12
                        };
                        if (_onIncomingDownload != null) _onIncomingDownload(req);
                        await WriteJsonAsync(s, 200, "{\"ok\":true,\"queued\":true}", ct).ConfigureAwait(false);
                        return;
                    }

                    await WriteJsonAsync(s, 404, "{\"ok\":false}", ct).ConfigureAwait(false);
                }
                catch { }
            }
        }

        private static async Task WriteJsonAsync(Stream s, int code, string json, CancellationToken ct)
        {
            byte[] body = Encoding.UTF8.GetBytes(json);
            string head =
                "HTTP/1.1 " + code + " OK\r\n" +
                "Content-Type: application/json\r\n" +
                "Access-Control-Allow-Origin: *\r\n" +
                "Access-Control-Allow-Headers: Content-Type\r\n" +
                "Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n" +
                "Content-Length: " + body.Length + "\r\n" +
                "Connection: close\r\n\r\n";
            byte[] hb = Encoding.ASCII.GetBytes(head);
            await s.WriteAsync(hb, 0, hb.Length, ct).ConfigureAwait(false);
            await s.WriteAsync(body, 0, body.Length, ct).ConfigureAwait(false);
        }

        private static string ExtractJsonString(string json, string key)
        {
            if (string.IsNullOrEmpty(json)) return "";
            var m = Regex.Match(json, "\"" + Regex.Escape(key) + "\"\\s*:\\s*\"((?:\\\\.|[^\"\\\\])*)\"");
            if (!m.Success) return "";
            string raw = m.Groups[1].Value;
            return Regex.Unescape(raw);
        }

        private static string EscapeJson(string s)
        {
            return (s ?? "").Replace("\\", "\\\\").Replace("\"", "\\\"");
        }

        public void Dispose()
        {
            Stop();
        }
    }
}
