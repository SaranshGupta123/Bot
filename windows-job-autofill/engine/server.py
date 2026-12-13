"""Local Windows JobMemory AutoFill HTTP server, UIA daemon & tray icon.

Binds strictly to 127.0.0.1:47892 (local computer only) so the Chrome/Edge
extension and Windows desktop UIA watcher share one unified semantic job memory.
"""

from __future__ import annotations

import argparse
import json
import os
import signal
import sys
import threading
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Dict

from semantic_matcher import SemanticJobMemory
from windows_uia_watcher import WindowsUIAWatcher


HOST = "127.0.0.1"
PORT = int(os.environ.get("JOB_AUTOFILL_PORT", "47892"))
ENGINE_DIR = Path(__file__).resolve().parent


def make_handler(memory: SemanticJobMemory, watcher: WindowsUIAWatcher):
    class JobMemoryHandler(BaseHTTPRequestHandler):
        protocol_version = "HTTP/1.1"

        def log_message(self, format: str, *args: Any) -> None:
            # Quiet background daemon logs unless DEBUG env set
            if os.environ.get("JOB_AUTOFILL_DEBUG"):
                super().log_message(format, *args)

        def _send_cors_headers(self) -> None:
            self.send_header("Access-Control-Allow-Origin", "*")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")

        def _send_json(self, code: int, payload: Dict[str, Any]) -> None:
            body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            self.send_response(code)
            self._send_cors_headers()
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def _read_json_body(self) -> Dict[str, Any]:
            length = int(self.headers.get("Content-Length") or "0")
            if length <= 0 or length > 2_000_000:
                return {}
            raw = self.rfile.read(length)
            try:
                return json.loads(raw.decode("utf-8"))
            except Exception:
                return {}

        def do_OPTIONS(self) -> None:
            self.send_response(HTTPStatus.NO_CONTENT)
            self._send_cors_headers()
            self.send_header("Content-Length", "0")
            self.end_headers()

        def do_GET(self) -> None:
            path = self.path.split("?", 1)[0]
            if path in ("/", "/index.html"):
                html_path = ENGINE_DIR / "dashboard.html"
                content = html_path.read_bytes()
                self.send_response(HTTPStatus.OK)
                self.send_header("Content-Type", "text/html; charset=utf-8")
                self.send_header("Content-Length", str(len(content)))
                self.end_headers()
                self.wfile.write(content)
                return

            if path == "/api/health":
                snap = memory.get_snapshot()
                self._send_json(200, {
                    "ok": True,
                    "dbPath": str(memory.db_path),
                    "uiaAvailable": watcher.available,
                    "uiaStatus": watcher.status_note,
                    "conceptCount": len(snap.get("concepts", {})),
                    "customCount": len(snap.get("customFields", {})),
                    "settings": snap.get("settings", {}),
                })
                return

            if path == "/api/memory":
                self._send_json(200, memory.get_snapshot())
                return

            self._send_json(404, {"error": "not found"})

        def do_POST(self) -> None:
            path = self.path.split("?", 1)[0]
            body = self._read_json_body()

            if path == "/api/learn":
                items = body.get("items") if isinstance(body.get("items"), list) else [body]
                results = [memory.learn(item) for item in items if isinstance(item, dict)]
                self._send_json(200, {"ok": True, "results": results})
                return

            if path == "/api/match":
                fields = body.get("fields")
                if not isinstance(fields, list):
                    self._send_json(400, {"error": "fields array required"})
                    return
                matches: Dict[str, Any] = {}
                for field in fields[:150]:
                    if not isinstance(field, dict):
                        continue
                    key = str(field.get("fieldKey") or "")
                    if not key:
                        continue
                    resolved = memory.resolve_field(field)
                    if resolved:
                        matches[key] = resolved
                self._send_json(200, {"ok": True, "matches": matches})
                return

            if path == "/api/record-fill":
                label = str(body.get("label") or "")
                val = str(body.get("value") or "")
                source = str(body.get("domain") or body.get("pageUrl") or "browser")
                if label and val:
                    memory._record_event("autofill", label, body.get("concept"), val, source)
                    memory._save()
                self._send_json(200, {"ok": True})
                return

            if path == "/api/settings":
                updated = memory.update_settings(body)
                self._send_json(200, {"ok": True, "settings": updated})
                return

            if path == "/api/profile/import-text":
                result = memory.import_resume_text(str(body.get("text") or ""))
                self._send_json(200, {"ok": True, **result})
                return

            if path == "/api/memory/update":
                kind = str(body.get("kind") or "")
                key = str(body.get("key") or "")
                val = str(body.get("value") or "").strip()
                if not val:
                    self._send_json(400, {"error": "non-empty value required"})
                    return
                if kind == "concept":
                    memory.set_concept(key, val, source="dashboard-edit")
                    self._send_json(200, {"ok": True})
                    return
                if kind == "custom" and key in memory.state["customFields"]:
                    with memory._lock:
                        memory.state["customFields"][key]["value"] = val
                        memory._save()
                    self._send_json(200, {"ok": True})
                    return
                self._send_json(404, {"error": "entry not found"})
                return

            if path == "/api/memory/delete":
                deleted = memory.delete_entry(str(body.get("kind") or ""), str(body.get("key") or ""))
                self._send_json(200, {"ok": True, "deleted": deleted})
                return

            self._send_json(404, {"error": "not found"})

    return JobMemoryHandler


