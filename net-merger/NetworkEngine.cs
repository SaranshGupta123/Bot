using System;
using System.Collections.Concurrent;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Net;
using System.Net.NetworkInformation;
using System.Net.Sockets;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using Microsoft.Win32;

namespace NetMerger
{
    public enum MergeMode
    {
        WeightedLeastLoaded = 0,
        RoundRobin = 1,
        FailoverOnly = 2
    }

    public class WanAdapter
    {
        public string Id { get; set; }
        public string Name { get; set; }
        public string Description { get; set; }
        public int InterfaceIndex { get; set; }
        public IPAddress LocalIp { get; set; }
        public string Gateway { get; set; }
        public long LinkSpeedBps { get; set; }
        public bool Enabled { get; set; }
        public bool IsDuplicateGateway { get; set; }
        public string DuplicateNote { get; set; }
        public int Weight { get; set; }
        public bool Healthy { get; set; }
        public int ConsecutiveFailures { get; set; }
        public DateTime LastFailureUtc { get; set; }

        // Traffic counters (interlocked)
        public long ProxyRxBytes;
        public long ProxyTxBytes;
        public int ActiveConnections;

        // Per-second live rates
        public double ProxyRxBps { get; set; }
        public double ProxyTxBps { get; set; }
        public double NicRxBps { get; set; }
        public double NicTxBps { get; set; }

        internal long LastProxyRx;
        internal long LastProxyTx;
        internal long LastNicRx;
        internal long LastNicTx;
        internal bool HasNicBaseline;

        public WanAdapter()
        {
            Enabled = true;
            Weight = 5;
            Healthy = true;
            DuplicateNote = "";
        }

        public string LinkSpeedDisplay
        {
            get
            {
                if (LinkSpeedBps <= 0) return "-";
                double mbps = LinkSpeedBps / 1000000.0;
                if (mbps >= 1000.0) return (mbps / 1000.0).ToString("0.#") + " Gbps";
                return mbps.ToString("0") + " Mbps";
            }
        }
    }

    public class ConnectionLogEntry
    {
        public DateTime Time { get; set; }
        public string Protocol { get; set; }
        public string Destination { get; set; }
        public string AdapterName { get; set; }
        public string LocalIp { get; set; }
        public string Status { get; set; }
    }

    /// <summary>
    /// Winsock2 IP_UNICAST_IF socket binder + fast 120s DNS cache.
    /// Guarantees Windows actually sends outbound TCP packets out the chosen physical NIC
    /// and its exact default gateway (eliminates asymmetric multi-NIC routing stalls!).
    /// </summary>
    public static class BoundSocketFactory
    {
        private const int IP_UNICAST_IF = 31;

        private class DnsEntry
        {
            public IPAddress[] Addresses;
            public DateTime ExpiresUtc;
        }

        private static readonly ConcurrentDictionary<string, DnsEntry> _dnsCache =
            new ConcurrentDictionary<string, DnsEntry>(StringComparer.OrdinalIgnoreCase);

        public static async Task<IPAddress[]> ResolveIpv4Async(string host)
        {
            IPAddress parsed;
            if (IPAddress.TryParse(host, out parsed))
                return new[] { parsed };

            DnsEntry cached;
            if (_dnsCache.TryGetValue(host, out cached) && cached.ExpiresUtc > DateTime.UtcNow)
                return cached.Addresses;

            var all = await Dns.GetHostAddressesAsync(host).ConfigureAwait(false);
            var v4 = all.Where(ip => ip.AddressFamily == AddressFamily.InterNetwork).ToArray();
            var result = v4.Length > 0 ? v4 : all;

            if (_dnsCache.Count > 2000) _dnsCache.Clear();
            _dnsCache[host] = new DnsEntry
            {
                Addresses = result,
                ExpiresUtc = DateTime.UtcNow.AddSeconds(120)
            };
            return result;
        }

        public static Socket CreateBoundTcpSocket(WanAdapter adapter)
        {
            var sock = new Socket(AddressFamily.InterNetwork, SocketType.Stream, ProtocolType.Tcp);
            sock.NoDelay = true;
            sock.ReceiveBufferSize = 512 * 1024;
            sock.SendBufferSize = 512 * 1024;

            if (adapter != null && adapter.LocalIp != null)
            {
                if (adapter.InterfaceIndex > 0)
                {
                    try
                    {
                        int netIdx = IPAddress.HostToNetworkOrder(adapter.InterfaceIndex);
                        sock.SetSocketOption(SocketOptionLevel.IP, (SocketOptionName)IP_UNICAST_IF, BitConverter.GetBytes(netIdx));
                    }
                    catch { }
                }
                sock.Bind(new IPEndPoint(adapter.LocalIp, 0));
            }
            return sock;
        }

