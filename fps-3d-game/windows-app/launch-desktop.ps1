param(
  [int]$Port = 4173
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $PSScriptRoot
$DistIndex = Join-Path $RootDir "dist\index.html"
$ServerScript = Join-Path $RootDir "server\mp-server.js"
$ProfileDir = Join-Path $env:LOCALAPPDATA "ShadowOmniverse3D\DesktopProfile"

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   SHADOW OMNIVERSE 3D - NATIVE WINDOWS DESKTOP LAUNCHER  " -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan

# Auto-build if dist/index.html is missing
if (-not (Test-Path $DistIndex)) {
  Write-Host "[1/3] Building game bundle..." -ForegroundColor Yellow
  Push-Location $RootDir
  npm run build
  Pop-Location
}

# Start local High-Speed Static + WebSocket Multiplayer Server
Write-Host "[2/3] Starting Desktop + LAN Multiplayer Server on port $Port..." -ForegroundColor Green
$env:MP_PORT = "$Port"
$ServerProc = Start-Process -FilePath "node" -ArgumentList "`"$ServerScript`"" -WorkingDirectory $RootDir -PassThru -WindowStyle Minimized

Start-Sleep -Milliseconds 900

# Print LAN IP for friends to join Multiplayer Rooms
$LanIps = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
  Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } |
  Select-Object -ExpandProperty IPAddress -Unique
if ($LanIps) {
  Write-Host "  LAN Multiplayer Server (share with friends on same Wi-Fi):" -ForegroundColor Yellow
  foreach ($ip in $LanIps) {
    Write-Host "   -> ws://${ip}:${Port}/ws   (or open http://${ip}:${Port})" -ForegroundColor White
  }
}

# Find native Windows Chromium engine (Edge WebView/App or Chrome) for standalone frameless desktop window
$Candidates = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
)
$AppEngine = $Candidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if (-not $AppEngine) {
  Write-Host "No Edge/Chrome desktop runtime found; opening default handler..." -ForegroundColor Yellow
  Start-Process "http://127.0.0.1:$Port"
  exit 0
}

New-Item -ItemType Directory -Force -Path $ProfileDir | Out-Null
Write-Host "[3/3] Launching Standalone Windows Desktop Window (High-Perf GPU + Uncapped FPS)..." -ForegroundColor Cyan

$LaunchArgs = @(
  "--app=http://127.0.0.1:$Port",
  "--user-data-dir=`"$ProfileDir`"",
  "--window-size=1440,860",
  "--enable-gpu-rasterization",
  "--enable-zero-copy",
  "--ignore-gpu-blocklist",
  "--disable-frame-rate-limit",
  "--force_high_performance_gpu",
  "--no-first-run",
  "--no-default-browser-check"
)

$AppProc = Start-Process -FilePath $AppEngine -ArgumentList $LaunchArgs -PassThru
$AppProc.WaitForExit()

# Cleanly shut down background Multiplayer server when window closes
if ($ServerProc -and -not $ServerProc.HasExited) {
  Stop-Process -Id $ServerProc.Id -Force -ErrorAction SilentlyContinue
}
Write-Host "Shadow Omniverse 3D closed cleanly." -ForegroundColor Gray
