#!/usr/bin/env bash
set -euo pipefail

# Connects your Ubuntu VPS antinuke.js API (:3001) to the ALREADY-CREATED
# Cloudflare Tunnel "battamiz-bot-api" (https://api.battamizdill.com)
#
# Usage:
#   chmod +x vps-connect-tunnel.sh
#   sudo ./vps-connect-tunnel.sh "<PASTE_CLOUDFLARE_TUNNEL_TOKEN>"

TUNNEL_TOKEN="${1:-}"
if [ -z "$TUNNEL_TOKEN" ]; then
  echo "Usage: sudo ./vps-connect-tunnel.sh \"<CLOUDFLARE_TUNNEL_TOKEN>\""
  echo "Get your token from: Cloudflare Zero Trust -> Networks -> Tunnels -> battamiz-bot-api -> Configure"
  exit 1
fi

echo "[1/3] Installing cloudflared..."
if ! command -v cloudflared >/dev/null 2>&1; then
  sudo mkdir -p --mode=0755 /usr/share/keyrings
  curl -fsSL https://pkg.cloudflare.com/cloudflare-main.gpg | sudo tee /usr/share/keyrings/cloudflare-main.gpg >/dev/null
  echo "deb [signed-by=/usr/share/keyrings/cloudflare-main.gpg] https://pkg.cloudflare.com/cloudflared $(lsb_release -cs) main" | sudo tee /etc/apt/sources.list.d/cloudflared.list >/dev/null
  sudo apt-get update -y
  sudo apt-get install -y cloudflared
fi

echo "[2/3] Installing & starting Cloudflare Tunnel systemd service..."
sudo cloudflared service uninstall >/dev/null 2>&1 || true
sudo cloudflared service install "$TUNNEL_TOKEN"
sudo systemctl enable --now cloudflared

echo "[3/3] Updating ALLOWED_ORIGIN in /root/Bot/.env & restarting antinuke..."
ENV_FILE="/root/Bot/.env"
if [ -f "$ENV_FILE" ]; then
  if grep -q '^ALLOWED_ORIGIN=' "$ENV_FILE"; then
    sed -i 's|^ALLOWED_ORIGIN=.*|ALLOWED_ORIGIN=https://battamizdill.com,https://www.battamizdill.com,https://battamizdill.pages.dev|' "$ENV_FILE"
  else
    printf '\nALLOWED_ORIGIN=https://battamizdill.com,https://www.battamizdill.com,https://battamizdill.pages.dev\n' >> "$ENV_FILE"
  fi
fi

pm2 restart antinuke >/dev/null 2>&1 || true

echo ""
echo "✅ Done! Verify your live tunneled API:"
echo "   curl -i https://api.battamizdill.com/api/health"
