// ============================================================================
// NETPULSE — Native Windows Internet Data Usage & Live Speed Monitor (.EXE)
// Features:
//  - Real-time Incoming (Download) & Outgoing (Upload) Speed + 60s Live Graph
//  - Always-running System Tray background collector + Start with Windows toggle
//  - Floating Always-on-Top Mini Speed Widget (draggable pill)
//  - Persistent Hourly & Daily CSV database (%LocalAppData%\NetUsageMonitor\)
//  - Reports: Today (Daily), Last 7 Days (Weekly), Specific Day ("On That Day"),
//    and Custom Date Range (From -> To) + Bar Chart + Export CSV
// ============================================================================

using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Net.NetworkInformation;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

namespace NetPulseMonitor
{
    internal static class Program
    {
        private static Mutex _instanceMutex;

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [STAThread]
        private static void Main(string[] args)
        {
            try { SetProcessDPIAware(); } catch { }

            bool createdNew;
            _instanceMutex = new Mutex(true, "Local\\BattamizDill_NetUsageMonitor_SingleInstance", out createdNew);
            if (!createdNew)
            {
                MessageBox.Show(
                    "NetUsageMonitor is already running in your Windows System Tray (bottom-right near the clock).",
                    "NetUsageMonitor",
                    MessageBoxButtons.OK,
                    MessageBoxIcon.Information);
                return;
            }

            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            bool startMinimized = args.Any(a =>
                string.Equals(a, "--minimized", StringComparison.OrdinalIgnoreCase) ||
                string.Equals(a, "-m", StringComparison.OrdinalIgnoreCase));

            Application.Run(new MainForm(startMinimized));
            GC.KeepAlive(_instanceMutex);
        }
    }

    // ========================================================================
    // HOURLY RECORD & PERSISTENT CSV STORAGE
    // ========================================================================
    internal sealed class HourlyRecord
    {
        public string DateKey;   // yyyy-MM-dd
        public int Hour;         // 0..23
        public long RxBytes;     // Incoming (Download)
        public long TxBytes;     // Outgoing (Upload)
        public long PeakRxBps;   // Peak Download bytes/sec
        public long PeakTxBps;   // Peak Upload bytes/sec

        public string Key { get { return DateKey + "|" + Hour.ToString("00", CultureInfo.InvariantCulture); } }
        public long TotalBytes { get { return RxBytes + TxBytes; } }
    }

    internal sealed class UsageDatabase
    {
        public readonly string DataDir;
        public readonly string CsvPath;
        private readonly Dictionary<string, HourlyRecord> _records = new Dictionary<string, HourlyRecord>();
        private bool _dirty;

        public UsageDatabase()
        {
            string localApp = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
            DataDir = Path.Combine(localApp, "NetUsageMonitor");
            Directory.CreateDirectory(DataDir);
            CsvPath = Path.Combine(DataDir, "usage-history.csv");
            Load();
        }

        public void Load()
        {
            _records.Clear();
            if (!File.Exists(CsvPath)) return;
            try
            {
                string[] lines = File.ReadAllLines(CsvPath, Encoding.UTF8);
                for (int i = 1; i < lines.Length; i++)
                {
                    string line = lines[i].Trim();
                    if (string.IsNullOrEmpty(line)) continue;
                    string[] p = line.Split(',');
                    if (p.Length < 4) continue;
                    int hour;
                    long rx, tx, prx = 0, ptx = 0;
                    if (!int.TryParse(p[1], out hour) || hour < 0 || hour > 23) continue;
                    if (!long.TryParse(p[2], out rx)) continue;
                    if (!long.TryParse(p[3], out tx)) continue;
                    if (p.Length >= 5) long.TryParse(p[4], out prx);
                    if (p.Length >= 6) long.TryParse(p[5], out ptx);

                    var rec = new HourlyRecord
                    {
                        DateKey = p[0].Trim(),
                        Hour = hour,
                        RxBytes = Math.Max(0, rx),
                        TxBytes = Math.Max(0, tx),
                        PeakRxBps = Math.Max(0, prx),
                        PeakTxBps = Math.Max(0, ptx)
                    };
                    _records[rec.Key] = rec;
                }
            }
            catch { }
        }

        public void AddSample(DateTime now, long rxDelta, long txDelta, long rxBps, long txBps)
        {
            if (rxDelta <= 0 && txDelta <= 0 && rxBps <= 0 && txBps <= 0) return;
            string dateKey = now.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            string key = dateKey + "|" + now.Hour.ToString("00", CultureInfo.InvariantCulture);
            HourlyRecord rec;
            if (!_records.TryGetValue(key, out rec))
            {
                rec = new HourlyRecord { DateKey = dateKey, Hour = now.Hour };
                _records[key] = rec;
            }
            if (rxDelta > 0) rec.RxBytes += rxDelta;
            if (txDelta > 0) rec.TxBytes += txDelta;
            if (rxBps > rec.PeakRxBps) rec.PeakRxBps = rxBps;
            if (txBps > rec.PeakTxBps) rec.PeakTxBps = txBps;
            _dirty = true;
        }

        public void SaveIfDirty(bool force = false)
        {
            if (!_dirty && !force) return;
            try
            {
                Directory.CreateDirectory(DataDir);
                var sb = new StringBuilder();
                sb.AppendLine("Date,Hour,IncomingBytes,OutgoingBytes,PeakDownBps,PeakUpBps");
                foreach (var r in _records.Values.OrderBy(x => x.DateKey).ThenBy(x => x.Hour))
                {
                    sb.AppendFormat(
                        CultureInfo.InvariantCulture,
                        "{0},{1},{2},{3},{4},{5}\r\n",
                        r.DateKey, r.Hour, r.RxBytes, r.TxBytes, r.PeakRxBps, r.PeakTxBps);
                }
                string tmp = CsvPath + ".tmp";
                File.WriteAllText(tmp, sb.ToString(), Encoding.UTF8);
                if (File.Exists(CsvPath)) File.Delete(CsvPath);
                File.Move(tmp, CsvPath);
                _dirty = false;
            }
            catch { }
        }

