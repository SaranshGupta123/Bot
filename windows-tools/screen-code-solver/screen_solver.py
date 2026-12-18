#!/usr/bin/env python3
"""
Screen Coding Question Solver Overlay (Windows)
- Captures screen on launch, via hotkey (Ctrl+Alt+S), tray menu, or Auto-Watch mode
- Uses OpenAI Vision (or Gemini Vision) to read and solve coding questions on screen
- Displays a persistent always-on-top overlay (visible on screen share, hidden from Taskbar)
- Runs until exited from the System Tray icon or Task Manager (pythonw.exe)
"""
import base64
import ctypes
import hashlib
import io
import json
import os
import sys
import threading
import time
import tkinter as tk
from tkinter import scrolledtext

import mss
import pystray
import requests
from PIL import Image, ImageDraw

try:
    import keyboard
except Exception:
    keyboard = None

APP_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(APP_DIR, ".env")

GWL_EXSTYLE = -20
WS_EX_TOOLWINDOW = 0x00000080
WS_EX_APPWINDOW = 0x00040000
SWP_NOSIZE = 0x0001
SWP_NOMOVE = 0x0002
SWP_NOZORDER = 0x0004
SWP_FRAMECHANGED = 0x0020


def load_env(path: str) -> dict:
    env = {}
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                env[k.strip()] = v.strip().strip('"').strip("'")
    return env


ENV = load_env(ENV_PATH)
OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY") or ENV.get("OPENAI_API_KEY", "")
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY") or ENV.get("GEMINI_API_KEY", "")
AI_MODEL = os.environ.get("SOLVER_MODEL") or ENV.get("SOLVER_MODEL", "gpt-4o-mini")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL") or ENV.get("GEMINI_MODEL", "gemini-3.8-flash")


def capture_screen_jpeg_b64() -> tuple[str, str]:
    """Capture primary monitor, downscale to max 1600px, return (base64_jpeg, md5_hash)."""
    with mss.mss() as sct:
        mon = sct.monitors[1] if len(sct.monitors) > 1 else sct.monitors[0]
        raw = sct.grab(mon)
        img = Image.frombytes("RGB", raw.size, raw.bgra, "raw", "BGRX")

    max_dim = 1600
    w, h = img.size
    if w > max_dim or h > max_dim:
        scale = min(max_dim / w, max_dim / h)
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)

    # Rough hash of downscaled thumbnail for auto-watch change detection
    thumb = img.resize((160, 90)).convert("L")
    img_hash = hashlib.md5(thumb.tobytes()).hexdigest()

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=85, optimize=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return b64, img_hash


SYSTEM_PROMPT = (
    "You are an expert competitive programmer and senior software engineer. "
    "Look at the screenshot. If there is a coding/programming/DSA/SQL/MCQ question on screen:\n"
    "1. Briefly state the detected problem title or question summary.\n"
    "2. Give the optimal, clean, ready-to-paste solution code (in the language shown on screen, or Python/C++ if unspecified).\n"
    "3. Briefly state Time & Space complexity and key edge cases.\n"
    "If no coding question is visible on screen, reply strictly with: NO_QUESTION_DETECTED"
)


def solve_with_openai(b64_jpeg: str) -> str:
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": AI_MODEL,
        "temperature": 0.1,
        "max_tokens": 1600,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Read and solve the coding question shown on this screen."},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_jpeg}"}},
                ],
            },
        ],
    }
    r = requests.post(url, headers=headers, json=payload, timeout=45)
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"].strip()


