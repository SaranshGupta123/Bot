param(
    [int]$DelayMs = 65,       # Delay between each key press in ms
    [int]$HoldMs = 35,        # Hold duration per tap (>= 2 frames at 60 FPS so games register it)
    [switch]$Silent,          # Disable toggle beep sounds
    [switch]$NoElevate        # Skip automatic UAC Admin prompt
)

$ErrorActionPreference = "Stop"

# Check if running as Administrator (required by Windows UIPI to send keys to elevated apps/games)
$currentPrincipal = New-Object Security.Principal.WindowsPrincipal([Security.Principal.WindowsIdentity]::GetCurrent())
$isAdmin = $currentPrincipal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)

if (-not $isAdmin -and -not $NoElevate) {
    Write-Host "[INFO] Requesting Administrator permission so Windows allows sending keys to elevated apps..." -ForegroundColor Yellow
    $argList = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -DelayMs $DelayMs -HoldMs $HoldMs"
    if ($Silent) { $argList += " -Silent" }
    Start-Process powershell.exe -Verb RunAs -ArgumentList $argList
    exit 0
}

# Win32 SendInput (pure hardware scancode, wVk=0 per Win32 spec) + latched GetAsyncKeyState + VK->ScanCode mapping
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

public static class KeyMacroWin32 {
    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int vKey);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

    [DllImport("user32.dll")]
    public static extern uint MapVirtualKey(uint uCode, uint uMapType);

    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    private static extern int GetKeyNameText(int lParam, StringBuilder lpString, int nSize);

    [StructLayout(LayoutKind.Sequential)]
    private struct INPUT {
        public uint type;
        public InputUnion U;
    }

    [StructLayout(LayoutKind.Explicit)]
    private struct InputUnion {
        [FieldOffset(0)] public MOUSEINPUT mi;
        [FieldOffset(0)] public KEYBDINPUT ki;
        [FieldOffset(0)] public HARDWAREINPUT hi;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct MOUSEINPUT {
        public int dx, dy;
        public uint mouseData, dwFlags, time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct KEYBDINPUT {
        public ushort wVk;
        public ushort wScan;
        public uint dwFlags;
        public uint time;
        public IntPtr dwExtraInfo;
    }

    [StructLayout(LayoutKind.Sequential)]
    private struct HARDWAREINPUT {
        public uint uMsg;
        public ushort wParamL;
        public ushort wParamH;
    }

    private const uint INPUT_KEYBOARD = 1;
    private const uint KEYEVENTF_EXTENDEDKEY = 0x0001;
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const uint KEYEVENTF_SCANCODE = 0x0008;
    private const uint MAPVK_VK_TO_VSC_EX = 4;

    public static uint KeyDownScan(ushort scanCode, bool isExtended) {
        INPUT[] inputs = new INPUT[1];
        inputs[0].type = INPUT_KEYBOARD;
        inputs[0].U.ki.wVk = 0;
        inputs[0].U.ki.wScan = scanCode;
        inputs[0].U.ki.dwFlags = KEYEVENTF_SCANCODE | (isExtended ? KEYEVENTF_EXTENDEDKEY : 0u);
        inputs[0].U.ki.time = 0;
        inputs[0].U.ki.dwExtraInfo = IntPtr.Zero;
        return SendInput(1, inputs, Marshal.SizeOf(typeof(INPUT)));
    }

    public static uint KeyUpScan(ushort scanCode, bool isExtended) {
        INPUT[] inputs = new INPUT[1];
        inputs[0].type = INPUT_KEYBOARD;
        inputs[0].U.ki.wVk = 0;
        inputs[0].U.ki.wScan = scanCode;
        inputs[0].U.ki.dwFlags = KEYEVENTF_SCANCODE | KEYEVENTF_KEYUP | (isExtended ? KEYEVENTF_EXTENDEDKEY : 0u);
        inputs[0].U.ki.time = 0;
        inputs[0].U.ki.dwExtraInfo = IntPtr.Zero;
        return SendInput(1, inputs, Marshal.SizeOf(typeof(INPUT)));
    }

    // Hardware scan code 0x21 = 'F' key
    public static uint KeyDownF() {
        return KeyDownScan(0x21, false);
    }

    public static uint KeyUpF() {
        return KeyUpScan(0x21, false);
    }

    public static bool TryGetScanForVk(int vk, out ushort scanCode, out bool isExtended) {
        uint vscEx = MapVirtualKey((uint)vk, MAPVK_VK_TO_VSC_EX);
        if (vscEx == 0) {
            scanCode = 0;
            isExtended = false;
            return false;
        }
        uint high = (vscEx >> 8) & 0xFF;
        bool explicitExt = (vk >= 0x21 && vk <= 0x28) || vk == 0x2D || vk == 0x2E || vk == 0x6F;
        isExtended = explicitExt || (high == 0xE0 || high == 0xE1);
        scanCode = (ushort)(vscEx & 0xFF);
        return scanCode != 0;
    }

    public static string GetKeyLabel(int vk) {
        ushort scan;
        bool ext;
        if (TryGetScanForVk(vk, out scan, out ext)) {
            int lParam = (scan << 16) | (ext ? (1 << 24) : 0);
            StringBuilder sb = new StringBuilder(64);
            int len = GetKeyNameText(lParam, sb, sb.Capacity);
            if (len > 0) {
                return sb.ToString();
            }
        }
        return "VK_0x" + vk.ToString("X2");
    }

    public static bool IsKeyDown(int vk) {
        return (GetAsyncKeyState(vk) & 0x8000) != 0;
    }

    public static int PollKeyState(int vk) {
        return GetAsyncKeyState(vk);
    }

    // Flush latched state for all keyboard keys before listening for a custom key
    public static void FlushAllKeyStates() {
        for (int vk = 0x08; vk <= 0xFE; vk++) {
            GetAsyncKeyState(vk);
        }
    }

    // Returns the first newly pressed non-modifier keyboard VK, or 0 if none pressed
    public static int DetectPressedCustomVk() {
        for (int vk = 0x08; vk <= 0xFE; vk++) {
            // Skip mouse buttons (handled by starting at 0x08), modifiers, trigger keys, and lock keys
            if (vk == 0x10 || vk == 0x11 || vk == 0x12) continue; // Shift, Ctrl, Alt
            if (vk == 0xA0 || vk == 0xA1 || vk == 0xA2 || vk == 0xA3 || vk == 0xA4 || vk == 0xA5) continue; // L/R Shift/Ctrl/Alt
            if (vk == 0x5B || vk == 0x5C || vk == 0x5D) continue; // Win / Apps
            if (vk == 0x14 || vk == 0x90 || vk == 0x91) continue; // CapsLock, NumLock, ScrollLock
            if (vk == 0x1B) continue; // ESC (handled separately as cancel)
            if (vk == 0x6A) continue; // Numpad '*' (handled as cancel/toggle)
            if (vk == 0x77) continue; // F8 (exit hotkey)
            if (vk == 0xBD || vk == 0x6D) continue; // '-' keys

            if ((GetAsyncKeyState(vk) & 0x8000) != 0) {
                ushort sc;
                bool ext;
                if (TryGetScanForVk(vk, out sc, out ext)) {
                    return vk;
                }
            }
        }
        return 0;
    }

    public static void BeepAsync(int freq, int durationMs) {
        ThreadPool.QueueUserWorkItem(_ => {
            try { Console.Beep(freq, durationMs); } catch { }
        });
    }
}
"@

$VK_OEM_MINUS = 0xBD   # Main keyboard '-' key
$VK_SUBTRACT  = 0x6D   # Numpad '-' key
$VK_MULTIPLY  = 0x6A   # Numpad '*' key
$VK_SHIFT     = 0x10   # Shift key (for Shift + 8 = '*' on laptops without numpad)
$VK_KEY_8     = 0x38   # Main keyboard '8' key
$VK_ESCAPE    = 0x1B   # Cancel custom key wait
$VK_F8        = 0x77   # Exit hotkey

[void][KeyMacroWin32]::FlushAllKeyStates()

# Mode state: "OFF" | "F" | "WAIT_CUSTOM" | "CUSTOM"
$mode = "OFF"
$customVk = 0
$customScan = [uint16]0
$customExt = $false
$customLabel = ""

$minusWasDown = $false
$starWasDown = $false
$waitReleaseStar = $false

$lastToggle = [System.Diagnostics.Stopwatch]::StartNew()
$lastPress = [System.Diagnostics.Stopwatch]::StartNew()

function Release-ActiveSpamKey {
    if ($script:mode -eq "F") {
        [void][KeyMacroWin32]::KeyUpF()
    } elseif ($script:mode -eq "CUSTOM" -and $script:customScan -ne 0) {
        [void][KeyMacroWin32]::KeyUpScan($script:customScan, $script:customExt)
    }
}

Clear-Host
Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "   AUTO KEY SPAMMER ('F' + CUSTOM '*' MODE)        " -ForegroundColor Cyan
Write-Host "===================================================" -ForegroundColor Cyan
Write-Host ("  Privilege             : " + $(if ($isAdmin) { "ADMINISTRATOR (OK for elevated apps)" } else { "Standard User" })) -ForegroundColor $(if ($isAdmin) { "Green" } else { "Red" })
Write-Host "  Press '-'             : START / STOP spamming 'F'" -ForegroundColor Green
Write-Host "  Press '*' (or Shift+8): Custom mode -> press ANY key to spam it" -ForegroundColor Magenta
Write-Host "  Press '*' again       : STOP custom key spamming" -ForegroundColor Yellow
Write-Host "  Press 'F8' / Ctrl+C   : EXIT" -ForegroundColor Gray
Write-Host "  Timing                : every ${DelayMs}ms (hold ${HoldMs}ms)" -ForegroundColor Gray
Write-Host "---------------------------------------------------" -ForegroundColor DarkGray
Write-Host "[STATUS] OFF - Press '-' for 'F' or '*' for custom key..." -ForegroundColor DarkYellow

try {
    while ($true) {
        if ([KeyMacroWin32]::IsKeyDown($VK_F8)) {
            Write-Host "`n[EXIT] F8 pressed. Stopping macro." -ForegroundColor Red
            break
        }

        # Poll '-' (main '-' or numpad '-')
        $sMain = [KeyMacroWin32]::PollKeyState($VK_OEM_MINUS)
        $sNum  = [KeyMacroWin32]::PollKeyState($VK_SUBTRACT)
        $minusNowDown = (($sMain -band 0x8000) -ne 0) -or (($sNum -band 0x8000) -ne 0)
        $minusLatched = (($sMain -band 0x0001) -ne 0) -or (($sNum -band 0x0001) -ne 0)
        $minusTriggered = ($minusNowDown -and -not $minusWasDown) -or ($minusLatched -and -not $minusWasDown)
        $minusWasDown = $minusNowDown

        # Poll '*' (numpad '*' OR Shift+8)
        $sMul = [KeyMacroWin32]::PollKeyState($VK_MULTIPLY)
        $mulDown = (($sMul -band 0x8000) -ne 0)
        $mulLatched = (($sMul -band 0x0001) -ne 0)
        $shift8Down = [KeyMacroWin32]::IsKeyDown($VK_SHIFT) -and [KeyMacroWin32]::IsKeyDown($VK_KEY_8)
        $starNowDown = $mulDown -or $shift8Down
        $starTriggered = ($starNowDown -and -not $starWasDown) -or ($mulLatched -and -not $starWasDown)
        $starWasDown = $starNowDown

        # Handle '-' toggle (F spammer)
        if ($minusTriggered -and $lastToggle.ElapsedMilliseconds -ge 180) {
            $lastToggle.Restart()
            if ($mode -eq "F") {
                Release-ActiveSpamKey
                $mode = "OFF"
                Write-Host "[STATUS] OFF - Stopped 'F' spamming! (Press '-' or '*')" -ForegroundColor Yellow
                if (-not $Silent) { [KeyMacroWin32]::BeepAsync(460, 95) }
            } else {
                Release-ActiveSpamKey
                $mode = "F"
                Write-Host "[STATUS] ON  - Spamming 'F' automatically! (Press '-' again to STOP)" -ForegroundColor Green
                if (-not $Silent) { [KeyMacroWin32]::BeepAsync(920, 80) }
                $lastPress.Restart()
            }
        }

        # Handle '*' toggle (Custom key spammer)
        if ($starTriggered -and $lastToggle.ElapsedMilliseconds -ge 200) {
            $lastToggle.Restart()
            if ($mode -eq "CUSTOM") {
                Release-ActiveSpamKey
                $stoppedName = $customLabel
                $mode = "OFF"
                Write-Host "[STATUS] OFF - Stopped custom spamming '$stoppedName'! (Press '*' to pick a new key)" -ForegroundColor Yellow
                if (-not $Silent) { [KeyMacroWin32]::BeepAsync(460, 95) }
            } elseif ($mode -eq "WAIT_CUSTOM") {
                $mode = "OFF"
                Write-Host "[STATUS] OFF - Custom key selection cancelled." -ForegroundColor Yellow
                if (-not $Silent) { [KeyMacroWin32]::BeepAsync(420, 80) }
            } else {
                Release-ActiveSpamKey
                $mode = "WAIT_CUSTOM"
                $waitReleaseStar = $true
                Write-Host "[CUSTOM] Press ANY key now to start spamming it... (Press '*' or ESC to cancel)" -ForegroundColor Magenta
                if (-not $Silent) { [KeyMacroWin32]::BeepAsync(740, 75) }
            }
        }

        # While waiting for custom key
        if ($mode -eq "WAIT_CUSTOM") {
            if ($waitReleaseStar) {
                # Wait until '*' / Shift / '8' are released so they aren't captured as the target key
                if (-not $starNowDown -and -not [KeyMacroWin32]::IsKeyDown($VK_SHIFT) -and -not [KeyMacroWin32]::IsKeyDown($VK_KEY_8)) {
                    [void][KeyMacroWin32]::FlushAllKeyStates()
                    $waitReleaseStar = $false
                }
                Start-Sleep -Milliseconds 10
                continue
            }

            if ([KeyMacroWin32]::IsKeyDown($VK_ESCAPE)) {
                $mode = "OFF"
                Write-Host "[STATUS] OFF - Custom key selection cancelled." -ForegroundColor Yellow
                if (-not $Silent) { [KeyMacroWin32]::BeepAsync(420, 80) }
                Start-Sleep -Milliseconds 180
                continue
            }

            $pickedVk = [KeyMacroWin32]::DetectPressedCustomVk()
            if ($pickedVk -ne 0) {
                $sc = [uint16]0
                $ext = $false
                if ([KeyMacroWin32]::TryGetScanForVk($pickedVk, [ref]$sc, [ref]$ext)) {
                    $customVk = $pickedVk
                    $customScan = $sc
                    $customExt = $ext
                    $customLabel = [KeyMacroWin32]::GetKeyLabel($pickedVk)

                    # Wait briefly for user to release the chosen key before spamming starts
                    $releaseWait = [System.Diagnostics.Stopwatch]::StartNew()
                    while ([KeyMacroWin32]::IsKeyDown($pickedVk) -and $releaseWait.ElapsedMilliseconds -lt 350) {
                        Start-Sleep -Milliseconds 10
                    }

                    $mode = "CUSTOM"
                    $lastPress.Restart()
                    Write-Host "[STATUS] ON  - Custom spamming '$customLabel' (scan 0x$($customScan.ToString('X2')))! (Press '*' again to STOP)" -ForegroundColor Green
                    if (-not $Silent) { [KeyMacroWin32]::BeepAsync(1080, 85) }
                }
            }
            Start-Sleep -Milliseconds 6
            continue
        }

        # Active spamming loop
        if ($mode -eq "F" -and $lastPress.ElapsedMilliseconds -ge $DelayMs) {
            [void][KeyMacroWin32]::KeyDownF()
            Start-Sleep -Milliseconds $HoldMs
            [void][KeyMacroWin32]::KeyUpF()
            $lastPress.Restart()
        } elseif ($mode -eq "CUSTOM" -and $customScan -ne 0 -and $lastPress.ElapsedMilliseconds -ge $DelayMs) {
            [void][KeyMacroWin32]::KeyDownScan($customScan, $customExt)
            Start-Sleep -Milliseconds $HoldMs
            [void][KeyMacroWin32]::KeyUpScan($customScan, $customExt)
            $lastPress.Restart()
        } else {
            Start-Sleep -Milliseconds 4
        }
    }
} finally {
    Release-ActiveSpamKey
    [void][KeyMacroWin32]::KeyUpF()
}
