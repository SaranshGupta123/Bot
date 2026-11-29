#!/usr/bin/env bash
set -euo pipefail

echo "============================================================"
echo "  Discord Multi-Platform Music Bot - Ubuntu VPS Installer"
echo "============================================================"

# 1. System packages: ffmpeg, python3, curl, ca-certificates
echo "[1/5] Installing system dependencies (ffmpeg, python3, curl)..."
sudo apt-get update -y
sudo apt-get install -y curl ca-certificates gnupg ffmpeg python3

# 2. Node.js 22 LTS (if not installed or older than v20)
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 20 ]; then
  echo "[2/5] Installing Node.js 22 LTS..."
  curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
  sudo apt-get install -y nodejs
else
  echo "[2/5] Node.js $(node -v) already installed."
fi

# 3. Latest standalone compiled yt-dlp binary (bundles its own Python — works on Ubuntu 20.04/22.04/24.04!)
ARCH="$(uname -m)"
if [ "$ARCH" = "aarch64" ] || [ "$ARCH" = "arm64" ]; then
  YTDLP_ASSET="yt-dlp_linux_aarch64"
else
  YTDLP_ASSET="yt-dlp_linux"
fi
echo "[3/5] Installing standalone ${YTDLP_ASSET} to /usr/local/bin/yt-dlp..."
sudo curl -fsSL "https://github.com/yt-dlp/yt-dlp/releases/latest/download/${YTDLP_ASSET}" -o /usr/local/bin/yt-dlp
sudo chmod a+rx /usr/local/bin/yt-dlp

# 4. Install Node dependencies & PM2
echo "[4/5] Installing Node.js dependencies and PM2..."
npm install --omit=dev
if ! command -v pm2 >/dev/null 2>&1; then
  sudo npm install -g pm2
fi

# 5. Start bot with PM2 & configure auto-start on reboot
echo "[5/5] Starting Music Bot with PM2..."
mkdir -p logs
pm2 delete discord-music-bot >/dev/null 2>&1 || true
pm2 start ecosystem.config.js
pm2 save

echo ""
echo "✅ Installation complete!"
echo "   • yt-dlp version : $(yt-dlp --version)"
echo "   • ffmpeg version : $(ffmpeg -version | head -n 1)"
echo "   • Node.js version: $(node -v)"
echo ""
echo "Useful commands:"
echo "   pm2 logs discord-music-bot     # Watch live logs"
echo "   pm2 restart discord-music-bot  # Restart bot"
echo "   pm2 startup                    # Enable auto-start after VPS reboot"
echo "   sudo yt-dlp -U                 # Update yt-dlp anytime"