        public static async Task<Socket> ConnectSocketAsync(IPAddress targetIp, int port, WanAdapter adapter, int timeoutMs, CancellationToken ct)
        {
            var sock = CreateBoundTcpSocket(adapter);
            try
            {
                var connectTask = Task.Factory.FromAsync(
                    sock.BeginConnect(targetIp, port, null, null),
                    sock.EndConnect);

                var delayTask = Task.Delay(timeoutMs, ct);
                var done = await Task.WhenAny(connectTask, delayTask).ConfigureAwait(false);
                if (done != connectTask)
                {
                    try { sock.Close(); } catch { }
                    throw new TimeoutException("Connect timed out on " + (adapter != null ? adapter.Name : "OS Default"));
                }
                await connectTask.ConfigureAwait(false);
                return sock;
            }
            catch
            {
                try { sock.Close(); } catch { }
                throw;
            }
        }
    }

    public class AdapterPool
    {
        private readonly object _lock = new object();
        private readonly List<WanAdapter> _adapters = new List<WanAdapter>();
        private readonly Dictionary<string, string> _stickyHostMap = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        private readonly Queue<ConnectionLogEntry> _logs = new Queue<ConnectionLogEntry>();
        private int _rrCursor = 0;

        public MergeMode Mode { get; set; }
        public bool StickyHost { get; set; }

        public AdapterPool()
        {
            Mode = MergeMode.WeightedLeastLoaded;
            StickyHost = false;
        }

        public List<WanAdapter> RefreshAdapters()
        {
            var discovered = new List<WanAdapter>();
            foreach (NetworkInterface ni in NetworkInterface.GetAllNetworkInterfaces())
            {
                if (ni.OperationalStatus != OperationalStatus.Up) continue;
                if (ni.NetworkInterfaceType == NetworkInterfaceType.Loopback ||
                    ni.NetworkInterfaceType == NetworkInterfaceType.Tunnel) continue;

                string descLower = (ni.Description ?? "").ToLowerInvariant();
                if (descLower.Contains("virtualbox") || descLower.Contains("vmware") ||
                    descLower.Contains("hyper-v") || descLower.Contains("vethernet") ||
                    descLower.Contains("bluetooth") || descLower.Contains("loopback") ||
                    descLower.Contains("wsl"))
                {
                    continue;
                }

                IPInterfaceProperties ipProps;
                IPv4InterfaceProperties v4Props;
                try
                {
                    ipProps = ni.GetIPProperties();
                    v4Props = ipProps.GetIPv4Properties();
                }
                catch { continue; }

                var gw = ipProps.GatewayAddresses
                    .Select(g => g.Address)
                    .FirstOrDefault(a => a != null && a.AddressFamily == AddressFamily.InterNetwork && !a.Equals(IPAddress.Any));

                var ipv4 = ipProps.UnicastAddresses
                    .Select(u => u.Address)
                    .FirstOrDefault(a => a != null && a.AddressFamily == AddressFamily.InterNetwork && !IPAddress.IsLoopback(a));

                if (ipv4 == null || gw == null) continue;
                byte[] b = ipv4.GetAddressBytes();
                if (b[0] == 169 && b[1] == 254) continue;

                discovered.Add(new WanAdapter
                {
                    Id = ni.Id,
                    Name = ni.Name,
                    Description = ni.Description,
                    InterfaceIndex = v4Props != null ? v4Props.Index : 0,
                    LocalIp = ipv4,
                    Gateway = gw.ToString(),
                    LinkSpeedBps = ni.Speed,
                    Enabled = true,
                    Weight = 5,
                    Healthy = true
                });
            }

            // Detect adapters sharing the exact same router gateway (e.g. Ethernet + Wi-Fi on same 192.168.1.1)
            // Keep wired/higher-speed one enabled by default and mark duplicate so broadband isn't split against itself
            var ordered = discovered
                .OrderByDescending(a => a.Name.IndexOf("Ethernet", StringComparison.OrdinalIgnoreCase) >= 0)
                .ThenByDescending(a => a.LinkSpeedBps)
                .ToList();

            var seenGateways = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
            foreach (var d in ordered)
            {
                string primaryName;
                if (seenGateways.TryGetValue(d.Gateway, out primaryName))
                {
                    d.IsDuplicateGateway = true;
                    d.DuplicateNote = "Same router as " + primaryName;
                    d.Enabled = false; // user can still check manually if desired
                }
                else
                {
                    seenGateways[d.Gateway] = d.Name;
                    d.IsDuplicateGateway = false;
                    d.DuplicateNote = "";
                }
            }

            lock (_lock)
            {
                var prevById = _adapters.ToDictionary(a => a.Id, a => a);
                var merged = new List<WanAdapter>();
                foreach (var d in discovered)
                {
                    WanAdapter old;
                    if (prevById.TryGetValue(d.Id, out old))
                    {
                        old.Name = d.Name;
                        old.Description = d.Description;
                        old.InterfaceIndex = d.InterfaceIndex;
                        old.LocalIp = d.LocalIp;
                        old.Gateway = d.Gateway;
                        old.LinkSpeedBps = d.LinkSpeedBps;
                        old.IsDuplicateGateway = d.IsDuplicateGateway;
                        old.DuplicateNote = d.DuplicateNote;
                        merged.Add(old);
                    }
                    else
                    {
                        merged.Add(d);
                    }
                }
                _adapters.Clear();
                _adapters.AddRange(merged);
                return new List<WanAdapter>(_adapters);
            }
        }

