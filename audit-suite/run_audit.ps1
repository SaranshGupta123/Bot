param(
  [string]$Code = "",
  [string]$Url = "",
  [string]$Out = ""
)

$script = Join-Path $PSScriptRoot "run_audit.py"
$argsList = @($script)
if ($Code) { $argsList += @("--code", $Code) }
if ($Url)  { $argsList += @("--url", $Url) }
if ($Out)  { $argsList += @("--out", $Out) }

if (-not $Code -and -not $Url) {
  Write-Host "Usage:" -ForegroundColor Cyan
  Write-Host '  .\run_audit.ps1 -Code "D:\path\to\project"'
  Write-Host '  .\run_audit.ps1 -Url "https://yoursite.com"'
  Write-Host '  .\run_audit.ps1 -Code "D:\path\to\project" -Url "https://yoursite.com" -Out "reports\Full_Audit.xlsx"'
  exit 1
}

python @argsList