        public List<HourlyRecord> GetForDay(DateTime day)
        {
            string dk = day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
            var list = new List<HourlyRecord>(24);
            for (int h = 0; h < 24; h++)
            {
                HourlyRecord rec;
                string key = dk + "|" + h.ToString("00", CultureInfo.InvariantCulture);
                if (_records.TryGetValue(key, out rec))
                    list.Add(rec);
                else
                    list.Add(new HourlyRecord { DateKey = dk, Hour = h });
            }
            return list;
        }

        public List<HourlyRecord> GetDailyTotals(DateTime fromDate, DateTime toDate)
        {
            DateTime start = fromDate.Date;
            DateTime end = toDate.Date;
            if (end < start) { var t = start; start = end; end = t; }

            var results = new List<HourlyRecord>();
            for (DateTime d = start; d <= end; d = d.AddDays(1))
            {
                string dk = d.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
                var agg = new HourlyRecord { DateKey = dk, Hour = -1 };
                for (int h = 0; h < 24; h++)
                {
                    HourlyRecord rec;
                    if (_records.TryGetValue(dk + "|" + h.ToString("00", CultureInfo.InvariantCulture), out rec))
                    {
                        agg.RxBytes += rec.RxBytes;
                        agg.TxBytes += rec.TxBytes;
                        if (rec.PeakRxBps > agg.PeakRxBps) agg.PeakRxBps = rec.PeakRxBps;
                        if (rec.PeakTxBps > agg.PeakTxBps) agg.PeakTxBps = rec.PeakTxBps;
                    }
                }
                results.Add(agg);
            }
            return results;
        }

        public void GetDaySummary(DateTime day, out long rx, out long tx, out long peakRx, out long peakTx)
        {
            rx = 0; tx = 0; peakRx = 0; peakTx = 0;
            foreach (var r in GetForDay(day))
            {
                rx += r.RxBytes;
                tx += r.TxBytes;
                if (r.PeakRxBps > peakRx) peakRx = r.PeakRxBps;
                if (r.PeakTxBps > peakTx) peakTx = r.PeakTxBps;
            }
        }
    }

    // ========================================================================
    // HUMAN-READABLE UNIT FORMATTER
    // ========================================================================
    internal static class NetFmt
    {
        public static string Bytes(long bytes)
        {
            if (bytes < 0) bytes = 0;
            string[] u = { "B", "KB", "MB", "GB", "TB" };
            double v = bytes;
            int idx = 0;
            while (v >= 1024.0 && idx < u.Length - 1) { v /= 1024.0; idx++; }
            return idx == 0
                ? string.Format(CultureInfo.InvariantCulture, "{0:0} {1}", v, u[idx])
                : string.Format(CultureInfo.InvariantCulture, "{0:0.00} {1}", v, u[idx]);
        }

        public static string Speed(long bytesPerSec, bool inMbps)
        {
            if (bytesPerSec < 0) bytesPerSec = 0;
            if (inMbps)
            {
                double bits = bytesPerSec * 8.0;
                if (bits >= 1000000000.0) return string.Format(CultureInfo.InvariantCulture, "{0:0.00} Gbps", bits / 1000000000.0);
                if (bits >= 1000000.0) return string.Format(CultureInfo.InvariantCulture, "{0:0.00} Mbps", bits / 1000000.0);
                if (bits >= 1000.0) return string.Format(CultureInfo.InvariantCulture, "{0:0.0} Kbps", bits / 1000.0);
                return string.Format(CultureInfo.InvariantCulture, "{0:0} bps", bits);
            }
            return Bytes(bytesPerSec) + "/s";
        }
    }

    // ========================================================================
    // REAL-TIME DUAL-LINE SPEED GRAPH CONTROL (60 SECONDS)
    // ========================================================================
    internal sealed class SpeedGraphControl : Control
    {
        private const int Capacity = 60;
        private readonly Queue<long> _rxHist = new Queue<long>();
        private readonly Queue<long> _txHist = new Queue<long>();
        public bool UseMbps { get; set; }

        public SpeedGraphControl()
        {
            DoubleBuffered = true;
            BackColor = Color.FromArgb(14, 20, 34);
            for (int i = 0; i < Capacity; i++) { _rxHist.Enqueue(0); _txHist.Enqueue(0); }
        }

        public void Push(long rxBps, long txBps)
        {
            _rxHist.Enqueue(Math.Max(0, rxBps));
            _txHist.Enqueue(Math.Max(0, txBps));
            while (_rxHist.Count > Capacity) _rxHist.Dequeue();
            while (_txHist.Count > Capacity) _txHist.Dequeue();
            Invalidate();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            int w = Width;
            int h = Height;
            if (w < 40 || h < 40) return;

            long[] rx = _rxHist.ToArray();
            long[] tx = _txHist.ToArray();
            long maxVal = 16 * 1024; // minimum 16 KB/s scale
            for (int i = 0; i < rx.Length; i++)
            {
                if (rx[i] > maxVal) maxVal = rx[i];
                if (tx[i] > maxVal) maxVal = tx[i];
            }
            maxVal = (long)(maxVal * 1.15);

            int padL = 78, padR = 14, padT = 22, padB = 22;
            int gw = Math.Max(10, w - padL - padR);
            int gh = Math.Max(10, h - padT - padB);

            using (var borderPen = new Pen(Color.FromArgb(40, 56, 86), 1))
                g.DrawRectangle(borderPen, 0, 0, w - 1, h - 1);

            using (var gridPen = new Pen(Color.FromArgb(26, 38, 60), 1))
            using (var lblBrush = new SolidBrush(Color.FromArgb(148, 163, 184)))
            using (var lblFont = new Font("Segoe UI", 8f))
            {
                for (int i = 0; i <= 4; i++)
                {
                    int y = padT + (gh * i) / 4;
                    g.DrawLine(gridPen, padL, y, padL + gw, y);
                    long v = maxVal - (maxVal * i) / 4;
                    g.DrawString(NetFmt.Speed(v, UseMbps), lblFont, lblBrush, 6, y - 7);
                }
                g.DrawString("Live 60s Throughput  |  Cyan = Incoming (Down)   Pink/Orange = Outgoing (Up)",
                    lblFont, lblBrush, padL, 4);
                g.DrawString("60s ago", lblFont, lblBrush, padL, h - 17);
                g.DrawString("Now", lblFont, lblBrush, padL + gw - 28, h - 17);
            }

            DrawSeries(g, rx, maxVal, padL, padT, gw, gh, Color.FromArgb(0, 229, 255), Color.FromArgb(48, 0, 229, 255));
            DrawSeries(g, tx, maxVal, padL, padT, gw, gh, Color.FromArgb(255, 77, 136), Color.FromArgb(42, 255, 77, 136));
        }

