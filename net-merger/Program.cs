using System;
using System.Threading;
using System.Windows.Forms;

namespace NetMerger
{
    internal static class Program
    {
        private static Mutex _singleInstanceMutex;

        [STAThread]
        private static void Main(string[] args)
        {
            // Self-test CLI mode for automated verification
            if (args != null && args.Length > 0 && args[0] == "--selftest")
            {
                RunSelfTest();
                return;
            }

            bool createdNew;
            _singleInstanceMutex = new Mutex(true, "Local\\NetMerger_MultiWAN_SingleInstance", out createdNew);
            if (!createdNew)
            {
                MessageBox.Show("NetMerger is already running (check your Windows system tray).", "NetMerger", MessageBoxButtons.OK, MessageBoxIcon.Information);
                return;
            }

            // Always restore Windows proxy cleanly if a prior run ended abnormally or on exit
            SystemProxyManager.RecoverStaleProxyIfNeeded();
            AppDomain.CurrentDomain.ProcessExit += (s, e) => SystemProxyManager.RestoreOriginalSystemProxy();
            Application.ApplicationExit += (s, e) => SystemProxyManager.RestoreOriginalSystemProxy();

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }

        private static void RunSelfTest()
        {
            var pool = new AdapterPool();
            var adapters = pool.RefreshAdapters();
            Console.WriteLine("ADAPTERS_FOUND=" + adapters.Count);
            foreach (var a in adapters)
            {
                Console.WriteLine("  ADAPTER: " + a.Name + " | IF#" + a.InterfaceIndex + " | IP=" + a.LocalIp + " | GW=" + a.Gateway + " | Enabled=" + a.Enabled + (a.IsDuplicateGateway ? " (" + a.DuplicateNote + ")" : ""));
            }

            // Test Chrome Bridge Server
            using (var bridge = new ChromeBridgeServer(pool, null))
            {
                bridge.Start(18095);
                using (var wc = new System.Net.WebClient())
                {
                    string st = wc.DownloadString("http://127.0.0.1:18095/status");
                    if (!st.Contains("\"ok\":true")) throw new Exception("Chrome bridge status failed: " + st);
                    Console.WriteLine("CHROME_BRIDGE_TEST=PASS (" + st + ")");
                }
            }

            // Test real combined IP_UNICAST_IF Multi-WAN speed across enabled adapters!
            var dl = new TurboDownloader(pool);
            string speedRes = dl.RunCombinedSpeedTestAsync(CancellationToken.None).GetAwaiter().GetResult();
            Console.WriteLine("SPEED_TEST:\n" + speedRes);

            using (var proxy = new MultiWanProxyServer(pool))
            {
                proxy.Start(18088, 18089);
                Console.WriteLine("PROXY_STARTED=HTTP:18088,SOCKS5:18089");

                // Test HTTP proxy forwarding to a local echo server
                var echoListener = new System.Net.Sockets.TcpListener(System.Net.IPAddress.Loopback, 18090);
                echoListener.Start();
                var echoTask = System.Threading.Tasks.Task.Run(async () =>
                {
                    using (var c = await echoListener.AcceptTcpClientAsync())
                    using (var s = c.GetStream())
                    {
                        byte[] buf = new byte[1024];
                        await s.ReadAsync(buf, 0, buf.Length);
                        byte[] resp = System.Text.Encoding.ASCII.GetBytes("HTTP/1.1 200 OK\r\nContent-Length: 12\r\nConnection: close\r\n\r\nMERGER_ALIVE");
                        await s.WriteAsync(resp, 0, resp.Length);
                    }
                    echoListener.Stop();
                });

                using (var cli = new System.Net.Sockets.TcpClient("127.0.0.1", 18088))
                using (var cs = cli.GetStream())
                {
                    byte[] req = System.Text.Encoding.ASCII.GetBytes("GET http://127.0.0.1:18090/test HTTP/1.1\r\nHost: 127.0.0.1:18090\r\n\r\n");
                    cs.Write(req, 0, req.Length);
                    byte[] rbuf = new byte[2048];
                    int n = cs.Read(rbuf, 0, rbuf.Length);
                    string body = System.Text.Encoding.ASCII.GetString(rbuf, 0, n);
                    if (!body.Contains("MERGER_ALIVE"))
                        throw new Exception("HTTP proxy self-test failed: " + body);
                    Console.WriteLine("HTTP_PROXY_TEST=PASS");
                }
                echoTask.Wait(3000);

                // Test SOCKS5 handshake + CONNECT to local echo server
                var socksEcho = new System.Net.Sockets.TcpListener(System.Net.IPAddress.Loopback, 18091);
                socksEcho.Start();
                var socksTask = System.Threading.Tasks.Task.Run(async () =>
                {
                    using (var c = await socksEcho.AcceptTcpClientAsync())
                    using (var s = c.GetStream())
                    {
                        byte[] buf = new byte[64];
                        int n = await s.ReadAsync(buf, 0, buf.Length);
                        await s.WriteAsync(buf, 0, n);
                    }
                    socksEcho.Stop();
                });

                using (var scli = new System.Net.Sockets.TcpClient("127.0.0.1", 18089))
                using (var ss = scli.GetStream())
                {
                    ss.Write(new byte[] { 0x05, 0x01, 0x00 }, 0, 3);
                    byte[] g = new byte[2];
                    ss.Read(g, 0, 2);
                    if (g[0] != 0x05 || g[1] != 0x00) throw new Exception("SOCKS5 greeting failed");
                    // CONNECT 127.0.0.1:18091
                    int port = 18091;
                    ss.Write(new byte[] { 0x05, 0x01, 0x00, 0x01, 127, 0, 0, 1, (byte)(port >> 8), (byte)(port & 0xFF) }, 0, 10);
                    byte[] rep = new byte[10];
                    ss.Read(rep, 0, 10);
                    if (rep[1] != 0x00) throw new Exception("SOCKS5 connect reply error: " + rep[1]);

                    byte[] msg = System.Text.Encoding.ASCII.GetBytes("SOCKS5_OK");
                    ss.Write(msg, 0, msg.Length);
                    byte[] back = new byte[64];
                    int rn = ss.Read(back, 0, back.Length);
                    string echoed = System.Text.Encoding.ASCII.GetString(back, 0, rn);
                    if (echoed != "SOCKS5_OK") throw new Exception("SOCKS5 relay mismatch: " + echoed);
                    Console.WriteLine("SOCKS5_PROXY_TEST=PASS");
                }
                socksTask.Wait(3000);

                proxy.Stop();
                Console.WriteLine("ALL_NETMERGER_SELFTESTS_PASSED");
            }
        }
    }
}