def solve_with_gemini(b64_jpeg: str) -> str:
    models = []
    for m in [GEMINI_MODEL, "gemini-3.8-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.5-flash-lite"]:
        if m and m not in models:
            models.append(m)

    payload = {
        "contents": [
            {
                "parts": [
                    {"text": SYSTEM_PROMPT + "\n\nRead and solve the coding question shown on this screen."},
                    {"inline_data": {"mime_type": "image/jpeg", "data": b64_jpeg}},
                ]
            }
        ],
        "generationConfig": {"temperature": 0.1, "maxOutputTokens": 1600},
    }
    last_err = None
    for model in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
        try:
            r = requests.post(url, json=payload, timeout=60)
            if r.status_code == 404:
                last_err = f"{model}: 404 {r.text[:160]}"
                continue
            r.raise_for_status()
            data = r.json()
            return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        except Exception as e:
            last_err = e
    raise RuntimeError(f"All Gemini models failed: {last_err}")


def solve_screenshot(b64_jpeg: str) -> str:
    if OPENAI_API_KEY:
        try:
            return solve_with_openai(b64_jpeg)
        except Exception as e:
            if not GEMINI_API_KEY:
                raise e
    if GEMINI_API_KEY:
        return solve_with_gemini(b64_jpeg)
    return (
        "No API key configured.\n\n"
        f"Open {ENV_PATH} and set OPENAI_API_KEY=... or GEMINI_API_KEY=..., "
        "then click 'Scan Screen' (or press Ctrl+Alt+S)."
    )


def create_tray_image() -> Image.Image:
    img = Image.new("RGBA", (64, 64), (11, 18, 38, 255))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([4, 4, 60, 60], radius=14, outline=(56, 189, 248, 255), width=4)
    d.text((16, 18), "</>", fill=(167, 139, 250, 255))
    return img


