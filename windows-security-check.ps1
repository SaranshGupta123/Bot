<#
.SYNOPSIS
  Read-only Windows Security & Infostealer Audit Script for your local PC.
  Inspects Startup entries, Scheduled Tasks, Chrome/Edge extensions,
  recently added executables/scripts in AppData/Temp/Downloads, and active network connections.
#>

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  Windows Local PC Security & Infostealer Audit" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

Write-Host "`n[1/5] Windows Defender Status:" -ForegroundColor Yellow
try {
  Get-MpComputerStatus | Select-Object AntivirusEnabled, RealTimeProtectionEnabled, AntispywareEnabled, QuickScanAge, FullScanAge | Format-List
} catch {
  Write-Warning "Could not query Microsoft Defender status."
}

Write-Host "`n[2/5] Startup Programs & Registry Run Keys:" -ForegroundColor Yellow
Get-ItemProperty "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run" -ErrorAction SilentlyContinue | Format-List
Get-ItemProperty "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run" -ErrorAction SilentlyContinue | Format-List
Get-ChildItem "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Startup" -ErrorAction SilentlyContinue | Select-Object Name, LastWriteTime

Write-Host "`n[3/5] Non-Microsoft Scheduled Tasks (Enabled):" -ForegroundColor Yellow
Get-ScheduledTask | Where-Object { $_.State -ne "Disabled" -and $_.TaskPath -notlike "\Microsoft\*" } |
  Select-Object TaskName, TaskPath, State | Format-Table -AutoSize

Write-Host "`n[4/5] Recent Executables/Scripts (Last 14 Days in AppData, Temp, Downloads):" -ForegroundColor Yellow
$cutoff = (Get-Date).AddDays(-14)
$scanDirs = @("$env:APPDATA", "$env:LOCALAPPDATA\Temp", "$env:USERPROFILE\Downloads")
foreach ($dir in $scanDirs) {
  if (Test-Path $dir) {
    Get-ChildItem -Path $dir -Recurse -File -ErrorAction SilentlyContinue |
      Where-Object { $_.LastWriteTime -ge $cutoff -and $_.Extension -in @(".exe", ".dll", ".bat", ".cmd", ".vbs", ".ps1", ".js", ".scr") } |
      Select-Object FullName, Length, LastWriteTime | Format-Table -AutoSize
  }
}

Write-Host "`n[5/5] Installed Chrome & Edge Extensions:" -ForegroundColor Yellow
$extRoots = @(
  "$env:LOCALAPPDATA\Google\Chrome\User Data\Default\Extensions",
  "$env:LOCALAPPDATA\Microsoft\Edge\User Data\Default\Extensions"
)
foreach ($root in $extRoots) {
  if (Test-Path $root) {
    Write-Host "Browser Extensions in: $root" -ForegroundColor Green
    Get-ChildItem $root -Directory -ErrorAction SilentlyContinue | ForEach-Object {
      $manifest = Get-ChildItem $_.FullName -Recurse -Filter "manifest.json" -ErrorAction SilentlyContinue | Select-Object -First 1
      $extName = "(unknown)"
      if ($manifest) {
        try {
          $j = Get-Content $manifest.FullName -Raw | ConvertFrom-Json
          if ($j.name -and $j.name -notlike "__MSG_*") { $extName = $j.name }
        } catch {}
      }
      [PSCustomObject]@{ Id = $_.Name; Name = $extName; Modified = $_.LastWriteTime }
    } | Format-Table -AutoSize
  }
}

Write-Host "`nTip: To start a full Microsoft Defender scan now, run:" -ForegroundColor Cyan
Write-Host "  Start-MpScan -ScanType FullScan" -ForegroundColor White
Write-Host "Or for an Offline Rootkit/Infostealer Scan (reboots PC):" -ForegroundColor Cyan
Write-Host "  Start-MpWDOScan" -ForegroundColor White
