# Windows Laptop Full Specs & Bottleneck Inspector
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "   Windows Laptop Specs & Resource Audit" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

$reportPath = Join-Path $PSScriptRoot "laptop-specs-report.txt"
$out = New-Object System.Collections.Generic.List[string]
function Log($txt) {
    Write-Host $txt
    $out.Add($txt)
}

$os = Get-CimInstance Win32_OperatingSystem
$cs = Get-CimInstance Win32_ComputerSystem
$cpu = Get-CimInstance Win32_Processor | Select-Object -First 1
$gpus = Get-CimInstance Win32_VideoController
$ramSticks = Get-CimInstance Win32_PhysicalMemory
$disks = Get-CimInstance Win32_LogicalDisk -Filter "DriveType=3"
$battery = Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue
$powerPlan = (powercfg /getactivescheme)

Log ""
Log "[1] SYSTEM & OS"
Log "  Model        : $($cs.Manufacturer) $($cs.Model)"
Log "  Windows      : $($os.Caption) (Build $($os.BuildNumber))"
Log "  Uptime       : $((Get-Date) - $os.LastBootUpTime | ForEach-Object { '{0}d {1}h {2}m' -f $_.Days, $_.Hours, $_.Minutes })"

Log ""
Log "[2] CPU"
Log "  Processor    : $($cpu.Name.Trim())"
Log "  Cores / Thr  : $($cpu.NumberOfCores) Cores / $($cpu.NumberOfLogicalProcessors) Threads"
Log "  Max Clock    : $($cpu.MaxClockSpeed) MHz | Current Load: $($cpu.LoadPercentage)%"

Log ""
Log "[3] RAM (Memory)"
$totalRamGB = [math]::Round($os.TotalVisibleMemorySize / 1MB, 2)
$freeRamGB  = [math]::Round($os.FreePhysicalMemory / 1MB, 2)
$usedRamGB  = [math]::Round($totalRamGB - $freeRamGB, 2)
Log "  Total / Used : $usedRamGB GB / $totalRamGB GB (Free: $freeRamGB GB)"
foreach ($s in $ramSticks) {
    $cap = [math]::Round($s.Capacity / 1GB, 1)
    Log "  Slot         : $cap GB @ $($s.Speed) MHz ($($s.Manufacturer))"
}

Log ""
Log "[4] GPU"
foreach ($g in $gpus) {
    $vram = if ($g.AdapterRAM -gt 0) { [math]::Round($g.AdapterRAM / 1GB, 2).ToString() + " GB" } else { "Shared/Dynamic" }
    Log "  GPU          : $($g.Name) | Driver: $($g.DriverVersion) | VRAM: $vram"
}

Log ""
Log "[5] STORAGE"
foreach ($d in $disks) {
    $sz = [math]::Round($d.Size / 1GB, 1)
    $fr = [math]::Round($d.FreeSpace / 1GB, 1)
    $us = [math]::Round($sz - $fr, 1)
    Log "  Drive $($d.DeviceID)    : $us GB used / $sz GB total ($fr GB free)"
}

Log ""
Log "[6] POWER & BATTERY"
Log "  Active Plan  : $powerPlan"
if ($battery) {
    Log "  Battery      : $($battery.EstimatedChargeRemaining)% (Status: $($battery.BatteryStatus))"
} else {
    Log "  Battery      : Not detected / AC Desktop"
}

Log ""
Log "[7] TOP 15 RAM-USING PROCESSES"
Get-Process | Sort-Object WorkingSet64 -Descending | Select-Object -First 15 | ForEach-Object {
    $mb = [math]::Round($_.WorkingSet64 / 1MB, 1)
    Log ("  {0,-28} {1,8} MB   CPU: {2,7:N1}s" -f $_.ProcessName, $mb, $_.CPU)
}

Log ""
Log "[8] STARTUP APPS (HKCU & HKLM Run)"
foreach ($regPath in @(
    "HKCU:\Software\Microsoft\Windows\CurrentVersion\Run",
    "HKLM:\Software\Microsoft\Windows\CurrentVersion\Run"
)) {
    if (Test-Path $regPath) {
        $props = Get-ItemProperty $regPath
        $props.PSObject.Properties | Where-Object { $_.Name -notmatch '^PS' } | ForEach-Object {
            Log "  [$($regPath.Split(':')[0])] $($_.Name) -> $($_.Value)"
        }
    }
}

$out | Out-File -FilePath $reportPath -Encoding UTF8
Write-Host ""
Write-Host "Saved full report to: $reportPath" -ForegroundColor Green
Write-Host "Paste this report in chat if you want custom per-app tuning!" -ForegroundColor Yellow
