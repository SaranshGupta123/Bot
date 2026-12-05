// ============================================================================
// LOQFanControl - Native Lenovo LOQ / Legion Dual-Fan Control Suite
// Target Hardware: Lenovo LOQ 15IAX9 (83GS) & compatible Lenovo WMI laptops
// Uses official root\WMI interfaces (LENOVO_GAMEZONE_DATA, LENOVO_OTHER_METHOD,
// LENOVO_FAN_METHOD, LENOVO_FAN_TABLE_DATA) with built-in Thermal Safety Guard.
// Compiled cleanly with Windows .NET Framework 4.x csc.exe (C# 5.0 compatible).
// ============================================================================

using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Management;
using System.Security.Principal;
using System.Text;
using System.Windows.Forms;

namespace LOQFanControl
{
    public enum FanControlMode
    {
        BothLinked = 0,
        Fan1Only = 1,
        Fan2Only = 2,
        Independent = 3
    }

    public class FanTableEntry
    {
        public int Mode;
        public byte FanId;
        public byte SensorId;
        public int MinSpeed;
        public int MaxSpeed;
        public ushort[] FanSpeeds;
        public ushort[] Temps;
    }

    public class TelemetrySnapshot
    {
        public int Fan1Rpm;
        public int Fan2Rpm;
        public int CpuTemp;
        public int GpuTemp;
        public int SmartFanMode;
        public bool FullSpeedOn;
        public string Error;
    }

    public static class LenovoWmi
    {
        private const string WMI_NS = @"root\WMI";

        // Official Lenovo Capability IDs (LENOVO_OTHER_METHOD)
        public const uint CAP_FAN_FULL_SPEED = 0x04020000;
        public const uint CAP_CPU_FAN_SPEED  = 0x04030001;
        public const uint CAP_GPU_FAN_SPEED  = 0x04030002;
        public const uint CAP_CPU_TEMP       = 0x05040000;
        public const uint CAP_GPU_TEMP       = 0x05050000;

        // SmartFanMode constants (LENOVO_GAMEZONE_DATA)
        public const uint MODE_QUIET       = 1;
        public const uint MODE_BALANCE     = 2;
        public const uint MODE_PERFORMANCE = 3;
        public const uint MODE_CUSTOM      = 255;

        public static bool IsAdministrator()
        {
            try
            {
                WindowsIdentity id = WindowsIdentity.GetCurrent();
                WindowsPrincipal principal = new WindowsPrincipal(id);
                return principal.IsInRole(WindowsBuiltInRole.Administrator);
            }
            catch
            {
                return false;
            }
        }

        private static ManagementObject GetFirstInstance(string className)
        {
            ManagementScope scope = new ManagementScope(WMI_NS);
            scope.Connect();
            ObjectQuery query = new ObjectQuery("SELECT * FROM " + className);
            using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(scope, query))
            {
                foreach (ManagementObject obj in searcher.Get())
                {
                    return obj;
                }
            }
            return null;
        }

        public static int GetOtherFeature(uint capabilityId, out string err)
        {
            err = null;
            try
            {
                using (ManagementObject obj = GetFirstInstance("LENOVO_OTHER_METHOD"))
                {
                    if (obj == null)
                    {
                        err = "LENOVO_OTHER_METHOD not found";
                        return -1;
                    }
                    ManagementBaseObject inParams = obj.GetMethodParameters("GetFeatureValue");
                    inParams["IDs"] = capabilityId;
                    ManagementBaseObject outParams = obj.InvokeMethod("GetFeatureValue", inParams, null);
                    if (outParams != null && outParams["value"] != null)
                    {
                        return Convert.ToInt32(outParams["value"]);
                    }
                }
            }
            catch (Exception ex)
            {
                err = ex.Message;
            }
            return -1;
        }

        public static bool SetOtherFeature(uint capabilityId, uint value, out string err)
        {
            err = null;
            try
            {
                using (ManagementObject obj = GetFirstInstance("LENOVO_OTHER_METHOD"))
                {
                    if (obj == null)
                    {
                        err = "LENOVO_OTHER_METHOD not found";
                        return false;
                    }
                    ManagementBaseObject inParams = obj.GetMethodParameters("SetFeatureValue");
                    inParams["IDs"] = capabilityId;
                    inParams["value"] = value;
                    obj.InvokeMethod("SetFeatureValue", inParams, null);
                    return true;
                }
            }
            catch (Exception ex)
            {
                err = ex.Message;
                return false;
            }
        }

        public static int CallGameZoneGetter(string methodName, out string err)
        {
            err = null;
            try
            {
                using (ManagementObject obj = GetFirstInstance("LENOVO_GAMEZONE_DATA"))
                {
                    if (obj == null)
                    {
                        err = "LENOVO_GAMEZONE_DATA not found";
                        return -1;
                    }
                    ManagementBaseObject outParams = obj.InvokeMethod(methodName, null, null);
                    if (outParams != null && outParams["Data"] != null)
                    {
                        return Convert.ToInt32(outParams["Data"]);
                    }
                }
            }
            catch (Exception ex)
            {
                err = ex.Message;
            }
            return -1;
        }

