using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Threading.Tasks;

namespace NetMerger
{
    /// <summary>
    /// High-throughput Multi-WAN Proxy Server:
    ///  - Uses Winsock2 IP_UNICAST_IF + Local IPv4 bind so every physical NIC routes out its OWN gateway at full wire speed!
    ///  - Proper TCP half-close (Shutdown Send) so Chrome / browsers / downloads NEVER cut off mid-file!
    ///  - 512 KB TCP socket buffers + 256 KB stream relay buffers + 120s DNS cache!
    ///  - Supports HTTP, HTTPS CONNECT, and SOCKS5.
    /// </summary>
    public class MultiWanProxyServer : IDisposable
    {
        private readonly AdapterPool _pool;
        private TcpListener _httpListener;
        private TcpListener _socksListener;
        private CancellationTokenSource _cts;

        public bool IsRunning { get; private set; }
        public int HttpPort { get; private set; }
        public int SocksPort { get; private set; }
        public long TotalConnectionsHandled;

        public MultiWanProxyServer(AdapterPool pool)
        {
            _pool = pool;
        }

        public void Start(int httpPort, int socksPort)
        {
            if (IsRunning) return;
            HttpPort = httpPort;
            SocksPort = socksPort;
            _cts = new CancellationTokenSource();

            _httpListener = new TcpListener(IPAddress.Loopback, httpPort);
            _httpListener.Start(512);

            _socksListener = new TcpListener(IPAddress.Loopback, socksPort);
            _socksListener.Start(512);

            IsRunning = true;
            var token = _cts.Token;
            Task.Run(() => AcceptLoopAsync(_httpListener, HandleHttpClientAsync, token));
            Task.Run(() => AcceptLoopAsync(_socksListener, HandleSocksClientAsync, token));
        }

        public void Stop()
        {
            if (!IsRunning) return;
            IsRunning = false;
            try { _cts.Cancel(); } catch { }
            try { _httpListener.Stop(); } catch { }
            try { _socksListener.Stop(); } catch { }
        }

        private async Task AcceptLoopAsync(TcpListener listener, Func<TcpClient, CancellationToken, Task> handler, CancellationToken ct)
        {
            while (!ct.IsCancellationRequested)
            {
                TcpClient client = null;
                try
                {
                    client = await listener.AcceptTcpClientAsync().ConfigureAwait(false);
                    client.NoDelay = true;
                    client.ReceiveBufferSize = 512 * 1024;
                    client.SendBufferSize = 512 * 1024;
                    Interlocked.Increment(ref TotalConnectionsHandled);
                    var captured = client;
                    var _ = Task.Run(() => handler(captured, ct));
                }
                catch
                {
                    if (client != null) { try { client.Close(); } catch { } }
                    if (ct.IsCancellationRequested) break;
                }
            }
        }

        /// <summary>
        /// Opens an outbound TCP socket explicitly pinned via IP_UNICAST_IF + Local IPv4 bind,
        /// failing over immediately to the next healthy adapter if one fails/times out.
        /// </summary>
        private async Task<Tuple<Socket, WanAdapter>> ConnectBoundAsync(string host, int port, string proto, CancellationToken ct)
        {
            IPAddress[] targetIps = await BoundSocketFactory.ResolveIpv4Async(host).ConfigureAwait(false);
            if (targetIps == null || targetIps.Length == 0)
                throw new SocketException((int)SocketError.HostNotFound);

            if (IPAddress.IsLoopback(targetIps[0]))
            {
                var localSock = await BoundSocketFactory.ConnectSocketAsync(targetIps[0], port, null, 5000, ct).ConfigureAwait(false);
                return Tuple.Create(localSock, (WanAdapter)null);
            }

            var candidates = _pool.GetOrderedCandidates(host);
            if (candidates.Count == 0)
            {
                var fallback = await BoundSocketFactory.ConnectSocketAsync(targetIps[0], port, null, 6000, ct).ConfigureAwait(false);
                _pool.AddLog(proto, host + ":" + port, "OS Default", "-", "OK");
                return Tuple.Create(fallback, (WanAdapter)null);
            }

            Exception lastErr = null;
            foreach (var adapter in candidates)
            {
                foreach (var targetIp in targetIps)
                {
                    if (targetIp.AddressFamily != AddressFamily.InterNetwork) continue;
                    try
                    {
                        var sock = await BoundSocketFactory.ConnectSocketAsync(targetIp, port, adapter, 5500, ct).ConfigureAwait(false);
                        _pool.ReportSuccess(adapter);
                        _pool.AddLog(proto, host + ":" + port, adapter.Name, adapter.LocalIp.ToString(), "OK");
                        return Tuple.Create(sock, adapter);
                    }
                    catch (Exception ex)
                    {
                        lastErr = ex;
                        _pool.ReportFailure(adapter);
                        _pool.AddLog(proto, host + ":" + port, adapter.Name, adapter.LocalIp.ToString(), "Failover");
                        break;
                    }
                }
            }

            throw lastErr ?? new SocketException((int)SocketError.HostUnreachable);
        }