        private static void DrawSeries(Graphics g, long[] vals, long maxVal, int padL, int padT, int gw, int gh, Color lineCol, Color fillCol)
        {
            if (vals.Length < 2) return;
            PointF[] pts = new PointF[vals.Length];
            for (int i = 0; i < vals.Length; i++)
            {
                float x = padL + (gw * i) / (float)(vals.Length - 1);
                float ratio = Math.Min(1f, vals[i] / (float)Math.Max(1, maxVal));
                float y = padT + gh - ratio * gh;
                pts[i] = new PointF(x, y);
            }

            using (var path = new GraphicsPath())
            {
                path.AddLines(pts);
                path.AddLine(pts[pts.Length - 1].X, padT + gh, pts[0].X, padT + gh);
                path.CloseFigure();
                using (var br = new SolidBrush(fillCol)) g.FillPath(br, path);
            }
            using (var pen = new Pen(lineCol, 2f)) g.DrawLines(pen, pts);
        }
    }

    // ========================================================================
    // HISTORICAL BAR CHART CONTROL (HOURLY OR DAILY STACKED DOWNLOAD + UPLOAD)
    // ========================================================================
    internal sealed class UsageBarChartControl : Control
    {
        private List<Tuple<string, long, long>> _bars = new List<Tuple<string, long, long>>();
        private string _title = "Data Usage Breakdown";

        public UsageBarChartControl()
        {
            DoubleBuffered = true;
            BackColor = Color.FromArgb(14, 20, 34);
        }

        public void SetBars(string title, List<Tuple<string, long, long>> bars)
        {
            _title = title;
            _bars = bars ?? new List<Tuple<string, long, long>>();
            Invalidate();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            int w = Width, h = Height;
            if (w < 60 || h < 60) return;

            using (var borderPen = new Pen(Color.FromArgb(40, 56, 86), 1))
                g.DrawRectangle(borderPen, 0, 0, w - 1, h - 1);

            int padL = 74, padR = 14, padT = 26, padB = 26;
            int gw = Math.Max(10, w - padL - padR);
            int gh = Math.Max(10, h - padT - padB);

            long maxTotal = 1024 * 1024; // 1 MB floor
            foreach (var b in _bars)
            {
                long tot = b.Item2 + b.Item3;
                if (tot > maxTotal) maxTotal = tot;
            }
            maxTotal = (long)(maxTotal * 1.12);

            using (var gridPen = new Pen(Color.FromArgb(26, 38, 60), 1))
            using (var lblBrush = new SolidBrush(Color.FromArgb(148, 163, 184)))
            using (var font = new Font("Segoe UI", 8f))
            {
                g.DrawString(_title + "  (Cyan = Down, Pink = Up)", font, lblBrush, padL, 6);
                for (int i = 0; i <= 3; i++)
                {
                    int y = padT + (gh * i) / 3;
                    g.DrawLine(gridPen, padL, y, padL + gw, y);
                    long val = maxTotal - (maxTotal * i) / 3;
                    g.DrawString(NetFmt.Bytes(val), font, lblBrush, 6, y - 7);
                }

                if (_bars.Count == 0) return;

                float slot = gw / (float)_bars.Count;
                float barW = Math.Max(4f, Math.Min(34f, slot * 0.65f));
                int labelStep = Math.Max(1, _bars.Count / 12);

                using (var rxBrush = new SolidBrush(Color.FromArgb(0, 200, 235)))
                using (var txBrush = new SolidBrush(Color.FromArgb(244, 72, 130)))
                {
                    for (int i = 0; i < _bars.Count; i++)
                    {
                        var item = _bars[i];
                        float cx = padL + i * slot + (slot - barW) * 0.5f;
                        float rxH = (item.Item2 / (float)maxTotal) * gh;
                        float txH = (item.Item3 / (float)maxTotal) * gh;

                        if (rxH > 0.5f)
                            g.FillRectangle(rxBrush, cx, padT + gh - rxH, barW, rxH);
                        if (txH > 0.5f)
                            g.FillRectangle(txBrush, cx, padT + gh - rxH - txH, barW, txH);

                        if (i % labelStep == 0 || i == _bars.Count - 1)
                        {
                            g.DrawString(item.Item1, font, lblBrush, cx - 2, padT + gh + 5);
                        }
                    }
                }
            }
        }
    }

    // ========================================================================
    // FLOATING ALWAYS-ON-TOP MINI SPEED WIDGET (DRAGGABLE PILL)
    // ========================================================================
    internal sealed class MiniOverlayForm : Form
    {
        private readonly Label _lbl;
        private Point _dragStart;
        private bool _dragging;

