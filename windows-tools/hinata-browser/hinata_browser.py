#!/usr/bin/env python3
"""
Hinata Browser v2.0 — Lightweight Chrome/Brave-style desktop browser
Features:
  - Windows Taskbar Hinata icon (AppUserModelID + .ico + circular avatar)
  - Multi-Profile Picker on launch ("Who's using Hinata Browser?")
  - Custom Profile Name, Color Accent & Photo per profile (default: uploaded reference photo)
  - Real Browser Importer: Google Chrome, Brave, Microsoft Edge, Opera, Firefox
    (import Bookmarks, History, Whole Profile, or All Browsers + HTML bookmarks)
  - Account Sign-In / Create Account + Portable Backup & Restore (.hinatabak ZIP) + Auto-Backup
  - Brave-style full Menu (⋮) & 11-section Settings window
  - Built-in Hinata Shields (Ad & Tracker Blocker) + RAM Saver (auto tab sleeping + live RAM meter)
  - Incognito/Private mode, Bookmarks Bar, History, Downloads, Find-in-Page, Zoom, Print, DevTools
"""

from __future__ import annotations

import base64
import ctypes
import hashlib
import html as html_lib
import json
import os
import re
import secrets
import shutil
import sqlite3
import sys
import tempfile
import time
import urllib.parse
import zipfile
from pathlib import Path

# Low-memory, high-performance Chromium flags (must be set before importing QApplication)
_CHROMIUM_FLAGS = [
    "--disable-extensions",
    "--disable-background-networking",
    "--disable-sync",
    "--disable-translate",
    "--disable-default-apps",
    "--disable-component-update",
    "--no-pings",
    "--disable-domain-reliability",
    "--js-flags=--max-old-space-size=384",
    "--disk-cache-size=67108864",
    "--media-cache-size=33554432",
    "--enable-gpu-rasterization",
    "--enable-zero-copy",
    "--ignore-gpu-blocklist",
]
os.environ.setdefault("QTWEBENGINE_CHROMIUM_FLAGS", " ".join(_CHROMIUM_FLAGS))

# Ensure Windows Taskbar displays Hinata's own icon instead of Python's default icon
if sys.platform == "win32":
    try:
        ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID("Hinata.Browser.Desktop.v2")
    except Exception:
        pass

try:
    import psutil
except Exception:
    psutil = None

from PyQt6.QtCore import QSize, Qt, QTimer, QUrl, pyqtSignal
from PyQt6.QtGui import (
    QColor,
    QIcon,
    QKeySequence,
    QPainter,
    QPainterPath,
    QPen,
    QPixmap,
    QShortcut,
)
from PyQt6.QtWebEngineCore import (
    QWebEngineDownloadRequest,
    QWebEnginePage,
    QWebEngineProfile,
    QWebEngineSettings,
    QWebEngineUrlRequestInterceptor,
)
from PyQt6.QtWebEngineWidgets import QWebEngineView
from PyQt6.QtWidgets import (
    QApplication,
    QCheckBox,
    QColorDialog,
    QComboBox,
    QDialog,
    QDialogButtonBox,
    QFileDialog,
    QFormLayout,
    QFrame,
    QGridLayout,
    QHBoxLayout,
    QInputDialog,
    QLabel,
    QLineEdit,
    QListWidget,
    QListWidgetItem,
    QMainWindow,
    QMenu,
    QMessageBox,
    QProgressBar,
    QPushButton,
    QRadioButton,
    QScrollArea,
    QSpinBox,
    QStackedWidget,
    QStatusBar,
    QTabWidget,
    QToolBar,
    QVBoxLayout,
    QWidget,
)

# ---------------------------------------------------------------------------
# Paths & Defaults
# ---------------------------------------------------------------------------
APP_DIR = Path(__file__).resolve().parent
ASSETS_DIR = APP_DIR / "assets"
DEFAULT_AVATAR_PATH = ASSETS_DIR / "default_avatar_cropped.jpg"
DEFAULT_BANNER_PATH = ASSETS_DIR / "default_avatar.jpg"
ICON_ICO_PATH = ASSETS_DIR / "hinata_icon.ico"
ICON_PNG_PATH = ASSETS_DIR / "hinata_icon.png"

DATA_DIR = Path.home() / ".hinata_browser"
PROFILES_DIR = DATA_DIR / "profiles"
PROFILES_INDEX = DATA_DIR / "profiles.json"
ACCOUNT_FILE = DATA_DIR / "account.json"

SEARCH_ENGINES = {
    "Google": "https://www.google.com/search?q={q}",
    "DuckDuckGo": "https://duckduckgo.com/?q={q}",
    "Bing": "https://www.bing.com/search?q={q}",
}

DEFAULT_SETTINGS = {
    "search_engine": "Google",
    "shields_enabled": True,
    "shields_level": "Standard",   # Standard | Aggressive | Off
    "show_blocked_badge": True,
    "block_fingerprinting": True,
    "block_third_party_cookies": True,
    "dnt_enabled": False,
    "ram_saver_enabled": True,
    "sleep_minutes": 5,
    "show_bookmarks_bar": True,
    "show_home_button": True,
    "compact_mode": False,
    "startup_mode": "newtab",      # newtab | continue | custom
    "startup_url": "https://www.google.com",
    "download_dir": str(Path.home() / "Downloads"),
    "ask_download_location": True,
    "language": "English (United States)",
    "spellcheck_enabled": True,
    "default_zoom": 100,
    "auto_backup_dir": "",
    "blocked_total": 0,
    "last_tabs": [],
}

DEFAULT_BOOKMARKS = [
    {"title": "YouTube", "url": "https://www.youtube.com"},
    {"title": "Google", "url": "https://www.google.com"},
    {"title": "GitHub", "url": "https://github.com"},
    {"title": "ChatGPT", "url": "https://chatgpt.com"},
    {"title": "Discord", "url": "https://discord.com/app"},
    {"title": "Reddit", "url": "https://www.reddit.com"},
]

BLOCKED_DOMAINS = (
    "doubleclick.net", "googlesyndication.com", "googleadservices.com",
    "google-analytics.com", "googletagmanager.com", "adservice.google.com",
    "pagead2.googlesyndication.com", "analytics.tiktok.com", "ads-twitter.com",
    "connect.facebook.net", "pixel.facebook.com", "scorecardresearch.com",
    "quantserve.com", "taboola.com", "outbrain.com", "criteo.com",
    "pubmatic.com", "rubiconproject.com", "adnxs.com", "openx.net",
    "casalemedia.com", "advertising.com", "amazon-adsystem.com", "hotjar.com",
    "mixpanel.com", "segment.io", "amplitude.com", "sentry.io", "popads.net",
    "popcash.net", "propellerads.com", "exoclick.com", "juicyads.com",
    "adsterra.com", "mgid.com", "revcontent.com", "media.net",
)


# ---------------------------------------------------------------------------
# Helpers: JSON, Icons, Circular Avatars, Password Hashing
# ---------------------------------------------------------------------------
def _load_json(path: Path, default):
    try:
        if path.exists():
            return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        pass
    return default


def _save_json(path: Path, data):
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, indent=2), encoding="utf-8")
    except Exception:
        pass


def get_app_icon() -> QIcon:
    for p in (ICON_ICO_PATH, ICON_PNG_PATH, DEFAULT_AVATAR_PATH):
        if p.exists():
            return QIcon(str(p))
    return QIcon()


def make_circular_pixmap(image_path: str | Path, size: int = 96, ring_color: str = "#a855f7", ring_width: int = 4) -> QPixmap:
    out = QPixmap(size, size)
    out.fill(Qt.GlobalColor.transparent)
    src = QPixmap(str(image_path)) if image_path and Path(image_path).exists() else QPixmap()
    if src.isNull() and DEFAULT_AVATAR_PATH.exists():
        src = QPixmap(str(DEFAULT_AVATAR_PATH))

    painter = QPainter(out)
    painter.setRenderHint(QPainter.RenderHint.Antialiasing, True)
    painter.setRenderHint(QPainter.RenderHint.SmoothPixmapTransform, True)

    pad = ring_width + 1
    rect_size = size - pad * 2
    path = QPainterPath()
    path.addEllipse(pad, pad, rect_size, rect_size)

    if not src.isNull():
        scaled = src.scaled(
            rect_size, rect_size,
            Qt.AspectRatioMode.KeepAspectRatioByExpanding,
            Qt.TransformationMode.SmoothTransformation,
        )
        sx = (scaled.width() - rect_size) // 2
        sy = (scaled.height() - rect_size) // 2
        painter.setClipPath(path)
        painter.drawPixmap(pad, pad, scaled, sx, sy, rect_size, rect_size)
        painter.setClipping(False)
    else:
        painter.setBrush(QColor(ring_color))
        painter.setPen(Qt.PenStyle.NoPen)
        painter.drawEllipse(pad, pad, rect_size, rect_size)

    if ring_width > 0:
        pen = QPen(QColor(ring_color))
        pen.setWidth(ring_width)
        painter.setPen(pen)
        painter.setBrush(Qt.BrushStyle.NoBrush)
        painter.drawEllipse(pad, pad, rect_size, rect_size)

    painter.end()
    return out


def _hash_password(password: str, salt: str | None = None) -> tuple[str, str]:
    if not salt:
        salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120000).hex()
    return salt, digest


# ---------------------------------------------------------------------------
# Profile Manager
# ---------------------------------------------------------------------------
def load_profiles() -> list[dict]:
    profiles = _load_json(PROFILES_INDEX, [])
    if not profiles:
        default_prof = {
            "id": "default",
            "name": "Hinata",
            "color": "#a855f7",
            "avatar": str(DEFAULT_AVATAR_PATH),
            "created": int(time.time()),
        }
        profiles = [default_prof]
        save_profiles(profiles)
    return profiles


def save_profiles(profiles: list[dict]):
    _save_json(PROFILES_INDEX, profiles)


def profile_dir(pid: str) -> Path:
    d = PROFILES_DIR / pid
    d.mkdir(parents=True, exist_ok=True)
    return d


def create_profile(name: str, color: str = "#a855f7", avatar: str | None = None) -> dict:
    profiles = load_profiles()
    pid = "p_" + secrets.token_hex(4)
    prof = {
        "id": pid,
        "name": name.strip() or "User",
        "color": color or "#a855f7",
        "avatar": avatar or str(DEFAULT_AVATAR_PATH),
        "created": int(time.time()),
    }
    profiles.append(prof)
    save_profiles(profiles)
    profile_dir(pid)
    return prof


def update_profile_record(updated: dict):
    profiles = load_profiles()
    for i, p in enumerate(profiles):
        if p["id"] == updated["id"]:
            profiles[i] = updated
            break
    save_profiles(profiles)


def delete_profile_record(pid: str):
    profiles = [p for p in load_profiles() if p["id"] != pid]
    if not profiles:
        return False
    save_profiles(profiles)
    shutil.rmtree(PROFILES_DIR / pid, ignore_errors=True)
    return True


# ---------------------------------------------------------------------------
# Browser Importer (Chrome, Brave, Edge, Opera, Firefox + HTML)
# ---------------------------------------------------------------------------
def detect_installed_browsers() -> dict[str, dict]:
    found: dict[str, dict] = {}
    local = Path(os.environ.get("LOCALAPPDATA", ""))
    roaming = Path(os.environ.get("APPDATA", ""))
    home = Path.home()

    chromium_paths = {
        "Google Chrome": [
            local / "Google/Chrome/User Data",
            home / ".config/google-chrome",
        ],
        "Brave": [
            local / "BraveSoftware/Brave-Browser/User Data",
            home / ".config/BraveSoftware/Brave-Browser",
        ],
        "Microsoft Edge": [
            local / "Microsoft/Edge/User Data",
            home / ".config/microsoft-edge",
        ],
        "Opera": [
            roaming / "Opera Software/Opera Stable",
            home / ".config/opera",
        ],
    }

    for name, roots in chromium_paths.items():
        for root in roots:
            if not root.exists():
                continue
            cand = root / "Default"
            if not cand.exists():
                cand = root
            bm = cand / "Bookmarks"
            hist = cand / "History"
            if bm.exists() or hist.exists():
                found[name] = {
                    "type": "chromium",
                    "bookmarks": bm if bm.exists() else None,
                    "history": hist if hist.exists() else None,
                }
                break

    ff_roots = [
        roaming / "Mozilla/Firefox/Profiles",
        home / ".mozilla/firefox",
    ]
    for root in ff_roots:
        if not root.exists():
            continue
        for sub in sorted(root.iterdir()):
            pl = sub / "places.sqlite"
            if sub.is_dir() and pl.exists():
                found["Mozilla Firefox"] = {
                    "type": "firefox",
                    "places": pl,
                }
                break
        if "Mozilla Firefox" in found:
            break

    return found