        public List<WanAdapter> GetSnapshot()
        {
            lock (_lock)
            {
                return new List<WanAdapter>(_adapters);
            }
        }

        public List<WanAdapter> GetOrderedCandidates(string targetHost)
        {
            lock (_lock)
            {
                var now = DateTime.UtcNow;
                var enabled = new List<WanAdapter>();
                foreach (var a in _adapters)
                {
                    if (!a.Enabled) continue;
                    if (!a.Healthy && (now - a.LastFailureUtc).TotalSeconds >= 15)
                    {
                        a.Healthy = true;
                        a.ConsecutiveFailures = 0;
                    }
                    enabled.Add(a);
                }

                if (enabled.Count == 0) return enabled;

                var healthy = enabled.Where(a => a.Healthy).ToList();
                var pool = healthy.Count > 0 ? healthy : enabled;
                var result = new List<WanAdapter>();

                if (StickyHost && !string.IsNullOrEmpty(targetHost))
                {
                    string pinnedId;
                    if (_stickyHostMap.TryGetValue(targetHost, out pinnedId))
                    {
                        var pinned = pool.FirstOrDefault(a => a.Id == pinnedId);
                        if (pinned != null)
                        {
                            result.Add(pinned);
                            foreach (var other in pool)
                            {
                                if (other.Id != pinned.Id) result.Add(other);
                            }
                            return result;
                        }
                    }
                }

                if (Mode == MergeMode.FailoverOnly)
                {
                    result = pool.OrderByDescending(a => a.Weight).ThenBy(a => a.Name).ToList();
                }
                else if (Mode == MergeMode.RoundRobin)
                {
                    int start = Math.Abs(Interlocked.Increment(ref _rrCursor)) % pool.Count;
                    for (int i = 0; i < pool.Count; i++)
                    {
                        result.Add(pool[(start + i) % pool.Count]);
                    }
                }
                else
                {
                    int tieBreak = Math.Abs(Interlocked.Increment(ref _rrCursor));
                    result = pool
                        .Select((a, idx) => new
                        {
                            Adapter = a,
                            Score = (a.ActiveConnections + 0.25) / Math.Max(1, a.Weight),
                            Tie = (idx + tieBreak) % pool.Count
                        })
                        .OrderBy(x => x.Score)
                        .ThenBy(x => x.Tie)
                        .Select(x => x.Adapter)
                        .ToList();
                }

                if (StickyHost && !string.IsNullOrEmpty(targetHost) && result.Count > 0)
                {
                    if (_stickyHostMap.Count > 2000) _stickyHostMap.Clear();
                    _stickyHostMap[targetHost] = result[0].Id;
                }

                return result;
            }
        }

        public void ReportSuccess(WanAdapter adapter)
        {
            if (adapter == null) return;
            lock (_lock)
            {
                adapter.Healthy = true;
                adapter.ConsecutiveFailures = 0;
            }
        }

        public void ReportFailure(WanAdapter adapter)
        {
            if (adapter == null) return;
            lock (_lock)
            {
                adapter.ConsecutiveFailures++;
                adapter.LastFailureUtc = DateTime.UtcNow;
                if (adapter.ConsecutiveFailures >= 2)
                {
                    adapter.Healthy = false;
                }
            }
        }

