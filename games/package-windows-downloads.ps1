$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$WebPublic = Join-Path $Root "multiwebsite - Copy\public"
$DownloadsDir = Join-Path $WebPublic "downloads"
$StageRoot = Join-Path $PSScriptRoot "_win_stage"
$MpServerSrc = Join-Path $Root "fps-3d-game\server\mp-server.js"

if (Test-Path $StageRoot) { Remove-Item -Recurse -Force $StageRoot }
New-Item -ItemType Directory -Force -Path $StageRoot | Out-Null
New-Item -ItemType Directory -Force -Path $DownloadsDir | Out-Null

$Games = @(
  @{ Id = "shadow-protocol"; Title = "SHADOW PROTOCOL (Tactical FPS + Multiplayer)"; Zip = "Shadow-Protocol-Windows.zip"; Bat = "Play-Shadow-Protocol-Windows.bat"; Port = 4173; Src = (Join-Path $WebPublic "games\shadow-protocol"); IncludeMp = $true },
  @{ Id = "valorant-protocol"; Title = "VALORANT PROTOCOL (5v5 Tactical Spike)"; Zip = "Valorant-Protocol-Windows.zip"; Bat = "Play-Valorant-Protocol-Windows.bat"; Port = 4174; Src = (Join-Path $WebPublic "games\valorant-protocol"); IncludeMp = $false },
  @{ Id = "aetheria-impact"; Title = "AETHERIA IMPACT (Open-World Elemental RPG)"; Zip = "Aetheria-Impact-Windows.zip"; Bat = "Play-Aetheria-Impact-Windows.bat"; Port = 4175; Src = (Join-Path $WebPublic "games\aetheria-impact"); IncludeMp = $false },
  @{ Id = "voxelcraft-3d"; Title = "VOXELCRAFT 3D (Blocky Voxel Sandbox)"; Zip = "VoxelCraft-3D-Windows.zip"; Bat = "Play-VoxelCraft-3D-Windows.bat"; Port = 4176; Src = (Join-Path $WebPublic "games\voxelcraft-3d"); IncludeMp = $false }
)

$UniversalLauncherPs1 = @'
param(
  [string]$Title = "BattamizDill 3D Game",
  [int]$Port = 4173,
  [string]$DistSubDir = "dist"
)

$ErrorActionPreference = "Stop"
$BaseDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$DistDir = Join-Path $BaseDir $DistSubDir
$MpServer = Join-Path $BaseDir "server\mp-server.js"
$ProfileDir = Join-Path $env:LOCALAPPDATA "BattamizGames\$($Title -replace '[^a-zA-Z0-9]', '_')"

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   $Title - WINDOWS GPU CLOUD EDITION" -ForegroundColor Cyan
Write-Host "   Online Login & Progression Sync: https://battamizdill.com" -ForegroundColor Yellow
Write-Host "==========================================================" -ForegroundColor Cyan

$ServerProc = $null
$HasNode = $null -ne (Get-Command node -ErrorAction SilentlyContinue)

if ($HasNode -and (Test-Path $MpServer)) {
  Write-Host "[1/2] Starting Local High-Speed & LAN Multiplayer Server (port $Port)..." -ForegroundColor Green
  $env:MP_PORT = "$Port"
  $ServerProc = Start-Process -FilePath "node" -ArgumentList "`"$MpServer`"" -WorkingDirectory $BaseDir -PassThru -WindowStyle Minimized
} else {
  Write-Host "[1/2] Starting Zero-Install Native Windows Local Server (port $Port)..." -ForegroundColor Green
  $MiniHttp = @"
`$listener = New-Object System.Net.HttpListener
`$listener.Prefixes.Add('http://127.0.0.1:$Port/')
`$listener.Start()
`$root = '$DistDir'
`$mimes = @{ '.html'='text/html; charset=utf-8'; '.js'='application/javascript; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.json'='application/json'; '.png'='image/png'; '.svg'='image/svg+xml' }
while (`$listener.IsListening) {
  try {
    `$ctx = `$listener.GetContext()
    `$rel = `$ctx.Request.Url.AbsolutePath.TrimStart('/')
    if (-not `$rel) { `$rel = 'index.html' }
    `$file = Join-Path `$root `$rel
    if (-not (Test-Path `$file -PathType Leaf)) { `$file = Join-Path `$root 'index.html' }
    `$bytes = [System.IO.File]::ReadAllBytes(`$file)
    `$ext = [System.IO.Path]::GetExtension(`$file).ToLower()
    `$ctx.Response.ContentType = if (`$mimes.ContainsKey(`$ext)) { `$mimes[`$ext] } else { 'application/octet-stream' }
    `$ctx.Response.ContentLength64 = `$bytes.Length
    `$ctx.Response.OutputStream.Write(`$bytes, 0, `$bytes.Length)
    `$ctx.Response.OutputStream.Close()
  } catch { break }
}
"@
  $Encoded = [Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes($MiniHttp))
  $ServerProc = Start-Process -FilePath "powershell.exe" -ArgumentList "-NoProfile -WindowStyle Hidden -EncodedCommand $Encoded" -PassThru
}

Start-Sleep -Milliseconds 850

$Candidates = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Microsoft\Edge\Application\msedge.exe",
  "${env:ProgramFiles}\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe"
)
$Engine = $Candidates | Where-Object { Test-Path $_ } | Select-Object -First 1

New-Item -ItemType Directory -Force -Path $ProfileDir | Out-Null
Write-Host "[2/2] Launching Standalone Windows GPU Window (Uncapped FPS)..." -ForegroundColor Cyan