        public MiniOverlayForm(Action onDoubleClick)
        {
            FormBorderStyle = FormBorderStyle.None;
            TopMost = true;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            Size = new Size(310, 34);
            BackColor = Color.FromArgb(12, 18, 32);
            Opacity = 0.92;

            var wa = Screen.PrimaryScreen.WorkingArea;
            Location = new Point(wa.Right - Width - 16, wa.Bottom - Height - 16);

            _lbl = new Label
            {
                Dock = DockStyle.Fill,
                ForeColor = Color.FromArgb(226, 232, 240),
                Font = new Font("Consolas", 9.5f, FontStyle.Bold),
                TextAlign = ContentAlignment.MiddleCenter,
                Text = "↓ 0 B/s  |  ↑ 0 B/s  |  Today 0 B",
                Cursor = Cursors.SizeAll
            };
            Controls.Add(_lbl);

            _lbl.MouseDown += (s, e) => { if (e.Button == MouseButtons.Left) { _dragging = true; _dragStart = e.Location; } };
            _lbl.MouseMove += (s, e) => { if (_dragging) Location = new Point(Left + e.X - _dragStart.X, Top + e.Y - _dragStart.Y); };
            _lbl.MouseUp += (s, e) => { _dragging = false; };
            _lbl.DoubleClick += (s, e) => onDoubleClick();
        }

        protected override void OnPaint(PaintEventArgs e)
        {
            base.OnPaint(e);
            using (var pen = new Pen(Color.FromArgb(0, 229, 255), 1.5f))
                e.Graphics.DrawRectangle(pen, 0, 0, Width - 1, Height - 1);
        }

        public void UpdateStats(long rxBps, long txBps, long todayTotal, bool mbps)
        {
            _lbl.Text = string.Format("↓ {0}  |  ↑ {1}  |  {2}",
                NetFmt.Speed(rxBps, mbps),
                NetFmt.Speed(txBps, mbps),
                NetFmt.Bytes(todayTotal));
        }
    }

    // ========================================================================
    // MAIN APPLICATION WINDOW + SYSTEM TRAY COLLECTOR
    // ========================================================================
    internal sealed class MainForm : Form
    {
        private const string StartupRegKey = @"Software\Microsoft\Windows\CurrentVersion\Run";
        private const string StartupAppName = "NetUsageMonitor";

        private readonly UsageDatabase _db = new UsageDatabase();
        private readonly System.Windows.Forms.Timer _pollTimer = new System.Windows.Forms.Timer();
        private readonly Dictionary<string, Tuple<long, long>> _lastCounters = new Dictionary<string, Tuple<long, long>>();

        private NotifyIcon _tray;
        private MiniOverlayForm _miniOverlay;
        private bool _allowRealExit;
        private bool _startMinimized;
        private int _tickCount;
        private long _sessionRx;
        private long _sessionTx;
        private long _sessionPeakRx;
        private long _sessionPeakTx;
        private long _currentRxBps;
        private long _currentTxBps;

        // UI Controls
        private ComboBox _cmbAdapter;
        private CheckBox _chkMbps;
        private CheckBox _chkStartup;
        private Button _btnOverlay;
        private Label _lblDownSpeed, _lblUpSpeed, _lblTodayTotal, _lblSessionTotal;
        private Label _lblDownPeak, _lblUpPeak, _lblTodaySplit, _lblRangeSummary;
        private SpeedGraphControl _speedGraph;
        private UsageBarChartControl _barChart;
        private ComboBox _cmbRangeMode;
        private DateTimePicker _dtSingle, _dtFrom, _dtTo;
        private Label _lblTo;
        private ListView _listView;
        private List<HourlyRecord> _currentReportRows = new List<HourlyRecord>();