        public static bool SetSmartFanMode(uint mode, out string err)
        {
            err = null;
            try
            {
                using (ManagementObject obj = GetFirstInstance("LENOVO_GAMEZONE_DATA"))
                {
                    if (obj == null)
                    {
                        err = "LENOVO_GAMEZONE_DATA not found";
                        return false;
                    }
                    ManagementBaseObject inParams = obj.GetMethodParameters("SetSmartFanMode");
                    inParams["Data"] = mode;
                    obj.InvokeMethod("SetSmartFanMode", inParams, null);
                    return true;
                }
            }
            catch (Exception ex)
            {
                err = ex.Message;
                return false;
            }
        }

        public static bool SetFanFullSpeed(bool enable, out string err)
        {
            return SetOtherFeature(CAP_FAN_FULL_SPEED, enable ? 1u : 0u, out err);
        }

        public static byte[] BuildFanTablePacket(byte fstm, byte fsid, uint fstl, ushort[] levels10)
        {
            byte[] buf = new byte[64];
            if (levels10 == null || levels10.Length != 10)
                throw new ArgumentException("Fan table requires exactly 10 levels.");

            using (MemoryStream ms = new MemoryStream(buf))
            {
                ms.WriteByte(fstm);
                ms.WriteByte(fsid);
                byte[] fstlBytes = BitConverter.GetBytes(fstl);
                ms.Write(fstlBytes, 0, 4);
                for (int i = 0; i < 10; i++)
                {
                    ushort clamped = levels10[i];
                    if (clamped > 10) clamped = 10;
                    byte[] lv = BitConverter.GetBytes(clamped);
                    ms.Write(lv, 0, 2);
                }
            }
            return buf;
        }

        public static bool SetFanTable(byte fsid, ushort[] levels10, out string err)
        {
            err = null;
            try
            {
                using (ManagementObject obj = GetFirstInstance("LENOVO_FAN_METHOD"))
                {
                    if (obj == null)
                    {
                        err = "LENOVO_FAN_METHOD not found";
                        return false;
                    }
                    byte[] packet = BuildFanTablePacket(1, fsid, 0u, levels10);
                    ManagementBaseObject inParams = obj.GetMethodParameters("Fan_Set_Table");
                    inParams["FanTable"] = packet;
                    obj.InvokeMethod("Fan_Set_Table", inParams, null);
                    return true;
                }
            }
            catch (Exception ex)
            {
                err = ex.Message;
                return false;
            }
        }

        public static List<FanTableEntry> ReadFanTables(out string err)
        {
            err = null;
            List<FanTableEntry> list = new List<FanTableEntry>();
            try
            {
                ManagementScope scope = new ManagementScope(WMI_NS);
                scope.Connect();
                ObjectQuery query = new ObjectQuery("SELECT * FROM LENOVO_FAN_TABLE_DATA");
                using (ManagementObjectSearcher searcher = new ManagementObjectSearcher(scope, query))
                {
                    foreach (ManagementObject obj in searcher.Get())
                    {
                        FanTableEntry e = new FanTableEntry();
                        try { e.Mode = Convert.ToInt32(obj["Mode"]); } catch { e.Mode = -1; }
                        try { e.FanId = Convert.ToByte(obj["Fan_Id"]); } catch { e.FanId = 0; }
                        try { e.SensorId = Convert.ToByte(obj["Sensor_ID"]); } catch { e.SensorId = 0; }
                        try { e.MinSpeed = Convert.ToInt32(obj["CurrentFanMinSpeed"]); } catch { e.MinSpeed = 0; }
                        try { e.MaxSpeed = Convert.ToInt32(obj["CurrentFanMaxSpeed"]); } catch { e.MaxSpeed = 0; }
                        try { e.FanSpeeds = obj["FanTable_Data"] as ushort[]; } catch { e.FanSpeeds = null; }
                        try { e.Temps = obj["SensorTable_Data"] as ushort[]; } catch { e.Temps = null; }
                        list.Add(e);
                    }
                }
            }
            catch (Exception ex)
            {
                err = ex.Message;
            }
            return list;
        }

        public static TelemetrySnapshot ReadTelemetry()
        {
            TelemetrySnapshot snap = new TelemetrySnapshot();
            string e1, e2, e3, e4, e5, e6;

            snap.Fan1Rpm = GetOtherFeature(CAP_CPU_FAN_SPEED, out e1);
            snap.Fan2Rpm = GetOtherFeature(CAP_GPU_FAN_SPEED, out e2);
            snap.CpuTemp = GetOtherFeature(CAP_CPU_TEMP, out e3);
            snap.GpuTemp = GetOtherFeature(CAP_GPU_TEMP, out e4);
            int fullSpd = GetOtherFeature(CAP_FAN_FULL_SPEED, out e5);
            snap.FullSpeedOn = (fullSpd > 0);
            snap.SmartFanMode = CallGameZoneGetter("GetSmartFanMode", out e6);

            // Fallback to LENOVO_GAMEZONE_DATA if LENOVO_OTHER_METHOD didn't return RPM/Temp
            string ef;
            if (snap.Fan1Rpm < 0) snap.Fan1Rpm = CallGameZoneGetter("GetFan1Speed", out ef);
            if (snap.Fan2Rpm < 0) snap.Fan2Rpm = CallGameZoneGetter("GetFan2Speed", out ef);
            if (snap.CpuTemp < 0) snap.CpuTemp = CallGameZoneGetter("GetCPUTemp", out ef);
            if (snap.GpuTemp < 0) snap.GpuTemp = CallGameZoneGetter("GetGPUTemp", out ef);

            if (e1 != null && snap.Fan1Rpm < 0 && snap.SmartFanMode < 0)
            {
                snap.Error = e1;
            }
            return snap;
        }