def _start_tray_if_available(memory: SemanticJobMemory, stop_cb) -> None:
    """Attach a lightweight Windows system-tray icon when pystray & pillow are installed."""
    if os.name != "nt":
        return
    try:
        import pystray  # type: ignore
        from PIL import Image, ImageDraw  # type: ignore
    except Exception:
        return

    img = Image.new("RGB", (64, 64), (15, 23, 42))
    draw = ImageDraw.Draw(img)
    draw.rounded_rectangle([6, 6, 58, 58], radius=14, fill=(37, 99, 235), outline=(56, 189, 248), width=3)
    draw.text((22, 18), "J", fill=(255, 255, 255))

    def open_dash(icon, item):
        webbrowser.open(f"http://{HOST}:{PORT}/")

    def toggle_fill(icon, item):
        cur = memory.state["settings"].get("autoFillEnabled", True)
        memory.update_settings({"autoFillEnabled": not cur})

    def quit_app(icon, item):
        icon.stop()
        stop_cb()

    menu = pystray.Menu(
        pystray.MenuItem("Open JobMemory Dashboard", open_dash, default=True),
        pystray.MenuItem(
            lambda item: f"Auto-Fill: {'ON' if memory.state['settings'].get('autoFillEnabled', True) else 'OFF'}",
            toggle_fill,
        ),
        pystray.MenuItem("Exit", quit_app),
    )
    icon = pystray.Icon("JobMemoryAutoFill", img, "JobMemory AutoFill (Running)", menu)
    threading.Thread(target=icon.run, name="TrayIcon", daemon=True).start()


def main() -> None:
    parser = argparse.ArgumentParser(description="JobMemory AutoFill Local Windows Server")
    parser.add_argument("--port", type=int, default=PORT)
    parser.add_argument("--no-tray", action="store_true")
    parser.add_argument("--open-dashboard", action="store_true")
    args = parser.parse_args()

    memory = SemanticJobMemory()
    watcher = WindowsUIAWatcher(memory)
    watcher.start()

    httpd = ThreadingHTTPServer((HOST, args.port), make_handler(memory, watcher))

    def shutdown(*_args):
        watcher.stop()
        threading.Thread(target=httpd.shutdown, daemon=True).start()

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    if not args.no_tray:
        _start_tray_if_available(memory, shutdown)

    print(f"[JobMemory] Local Brain running at http://{HOST}:{args.port}/")
    print(f"[JobMemory] Profile DB: {memory.db_path}")
    print(f"[JobMemory] Desktop UIA Watcher: {watcher.status_note}")

    if args.open_dashboard:
        webbrowser.open(f"http://{HOST}:{args.port}/")

    try:
        httpd.serve_forever()
    finally:
        watcher.stop()
        httpd.server_close()


if __name__ == "__main__":
    main()