        public MainForm(bool startMinimized)
        {
            _startMinimized = startMinimized;
            Text = "NetUsageMonitor — Live Speed & Daily/Weekly/Custom Internet Usage";
            Size = new Size(1020, 740);
            MinimumSize = new Size(920, 650);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Color.FromArgb(9, 13, 24);
            ForeColor = Color.FromArgb(241, 245, 249);
            Font = new Font("Segoe UI", 9.5f);

            BuildUi();
            BuildTray();
            PopulateAdapters();
            PrimeCounters();
            RefreshAnalytics();

            _pollTimer.Interval = 1000;
            _pollTimer.Tick += OnSampleTick;
            _pollTimer.Start();
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            if (_startMinimized)
            {
                _startMinimized = false;
                Hide();
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (!_allowRealExit && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
                _tray.ShowBalloonTip(2000, "NetUsageMonitor Running in Background",
                    "Still tracking your internet data usage & speeds in the System Tray.", ToolTipIcon.Info);
                return;
            }
            _pollTimer.Stop();
            _db.SaveIfDirty(true);
            if (_miniOverlay != null) _miniOverlay.Close();
            if (_tray != null) _tray.Visible = false;
            base.OnFormClosing(e);
        }

        private void BuildTray()
        {
            var menu = new ContextMenuStrip();
            menu.Items.Add("Open Dashboard", null, (s, e) => RestoreFromTray());
            menu.Items.Add("Toggle Floating Speed Widget", null, (s, e) => ToggleMiniOverlay());
            menu.Items.Add("Open Usage Data Folder", null, (s, e) =>
            {
                try { System.Diagnostics.Process.Start("explorer.exe", _db.DataDir); } catch { }
            });
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Exit Completely", null, (s, e) => { _allowRealExit = true; Close(); });

            _tray = new NotifyIcon
            {
                Icon = CreateAppIcon(),
                Text = "NetUsageMonitor — Initializing...",
                ContextMenuStrip = menu,
                Visible = true
            };
            _tray.DoubleClick += (s, e) => RestoreFromTray();
            Icon = _tray.Icon;
        }

        private static Icon CreateAppIcon()
        {
            using (var bmp = new Bitmap(32, 32))
            using (var g = Graphics.FromImage(bmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.Clear(Color.FromArgb(12, 20, 38));
                using (var pen = new Pen(Color.FromArgb(0, 229, 255), 3))
                    g.DrawEllipse(pen, 3, 3, 26, 26);
                using (var f = new Font("Segoe UI", 12f, FontStyle.Bold))
                using (var br = new SolidBrush(Color.FromArgb(255, 77, 136)))
                    g.DrawString("N", f, br, 8, 5);
                return Icon.FromHandle(bmp.GetHicon());
            }
        }

        private void RestoreFromTray()
        {
            Show();
            WindowState = FormWindowState.Normal;
            Activate();
            RefreshAnalytics();
        }

        private void ToggleMiniOverlay()
        {
            if (_miniOverlay == null || _miniOverlay.IsDisposed)
            {
                _miniOverlay = new MiniOverlayForm(RestoreFromTray);
                _miniOverlay.Show();
            }
            else
            {
                _miniOverlay.Close();
                _miniOverlay = null;
            }
        }

        private void BuildUi()
        {
            // Top Header Toolbar
            var topBar = new Panel { Dock = DockStyle.Top, Height = 52, BackColor = Color.FromArgb(15, 23, 42), Padding = new Padding(12, 10, 12, 8) };
            var lblBrand = new Label
            {
                Text = "⚡ NETUSAGE MONITOR",
                Font = new Font("Segoe UI", 12.5f, FontStyle.Bold),
                ForeColor = Color.FromArgb(0, 229, 255),
                AutoSize = true,
                Location = new Point(14, 13)
            };

            var lblAd = new Label { Text = "Adapter:", AutoSize = true, ForeColor = Color.FromArgb(148, 163, 184), Location = new Point(230, 17) };
            _cmbAdapter = new ComboBox
            {
                DropDownStyle = ComboBoxStyle.DropDownList,
                BackColor = Color.FromArgb(20, 30, 50),
                ForeColor = Color.White,
                Width = 230,
                Location = new Point(290, 13)
            };
            _cmbAdapter.SelectedIndexChanged += (s, e) => PrimeCounters();

            _chkMbps = new CheckBox { Text = "Show Mbps", AutoSize = true, ForeColor = Color.FromArgb(203, 213, 225), Location = new Point(536, 16) };
            _chkMbps.CheckedChanged += (s, e) => { _speedGraph.UseMbps = _chkMbps.Checked; _speedGraph.Invalidate(); };

            _chkStartup = new CheckBox
            {
                Text = "Start with Windows",
                AutoSize = true,
                ForeColor = Color.FromArgb(134, 239, 172),
                Checked = IsStartupEnabled(),
                Location = new Point(635, 16)
            };
            _chkStartup.CheckedChanged += (s, e) => SetStartupEnabled(_chkStartup.Checked);

            _btnOverlay = MakeButton("📌 Mini Overlay", new Point(786, 11), new Size(118, 30), Color.FromArgb(30, 41, 59));
            _btnOverlay.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            _btnOverlay.Click += (s, e) => ToggleMiniOverlay();

            var btnFolder = MakeButton("📂 Logs", new Point(912, 11), new Size(80, 30), Color.FromArgb(30, 41, 59));
            btnFolder.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnFolder.Click += (s, e) => { try { System.Diagnostics.Process.Start("explorer.exe", _db.DataDir); } catch { } };

            topBar.Controls.AddRange(new Control[] { lblBrand, lblAd, _cmbAdapter, _chkMbps, _chkStartup, _btnOverlay, btnFolder });

            // 4 Live KPI Cards Row
            var cardsTable = new TableLayoutPanel
            {
                Dock = DockStyle.Top,
                Height = 104,
                ColumnCount = 4,
                RowCount = 1,
                Padding = new Padding(12, 10, 12, 6),
                BackColor = Color.FromArgb(9, 13, 24)
            };
            for (int i = 0; i < 4; i++) cardsTable.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25f));

            cardsTable.Controls.Add(MakeStatCard("↓ INCOMING (DOWNLOAD)", Color.FromArgb(0, 229, 255), out _lblDownSpeed, out _lblDownPeak), 0, 0);
            cardsTable.Controls.Add(MakeStatCard("↑ OUTGOING (UPLOAD)", Color.FromArgb(255, 77, 136), out _lblUpSpeed, out _lblUpPeak), 1, 0);
            cardsTable.Controls.Add(MakeStatCard("📅 TODAY TOTAL DATA", Color.FromArgb(250, 204, 21), out _lblTodayTotal, out _lblTodaySplit), 2, 0);
            cardsTable.Controls.Add(MakeStatCard("⏱️ CURRENT SESSION", Color.FromArgb(74, 222, 128), out _lblSessionTotal, out _lblRangeSummary), 3, 0);

            // Live 60s Speed Graph
            var graphHost = new Panel { Dock = DockStyle.Top, Height = 165, Padding = new Padding(14, 4, 14, 6) };
            _speedGraph = new SpeedGraphControl { Dock = DockStyle.Fill };
            graphHost.Controls.Add(_speedGraph);

            // Filter / Report Toolbar (Daily, Weekly, Specific Day, Custom Range, Export)
            var filterBar = new Panel { Dock = DockStyle.Top, Height = 48, BackColor = Color.FromArgb(15, 23, 42), Padding = new Padding(12, 8, 12, 8) };
            var lblView = new Label { Text = "Report View:", AutoSize = true, ForeColor = Color.FromArgb(148, 163, 184), Location = new Point(14, 15) };
            _cmbRangeMode = new ComboBox
            {
                DropDownStyle = ComboBoxStyle.DropDownList,
                BackColor = Color.FromArgb(20, 30, 50),
                ForeColor = Color.White,
                Width = 195,
                Location = new Point(98, 11)
            };
            _cmbRangeMode.Items.AddRange(new object[]
            {
                "Today (Hourly Breakdown)",
                "This Week (Last 7 Days)",
                "Specific Day (On That Day)",
                "Custom Date Range"
            });
            _cmbRangeMode.SelectedIndex = 0;
            _cmbRangeMode.SelectedIndexChanged += (s, e) => { UpdateDatePickersVisibility(); RefreshAnalytics(); };

            _dtSingle = new DateTimePicker { Format = DateTimePickerFormat.Short, Width = 115, Location = new Point(308, 11), Visible = false };
            _dtSingle.ValueChanged += (s, e) => RefreshAnalytics();

            _dtFrom = new DateTimePicker { Format = DateTimePickerFormat.Short, Width = 115, Location = new Point(308, 11), Value = DateTime.Today.AddDays(-13), Visible = false };
            _lblTo = new Label { Text = "to", AutoSize = true, ForeColor = Color.FromArgb(148, 163, 184), Location = new Point(428, 15), Visible = false };
            _dtTo = new DateTimePicker { Format = DateTimePickerFormat.Short, Width = 115, Location = new Point(450, 11), Value = DateTime.Today, Visible = false };
            _dtFrom.ValueChanged += (s, e) => RefreshAnalytics();
            _dtTo.ValueChanged += (s, e) => RefreshAnalytics();

            var btnRefresh = MakeButton("↻ Refresh", new Point(760, 9), new Size(92, 30), Color.FromArgb(30, 58, 138));
            btnRefresh.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnRefresh.Click += (s, e) => RefreshAnalytics();

            var btnExport = MakeButton("💾 Export CSV", new Point(860, 9), new Size(125, 30), Color.FromArgb(21, 128, 61));
            btnExport.Anchor = AnchorStyles.Top | AnchorStyles.Right;
            btnExport.Click += (s, e) => ExportCurrentReportCsv();

            filterBar.Controls.AddRange(new Control[] { lblView, _cmbRangeMode, _dtSingle, _dtFrom, _lblTo, _dtTo, btnRefresh, btnExport });

            // Bottom Split: Historical Bar Chart + Detailed Breakdown ListView
            var bottomSplit = new SplitContainer
            {
                Dock = DockStyle.Fill,
                Orientation = Orientation.Horizontal,
                SplitterDistance = 155,
                BackColor = Color.FromArgb(9, 13, 24),
                Padding = new Padding(14, 6, 14, 12)
            };

            _barChart = new UsageBarChartControl { Dock = DockStyle.Fill };
            bottomSplit.Panel1.Controls.Add(_barChart);

            _listView = new ListView
            {
                Dock = DockStyle.Fill,
                View = View.Details,
                FullRowSelect = true,
                GridLines = true,
                BackColor = Color.FromArgb(14, 20, 34),
                ForeColor = Color.FromArgb(226, 232, 240),
                BorderStyle = BorderStyle.FixedSingle,
                Font = new Font("Consolas", 9.5f)
            };
            _listView.Columns.Add("Period", 170);
            _listView.Columns.Add("Incoming (Download)", 165);
            _listView.Columns.Add("Outgoing (Upload)", 165);
            _listView.Columns.Add("Total Data Used", 165);
            _listView.Columns.Add("Peak Down Speed", 150);
            _listView.Columns.Add("Peak Up Speed", 150);
            bottomSplit.Panel2.Controls.Add(_listView);

            // Add in reverse Dock.Top order so layout stacks cleanly top -> bottom
            Controls.Add(bottomSplit);
            Controls.Add(filterBar);
            Controls.Add(graphHost);
            Controls.Add(cardsTable);
            Controls.Add(topBar);
        }

