using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Linq;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace NetMerger
{
    public class MainForm : Form
    {
        private readonly AdapterPool _pool = new AdapterPool();
        private readonly MultiWanProxyServer _proxy;
        private readonly TurboDownloader _downloader;
        private readonly ChromeBridgeServer _chromeBridge;
        private readonly System.Windows.Forms.Timer _uiTimer;
        private DateTime _lastTick = DateTime.UtcNow;

        private readonly List<double> _downHistory = new List<double>();
        private readonly List<double> _upHistory = new List<double>();
        private const int MaxPoints = 60;

        // Top KPI labels
        private Label _lblDownSpeed;
        private Label _lblUpSpeed;
        private Label _lblConns;
        private Label _lblTotalData;
        private Label _lblStatusBanner;
        private Panel _graphPanel;

        // Controls
        private Button _btnToggle;
        private Button _btnRefresh;
        private ComboBox _cmbMode;
        private CheckBox _chkSystemProxy;
        private CheckBox _chkSticky;
        private NumericUpDown _numHttpPort;
        private NumericUpDown _numSocksPort;
        private DataGridView _gridAdapters;
        private bool _updatingGrid;

        // Downloader tab
        private TextBox _txtUrl;
        private TextBox _txtSaveDir;
        private ComboBox _cmbChunks;
        private Button _btnDownload;
        private Button _btnCancelDl;
        private ProgressBar _progDl;
        private Label _lblDlStatus;
        private DataGridView _gridDownloads;
        private CancellationTokenSource _dlCts;

        // System & Speedtest tab
        private Button _btnSpeedTest;
        private TextBox _txtSpeedResult;
        private Label _lblSysProxyState;
        private Button _btnEqualizeMetrics;
        private Button _btnRestoreMetrics;
        private Button _btnCopyEnv;

        // Live Log tab
        private DataGridView _gridLogs;
        private TabControl _tabs;

        // Tray
        private NotifyIcon _tray;
        private ToolStripMenuItem _trayToggleItem;
        private bool _forceExit;

        // Theme colors
        private static readonly Color BgDark = Color.FromArgb(14, 19, 32);
        private static readonly Color BgCard = Color.FromArgb(22, 30, 48);
        private static readonly Color BgInput = Color.FromArgb(12, 17, 29);
        private static readonly Color BorderCol = Color.FromArgb(46, 60, 88);
        private static readonly Color TextMain = Color.FromArgb(241, 245, 249);
        private static readonly Color TextSub = Color.FromArgb(148, 163, 184);
        private static readonly Color AccentBlue = Color.FromArgb(56, 189, 248);
        private static readonly Color AccentGreen = Color.FromArgb(34, 197, 94);
        private static readonly Color AccentRed = Color.FromArgb(239, 68, 68);
        private static readonly Color AccentAmber = Color.FromArgb(250, 204, 21);

        public MainForm()
        {
            _proxy = new MultiWanProxyServer(_pool);
            _downloader = new TurboDownloader(_pool);
            _chromeBridge = new ChromeBridgeServer(_pool, OnChromeDownloadReceived);

            Text = "NetMerger — Universal Windows Multi-WAN Combiner";
            Size = new Size(1060, 710);
            MinimumSize = new Size(920, 620);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = BgDark;
            ForeColor = TextMain;
            Font = new Font("Segoe UI", 9.5f);
            Icon = CreateAppIcon();

            BuildUi();
            BuildTray();

            _pool.RefreshAdapters();
            PopulateAdaptersGrid();
            UpdateSystemProxyLabel();

            try { _chromeBridge.Start(10810); } catch { }

            _uiTimer = new System.Windows.Forms.Timer { Interval = 1000 };
            _uiTimer.Tick += OnUiTick;
            _uiTimer.Start();

            FormClosing += OnFormClosing;
        }

        private void BuildUi()
        {
            // Header bar
            var topBar = new Panel
            {
                Dock = DockStyle.Top,
                Height = 62,
                BackColor = BgCard,
                Padding = new Padding(16, 10, 16, 10)
            };

            var lblTitle = new Label
            {
                Text = "NET MERGER  —  UNIVERSAL MULTI-WAN COMBINER",
                Font = new Font("Segoe UI", 13f, FontStyle.Bold),
                ForeColor = AccentBlue,
                AutoSize = true,
                Location = new Point(16, 8)
            };
            var lblSub = new Label
            {
                Text = "Combine Wi-Fi + USB Mobile Hotspot + Ethernet for browsers, downloads, uploads, and desktop software",
                Font = new Font("Segoe UI", 8.8f),
                ForeColor = TextSub,
                AutoSize = true,
                Location = new Point(17, 34)
            };

            _lblStatusBanner = new Label
            {
                Text = "STOPPED  •  Ready to merge connections",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                ForeColor = AccentAmber,
                AutoSize = true,
                Anchor = AnchorStyles.Top | AnchorStyles.Right,
                Location = new Point(660, 20)
            };

            topBar.Controls.Add(lblTitle);
            topBar.Controls.Add(lblSub);
            topBar.Controls.Add(_lblStatusBanner);
            topBar.Resize += (s, e) =>
            {
                _lblStatusBanner.Left = Math.Max(480, topBar.Width - _lblStatusBanner.Width - 18);
            };

            // Tabs
            _tabs = new TabControl
            {
                Dock = DockStyle.Fill,
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold)
            };

            var tabDash = new TabPage("⚡ Merger Dashboard") { BackColor = BgDark, Padding = new Padding(12) };
            var tabDl = new TabPage("🚀 Multi-WAN Downloader") { BackColor = BgDark, Padding = new Padding(14) };
            var tabSys = new TabPage("🌐 System & Software Setup") { BackColor = BgDark, Padding = new Padding(14) };
            var tabLog = new TabPage("📜 Live Routing Log") { BackColor = BgDark, Padding = new Padding(12) };

            BuildDashboardTab(tabDash);
            BuildDownloaderTab(tabDl);
            BuildSystemTab(tabSys);
            BuildLogTab(tabLog);

            _tabs.TabPages.Add(tabDash);
            _tabs.TabPages.Add(tabDl);
            _tabs.TabPages.Add(tabSys);
            _tabs.TabPages.Add(tabLog);

            Controls.Add(_tabs);
            Controls.Add(topBar);
        }

        private void BuildDashboardTab(TabPage page)
        {
            // KPI Row
            var kpiRow = new TableLayoutPanel
            {
                Dock = DockStyle.Top,
                Height = 82,
                ColumnCount = 4,
                RowCount = 1,
                BackColor = BgDark,
                Margin = new Padding(0, 0, 0, 10)
            };
            for (int i = 0; i < 4; i++) kpiRow.ColumnStyles.Add(new ColumnStyle(SizeType.Percent, 25f));

            _lblDownSpeed = MakeKpiCard(kpiRow, 0, "COMBINED DOWNLOAD", "0.00 Mbps", AccentBlue);
            _lblUpSpeed = MakeKpiCard(kpiRow, 1, "COMBINED UPLOAD", "0.00 Mbps", AccentGreen);
            _lblConns = MakeKpiCard(kpiRow, 2, "ACTIVE CONNECTIONS", "0", AccentAmber);
            _lblTotalData = MakeKpiCard(kpiRow, 3, "TOTAL MERGED DATA", "0 B", TextMain);

            // Controls panel
            var ctrlPanel = new Panel
            {
                Dock = DockStyle.Top,
                Height = 96,
                BackColor = BgCard,
                Padding = new Padding(12, 10, 12, 10)
            };

            _btnToggle = new Button
            {
                Text = "▶  START MERGING",
                Font = new Font("Segoe UI", 10.5f, FontStyle.Bold),
                BackColor = Color.FromArgb(22, 163, 74),
                ForeColor = Color.White,
                FlatStyle = FlatStyle.Flat,
                Size = new Size(195, 42),
                Location = new Point(12, 12),
                Cursor = Cursors.Hand
            };
            _btnToggle.FlatAppearance.BorderSize = 0;
            _btnToggle.Click += (s, e) => ToggleMerging();

            var lblMode = new Label { Text = "Balance Mode:", ForeColor = TextSub, AutoSize = true, Location = new Point(222, 10) };
            _cmbMode = new ComboBox
            {
                DropDownStyle = ComboBoxStyle.DropDownList,
                BackColor = BgInput,
                ForeColor = TextMain,
                Location = new Point(222, 29),
                Width = 175
            };
            _cmbMode.Items.AddRange(new object[] { "Weighted Balance (Best)", "Round-Robin", "Failover Backup Only" });
            _cmbMode.SelectedIndex = 0;
            _cmbMode.SelectedIndexChanged += (s, e) => _pool.Mode = (MergeMode)_cmbMode.SelectedIndex;

            var lblHp = new Label { Text = "HTTP/S Port:", ForeColor = TextSub, AutoSize = true, Location = new Point(412, 10) };
            _numHttpPort = new NumericUpDown
            {
                Minimum = 1024, Maximum = 65000, Value = 10808,
                BackColor = BgInput, ForeColor = TextMain,
                Location = new Point(412, 29), Width = 78
            };

            var lblSp = new Label { Text = "SOCKS5 Port:", ForeColor = TextSub, AutoSize = true, Location = new Point(502, 10) };
            _numSocksPort = new NumericUpDown
            {
                Minimum = 1024, Maximum = 65000, Value = 10809,
                BackColor = BgInput, ForeColor = TextMain,
                Location = new Point(502, 29), Width = 78
            };

            _btnRefresh = new Button
            {
                Text = "↻ Refresh Adapters",
                BackColor = Color.FromArgb(30, 41, 59),
                ForeColor = TextMain,
                FlatStyle = FlatStyle.Flat,
                Size = new Size(150, 32),
                Location = new Point(598, 23),
                Cursor = Cursors.Hand
            };
            _btnRefresh.FlatAppearance.BorderColor = BorderCol;
            _btnRefresh.Click += (s, e) =>
            {
                _pool.RefreshAdapters();
                PopulateAdaptersGrid();
            };

            _chkSystemProxy = new CheckBox
            {
                Text = "Auto-Enable Windows System Proxy (Routes Chrome, Edge, IDM, Discord, VS Code & desktop apps)",
                Checked = true,
                AutoSize = true,
                ForeColor = TextMain,
                Location = new Point(14, 64)
            };

            _chkSticky = new CheckBox
            {
                Text = "Sticky Domains (Banking / Login Safe)",
                Checked = false,
                AutoSize = true,
                ForeColor = AccentAmber,
                Location = new Point(660, 64)
            };
            _chkSticky.CheckedChanged += (s, e) => _pool.StickyHost = _chkSticky.Checked;

            ctrlPanel.Controls.AddRange(new Control[]
            {
                _btnToggle, lblMode, _cmbMode, lblHp, _numHttpPort, lblSp, _numSocksPort,
                _btnRefresh, _chkSystemProxy, _chkSticky
            });

            // Live speed graph
            _graphPanel = new DoubleBufferedPanel
            {
                Dock = DockStyle.Bottom,
                Height = 128,
                BackColor = BgCard
            };
            _graphPanel.Paint += OnPaintGraph;

            // Adapters Grid
            _gridAdapters = new DataGridView
            {
                Dock = DockStyle.Fill,
                BackgroundColor = BgInput,
                BorderStyle = BorderStyle.FixedSingle,
                GridColor = BorderCol,
                RowHeadersVisible = false,
                AllowUserToAddRows = false,
                AllowUserToDeleteRows = false,
                AllowUserToResizeRows = false,
                SelectionMode = DataGridViewSelectionMode.FullRowSelect,
                AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                EnableHeadersVisualStyles = false
            };
            _gridAdapters.ColumnHeadersDefaultCellStyle.BackColor = BgCard;
            _gridAdapters.ColumnHeadersDefaultCellStyle.ForeColor = AccentBlue;
            _gridAdapters.ColumnHeadersDefaultCellStyle.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            _gridAdapters.ColumnHeadersHeight = 32;
            _gridAdapters.DefaultCellStyle.BackColor = BgInput;
            _gridAdapters.DefaultCellStyle.ForeColor = TextMain;
            _gridAdapters.DefaultCellStyle.SelectionBackColor = Color.FromArgb(30, 58, 95);
            _gridAdapters.DefaultCellStyle.SelectionForeColor = Color.White;
            _gridAdapters.RowTemplate.Height = 30;

            var colUse = new DataGridViewCheckBoxColumn { Name = "Use", HeaderText = "Merge", FillWeight = 45 };
            var colName = new DataGridViewTextBoxColumn { Name = "Name", HeaderText = "Network Adapter", ReadOnly = true, FillWeight = 135 };
            var colIp = new DataGridViewTextBoxColumn { Name = "LocalIp", HeaderText = "Local IPv4", ReadOnly = true, FillWeight = 95 };
            var colGw = new DataGridViewTextBoxColumn { Name = "Gateway", HeaderText = "Gateway", ReadOnly = true, FillWeight = 95 };
            var colWeight = new DataGridViewTextBoxColumn { Name = "Weight", HeaderText = "Weight (1-10)", FillWeight = 70 };
            var colDown = new DataGridViewTextBoxColumn { Name = "Down", HeaderText = "Live Down", ReadOnly = true, FillWeight = 85 };
            var colUp = new DataGridViewTextBoxColumn { Name = "Up", HeaderText = "Live Up", ReadOnly = true, FillWeight = 85 };
            var colConns = new DataGridViewTextBoxColumn { Name = "Conns", HeaderText = "Active", ReadOnly = true, FillWeight = 55 };
            var colState = new DataGridViewTextBoxColumn { Name = "State", HeaderText = "Status", ReadOnly = true, FillWeight = 75 };

            _gridAdapters.Columns.AddRange(new DataGridViewColumn[]
            {
                colUse, colName, colIp, colGw, colWeight, colDown, colUp, colConns, colState
            });
            _gridAdapters.CurrentCellDirtyStateChanged += (s, e) =>
            {
                if (_gridAdapters.IsCurrentCellDirty && _gridAdapters.CurrentCell is DataGridViewCheckBoxCell)
                    _gridAdapters.CommitEdit(DataGridViewDataErrorContexts.Commit);
            };
            _gridAdapters.CellValueChanged += OnAdapterCellChanged;

            var spacer1 = new Panel { Dock = DockStyle.Top, Height = 10, BackColor = BgDark };
            var spacer2 = new Panel { Dock = DockStyle.Top, Height = 10, BackColor = BgDark };
            var spacer3 = new Panel { Dock = DockStyle.Bottom, Height = 10, BackColor = BgDark };

            page.Controls.Add(_gridAdapters);
            page.Controls.Add(spacer2);
            page.Controls.Add(ctrlPanel);
            page.Controls.Add(spacer1);
            page.Controls.Add(kpiRow);
            page.Controls.Add(spacer3);
            page.Controls.Add(_graphPanel);
        }

        private void BuildDownloaderTab(TabPage page)
        {
            var card = new Panel
            {
                Dock = DockStyle.Top,
                Height = 250,
                BackColor = BgCard,
                Padding = new Padding(16)
            };

            var info = new Label
            {
                Text = "MULTI-WAN TURBO DOWNLOADER (Splits a single file across Wi-Fi + USB Hotspot + Ethernet simultaneously)",
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                ForeColor = AccentBlue,
                AutoSize = true,
                Location = new Point(16, 14)
            };

            var lblUrl = new Label { Text = "Direct Download URL (HTTP / HTTPS):", ForeColor = TextSub, AutoSize = true, Location = new Point(16, 46) };
            _txtUrl = new TextBox
            {
                BackColor = BgInput, ForeColor = TextMain, BorderStyle = BorderStyle.FixedSingle,
                Location = new Point(16, 66), Width = 960, Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };

            var lblDir = new Label { Text = "Save Folder:", ForeColor = TextSub, AutoSize = true, Location = new Point(16, 102) };
            _txtSaveDir = new TextBox
            {
                Text = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads"),
                BackColor = BgInput, ForeColor = TextMain, BorderStyle = BorderStyle.FixedSingle,
                Location = new Point(16, 122), Width = 620
            };

            var btnBrowse = new Button
            {
                Text = "Browse...",
                BackColor = Color.FromArgb(30, 41, 59), ForeColor = TextMain, FlatStyle = FlatStyle.Flat,
                Location = new Point(646, 120), Size = new Size(92, 26)
            };
            btnBrowse.Click += (s, e) =>
            {
                using (var fbd = new FolderBrowserDialog { SelectedPath = _txtSaveDir.Text })
                {
                    if (fbd.ShowDialog() == DialogResult.OK) _txtSaveDir.Text = fbd.SelectedPath;
                }
            };

            var lblChunks = new Label { Text = "Parallel Chunks:", ForeColor = TextSub, AutoSize = true, Location = new Point(756, 102) };
            _cmbChunks = new ComboBox
            {
                DropDownStyle = ComboBoxStyle.DropDownList,
                BackColor = BgInput, ForeColor = TextMain,
                Location = new Point(756, 121), Width = 130
            };
            _cmbChunks.Items.AddRange(new object[] { "4 Chunks", "8 Chunks", "12 Chunks (Best)", "16 Chunks (Max)" });
            _cmbChunks.SelectedIndex = 2;

            _btnDownload = new Button
            {
                Text = "⬇  Download Across All Selected Adapters",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                BackColor = Color.FromArgb(14, 165, 233), ForeColor = Color.White, FlatStyle = FlatStyle.Flat,
                Location = new Point(16, 162), Size = new Size(290, 36), Cursor = Cursors.Hand
            };
            _btnDownload.FlatAppearance.BorderSize = 0;
            _btnDownload.Click += OnStartTurboDownload;

            _btnCancelDl = new Button
            {
                Text = "Cancel All",
                BackColor = Color.FromArgb(127, 29, 29), ForeColor = Color.White, FlatStyle = FlatStyle.Flat,
                Location = new Point(316, 162), Size = new Size(95, 36), Enabled = false
            };
            _btnCancelDl.FlatAppearance.BorderSize = 0;
            _btnCancelDl.Click += (s, e) => { try { if (_dlCts != null) _dlCts.Cancel(); } catch { } };

            var btnChromeExt = new Button
            {
                Text = "🧩 Open Chrome Extension Folder",
                BackColor = Color.FromArgb(30, 58, 138), ForeColor = Color.White, FlatStyle = FlatStyle.Flat,
                Location = new Point(425, 162), Size = new Size(230, 36), Cursor = Cursors.Hand
            };
            btnChromeExt.FlatAppearance.BorderSize = 0;
            btnChromeExt.Click += (s, e) =>
            {
                string extDir = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "chrome-extension");
                if (Directory.Exists(extDir)) Process.Start("explorer.exe", extDir);
                MessageBox.Show(
                    "To auto-accelerate ALL Chrome downloads at merged Multi-WAN speed:\r\n\r\n" +
                    "1. Open Chrome and go to:  chrome://extensions\r\n" +
                    "2. Turn ON 'Developer mode' (top-right)\r\n" +
                    "3. Click 'Load unpacked' and select this chrome-extension folder\r\n\r\n" +
                    "Now every Chrome download automatically splits across ALL your internet connections!",
                    "NetMerger Chrome Extension Setup", MessageBoxButtons.OK, MessageBoxIcon.Information);
            };

            var btnOpenDl = new Button
            {
                Text = "📂 Open Downloads",
                BackColor = Color.FromArgb(30, 41, 59), ForeColor = TextMain, FlatStyle = FlatStyle.Flat,
                Location = new Point(665, 162), Size = new Size(155, 36), Cursor = Cursors.Hand
            };
            btnOpenDl.FlatAppearance.BorderColor = BorderCol;
            btnOpenDl.Click += (s, e) =>
            {
                string dir = _txtSaveDir.Text.Trim();
                if (Directory.Exists(dir)) Process.Start("explorer.exe", dir);
            };

            _progDl = new ProgressBar
            {
                Location = new Point(16, 208),
                Size = new Size(960, 18),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };

            _lblDlStatus = new Label
            {
                Text = "Chrome Bridge READY on 127.0.0.1:10810  •  Paste a URL above OR install the Chrome Extension to auto-accelerate Chrome downloads!",
                ForeColor = AccentGreen,
                AutoSize = true,
                Location = new Point(16, 230)
            };

            card.Controls.AddRange(new Control[]
            {
                info, lblUrl, _txtUrl, lblDir, _txtSaveDir, btnBrowse, lblChunks, _cmbChunks,
                _btnDownload, _btnCancelDl, btnChromeExt, btnOpenDl, _progDl, _lblDlStatus
            });

            _gridDownloads = new DataGridView
            {
                Dock = DockStyle.Fill,
                BackgroundColor = BgInput,
                BorderStyle = BorderStyle.FixedSingle,
                GridColor = BorderCol,
                RowHeadersVisible = false,
                ReadOnly = true,
                AllowUserToAddRows = false,
                AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                EnableHeadersVisualStyles = false
            };
            _gridDownloads.ColumnHeadersDefaultCellStyle.BackColor = BgCard;
            _gridDownloads.ColumnHeadersDefaultCellStyle.ForeColor = AccentBlue;
            _gridDownloads.ColumnHeadersDefaultCellStyle.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            _gridDownloads.ColumnHeadersHeight = 30;
            _gridDownloads.DefaultCellStyle.BackColor = BgInput;
            _gridDownloads.DefaultCellStyle.ForeColor = TextMain;
            _gridDownloads.RowTemplate.Height = 28;
            _gridDownloads.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "File / Source", FillWeight = 180 });
            _gridDownloads.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Progress", FillWeight = 90 });
            _gridDownloads.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Merged Speed", FillWeight = 95 });
            _gridDownloads.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Status", FillWeight = 170 });

            var spDl = new Panel { Dock = DockStyle.Top, Height = 10, BackColor = BgDark };
            page.Controls.Add(_gridDownloads);
            page.Controls.Add(spDl);
            page.Controls.Add(card);
        }

        private void BuildSystemTab(TabPage page)
        {
            var card1 = new Panel
            {
                Dock = DockStyle.Top,
                Height = 195,
                BackColor = BgCard,
                Padding = new Padding(16)
            };

            var h1 = new Label
            {
                Text = "SYSTEM-WIDE ROUTING & SOFTWARE INTEGRATION",
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                ForeColor = AccentBlue, AutoSize = true, Location = new Point(16, 12)
            };

            _lblSysProxyState = new Label
            {
                Text = "Windows System Proxy: Checking...",
                ForeColor = AccentAmber, AutoSize = true, Location = new Point(16, 38)
            };

            _btnEqualizeMetrics = new Button
            {
                Text = "⚖ Equalize Adapter Route Metrics (Admin)",
                BackColor = Color.FromArgb(30, 58, 138), ForeColor = Color.White, FlatStyle = FlatStyle.Flat,
                Location = new Point(16, 68), Size = new Size(275, 34), Cursor = Cursors.Hand
            };
            _btnEqualizeMetrics.FlatAppearance.BorderSize = 0;
            _btnEqualizeMetrics.Click += (s, e) =>
            {
                var names = _pool.GetSnapshot().Where(a => a.Enabled).Select(a => a.Name).ToList();
                string res = SystemProxyManager.SetAdapterMetrics(names, 15);
                MessageBox.Show(res, "Adapter Route Metrics", MessageBoxButtons.OK, MessageBoxIcon.Information);
            };

            _btnRestoreMetrics = new Button
            {
                Text = "↺ Restore Auto Metrics (Admin)",
                BackColor = Color.FromArgb(30, 41, 59), ForeColor = TextMain, FlatStyle = FlatStyle.Flat,
                Location = new Point(302, 68), Size = new Size(215, 34), Cursor = Cursors.Hand
            };
            _btnRestoreMetrics.FlatAppearance.BorderColor = BorderCol;
            _btnRestoreMetrics.Click += (s, e) =>
            {
                var names = _pool.GetSnapshot().Select(a => a.Name).ToList();
                string res = SystemProxyManager.SetAdapterMetrics(names, null);
                MessageBox.Show(res, "Adapter Route Metrics", MessageBoxButtons.OK, MessageBoxIcon.Information);
            };

            _btnCopyEnv = new Button
            {
                Text = "📋 Copy CLI / Dev Proxy Commands",
                BackColor = Color.FromArgb(15, 118, 110), ForeColor = Color.White, FlatStyle = FlatStyle.Flat,
                Location = new Point(528, 68), Size = new Size(235, 34), Cursor = Cursors.Hand
            };
            _btnCopyEnv.FlatAppearance.BorderSize = 0;
            _btnCopyEnv.Click += (s, e) =>
            {
                int hp = (int)_numHttpPort.Value;
                int sp = (int)_numSocksPort.Value;
                string txt =
                    "# PowerShell (pip, curl, node, python, yt-dlp, git, npm):\r\n" +
                    "$env:HTTP_PROXY=\"http://127.0.0.1:" + hp + "\"\r\n" +
                    "$env:HTTPS_PROXY=\"http://127.0.0.1:" + hp + "\"\r\n" +
                    "$env:ALL_PROXY=\"socks5://127.0.0.1:" + sp + "\"\r\n";
                Clipboard.SetText(txt);
                MessageBox.Show("Copied PowerShell proxy environment commands to clipboard!", "Copied", MessageBoxButtons.OK, MessageBoxIcon.Information);
            };

            var guide = new Label
            {
                Text =
                    "• Browsers (Chrome, Edge, Brave, Opera, Firefox 'Use System Proxy') & Windows Apps: Automatic when System Proxy is checked.\r\n" +
                    "• Downloaders & Uploaders (IDM, FDM, JDownloader, Cloud Sync): Use HTTP Proxy 127.0.0.1:10808 (or auto via System Proxy) + enable 8-16 connections for full merged speed!\r\n" +
                    "• Torrents / Telegram / OBS / SSH / Custom Apps: Set SOCKS5 Proxy = 127.0.0.1 : 10809 (No Auth).\r\n" +
                    "• Note: Local Multi-WAN merging combines full bandwidth across parallel connections (downloads, uploads, streaming, multi-tab browsing). True single-stream/UDP packet bonding requires an external cloud VPN server.",
                ForeColor = TextSub,
                Location = new Point(16, 112),
                Size = new Size(960, 76),
                Anchor = AnchorStyles.Top | AnchorStyles.Left | AnchorStyles.Right
            };

            card1.Controls.AddRange(new Control[] { h1, _lblSysProxyState, _btnEqualizeMetrics, _btnRestoreMetrics, _btnCopyEnv, guide });

            // Speed test card
            var card2 = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = BgCard,
                Padding = new Padding(16)
            };
            var h2 = new Label
            {
                Text = "COMBINED MULTI-WAN SPEED TEST",
                Font = new Font("Segoe UI", 10f, FontStyle.Bold),
                ForeColor = AccentGreen, AutoSize = true, Location = new Point(16, 14)
            };
            _btnSpeedTest = new Button
            {
                Text = "⚡ Run Combined Speed Test (All Selected Adapters)",
                Font = new Font("Segoe UI", 9.5f, FontStyle.Bold),
                BackColor = Color.FromArgb(22, 163, 74), ForeColor = Color.White, FlatStyle = FlatStyle.Flat,
                Location = new Point(16, 44), Size = new Size(340, 34), Cursor = Cursors.Hand
            };
            _btnSpeedTest.FlatAppearance.BorderSize = 0;
            _btnSpeedTest.Click += OnRunSpeedTest;

            _txtSpeedResult = new TextBox
            {
                Multiline = true, ReadOnly = true, ScrollBars = ScrollBars.Vertical,
                BackColor = BgInput, ForeColor = TextMain, Font = new Font("Consolas", 9.5f),
                Location = new Point(16, 88), Size = new Size(960, 160),
                Anchor = AnchorStyles.Top | AnchorStyles.Bottom | AnchorStyles.Left | AnchorStyles.Right,
                Text = "Click 'Run Combined Speed Test' to test all enabled adapters simultaneously."
            };

            card2.Controls.AddRange(new Control[] { h2, _btnSpeedTest, _txtSpeedResult });

            var spc = new Panel { Dock = DockStyle.Top, Height = 12, BackColor = BgDark };
            page.Controls.Add(card2);
            page.Controls.Add(spc);
            page.Controls.Add(card1);
        }

        private void BuildLogTab(TabPage page)
        {
            _gridLogs = new DataGridView
            {
                Dock = DockStyle.Fill,
                BackgroundColor = BgInput,
                BorderStyle = BorderStyle.FixedSingle,
                GridColor = BorderCol,
                RowHeadersVisible = false,
                ReadOnly = true,
                AllowUserToAddRows = false,
                AutoSizeColumnsMode = DataGridViewAutoSizeColumnsMode.Fill,
                EnableHeadersVisualStyles = false
            };
            _gridLogs.ColumnHeadersDefaultCellStyle.BackColor = BgCard;
            _gridLogs.ColumnHeadersDefaultCellStyle.ForeColor = AccentBlue;
            _gridLogs.ColumnHeadersDefaultCellStyle.Font = new Font("Segoe UI", 9f, FontStyle.Bold);
            _gridLogs.ColumnHeadersHeight = 30;
            _gridLogs.DefaultCellStyle.BackColor = BgInput;
            _gridLogs.DefaultCellStyle.ForeColor = TextMain;
            _gridLogs.RowTemplate.Height = 25;

            _gridLogs.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Time", FillWeight = 65 });
            _gridLogs.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Proto", FillWeight = 55 });
            _gridLogs.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Destination", FillWeight = 220 });
            _gridLogs.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Routed Via Adapter", FillWeight = 120 });
            _gridLogs.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Local IP", FillWeight = 85 });
            _gridLogs.Columns.Add(new DataGridViewTextBoxColumn { HeaderText = "Status", FillWeight = 60 });

            page.Controls.Add(_gridLogs);
        }

        private Label MakeKpiCard(TableLayoutPanel parent, int col, string title, string initialVal, Color valColor)
        {
            var card = new Panel
            {
                Dock = DockStyle.Fill,
                BackColor = BgCard,
                Margin = new Padding(col == 0 ? 0 : 6, 0, col == 3 ? 0 : 6, 0),
                Padding = new Padding(12, 8, 12, 8)
            };
            var lblT = new Label
            {
                Text = title,
                Font = new Font("Segoe UI", 8f, FontStyle.Bold),
                ForeColor = TextSub,
                AutoSize = true,
                Location = new Point(12, 10)
            };
            var lblV = new Label
            {
                Text = initialVal,
                Font = new Font("Segoe UI", 16f, FontStyle.Bold),
                ForeColor = valColor,
                AutoSize = true,
                Location = new Point(10, 32)
            };
            card.Controls.Add(lblT);
            card.Controls.Add(lblV);
            parent.Controls.Add(card, col, 0);
            return lblV;
        }

        private void BuildTray()
        {
            var menu = new ContextMenuStrip();
            menu.Items.Add("Open NetMerger", null, (s, e) => ShowFromTray());
            _trayToggleItem = new ToolStripMenuItem("Start Merging", null, (s, e) => ToggleMerging());
            menu.Items.Add(_trayToggleItem);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add("Exit & Restore Proxy", null, (s, e) =>
            {
                _forceExit = true;
                Close();
            });

            _tray = new NotifyIcon
            {
                Icon = Icon,
                Text = "NetMerger — Universal Multi-WAN Combiner",
                ContextMenuStrip = menu,
                Visible = true
            };
            _tray.DoubleClick += (s, e) => ShowFromTray();
        }

        private void ShowFromTray()
        {
            Show();
            WindowState = FormWindowState.Normal;
            Activate();
        }

        private void ToggleMerging()
        {
            if (_proxy.IsRunning)
            {
                StopMerging();
            }
            else
            {
                StartMerging();
            }
        }

        private void StartMerging()
        {
            try
            {
                var enabled = _pool.GetSnapshot().Where(a => a.Enabled).ToList();
                if (enabled.Count == 0)
                {
                    MessageBox.Show("Enable at least one active network adapter in the table first.", "NetMerger", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }

                int hp = (int)_numHttpPort.Value;
                int sp = (int)_numSocksPort.Value;
                if (hp == sp)
                {
                    MessageBox.Show("HTTP and SOCKS5 ports must be different.", "NetMerger", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                    return;
                }

                _pool.Mode = (MergeMode)_cmbMode.SelectedIndex;
                _pool.StickyHost = _chkSticky.Checked;
                _proxy.Start(hp, sp);

                if (_chkSystemProxy.Checked)
                {
                    SystemProxyManager.EnableMergedSystemProxy(hp);
                }

                _numHttpPort.Enabled = false;
                _numSocksPort.Enabled = false;
                _chkSystemProxy.Enabled = false;

                _btnToggle.Text = "⏹  STOP MERGING";
                _btnToggle.BackColor = AccentRed;
                _trayToggleItem.Text = "Stop Merging";
                _lblStatusBanner.Text = "ACTIVE (" + enabled.Count + " WAN)  •  HTTP 127.0.0.1:" + hp + "  |  SOCKS5 :" + sp;
                _lblStatusBanner.ForeColor = AccentGreen;
                _lblStatusBanner.Left = Math.Max(420, ClientSize.Width - _lblStatusBanner.Width - 18);
                UpdateSystemProxyLabel();
            }
            catch (Exception ex)
            {
                StopMerging();
                MessageBox.Show("Failed to start merger: " + ex.Message, "NetMerger Error", MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }

        private void StopMerging()
        {
            try { _proxy.Stop(); } catch { }
            SystemProxyManager.RestoreOriginalSystemProxy();

            _numHttpPort.Enabled = true;
            _numSocksPort.Enabled = true;
            _chkSystemProxy.Enabled = true;

            _btnToggle.Text = "▶  START MERGING";
            _btnToggle.BackColor = Color.FromArgb(22, 163, 74);
            _trayToggleItem.Text = "Start Merging";
            _lblStatusBanner.Text = "STOPPED  •  Windows proxy cleanly restored";
            _lblStatusBanner.ForeColor = AccentAmber;
            _lblStatusBanner.Left = Math.Max(420, ClientSize.Width - _lblStatusBanner.Width - 18);
            UpdateSystemProxyLabel();
        }

        private void UpdateSystemProxyLabel()
        {
            string srv;
            bool on = SystemProxyManager.IsSystemProxyEnabled(out srv);
            _lblSysProxyState.Text = on
                ? "Windows System Proxy: ENABLED (" + srv + ") — All browsers & proxy-aware software are routed through NetMerger!"
                : "Windows System Proxy: OFF (Direct connection — start merging with System Proxy checked to route all apps).";
            _lblSysProxyState.ForeColor = on ? AccentGreen : AccentAmber;
        }

        private void PopulateAdaptersGrid()
        {
            _updatingGrid = true;
            try
            {
                var list = _pool.GetSnapshot();
                _gridAdapters.Rows.Clear();
                foreach (var a in list)
                {
                    int idx = _gridAdapters.Rows.Add(
                        a.Enabled,
                        a.Name + " (" + a.LinkSpeedDisplay + ")",
                        a.LocalIp.ToString(),
                        a.Gateway,
                        a.Weight.ToString(),
                        FormatHelper.Speed(a.NicRxBps),
                        FormatHelper.Speed(a.NicTxBps),
                        a.ActiveConnections.ToString(),
                        a.IsDuplicateGateway ? a.DuplicateNote : (a.Healthy ? "Online" : "Failover")
                    );
                    _gridAdapters.Rows[idx].Tag = a.Id;
                }
            }
            finally
            {
                _updatingGrid = false;
            }
        }

        private void OnAdapterCellChanged(object sender, DataGridViewCellEventArgs e)
        {
            if (_updatingGrid || e.RowIndex < 0) return;
            string id = _gridAdapters.Rows[e.RowIndex].Tag as string;
            if (string.IsNullOrEmpty(id)) return;
            var adapter = _pool.GetSnapshot().FirstOrDefault(a => a.Id == id);
            if (adapter == null) return;

            if (e.ColumnIndex == 0)
            {
                adapter.Enabled = Convert.ToBoolean(_gridAdapters.Rows[e.RowIndex].Cells[0].Value);
            }
            else if (e.ColumnIndex == 4)
            {
                int w;
                if (int.TryParse(Convert.ToString(_gridAdapters.Rows[e.RowIndex].Cells[4].Value), out w))
                {
                    adapter.Weight = Math.Max(1, Math.Min(10, w));
                }
                _updatingGrid = true;
                _gridAdapters.Rows[e.RowIndex].Cells[4].Value = adapter.Weight.ToString();
                _updatingGrid = false;
            }
        }

        private void OnUiTick(object sender, EventArgs e)
        {
            DateTime now = DateTime.UtcNow;
            double dt = (now - _lastTick).TotalSeconds;
            _lastTick = now;

            _pool.SampleRates(dt);
            var adapters = _pool.GetSnapshot();

            double totalDown = 0;
            double totalUp = 0;
            int totalConns = 0;
            long totalMergedBytes = 0;

            foreach (var a in adapters)
            {
                if (a.Enabled)
                {
                    totalDown += Math.Max(a.ProxyRxBps, a.NicRxBps);
                    totalUp += Math.Max(a.ProxyTxBps, a.NicTxBps);
                }
                totalConns += a.ActiveConnections;
                totalMergedBytes += Interlocked.Read(ref a.ProxyRxBytes) + Interlocked.Read(ref a.ProxyTxBytes);
            }

            _lblDownSpeed.Text = FormatHelper.Speed(totalDown);
            _lblUpSpeed.Text = FormatHelper.Speed(totalUp);
            _lblConns.Text = totalConns.ToString();
            _lblTotalData.Text = FormatHelper.Bytes(totalMergedBytes);

            _downHistory.Add(totalDown);
            _upHistory.Add(totalUp);
            if (_downHistory.Count > MaxPoints) _downHistory.RemoveAt(0);
            if (_upHistory.Count > MaxPoints) _upHistory.RemoveAt(0);
            _graphPanel.Invalidate();

            // Update existing grid cells without breaking checkbox/weight edits
            _updatingGrid = true;
            try
            {
                var byId = adapters.ToDictionary(a => a.Id, a => a);
                for (int r = 0; r < _gridAdapters.Rows.Count; r++)
                {
                    string id = _gridAdapters.Rows[r].Tag as string;
                    WanAdapter a;
                    if (id == null || !byId.TryGetValue(id, out a)) continue;
                    _gridAdapters.Rows[r].Cells[5].Value = FormatHelper.Speed(Math.Max(a.ProxyRxBps, a.NicRxBps));
                    _gridAdapters.Rows[r].Cells[6].Value = FormatHelper.Speed(Math.Max(a.ProxyTxBps, a.NicTxBps));
                    _gridAdapters.Rows[r].Cells[7].Value = a.ActiveConnections.ToString();
                    _gridAdapters.Rows[r].Cells[8].Value = a.IsDuplicateGateway ? a.DuplicateNote : (a.Healthy ? "Online" : "Failover");
                }
            }
            finally
            {
                _updatingGrid = false;
            }

            // Refresh live logs tab only while selected
            if (_tabs.SelectedIndex == 3)
            {
                var logs = _pool.GetRecentLogs();
                _gridLogs.Rows.Clear();
                foreach (var l in logs.Take(80))
                {
                    _gridLogs.Rows.Add(l.Time.ToString("HH:mm:ss"), l.Protocol, l.Destination, l.AdapterName, l.LocalIp, l.Status);
                }
            }
        }

        private void OnPaintGraph(object sender, PaintEventArgs e)
        {
            var g = e.Graphics;
            g.SmoothingMode = SmoothingMode.AntiAlias;
            int w = _graphPanel.Width;
            int h = _graphPanel.Height;

            using (var penGrid = new Pen(Color.FromArgb(35, 48, 72)))
            {
                for (int i = 1; i <= 3; i++)
                {
                    int y = (h * i) / 4;
                    g.DrawLine(penGrid, 10, y, w - 10, y);
                }
            }

            double maxVal = 128 * 1024; // min 1 Mbps scale
            foreach (var v in _downHistory) if (v > maxVal) maxVal = v;
            foreach (var v in _upHistory) if (v > maxVal) maxVal = v;
            maxVal *= 1.15;

            DrawSeries(g, _downHistory, maxVal, AccentBlue, w, h);
            DrawSeries(g, _upHistory, maxVal, AccentGreen, w, h);

            using (var f = new Font("Segoe UI", 8.5f, FontStyle.Bold))
            using (var bBlue = new SolidBrush(AccentBlue))
            using (var bGreen = new SolidBrush(AccentGreen))
            using (var bSub = new SolidBrush(TextSub))
            {
                g.DrawString("● Combined Download", f, bBlue, 12, 8);
                g.DrawString("● Combined Upload", f, bGreen, 160, 8);
                g.DrawString("Scale: " + FormatHelper.Speed(maxVal), f, bSub, w - 140, 8);
            }
        }

        private static void DrawSeries(Graphics g, List<double> data, double maxVal, Color color, int w, int h)
        {
            if (data.Count < 2) return;
            var pts = new PointF[data.Count];
            float padX = 10f, topY = 28f, botY = h - 10f;
            float spanX = (w - 2 * padX) / Math.Max(1, MaxPoints - 1);
            int offset = MaxPoints - data.Count;

            for (int i = 0; i < data.Count; i++)
            {
                float x = padX + (offset + i) * spanX;
                float ratio = (float)Math.Min(1.0, data[i] / maxVal);
                float y = botY - ratio * (botY - topY);
                pts[i] = new PointF(x, y);
            }

            using (var pen = new Pen(color, 2.2f))
            {
                g.DrawLines(pen, pts);
            }
        }

        private void OnChromeDownloadReceived(DownloadRequestOptions opts)
        {
            if (InvokeRequired)
            {
                BeginInvoke(new Action<DownloadRequestOptions>(OnChromeDownloadReceived), opts);
                return;
            }
            if (string.IsNullOrWhiteSpace(opts.SaveFolder)) opts.SaveFolder = _txtSaveDir.Text.Trim();
            int[] chunkMap = { 4, 8, 12, 16 };
            opts.ChunkCount = chunkMap[Math.Max(0, _cmbChunks.SelectedIndex)];
            _tabs.SelectedIndex = 1;
            ShowFromTray();
            StartQueuedDownload(opts);
        }

        private void OnStartTurboDownload(object sender, EventArgs e)
        {
            string url = _txtUrl.Text.Trim();
            if (!url.StartsWith("http://", StringComparison.OrdinalIgnoreCase) &&
                !url.StartsWith("https://", StringComparison.OrdinalIgnoreCase))
            {
                MessageBox.Show("Enter a valid http:// or https:// download URL.", "Downloader", MessageBoxButtons.OK, MessageBoxIcon.Warning);
                return;
            }

            int[] chunkMap = { 4, 8, 12, 16 };
            var opts = new DownloadRequestOptions
            {
                Url = url,
                SaveFolder = _txtSaveDir.Text.Trim(),
                ChunkCount = chunkMap[Math.Max(0, _cmbChunks.SelectedIndex)]
            };
            StartQueuedDownload(opts);
        }

        private async void StartQueuedDownload(DownloadRequestOptions opts)
        {
            if (_dlCts == null || _dlCts.IsCancellationRequested) _dlCts = new CancellationTokenSource();
            _btnCancelDl.Enabled = true;

            string displayName = !string.IsNullOrWhiteSpace(opts.SuggestedFileName)
                ? Path.GetFileName(opts.SuggestedFileName)
                : opts.Url;
            int rowIdx = _gridDownloads.Rows.Add(displayName, "0%", "Starting...", "Connecting across all selected adapters...");

            var progress = new Progress<DownloadProgressInfo>(p =>
            {
                if (p.TotalBytes > 0)
                {
                    int pct = (int)Math.Min(100, (p.DownloadedBytes * 100L) / p.TotalBytes);
                    _progDl.Value = pct;
                    _gridDownloads.Rows[rowIdx].Cells[1].Value = pct + "% (" + FormatHelper.Bytes(p.DownloadedBytes) + " / " + FormatHelper.Bytes(p.TotalBytes) + ")";
                    _gridDownloads.Rows[rowIdx].Cells[2].Value = FormatHelper.Speed(p.SpeedBytesPerSec) + " (" + FormatHelper.BytesPerSec(p.SpeedBytesPerSec) + ")";
                    _gridDownloads.Rows[rowIdx].Cells[3].Value = p.StatusText;
                    _lblDlStatus.Text = p.StatusText + "  •  " + FormatHelper.Speed(p.SpeedBytesPerSec) + " (" + FormatHelper.BytesPerSec(p.SpeedBytesPerSec) + ")";
                }
                else
                {
                    _gridDownloads.Rows[rowIdx].Cells[3].Value = p.StatusText;
                    _lblDlStatus.Text = p.StatusText;
                }
            });

            try
            {
                string saved = await _downloader.DownloadMergedAsync(opts, progress, _dlCts.Token);
                _progDl.Value = 100;
                _gridDownloads.Rows[rowIdx].Cells[0].Value = Path.GetFileName(saved);
                _gridDownloads.Rows[rowIdx].Cells[1].Value = "100%";
                _gridDownloads.Rows[rowIdx].Cells[3].Value = "✅ Saved: " + saved;
                _lblDlStatus.Text = "✅ Saved merged file: " + saved;
            }
            catch (OperationCanceledException)
            {
                _gridDownloads.Rows[rowIdx].Cells[3].Value = "Canceled";
                _lblDlStatus.Text = "Download canceled.";
            }
            catch (Exception ex)
            {
                _gridDownloads.Rows[rowIdx].Cells[3].Value = "❌ " + ex.Message;
                _lblDlStatus.Text = "❌ Error: " + ex.Message;
            }
        }

        private async void OnRunSpeedTest(object sender, EventArgs e)
        {
            _btnSpeedTest.Enabled = false;
            _txtSpeedResult.Text = "Running 6-second multi-WAN speed benchmark across all enabled adapters...";
            try
            {
                string result = await _downloader.RunCombinedSpeedTestAsync(CancellationToken.None);
                _txtSpeedResult.Text = result;
            }
            catch (Exception ex)
            {
                _txtSpeedResult.Text = "Speed test error: " + ex.Message;
            }
            finally
            {
                _btnSpeedTest.Enabled = true;
            }
        }

        private void OnFormClosing(object sender, FormClosingEventArgs e)
        {
            if (!_forceExit && _proxy.IsRunning && e.CloseReason == CloseReason.UserClosing)
            {
                e.Cancel = true;
                Hide();
                _tray.ShowBalloonTip(2500, "NetMerger Running in Tray", "Multi-WAN merging stays active in the background. Right-click tray icon to stop or exit.", ToolTipIcon.Info);
                return;
            }

            StopMerging();
            try { _chromeBridge.Stop(); } catch { }
            if (_tray != null)
            {
                _tray.Visible = false;
                _tray.Dispose();
            }
        }

        private static Icon CreateAppIcon()
        {
            using (var bmp = new Bitmap(32, 32))
            using (var g = Graphics.FromImage(bmp))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.Clear(Color.FromArgb(14, 19, 32));
                using (var pen1 = new Pen(Color.FromArgb(56, 189, 248), 3f))
                using (var pen2 = new Pen(Color.FromArgb(34, 197, 94), 3f))
                {
                    g.DrawLine(pen1, 5, 8, 16, 16);
                    g.DrawLine(pen2, 5, 24, 16, 16);
                    g.DrawLine(pen1, 16, 16, 27, 16);
                    g.FillEllipse(Brushes.White, 13, 13, 6, 6);
                }
                return Icon.FromHandle(bmp.GetHicon());
            }
        }
    }

    internal class DoubleBufferedPanel : Panel
    {
        public DoubleBufferedPanel()
        {
            DoubleBuffered = true;
            ResizeRedraw = true;
        }
    }
}
