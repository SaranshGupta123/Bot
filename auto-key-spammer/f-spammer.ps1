param(
    [int]$DelayMs = 65,       # Delay between each "f" press in ms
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

# Win32 SendInput (pure hardware scancode, wVk=0 per Win32 spec) + latched GetAsyncKeyState
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Threading;

public static class KeyMacroWin32 {
    [DllImport("user32.dll")]
    public static extern short GetAsyncKeyState(int vKey);

    [DllImport("user32.dll", SetLastError = true)]
    private static extern uint SendInput(uint nInputs, INPUT[] pInputs, int cbSize);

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
    private const uint KEYEVENTF_KEYUP = 0x0002;
    private const uint KEYEVENTF_SCANCODE = 0x0008;

    // Hardware scan code 0x21 = 'F' key (wVk MUST be 0 when KEYEVENTF_SCANCODE is used)
    public static uint KeyDownF() {
        INPUT[] inputs = new INPUT[1];
        inputs[0].type = INPUT_KEYBOARD;
        inputs[0].U.ki.wVk = 0;
        inputs[0].U.ki.wScan = 0x21;
        inputs[0].U.ki.dwFlags = KEYEVENTF_SCANCODE;
        inputs[0].U.ki.time = 0;
        inputs[0].U.ki.dwExtraInfo = IntPtr.Zero;
        return SendInput(1, inputs, Marshal.SizeOf(typeof(INPUT)));
    }

    public static uint KeyUpF() {
        INPUT[] inputs = new INPUT[1];
        inputs[0].type = INPUT_KEYBOARD;
        inputs[0].U.ki.wVk = 0;
        inputs[0].U.ki.wScan = 0x21;
        inputs[0].U.ki.dwFlags = KEYEVENTF_SCANCODE | KEYEVENTF_KEYUP;
        inputs[0].U.ki.time = 0;
        inputs[0].U.ki.dwExtraInfo = IntPtr.Zero;
        return SendInput(1, inputs, Marshal.SizeOf(typeof(INPUT)));
    }

    public static bool IsKeyDown(int vk) {
        return (GetAsyncKeyState(vk) & 0x8000) != 0;
    }

    public static int PollKeyState(int vk) {
        return GetAsyncKeyState(vk);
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
$VK_F8        = 0x77   # Exit hotkey

[void][KeyMacroWin32]::PollKeyState($VK_OEM_MINUS)
[void][KeyMacroWin32]::PollKeyState($VK_SUBTRACT)

$spamming = $false
$minusWasDown = $false
$lastToggle = [System.Diagnostics.Stopwatch]::StartNew()
$lastPress = [System.Diagnostics.Stopwatch]::StartNew()

Clear-Host
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "   AUTO 'F' KEY SPAMMER (WIN32 SCANCODE)  " -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host ("  Privilege           : " + $(if ($isAdmin) { "ADMINISTRATOR (OK for elevated apps)" } else { "Standard User" })) -ForegroundColor $(if ($isAdmin) { "Green" } else { "Red" })
Write-Host "  Press '-' once      : START spamming 'f'" -ForegroundColor Green
Write-Host "  Press '-' again     : STOP  spamming 'f'" -ForegroundColor Yellow
Write-Host "  Press 'F8' / Ctrl+C : EXIT" -ForegroundColor Gray
Write-Host "  Timing              : every ${DelayMs}ms (hold ${HoldMs}ms)" -ForegroundColor Gray
Write-Host "------------------------------------------" -ForegroundColor DarkGray
Write-Host "[STATUS] OFF - Switch to your app/game and press '-' to start..." -ForegroundColor DarkYellow

try {
    while ($true) {
        if ([KeyMacroWin32]::IsKeyDown($VK_F8)) {
            Write-Host "`n[EXIT] F8 pressed. Stopping macro." -ForegroundColor Red
            break
        }

        $sMain = [KeyMacroWin32]::PollKeyState($VK_OEM_MINUS)
        $sNum  = [KeyMacroWin32]::PollKeyState($VK_SUBTRACT)
        $minusNowDown = (($sMain -band 0x8000) -ne 0) -or (($sNum -band 0x8000) -ne 0)
        $minusLatched = (($sMain -band 0x0001) -ne 0) -or (($sNum -band 0x0001) -ne 0)

        $triggered = ($minusNowDown -and -not $minusWasDown) -or ($minusLatched -and -not $minusWasDown)
        if ($triggered -and $lastToggle.ElapsedMilliseconds -ge 180) {
            $lastToggle.Restart()
            $spamming = -not $spamming
            if ($spamming) {
                Write-Host "[STATUS] ON  - Spamming 'f' automatically! (Press '-' again to STOP)" -ForegroundColor Green
                if (-not $Silent) { [KeyMacroWin32]::BeepAsync(920, 80) }
                $lastPress.Restart()
            } else {
                [void][KeyMacroWin32]::KeyUpF()
                Write-Host "[STATUS] OFF - Stopped! (Press '-' to start again)" -ForegroundColor Yellow
                if (-not $Silent) { [KeyMacroWin32]::BeepAsync(460, 95) }
            }
        }
        $minusWasDown = $minusNowDown

        if ($spamming -and $lastPress.ElapsedMilliseconds -ge $DelayMs) {
            [void][KeyMacroWin32]::KeyDownF()
            Start-Sleep -Milliseconds $HoldMs
            [void][KeyMacroWin32]::KeyUpF()
            $lastPress.Restart()
        } else {
            Start-Sleep -Milliseconds 4
        }
    }
} finally {
    [void][KeyMacroWin32]::KeyUpF()
}
