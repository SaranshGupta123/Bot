$ErrorActionPreference = "Stop"
$Csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if (-not (Test-Path $Csc)) {
  throw "csc.exe not found at $Csc"
}

$Src = Join-Path $PSScriptRoot "NetUsageMonitor.cs"
$OutExe = Join-Path $PSScriptRoot "NetUsageMonitor.exe"

Write-Host "Compiling standalone Windows binary: $OutExe ..." -ForegroundColor Cyan
& $Csc /nologo /target:winexe /optimize+ /platform:anycpu `
  /out:"$OutExe" `
  /r:System.dll `
  /r:System.Core.dll `
  /r:System.Drawing.dll `
  /r:System.Windows.Forms.dll `
  "$Src"

if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$fi = Get-Item $OutExe
Write-Host ("Built successfully: {0} ({1:N1} KB)" -f $fi.FullName, ($fi.Length / 1KB)) -ForegroundColor Green
