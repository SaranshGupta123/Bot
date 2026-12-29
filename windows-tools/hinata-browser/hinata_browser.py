#!/usr/bin/env python3
"""
Hinata Browser — Lightweight Chrome/Brave-style desktop browser
Powered by PyQt6 + Qt6 WebEngine (real Chromium) with:
  - Built-in Ad & Tracker Shields (Brave-style)
  - Aggressive RAM Saver (low-memory cache flags + auto tab sleeping + live RAM meter)
  - Multi-tab Chrome/Brave UI in Hinata Midnight Purple theme
  - Incognito/Private mode, Bookmarks, History, Downloads, Find-in-page, Zoom, DevTools
"""

from __future__ import annotations

import json
import os
import sys
import time
import urllib.parse
from pathlib import Path

# Low-memory, high-performance Chromium flags (MUST be set before importing QApplication)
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
    "--disk-cache-size=67108864",      # 64 MB disk cache cap
    "--media-cache-size=33554432",     # 32 MB media cache cap
    "--enable-gpu-rasterization",
    "--enable-zero-copy",
    "--ignore-gpu-blocklist",
]
os.environ.setdefault("QTWEBENGINE_CHROMIUM_FLAGS", " ".join(_CHROMIUM_FLAGS))

try:
    import psutil
except Exception:
    psutil = None

from PyQt6.QtCore import QSize, Qt, QTimer, QUrl, pyqtSignal
from PyQt6.QtGui import QAction, QColor, QFont, QIcon, QKeySequence, QShortcut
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
    QComboBox,
    QDialog,
    QDialogButtonBox,
    QFileDialog,
    QFormLayout,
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
    QSpinBox,
    QStatusBar,
    QTabWidget,
    QToolBar,
    QVBoxLayout,
    QWidget,
)

# ---------------------------------------------------------------------------
# Storage & Defaults
# ---------------------------------------------------------------------------
DATA_DIR = Path.home() / ".hinata_browser"
BOOKMARKS_FILE = DATA_DIR / "bookmarks.json"
HISTORY_FILE = DATA_DIR / "history.json"
SETTINGS_FILE = DATA_DIR / "settings.json"

SEARCH_ENGINES = {
    "Google": "https://www.google.com/search?q={q}",
    "Brave": "https://search.brave.com/search?q={q}",
    "DuckDuckGo": "https://duckduckgo.com/?q={q}",
}

DEFAULT_SETTINGS = {
    "search_engine": "Brave",
    "shields_enabled": True,
    "ram_saver_enabled": True,
    "sleep_minutes": 5,
    "show_bookmarks_bar": True,
    "blocked_total": 0,
}

DEFAULT_BOOKMARKS = [
    {"title": "YouTube", "url": "https://www.youtube.com"},
    {"title": "Google", "url": "https://www.google.com"},
    {"title": "GitHub", "url": "https://github.com"},
    {"title": "ChatGPT", "url": "https://chatgpt.com"},
    {"title": "Discord", "url": "https://discord.com/app"},
    {"title": "Reddit", "url": "https://www.reddit.com"},
]

# Common ad, telemetry, and tracker domains (Brave-style Hinata Shields)
BLOCKED_DOMAINS = (
    "doubleclick.net",
    "googlesyndication.com",
    "googleadservices.com",
    "google-analytics.com",
    "googletagmanager.com",
    "adservice.google.com",
    "pagead2.googlesyndication.com",
    "analytics.tiktok.com",
    "ads-twitter.com",
    "connect.facebook.net",
    "pixel.facebook.com",
    "scorecardresearch.com",
    "quantserve.com",
    "taboola.com",
    "outbrain.com",
    "criteo.com",
    "pubmatic.com",
    "rubiconproject.com",
    "adnxs.com",
    "openx.net",
    "casalemedia.com",
    "advertising.com",
    "amazon-adsystem.com",
    "hotjar.com",
    "mixpanel.com",
    "segment.io",
    "amplitude.com",
    "sentry.io",
    "popads.net",
    "popcash.net",
    "propellerads.com",
    "exoclick.com",
    "juicyads.com",
    "adsterra.com",
    "mgid.com",
    "revcontent.com",
    "media.net",
)