        /// <summary>
        /// Proper TCP full-duplex relay with clean half-close (Shutdown Send) so finishing uploads
        /// NEVER aborts an active Chrome download!
        /// </summary>
        private async Task RelaySocketsAsync(Socket clientSock, Socket remoteSock, WanAdapter adapter, CancellationToken ct)
        {
            if (adapter != null) Interlocked.Increment(ref adapter.ActiveConnections);
            try
            {
                using (var clientStream = new NetworkStream(clientSock, false))
                using (var remoteStream = new NetworkStream(remoteSock, false))
                {
                    var up = CopyHalfCloseAsync(clientStream, remoteStream, remoteSock, adapter, true, ct);
                    var down = CopyHalfCloseAsync(remoteStream, clientStream, clientSock, adapter, false, ct);
                    await Task.WhenAll(up, down).ConfigureAwait(false);
                }
            }
            catch { }
            finally
            {
                if (adapter != null) Interlocked.Decrement(ref adapter.ActiveConnections);
            }
        }

        private static async Task CopyHalfCloseAsync(Stream src, Stream dst, Socket dstSocket, WanAdapter adapter, bool isUpload, CancellationToken ct)
        {
            byte[] buf = new byte[262144]; // 256 KB high-throughput relay buffer
            try
            {
                while (!ct.IsCancellationRequested)
                {
                    int n = await src.ReadAsync(buf, 0, buf.Length, ct).ConfigureAwait(false);
                    if (n <= 0) break;
                    await dst.WriteAsync(buf, 0, n, ct).ConfigureAwait(false);
                    if (adapter != null)
                    {
                        if (isUpload) Interlocked.Add(ref adapter.ProxyTxBytes, n);
                        else Interlocked.Add(ref adapter.ProxyRxBytes, n);
                    }
                }
            }
            catch { }
            finally
            {
                try { dstSocket.Shutdown(SocketShutdown.Send); } catch { }
            }
        }