        private static Panel MakeStatCard(string title, Color accent, out Label bigVal, out Label subVal)
        {
            var p = new Panel
            {
                Dock = DockStyle.Fill,
                Margin = new Padding(6, 2, 6, 2),
                BackColor = Color.FromArgb(16, 24, 42),
                Padding = new Padding(12, 8, 10, 8)
            };
            p.Paint += (s, e) =>
            {
                using (var pen = new Pen(accent, 2)) e.Graphics.DrawLine(pen, 0, 0, p.Width, 0);
                using (var bpen = new Pen(Color.FromArgb(36, 48, 74), 1)) e.Graphics.DrawRectangle(bpen, 0, 0, p.Width - 1, p.Height - 1);
            };
            var t = new Label { Text = title, ForeColor = accent, Font = new Font("Segoe UI", 8.5f, FontStyle.Bold), Dock = DockStyle.Top, Height = 18 };
            bigVal = new Label { Text = "0 B", ForeColor = Color.White, Font = new Font("Segoe UI", 16.5f, FontStyle.Bold), Dock = DockStyle.Top, Height = 34 };
            subVal = new Label { Text = "-", ForeColor = Color.FromArgb(148, 163, 184), Font = new Font("Segoe UI", 8.5f), Dock = DockStyle.Fill };
            p.Controls.Add(subVal);
            p.Controls.Add(bigVal);
            p.Controls.Add(t);
            return p;
        }

        private static Button MakeButton(string text, Point loc, Size size, Color bg)
        {
            var b = new Button
            {
                Text = text,
                Location = loc,
                Size = size,
                FlatStyle = FlatStyle.Flat,
                BackColor = bg,
                ForeColor = Color.White,
                Font = new Font("Segoe UI", 8.5f, FontStyle.Bold),
                Cursor = Cursors.Hand
            };
            b.FlatAppearance.BorderColor = Color.FromArgb(56, 189, 248);
            return b;
        }

        private void UpdateDatePickersVisibility()
        {
            int mode = _cmbRangeMode.SelectedIndex;
            _dtSingle.Visible = (mode == 2);
            _dtFrom.Visible = (mode == 3);
            _lblTo.Visible = (mode == 3);
            _dtTo.Visible = (mode == 3);
        }