def _extract_chromium_bookmarks(bm_file: Path) -> list[dict]:
    out = []
    try:
        data = json.loads(bm_file.read_text(encoding="utf-8", errors="ignore"))
        def walk(node):
            if not isinstance(node, dict):
                return
            if node.get("type") == "url" and node.get("url"):
                out.append({"title": node.get("name") or node["url"], "url": node["url"]})
            for ch in node.get("children", []) or []:
                walk(ch)
        for root in (data.get("roots") or {}).values():
            walk(root)
    except Exception:
        pass
    return out


def _extract_chromium_history(hist_file: Path, limit: int = 300) -> list[dict]:
    out = []
    tmp = None
    try:
        fd, tmp = tempfile.mkstemp(suffix=".sqlite")
        os.close(fd)
        shutil.copy2(hist_file, tmp)
        con = sqlite3.connect(tmp)
        cur = con.cursor()
        cur.execute(
            "SELECT url, title, last_visit_time FROM urls ORDER BY last_visit_time DESC LIMIT ?",
            (limit,),
        )
        for url, title, _ts in cur.fetchall():
            if url and url.startswith(("http://", "https://")):
                out.append({"title": title or url, "url": url, "ts": int(time.time())})
        con.close()
    except Exception:
        pass
    finally:
        if tmp and os.path.exists(tmp):
            os.remove(tmp)
    return out


def _extract_firefox_data(places_file: Path, want_bm: bool, want_hist: bool, limit: int = 300) -> tuple[list[dict], list[dict]]:
    bms, hist = [], []
    tmp = None
    try:
        fd, tmp = tempfile.mkstemp(suffix=".sqlite")
        os.close(fd)
        shutil.copy2(places_file, tmp)
        con = sqlite3.connect(tmp)
        cur = con.cursor()
        if want_bm:
            cur.execute(
                "SELECT b.title, p.url FROM moz_bookmarks b JOIN moz_places p ON b.fk = p.id "
                "WHERE p.url LIKE 'http%' LIMIT 500"
            )
            for title, url in cur.fetchall():
                bms.append({"title": title or url, "url": url})
        if want_hist:
            cur.execute(
                "SELECT title, url FROM moz_places WHERE url LIKE 'http%' "
                "ORDER BY last_visit_date DESC LIMIT ?",
                (limit,),
            )
            for title, url in cur.fetchall():
                hist.append({"title": title or url, "url": url, "ts": int(time.time())})
        con.close()
    except Exception:
        pass
    finally:
        if tmp and os.path.exists(tmp):
            os.remove(tmp)
    return bms, hist