class SolverOverlayApp:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title("Code Solver Overlay")
        self.root.geometry("540x430+40+40")
        self.root.configure(bg="#0b1226")
        self.root.attributes("-topmost", True)
        self.root.attributes("-alpha", 0.94)

        # Frameless floating window (visible on screen share, hidden from taskbar)
        self.root.overrideredirect(True)
        # Prevent Alt+F4 or WM_DELETE_WINDOW from closing; only Tray Exit or Task Manager closes
        self.root.protocol("WM_DELETE_WINDOW", lambda: None)

        self.is_visible = True
        self.is_collapsed = False
        self.auto_watch = False
        self.is_scanning = False
        self.last_hash = None
        self.running = True
        self.tray_icon = None

        self._build_ui()
        self.root.after(150, self._hide_from_taskbar)
        self.root.after(400, self.scan_screen_async)

        self._register_hotkeys()
        threading.Thread(target=self._run_tray, daemon=True).start()
        threading.Thread(target=self._auto_watch_loop, daemon=True).start()

    def _hide_from_taskbar(self):
        """Force Windows WS_EX_TOOLWINDOW so it never appears on Taskbar or Alt+Tab."""
        if sys.platform != "win32":
            return
        try:
            hwnd = ctypes.windll.user32.GetParent(self.root.winfo_id())
            if not hwnd:
                hwnd = self.root.winfo_id()
            style = ctypes.windll.user32.GetWindowLongW(hwnd, GWL_EXSTYLE)
            style = (style & ~WS_EX_APPWINDOW) | WS_EX_TOOLWINDOW
            ctypes.windll.user32.SetWindowLongW(hwnd, GWL_EXSTYLE, style)
            ctypes.windll.user32.SetWindowPos(
                hwnd, 0, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOZORDER | SWP_FRAMECHANGED
            )
        except Exception:
            pass

    def _build_ui(self):
        # Top draggable bar
        self.header = tk.Frame(self.root, bg="#111c3a", height=36, cursor="fleur")
        self.header.pack(fill="x", side="top")
        self.header.bind("<Button-1>", self._start_drag)
        self.header.bind("<B1-Motion>", self._on_drag)

        title = tk.Label(
            self.header,
            text="  ⚡ AI Code Solver (Ctrl+Alt+S: Scan | Tray/TaskMgr to Quit)",
            bg="#111c3a",
            fg="#7dd3fc",
            font=("Segoe UI", 9, "bold"),
        )
        title.pack(side="left", pady=6)
        title.bind("<Button-1>", self._start_drag)
        title.bind("<B1-Motion>", self._on_drag)

        btn_collapse = tk.Button(
            self.header,
            text="—",
            command=self.toggle_collapse,
            bg="#1e293b",
            fg="#e2e8f0",
            bd=0,
            padx=8,
            cursor="hand2",
        )
        btn_collapse.pack(side="right", padx=4, pady=4)

        # Action toolbar
        self.toolbar = tk.Frame(self.root, bg="#0f172a", pady=6, padx=8)
        self.toolbar.pack(fill="x", side="top")

        self.scan_btn = tk.Button(
            self.toolbar,
            text="🔍 Scan Screen",
            command=self.scan_screen_async,
            bg="#2563eb",
            fg="#ffffff",
            font=("Segoe UI", 9, "bold"),
            bd=0,
            padx=10,
            pady=4,
            cursor="hand2",
        )
        self.scan_btn.pack(side="left", padx=(0, 6))

        self.copy_btn = tk.Button(
            self.toolbar,
            text="📋 Copy Answer",
            command=self.copy_answer,
            bg="#1e293b",
            fg="#e2e8f0",
            font=("Segoe UI", 9),
            bd=0,
            padx=10,
            pady=4,
            cursor="hand2",
        )
        self.copy_btn.pack(side="left", padx=(0, 6))

        self.watch_var = tk.BooleanVar(value=False)
        self.watch_chk = tk.Checkbutton(
            self.toolbar,
            text="Auto-Watch",
            variable=self.watch_var,
            command=self._toggle_watch_from_ui,
            bg="#0f172a",
            fg="#cbd5e1",
            selectcolor="#1e293b",
            activebackground="#0f172a",
            activeforeground="#ffffff",
            font=("Segoe UI", 9),
        )
        self.watch_chk.pack(side="left", padx=4)

        self.status_lbl = tk.Label(
            self.toolbar,
            text="Ready",
            bg="#0f172a",
            fg="#94a3b8",
            font=("Segoe UI", 8),
        )
        self.status_lbl.pack(side="right")

        # Answer text box
        self.text_area = scrolledtext.ScrolledText(
            self.root,
            wrap="word",
            bg="#080f26",
            fg="#e2e8f0",
            insertbackground="#38bdf8",
            font=("Consolas", 10),
            bd=0,
            padx=12,
            pady=10,
        )
        self.text_area.pack(fill="both", expand=True, padx=8, pady=(0, 8))
        self.text_area.insert("1.0", "Scanning screen for coding questions...")

        # Bottom-right resize grip
        grip = tk.Label(self.root, text="◢", bg="#0b1226", fg="#475569", cursor="size_nw_se")
        grip.place(relx=1.0, rely=1.0, anchor="se")
        grip.bind("<Button-1>", self._start_resize)
        grip.bind("<B1-Motion>", self._on_resize)

    def _start_drag(self, event):
        self._drag_x = event.x
        self._drag_y = event.y

    def _on_drag(self, event):
        x = self.root.winfo_x() + event.x - self._drag_x
        y = self.root.winfo_y() + event.y - self._drag_y
        self.root.geometry(f"+{x}+{y}")

    def _start_resize(self, event):
        self._res_x = event.x_root
        self._res_y = event.y_root
        self._res_w = self.root.winfo_width()
        self._res_h = self.root.winfo_height()

    def _on_resize(self, event):
        nw = max(340, self._res_w + (event.x_root - self._res_x))
        nh = max(200, self._res_h + (event.y_root - self._res_y))
        self.root.geometry(f"{nw}x{nh}")

    def toggle_collapse(self):
        if not self.is_collapsed:
            self._saved_geo = self.root.geometry()
            self.toolbar.pack_forget()
            self.text_area.pack_forget()
            self.root.geometry("320x36")
            self.is_collapsed = True
        else:
            self.toolbar.pack(fill="x", side="top")
            self.text_area.pack(fill="both", expand=True, padx=8, pady=(0, 8))
            if hasattr(self, "_saved_geo"):
                self.root.geometry(self._saved_geo)
            self.is_collapsed = False

    def toggle_visibility(self):
        def _do():
            if self.is_visible:
                self.root.withdraw()
                self.is_visible = False
            else:
                self.root.deiconify()
                self.root.attributes("-topmost", True)
                self._hide_from_taskbar()
                self.is_visible = True
        self.root.after(0, _do)

    def copy_answer(self):
        txt = self.text_area.get("1.0", "end").strip()
        self.root.clipboard_clear()
        self.root.clipboard_append(txt)
        self.set_status("Copied!")

    def set_status(self, msg: str):
        self.root.after(0, lambda: self.status_lbl.config(text=msg))

    def set_answer(self, text: str):
        def _update():
            self.text_area.delete("1.0", "end")
            self.text_area.insert("1.0", text)
            if not self.is_visible:
                self.root.deiconify()
                self.is_visible = True
            self.root.attributes("-topmost", True)
            self._hide_from_taskbar()
        self.root.after(0, _update)

    def _toggle_watch_from_ui(self):
        self.auto_watch = self.watch_var.get()
        self.set_status("Auto-Watch ON" if self.auto_watch else "Ready")

    def toggle_auto_watch(self):
        self.auto_watch = not self.auto_watch
        self.root.after(0, lambda: self.watch_var.set(self.auto_watch))
        self.set_status("Auto-Watch ON" if self.auto_watch else "Ready")

    def scan_screen_async(self, only_if_changed: bool = False):
        if self.is_scanning:
            return
        threading.Thread(target=self._scan_worker, args=(only_if_changed,), daemon=True).start()

    def _scan_worker(self, only_if_changed: bool):
        self.is_scanning = True
        try:
            b64, img_hash = capture_screen_jpeg_b64()
            if only_if_changed and img_hash == self.last_hash:
                return
            self.last_hash = img_hash
            self.set_status("Solving...")
            ans = solve_screenshot(b64)
            if ans == "NO_QUESTION_DETECTED":
                self.set_status("No coding question on screen")
                if not only_if_changed:
                    self.set_answer("No coding question detected on screen right now.\nOpen a coding question and press Ctrl+Alt+S or click 'Scan Screen'.")
            else:
                self.set_answer(ans)
                self.set_status("Solved ✓")
        except Exception as e:
            self.set_status("Error")
            self.set_answer(f"Error reading/solving screen:\n{e}")
        finally:
            self.is_scanning = False

    def _auto_watch_loop(self):
        while self.running:
            time.sleep(5)
            if self.auto_watch and not self.is_scanning:
                self._scan_worker(only_if_changed=True)

    def _register_hotkeys(self):
        if keyboard is None:
            return
        try:
            keyboard.add_hotkey("ctrl+alt+s", lambda: self.scan_screen_async(False))
            keyboard.add_hotkey("ctrl+alt+h", self.toggle_visibility)
        except Exception:
            pass

    def _run_tray(self):
        menu = pystray.Menu(
            pystray.MenuItem("Scan Screen Now (Ctrl+Alt+S)", lambda: self.scan_screen_async(False)),
            pystray.MenuItem("Toggle Auto-Watch", lambda: self.toggle_auto_watch()),
            pystray.MenuItem("Show / Hide Overlay (Ctrl+Alt+H)", lambda: self.toggle_visibility()),
            pystray.Menu.SEPARATOR,
            pystray.MenuItem("Exit (Close Permanently)", lambda: self.quit_app()),
        )
        self.tray_icon = pystray.Icon("CodeSolverOverlay", create_tray_image(), "AI Code Solver", menu)
        self.tray_icon.run()

    def quit_app(self):
        self.running = False
        try:
            if self.tray_icon:
                self.tray_icon.stop()
        except Exception:
            pass
        self.root.after(0, self.root.destroy)

    def run(self):
        self.root.mainloop()


if __name__ == "__main__":
    app = SolverOverlayApp()
    app.run()