        private static bool IsRealInternetAdapter(NetworkInterface nic)
        {
            if (nic.OperationalStatus != OperationalStatus.Up) return false;
            if (nic.NetworkInterfaceType == NetworkInterfaceType.Loopback ||
                nic.NetworkInterfaceType == NetworkInterfaceType.Tunnel) return false;
            string desc = (nic.Description ?? "").ToLowerInvariant();
            if (desc.Contains("loopback") || desc.Contains("pseudo") || desc.Contains("isatap") || desc.Contains("teredo"))
                return false;
            return true;
        }

        private void PopulateAdapters()
        {
            _cmbAdapter.Items.Clear();
            _cmbAdapter.Items.Add("All Active Internet Adapters");
            try
            {
                foreach (var nic in NetworkInterface.GetAllNetworkInterfaces())
                {
                    if (IsRealInternetAdapter(nic))
                        _cmbAdapter.Items.Add(nic.Name);
                }
            }
            catch { }
            _cmbAdapter.SelectedIndex = 0;
        }

        private IEnumerable<NetworkInterface> GetSelectedAdapters()
        {
            string sel = _cmbAdapter.SelectedItem as string;
            bool all = string.IsNullOrEmpty(sel) || sel.StartsWith("All Active");
            NetworkInterface[] nics;
            try { nics = NetworkInterface.GetAllNetworkInterfaces(); }
            catch { yield break; }

            foreach (var nic in nics)
            {
                if (!IsRealInternetAdapter(nic)) continue;
                if (all || string.Equals(nic.Name, sel, StringComparison.OrdinalIgnoreCase))
                    yield return nic;
            }
        }

        private void PrimeCounters()
        {
            _lastCounters.Clear();
            foreach (var nic in GetSelectedAdapters())
            {
                try
                {
                    var st = nic.GetIPStatistics();
                    _lastCounters[nic.Id] = Tuple.Create(st.BytesReceived, st.BytesSent);
                }
                catch { }
            }
        }

        private void OnSampleTick(object sender, EventArgs e)
        {
            long rxDelta = 0, txDelta = 0;
            foreach (var nic in GetSelectedAdapters())
            {
                try
                {
                    var st = nic.GetIPStatistics();
                    long curRx = st.BytesReceived;
                    long curTx = st.BytesSent;
                    Tuple<long, long> prev;
                    if (_lastCounters.TryGetValue(nic.Id, out prev))
                    {
                        long dRx = curRx - prev.Item1;
                        long dTx = curTx - prev.Item2;
                        // Guard against adapter reset / negative jump
                        if (dRx > 0 && dRx < 10000000000L) rxDelta += dRx;
                        if (dTx > 0 && dTx < 10000000000L) txDelta += dTx;
                    }
                    _lastCounters[nic.Id] = Tuple.Create(curRx, curTx);
                }
                catch { }
            }

            _currentRxBps = rxDelta;
            _currentTxBps = txDelta;
            _sessionRx += rxDelta;
            _sessionTx += txDelta;
            if (rxDelta > _sessionPeakRx) _sessionPeakRx = rxDelta;
            if (txDelta > _sessionPeakTx) _sessionPeakTx = txDelta;

            _db.AddSample(DateTime.Now, rxDelta, txDelta, rxDelta, txDelta);

            _tickCount++;
            if (_tickCount % 15 == 0) _db.SaveIfDirty();

            // Update Live UI
            bool mbps = _chkMbps.Checked;
            _lblDownSpeed.Text = NetFmt.Speed(_currentRxBps, mbps);
            _lblUpSpeed.Text = NetFmt.Speed(_currentTxBps, mbps);
            _lblDownPeak.Text = "Session Peak: " + NetFmt.Speed(_sessionPeakRx, mbps);
            _lblUpPeak.Text = "Session Peak: " + NetFmt.Speed(_sessionPeakTx, mbps);

            long todayRx, todayTx, todayPRx, todayPTx;
            _db.GetDaySummary(DateTime.Today, out todayRx, out todayTx, out todayPRx, out todayPTx);
            long todayTotal = todayRx + todayTx;

            _lblTodayTotal.Text = NetFmt.Bytes(todayTotal);
            _lblTodaySplit.Text = "↓ " + NetFmt.Bytes(todayRx) + "  |  ↑ " + NetFmt.Bytes(todayTx);
            _lblSessionTotal.Text = NetFmt.Bytes(_sessionRx + _sessionTx);

            _speedGraph.Push(_currentRxBps, _currentTxBps);

            // Update System Tray tooltip (max 63 chars in WinForms NotifyIcon)
            string tip = string.Format("↓{0} ↑{1} | Today {2}",
                NetFmt.Speed(_currentRxBps, mbps),
                NetFmt.Speed(_currentTxBps, mbps),
                NetFmt.Bytes(todayTotal));
            _tray.Text = tip.Length > 63 ? tip.Substring(0, 63) : tip;

            if (_miniOverlay != null && !_miniOverlay.IsDisposed)
                _miniOverlay.UpdateStats(_currentRxBps, _currentTxBps, todayTotal, mbps);

            // Refresh analytics table/bars every 5s when viewing Today or Weekly
            if (Visible && _tickCount % 5 == 0 && (_cmbRangeMode.SelectedIndex == 0 || _cmbRangeMode.SelectedIndex == 1))
                RefreshAnalytics();
        }