def extract_html_bookmarks(path: Path) -> list[dict]:
    out = []
    try:
        txt = path.read_text(encoding="utf-8", errors="ignore")
        for m in re.finditer(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', txt, re.I | re.S):
            url = html_lib.unescape(m.group(1).strip())
            title = html_lib.unescape(re.sub(r"<[^>]+>", "", m.group(2)).strip()) or url
            if url.startswith(("http://", "https://")):
                out.append({"title": title[:60], "url": url})
    except Exception:
        pass
    return out


def merge_unique_urls(existing: list[dict], incoming: list[dict], limit: int = 500) -> list[dict]:
    seen = {x.get("url") for x in existing}
    merged = list(existing)
    for item in incoming:
        u = item.get("url")
        if u and u not in seen:
            seen.add(u)
            merged.append(item)
    return merged[:limit]


# ---------------------------------------------------------------------------
# Backup & Restore (.hinatabak ZIP)
# ---------------------------------------------------------------------------
def export_profile_backup(prof: dict, dest_zip: Path) -> bool:
    try:
        pdir = profile_dir(prof["id"])
        dest_zip.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(dest_zip, "w", zipfile.ZIP_DEFLATED) as zf:
            zf.writestr("profile.json", json.dumps(prof, indent=2))
            for fname in ("bookmarks.json", "history.json", "settings.json"):
                fp = pdir / fname
                if fp.exists():
                    zf.write(fp, fname)
            av = prof.get("avatar")
            if av and Path(av).exists():
                zf.write(av, f"avatar{Path(av).suffix}")
        return True
    except Exception:
        return False


def restore_profile_backup(src_zip: Path, target_prof: dict) -> bool:
    try:
        pdir = profile_dir(target_prof["id"])
        with zipfile.ZipFile(src_zip, "r") as zf:
            names = zf.namelist()
            for fname in ("bookmarks.json", "history.json", "settings.json"):
                if fname in names:
                    (pdir / fname).write_bytes(zf.read(fname))
            for n in names:
                if n.startswith("avatar."):
                    av_out = pdir / n
                    av_out.write_bytes(zf.read(n))
                    target_prof["avatar"] = str(av_out)
                    update_profile_record(target_prof)
                    break
        return True
    except Exception:
        return False


# ---------------------------------------------------------------------------
# New Tab HTML Generator (Uses profile photo & accent color!)
# ---------------------------------------------------------------------------
def build_newtab_html(prof: dict, search_engine: str, blocked_total: int, bookmarks: list[dict]) -> str:
    accent = prof.get("color", "#a855f7")
    pname = html_lib.escape(prof.get("name", "Hinata"))
    action_url = SEARCH_ENGINES.get(search_engine, SEARCH_ENGINES["Google"]).replace("{q}", "")

    # Use FULL original landscape portrait on New Tab so head & face are NEVER cropped!
    bg_path = Path(prof.get("avatar", ""))
    if not bg_path.exists() or bg_path.resolve() == DEFAULT_AVATAR_PATH.resolve():
        bg_path = DEFAULT_BANNER_PATH if DEFAULT_BANNER_PATH.exists() else DEFAULT_AVATAR_PATH
    avatar_data_uri = ""
    if bg_path.exists():
        try:
            b64 = base64.b64encode(bg_path.read_bytes()).decode("ascii")
            mime = "image/png" if bg_path.suffix.lower() == ".png" else "image/jpeg"
            avatar_data_uri = f"data:{mime};base64,{b64}"
        except Exception:
            pass

    tiles_html = ""
    for i, bm in enumerate(bookmarks[:6]):
        title = html_lib.escape((bm.get("title") or "Site")[:14])
        url = html_lib.escape(bm.get("url") or "https://www.google.com")
        letter = html_lib.escape((title[:1] or "H").upper())
        delay = 0.08 + i * 0.05
        tiles_html += f"""
        <a class="tile" href="{url}" style="animation-delay:{delay:.2f}s">
            <div class="tile-icon">{letter}</div>
            <div class="tile-label">{title}</div>
        </a>"""

    bg_layer = (
        f'<div class="bg" style="background-image:url(\'{avatar_data_uri}\');"></div>'
        if avatar_data_uri
        else '<div class="bg bg-fallback"></div>'
    )

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>New Tab — Hinata</title>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  html, body {{ width: 100%; height: 100%; overflow: hidden; }}
  body {{
    font-family: "Segoe UI", system-ui, sans-serif;
    color: #f8f6ff;
    background: #0d0a14;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 32px 24px;
    position: relative;
  }}
  .bg {{
    position: fixed; inset: -16px;
    background-size: cover;
    background-position: 78% 10%;
    background-repeat: no-repeat;
    filter: brightness(0.72) saturate(1.06);
    animation: kenburns 22s ease-in-out infinite alternate;
    z-index: 0;
  }}
  .bg-fallback {{
    background: radial-gradient(circle at 22% 18%, #4c1d95 0%, #191326 48%, #0d0a14 100%);
  }}
  .scrim {{
    position: fixed; inset: 0;
    background: linear-gradient(90deg, rgba(10,8,18,0.82) 0%, rgba(10,8,18,0.48) 52%, rgba(10,8,18,0.12) 100%);
    z-index: 1;
  }}
  .wrap {{
    position: relative; z-index: 2;
    display: flex; flex-direction: column; align-items: flex-start;
    width: min(640px, 60vw);
    margin-right: auto;
    margin-left: 6vw;
  }}
  .clock {{
    font-size: 76px; font-weight: 700; letter-spacing: -2.5px;
    text-shadow: 0 10px 36px rgba(0,0,0,0.65);
    animation: fadeUp 0.55s cubic-bezier(.22,.9,.32,1) both;
    line-height: 1.02;
  }}
  .date {{
    font-size: 13px; letter-spacing: 2.2px; text-transform: uppercase;
    color: {accent}; font-weight: 600; margin: 8px 0 30px 0;
    text-shadow: 0 4px 16px rgba(0,0,0,0.65);
    animation: fadeUp 0.65s cubic-bezier(.22,.9,.32,1) both;
  }}
  .search-box {{
    width: min(620px, 92vw);
    display: flex; align-items: center;
    background: rgba(16, 12, 26, 0.64);
    border: 1px solid rgba(255,255,255,0.18);
    border-radius: 999px;
    padding: 6px 8px 6px 24px;
    backdrop-filter: blur(18px);
    box-shadow: 0 14px 40px rgba(0,0,0,0.42);
    margin-bottom: 30px;
    transition: border-color .2s ease, box-shadow .2s ease, transform .2s ease;
    animation: fadeUp 0.72s cubic-bezier(.22,.9,.32,1) both;
  }}
  .search-box:focus-within {{
    border-color: {accent};
    box-shadow: 0 14px 44px {accent}44;
    transform: translateY(-1px);
  }}
  .search-box input {{
    flex: 1; background: transparent; border: none; outline: none;
    color: #fff; font-size: 15px; padding: 10px 0;
  }}
  .search-box input::placeholder {{ color: rgba(248,246,255,0.68); }}
  .search-box button {{
    background: {accent}; border: none; color: #fff; font-weight: 600;
    padding: 10px 22px; border-radius: 999px; cursor: pointer;
    transition: filter .18s ease, transform .18s ease;
  }}
  .search-box button:hover {{ filter: brightness(1.14); transform: scale(1.03); }}
  .tiles {{
    display: flex; justify-content: flex-start; flex-wrap: nowrap;
    gap: 12px; width: 100%;
  }}
  .tile {{
    width: 96px; flex-shrink: 0;
    text-decoration: none; color: #f3efff;
    background: rgba(18, 14, 28, 0.56);
    border: 1px solid rgba(255,255,255,0.12);
    border-radius: 18px; padding: 16px 8px;
    display: flex; flex-direction: column; align-items: center; gap: 8px;
    backdrop-filter: blur(14px);
    transition: transform .2s cubic-bezier(.22,.9,.32,1), border-color .2s ease, background .2s ease;
    animation: fadeUp 0.65s cubic-bezier(.22,.9,.32,1) both;
  }}
  .tile:hover {{
    transform: translateY(-5px) scale(1.04);
    border-color: {accent};
    background: rgba(28, 20, 44, 0.78);
  }}
  .tile-icon {{
    width: 44px; height: 44px; border-radius: 14px;
    background: linear-gradient(135deg, {accent}, #4c1d95);
    display: flex; align-items: center; justify-content: center;
    font-weight: 700; font-size: 18px; color: #fff;
    box-shadow: 0 6px 18px {accent}44;
  }}
  .tile-label {{ font-size: 12px; font-weight: 500; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 82px; }}
  @keyframes fadeUp {{
    from {{ opacity: 0; transform: translateY(18px); }}
    to   {{ opacity: 1; transform: translateY(0); }}
  }}
  @keyframes kenburns {{
    from {{ transform: scale(1.0); }}
    to   {{ transform: scale(1.055); }}
  }}
</style>
</head>
<body>
  {bg_layer}
  <div class="scrim"></div>
  <div class="wrap">
    <div class="clock" id="clk">--:--</div>
    <div class="date" id="dt">{pname}</div>
    <form class="search-box" action="{action_url}" method="get">
      <input name="q" type="text" placeholder="Search or enter web address..." autofocus />
      <button type="submit">Search</button>
    </form>
    <div class="tiles">{tiles_html}</div>
  </div>
  <script>
    function tick() {{
      const d = new Date();
      document.getElementById('clk').textContent =
        String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
      document.getElementById('dt').textContent =
        d.toLocaleDateString(undefined, {{ weekday: 'long', month: 'short', day: 'numeric' }}) + ' · {pname}';
    }}
    tick(); setInterval(tick, 10000);
  </script>
</body>
</html>"""


# ---------------------------------------------------------------------------
# Shields Interceptor & Custom WebPage
# ---------------------------------------------------------------------------
class HinataShieldsInterceptor(QWebEngineUrlRequestInterceptor):
    blocked = pyqtSignal(int)

    def __init__(self, enabled: bool = True, parent=None):
        super().__init__(parent)
        self.enabled = enabled
        self.session_blocked = 0

    def interceptRequest(self, info):
        if not self.enabled:
            return
        host = info.requestUrl().host().lower()
        if not host:
            return
        for dom in BLOCKED_DOMAINS:
            if host == dom or host.endswith("." + dom):
                info.block(True)
                self.session_blocked += 1
                self.blocked.emit(self.session_blocked)
                return


class HinataWebPage(QWebEnginePage):
    def __init__(self, profile, browser_window, parent=None):
        super().__init__(profile, parent)
        self.browser_window = browser_window
        self.featurePermissionRequested.connect(self._on_permission_requested)

    def createWindow(self, _type):
        return self.browser_window.add_new_tab().page()

    def _on_permission_requested(self, origin: QUrl, feature: QWebEnginePage.Feature):
        feat_names = {
            QWebEnginePage.Feature.MediaAudioCapture: "Microphone",
            QWebEnginePage.Feature.MediaVideoCapture: "Camera",
            QWebEnginePage.Feature.MediaAudioVideoCapture: "Camera and Microphone",
            QWebEnginePage.Feature.DesktopVideoCapture: "Screen Share",
            QWebEnginePage.Feature.DesktopAudioVideoCapture: "Screen Share & Audio",
            QWebEnginePage.Feature.Notifications: "Notifications",
            QWebEnginePage.Feature.Geolocation: "Location",
        }
        label = feat_names.get(feature)
        if not label:
            self.setFeaturePermission(origin, feature, QWebEnginePage.PermissionPolicy.PermissionDeniedByUser)
            return

        host = origin.host() or origin.toString()
        perm_key = f"{host}|{int(feature.value)}"
        perm_file = self.browser_window.pdir / "site_permissions.json"
        saved = _load_json(perm_file, {})

        if not self.browser_window.incognito and perm_key in saved:
            policy = (
                QWebEnginePage.PermissionPolicy.PermissionGrantedByUser
                if saved[perm_key] == "allow"
                else QWebEnginePage.PermissionPolicy.PermissionDeniedByUser
            )
            self.setFeaturePermission(origin, feature, policy)
            return

        box = QMessageBox(self.browser_window)
        box.setWindowTitle("Site Permission Request — Hinata Browser")
        box.setWindowIcon(get_app_icon())
        box.setIcon(QMessageBox.Icon.Question)
        box.setText(f"{host} wants to use your {label}.")
        box.setInformativeText("Choose whether to allow access (required for Google Meet, Zoom, Discord, etc.).")
        btn_always = box.addButton("Always Allow", QMessageBox.ButtonRole.AcceptRole)
        btn_allow = box.addButton("Allow Once", QMessageBox.ButtonRole.YesRole)
        btn_block = box.addButton("Block", QMessageBox.ButtonRole.RejectRole)
        box.exec()
        clicked = box.clickedButton()

        if clicked in (btn_always, btn_allow):
            if clicked == btn_always and not self.browser_window.incognito:
                saved[perm_key] = "allow"
                _save_json(perm_file, saved)
            self.setFeaturePermission(origin, feature, QWebEnginePage.PermissionPolicy.PermissionGrantedByUser)
        else:
            if clicked == btn_block and not self.browser_window.incognito:
                saved[perm_key] = "block"
                _save_json(perm_file, saved)
            self.setFeaturePermission(origin, feature, QWebEnginePage.PermissionPolicy.PermissionDeniedByUser)


# ---------------------------------------------------------------------------
# Dialogs: Edit Profile, Profile Picker, Browser Importer, Account/Sync
# ---------------------------------------------------------------------------
class EditProfileDialog(QDialog):
    def __init__(self, prof: dict, parent=None):
        super().__init__(parent)
        self.prof = dict(prof)
        self.setWindowTitle("Customize Profile — Hinata Browser")
        self.setWindowIcon(get_app_icon())
        self.resize(400, 340)
        self.setStyleSheet("QDialog{background:#191326;color:#f3efff;} QLabel{color:#e9e2ff;} QLineEdit{background:#100c1a;color:#fff;border:1px solid #4c1d95;border-radius:8px;padding:7px;} QPushButton{background:#2b2142;color:#fff;border:none;border-radius:8px;padding:8px 14px;} QPushButton:hover{background:#7c3aed;}")

        lay = QVBoxLayout(self)
        self.preview = QLabel()
        self.preview.setAlignment(Qt.AlignmentFlag.AlignCenter)
        lay.addWidget(self.preview)

        form = QFormLayout()
        self.name_edit = QLineEdit(self.prof.get("name", "Hinata"))
        form.addRow("Profile Name:", self.name_edit)

        row_photo = QHBoxLayout()
        btn_photo = QPushButton("Choose Photo")
        btn_photo.clicked.connect(self._pick_photo)
        btn_reset_photo = QPushButton("Default Photo")
        btn_reset_photo.clicked.connect(self._reset_photo)
        row_photo.addWidget(btn_photo)
        row_photo.addWidget(btn_reset_photo)
        form.addRow("Profile Photo:", row_photo)

        self.color_btn = QPushButton(f"Color: {self.prof.get('color', '#a855f7')}")
        self.color_btn.clicked.connect(self._pick_color)
        form.addRow("Theme Color:", self.color_btn)
        lay.addLayout(form)

        btns = QDialogButtonBox(QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel)
        btns.accepted.connect(self._save)
        btns.rejected.connect(self.reject)
        lay.addWidget(btns)
        self._refresh_preview()

    def _refresh_preview(self):
        pix = make_circular_pixmap(self.prof.get("avatar", ""), 110, self.prof.get("color", "#a855f7"), 5)
        self.preview.setPixmap(pix)
        self.color_btn.setText(f"Color: {self.prof.get('color', '#a855f7')}")
        self.color_btn.setStyleSheet(f"background:{self.prof.get('color', '#a855f7')};color:#fff;font-weight:600;border-radius:8px;padding:8px 14px;")

    def _pick_photo(self):
        path, _ = QFileDialog.getOpenFileName(
            self, "Select Profile Photo", str(Path.home()),
            "Images (*.png *.jpg *.jpeg *.webp *.bmp)",
        )
        if path:
            pdir = profile_dir(self.prof["id"])
            dest = pdir / f"avatar{Path(path).suffix.lower()}"
            shutil.copy2(path, dest)
            self.prof["avatar"] = str(dest)
            self._refresh_preview()

    def _reset_photo(self):
        self.prof["avatar"] = str(DEFAULT_AVATAR_PATH)
        self._refresh_preview()

    def _pick_color(self):
        c = QColorDialog.getColor(QColor(self.prof.get("color", "#a855f7")), self, "Pick Profile Theme Color")
        if c.isValid():
            self.prof["color"] = c.name()
            self._refresh_preview()

    def _save(self):
        self.prof["name"] = self.name_edit.text().strip() or "Hinata"
        self.accept()


class ProfilePickerDialog(QDialog):
    def __init__(self, parent=None):
        super().__init__(parent)
        self.selected_profile: dict | None = None
        self.setWindowTitle("Who's using Hinata Browser?")
        self.setWindowIcon(get_app_icon())
        self.resize(720, 480)
        self.setStyleSheet("""
            QDialog { background: #130f1e; color: #f3efff; font-family: "Segoe UI", sans-serif; }
            QFrame#card { background: #1e1730; border: 1px solid rgba(168,85,247,0.28); border-radius: 16px; }
            QFrame#card:hover { border: 1px solid #a855f7; background: #261d3d; }
            QPushButton { background: #2b2142; color: #fff; border: none; border-radius: 8px; padding: 7px 14px; font-weight: 600; }
            QPushButton:hover { background: #7c3aed; }
        """)

        self.root_layout = QVBoxLayout(self)
        title = QLabel("Who's using Hinata Browser?")
        title.setAlignment(Qt.AlignmentFlag.AlignCenter)
        title.setStyleSheet("font-size:24px;font-weight:700;color:#fff;margin-top:10px;")
        sub = QLabel("Choose a profile, customize your theme color & photo, or import your saved bookmarks.")
        sub.setAlignment(Qt.AlignmentFlag.AlignCenter)
        sub.setStyleSheet("font-size:12px;color:#b8aed1;margin-bottom:12px;")
        self.root_layout.addWidget(title)
        self.root_layout.addWidget(sub)

        scroll = QScrollArea()
        scroll.setWidgetResizable(True)
        scroll.setStyleSheet("QScrollArea{border:none;background:transparent;}")
        self.grid_host = QWidget()
        self.grid = QGridLayout(self.grid_host)
        self.grid.setSpacing(16)
        scroll.setWidget(self.grid_host)
        self.root_layout.addWidget(scroll, 1)

        bottom = QHBoxLayout()
        add_btn = QPushButton("+ Add Profile")
        add_btn.clicked.connect(self._add_profile)
        import_btn = QPushButton("⬇ Import Browser Profile")
        import_btn.clicked.connect(self._quick_import_dialog)
        bottom.addWidget(add_btn)
        bottom.addWidget(import_btn)
        bottom.addStretch()
        self.root_layout.addLayout(bottom)

        self._render_cards()

    def _render_cards(self):
        while self.grid.count():
            it = self.grid.takeAt(0)
            if it.widget():
                it.widget().deleteLater()

        profiles = load_profiles()
        for idx, prof in enumerate(profiles):
            card = QFrame()
            card.setObjectName("card")
            card.setFixedSize(200, 225)
            cl = QVBoxLayout(card)
            cl.setAlignment(Qt.AlignmentFlag.AlignCenter)

            av = QLabel()
            av.setPixmap(make_circular_pixmap(prof.get("avatar", ""), 88, prof.get("color", "#a855f7"), 4))
            av.setAlignment(Qt.AlignmentFlag.AlignCenter)
            cl.addWidget(av)

            nm = QLabel(prof.get("name", "Hinata"))
            nm.setAlignment(Qt.AlignmentFlag.AlignCenter)
            nm.setStyleSheet("font-size:15px;font-weight:700;color:#fff;margin-top:4px;")
            cl.addWidget(nm)

            open_btn = QPushButton("Open")
            open_btn.setStyleSheet(f"background:{prof.get('color','#a855f7')};color:#fff;border-radius:8px;padding:6px 18px;font-weight:700;")
            open_btn.clicked.connect(lambda _=False, p=prof: self._choose(p))
            cl.addWidget(open_btn)

            row = QHBoxLayout()
            edit_btn = QPushButton("Edit")
            edit_btn.clicked.connect(lambda _=False, p=prof: self._edit_profile(p))
            del_btn = QPushButton("Del")
            del_btn.clicked.connect(lambda _=False, p=prof: self._delete_profile(p))
            row.addWidget(edit_btn)
            row.addWidget(del_btn)
            cl.addLayout(row)

            self.grid.addWidget(card, idx // 3, idx % 3)

    def _choose(self, prof: dict):
        self.selected_profile = prof
        self.accept()

    def _add_profile(self):
        name, ok = QInputDialog.getText(self, "New Profile", "Profile name:")
        if not ok or not name.strip():
            return
        prof = create_profile(name.strip())
        dlg = EditProfileDialog(prof, self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            update_profile_record(dlg.prof)
        self._render_cards()

    def _edit_profile(self, prof: dict):
        dlg = EditProfileDialog(prof, self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            update_profile_record(dlg.prof)
            self._render_cards()

    def _delete_profile(self, prof: dict):
        if len(load_profiles()) <= 1:
            QMessageBox.information(self, "Cannot Delete", "At least one profile must remain.")
            return
        res = QMessageBox.question(self, "Delete Profile", f"Delete profile '{prof['name']}' and all its data?")
        if res == QMessageBox.StandardButton.Yes:
            delete_profile_record(prof["id"])
            self._render_cards()

    def _quick_import_dialog(self):
        dlg = BrowserImporterDialog(None, self)
        dlg.exec()
        self._render_cards()


class BrowserImporterDialog(QDialog):
    def __init__(self, target_window: "HinataBrowser | None", parent=None):
        super().__init__(parent)
        self.target_window = target_window
        self.setWindowTitle("Import Bookmarks, History & Profiles")
        self.setWindowIcon(get_app_icon())
        self.resize(520, 420)
        self.setStyleSheet("QDialog{background:#191326;color:#f3efff;} QLabel{color:#e9e2ff;} QPushButton{background:#2b2142;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-weight:600;} QPushButton:hover{background:#7c3aed;} QComboBox,QCheckBox{color:#f3efff;}")

        lay = QVBoxLayout(self)
        hdr = QLabel("Import from Other Browsers")
        hdr.setStyleSheet("font-size:18px;font-weight:700;")
        lay.addWidget(hdr)

        self.browsers = detect_installed_browsers()
        self.cb_browser = QComboBox()
        if self.browsers:
            self.cb_browser.addItems(list(self.browsers.keys()))
        else:
            self.cb_browser.addItem("(No installed browsers detected on this machine)")
        lay.addWidget(QLabel("Select Browser:"))
        lay.addWidget(self.cb_browser)

        self.chk_bm = QCheckBox("Bookmarks")
        self.chk_bm.setChecked(True)
        self.chk_hist = QCheckBox("Browsing History")
        self.chk_hist.setChecked(True)
        self.chk_new_prof = QCheckBox("Create a separate Hinata Profile for this browser")
        self.chk_new_prof.setChecked(target_window is None)
        lay.addWidget(self.chk_bm)
        lay.addWidget(self.chk_hist)
        lay.addWidget(self.chk_new_prof)

        self.log_lbl = QLabel("Supports Google Chrome, Brave, Microsoft Edge, Opera & Mozilla Firefox.")
        self.log_lbl.setWordWrap(True)
        self.log_lbl.setStyleSheet("color:#b8aed1;margin:8px 0;")
        lay.addWidget(self.log_lbl)

        btn_one = QPushButton("Import Selected Browser")
        btn_one.setStyleSheet("background:#a855f7;color:#fff;padding:10px;border-radius:8px;font-weight:700;")
        btn_one.clicked.connect(self._import_selected)
        lay.addWidget(btn_one)

        btn_all = QPushButton("Import ALL Detected Browsers at Once")
        btn_all.clicked.connect(self._import_all)
        lay.addWidget(btn_all)

        btn_html = QPushButton("Import Bookmarks HTML File (bookmarks.html)...")
        btn_html.clicked.connect(self._import_html)
        lay.addWidget(btn_html)

        lay.addStretch()

    def _run_import(self, bname: str, info: dict) -> tuple[int, int]:
        want_bm = self.chk_bm.isChecked()
        want_hist = self.chk_hist.isChecked()
        bms, hist = [], []
        if info["type"] == "chromium":
            if want_bm and info.get("bookmarks"):
                bms = _extract_chromium_bookmarks(info["bookmarks"])
            if want_hist and info.get("history"):
                hist = _extract_chromium_history(info["history"])
        elif info["type"] == "firefox":
            bms, hist = _extract_firefox_data(info["places"], want_bm, want_hist)

        if self.chk_new_prof.isChecked() or self.target_window is None:
            prof = create_profile(f"{bname} Profile")
            pdir = profile_dir(prof["id"])
            old_bm = _load_json(pdir / "bookmarks.json", DEFAULT_BOOKMARKS)
            old_h = _load_json(pdir / "history.json", [])
            _save_json(pdir / "bookmarks.json", merge_unique_urls(old_bm, bms, 800))
            _save_json(pdir / "history.json", merge_unique_urls(old_h, hist, 500))
        else:
            w = self.target_window
            w.bookmarks = merge_unique_urls(w.bookmarks, bms, 800)
            w.history = merge_unique_urls(w.history, hist, 500)
            _save_json(w.bookmarks_file, w.bookmarks)
            if not w.incognito:
                _save_json(w.history_file, w.history)
            w._rebuild_bookmarks_bar()
        return len(bms), len(hist)

    def _import_selected(self):
        bname = self.cb_browser.currentText()
        info = self.browsers.get(bname)
        if not info:
            self.log_lbl.setText("No browser data found to import on this system. Try importing bookmarks.html!")
            return
        nb, nh = self._run_import(bname, info)
        self.log_lbl.setText(f"✅ Imported from {bname}: {nb} bookmarks, {nh} history items.")

    def _import_all(self):
        if not self.browsers:
            self.log_lbl.setText("No installed browsers detected on this system.")
            return
        tb = th = 0
        for bname, info in self.browsers.items():
            nb, nh = self._run_import(bname, info)
            tb += nb
            th += nh
        self.log_lbl.setText(f"✅ Imported ALL {len(self.browsers)} browser(s): {tb} bookmarks, {th} history items.")

    def _import_html(self):
        path, _ = QFileDialog.getOpenFileName(self, "Import Bookmarks HTML", str(Path.home()), "HTML (*.html *.htm)")
        if not path:
            return
        bms = extract_html_bookmarks(Path(path))
        if self.target_window and not self.chk_new_prof.isChecked():
            w = self.target_window
            w.bookmarks = merge_unique_urls(w.bookmarks, bms, 800)
            _save_json(w.bookmarks_file, w.bookmarks)
            w._rebuild_bookmarks_bar()
        else:
            prof = create_profile("Imported HTML")
            _save_json(profile_dir(prof["id"]) / "bookmarks.json", merge_unique_urls([], bms, 800))
        self.log_lbl.setText(f"✅ Imported {len(bms)} bookmarks from HTML file.")


class AccountBackupDialog(QDialog):
    def __init__(self, browser: "HinataBrowser", parent=None):
        super().__init__(parent)
        self.browser = browser
        self.setWindowTitle("Sign in with Google & Cloud Backup — Hinata Browser")
        self.setWindowIcon(get_app_icon())
        self.resize(510, 490)
        self.setStyleSheet("QDialog{background:#191326;color:#f3efff;} QLabel{color:#e9e2ff;} QLineEdit{background:#100c1a;color:#fff;border:1px solid #4c1d95;border-radius:8px;padding:7px;} QPushButton{background:#2b2142;color:#fff;border:none;border-radius:8px;padding:8px 14px;font-weight:600;} QPushButton:hover{background:#7c3aed;}")

        lay = QVBoxLayout(self)
        acc = _load_json(ACCOUNT_FILE, {})
        oauth_cfg = _load_json(DATA_DIR / "google_oauth.json", {})
        hdr = QLabel("Google Account & Real Drive Sync")
        hdr.setStyleSheet("font-size:18px;font-weight:700;")
        lay.addWidget(hdr)

        self.status_lbl = QLabel(
            f"✅ Signed in with Google: {acc.get('name', '')} ({acc.get('email', '')})"
            if acc.get("signed_in") and acc.get("access_token")
            else "Sign in with your real Google account to sync bookmarks, history & settings to your private Google Drive."
        )
        self.status_lbl.setWordWrap(True)
        self.status_lbl.setStyleSheet("color:#c084fc;margin-bottom:6px;")
        lay.addWidget(self.status_lbl)

        self.cid_edit = QLineEdit(oauth_cfg.get("client_id", ""))
        self.cid_edit.setPlaceholderText("Google OAuth Client ID (Desktop app, ends in .apps.googleusercontent.com)")
        self.csec_edit = QLineEdit(oauth_cfg.get("client_secret", ""))
        self.csec_edit.setPlaceholderText("Google OAuth Client Secret (optional for PKCE)")
        self.csec_edit.setEchoMode(QLineEdit.EchoMode.Password)
        lay.addWidget(QLabel("One-time Google Cloud Desktop OAuth Setup:"))
        lay.addWidget(self.cid_edit)
        lay.addWidget(self.csec_edit)

        row_acc = QHBoxLayout()
        btn_in = QPushButton("Sign in with Google")
        btn_in.setStyleSheet("background:#a855f7;color:#fff;")
        btn_in.clicked.connect(self._google_oauth_sign_in)
        btn_out = QPushButton("Sign Out")
        btn_out.clicked.connect(self._sign_out)
        row_acc.addWidget(btn_in)
        row_acc.addWidget(btn_out)
        lay.addLayout(row_acc)

        btn_gweb = QPushButton("🌐 Open Google Sign-In in Browser Tab (Gmail / YouTube)")
        btn_gweb.clicked.connect(lambda: (self.browser.add_new_tab("https://accounts.google.com/"), self.accept()))
        lay.addWidget(btn_gweb)

        sep = QFrame()
        sep.setFrameShape(QFrame.Shape.HLine)
        sep.setStyleSheet("color:#3b2d5a;margin:8px 0;")
        lay.addWidget(sep)

        btn_gup = QPushButton("☁ Backup Now to My Google Drive")
        btn_gup.clicked.connect(self._gdrive_upload)
        lay.addWidget(btn_gup)

        btn_gdown = QPushButton("⬇ Restore Latest Backup from Google Drive")
        btn_gdown.clicked.connect(self._gdrive_restore)
        lay.addWidget(btn_gdown)

        btn_bak = QPushButton("💾 Export Local Backup (.hinatabak)")
        btn_bak.clicked.connect(self._backup_now)
        lay.addWidget(btn_bak)

        btn_res = QPushButton("📂 Restore Local Backup (.hinatabak)")
        btn_res.clicked.connect(self._restore_now)
        lay.addWidget(btn_res)

        note = QLabel("Tip: In Google Cloud Console → APIs & Services → Credentials → Create OAuth Client ID (Desktop app) and enable Google Drive API. Backups save privately to your Drive appDataFolder.")
        note.setWordWrap(True)
        note.setStyleSheet("color:#9e93ba;font-size:11px;margin-top:4px;")
        lay.addWidget(note)
        lay.addStretch()

    def _google_oauth_sign_in(self):
        import http.server, socket, urllib.request, webbrowser
        client_id = self.cid_edit.text().strip()
        client_secret = self.csec_edit.text().strip()
        if not client_id:
            self.status_lbl.setText("Paste your Google Cloud Desktop OAuth Client ID first (free in Google Cloud Console).")
            return
        _save_json(DATA_DIR / "google_oauth.json", {"client_id": client_id, "client_secret": client_secret})

        # Pick free loopback port & generate PKCE pair
        sock = socket.socket()
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
        sock.close()
        redirect_uri = f"http://127.0.0.1:{port}/callback"
        verifier = base64.urlsafe_b64encode(secrets.token_bytes(32)).rstrip(b"=").decode("ascii")
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode("ascii")).digest()).rstrip(b"=").decode("ascii")
        state = secrets.token_hex(12)

        auth_code_box = {}

        class CallbackHandler(http.server.BaseHTTPRequestHandler):
            def do_GET(self_h):
                parsed = urllib.parse.urlparse(self_h.path)
                qs = urllib.parse.parse_qs(parsed.query)
                if qs.get("state", [""])[0] == state and "code" in qs:
                    auth_code_box["code"] = qs["code"][0]
                    self_h.send_response(200)
                    self_h.send_header("Content-Type", "text/html")
                    self_h.end_headers()
                    self_h.wfile.write(b"<h2>Signed in to Hinata Browser!</h2><p>You can close this tab now.</p>")
                else:
                    self_h.send_response(400)
                    self_h.end_headers()
                    self_h.wfile.write(b"OAuth state mismatch or missing code.")
            def log_message(self_h, *args):
                pass

        params = urllib.parse.urlencode({
            "client_id": client_id,
            "redirect_uri": redirect_uri,
            "response_type": "code",
            "scope": "openid email profile https://www.googleapis.com/auth/drive.appdata",
            "code_challenge": challenge,
            "code_challenge_method": "S256",
            "access_type": "offline",
            "prompt": "consent",
            "state": state,
        })
        auth_url = f"https://accounts.google.com/o/oauth2/v2/auth?{params}"
        self.status_lbl.setText("Opening Google Sign-In... Complete sign-in in your browser.")
        QApplication.processEvents()
        webbrowser.open(auth_url)

        try:
            httpd = http.server.HTTPServer(("127.0.0.1", port), CallbackHandler)
            httpd.timeout = 120
            httpd.handle_request()
            httpd.server_close()
        except Exception as e:
            self.status_lbl.setText(f"❌ OAuth callback failed: {e}")
            return

        code = auth_code_box.get("code")
        if not code:
            self.status_lbl.setText("❌ Sign-in cancelled or timed out.")
            return

        # Exchange code for real Google OAuth tokens
        try:
            token_data = {
                "client_id": client_id,
                "code": code,
                "code_verifier": verifier,
                "grant_type": "authorization_code",
                "redirect_uri": redirect_uri,
            }
            if client_secret:
                token_data["client_secret"] = client_secret
            req = urllib.request.Request(
                "https://oauth2.googleapis.com/token",
                data=urllib.parse.urlencode(token_data).encode("utf-8"),
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20) as resp:
                tok = json.loads(resp.read().decode("utf-8"))
            access_token = tok["access_token"]
            refresh_token = tok.get("refresh_token", "")

            # Fetch real Google profile info
            ureq = urllib.request.Request(
                "https://www.googleapis.com/oauth2/v3/userinfo",
                headers={"Authorization": f"Bearer {access_token}"},
            )
            with urllib.request.urlopen(ureq, timeout=15) as uresp:
                uinfo = json.loads(uresp.read().decode("utf-8"))

            acc = {
                "signed_in": True,
                "email": uinfo.get("email", ""),
                "name": uinfo.get("name", ""),
                "picture": uinfo.get("picture", ""),
                "access_token": access_token,
                "refresh_token": refresh_token,
            }
            _save_json(ACCOUNT_FILE, acc)
            self.status_lbl.setText(f"✅ Signed in with Google: {acc['name']} ({acc['email']})")
        except Exception as e:
            self.status_lbl.setText(f"❌ Google token exchange failed: {e}")

    def _get_valid_access_token(self) -> str | None:
        import urllib.request
        acc = _load_json(ACCOUNT_FILE, {})
        oauth_cfg = _load_json(DATA_DIR / "google_oauth.json", {})
        if not acc.get("signed_in"):
            return None
        rt = acc.get("refresh_token")
        cid = oauth_cfg.get("client_id")
        if rt and cid:
            try:
                body = {"client_id": cid, "refresh_token": rt, "grant_type": "refresh_token"}
                if oauth_cfg.get("client_secret"):
                    body["client_secret"] = oauth_cfg["client_secret"]
                req = urllib.request.Request(
                    "https://oauth2.googleapis.com/token",
                    data=urllib.parse.urlencode(body).encode("utf-8"),
                    method="POST",
                )
                with urllib.request.urlopen(req, timeout=15) as resp:
                    tok = json.loads(resp.read().decode("utf-8"))
                acc["access_token"] = tok["access_token"]
                _save_json(ACCOUNT_FILE, acc)
            except Exception:
                pass
        return acc.get("access_token")

    def _gdrive_upload(self):
        import urllib.request
        tok = self._get_valid_access_token()
        if not tok:
            self.status_lbl.setText("Sign in with Google first.")
            return
        tmp = Path(tempfile.gettempdir()) / "hinata_gdrive_backup.hinatabak"
        if not export_profile_backup(self.browser.profile_data, tmp):
            self.status_lbl.setText("❌ Failed to build backup zip.")
            return
        try:
            boundary = "hinata_boundary_" + secrets.token_hex(6)
            meta = json.dumps({"name": f"hinata_{self.browser.profile_data['id']}.hinatabak", "parents": ["appDataFolder"]}).encode("utf-8")
            blob = tmp.read_bytes()
            body = (
                f"--{boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n".encode()
                + meta + b"\r\n"
                + f"--{boundary}\r\nContent-Type: application/zip\r\n\r\n".encode()
                + blob + f"\r\n--{boundary}--\r\n".encode()
            )
            req = urllib.request.Request(
                "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
                data=body,
                headers={"Authorization": f"Bearer {tok}", "Content-Type": f"multipart/related; boundary={boundary}"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=30) as resp:
                resp.read()
            self.status_lbl.setText("✅ Backed up to your Google Drive (appDataFolder)!")
        except Exception as e:
            self.status_lbl.setText(f"❌ Google Drive upload failed: {e}")

    def _gdrive_restore(self):
        import urllib.request
        tok = self._get_valid_access_token()
        if not tok:
            self.status_lbl.setText("Sign in with Google first.")
            return
        try:
            q = urllib.parse.urlencode({"spaces": "appDataFolder", "q": "name contains 'hinata_'", "orderBy": "createdTime desc", "pageSize": 1, "fields": "files(id,name,createdTime)"})
            req = urllib.request.Request(f"https://www.googleapis.com/drive/v3/files?{q}", headers={"Authorization": f"Bearer {tok}"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                files = json.loads(resp.read().decode("utf-8")).get("files", [])
            if not files:
                self.status_lbl.setText("No Hinata backup found in your Google Drive yet.")
                return
            fid = files[0]["id"]
            dreq = urllib.request.Request(f"https://www.googleapis.com/drive/v3/files/{fid}?alt=media", headers={"Authorization": f"Bearer {tok}"})
            tmp = Path(tempfile.gettempdir()) / "hinata_gdrive_restore.hinatabak"
            with urllib.request.urlopen(dreq, timeout=30) as dresp:
                tmp.write_bytes(dresp.read())
            if restore_profile_backup(tmp, self.browser.profile_data):
                self.browser.reload_profile_data()
                self.status_lbl.setText(f"✅ Restored from Google Drive: {files[0]['name']}")
            else:
                self.status_lbl.setText("❌ Failed to restore downloaded backup.")
        except Exception as e:
            self.status_lbl.setText(f"❌ Google Drive restore failed: {e}")

    def _sign_out(self):
        _save_json(ACCOUNT_FILE, {"signed_in": False})
        self.status_lbl.setText("Signed out of Google.")

    def _backup_now(self):
        pname = re.sub(r"[^a-zA-Z0-9_-]+", "_", self.browser.profile_data.get("name", "hinata"))
        default_name = str(Path.home() / f"{pname}_backup.hinatabak")
        dest, _ = QFileDialog.getSaveFileName(self, "Save Hinata Backup", default_name, "Hinata Backup (*.hinatabak)")
        if not dest:
            return
        if export_profile_backup(self.browser.profile_data, Path(dest)):
            self.status_lbl.setText(f"✅ Backup saved: {Path(dest).name}")
        else:
            self.status_lbl.setText("❌ Backup failed.")

    def _restore_now(self):
        src, _ = QFileDialog.getOpenFileName(self, "Restore Hinata Backup", str(Path.home()), "Hinata Backup (*.hinatabak)")
        if not src:
            return
        if restore_profile_backup(Path(src), self.browser.profile_data):
            self.browser.reload_profile_data()
            self.status_lbl.setText("✅ Profile restored! Bookmarks, history & settings reloaded.")
        else:
            self.status_lbl.setText("❌ Restore failed.")


# ---------------------------------------------------------------------------
# Full Brave-Style Tabbed Settings Dialog (matching uploaded screenshots!)
# ---------------------------------------------------------------------------
class BraveStyleSettingsDialog(QDialog):
    def __init__(self, browser: "HinataBrowser", parent=None):
        super().__init__(parent)
        self.browser = browser
        self.setWindowTitle("Settings — Hinata Browser")
        self.setWindowIcon(get_app_icon())
        self.resize(860, 560)
        self.setStyleSheet("""
            QDialog { background: #130f1e; color: #f3efff; font-family: "Segoe UI", sans-serif; }
            QListWidget { background: #191326; border: none; border-right: 1px solid #2f2547; color: #ddd6fe; font-size: 13px; padding: 8px; }
            QListWidget::item { padding: 10px 12px; border-radius: 8px; margin-bottom: 2px; }
            QListWidget::item:selected { background: #2b2142; color: #ffffff; border-left: 3px solid #a855f7; }
            QPushButton { background: #2b2142; color: #fff; border: none; border-radius: 8px; padding: 8px 14px; font-weight: 600; }
            QPushButton:hover { background: #7c3aed; }
            QLabel { color: #ede9fe; }
            QComboBox, QLineEdit, QSpinBox { background: #100c1a; color: #fff; border: 1px solid #3f3160; border-radius: 6px; padding: 6px; }
            QCheckBox, QRadioButton { color: #e9e2ff; spacing: 8px; }
        """)

        outer = QHBoxLayout(self)
        outer.setContentsMargins(0, 0, 0, 0)

        self.sidebar = QListWidget()
        self.sidebar.setFixedWidth(210)
        sections = [
            "🚀 Get started",
            "🎨 Appearance",
            "🛡 Shields",
            "🔒 Privacy and security",
            "🔄 Sync & Backup",
            "🔍 Search engine",
            "⬇ Downloads",
            "🌐 Languages",
            "♿ Accessibility",
            "⚡ System & Memory",
            "↺ Reset settings",
            "ℹ About Hinata",
        ]
        self.sidebar.addItems(sections)
        outer.addWidget(self.sidebar)

        self.pages = QStackedWidget()
        outer.addWidget(self.pages, 1)

        s = self.browser.settings

        # 0. Get started
        p0 = self._page("Get started")
        b_acc = QPushButton("Sign in / Create Hinata Account")
        b_acc.clicked.connect(lambda: AccountBackupDialog(self.browser, self).exec())
        p0.addWidget(b_acc)
        b_prof = QPushButton("Profile name, color and photo")
        b_prof.clicked.connect(self.browser._edit_current_profile)
        p0.addWidget(b_prof)
        b_imp = QPushButton("Import bookmarks and history from another browser")
        b_imp.clicked.connect(lambda: BrowserImporterDialog(self.browser, self).exec())
        p0.addWidget(b_imp)
        p0.addWidget(QLabel("<b>On startup</b>"))
        self.r_newtab = QRadioButton("Open the New Tab page")
        self.r_cont = QRadioButton("Continue where you left off")
        self.r_custom = QRadioButton("Open a specific page:")
        mode = s.get("startup_mode", "newtab")
        self.r_newtab.setChecked(mode == "newtab")
        self.r_cont.setChecked(mode == "continue")
        self.r_custom.setChecked(mode == "custom")
        self.startup_url_edit = QLineEdit(s.get("startup_url", "https://www.google.com"))
        for w in (self.r_newtab, self.r_cont, self.r_custom, self.startup_url_edit):
            p0.addWidget(w)
        p0.addStretch()

        # 1. Appearance
        p1 = self._page("Appearance")
        self.chk_bm_bar = QCheckBox("Show bookmarks bar")
        self.chk_bm_bar.setChecked(bool(s.get("show_bookmarks_bar", True)))
        p1.addWidget(self.chk_bm_bar)
        b_theme = QPushButton("Customize Profile Color & Photo")
        b_theme.clicked.connect(self.browser._edit_current_profile)
        p1.addWidget(b_theme)
        p1.addStretch()

        # 2. Shields
        p2 = self._page("Shields")
        self.chk_shields = QCheckBox("Enable Hinata Shields (Block ads & trackers)")
        self.chk_shields.setChecked(bool(s.get("shields_enabled", True)))
        p2.addWidget(self.chk_shields)
        total_b = int(s.get("blocked_total", 0)) + self.browser.shields.session_blocked
        p2.addWidget(QLabel(f"Total ads & trackers blocked: <b>{total_b}</b>"))
        p2.addStretch()

        # 3. Privacy and security
        p3 = self._page("Privacy and security")
        b_clr = QPushButton("Delete browsing data (cache, cookies & history)")
        b_clr.clicked.connect(self.browser._clear_browsing_data)
        p3.addWidget(b_clr)
        b_inc = QPushButton("Open Private / Incognito Window (Ctrl+Shift+N)")
        b_inc.clicked.connect(self.browser._new_incognito_window)
        p3.addWidget(b_inc)
        p3.addStretch()

        # 4. Sync & Backup
        p4 = self._page("Sync & Backup")
        b_sync = QPushButton("Open Account, Backup & Restore (.hinatabak)")
        b_sync.clicked.connect(lambda: AccountBackupDialog(self.browser, self).exec())
        p4.addWidget(b_sync)
        p4.addStretch()

        # 5. Search engine
        p5 = self._page("Search engine")
        self.cb_engine = QComboBox()
        self.cb_engine.addItems(list(SEARCH_ENGINES.keys()))
        self.cb_engine.setCurrentText(s.get("search_engine", "Google"))
        p5.addWidget(QLabel("Search engine used in the address bar:"))
        p5.addWidget(self.cb_engine)
        p5.addStretch()

        # 6. Downloads
        p6 = self._page("Downloads")
        self.dl_edit = QLineEdit(s.get("download_dir", str(Path.home() / "Downloads")))
        b_dl = QPushButton("Change Download Folder")
        b_dl.clicked.connect(self._pick_dl_dir)
        self.chk_ask_dl = QCheckBox("Ask where to save each file before downloading")
        self.chk_ask_dl.setChecked(bool(s.get("ask_download_location", True)))
        p6.addWidget(QLabel("Location:"))
        p6.addWidget(self.dl_edit)
        p6.addWidget(b_dl)
        p6.addWidget(self.chk_ask_dl)
        p6.addStretch()

        # 7. Languages
        p7 = self._page("Languages")
        self.cb_lang = QComboBox()
        self.cb_lang.addItems(["English (United States)", "English (India)", "Hindi", "Japanese", "Spanish", "French"])
        self.cb_lang.setCurrentText(s.get("language", "English (United States)"))
        p7.addWidget(QLabel("Preferred display language:"))
        p7.addWidget(self.cb_lang)
        p7.addStretch()

        # 8. Accessibility
        p8 = self._page("Accessibility")
        self.spin_zoom = QSpinBox()
        self.spin_zoom.setRange(50, 250)
        self.spin_zoom.setSuffix("%")
        self.spin_zoom.setValue(int(s.get("default_zoom", 100)))
        p8.addWidget(QLabel("Default page zoom:"))
        p8.addWidget(self.spin_zoom)
        p8.addStretch()

        # 9. System & Memory
        p9 = self._page("System & Memory")
        self.chk_ram = QCheckBox("Memory Saver (Auto-sleep inactive tabs to free RAM)")
        self.chk_ram.setChecked(bool(s.get("ram_saver_enabled", True)))
        self.spin_sleep = QSpinBox()
        self.spin_sleep.setRange(1, 120)
        self.spin_sleep.setSuffix(" min")
        self.spin_sleep.setValue(int(s.get("sleep_minutes", 5)))
        b_sleep_now = QPushButton("Sleep Inactive Tabs Now")
        b_sleep_now.clicked.connect(self.browser._sleep_inactive_tabs_now)
        p9.addWidget(self.chk_ram)
        p9.addWidget(QLabel("Sleep inactive tabs after:"))
        p9.addWidget(self.spin_sleep)
        p9.addWidget(b_sleep_now)
        p9.addStretch()

        # 10. Reset settings
        p10 = self._page("Reset settings")
        b_reset = QPushButton("Restore settings to their original defaults")
        b_reset.setStyleSheet("background:#dc2626;color:#fff;")
        b_reset.clicked.connect(self._reset_defaults)
        p10.addWidget(b_reset)
        p10.addStretch()

        # 11. About Hinata
        p11 = self._page("About Hinata Browser")
        p11.addWidget(QLabel("<b>Hinata Browser v2.0</b>"))
        p11.addWidget(QLabel("Engine: Chromium (PyQt6 QtWebEngine) — Low-RAM Mode"))
        p11.addWidget(QLabel(f"Active Profile: {self.browser.profile_data.get('name')}"))
        p11.addWidget(QLabel(f"Data Path: {DATA_DIR}"))
        p11.addStretch()

        # Save bar on bottom right inside last row of every interaction
        self.sidebar.currentRowChanged.connect(self.pages.setCurrentIndex)
        self.sidebar.setCurrentRow(0)

        # Wrap pages with a shared Save/Close footer
        self.save_btn = QPushButton("Save Settings")
        self.save_btn.setStyleSheet("background:#a855f7;color:#fff;padding:10px 20px;")
        self.save_btn.clicked.connect(self._apply_and_close)
        p0.parentWidget()
        for i in range(self.pages.count()):
            w = self.pages.widget(i)
            btn = QPushButton("Save & Close")
            btn.setStyleSheet("background:#a855f7;color:#fff;")
            btn.clicked.connect(self._apply_and_close)
            w.layout().addWidget(btn, alignment=Qt.AlignmentFlag.AlignRight)

    def _page(self, heading: str) -> QVBoxLayout:
        w = QWidget()
        lay = QVBoxLayout(w)
        lay.setContentsMargins(24, 20, 24, 20)
        lay.setSpacing(12)
        h = QLabel(heading)
        h.setStyleSheet("font-size:20px;font-weight:700;margin-bottom:6px;")
        lay.addWidget(h)
        self.pages.addWidget(w)
        return lay

    def _pick_dl_dir(self):
        d = QFileDialog.getExistingDirectory(self, "Choose Download Folder", self.dl_edit.text())
        if d:
            self.dl_edit.setText(d)

    def _reset_defaults(self):
        self.browser.settings = dict(DEFAULT_SETTINGS)
        _save_json(self.browser.settings_file, self.browser.settings)
        QMessageBox.information(self, "Reset Complete", "Settings restored to defaults.")
        self.accept()

    def _apply_and_close(self):
        s = self.browser.settings
        s["startup_mode"] = "continue" if self.r_cont.isChecked() else ("custom" if self.r_custom.isChecked() else "newtab")
        s["startup_url"] = self.startup_url_edit.text().strip() or "https://www.google.com"
        s["show_bookmarks_bar"] = self.chk_bm_bar.isChecked()
        s["shields_enabled"] = self.chk_shields.isChecked()
        s["search_engine"] = self.cb_engine.currentText()
        s["download_dir"] = self.dl_edit.text().strip() or str(Path.home() / "Downloads")
        s["ask_download_location"] = self.chk_ask_dl.isChecked()
        s["language"] = self.cb_lang.currentText()
        s["default_zoom"] = self.spin_zoom.value()
        s["ram_saver_enabled"] = self.chk_ram.isChecked()
        s["sleep_minutes"] = self.spin_sleep.value()
        _save_json(self.browser.settings_file, s)

        self.browser.bm_bar.setVisible(s["show_bookmarks_bar"])
        self.browser.shields.enabled = s["shields_enabled"]
        self.browser._update_shields_button()
        self.browser.current_view().setZoomFactor(s["default_zoom"] / 100.0)
        self.accept()


# ---------------------------------------------------------------------------
# Main Browser Window
# ---------------------------------------------------------------------------
class HinataBrowser(QMainWindow):
    def __init__(self, profile_data: dict, incognito: bool = False):
        super().__init__()
        self.profile_data = dict(profile_data)
        self.incognito = incognito
        self.pdir = profile_dir(self.profile_data["id"])
        self.bookmarks_file = self.pdir / "bookmarks.json"
        self.history_file = self.pdir / "history.json"
        self.settings_file = self.pdir / "settings.json"

        self.settings = {**DEFAULT_SETTINGS, **_load_json(self.settings_file, {})}
        self.bookmarks: list[dict] = _load_json(self.bookmarks_file, list(DEFAULT_BOOKMARKS))
        self.history: list[dict] = [] if incognito else _load_json(self.history_file, [])
        self.downloads: list[str] = []
        self.tab_last_active: dict[int, float] = {}
        self.sleeping_tabs: dict[int, str] = {}

        if incognito:
            self.profile = QWebEngineProfile(self)
        else:
            self.profile = QWebEngineProfile(f"Hinata_{self.profile_data['id']}", self)
            self.profile.setPersistentStoragePath(str(self.pdir / "storage"))
            self.profile.setCachePath(str(self.pdir / "cache"))
            self.profile.setHttpCacheMaximumSize(64 * 1024 * 1024)
            self.profile.setHttpCacheType(QWebEngineProfile.HttpCacheType.DiskHttpCache)

        self.shields = HinataShieldsInterceptor(enabled=self.settings.get("shields_enabled", True), parent=self)
        self.shields.blocked.connect(lambda _c: self._update_shields_button())
        self.profile.setUrlRequestInterceptor(self.shields)
        self.profile.downloadRequested.connect(self._on_download_requested)
        self.profile.setHttpUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Hinata/2.0"
        )

        self.setWindowIcon(get_app_icon())
        suffix = " (Private)" if incognito else ""
        self.setWindowTitle(f"{self.profile_data.get('name', 'Hinata')} — Hinata Browser{suffix}")
        self.resize(1280, 800)

        self._apply_theme()
        self._build_ui()
        self._bind_shortcuts()

        # Startup behavior
        mode = self.settings.get("startup_mode", "newtab")
        last_tabs = self.settings.get("last_tabs") or []
        if not incognito and mode == "continue" and last_tabs:
            for u in last_tabs[:10]:
                self.add_new_tab(u)
        elif not incognito and mode == "custom" and self.settings.get("startup_url"):
            self.add_new_tab(self.settings["startup_url"])
        else:
            self.add_new_tab()

        self._ram_timer = QTimer(self)
        self._ram_timer.timeout.connect(self._maintenance_tick)
        self._ram_timer.start(15000)
        self._update_ram_label()

    def _apply_theme(self):
        accent = "#ef4444" if self.incognito else self.profile_data.get("color", "#a855f7")
        bg_main = "#18111a" if self.incognito else "#100c18"
        bg_bar = "#221626" if self.incognito else "#181326"
        bg_input = "#120c14" if self.incognito else "#0d0914"
        self.setStyleSheet(f"""
            QMainWindow, QWidget {{ background-color: {bg_main}; color: #f3efff; font-family: "Segoe UI", system-ui, sans-serif; }}
            QWidget#tabStrip {{ background: {bg_main}; padding: 4px 8px 0 8px; }}
            QTabBar {{ background: transparent; qproperty-drawBase: 0; }}
            QTabBar::tab {{ background: transparent; color: #b5a9cf; padding: 7px 14px; margin-right: 3px; border-top-left-radius: 10px; border-top-right-radius: 10px; min-width: 110px; max-width: 220px; font-size: 12px; }}
            QTabBar::tab:selected {{ background: {bg_bar}; color: #ffffff; font-weight: 600; border-top: 2px solid {accent}; }}
            QTabBar::tab:hover:!selected {{ background: rgba(255,255,255,0.06); color: #ede9fe; }}
            QPushButton#plusTabBtn {{ background: transparent; color: #ddd6fe; border: none; border-radius: 14px; font-size: 16px; font-weight: 600; min-width: 28px; max-width: 28px; min-height: 28px; max-height: 28px; margin-left: 2px; }}
            QPushButton#plusTabBtn:hover {{ background: {accent}44; color: #fff; }}
            QWidget#navBar {{ background: {bg_bar}; border-bottom: 1px solid rgba(255,255,255,0.06); }}
            QWidget#navBar QPushButton {{ background: transparent; color: #e9e2ff; border: none; border-radius: 8px; padding: 5px 8px; font-size: 13px; }}
            QWidget#navBar QPushButton:hover {{ background: {accent}33; }}
            QPushButton#signInBtn {{ background: {accent}; color: #fff; border-radius: 13px; padding: 5px 12px; font-size: 12px; font-weight: 600; }}
            QPushButton#signInBtn:hover {{ background: {accent}; border: 1px solid #fff; }}
            QWidget#bmBar {{ background: {bg_bar}; border-bottom: 1px solid rgba(255,255,255,0.05); }}
            QWidget#bmBar QPushButton {{ background: transparent; color: #cfc6e6; border: none; border-radius: 6px; padding: 3px 10px; font-size: 12px; }}
            QWidget#bmBar QPushButton:hover {{ background: rgba(255,255,255,0.09); color: #fff; }}
            QLineEdit#omnibox {{ background: {bg_input}; color: #f8f6ff; border: 1px solid rgba(255,255,255,0.12); border-radius: 17px; padding: 6px 16px; font-size: 13px; selection-background-color: {accent}; }}
            QLineEdit#omnibox:focus {{ border: 1px solid {accent}; }}
            QProgressBar {{ border: none; background: transparent; max-height: 2px; }}
            QProgressBar::chunk {{ background: {accent}; }}
            QStatusBar {{ background: {bg_main}; color: #9e93ba; font-size: 11px; border-top: 1px solid rgba(255,255,255,0.05); }}
        """)

    def _build_ui(self):
        from PyQt6.QtWidgets import QTabBar
        container = QWidget()
        layout = QVBoxLayout(container)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)

        # ROW 1: Tab Strip with + button DIRECTLY right of the current/last tab!
        tab_strip = QWidget()
        tab_strip.setObjectName("tabStrip")
        tr = QHBoxLayout(tab_strip)
        tr.setContentsMargins(6, 4, 8, 0)
        tr.setSpacing(2)

        self.tab_bar = QTabBar()
        self.tab_bar.setExpanding(False)
        self.tab_bar.setElideMode(Qt.TextElideMode.ElideRight)
        self.tab_bar.setTabsClosable(True)
        self.tab_bar.setMovable(True)
        self.tab_bar.tabCloseRequested.connect(self._close_tab)
        self.tab_bar.currentChanged.connect(self._on_tab_changed)
        tr.addWidget(self.tab_bar)

        self.new_tab_btn = QPushButton("+")
        self.new_tab_btn.setObjectName("plusTabBtn")
        self.new_tab_btn.setToolTip("New Tab (Ctrl+T)")
        self.new_tab_btn.clicked.connect(lambda: self.add_new_tab())
        tr.addWidget(self.new_tab_btn, alignment=Qt.AlignmentFlag.AlignVCenter)
        tr.addStretch(1)
        layout.addWidget(tab_strip)

        # ROW 2: Navigation Bar (Back, Forward, Reload, Home, Omnibox, Star, Shields, Sign In, Avatar, Menu)
        nav_widget = QWidget()
        nav_widget.setObjectName("navBar")
        nav = QHBoxLayout(nav_widget)
        nav.setContentsMargins(8, 5, 8, 5)
        nav.setSpacing(4)

        for txt, tip, fn in (
            ("←", "Back", lambda: self.current_view().back()),
            ("→", "Forward", lambda: self.current_view().forward()),
            ("⟳", "Reload (Ctrl+R)", lambda: self.current_view().reload()),
            ("⌂", "New Tab Home", self._go_home),
        ):
            b = QPushButton(txt)
            b.setToolTip(tip)
            b.clicked.connect(fn)
            nav.addWidget(b)

        self.url_bar = QLineEdit()
        self.url_bar.setObjectName("omnibox")
        self.url_bar.setPlaceholderText("Search or enter web address...")
        self.url_bar.returnPressed.connect(self._navigate_from_omnibox)
        nav.addWidget(self.url_bar, 1)

        self.star_btn = QPushButton("☆")
        self.star_btn.setToolTip("Bookmark this page (Ctrl+D)")
        self.star_btn.clicked.connect(self._toggle_bookmark)
        nav.addWidget(self.star_btn)

        self.shields_btn = QPushButton()
        self.shields_btn.setToolTip("Hinata Shields (Ad & Tracker Blocker)")
        self.shields_btn.clicked.connect(self._toggle_shields)
        self._update_shields_button()
        nav.addWidget(self.shields_btn)

        self.sleep_btn = QPushButton("⚡")
        self.sleep_btn.setToolTip("RAM Saver: Sleep inactive tabs now")
        self.sleep_btn.clicked.connect(self._sleep_inactive_tabs_now)
        nav.addWidget(self.sleep_btn)

        self.signin_btn = QPushButton("Sign In")
        self.signin_btn.setObjectName("signInBtn")
        self.signin_btn.setToolTip("Sign in to Hinata Account / Sync & Backup")
        self.signin_btn.clicked.connect(self._open_account_dialog)
        self._refresh_signin_button()
        nav.addWidget(self.signin_btn)

        self.avatar_btn = QPushButton()
        self.avatar_btn.setToolTip(f"Profile: {self.profile_data.get('name')} — Click to edit / switch")
        self._refresh_avatar_button()
        self.avatar_btn.clicked.connect(self._open_profile_menu)
        nav.addWidget(self.avatar_btn)

        self.menu_btn = QPushButton("⋮")
        self.menu_btn.setToolTip("Menu")
        self.menu_btn.clicked.connect(self._open_main_menu)
        nav.addWidget(self.menu_btn)
        layout.addWidget(nav_widget)

        # ROW 3: Bookmarks Bar (right below Navigation Bar!)
        self.bm_bar = QWidget()
        self.bm_bar.setObjectName("bmBar")
        self.bm_layout = QHBoxLayout(self.bm_bar)
        self.bm_layout.setContentsMargins(8, 3, 8, 3)
        self.bm_layout.setSpacing(4)
        self._rebuild_bookmarks_bar()
        self.bm_bar.setVisible(bool(self.settings.get("show_bookmarks_bar", True)))
        layout.addWidget(self.bm_bar)

        # Progress bar
        self.progress = QProgressBar()
        self.progress.setTextVisible(False)
        self.progress.setMaximum(100)
        self.progress.setVisible(False)
        layout.addWidget(self.progress)

        # Main stacked web pages synced with tab_bar
        self.web_stack = QStackedWidget()
        layout.addWidget(self.web_stack, 1)

        # Compatibility shim so existing tab code works seamlessly
        self.tabs = self._TabAdapter(self.tab_bar, self.web_stack)

        self.find_bar = QWidget()
        self.find_bar.setVisible(False)
        fb = QHBoxLayout(self.find_bar)
        fb.setContentsMargins(10, 4, 10, 4)
        self.find_input = QLineEdit()
        self.find_input.setPlaceholderText("Find in page...")
        self.find_input.textChanged.connect(lambda txt: self.current_view().findText(txt))
        fb.addWidget(self.find_input)
        close_find = QPushButton("✕")
        close_find.clicked.connect(self._hide_find_bar)
        fb.addWidget(close_find)
        layout.addWidget(self.find_bar)

        self.setCentralWidget(container)

        self.status = QStatusBar()
        self.setStatusBar(self.status)
        self.ram_label = QLabel("RAM: -- MB")
        self.mode_label = QLabel("Private" if self.incognito else self.profile_data.get("name", "Hinata"))
        self.status.addPermanentWidget(self.mode_label)
        self.status.addPermanentWidget(self.ram_label)

    class _TabAdapter:
        """Minimal shim keeping QTabBar + QStackedWidget in sync with QTabWidget API."""
        def __init__(self, bar, stack):
            self._bar = bar
            self._stack = stack
        def addTab(self, widget, label):
            self._stack.addWidget(widget)
            return self._bar.addTab(label)
        def setCurrentIndex(self, idx):
            if 0 <= idx < self._stack.count():
                self._bar.setCurrentIndex(idx)
                self._stack.setCurrentIndex(idx)
        def currentIndex(self):
            return self._bar.currentIndex()
        def currentWidget(self):
            return self._stack.currentWidget()
        def widget(self, idx):
            return self._stack.widget(idx)
        def indexOf(self, widget):
            return self._stack.indexOf(widget)
        def count(self):
            return self._stack.count()
        def removeTab(self, idx):
            w = self._stack.widget(idx)
            if w:
                self._stack.removeWidget(w)
            self._bar.removeTab(idx)
        def setTabText(self, idx, text):
            self._bar.setTabText(idx, text)
        def tabText(self, idx):
            return self._bar.tabText(idx)
        def setTabIcon(self, idx, icon):
            self._bar.setTabIcon(idx, icon)

    def _refresh_signin_button(self):
        acc = _load_json(ACCOUNT_FILE, {})
        if acc.get("signed_in") and acc.get("email"):
            short = acc["email"].split("@")[0][:12]
            self.signin_btn.setText(f"✓ {short}")
        else:
            self.signin_btn.setText("Sign In")

    def _open_account_dialog(self):
        AccountBackupDialog(self, self).exec()
        self._refresh_signin_button()

    def _refresh_avatar_button(self):
        pix = make_circular_pixmap(self.profile_data.get("avatar", ""), 26, self.profile_data.get("color", "#a855f7"), 2)
        self.avatar_btn.setIcon(QIcon(pix))
        self.avatar_btn.setIconSize(QSize(26, 26))

    def _bind_shortcuts(self):
        for key, fn in (
            ("Ctrl+T", lambda: self.add_new_tab()),
            ("Ctrl+N", lambda: self._open_profile_window(self.profile_data)),
            ("Ctrl+W", lambda: self._close_tab(self.tabs.currentIndex())),
            ("Ctrl+Shift+N", self._new_incognito_window),
            ("Ctrl+L", lambda: (self.url_bar.setFocus(), self.url_bar.selectAll())),
            ("Ctrl+R", lambda: self.current_view().reload()),
            ("F5", lambda: self.current_view().reload()),
            ("Ctrl+F", self._show_find_bar),
            ("Escape", self._hide_find_bar),
            ("Ctrl+D", self._toggle_bookmark),
            ("Ctrl+H", self._show_history_dialog),
            ("Ctrl+J", self._show_downloads_dialog),
            ("Ctrl+Shift+B", self._toggle_bookmarks_bar),
            ("Ctrl+Shift+Del", self._clear_browsing_data),
            ("Ctrl+P", lambda: self.current_view().page().printToPdf(str(Path.home() / "Downloads/hinata_page.pdf"))),
            ("Ctrl+Tab", self._next_tab),
            ("Ctrl+=", lambda: self._zoom_delta(0.1)),
            ("Ctrl+-", lambda: self._zoom_delta(-0.1)),
            ("Ctrl+0", lambda: self.current_view().setZoomFactor(1.0)),
            ("F11", self._toggle_fullscreen),
            ("F12", self._open_devtools),
        ):
            sc = QShortcut(QKeySequence(key), self)
            sc.activated.connect(fn)

    def add_new_tab(self, url: str | None = None, label: str = "New Tab") -> QWebEngineView:
        view = QWebEngineView()
        page = HinataWebPage(self.profile, self, view)
        view.setPage(page)
        s = view.settings()
        s.setAttribute(QWebEngineSettings.WebAttribute.ScrollAnimatorEnabled, True)
        s.setAttribute(QWebEngineSettings.WebAttribute.PluginsEnabled, False)
        s.setAttribute(QWebEngineSettings.WebAttribute.FullScreenSupportEnabled, True)
        s.setAttribute(QWebEngineSettings.WebAttribute.ScreenCaptureEnabled, True)
        s.setAttribute(QWebEngineSettings.WebAttribute.DnsPrefetchEnabled, True)

        view.setZoomFactor(int(self.settings.get("default_zoom", 100)) / 100.0)
        view.urlChanged.connect(lambda qurl, v=view: self._on_url_changed(v, qurl))
        view.titleChanged.connect(lambda title, v=view: self._on_title_changed(v, title))
        view.iconChanged.connect(lambda icon, v=view: self._on_icon_changed(v, icon))
        view.loadProgress.connect(lambda p, v=view: self._on_load_progress(v, p))

        idx = self.tabs.addTab(view, label)
        self.tabs.setCurrentIndex(idx)
        self.tab_last_active[id(view)] = time.time()
        if url:
            view.setUrl(QUrl(url))
        else:
            self._load_newtab_html(view)
        return view

    def _load_newtab_html(self, view: QWebEngineView):
        total = int(self.settings.get("blocked_total", 0)) + self.shields.session_blocked
        view.setHtml(build_newtab_html(self.profile_data, self.settings.get("search_engine", "Google"), total, self.bookmarks), QUrl("hinata://newtab"))

    def current_view(self) -> QWebEngineView:
        return self.tabs.currentWidget()

    def _close_tab(self, index: int):
        if self.tabs.count() <= 1:
            self.close()
            return
        w = self.tabs.widget(index)
        if w:
            self.tab_last_active.pop(id(w), None)
            self.sleeping_tabs.pop(id(w), None)
            self.tabs.removeTab(index)
            w.deleteLater()

    def _next_tab(self):
        if self.tabs.count() > 1:
            self.tabs.setCurrentIndex((self.tabs.currentIndex() + 1) % self.tabs.count())

    def _on_tab_changed(self, idx: int):
        if idx >= 0 and idx < self.web_stack.count():
            self.web_stack.setCurrentIndex(idx)
        view = self.tabs.widget(idx) if idx >= 0 else None
        if not view:
            return
        self.tab_last_active[id(view)] = time.time()
        saved_url = self.sleeping_tabs.pop(id(view), None)
        if saved_url:
            view.setUrl(QUrl(saved_url))
            self.status.showMessage("⚡ Tab restored from sleep", 2500)
            return
        u = view.url().toString()
        self.url_bar.setText("" if u.startswith("hinata://") or u == "about:blank" else u)
        self._update_star_button()

    def _navigate_from_omnibox(self):
        raw = self.url_bar.text().strip()
        if not raw:
            return
        if raw.startswith(("http://", "https://", "file://")):
            url = raw
        elif "." in raw and " " not in raw:
            url = "https://" + raw
        else:
            tmpl = SEARCH_ENGINES.get(self.settings.get("search_engine", "Google"), SEARCH_ENGINES["Google"])
            url = tmpl.format(q=urllib.parse.quote_plus(raw))
        self.current_view().setUrl(QUrl(url))

    def _go_home(self):
        self._load_newtab_html(self.current_view())
        self.url_bar.clear()

    def _on_url_changed(self, view: QWebEngineView, qurl: QUrl):
        s = qurl.toString()
        if view == self.current_view():
            self.url_bar.setText("" if s.startswith("hinata://") or s == "about:blank" else s)
            self._update_star_button()
        if not self.incognito and s.startswith(("http://", "https://")):
            if not self.history or self.history[0].get("url") != s:
                self.history.insert(0, {"title": view.title() or s, "url": s, "ts": int(time.time())})
                self.history = self.history[:500]
                _save_json(self.history_file, self.history)

    def _on_title_changed(self, view: QWebEngineView, title: str):
        idx = self.tabs.indexOf(view)
        if idx >= 0:
            short = (title or "New Tab")[:28]
            if id(view) in self.sleeping_tabs:
                short = "💤 " + short
            self.tabs.setTabText(idx, short)

    def _on_icon_changed(self, view: QWebEngineView, icon: QIcon):
        idx = self.tabs.indexOf(view)
        if idx >= 0 and not icon.isNull():
            self.tabs.setTabIcon(idx, icon)

    def _on_load_progress(self, view: QWebEngineView, progress: int):
        if view != self.current_view():
            return
        self.progress.setVisible(0 < progress < 100)
        self.progress.setValue(progress)

    def _update_shields_button(self):
        self.shields_btn.setText(f"🛡 {self.shields.session_blocked}" if self.shields.enabled else "🛡 OFF")

    def _toggle_shields(self):
        self.shields.enabled = not self.shields.enabled
        self.settings["shields_enabled"] = self.shields.enabled
        _save_json(self.settings_file, self.settings)
        self._update_shields_button()

    def _maintenance_tick(self):
        self._update_ram_label()
        if not self.settings.get("ram_saver_enabled", True):
            return
        sleep_secs = max(1, int(self.settings.get("sleep_minutes", 5))) * 60
        now = time.time()
        cur = self.current_view()
        for i in range(self.tabs.count()):
            v = self.tabs.widget(i)
            if v is cur or id(v) in self.sleeping_tabs:
                continue
            if v.url().toString().startswith(("http://", "https://")) and (now - self.tab_last_active.get(id(v), now)) >= sleep_secs:
                self._sleep_tab(v, i)

    def _sleep_tab(self, view: QWebEngineView, idx: int):
        u = view.url().toString()
        if not u.startswith(("http://", "https://")):
            return
        self.sleeping_tabs[id(view)] = u
        view.setUrl(QUrl("about:blank"))
        t = self.tabs.tabText(idx)
        if not t.startswith("💤 "):
            self.tabs.setTabText(idx, "💤 " + t)

    def _sleep_inactive_tabs_now(self):
        cur = self.current_view()
        slept = 0
        for i in range(self.tabs.count()):
            v = self.tabs.widget(i)
            if v is cur or id(v) in self.sleeping_tabs:
                continue
            if v.url().toString().startswith(("http://", "https://")):
                self._sleep_tab(v, i)
                slept += 1
        self._update_ram_label()
        self.status.showMessage(f"⚡ Slept {slept} inactive tab(s)", 2500)

    def _update_ram_label(self):
        if psutil is None:
            self.ram_label.setText("RAM: Low-Mem")
            return
        try:
            proc = psutil.Process(os.getpid())
            rss = proc.memory_info().rss
            for c in proc.children(recursive=True):
                try:
                    rss += c.memory_info().rss
                except Exception:
                    pass
            self.ram_label.setText(f"RAM: {rss / (1024 * 1024):.0f} MB · Sleep: {len(self.sleeping_tabs)}")
        except Exception:
            self.ram_label.setText("RAM: Active")

    def _rebuild_bookmarks_bar(self):
        while self.bm_layout.count():
            it = self.bm_layout.takeAt(0)
            if it.widget():
                it.widget().deleteLater()
        for bm in self.bookmarks[:12]:
            btn = QPushButton((bm.get("title") or "Site")[:18])
            u = bm.get("url") or "https://www.google.com"
            btn.setToolTip(u)
            btn.clicked.connect(lambda _=False, url=u: self.current_view().setUrl(QUrl(url)))
            self.bm_layout.addWidget(btn)
        self.bm_layout.addStretch(1)

    def _update_star_button(self):
        u = self.current_view().url().toString()
        self.star_btn.setText("★" if any(b.get("url") == u for b in self.bookmarks) else "☆")

    def _toggle_bookmark(self):
        v = self.current_view()
        u = v.url().toString()
        if not u.startswith(("http://", "https://")):
            return
        if any(b.get("url") == u for b in self.bookmarks):
            self.bookmarks = [b for b in self.bookmarks if b.get("url") != u]
        else:
            self.bookmarks.insert(0, {"title": (v.title() or u)[:32], "url": u})
        _save_json(self.bookmarks_file, self.bookmarks)
        self._rebuild_bookmarks_bar()
        self._update_star_button()

    def _toggle_bookmarks_bar(self):
        vis = not self.bm_bar.isVisible()
        self.bm_bar.setVisible(vis)
        self.settings["show_bookmarks_bar"] = vis
        _save_json(self.settings_file, self.settings)

    def _on_download_requested(self, req: QWebEngineDownloadRequest):
        dl_dir = self.settings.get("download_dir", str(Path.home() / "Downloads"))
        suggested = os.path.join(dl_dir, req.suggestedFileName() or "download")
        if self.settings.get("ask_download_location", True):
            path, _ = QFileDialog.getSaveFileName(self, "Save File", suggested)
            if not path:
                req.cancel()
                return
        else:
            path = suggested
        req.setDownloadDirectory(os.path.dirname(path))
        req.setDownloadFileName(os.path.basename(path))
        req.accept()
        self.downloads.insert(0, path)
        self.status.showMessage(f"Downloading: {os.path.basename(path)}", 3500)

    def _open_profile_menu(self):
        menu = QMenu(self)
        menu.addAction(f"Profile: {self.profile_data.get('name')}").setEnabled(False)
        menu.addAction("Customize Name, Color & Photo...", self._edit_current_profile)
        menu.addAction("Sign In / Backup & Sync...", lambda: AccountBackupDialog(self, self).exec())
        menu.addAction("Import from Other Browsers...", lambda: BrowserImporterDialog(self, self).exec())
        menu.addSeparator()
        menu.addAction("Switch / Add Profile...", self._switch_profile)
        menu.exec(self.avatar_btn.mapToGlobal(self.avatar_btn.rect().bottomLeft()))

    def _open_main_menu(self):
        menu = QMenu(self)
        menu.addAction("New tab\tCtrl+T", lambda: self.add_new_tab())
        menu.addAction("New window\tCtrl+N", lambda: self._open_profile_window(self.profile_data))
        menu.addAction("New private window\tCtrl+Shift+N", self._new_incognito_window)
        menu.addSeparator()
        menu.addAction("History\tCtrl+H", self._show_history_dialog)
        menu.addAction("Bookmarks bar\tCtrl+Shift+B", self._toggle_bookmarks_bar)
        menu.addAction("Downloads\tCtrl+J", self._show_downloads_dialog)
        menu.addAction("Import bookmarks & history...", lambda: BrowserImporterDialog(self, self).exec())
        menu.addAction("Account & Sync / Backup...", lambda: AccountBackupDialog(self, self).exec())
        menu.addSeparator()
        menu.addAction("Delete browsing data...\tCtrl+Shift+Del", self._clear_browsing_data)
        zoom_menu = menu.addMenu(f"Zoom ({int(self.current_view().zoomFactor() * 100)}%)")
        zoom_menu.addAction("Zoom In\tCtrl+=", lambda: self._zoom_delta(0.1))
        zoom_menu.addAction("Zoom Out\tCtrl+-", lambda: self._zoom_delta(-0.1))
        zoom_menu.addAction("Reset\tCtrl+0", lambda: self.current_view().setZoomFactor(1.0))
        zoom_menu.addAction("Fullscreen\tF11", self._toggle_fullscreen)
        menu.addAction("Save Page as PDF\tCtrl+P", lambda: self.current_view().page().printToPdf(str(Path.home() / "Downloads/hinata_page.pdf")))
        menu.addAction("Find in page\tCtrl+F", self._show_find_bar)
        menu.addAction("DevTools\tF12", self._open_devtools)
        menu.addSeparator()
        menu.addAction("Sleep Inactive Tabs (RAM Saver)", self._sleep_inactive_tabs_now)
        menu.addAction("Switch Profile...", self._switch_profile)
        menu.addAction("Settings", lambda: BraveStyleSettingsDialog(self, self).exec())
        menu.addAction("Exit", self.close)
        menu.exec(self.menu_btn.mapToGlobal(self.menu_btn.rect().bottomLeft()))

    def _edit_current_profile(self):
        dlg = EditProfileDialog(self.profile_data, self)
        if dlg.exec() == QDialog.DialogCode.Accepted:
            self.profile_data = dlg.prof
            update_profile_record(self.profile_data)
            self._apply_theme()
            self._refresh_avatar_button()
            self.setWindowTitle(f"{self.profile_data.get('name')} — Hinata Browser")
            self.mode_label.setText(f"● {self.profile_data.get('name')}")

    def _switch_profile(self):
        dlg = ProfilePickerDialog(self)
        if dlg.exec() == QDialog.DialogCode.Accepted and dlg.selected_profile:
            self._open_profile_window(dlg.selected_profile)

    def _open_profile_window(self, prof: dict):
        win = HinataBrowser(prof, incognito=False)
        win.show()
        self._keep_window(win)

    def _new_incognito_window(self):
        win = HinataBrowser(self.profile_data, incognito=True)
        win.show()
        self._keep_window(win)

    def _keep_window(self, win):
        if not hasattr(self, "_child_windows"):
            self._child_windows = []
        self._child_windows.append(win)

    def reload_profile_data(self):
        self.bookmarks = _load_json(self.bookmarks_file, list(DEFAULT_BOOKMARKS))
        self.history = _load_json(self.history_file, [])
        self.settings = {**DEFAULT_SETTINGS, **_load_json(self.settings_file, {})}
        self._rebuild_bookmarks_bar()
        self._apply_theme()
        self._refresh_avatar_button()

    def _show_history_dialog(self):
        dlg = QDialog(self)
        dlg.setWindowTitle("History — Hinata Browser")
        dlg.setWindowIcon(get_app_icon())
        dlg.resize(560, 440)
        lay = QVBoxLayout(dlg)
        lw = QListWidget()
        for h in self.history:
            it = QListWidgetItem(f"{h.get('title', 'Page')}  —  {h.get('url', '')}")
            it.setData(Qt.ItemDataRole.UserRole, h.get("url", ""))
            lw.addItem(it)
        lw.itemDoubleClicked.connect(lambda it: (self.add_new_tab(it.data(Qt.ItemDataRole.UserRole)), dlg.accept()))
        lay.addWidget(lw)
        clr = QPushButton("Clear History")
        clr.clicked.connect(lambda: (self.history.clear(), _save_json(self.history_file, []), lw.clear()))
        lay.addWidget(clr)
        dlg.exec()

    def _show_downloads_dialog(self):
        dlg = QDialog(self)
        dlg.setWindowTitle("Downloads — Hinata Browser")
        dlg.setWindowIcon(get_app_icon())
        dlg.resize(480, 320)
        lay = QVBoxLayout(dlg)
        lw = QListWidget()
        for d in self.downloads:
            lw.addItem(d)
        if not self.downloads:
            lw.addItem("No downloads yet in this session.")
        lay.addWidget(lw)
        dlg.exec()

    def _clear_browsing_data(self):
        self.profile.clearHttpCache()
        self.profile.cookieStore().deleteAllCookies()
        self.history.clear()
        if not self.incognito:
            _save_json(self.history_file, [])
        self.status.showMessage("Cleared cache, cookies & history", 3000)

    def _show_find_bar(self):
        self.find_bar.setVisible(True)
        self.find_input.setFocus()
        self.find_input.selectAll()

    def _hide_find_bar(self):
        self.find_bar.setVisible(False)
        self.current_view().findText("")

    def _zoom_delta(self, delta: float):
        v = self.current_view()
        z = max(0.25, min(3.0, v.zoomFactor() + delta))
        v.setZoomFactor(z)
        self.status.showMessage(f"Zoom: {int(z * 100)}%", 1500)

    def _toggle_fullscreen(self):
        self.showNormal() if self.isFullScreen() else self.showFullScreen()

    def _open_devtools(self):
        dev = QWebEngineView()
        dev.setWindowTitle("DevTools — Hinata Browser")
        dev.setWindowIcon(get_app_icon())
        dev.resize(960, 600)
        self.current_view().page().setDevToolsPage(dev.page())
        dev.show()
        self._devtools_win = dev

    def closeEvent(self, event):
        if not self.incognito:
            self.settings["blocked_total"] = int(self.settings.get("blocked_total", 0)) + self.shields.session_blocked
            last_urls = []
            for i in range(self.tabs.count()):
                v = self.tabs.widget(i)
                u = self.sleeping_tabs.get(id(v)) or v.url().toString()
                if u.startswith(("http://", "https://")):
                    last_urls.append(u)
            self.settings["last_tabs"] = last_urls
            _save_json(self.settings_file, self.settings)

            auto_dir = self.settings.get("auto_backup_dir", "")
            if auto_dir and Path(auto_dir).exists():
                pname = re.sub(r"[^a-zA-Z0-9_-]+", "_", self.profile_data.get("name", "hinata"))
                export_profile_backup(self.profile_data, Path(auto_dir) / f"{pname}_auto.hinatabak")
        super().closeEvent(event)


def main():
    app = QApplication(sys.argv)
    app.setApplicationName("Hinata Browser")
    app.setWindowIcon(get_app_icon())

    if "--incognito" in sys.argv:
        win = HinataBrowser(load_profiles()[0], incognito=True)
        win.show()
        sys.exit(app.exec())

    picker = ProfilePickerDialog()
    if picker.exec() == QDialog.DialogCode.Accepted and picker.selected_profile:
        win = HinataBrowser(picker.selected_profile, incognito=False)
        win.show()
        sys.exit(app.exec())
    sys.exit(0)


if __name__ == "__main__":
    main()