        // ====================================================================
        // HTTP & HTTPS CONNECT PROXY HANDLER
        // ====================================================================
        private async Task HandleHttpClientAsync(TcpClient client, CancellationToken ct)
        {
            using (client)
            {
                try
                {
                    var stream = client.GetStream();
                    byte[] headerBuf = new byte[32768];
                    int filled = 0;
                    int headerEnd = -1;

                    while (filled < headerBuf.Length)
                    {
                        int n = await stream.ReadAsync(headerBuf, filled, headerBuf.Length - filled, ct).ConfigureAwait(false);
                        if (n <= 0) return;
                        filled += n;
                        headerEnd = FindHeaderEnd(headerBuf, filled);
                        if (headerEnd >= 0) break;
                    }
                    if (headerEnd < 0) return;

                    string headerText = Encoding.ASCII.GetString(headerBuf, 0, headerEnd);
                    string[] lines = headerText.Split(new[] { "\r\n" }, StringSplitOptions.None);
                    if (lines.Length == 0) return;

                    string[] reqParts = lines[0].Split(' ');
                    if (reqParts.Length < 3) return;
                    string method = reqParts[0].ToUpperInvariant();
                    string target = reqParts[1];
                    string version = reqParts[2];

                    if (method == "CONNECT")
                    {
                        string host;
                        int port;
                        ParseHostPort(target, 443, out host, out port);

                        Tuple<Socket, WanAdapter> conn = null;
                        try
                        {
                            conn = await ConnectBoundAsync(host, port, "HTTPS", ct).ConfigureAwait(false);
                        }
                        catch { }
                        if (conn == null)
                        {
                            byte[] err = Encoding.ASCII.GetBytes("HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\n\r\n");
                            await stream.WriteAsync(err, 0, err.Length, ct).ConfigureAwait(false);
                            return;
                        }

                        using (conn.Item1)
                        {
                            byte[] ok = Encoding.ASCII.GetBytes("HTTP/1.1 200 Connection Established\r\nProxy-Agent: NetMerger\r\n\r\n");
                            await stream.WriteAsync(ok, 0, ok.Length, ct).ConfigureAwait(false);

                            int leftover = filled - (headerEnd + 4);
                            if (leftover > 0)
                            {
                                using (var rs = new NetworkStream(conn.Item1, false))
                                {
                                    await rs.WriteAsync(headerBuf, headerEnd + 4, leftover, ct).ConfigureAwait(false);
                                }
                                if (conn.Item2 != null) Interlocked.Add(ref conn.Item2.ProxyTxBytes, leftover);
                            }

                            await RelaySocketsAsync(client.Client, conn.Item1, conn.Item2, ct).ConfigureAwait(false);
                        }
                    }
                    else
                    {
                        string host = "";
                        int port = 80;
                        string pathAndQuery = target;

                        Uri parsedUri;
                        if (Uri.TryCreate(target, UriKind.Absolute, out parsedUri))
                        {
                            host = parsedUri.Host;
                            port = parsedUri.Port;
                            pathAndQuery = parsedUri.PathAndQuery;
                        }
                        else
                        {
                            foreach (string ln in lines.Skip(1))
                            {
                                if (ln.StartsWith("Host:", StringComparison.OrdinalIgnoreCase))
                                {
                                    ParseHostPort(ln.Substring(5).Trim(), 80, out host, out port);
                                    break;
                                }
                            }
                        }

                        if (string.IsNullOrEmpty(host)) return;

                        Tuple<Socket, WanAdapter> conn = null;
                        try
                        {
                            conn = await ConnectBoundAsync(host, port, "HTTP", ct).ConfigureAwait(false);
                        }
                        catch { }
                        if (conn == null)
                        {
                            byte[] err = Encoding.ASCII.GetBytes("HTTP/1.1 502 Bad Gateway\r\nContent-Length: 0\r\n\r\n");
                            await stream.WriteAsync(err, 0, err.Length, ct).ConfigureAwait(false);
                            return;
                        }

                        using (conn.Item1)
                        {
                            var sb = new StringBuilder();
                            sb.Append(method).Append(' ').Append(pathAndQuery).Append(' ').Append(version).Append("\r\n");
                            for (int i = 1; i < lines.Length; i++)
                            {
                                string ln = lines[i];
                                if (string.IsNullOrEmpty(ln)) continue;
                                if (ln.StartsWith("Proxy-Connection:", StringComparison.OrdinalIgnoreCase)) continue;
                                if (ln.StartsWith("Proxy-Authorization:", StringComparison.OrdinalIgnoreCase)) continue;
                                sb.Append(ln).Append("\r\n");
                            }
                            sb.Append("Connection: close\r\n\r\n");

                            byte[] rewritten = Encoding.ASCII.GetBytes(sb.ToString());
                            using (var rs = new NetworkStream(conn.Item1, false))
                            {
                                await rs.WriteAsync(rewritten, 0, rewritten.Length, ct).ConfigureAwait(false);
                                if (conn.Item2 != null) Interlocked.Add(ref conn.Item2.ProxyTxBytes, rewritten.Length);

                                int leftover = filled - (headerEnd + 4);
                                if (leftover > 0)
                                {
                                    await rs.WriteAsync(headerBuf, headerEnd + 4, leftover, ct).ConfigureAwait(false);
                                    if (conn.Item2 != null) Interlocked.Add(ref conn.Item2.ProxyTxBytes, leftover);
                                }
                            }

                            await RelaySocketsAsync(client.Client, conn.Item1, conn.Item2, ct).ConfigureAwait(false);
                        }
                    }
                }
                catch { }
            }
        }