        public void SampleRates(double elapsedSeconds)
        {
            if (elapsedSeconds <= 0.05) return;
            var nicStats = new Dictionary<string, IPv4InterfaceStatistics>();
            foreach (var ni in NetworkInterface.GetAllNetworkInterfaces())
            {
                try
                {
                    if (ni.OperationalStatus == OperationalStatus.Up)
                        nicStats[ni.Id] = ni.GetIPv4Statistics();
                }
                catch { }
            }

            lock (_lock)
            {
                foreach (var a in _adapters)
                {
                    long prx = Interlocked.Read(ref a.ProxyRxBytes);
                    long ptx = Interlocked.Read(ref a.ProxyTxBytes);
                    a.ProxyRxBps = Math.Max(0, (prx - a.LastProxyRx) / elapsedSeconds);
                    a.ProxyTxBps = Math.Max(0, (ptx - a.LastProxyTx) / elapsedSeconds);
                    a.LastProxyRx = prx;
                    a.LastProxyTx = ptx;

                    IPv4InterfaceStatistics st;
                    if (nicStats.TryGetValue(a.Id, out st))
                    {
                        if (a.HasNicBaseline)
                        {
                            a.NicRxBps = Math.Max(0, (st.BytesReceived - a.LastNicRx) / elapsedSeconds);
                            a.NicTxBps = Math.Max(0, (st.BytesSent - a.LastNicTx) / elapsedSeconds);
                        }
                        a.LastNicRx = st.BytesReceived;
                        a.LastNicTx = st.BytesSent;
                        a.HasNicBaseline = true;
                    }
                    else
                    {
                        a.NicRxBps = 0;
                        a.NicTxBps = 0;
                    }
                }
            }
        }

        public void AddLog(string protocol, string destination, string adapterName, string localIp, string status)
        {
            lock (_lock)
            {
                _logs.Enqueue(new ConnectionLogEntry
                {
                    Time = DateTime.Now,
                    Protocol = protocol,
                    Destination = destination,
                    AdapterName = adapterName ?? "-",
                    LocalIp = localIp ?? "-",
                    Status = status
                });
                while (_logs.Count > 250) _logs.Dequeue();
            }
        }

        public List<ConnectionLogEntry> GetRecentLogs()
        {
            lock (_lock)
            {
                return _logs.Reverse().ToList();
            }
        }
    }

    public static class SystemProxyManager
    {
        private const string RegPath = @"Software\Microsoft\Windows\CurrentVersion\Internet Settings";
        private const int INTERNET_OPTION_SETTINGS_CHANGED = 39;
        private const int INTERNET_OPTION_REFRESH = 37;

        [DllImport("wininet.dll", SetLastError = true)]
        private static extern bool InternetSetOption(IntPtr hInternet, int dwOption, IntPtr lpBuffer, int dwBufferLength);

        private static bool _hasBackup;
        private static int _origEnable;
        private static string _origServer;
        private static string _origOverride;

        private static string BackupFilePath
        {
            get
            {
                string dir = Path.Combine(
                    Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
                    "NetMerger");
                Directory.CreateDirectory(dir);
                return Path.Combine(dir, "proxy_backup.txt");
            }
        }

