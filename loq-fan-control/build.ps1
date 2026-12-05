$ErrorActionPreference = "Stop"
$dir = Split-Path -Parent $MyInvocation.MyCommand.Path
$csc = "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$outExe = Join-Path $dir "LOQFanControl.exe"
$src = Join-Path $dir "LOQFanControl.cs"
$manifest = Join-Path $dir "app.manifest"

if (!(Test-Path $csc)) {
  throw "csc.exe not found at $csc"
}

& $csc `
  /nologo `
  /target:winexe `
  /optimize+ `
  /win32manifest:$manifest `
  /r:System.dll `
  /r:System.Drawing.dll `
  /r:System.Windows.Forms.dll `
  /r:System.Management.dll `
  /out:$outExe `
  $src

if ($LASTEXITCODE -ne 0) {
  throw "Compilation failed with exit code $LASTEXITCODE"
}

Write-Output "BUILD_OK: $outExe ($((Get-Item $outExe).Length) bytes)"
