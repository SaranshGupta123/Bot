#!/bin/bash
# Lightweight VPS RAM, CPU & Log Resource Manager
set -euo pipefail

# 1. Trim oversized PM2 & Bot logs (> 5 MB -> keep last 500 lines)
for dir in /root/.pm2/logs /root/Bot/logs; do
  [ -d "$dir" ] || continue
  while IFS= read -r -d '' f; do
    tail -n 500 "$f" > "${f}.tmp" && mv "${f}.tmp" "$f"
  done < <(find "$dir" -maxdepth 1 -type f -name "*.log" -size +5M -print0)
done

# 2. If available RAM drops below 700 MB, flush Linux page/slab cache safely
AVAIL_MB=$(awk '/MemAvailable/ {printf "%d", $2/1024}' /proc/meminfo)
if [ "${AVAIL_MB:-2000}" -lt 700 ]; then
  sync
  echo 3 > /proc/sys/vm/drop_caches
fi