        private void RefreshAnalytics()
        {
            int mode = _cmbRangeMode.SelectedIndex;
            bool mbps = _chkMbps.Checked;
            string chartTitle;
            var bars = new List<Tuple<string, long, long>>();
            List<HourlyRecord> rows;

            if (mode == 0) // Today hourly
            {
                rows = _db.GetForDay(DateTime.Today);
                chartTitle = "Today (" + DateTime.Today.ToString("yyyy-MM-dd") + ") — Hourly Usage";
                foreach (var r in rows) bars.Add(Tuple.Create(r.Hour.ToString("00") + "h", r.RxBytes, r.TxBytes));
            }
            else if (mode == 1) // Weekly (last 7 days)
            {
                DateTime from = DateTime.Today.AddDays(-6);
                rows = _db.GetDailyTotals(from, DateTime.Today);
                chartTitle = "This Week (" + from.ToString("MMM dd") + " – " + DateTime.Today.ToString("MMM dd") + ")";
                foreach (var r in rows) bars.Add(Tuple.Create(r.DateKey.Substring(5), r.RxBytes, r.TxBytes));
            }
            else if (mode == 2) // Specific Day ("On That Day")
            {
                DateTime d = _dtSingle.Value.Date;
                rows = _db.GetForDay(d);
                chartTitle = "On " + d.ToString("yyyy-MM-dd (dddd)") + " — Hourly Breakdown";
                foreach (var r in rows) bars.Add(Tuple.Create(r.Hour.ToString("00") + "h", r.RxBytes, r.TxBytes));
            }
            else // Custom Date Range
            {
                DateTime f = _dtFrom.Value.Date;
                DateTime t = _dtTo.Value.Date;
                rows = _db.GetDailyTotals(f, t);
                chartTitle = "Custom Range (" + f.ToString("yyyy-MM-dd") + " to " + t.ToString("yyyy-MM-dd") + ")";
                foreach (var r in rows) bars.Add(Tuple.Create(r.DateKey.Substring(5), r.RxBytes, r.TxBytes));
            }

            _currentReportRows = rows;
            long sumRx = 0, sumTx = 0, maxPRx = 0, maxPTx = 0;
            foreach (var r in rows)
            {
                sumRx += r.RxBytes;
                sumTx += r.TxBytes;
                if (r.PeakRxBps > maxPRx) maxPRx = r.PeakRxBps;
                if (r.PeakTxBps > maxPTx) maxPTx = r.PeakTxBps;
            }

            _lblRangeSummary.Text = "Report Total: " + NetFmt.Bytes(sumRx + sumTx);
            _barChart.SetBars(chartTitle + "  —  Total: " + NetFmt.Bytes(sumRx + sumTx), bars);

            _listView.BeginUpdate();
            _listView.Items.Clear();

            // Summary Row at Top
            var sumItem = new ListViewItem(new[]
            {
                "TOTAL (" + rows.Count + (mode == 0 || mode == 2 ? " hrs)" : " days)"),
                NetFmt.Bytes(sumRx),
                NetFmt.Bytes(sumTx),
                NetFmt.Bytes(sumRx + sumTx),
                NetFmt.Speed(maxPRx, mbps),
                NetFmt.Speed(maxPTx, mbps)
            });
            sumItem.BackColor = Color.FromArgb(24, 38, 66);
            sumItem.ForeColor = Color.FromArgb(250, 204, 21);
            sumItem.Font = new Font("Consolas", 9.5f, FontStyle.Bold);
            _listView.Items.Add(sumItem);

            foreach (var r in rows)
            {
                string label = r.Hour >= 0
                    ? string.Format("{0}  {1:00}:00–{1:00}:59", r.DateKey, r.Hour)
                    : r.DateKey;
                var item = new ListViewItem(new[]
                {
                    label,
                    NetFmt.Bytes(r.RxBytes),
                    NetFmt.Bytes(r.TxBytes),
                    NetFmt.Bytes(r.TotalBytes),
                    NetFmt.Speed(r.PeakRxBps, mbps),
                    NetFmt.Speed(r.PeakTxBps, mbps)
                });
                _listView.Items.Add(item);
            }
            _listView.EndUpdate();
        }

        private void ExportCurrentReportCsv()
        {
            using (var dlg = new SaveFileDialog
            {
                Filter = "CSV Report (*.csv)|*.csv",
                FileName = "NetUsageReport-" + DateTime.Now.ToString("yyyyMMdd-HHmm") + ".csv"
            })
            {
                if (dlg.ShowDialog() != DialogResult.OK) return;
                var sb = new StringBuilder();
                sb.AppendLine("Period,IncomingBytes,OutgoingBytes,TotalBytes,IncomingFormatted,OutgoingFormatted,TotalFormatted,PeakDownBps,PeakUpBps");
                foreach (var r in _currentReportRows)
                {
                    string label = r.Hour >= 0 ? string.Format("{0} {1:00}:00", r.DateKey, r.Hour) : r.DateKey;
                    sb.AppendFormat(CultureInfo.InvariantCulture,
                        "{0},{1},{2},{3},\"{4}\",\"{5}\",\"{6}\",{7},{8}\r\n",
                        label, r.RxBytes, r.TxBytes, r.TotalBytes,
                        NetFmt.Bytes(r.RxBytes), NetFmt.Bytes(r.TxBytes), NetFmt.Bytes(r.TotalBytes),
                        r.PeakRxBps, r.PeakTxBps);
                }
                File.WriteAllText(dlg.FileName, sb.ToString(), Encoding.UTF8);
                MessageBox.Show("Exported report to:\n" + dlg.FileName, "Export Complete", MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
        }

        private static bool IsStartupEnabled()
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(StartupRegKey, false))
                    return key != null && key.GetValue(StartupAppName) != null;
            }
            catch { return false; }
        }

        private static void SetStartupEnabled(bool enable)
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(StartupRegKey, true))
                {
                    if (key == null) return;
                    if (enable)
                        key.SetValue(StartupAppName, "\"" + Application.ExecutablePath + "\" --minimized");
                    else
                        key.DeleteValue(StartupAppName, false);
                }
            }
            catch (Exception ex)
            {
                MessageBox.Show("Could not update Windows Startup setting: " + ex.Message, "Startup Setting", MessageBoxButtons.OK, MessageBoxIcon.Warning);
            }
        }
    }
}
