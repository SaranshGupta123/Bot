$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $root

Write-Output "=== Starting / Restarting ALL 22 Bots via PM2 (from $root) ==="
if (!(Get-Command pm2 -ErrorAction SilentlyContinue)) {
  Write-Error "PM2 is not installed. Install it with: npm install -g pm2"
  exit 1
}

# Clear any stale lock files left by killed processes before starting fresh
$locksDir = Join-Path $root "data\bot_locks"
if (Test-Path $locksDir) {
  Get-ChildItem -Path $locksDir -Filter "*.json" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
}

pm2 startOrRestart ecosystem.config.js --update-env
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

pm2 save
pm2 status
Write-Output "✅ All bots restarted cleanly and saved to PM2! Future 'pm2 restart all' will always restore all bots."