if ($Engine) {
  $ArgsList = @(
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
  $AppProc = Start-Process -FilePath $Engine -ArgumentList $ArgsList -PassThru
  $AppProc.WaitForExit()
} else {
  Start-Process "http://127.0.0.1:$Port"
  Read-Host "Press Enter after closing the game to stop the local server"
}

if ($ServerProc -and -not $ServerProc.HasExited) {
  Stop-Process -Id $ServerProc.Id -Force -ErrorAction SilentlyContinue
}
'@

# Package each of the 4 standalone games
foreach ($g in $Games) {
  $Stage = Join-Path $StageRoot $g.Id
  New-Item -ItemType Directory -Force -Path (Join-Path $Stage "dist") | Out-Null
  Copy-Item -Recurse -Force (Join-Path $g.Src "*") (Join-Path $Stage "dist")

  if ($g.IncludeMp -and (Test-Path $MpServerSrc)) {
    New-Item -ItemType Directory -Force -Path (Join-Path $Stage "server") | Out-Null
    Copy-Item -Force $MpServerSrc (Join-Path $Stage "server\mp-server.js")
  }

  Set-Content -Path (Join-Path $Stage "launch-desktop.ps1") -Value $UniversalLauncherPs1 -Encoding UTF8

  $BatBody = "@echo off`r`ntitle $($g.Title)`r`npowershell -NoProfile -ExecutionPolicy Bypass -File `"%~dp0launch-desktop.ps1`" -Title `"$($g.Title)`" -Port $($g.Port) -DistSubDir `"dist`"`r`n"
  Set-Content -Path (Join-Path $Stage $g.Bat) -Value $BatBody -Encoding ASCII

  $Readme = @"
$($g.Title) — Portable Windows GPU Cloud Edition
============================================================
HOW TO PLAY ON WINDOWS (High FPS GPU Window + Cloud Progression):
1. Extract this ZIP folder anywhere on your PC.
2. Make sure you are connected to the Internet (required to sign in & sync).
3. Double-click: $($g.Bat)
4. Log in or Sign Up (with 6-Digit OTP) using your battamizdill.com Cloud Account.
5. Your Level, Rank, Battle Pass (Tier 1-30), Story Acts/Chapters & Saves sync
   automatically with https://battamizdill.com!

Works on Windows 10 & Windows 11 (No Node.js or extra installer required).
"@
  Set-Content -Path (Join-Path $Stage "README-WINDOWS.txt") -Value $Readme -Encoding UTF8

  $ZipOut = Join-Path $DownloadsDir $g.Zip
  if (Test-Path $ZipOut) { Remove-Item -Force $ZipOut }
  Compress-Archive -Path (Join-Path $Stage "*") -DestinationPath $ZipOut -CompressionLevel Optimal
  Write-Host "Packaged: $ZipOut"
}

# Package All-in-One 4-Game Windows Arcade Pack
$PackStage = Join-Path $StageRoot "all-4-games"
New-Item -ItemType Directory -Force -Path $PackStage | Out-Null
Set-Content -Path (Join-Path $PackStage "launch-desktop.ps1") -Value $UniversalLauncherPs1 -Encoding UTF8
New-Item -ItemType Directory -Force -Path (Join-Path $PackStage "server") | Out-Null
Copy-Item -Force $MpServerSrc (Join-Path $PackStage "server\mp-server.js")

foreach ($g in $Games) {
  $Sub = Join-Path $PackStage "games\$($g.Id)"
  New-Item -ItemType Directory -Force -Path $Sub | Out-Null
  Copy-Item -Recurse -Force (Join-Path $g.Src "*") $Sub
}

$MenuBat = @'
@echo off
title BATTAMIZDILL 4-GAME WINDOWS ARCADE LAUNCHER
:menu
cls
echo ============================================================
echo        BATTAMIZDILL 3D GAMES - WINDOWS GPU LAUNCHER
echo ============================================================
echo.
echo   [1] SHADOW PROTOCOL      (Tactical FPS + TDM + FFA + Multiplayer)
echo   [2] VALORANT PROTOCOL    (5v5 Tactical Spike + Abilities + Buy Menu)
echo   [3] AETHERIA IMPACT      (Genshin-Style Open-World Elemental RPG)
echo   [4] VOXELCRAFT 3D        (Minecraft-Style Blocky Sandbox + Survival)
echo   [0] Exit
echo.
set /p choice=Select a game to launch (1-4): 
if "%choice%"=="1" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch-desktop.ps1" -Title "SHADOW PROTOCOL" -Port 4173 -DistSubDir "games\shadow-protocol" & goto menu
if "%choice%"=="2" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch-desktop.ps1" -Title "VALORANT PROTOCOL" -Port 4174 -DistSubDir "games\valorant-protocol" & goto menu
if "%choice%"=="3" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch-desktop.ps1" -Title "AETHERIA IMPACT" -Port 4175 -DistSubDir "games\aetheria-impact" & goto menu
if "%choice%"=="4" powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0launch-desktop.ps1" -Title "VOXELCRAFT 3D" -Port 4176 -DistSubDir "games\voxelcraft-3d" & goto menu
if "%choice%"=="0" exit /b
goto menu
'@
Set-Content -Path (Join-Path $PackStage "Launch-All-4-Games-Windows.bat") -Value $MenuBat -Encoding ASCII

$PackZip = Join-Path $DownloadsDir "BattamizDill-All-4-Games-Windows.zip"
if (Test-Path $PackZip) { Remove-Item -Force $PackZip }
Compress-Archive -Path (Join-Path $PackStage "*") -DestinationPath $PackZip -CompressionLevel Optimal
Write-Host "Packaged All-in-One Pack: $PackZip"

Remove-Item -Recurse -Force $StageRoot
Get-ChildItem $DownloadsDir | ForEach-Object { "$($_.Name) ($([Math]::Round($_.Length / 1KB, 1)) KB)" }
