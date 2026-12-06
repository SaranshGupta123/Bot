#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

echo "=== Starting / Restarting ALL 22 Bots via PM2 (from $ROOT_DIR) ==="

# Clear any stale lock files left from hard kills
if [ -d "$ROOT_DIR/data/bot_locks" ]; then
  rm -f "$ROOT_DIR/data/bot_locks/"*.json || true
fi

pm2 startOrRestart ecosystem.config.js --update-env
pm2 save
pm2 status

echo ""
echo "✅ All bots restarted cleanly and saved to PM2!"
echo "   • Run 'pm2 restart all' anytime to restart every bot."
echo "   • Run 'pm2 startup' once on Ubuntu VPS to auto-start all bots after server reboot."