        public static bool IsSystemProxyEnabled(out string currentServer)
        {
            currentServer = "";
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(RegPath, false))
                {
                    if (key == null) return false;
                    object en = key.GetValue("ProxyEnable", 0);
                    currentServer = Convert.ToString(key.GetValue("ProxyServer", "")) ?? "";
                    return Convert.ToInt32(en) == 1;
                }
            }
            catch { return false; }
        }

        public static void RecoverStaleProxyIfNeeded()
        {
            try
            {
                string cur;
                if (File.Exists(BackupFilePath) && IsSystemProxyEnabled(out cur) && cur.StartsWith("127.0.0.1:"))
                {
                    string[] lines = File.ReadAllLines(BackupFilePath);
                    int en = lines.Length > 0 ? int.Parse(lines[0]) : 0;
                    string srv = lines.Length > 1 ? lines[1] : "";
                    string ovr = lines.Length > 2 ? lines[2] : "";
                    ApplyRegistry(en, srv, ovr);
                    File.Delete(BackupFilePath);
                }
            }
            catch { }
        }

        public static void EnableMergedSystemProxy(int httpPort)
        {
            using (var key = Registry.CurrentUser.OpenSubKey(RegPath, true))
            {
                if (key == null) throw new InvalidOperationException("Unable to open Windows Internet Settings registry key.");
                if (!_hasBackup)
                {
                    _origEnable = Convert.ToInt32(key.GetValue("ProxyEnable", 0));
                    _origServer = Convert.ToString(key.GetValue("ProxyServer", "")) ?? "";
                    _origOverride = Convert.ToString(key.GetValue("ProxyOverride", "")) ?? "";
                    _hasBackup = true;
                    try
                    {
                        File.WriteAllLines(BackupFilePath, new[] { _origEnable.ToString(), _origServer, _origOverride });
                    }
                    catch { }
                }
            }

            string proxyServer = "127.0.0.1:" + httpPort;
            string bypass = "localhost;127.*;10.*;192.168.*;172.16.*;172.17.*;172.18.*;172.19.*;172.2*.*;172.30.*;172.31.*;<local>";
            ApplyRegistry(1, proxyServer, bypass);
        }

        public static void RestoreOriginalSystemProxy()
        {
            try
            {
                if (_hasBackup)
                {
                    ApplyRegistry(_origEnable, _origServer, _origOverride);
                    _hasBackup = false;
                }
                else
                {
                    string cur;
                    if (IsSystemProxyEnabled(out cur) && cur.StartsWith("127.0.0.1:"))
                    {
                        ApplyRegistry(0, "", "");
                    }
                }
                if (File.Exists(BackupFilePath)) File.Delete(BackupFilePath);
            }
            catch { }
        }

        private static void ApplyRegistry(int enable, string server, string bypass)
        {
            using (var key = Registry.CurrentUser.OpenSubKey(RegPath, true))
            {
                if (key == null) return;
                key.SetValue("ProxyEnable", enable, RegistryValueKind.DWord);
                if (!string.IsNullOrEmpty(server))
                    key.SetValue("ProxyServer", server, RegistryValueKind.String);
                else if (enable == 0 && key.GetValue("ProxyServer") != null)
                    key.SetValue("ProxyServer", "", RegistryValueKind.String);

                if (!string.IsNullOrEmpty(bypass))
                    key.SetValue("ProxyOverride", bypass, RegistryValueKind.String);
            }
            InternetSetOption(IntPtr.Zero, INTERNET_OPTION_SETTINGS_CHANGED, IntPtr.Zero, 0);
            InternetSetOption(IntPtr.Zero, INTERNET_OPTION_REFRESH, IntPtr.Zero, 0);
        }

        public static string SetAdapterMetrics(IEnumerable<string> adapterNames, int? metric)
        {
            var cmds = new List<string>();
            foreach (string name in adapterNames)
            {
                if (string.IsNullOrWhiteSpace(name)) continue;
                string safe = name.Replace("\"", "");
                if (metric.HasValue)
                    cmds.Add("netsh interface ipv4 set interface \"" + safe + "\" metric=" + metric.Value);
                else
                    cmds.Add("netsh interface ipv4 set interface \"" + safe + "\" metric=automatic");
            }
            if (cmds.Count == 0) return "No adapters selected.";

            string script = string.Join(" & ", cmds);
            try
            {
                var psi = new ProcessStartInfo("cmd.exe", "/c " + script)
                {
                    Verb = "runas",
                    UseShellExecute = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                };
                using (var p = Process.Start(psi))
                {
                    if (p != null) p.WaitForExit(15000);
                    return (p != null && p.ExitCode == 0)
                        ? (metric.HasValue
                            ? "Equalized interface metric=" + metric.Value + " across " + cmds.Count + " adapter(s)."
                            : "Restored automatic Windows interface metrics across " + cmds.Count + " adapter(s).")
                        : "Metric command finished with exit code " + (p != null ? p.ExitCode.ToString() : "unknown") + ".";
                }
            }
            catch (Exception ex)
            {
                return "Admin elevation canceled or failed: " + ex.Message;
            }
        }
    }

    public static class FormatHelper
    {
        public static string Speed(double bytesPerSec)
        {
            double bits = bytesPerSec * 8.0;
            if (bits >= 1000000000.0) return (bits / 1000000000.0).ToString("0.00") + " Gbps";
            if (bits >= 1000000.0) return (bits / 1000000.0).ToString("0.00") + " Mbps";
            if (bits >= 1000.0) return (bits / 1000.0).ToString("0.0") + " Kbps";
            return bits.ToString("0") + " bps";
        }

        public static string Bytes(long bytes)
        {
            double v = bytes;
            if (v >= 1024.0 * 1024 * 1024) return (v / (1024.0 * 1024 * 1024)).ToString("0.00") + " GB";
            if (v >= 1024.0 * 1024) return (v / (1024.0 * 1024)).ToString("0.00") + " MB";
            if (v >= 1024.0) return (v / 1024.0).ToString("0.0") + " KB";
            return bytes + " B";
        }

        public static string BytesPerSec(double bps)
        {
            if (bps >= 1024.0 * 1024) return (bps / (1024.0 * 1024)).ToString("0.00") + " MB/s";
            if (bps >= 1024.0) return (bps / 1024.0).ToString("0.0") + " KB/s";
            return bps.ToString("0") + " B/s";
        }
    }
}