def _load_json(path: Path, default):
    try:
        if path.exists():
            return json.loads(path.read_text(encoding="utf-8"))
    except Exception:
        pass
    return default


def _save_json(path: Path, data):
    try:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        path.write_text(json.dumps(data, indent=2), encoding="utf-8")
    except Exception:
        pass


def build_newtab_html(search_engine: str, blocked_total: int, bookmarks: list[dict]) -> str:
    action_url = SEARCH_ENGINES.get(search_engine, SEARCH_ENGINES["Brave"]).replace("{q}", "")
    tiles_html = ""
    for bm in bookmarks[:8]:
        title = bm.get("title", "Site")[:18]
        url = bm.get("url", "https://www.google.com")
        letter = (title[:1] or "H").upper()
        tiles_html += f"""
        <a class="tile" href="{url}">
            <div class="tile-icon">{letter}</div>
            <div class="tile-label">{title}</div>
        </a>"""

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>New Tab — Hinata Browser</title>
<style>
  * {{ box-sizing: border-box; margin: 0; padding: 0; }}
  body {{
    font-family: "Segoe UI", system-ui, sans-serif;
    min-height: 100vh;
    color: #f4f1ff;
    background: radial-gradient(circle at 18% 20%, #3b1d68 0%, #191326 48%, #0f0c18 100%);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 32px 20px;
  }}
  .clock {{
    font-size: 64px;
    font-weight: 700;
    letter-spacing: -2px;
    text-shadow: 0 8px 32px rgba(168, 85, 247, 0.35);
    margin-bottom: 6px;
  }}
  .brand {{
    font-size: 14px;
    letter-spacing: 3px;
    text-transform: uppercase;
    color: #c084fc;
    margin-bottom: 28px;
  }}
  .search-box {{
    width: min(640px, 92vw);
    display: flex;
    align-items: center;
    background: rgba(255, 255, 255, 0.08);
    border: 1px solid rgba(192, 132, 252, 0.35);
    border-radius: 999px;
    padding: 6px 10px 6px 22px;
    backdrop-filter: blur(12px);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
    margin-bottom: 34px;
  }}
  .search-box input {{
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    color: #fff;
    font-size: 16px;
    padding: 10px 0;
  }}
  .search-box input::placeholder {{ color: rgba(244, 241, 255, 0.55); }}
  .search-box button {{
    background: linear-gradient(135deg, #a855f7, #7c3aed);
    border: none;
    color: #fff;
    font-weight: 600;
    padding: 10px 20px;
    border-radius: 999px;
    cursor: pointer;
  }}
  .tiles {{
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(96px, 1fr));
    gap: 14px;
    width: min(640px, 92vw);
    margin-bottom: 30px;
  }}
  .tile {{
    text-decoration: none;
    color: #ede9fe;
    background: rgba(255, 255, 255, 0.06);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 16px;
    padding: 16px 10px;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 8px;
    transition: transform 0.15s ease, background 0.15s ease, border-color 0.15s ease;
  }}
  .tile:hover {{
    transform: translateY(-3px);
    background: rgba(168, 85, 247, 0.22);
    border-color: rgba(192, 132, 252, 0.6);
  }}
  .tile-icon {{
    width: 42px;
    height: 42px;
    border-radius: 12px;
    background: linear-gradient(135deg, #9333ea, #4c1d95);
    display: flex;
    align-items: center;
    justify-content: center;
    font-weight: 700;
    font-size: 18px;
  }}
  .tile-label {{ font-size: 12px; text-align: center; }}
  .stats {{
    display: flex;
    gap: 18px;
    flex-wrap: wrap;
    justify-content: center;
    background: rgba(255, 255, 255, 0.05);
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 14px;
    padding: 12px 22px;
    font-size: 13px;
    color: #ddd6fe;
  }}
  .stats strong {{ color: #c084fc; }}
</style>
</head>
<body>
  <div class="clock" id="clk">--:--</div>
  <div class="brand">HINATA BROWSER · FAST &amp; PRIVATE</div>
  <form class="search-box" action="{action_url}" method="get">
    <input name="q" type="text" placeholder="Search with {search_engine} or type a URL..." autofocus />
    <button type="submit">Search</button>
  </form>
  <div class="tiles">{tiles_html}</div>
  <div class="stats">
    <span>🛡 Trackers Blocked: <strong>{blocked_total}</strong></span>
    <span>⚡ Engine: <strong>Chromium (Low-RAM)</strong></span>
    <span>🔍 Default: <strong>{search_engine}</strong></span>
  </div>
  <script>
    function tick() {{
      const d = new Date();
      document.getElementById('clk').textContent =
        String(d.getHours()).padStart(2,'0') + ':' + String(d.getMinutes()).padStart(2,'0');
    }}
    tick(); setInterval(tick, 10000);
  </script>
</body>
</html>"""


# ---------------------------------------------------------------------------
# Hinata Shields — Ad & Tracker Request Interceptor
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


# ---------------------------------------------------------------------------
# Browser Page (opens target=_blank in new tab instead of silently dropping)
# ---------------------------------------------------------------------------
class HinataWebPage(QWebEnginePage):
    def __init__(self, profile, browser_window, parent=None):
        super().__init__(profile, parent)
        self.browser_window = browser_window

    def createWindow(self, _type):
        return self.browser_window.add_new_tab().page()


# ---------------------------------------------------------------------------
# Main Browser Window
# ---------------------------------------------------------------------------
class HinataBrowser(QMainWindow):
    def __init__(self, incognito: bool = False):
        super().__init__()
        self.incognito = incognito
        self.settings = {**DEFAULT_SETTINGS, **_load_json(SETTINGS_FILE, {})}
        self.bookmarks: list[dict] = _load_json(BOOKMARKS_FILE, DEFAULT_BOOKMARKS)
        self.history: list[dict] = [] if incognito else _load_json(HISTORY_FILE, [])
        self.downloads: list[str] = []
        self.tab_last_active: dict[int, float] = {}
        self.sleeping_tabs: dict[int, str] = {}  # id(view) -> saved URL

        # Profile setup (persistent or memory-only incognito)
        if incognito:
            self.profile = QWebEngineProfile(self)
        else:
            DATA_DIR.mkdir(parents=True, exist_ok=True)
            self.profile = QWebEngineProfile("HinataProfile", self)
            self.profile.setPersistentStoragePath(str(DATA_DIR / "storage"))
            self.profile.setCachePath(str(DATA_DIR / "cache"))
            self.profile.setHttpCacheMaximumSize(64 * 1024 * 1024)
            self.profile.setHttpCacheType(QWebEngineProfile.HttpCacheType.DiskHttpCache)

        # Shields ad/tracker blocker
        self.shields = HinataShieldsInterceptor(
            enabled=self.settings.get("shields_enabled", True), parent=self
        )
        self.shields.blocked.connect(self._on_tracker_blocked)
        self.profile.setUrlRequestInterceptor(self.shields)
        self.profile.downloadRequested.connect(self._on_download_requested)

        # Clean Chrome-like user agent
        self.profile.setHttpUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
            "(KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Hinata/1.0"
        )

        title_suffix = " (Private)" if incognito else ""
        self.setWindowTitle(f"Hinata Browser{title_suffix}")
        self.resize(1280, 800)

        self._apply_theme()
        self._build_ui()
        self._bind_shortcuts()

        # Open first tab on Hinata New Tab page
        self.add_new_tab()

        # Background RAM Saver + live RAM status timer
        self._ram_timer = QTimer(self)
        self._ram_timer.timeout.connect(self._maintenance_tick)
        self._ram_timer.start(15000)
        self._update_ram_label()

    # ---------------------- Theme (Chrome/Brave Dark Purple) ----------------------
    def _apply_theme(self):
        accent = "#ef4444" if self.incognito else "#a855f7"
        bg_main = "#18111a" if self.incognito else "#130f1e"
        bg_bar = "#221626" if self.incognito else "#1c162b"
        bg_input = "#120c14" if self.incognito else "#100c1a"
        self.setStyleSheet(f"""
            QMainWindow, QWidget {{
                background-color: {bg_main};
                color: #f3efff;
                font-family: "Segoe UI", system-ui, sans-serif;
            }}
            QTabWidget::pane {{
                border: none;
                background: {bg_main};
            }}
            QTabBar {{
                background: {bg_main};
            }}
            QTabBar::tab {{
                background: {bg_bar};
                color: #b8aed1;
                padding: 8px 14px;
                margin: 4px 2px 0 2px;
                border-top-left-radius: 9px;
                border-top-right-radius: 9px;
                min-width: 120px;
                max-width: 220px;
            }}
            QTabBar::tab:selected {{
                background: #2b2142;
                color: #ffffff;
                border-bottom: 2px solid {accent};
            }}
            QTabBar::tab:hover:!selected {{
                background: #251c39;
                color: #ede9fe;
            }}
            QToolBar {{
                background: {bg_bar};
                border: none;
                border-bottom: 1px solid rgba(255,255,255,0.06);
                spacing: 4px;
                padding: 4px 8px;
            }}
            QToolBar QPushButton {{
                background: transparent;
                color: #e9e2ff;
                border: none;
                border-radius: 8px;
                padding: 6px 9px;
                font-size: 13px;
            }}
            QToolBar QPushButton:hover {{
                background: rgba(168, 85, 247, 0.22);
            }}
            QLineEdit#omnibox {{
                background: {bg_input};
                color: #f8f6ff;
                border: 1px solid rgba(168, 85, 247, 0.28);
                border-radius: 17px;
                padding: 6px 16px;
                font-size: 13px;
                selection-background-color: {accent};
            }}
            QLineEdit#omnibox:focus {{
                border: 1px solid {accent};
            }}
            QProgressBar {{
                border: none;
                background: transparent;
                max-height: 2px;
            }}
            QProgressBar::chunk {{
                background: {accent};
            }}
            QStatusBar {{
                background: {bg_main};
                color: #9e93ba;
                font-size: 11px;
                border-top: 1px solid rgba(255,255,255,0.05);
            }}
        """)

    # ---------------------- UI Build ----------------------
    def _build_ui(self):
        # Navigation toolbar (Chrome/Brave style)
        nav = QToolBar("Navigation")
        nav.setMovable(False)
        nav.setIconSize(QSize(16, 16))
        self.addToolBar(nav)

        self.back_btn = QPushButton("←")
        self.back_btn.setToolTip("Back")
        self.back_btn.clicked.connect(lambda: self.current_view().back())
        nav.addWidget(self.back_btn)

        self.fwd_btn = QPushButton("→")
        self.fwd_btn.setToolTip("Forward")
        self.fwd_btn.clicked.connect(lambda: self.current_view().forward())
        nav.addWidget(self.fwd_btn)

        self.reload_btn = QPushButton("⟳")
        self.reload_btn.setToolTip("Reload (Ctrl+R)")
        self.reload_btn.clicked.connect(lambda: self.current_view().reload())
        nav.addWidget(self.reload_btn)

        self.home_btn = QPushButton("⌂")
        self.home_btn.setToolTip("New Tab Home")
        self.home_btn.clicked.connect(self._go_home)
        nav.addWidget(self.home_btn)

        self.url_bar = QLineEdit()
        self.url_bar.setObjectName("omnibox")
        self.url_bar.setPlaceholderText("Search or enter web address...")
        self.url_bar.returnPressed.connect(self._navigate_from_omnibox)
        nav.addWidget(self.url_bar)

        self.star_btn = QPushButton("☆")
        self.star_btn.setToolTip("Bookmark this page (Ctrl+D)")
        self.star_btn.clicked.connect(self._toggle_bookmark)
        nav.addWidget(self.star_btn)

        self.shields_btn = QPushButton()
        self.shields_btn.setToolTip("Hinata Shields (Ad & Tracker Blocker) — click to toggle")
        self.shields_btn.clicked.connect(self._toggle_shields)
        self._update_shields_button()
        nav.addWidget(self.shields_btn)

        self.sleep_btn = QPushButton("⚡")
        self.sleep_btn.setToolTip("RAM Saver: Sleep inactive tabs now")
        self.sleep_btn.clicked.connect(self._sleep_inactive_tabs_now)
        nav.addWidget(self.sleep_btn)

        self.new_tab_btn = QPushButton("+")
        self.new_tab_btn.setToolTip("New Tab (Ctrl+T)")
        self.new_tab_btn.clicked.connect(lambda: self.add_new_tab())
        nav.addWidget(self.new_tab_btn)

        self.menu_btn = QPushButton("⋮")
        self.menu_btn.setToolTip("Menu")
        self.menu_btn.clicked.connect(self._open_main_menu)
        nav.addWidget(self.menu_btn)

        # Bookmarks bar
        self.bm_bar = QToolBar("Bookmarks")
        self.bm_bar.setMovable(False)
        self.addToolBarBreak()
        self.addToolBar(self.bm_bar)
        self._rebuild_bookmarks_bar()
        self.bm_bar.setVisible(bool(self.settings.get("show_bookmarks_bar", True)))

        # Central container (progress bar + tabs + optional find bar)
        container = QWidget()
        layout = QVBoxLayout(container)
        layout.setContentsMargins(0, 0, 0, 0)
        layout.setSpacing(0)

        self.progress = QProgressBar()
        self.progress.setTextVisible(False)
        self.progress.setMaximum(100)
        self.progress.setVisible(False)
        layout.addWidget(self.progress)

        self.tabs = QTabWidget()
        self.tabs.setDocumentMode(True)
        self.tabs.setTabsClosable(True)
        self.tabs.setMovable(True)
        self.tabs.tabCloseRequested.connect(self._close_tab)
        self.tabs.currentChanged.connect(self._on_tab_changed)
        layout.addWidget(self.tabs, 1)

        # Find-in-page bar (hidden until Ctrl+F)
        self.find_bar = QWidget()
        self.find_bar.setVisible(False)
        fb = QHBoxLayout(self.find_bar)
        fb.setContentsMargins(10, 4, 10, 4)
        self.find_input = QLineEdit()
        self.find_input.setPlaceholderText("Find in page...")
        self.find_input.textChanged.connect(lambda txt: self.current_view().findText(txt))
        self.find_input.returnPressed.connect(lambda: self.current_view().findText(self.find_input.text()))
        fb.addWidget(self.find_input)
        close_find = QPushButton("✕")
        close_find.clicked.connect(self._hide_find_bar)
        fb.addWidget(close_find)
        layout.addWidget(self.find_bar)

        self.setCentralWidget(container)

        # Status bar with live RAM + Shields counter
        self.status = QStatusBar()
        self.setStatusBar(self.status)
        self.ram_label = QLabel("RAM: -- MB")
        self.mode_label = QLabel("🛡 Private Mode" if self.incognito else "Hinata Midnight")
        self.status.addPermanentWidget(self.mode_label)
        self.status.addPermanentWidget(self.ram_label)

    # ---------------------- Shortcuts ----------------------
    def _bind_shortcuts(self):
        bindings = [
            ("Ctrl+T", lambda: self.add_new_tab()),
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
            ("Ctrl+Tab", self._next_tab),
            ("Ctrl+=", lambda: self._zoom_delta(0.1)),
            ("Ctrl+-", lambda: self._zoom_delta(-0.1)),
            ("Ctrl+0", lambda: self.current_view().setZoomFactor(1.0)),
            ("F11", self._toggle_fullscreen),
            ("F12", self._open_devtools),
        ]
        for key, fn in bindings:
            sc = QShortcut(QKeySequence(key), self)
            sc.activated.connect(fn)

    # ---------------------- Tabs ----------------------
    def add_new_tab(self, url: str | None = None, label: str = "New Tab") -> QWebEngineView:
        view = QWebEngineView()
        page = HinataWebPage(self.profile, self, view)
        view.setPage(page)

        # Speed & privacy settings
        s = view.settings()
        s.setAttribute(QWebEngineSettings.WebAttribute.ScrollAnimatorEnabled, True)
        s.setAttribute(QWebEngineSettings.WebAttribute.PluginsEnabled, False)
        s.setAttribute(QWebEngineSettings.WebAttribute.FullScreenSupportEnabled, True)
        s.setAttribute(QWebEngineSettings.WebAttribute.DnsPrefetchEnabled, True)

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
        html = build_newtab_html(
            self.settings.get("search_engine", "Brave"),
            int(self.settings.get("blocked_total", 0)) + self.shields.session_blocked,
            self.bookmarks,
        )
        view.setHtml(html, QUrl("hinata://newtab"))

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
        if idx < 0:
            return
        view = self.tabs.widget(idx)
        if not view:
            return
        self.tab_last_active[id(view)] = time.time()

        # Wake sleeping tab automatically on click
        saved_url = self.sleeping_tabs.pop(id(view), None)
        if saved_url:
            view.setUrl(QUrl(saved_url))
            self.status.showMessage("⚡ Tab restored from sleep", 2500)
            return

        u = view.url().toString()
        self.url_bar.setText("" if u.startswith("hinata://") or u == "about:blank" else u)
        self._update_star_button()

    # ---------------------- Navigation ----------------------
    def _navigate_from_omnibox(self):
        raw = self.url_bar.text().strip()
        if not raw:
            return
        if raw.startswith(("http://", "https://", "file://")):
            url = raw
        elif "." in raw and " " not in raw:
            url = "https://" + raw
        else:
            tmpl = SEARCH_ENGINES.get(self.settings.get("search_engine", "Brave"), SEARCH_ENGINES["Brave"])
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
            title = view.title() or s
            if not self.history or self.history[0].get("url") != s:
                self.history.insert(0, {"title": title, "url": s, "ts": int(time.time())})
                self.history = self.history[:300]
                _save_json(HISTORY_FILE, self.history)

    def _on_title_changed(self, view: QWebEngineView, title: str):
        idx = self.tabs.indexOf(view)
        if idx >= 0:
            short = (title or "New Tab")[:28]
            if id(view) in self.sleeping_tabs:
                short = "💤 " + short
            self.tabs.setTabText(idx, short)
            self.tabs.setTabToolTip(idx, title or "")

    def _on_icon_changed(self, view: QWebEngineView, icon: QIcon):
        idx = self.tabs.indexOf(view)
        if idx >= 0 and not icon.isNull():
            self.tabs.setTabIcon(idx, icon)

    def _on_load_progress(self, view: QWebEngineView, progress: int):
        if view != self.current_view():
            return
        if 0 < progress < 100:
            self.progress.setVisible(True)
            self.progress.setValue(progress)
        else:
            self.progress.setVisible(False)

    # ---------------------- Shields (Ad/Tracker Blocker) ----------------------
    def _on_tracker_blocked(self, _count: int):
        self._update_shields_button()

    def _update_shields_button(self):
        if self.shields.enabled:
            self.shields_btn.setText(f"🛡 {self.shields.session_blocked}")
        else:
            self.shields_btn.setText("🛡 OFF")

    def _toggle_shields(self):
        self.shields.enabled = not self.shields.enabled
        self.settings["shields_enabled"] = self.shields.enabled
        _save_json(SETTINGS_FILE, self.settings)
        self._update_shields_button()
        self.status.showMessage(
            "Hinata Shields ON (blocking ads & trackers)" if self.shields.enabled else "Hinata Shields OFF",
            3000,
        )

    # ---------------------- RAM Saver & Tab Sleeping ----------------------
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
            last = self.tab_last_active.get(id(v), now)
            u = v.url().toString()
            if u.startswith(("http://", "https://")) and (now - last) >= sleep_secs:
                self._sleep_tab(v, i)

    def _sleep_tab(self, view: QWebEngineView, idx: int):
        u = view.url().toString()
        if not u.startswith(("http://", "https://")):
            return
        self.sleeping_tabs[id(view)] = u
        title = self.tabs.tabText(idx)
        view.setUrl(QUrl("about:blank"))
        if not title.startswith("💤 "):
            self.tabs.setTabText(idx, "💤 " + title)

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
        self.status.showMessage(f"⚡ RAM Saver slept {slept} inactive tab(s)", 3000)

    def _update_ram_label(self):
        if psutil is None:
            self.ram_label.setText("RAM: Low-Mem Mode")
            return
        try:
            proc = psutil.Process(os.getpid())
            rss = proc.memory_info().rss
            for child in proc.children(recursive=True):
                try:
                    rss += child.memory_info().rss
                except Exception:
                    pass
            mb = rss / (1024 * 1024)
            self.ram_label.setText(f"RAM: {mb:.0f} MB · Sleep: {len(self.sleeping_tabs)}")
        except Exception:
            self.ram_label.setText("RAM: Active")

    # ---------------------- Bookmarks ----------------------
    def _rebuild_bookmarks_bar(self):
        self.bm_bar.clear()
        for bm in self.bookmarks[:12]:
            title = bm.get("title", "Site")[:18]
            url = bm.get("url", "https://www.google.com")
            btn = QPushButton(title)
            btn.setToolTip(url)
            btn.clicked.connect(lambda _=False, u=url: self.current_view().setUrl(QUrl(u)))
            self.bm_bar.addWidget(btn)

    def _update_star_button(self):
        u = self.current_view().url().toString()
        is_bm = any(b.get("url") == u for b in self.bookmarks)
        self.star_btn.setText("★" if is_bm else "☆")

    def _toggle_bookmark(self):
        v = self.current_view()
        u = v.url().toString()
        if not u.startswith(("http://", "https://")):
            return
        existing = [b for b in self.bookmarks if b.get("url") == u]
        if existing:
            self.bookmarks = [b for b in self.bookmarks if b.get("url") != u]
            self.status.showMessage("Bookmark removed", 2000)
        else:
            title = (v.title() or u)[:32]
            self.bookmarks.insert(0, {"title": title, "url": u})
            self.status.showMessage(f"Bookmarked: {title}", 2000)
        _save_json(BOOKMARKS_FILE, self.bookmarks)
        self._rebuild_bookmarks_bar()
        self._update_star_button()

    def _toggle_bookmarks_bar(self):
        vis = not self.bm_bar.isVisible()
        self.bm_bar.setVisible(vis)
        self.settings["show_bookmarks_bar"] = vis
        _save_json(SETTINGS_FILE, self.settings)

    # ---------------------- Downloads ----------------------
    def _on_download_requested(self, req: QWebEngineDownloadRequest):
        dl_dir = str(Path.home() / "Downloads")
        suggested = os.path.join(dl_dir, req.suggestedFileName() or "download")
        path, _ = QFileDialog.getSaveFileName(self, "Save File", suggested)
        if not path:
            req.cancel()
            return
        req.setDownloadDirectory(os.path.dirname(path))
        req.setDownloadFileName(os.path.basename(path))
        req.accept()
        self.downloads.insert(0, path)
        self.status.showMessage(f"Downloading: {os.path.basename(path)}", 4000)

    # ---------------------- Menu & Dialogs ----------------------
    def _open_main_menu(self):
        menu = QMenu(self)
        menu.addAction("New Tab\tCtrl+T", lambda: self.add_new_tab())
        menu.addAction("New Private Window\tCtrl+Shift+N", self._new_incognito_window)
        menu.addSeparator()
        menu.addAction("History\tCtrl+H", self._show_history_dialog)
        menu.addAction("Downloads\tCtrl+J", self._show_downloads_dialog)
        menu.addAction("Toggle Bookmarks Bar\tCtrl+Shift+B", self._toggle_bookmarks_bar)
        menu.addSeparator()
        menu.addAction("Sleep Inactive Tabs (RAM Saver)", self._sleep_inactive_tabs_now)
        menu.addAction("Clear Cache & Cookies", self._clear_browsing_data)
        menu.addSeparator()
        menu.addAction("Settings", self._show_settings_dialog)
        menu.addAction("Fullscreen\tF11", self._toggle_fullscreen)
        menu.addAction("DevTools\tF12", self._open_devtools)
        menu.addSeparator()
        menu.addAction("Exit", self.close)
        menu.exec(self.menu_btn.mapToGlobal(self.menu_btn.rect().bottomLeft()))

    def _show_history_dialog(self):
        dlg = QDialog(self)
        dlg.setWindowTitle("History — Hinata Browser")
        dlg.resize(520, 420)
        lay = QVBoxLayout(dlg)
        lw = QListWidget()
        for h in self.history:
            item = QListWidgetItem(f"{h.get('title', 'Page')}  —  {h.get('url', '')}")
            item.setData(Qt.ItemDataRole.UserRole, h.get("url", ""))
            lw.addItem(item)
        lw.itemDoubleClicked.connect(lambda it: (self.add_new_tab(it.data(Qt.ItemDataRole.UserRole)), dlg.accept()))
        lay.addWidget(lw)
        clr = QPushButton("Clear History")
        clr.clicked.connect(lambda: (self.history.clear(), _save_json(HISTORY_FILE, []), lw.clear()))
        lay.addWidget(clr)
        dlg.exec()

    def _show_downloads_dialog(self):
        dlg = QDialog(self)
        dlg.setWindowTitle("Downloads — Hinata Browser")
        dlg.resize(480, 320)
        lay = QVBoxLayout(dlg)
        lw = QListWidget()
        for d in self.downloads:
            lw.addItem(d)
        if not self.downloads:
            lw.addItem("No downloads yet in this session.")
        lay.addWidget(lw)
        dlg.exec()

    def _show_settings_dialog(self):
        dlg = QDialog(self)
        dlg.setWindowTitle("Settings — Hinata Browser")
        form = QFormLayout(dlg)

        engine_cb = QComboBox()
        engine_cb.addItems(list(SEARCH_ENGINES.keys()))
        engine_cb.setCurrentText(self.settings.get("search_engine", "Brave"))
        form.addRow("Default Search Engine:", engine_cb)

        sleep_spin = QSpinBox()
        sleep_spin.setRange(1, 120)
        sleep_spin.setValue(int(self.settings.get("sleep_minutes", 5)))
        sleep_spin.setSuffix(" min")
        form.addRow("Auto-Sleep Inactive Tabs:", sleep_spin)

        btns = QDialogButtonBox(QDialogButtonBox.StandardButton.Ok | QDialogButtonBox.StandardButton.Cancel)
        btns.accepted.connect(dlg.accept)
        btns.rejected.connect(dlg.reject)
        form.addRow(btns)

        if dlg.exec() == QDialog.DialogCode.Accepted:
            self.settings["search_engine"] = engine_cb.currentText()
            self.settings["sleep_minutes"] = sleep_spin.value()
            _save_json(SETTINGS_FILE, self.settings)
            self.status.showMessage("Settings saved!", 2500)

    def _clear_browsing_data(self):
        self.profile.clearHttpCache()
        self.profile.cookieStore().deleteAllCookies()
        self.history.clear()
        if not self.incognito:
            _save_json(HISTORY_FILE, [])
        self.status.showMessage("Cleared cache, cookies & history", 3000)

    # ---------------------- Helpers ----------------------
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
        if self.isFullScreen():
            self.showNormal()
        else:
            self.showFullScreen()

    def _open_devtools(self):
        dev = QWebEngineView()
        dev.setWindowTitle("DevTools — Hinata Browser")
        dev.resize(960, 600)
        self.current_view().page().setDevToolsPage(dev.page())
        dev.show()
        self._devtools_win = dev

    def _new_incognito_window(self):
        win = HinataBrowser(incognito=True)
        win.show()
        if not hasattr(self, "_child_windows"):
            self._child_windows = []
        self._child_windows.append(win)

    def closeEvent(self, event):
        if not self.incognito:
            self.settings["blocked_total"] = int(self.settings.get("blocked_total", 0)) + self.shields.session_blocked
            _save_json(SETTINGS_FILE, self.settings)
        super().closeEvent(event)


def main():
    app = QApplication(sys.argv)
    app.setApplicationName("Hinata Browser")
    win = HinataBrowser(incognito=("--incognito" in sys.argv))
    win.show()
    sys.exit(app.exec())


if __name__ == "__main__":
    main()