        // ====================================================================
        // SOCKS5 PROXY HANDLER (RFC 1928)
        // ====================================================================
        private async Task HandleSocksClientAsync(TcpClient client, CancellationToken ct)
        {
            using (client)
            {
                try
                {
                    var stream = client.GetStream();
                    byte[] greeting = new byte[2];
                    if (!await ReadExactAsync(stream, greeting, 2, ct).ConfigureAwait(false)) return;
                    if (greeting[0] != 0x05) return;

                    int nMethods = greeting[1];
                    byte[] methods = new byte[nMethods];
                    if (!await ReadExactAsync(stream, methods, nMethods, ct).ConfigureAwait(false)) return;

                    await stream.WriteAsync(new byte[] { 0x05, 0x00 }, 0, 2, ct).ConfigureAwait(false);

                    byte[] req = new byte[4];
                    if (!await ReadExactAsync(stream, req, 4, ct).ConfigureAwait(false)) return;
                    if (req[0] != 0x05 || req[1] != 0x01)
                    {
                        await stream.WriteAsync(new byte[] { 0x05, 0x07, 0x00, 0x01, 0, 0, 0, 0, 0, 0 }, 0, 10, ct).ConfigureAwait(false);
                        return;
                    }

                    string host;
                    byte atyp = req[3];
                    if (atyp == 0x01)
                    {
                        byte[] addr = new byte[4];
                        if (!await ReadExactAsync(stream, addr, 4, ct).ConfigureAwait(false)) return;
                        host = new IPAddress(addr).ToString();
                    }
                    else if (atyp == 0x03)
                    {
                        byte[] lenBuf = new byte[1];
                        if (!await ReadExactAsync(stream, lenBuf, 1, ct).ConfigureAwait(false)) return;
                        byte[] dom = new byte[lenBuf[0]];
                        if (!await ReadExactAsync(stream, dom, dom.Length, ct).ConfigureAwait(false)) return;
                        host = Encoding.ASCII.GetString(dom);
                    }
                    else if (atyp == 0x04)
                    {
                        byte[] addr = new byte[16];
                        if (!await ReadExactAsync(stream, addr, 16, ct).ConfigureAwait(false)) return;
                        host = new IPAddress(addr).ToString();
                    }
                    else return;

                    byte[] portBuf = new byte[2];
                    if (!await ReadExactAsync(stream, portBuf, 2, ct).ConfigureAwait(false)) return;
                    int port = (portBuf[0] << 8) | portBuf[1];

                    Tuple<Socket, WanAdapter> conn = null;
                    try
                    {
                        conn = await ConnectBoundAsync(host, port, "SOCKS5", ct).ConfigureAwait(false);
                    }
                    catch { }
                    if (conn == null)
                    {
                        await stream.WriteAsync(new byte[] { 0x05, 0x04, 0x00, 0x01, 0, 0, 0, 0, 0, 0 }, 0, 10, ct).ConfigureAwait(false);
                        return;
                    }

                    using (conn.Item1)
                    {
                        await stream.WriteAsync(new byte[] { 0x05, 0x00, 0x00, 0x01, 0, 0, 0, 0, 0, 0 }, 0, 10, ct).ConfigureAwait(false);
                        await RelaySocketsAsync(client.Client, conn.Item1, conn.Item2, ct).ConfigureAwait(false);
                    }
                }
                catch { }
            }
        }

        private static async Task<bool> ReadExactAsync(Stream s, byte[] buf, int count, CancellationToken ct)
        {
            int off = 0;
            while (off < count)
            {
                int n = await s.ReadAsync(buf, off, count - off, ct).ConfigureAwait(false);
                if (n <= 0) return false;
                off += n;
            }
            return true;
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

        private static void ParseHostPort(string input, int defaultPort, out string host, out int port)
        {
            host = input;
            port = defaultPort;
            if (string.IsNullOrEmpty(input)) return;
            if (input.StartsWith("["))
            {
                int close = input.IndexOf(']');
                if (close > 0)
                {
                    host = input.Substring(1, close - 1);
                    if (close + 2 < input.Length && input[close + 1] == ':')
                        int.TryParse(input.Substring(close + 2), out port);
                }
                return;
            }
            int colon = input.LastIndexOf(':');
            if (colon > 0)
            {
                int p;
                if (int.TryParse(input.Substring(colon + 1), out p))
                {
                    host = input.Substring(0, colon);
                    port = p;
                }
            }
        }

        public void Dispose()
        {
            Stop();
        }
    }
}
