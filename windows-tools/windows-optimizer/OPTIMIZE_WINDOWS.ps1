# Safe Windows 10/11 Light-Weight & Max Performance Optimizer
# Run as Administrator. Reversible via RESTORE_DEFAULTS.ps1

$ErrorActionPreference = "SilentlyContinue"
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) {
    Write-Host "ERROR: Please right-click 2_OPTIMIZE_WINDOWS.bat and 'Run as administrator'." -ForegroundColor Red
    exit 1
}

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "   Windows Light-Weight & Max Output Optimizer" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

# 1. Safety Restore Point
Write-Host "`n[1/6] Creating System Restore Point..." -ForegroundColor Yellow
Enable-ComputerRestore -Drive "C:\"
Checkpoint-Computer -Description "Before_Windows_Optimizer" -RestorePointType "MODIFY_SETTINGS"

# 2. Safe Temp & Cache Cleanup (never touches user Documents/Downloads/Pictures)
Write-Host "[2/6] Cleaning Temp, Windows Update Cache & Logs..." -ForegroundColor Yellow
$freedBefore = (Get-PSDrive C).Free
$cleanPaths = @(
    "$env:TEMP\*",
    "C:\Windows\Temp\*",
    "C:\Windows\Prefetch\*",
    "C:\Windows\SoftwareDistribution\Download\*"
)
Stop-Service -Name wuauserv -Force
foreach ($p in $cleanPaths) {
    Remove-Item -Path $p -Recurse -Force
}
Start-Service -Name wuauserv
dism.exe /Online /Cleanup-Image /StartComponentCleanup /Quiet
$freedMB = [math]::Round(((Get-PSDrive C).Free - $freedBefore) / 1MB, 1)
Write-Host "  -> Freed approx: $freedMB MB" -ForegroundColor Green

# 3. Reduce RAM & Background Bloat (Telemetry, Background UWP Apps, Tips/Widgets)
Write-Host "[3/6] Reducing Background RAM & Telemetry Bloat..." -ForegroundColor Yellow
$servicesToDisable = @(
    "DiagTrack",          # Connected User Experiences and Telemetry
    "dmwappushservice",   # WAP Push Message Routing
    "MapsBroker",         # Downloaded Maps Manager
    "RetailDemo"          # Retail Demo Service
)
foreach ($svc in $servicesToDisable) {
    Stop-Service -Name $svc -Force
    Set-Service -Name $svc -StartupType Disabled
}

# Disable UWP Background Apps globally
New-Item -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\BackgroundAccessApplications" -Name "GlobalUserDisabled" -Value 1 -Type DWord

# Disable Bing Web Search in Start Menu & Consumer Suggestions
New-Item -Path "HKCU:\Software\Policies\Microsoft\Windows\Explorer" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Policies\Microsoft\Windows\Explorer" -Name "DisableSearchBoxSuggestions" -Value 1 -Type DWord
New-Item -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager" -Name "SubscribedContent-338389Enabled" -Value 0 -Type DWord
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\ContentDeliveryManager" -Name "SilentInstalledAppsEnabled" -Value 0 -Type DWord

# Disable Telemetry Scheduled Tasks
$tasks = @(
    "\Microsoft\Windows\Application Experience\Microsoft Compatibility Appraiser",
    "\Microsoft\Windows\Application Experience\ProgramDataUpdater",
    "\Microsoft\Windows\Customer Experience Improvement Program\Consolidator",
    "\Microsoft\Windows\Customer Experience Improvement Program\UsbCeip"
)
foreach ($t in $tasks) {
    schtasks /Change /TN $t /Disable 2>$null | Out-Null
}

# 4. Lighter Desktop Visuals (cuts DWM GPU & RAM overhead while keeping crisp text)
Write-Host "[4/6] Turning off heavy Transparency & Animation bloat..." -ForegroundColor Yellow
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Themes\Personalize" -Name "EnableTransparency" -Value 0 -Type DWord
Set-ItemProperty -Path "HKCU:\Control Panel\Desktop\WindowMetrics" -Name "MinAnimate" -Value "0"
Set-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\VisualEffects" -Name "VisualFXSetting" -Value 2 -Type DWord

# 5. GPU & Gaming / Max Output Tweaks (HAGS + Game Mode + Foreground Priority)
Write-Host "[5/6] Enabling Hardware GPU Scheduling, Game Mode & Foreground Boost..." -ForegroundColor Yellow
Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\GraphicsDrivers" -Name "HwSchMode" -Value 2 -Type DWord
New-Item -Path "HKCU:\Software\Microsoft\GameBar" -Force | Out-Null
Set-ItemProperty -Path "HKCU:\Software\Microsoft\GameBar" -Name "AllowAutoGameMode" -Value 1 -Type DWord
Set-ItemProperty -Path "HKCU:\Software\Microsoft\GameBar" -Name "AutoGameModeEnabled" -Value 1 -Type DWord
# Foreground app priority (Win32PrioritySeparation = 26 hex = 38 dec)
Set-ItemProperty -Path "HKLM:\SYSTEM\CurrentControlSet\Control\PriorityControl" -Name "Win32PrioritySeparation" -Value 38 -Type DWord

# 6. Power Plan: Unlock & Activate Ultimate Performance (or High Performance fallback)
Write-Host "[6/6] Activating High/Ultimate Performance Power Plan..." -ForegroundColor Yellow
$ult = powercfg -duplicatescheme e9a42b02-d5df-448d-aa00-03f14749eb61 2>&1
if ($ult -match "([0-9a-fA-F-]{36})") {
    powercfg /setactive $matches[1]
    Write-Host "  -> Ultimate Performance active ($($matches[1]))" -ForegroundColor Green
} else {
    powercfg /setactive 8c5e7fda-e8bf-4a96-9a85-a6e23a8c635c
    Write-Host "  -> High Performance active" -ForegroundColor Green
}
# Disable Hibernation file (hiberfil.sys) only if you don't use Hibernate — saves ~4-12GB SSD
powercfg /h off

Write-Host "`n=====================================================" -ForegroundColor Green
Write-Host " Done! Restart your laptop once for all tweaks to apply." -ForegroundColor Green
Write-Host " (Run 3_RESTORE_DEFAULTS.bat anytime to revert.)" -ForegroundColor Green
Write-Host "=====================================================" -ForegroundColor Green