        public static string FormatModeName(int mode)
        {
            if (mode == 1) return "Quiet (1)";
            if (mode == 2) return "Balance (2)";
            if (mode == 3) return "Performance (3)";
            if (mode == 255) return "Custom / Manual (255)";
            if (mode < 0) return "Unavailable";
            return "Mode " + mode;
        }
    }

    public class MainForm : Form
    {
        private Label lblHeaderStatus;
        private Label lblFan1Rpm;
        private Label lblFan2Rpm;
        private Label lblCpuTemp;
        private Label lblGpuTemp;
        private ProgressBar barFan1;
        private ProgressBar barFan2;

        private RadioButton rbBothLinked;
        private RadioButton rbFan1Only;
        private RadioButton rbFan2Only;
        private RadioButton rbIndependent;

        private CheckBox chkFan1Enable;
        private TrackBar trkFan1;
        private Label lblFan1Target;

        private CheckBox chkFan2Enable;
        private TrackBar trkFan2;
        private Label lblFan2Target;

        private CheckBox chkSafetyGuard;
        private CheckBox chkRestoreOnExit;
        private CheckBox chkMaintainLoop;

        private TextBox txtLog;
        private Timer pollTimer;

        private bool customControlActive = false;
        private bool safetyTriggered = false;
        private int maxFan1Rpm = 5200;
        private int maxFan2Rpm = 5200;
        private int maintainCounter = 0;

        private readonly Color BgDark = Color.FromArgb(14, 16, 24);
        private readonly Color PanelDark = Color.FromArgb(22, 26, 38);
        private readonly Color AccentCyan = Color.FromArgb(0, 212, 255);
        private readonly Color AccentPink = Color.FromArgb(255, 56, 112);
        private readonly Color AccentGreen = Color.FromArgb(46, 213, 115);
        private readonly Color TextLight = Color.FromArgb(238, 242, 250);
        private readonly Color TextMute = Color.FromArgb(156, 166, 190);

        public MainForm()
        {
            Text = "LOQ Dual-Fan Controller — Lenovo LOQ 15IAX9 (WMI Native)";
            Size = new Size(840, 740);
            MinimumSize = new Size(780, 680);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = BgDark;
            ForeColor = TextLight;
            Font = new Font("Segoe UI", 9.5F, FontStyle.Regular);

            BuildUi();
            LoadHardwareTables();

            pollTimer = new Timer();
            pollTimer.Interval = 1200;
            pollTimer.Tick += new EventHandler(OnPollTick);
            pollTimer.Start();

            FormClosing += new FormClosingEventHandler(OnFormClosing);

            if (!LenovoWmi.IsAdministrator())
            {
                AppendLog("WARNING: Not running as Administrator! Right-click LOQFanControl.exe -> Run as administrator.");
            }
            else
            {
                AppendLog("Connected with Administrator privileges to Lenovo root\\WMI.");
            }
            RefreshTelemetry();
        }

        private Panel CreateCard(int x, int y, int w, int h)
        {
            Panel p = new Panel();
            p.Location = new Point(x, y);
            p.Size = new Size(w, h);
            p.BackColor = PanelDark;
            p.BorderStyle = BorderStyle.FixedSingle;
            return p;
        }

        private Button CreateBtn(string text, int x, int y, int w, int h, Color bg)
        {
            Button b = new Button();
            b.Text = text;
            b.Location = new Point(x, y);
            b.Size = new Size(w, h);
            b.FlatStyle = FlatStyle.Flat;
            b.FlatAppearance.BorderColor = Color.FromArgb(60, 72, 98);
            b.FlatAppearance.BorderSize = 1;
            b.BackColor = bg;
            b.ForeColor = Color.White;
            b.Font = new Font("Segoe UI", 9.2F, FontStyle.Bold);
            b.Cursor = Cursors.Hand;
            return b;
        }

        private void BuildUi()
        {
            // Top Header
            Label lblTitle = new Label();
            lblTitle.Text = "LENOVO LOQ DUAL-FAN CONTROLLER";
            lblTitle.Font = new Font("Segoe UI", 15F, FontStyle.Bold);
            lblTitle.ForeColor = AccentCyan;
            lblTitle.Location = new Point(18, 12);
            lblTitle.AutoSize = true;
            Controls.Add(lblTitle);

            lblHeaderStatus = new Label();
            lblHeaderStatus.Text = "Mode: Reading WMI...";
            lblHeaderStatus.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
            lblHeaderStatus.ForeColor = TextMute;
            lblHeaderStatus.Location = new Point(20, 42);
            lblHeaderStatus.Size = new Size(780, 22);
            Controls.Add(lblHeaderStatus);

            // Live Telemetry Row (Fan 1 & Fan 2 cards)
            Panel cardFan1 = CreateCard(18, 72, 386, 112);
            Controls.Add(cardFan1);

            Label l1 = new Label();
            l1.Text = "FAN 1 (CPU COOLING FAN)";
            l1.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            l1.ForeColor = AccentCyan;
            l1.Location = new Point(14, 10);
            l1.AutoSize = true;
            cardFan1.Controls.Add(l1);

            lblFan1Rpm = new Label();
            lblFan1Rpm.Text = "-- RPM";
            lblFan1Rpm.Font = new Font("Segoe UI", 18F, FontStyle.Bold);
            lblFan1Rpm.ForeColor = Color.White;
            lblFan1Rpm.Location = new Point(14, 32);
            lblFan1Rpm.Size = new Size(190, 34);
            cardFan1.Controls.Add(lblFan1Rpm);

            lblCpuTemp = new Label();
            lblCpuTemp.Text = "CPU: -- °C";
            lblCpuTemp.Font = new Font("Segoe UI", 12F, FontStyle.Bold);
            lblCpuTemp.ForeColor = AccentGreen;
            lblCpuTemp.TextAlign = ContentAlignment.MiddleRight;
            lblCpuTemp.Location = new Point(215, 36);
            lblCpuTemp.Size = new Size(155, 28);
            cardFan1.Controls.Add(lblCpuTemp);

            barFan1 = new ProgressBar();
            barFan1.Location = new Point(14, 76);
            barFan1.Size = new Size(356, 18);
            barFan1.Minimum = 0;
            barFan1.Maximum = 100;
            cardFan1.Controls.Add(barFan1);

            Panel cardFan2 = CreateCard(418, 72, 386, 112);
            Controls.Add(cardFan2);

            Label l2 = new Label();
            l2.Text = "FAN 2 (GPU / RTX 4050 FAN)";
            l2.Font = new Font("Segoe UI", 9F, FontStyle.Bold);
            l2.ForeColor = AccentPink;
            l2.Location = new Point(14, 10);
            l2.AutoSize = true;
            cardFan2.Controls.Add(l2);

            lblFan2Rpm = new Label();
            lblFan2Rpm.Text = "-- RPM";
            lblFan2Rpm.Font = new Font("Segoe UI", 18F, FontStyle.Bold);
            lblFan2Rpm.ForeColor = Color.White;
            lblFan2Rpm.Location = new Point(14, 32);
            lblFan2Rpm.Size = new Size(190, 34);
            cardFan2.Controls.Add(lblFan2Rpm);

            lblGpuTemp = new Label();
            lblGpuTemp.Text = "GPU: -- °C";
            lblGpuTemp.Font = new Font("Segoe UI", 12F, FontStyle.Bold);
            lblGpuTemp.ForeColor = AccentGreen;
            lblGpuTemp.TextAlign = ContentAlignment.MiddleRight;
            lblGpuTemp.Location = new Point(215, 36);
            lblGpuTemp.Size = new Size(155, 28);
            cardFan2.Controls.Add(lblGpuTemp);

            barFan2 = new ProgressBar();
            barFan2.Location = new Point(14, 76);
            barFan2.Size = new Size(356, 18);
            barFan2.Minimum = 0;
            barFan2.Maximum = 100;
            cardFan2.Controls.Add(barFan2);

            // Quick Preset Row
            Panel cardPresets = CreateCard(18, 196, 786, 72);
            Controls.Add(cardPresets);

            Label lp = new Label();
            lp.Text = "QUICK MODES (INSTANT APPLY)";
            lp.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            lp.ForeColor = TextMute;
            lp.Location = new Point(14, 8);
            lp.AutoSize = true;
            cardPresets.Controls.Add(lp);

            Button btnSilent = CreateBtn("0 RPM / Silent", 14, 29, 138, 32, Color.FromArgb(38, 48, 72));
            btnSilent.Click += new EventHandler(OnPresetSilent);
            cardPresets.Controls.Add(btnSilent);

            Button btnQuiet = CreateBtn("Lenovo Quiet", 160, 29, 128, 32, Color.FromArgb(38, 60, 82));
            btnQuiet.Click += new EventHandler(OnPresetQuiet);
            cardPresets.Controls.Add(btnQuiet);

            Button btnBalance = CreateBtn("Stock Balance", 296, 29, 132, 32, Color.FromArgb(30, 96, 118));
            btnBalance.Click += new EventHandler(OnPresetBalance);
            cardPresets.Controls.Add(btnBalance);

            Button btnPerf = CreateBtn("Performance", 436, 29, 128, 32, Color.FromArgb(148, 48, 92));
            btnPerf.Click += new EventHandler(OnPresetPerformance);
            cardPresets.Controls.Add(btnPerf);

            Button btnMax = CreateBtn("BOTH FANS MAX", 572, 29, 200, 32, Color.FromArgb(204, 34, 74));
            btnMax.Click += new EventHandler(OnPresetMaxBoost);
            cardPresets.Controls.Add(btnMax);

            // Custom Fan Control Card (1 Fan vs 2 Fans + Speed Sliders)
            Panel cardControl = CreateCard(18, 280, 786, 250);
            Controls.Add(cardControl);

            Label lc = new Label();
            lc.Text = "CUSTOM FAN SELECTION & SPEED CONTROL (LEVEL 0 = OFF / MIN  TO  LEVEL 10 = MAX)";
            lc.Font = new Font("Segoe UI", 8.8F, FontStyle.Bold);
            lc.ForeColor = AccentCyan;
            lc.Location = new Point(14, 10);
            lc.AutoSize = true;
            cardControl.Controls.Add(lc);

            // Mode selector radios
            rbBothLinked = new RadioButton();
            rbBothLinked.Text = "Both Fans Together";
            rbBothLinked.Location = new Point(16, 36);
            rbBothLinked.AutoSize = true;
            rbBothLinked.Checked = true;
            rbBothLinked.CheckedChanged += new EventHandler(OnModeRadioChanged);
            cardControl.Controls.Add(rbBothLinked);

            rbFan1Only = new RadioButton();
            rbFan1Only.Text = "Fan 1 (CPU) Only";
            rbFan1Only.Location = new Point(190, 36);
            rbFan1Only.AutoSize = true;
            rbFan1Only.CheckedChanged += new EventHandler(OnModeRadioChanged);
            cardControl.Controls.Add(rbFan1Only);

            rbFan2Only = new RadioButton();
            rbFan2Only.Text = "Fan 2 (GPU) Only";
            rbFan2Only.Location = new Point(350, 36);
            rbFan2Only.AutoSize = true;
            rbFan2Only.CheckedChanged += new EventHandler(OnModeRadioChanged);
            cardControl.Controls.Add(rbFan2Only);

            rbIndependent = new RadioButton();
            rbIndependent.Text = "Independent (Fan 1 + Fan 2 Separate)";
            rbIndependent.Location = new Point(510, 36);
            rbIndependent.AutoSize = true;
            rbIndependent.CheckedChanged += new EventHandler(OnModeRadioChanged);
            cardControl.Controls.Add(rbIndependent);

            // Fan 1 Slider Row
            chkFan1Enable = new CheckBox();
            chkFan1Enable.Text = "Fan 1 (CPU) ON";
            chkFan1Enable.Checked = true;
            chkFan1Enable.Location = new Point(16, 76);
            chkFan1Enable.Size = new Size(135, 24);
            chkFan1Enable.CheckedChanged += new EventHandler(OnSliderOrCheckChanged);
            cardControl.Controls.Add(chkFan1Enable);

            trkFan1 = new TrackBar();
            trkFan1.Location = new Point(155, 70);
            trkFan1.Size = new Size(440, 42);
            trkFan1.Minimum = 0;
            trkFan1.Maximum = 10;
            trkFan1.Value = 5;
            trkFan1.TickFrequency = 1;
            trkFan1.Scroll += new EventHandler(OnSliderOrCheckChanged);
            cardControl.Controls.Add(trkFan1);

            lblFan1Target = new Label();
            lblFan1Target.Text = "Level 5 / 10 (50%)";
            lblFan1Target.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
            lblFan1Target.ForeColor = AccentCyan;
            lblFan1Target.Location = new Point(606, 76);
            lblFan1Target.Size = new Size(165, 24);
            cardControl.Controls.Add(lblFan1Target);

            // Fan 2 Slider Row
            chkFan2Enable = new CheckBox();
            chkFan2Enable.Text = "Fan 2 (GPU) ON";
            chkFan2Enable.Checked = true;
            chkFan2Enable.Location = new Point(16, 124);
            chkFan2Enable.Size = new Size(135, 24);
            chkFan2Enable.CheckedChanged += new EventHandler(OnSliderOrCheckChanged);
            cardControl.Controls.Add(chkFan2Enable);

            trkFan2 = new TrackBar();
            trkFan2.Location = new Point(155, 118);
            trkFan2.Size = new Size(440, 42);
            trkFan2.Minimum = 0;
            trkFan2.Maximum = 10;
            trkFan2.Value = 5;
            trkFan2.TickFrequency = 1;
            trkFan2.Scroll += new EventHandler(OnSliderOrCheckChanged);
            cardControl.Controls.Add(trkFan2);

            lblFan2Target = new Label();
            lblFan2Target.Text = "Level 5 / 10 (50%)";
            lblFan2Target.Font = new Font("Segoe UI", 9.5F, FontStyle.Bold);
            lblFan2Target.ForeColor = AccentPink;
            lblFan2Target.Location = new Point(606, 124);
            lblFan2Target.Size = new Size(165, 24);
            cardControl.Controls.Add(lblFan2Target);

            // Safety & Apply Row
            chkSafetyGuard = new CheckBox();
            chkSafetyGuard.Text = "Thermal Safety Guard (Auto-Boost if CPU >= 88°C or GPU >= 82°C)";
            chkSafetyGuard.Checked = true;
            chkSafetyGuard.ForeColor = AccentGreen;
            chkSafetyGuard.Location = new Point(16, 168);
            chkSafetyGuard.AutoSize = true;
            cardControl.Controls.Add(chkSafetyGuard);

            chkMaintainLoop = new CheckBox();
            chkMaintainLoop.Text = "Keep Custom Speed Applied";
            chkMaintainLoop.Checked = true;
            chkMaintainLoop.Location = new Point(465, 168);
            chkMaintainLoop.AutoSize = true;
            cardControl.Controls.Add(chkMaintainLoop);

            chkRestoreOnExit = new CheckBox();
            chkRestoreOnExit.Text = "Restore Stock Auto on Exit";
            chkRestoreOnExit.Checked = true;
            chkRestoreOnExit.Location = new Point(16, 206);
            chkRestoreOnExit.AutoSize = true;
            cardControl.Controls.Add(chkRestoreOnExit);

            Button btnApply = CreateBtn("APPLY CUSTOM FAN SPEED", 230, 200, 260, 36, Color.FromArgb(0, 148, 188));
            btnApply.Click += new EventHandler(OnApplyCustom);
            cardControl.Controls.Add(btnApply);

            Button btnReadTables = CreateBtn("Inspect BIOS Fan Table", 500, 200, 160, 36, Color.FromArgb(46, 54, 78));
            btnReadTables.Click += new EventHandler(OnInspectTables);
            cardControl.Controls.Add(btnReadTables);

            Button btnRestore = CreateBtn("Reset Auto", 668, 200, 104, 36, Color.FromArgb(72, 50, 88));
            btnRestore.Click += new EventHandler(OnPresetBalance);
            cardControl.Controls.Add(btnRestore);

            // Diagnostic Log
            Label ll = new Label();
            ll.Text = "HARDWARE WMI LOG & BIOS DIAGNOSTICS";
            ll.Font = new Font("Segoe UI", 8.5F, FontStyle.Bold);
            ll.ForeColor = TextMute;
            ll.Location = new Point(20, 540);
            ll.AutoSize = true;
            Controls.Add(ll);

            txtLog = new TextBox();
            txtLog.Multiline = true;
            txtLog.ReadOnly = true;
            txtLog.ScrollBars = ScrollBars.Vertical;
            txtLog.BackColor = Color.FromArgb(10, 12, 18);
            txtLog.ForeColor = Color.FromArgb(182, 224, 240);
            txtLog.Font = new Font("Consolas", 9F, FontStyle.Regular);
            txtLog.Location = new Point(18, 560);
            txtLog.Size = new Size(786, 128);
            txtLog.BorderStyle = BorderStyle.FixedSingle;
            Controls.Add(txtLog);

            UpdateControlStates();
        }

        private FanControlMode GetSelectedMode()
        {
            if (rbFan1Only.Checked) return FanControlMode.Fan1Only;
            if (rbFan2Only.Checked) return FanControlMode.Fan2Only;
            if (rbIndependent.Checked) return FanControlMode.Independent;
            return FanControlMode.BothLinked;
        }

        private void OnModeRadioChanged(object sender, EventArgs e)
        {
            FanControlMode m = GetSelectedMode();
            if (m == FanControlMode.Fan1Only)
            {
                chkFan1Enable.Checked = true;
                chkFan2Enable.Checked = false;
            }
            else if (m == FanControlMode.Fan2Only)
            {
                chkFan1Enable.Checked = false;
                chkFan2Enable.Checked = true;
            }
            else if (m == FanControlMode.BothLinked)
            {
                chkFan1Enable.Checked = true;
                chkFan2Enable.Checked = true;
                trkFan2.Value = trkFan1.Value;
            }
            UpdateControlStates();
        }

        private void OnSliderOrCheckChanged(object sender, EventArgs e)
        {
            if (GetSelectedMode() == FanControlMode.BothLinked)
            {
                if (sender == trkFan1) trkFan2.Value = trkFan1.Value;
                else if (sender == trkFan2) trkFan1.Value = trkFan2.Value;
                else if (sender == chkFan1Enable) chkFan2Enable.Checked = chkFan1Enable.Checked;
                else if (sender == chkFan2Enable) chkFan1Enable.Checked = chkFan2Enable.Checked;
            }
            UpdateControlStates();
        }

        private void UpdateControlStates()
        {
            int v1 = chkFan1Enable.Checked ? trkFan1.Value : 0;
            int v2 = chkFan2Enable.Checked ? trkFan2.Value : 0;

            trkFan1.Enabled = chkFan1Enable.Checked;
            trkFan2.Enabled = chkFan2Enable.Checked;

            lblFan1Target.Text = v1 == 0
                ? "OFF / Min (0%)"
                : string.Format("Level {0} / 10 ({1}%)", v1, v1 * 10);
            lblFan2Target.Text = v2 == 0
                ? "OFF / Min (0%)"
                : string.Format("Level {0} / 10 ({1}%)", v2, v2 * 10);
        }

        private void LoadHardwareTables()
        {
            string err;
            List<FanTableEntry> tables = LenovoWmi.ReadFanTables(out err);
            if (err != null)
            {
                AppendLog("ReadFanTables notice: " + err);
                return;
            }
            if (tables.Count == 0)
            {
                AppendLog("No LENOVO_FAN_TABLE_DATA rows returned.");
                return;
            }
            foreach (FanTableEntry t in tables)
            {
                if (t.FanId == 1 && t.MaxSpeed > 1000) maxFan1Rpm = t.MaxSpeed;
                if (t.FanId == 2 && t.MaxSpeed > 1000) maxFan2Rpm = t.MaxSpeed;
            }
            AppendLog(string.Format("Loaded {0} BIOS fan table row(s). Max RPM detected: Fan1={1}, Fan2={2}.",
                tables.Count, maxFan1Rpm, maxFan2Rpm));
        }

        private void OnInspectTables(object sender, EventArgs e)
        {
            string err;
            List<FanTableEntry> tables = LenovoWmi.ReadFanTables(out err);
            if (err != null)
            {
                AppendLog("BIOS Fan Table Error: " + err);
                return;
            }
            AppendLog("=== BIOS LENOVO_FAN_TABLE_DATA ===");
            foreach (FanTableEntry t in tables)
            {
                string speeds = t.FanSpeeds != null ? string.Join(",", t.FanSpeeds) : "-";
                string temps = t.Temps != null ? string.Join(",", t.Temps) : "-";
                AppendLog(string.Format("Mode={0} FanId={1} SensorId={2} Min={3} Max={4} Speeds=[{5}] Temps=[{6}]",
                    t.Mode, t.FanId, t.SensorId, t.MinSpeed, t.MaxSpeed, speeds, temps));
            }
        }

        private ushort[] MakeFlatCurve(int level)
        {
            if (level < 0) level = 0;
            if (level > 10) level = 10;
            ushort[] arr = new ushort[10];
            for (int i = 0; i < 10; i++)
            {
                arr[i] = (ushort)level;
            }
            // Keep top thermal emergency slot safe if safety guard is enabled
            if (chkSafetyGuard.Checked && level < 6)
            {
                arr[9] = 8;
            }
            return arr;
        }

        private void ApplyCustomLevels(int fan1Level, int fan2Level, FanControlMode mode, bool logVerbose)
        {
            string err;
            // Ensure Custom/GodMode (255) is active so Lenovo EC honors Fan_Set_Table
            if (!LenovoWmi.SetSmartFanMode(LenovoWmi.MODE_CUSTOM, out err))
            {
                if (logVerbose) AppendLog("SetSmartFanMode(255) failed: " + err);
            }

            // Turn off FullSpeed override unless both are set to 10
            if (fan1Level == 10 && fan2Level == 10 && mode == FanControlMode.BothLinked)
            {
                LenovoWmi.SetFanFullSpeed(true, out err);
                if (logVerbose) AppendLog("Applied BOTH FANS MAX FULL SPEED (WMI FanFullSpeed=1).");
                return;
            }
            else
            {
                LenovoWmi.SetFanFullSpeed(false, out err);
            }

            if (mode == FanControlMode.BothLinked)
            {
                ushort[] curve = MakeFlatCurve(fan1Level);
                bool ok = LenovoWmi.SetFanTable(0, curve, out err);
                if (logVerbose)
                {
                    AppendLog(ok
                        ? string.Format("Applied Linked Curve (FSID=0): Both fans -> Level {0}/10.", fan1Level)
                        : "Fan_Set_Table(FSID=0) error: " + err);
                }
            }
            else
            {
                // Try per-fan FSID=1 (CPU Fan) and FSID=2 (GPU Fan) first;
                // NOTE: Some LOQ BIOS revisions only honor FSID=0 (shared EC curve).
                string e1, e2;
                bool ok1 = LenovoWmi.SetFanTable(1, MakeFlatCurve(fan1Level), out e1);
                bool ok2 = LenovoWmi.SetFanTable(2, MakeFlatCurve(fan2Level), out e2);

                if (logVerbose)
                {
                    AppendLog(string.Format("Sent Per-Fan WMI: Fan1(FSID=1)->Lv{0} [{1}], Fan2(FSID=2)->Lv{2} [{3}].",
                        fan1Level, ok1 ? "OK" : ("ERR:" + e1),
                        fan2Level, ok2 ? "OK" : ("ERR:" + e2)));

                    if (!ok1 && !ok2)
                    {
                        int fallback = Math.Max(fan1Level, fan2Level);
                        bool ok0 = LenovoWmi.SetFanTable(0, MakeFlatCurve(fallback), out err);
                        AppendLog("BIOS rejected split FSID; fell back to shared FSID=0 -> Lv" + fallback + " (" + (ok0 ? "OK" : err) + ")");
                    }
                    else
                    {
                        AppendLog("Tip: Watch live Fan 1 & Fan 2 RPM above for 5s. If both move together, this LOQ BIOS links both fans in EC firmware.");
                    }
                }
            }
        }

        private void OnApplyCustom(object sender, EventArgs e)
        {
            safetyTriggered = false;
            customControlActive = true;
            int f1 = chkFan1Enable.Checked ? trkFan1.Value : 0;
            int f2 = chkFan2Enable.Checked ? trkFan2.Value : 0;
            ApplyCustomLevels(f1, f2, GetSelectedMode(), true);
            RefreshTelemetry();
        }

        private void OnPresetSilent(object sender, EventArgs e)
        {
            rbBothLinked.Checked = true;
            chkFan1Enable.Checked = false;
            chkFan2Enable.Checked = false;
            trkFan1.Value = 0;
            trkFan2.Value = 0;
            UpdateControlStates();
            customControlActive = true;
            safetyTriggered = false;
            ApplyCustomLevels(0, 0, FanControlMode.BothLinked, true);
            AppendLog("Requested 0 RPM / Minimum Fan speed (BIOS EC may still spin minimally if CPU/GPU is warm).");
        }

        private void OnPresetQuiet(object sender, EventArgs e)
        {
            customControlActive = false;
            safetyTriggered = false;
            string e1, e2;
            LenovoWmi.SetFanFullSpeed(false, out e1);
            bool ok = LenovoWmi.SetSmartFanMode(LenovoWmi.MODE_QUIET, out e2);
            AppendLog(ok ? "Switched to Stock Lenovo Quiet Mode (1)." : "Failed Quiet Mode: " + e2);
            RefreshTelemetry();
        }

        private void OnPresetBalance(object sender, EventArgs e)
        {
            customControlActive = false;
            safetyTriggered = false;
            string e1, e2;
            LenovoWmi.SetFanFullSpeed(false, out e1);
            bool ok = LenovoWmi.SetSmartFanMode(LenovoWmi.MODE_BALANCE, out e2);
            AppendLog(ok ? "Restored Stock Lenovo Balance / Auto Mode (2)." : "Failed Balance Mode: " + e2);
            RefreshTelemetry();
        }

        private void OnPresetPerformance(object sender, EventArgs e)
        {
            customControlActive = false;
            safetyTriggered = false;
            string e1, e2;
            LenovoWmi.SetFanFullSpeed(false, out e1);
            bool ok = LenovoWmi.SetSmartFanMode(LenovoWmi.MODE_PERFORMANCE, out e2);
            AppendLog(ok ? "Switched to Stock Lenovo Performance Mode (3)." : "Failed Performance Mode: " + e2);
            RefreshTelemetry();
        }

        private void OnPresetMaxBoost(object sender, EventArgs e)
        {
            rbBothLinked.Checked = true;
            chkFan1Enable.Checked = true;
            chkFan2Enable.Checked = true;
            trkFan1.Value = 10;
            trkFan2.Value = 10;
            UpdateControlStates();
            customControlActive = true;
            safetyTriggered = false;
            ApplyCustomLevels(10, 10, FanControlMode.BothLinked, true);
            RefreshTelemetry();
        }

        private void OnPollTick(object sender, EventArgs e)
        {
            TelemetrySnapshot snap = RefreshTelemetry();

            // Thermal Safety Guard
            if (chkSafetyGuard.Checked && customControlActive)
            {
                bool hot = (snap.CpuTemp >= 88 && snap.CpuTemp < 130) || (snap.GpuTemp >= 82 && snap.GpuTemp < 130);
                if (hot && !safetyTriggered)
                {
                    safetyTriggered = true;
                    string err;
                    LenovoWmi.SetSmartFanMode(LenovoWmi.MODE_CUSTOM, out err);
                    LenovoWmi.SetFanFullSpeed(true, out err);
                    AppendLog(string.Format("THERMAL SAFETY GUARD TRIGGERED! CPU={0}°C, GPU={1}°C -> Forced Both Fans MAX!",
                        snap.CpuTemp, snap.GpuTemp));
                    return;
                }
            }

            // Re-assert custom curve every ~12 seconds if enabled and not in thermal override
            if (customControlActive && chkMaintainLoop.Checked && !safetyTriggered)
            {
                maintainCounter++;
                if (maintainCounter >= 10)
                {
                    maintainCounter = 0;
                    int f1 = chkFan1Enable.Checked ? trkFan1.Value : 0;
                    int f2 = chkFan2Enable.Checked ? trkFan2.Value : 0;
                    ApplyCustomLevels(f1, f2, GetSelectedMode(), false);
                }
            }
        }

        private TelemetrySnapshot RefreshTelemetry()
        {
            TelemetrySnapshot snap = LenovoWmi.ReadTelemetry();

            if (snap.Error != null)
            {
                lblHeaderStatus.Text = "WMI Error: " + snap.Error + " (Run as Administrator)";
                lblHeaderStatus.ForeColor = AccentPink;
                return snap;
            }

            lblHeaderStatus.Text = string.Format("Thermal Mode: {0}   |   Full Speed Boost: {1}   |   Safety Guard: {2}",
                LenovoWmi.FormatModeName(snap.SmartFanMode),
                snap.FullSpeedOn ? "ON" : "OFF",
                safetyTriggered ? "ACTIVE OVERRIDE!" : (chkSafetyGuard.Checked ? "ARMED" : "OFF"));
            lblHeaderStatus.ForeColor = safetyTriggered ? AccentPink : TextMute;

            lblFan1Rpm.Text = snap.Fan1Rpm >= 0 ? (snap.Fan1Rpm + " RPM") : "N/A";
            lblFan2Rpm.Text = snap.Fan2Rpm >= 0 ? (snap.Fan2Rpm + " RPM") : "N/A";

            lblCpuTemp.Text = snap.CpuTemp >= 0 ? ("CPU: " + snap.CpuTemp + " °C") : "CPU: --";
            lblGpuTemp.Text = snap.GpuTemp >= 0 ? ("GPU: " + snap.GpuTemp + " °C") : "GPU: --";

            lblCpuTemp.ForeColor = snap.CpuTemp >= 85 ? AccentPink : (snap.CpuTemp >= 70 ? Color.Orange : AccentGreen);
            lblGpuTemp.ForeColor = snap.GpuTemp >= 80 ? AccentPink : (snap.GpuTemp >= 68 ? Color.Orange : AccentGreen);

            int p1 = snap.Fan1Rpm > 0 ? Math.Min(100, (snap.Fan1Rpm * 100) / Math.Max(1, maxFan1Rpm)) : 0;
            int p2 = snap.Fan2Rpm > 0 ? Math.Min(100, (snap.Fan2Rpm * 100) / Math.Max(1, maxFan2Rpm)) : 0;
            barFan1.Value = Math.Max(0, p1);
            barFan2.Value = Math.Max(0, p2);

            return snap;
        }

        private void OnFormClosing(object sender, FormClosingEventArgs e)
        {
            if (pollTimer != null) pollTimer.Stop();
            if (chkRestoreOnExit.Checked && customControlActive)
            {
                string e1, e2;
                LenovoWmi.SetFanFullSpeed(false, out e1);
                LenovoWmi.SetSmartFanMode(LenovoWmi.MODE_BALANCE, out e2);
            }
        }

        private void AppendLog(string msg)
        {
            string line = string.Format("[{0}] {1}{2}", DateTime.Now.ToString("HH:mm:ss"), msg, Environment.NewLine);
            if (txtLog.TextLength > 12000) txtLog.Clear();
            txtLog.AppendText(line);
        }

        [STAThread]
        public static void Main()
        {
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            Application.Run(new MainForm());
        }
    }
}
