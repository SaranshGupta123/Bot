#!/usr/bin/env python3
"""
Screen Question Solver Overlay (Windows)
- Captures screen on launch, via hotkey (Ctrl+Alt+S), or Auto-Watch mode
- Uses OpenAI Vision or Gemini Vision to read & answer the exact question on screen
- Persistent always-on-top, translucent overlay (hidden from Taskbar, System Tray & screen share)
- Global Hotkeys:
    Ctrl + Alt + S / Ctrl + Alt + R : Scan / Refresh Answer from Screen
    Ctrl + Alt + A : Start / Stop Audio Question (never auto-stops; press again to solve)
    Ctrl + Alt + H : Hide / Show Overlay
    Ctrl + Alt + L : Lock / Unlock Typing & Click-Through (pass clicks/keys to window behind)
    Ctrl + Alt + F : Toggle Fullscreen
    Ctrl + Alt + Q : Permanently Quit (or use Task Manager -> pythonw.exe)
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
import wave

import mss
import requests
from PIL import Image

try:
    import numpy as np
    import sounddevice as sd
except Exception:
    np = None
    sd = None

try:
    import keyboard
except Exception:
    keyboard = None

APP_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(APP_DIR, ".env")

GWL_EXSTYLE = -20
WS_EX_TRANSPARENT = 0x00000020
WS_EX_TOOLWINDOW = 0x00000080
WS_EX_APPWINDOW = 0x00040000
WS_EX_LAYERED = 0x00080000
WS_EX_NOACTIVATE = 0x08000000
LWA_ALPHA = 0x00000002
HWND_TOPMOST = -1
GW_HWNDNEXT = 2
SW_HIDE = 0
SW_SHOWNOACTIVATE = 4
SWP_NOSIZE = 0x0001
SWP_NOMOVE = 0x0002
SWP_NOZORDER = 0x0004
SWP_NOACTIVATE = 0x0010
SWP_FRAMECHANGED = 0x0020
GA_ROOT = 2
MOD_ALT = 0x0001
MOD_CONTROL = 0x0002
WM_HOTKEY = 0x0312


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
GEMINI_MODEL = os.environ.get("GEMINI_MODEL") or ENV.get("GEMINI_MODEL", "gemini-3-flash-preview")

# Persistent HTTP session keeps TLS connections warm for faster API responses
HTTP_SESSION = requests.Session()
_WORKING_GEMINI_MODEL = None

WDA_NONE = 0x00000000
WDA_MONITOR = 0x00000001
WDA_EXCLUDEFROMCAPTURE = 0x00000011


def capture_screen_jpeg_b64() -> tuple[str, str]:
    """Capture primary monitor, downscale to max 1600px JPEG q80 for fast vision response."""
    with mss.mss() as sct:
        mon = sct.monitors[1] if len(sct.monitors) > 1 else sct.monitors[0]
        raw = sct.grab(mon)
        img = Image.frombytes("RGB", raw.size, raw.bgra, "raw", "BGRX")

    max_dim = 1600
    w, h = img.size
    if w > max_dim or h > max_dim:
        scale = min(max_dim / w, max_dim / h)
        img = img.resize((int(w * scale), int(h * scale)), Image.Resampling.BILINEAR)

    # Rough hash of downscaled thumbnail for auto-watch change detection
    thumb = img.resize((160, 90)).convert("L")
    img_hash = hashlib.md5(thumb.tobytes()).hexdigest()

    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=80, optimize=False)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return b64, img_hash


SYSTEM_PROMPT = (
    "Look carefully at everything visible on the screen and solve ALL exact question(s) shown on screen with 100% accuracy.\n"
    "Rules:\n"
    "1. Read every line, constraint, sample input/output, and option carefully before answering. Dry-run your logic on the sample cases to verify correctness.\n"
    "2. Detect the question type from the screen (coding, MCQ, aptitude, math, SQL, theory, debugging, etc.) and answer strictly what is asked. If multiple questions are visible, solve all of them.\n"
    "3. If it IS a coding question, detect the exact programming language shown/selected on screen (e.g. JavaScript, Java, C++, Python, C, C#, SQL, Go) and provide FULL, complete runnable code from start to end (including sample input & print/console.log).\n"
    "4. For coding questions (especially JavaScript/Python/etc.), provide BOTH styles:\n"
    "   - Style 1 (Function style): complete function + call + output.\n"
    "   - Style 2 (Direct let/const script style from start): starting directly with let/const variables (or arrow/direct logic) + output, without needing a separate function wrapper unless required.\n"
    "   (If a starter signature is already locked on screen, match it first, then also show the direct let/const version.)\n"
    "5. If it is an MCQ or short-answer question, verify the logic step-by-step internally, then state the exact correct option/answer first followed by a brief 1-2 line proof.\n"
    "6. Keep the output clean, direct, and strictly based on what is on the screen."
)


def _gemini_generate(parts_list: list, max_tokens: int = 2048, timeout: int = 30) -> str:
    """Fast Gemini call with persistent session, cached working model, and minimal thinking latency."""
    global _WORKING_GEMINI_MODEL
    candidates = []
    for m in [_WORKING_GEMINI_MODEL, GEMINI_MODEL, "gemini-3-flash-preview", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-flash-lite-latest"]:
        if m and m not in candidates:
            candidates.append(m)

    base_gen = {"temperature": 0.0, "maxOutputTokens": max_tokens}
    payload_fast = {
        "contents": [{"parts": parts_list}],
        "generationConfig": {**base_gen, "thinkingConfig": {"thinkingBudget": 0}},
    }
    payload_plain = {
        "contents": [{"parts": parts_list}],
        "generationConfig": base_gen,
    }

    last_err = None
    for model in candidates:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
        for payload in (payload_fast, payload_plain):
            try:
                r = HTTP_SESSION.post(url, json=payload, timeout=timeout)
                if r.status_code == 400 and "thinking" in r.text.lower():
                    continue
                if r.status_code in (404, 503):
                    last_err = f"{model}: {r.status_code} {r.text[:160]}"
                    break
                r.raise_for_status()
                data = r.json()
                parts = data["candidates"][0]["content"]["parts"]
                text_parts = [p["text"] for p in parts if "text" in p and not p.get("thought")]
                if not text_parts:
                    text_parts = [p["text"] for p in parts if "text" in p]
                _WORKING_GEMINI_MODEL = model
                return "\n".join(text_parts).strip()
            except Exception as e:
                last_err = e
                break
    raise RuntimeError(f"All Gemini models failed: {last_err}")


def solve_with_openai(b64_jpeg: str) -> str:
    url = "https://api.openai.com/v1/chat/completions"
    headers = {
        "Authorization": f"Bearer {OPENAI_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": AI_MODEL,
        "temperature": 0.0,
        "max_tokens": 1400,
        "messages": [
            {"role": "system", "content": SYSTEM_PROMPT},
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": "Read and answer ONLY the exact question shown on this screen."},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_jpeg}", "detail": "auto"}},
                ],
            },
        ],
    }
    r = HTTP_SESSION.post(url, headers=headers, json=payload, timeout=30)
    r.raise_for_status()
    return r.json()["choices"][0]["message"]["content"].strip()


def solve_with_gemini(b64_jpeg: str) -> str:
    parts = [
        {"text": SYSTEM_PROMPT + "\n\nRead and answer ONLY the exact question shown on this screen."},
        {"inline_data": {"mime_type": "image/jpeg", "data": b64_jpeg}},
    ]
    return _gemini_generate(parts, max_tokens=2048, timeout=25)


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


AUDIO_PROMPT = (
    "Listen carefully to the spoken question/problem in this audio.\n"
    "1. Briefly state the question you heard.\n"
    "2. Give a clear, direct, accurate answer (if it's a coding/technical question, provide clean code in the requested language and brief explanation; if it's an interview/theory/general question, give a concise, ready-to-speak answer)."
)


def solve_audio_wav(wav_bytes: bytes) -> str:
    if GEMINI_API_KEY:
        b64_wav = base64.b64encode(wav_bytes).decode("ascii")
        parts = [
            {"text": AUDIO_PROMPT},
            {"inline_data": {"mime_type": "audio/wav", "data": b64_wav}},
        ]
        try:
            return _gemini_generate(parts, max_tokens=1536, timeout=35)
        except Exception as e:
            if not OPENAI_API_KEY:
                raise RuntimeError(f"Audio solve failed: {e}")

    if OPENAI_API_KEY:
        headers = {"Authorization": f"Bearer {OPENAI_API_KEY}"}
        files = {"file": ("question.wav", wav_bytes, "audio/wav")}
        tr = HTTP_SESSION.post(
            "https://api.openai.com/v1/audio/transcriptions",
            headers=headers,
            files=files,
            data={"model": "whisper-1"},
            timeout=30,
        )
        tr.raise_for_status()
        transcript = tr.json().get("text", "").strip()
        if not transcript:
            return "Could not hear any clear speech in the audio."
        chat = HTTP_SESSION.post(
            "https://api.openai.com/v1/chat/completions",
            headers={**headers, "Content-Type": "application/json"},
            json={
                "model": AI_MODEL,
                "temperature": 0.0,
                "max_tokens": 1200,
                "messages": [
                    {"role": "system", "content": AUDIO_PROMPT},
                    {"role": "user", "content": f"Spoken question transcript:\n{transcript}"},
                ],
            },
            timeout=30,
        )
        chat.raise_for_status()
        ans = chat.json()["choices"][0]["message"]["content"].strip()
        return f"Heard: \"{transcript}\"\n\n{ans}"

    return "No API key configured in .env."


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
        self.root.geometry("560x440+40+40")
        self.root.configure(bg="#243047")
        self.root.attributes("-topmost", True)
        self.opacity_levels = [0.76, 0.58, 0.90, 1.0]
        self.opacity_idx = 0
        self.font_size = 10
        self.opacity_val = 0.76
        self.custom_fs_mode = "full"  # "full" or "WxH+X+Y"
        self.root.attributes("-alpha", self.opacity_val)

        # Frameless floating window (hidden from taskbar & hidden from screen share)
        self.root.overrideredirect(True)
        # Prevent Alt+F4 or WM_DELETE_WINDOW from closing; only Tray Exit or Task Manager closes
        self.root.protocol("WM_DELETE_WINDOW", lambda: None)

        self.is_visible = True
        self.is_collapsed = False
        self.is_fullscreen = False
        self.is_locked = False
        self.hide_from_capture = True
        self.auto_watch = False
        self.is_scanning = False
        self.has_answer = False
        self.is_recording = False
        self.audio_enabled = True
        self._audio_frames = []
        self._audio_stream = None
        self.last_hash = None
        self._last_hotkey_ts = {}
        self.running = True

        self._build_ui()
        self.root.after(150, self._hide_from_taskbar)
        self.root.after(400, self.scan_screen_async)

        self._register_hotkeys()
        threading.Thread(target=self._auto_watch_loop, daemon=True).start()

    def _hide_from_taskbar(self):
        """Force Windows WS_EX_TOOLWINDOW (hide from Taskbar) + WDA_EXCLUDEFROMCAPTURE (hide from screen share) + true click-through when locked."""
        if sys.platform != "win32":
            return
        try:
            self.root.update_idletasks()
            user32 = ctypes.windll.user32
            kernel32 = ctypes.windll.kernel32
            hwnd = user32.GetAncestor(self.root.winfo_id(), GA_ROOT)
            if not hwnd:
                hwnd = user32.GetParent(self.root.winfo_id()) or self.root.winfo_id()

            get_style = getattr(user32, "GetWindowLongPtrW", user32.GetWindowLongW)
            set_style = getattr(user32, "SetWindowLongPtrW", user32.SetWindowLongW)

            style = get_style(hwnd, GWL_EXSTYLE)
            style = (style & ~WS_EX_APPWINDOW) | WS_EX_TOOLWINDOW | WS_EX_LAYERED
            if self.is_locked:
                style |= (WS_EX_TRANSPARENT | WS_EX_NOACTIVATE)
            else:
                style &= ~(WS_EX_TRANSPARENT | WS_EX_NOACTIVATE)

            if self.is_visible:
                user32.ShowWindow(hwnd, SW_HIDE)
            set_style(hwnd, GWL_EXSTYLE, style)

            # Apply alpha via SetLayeredWindowAttributes so DWM hit-testing updates cleanly
            alpha_byte = int(self.opacity_levels[self.opacity_idx] * 255)
            user32.SetLayeredWindowAttributes(hwnd, 0, alpha_byte, LWA_ALPHA)

            if self.is_visible:
                user32.ShowWindow(hwnd, SW_SHOWNOACTIVATE if self.is_locked else 5)
                user32.SetWindowPos(
                    hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED
                )

            if self.is_locked:
                self._focus_window_behind(user32, kernel32, hwnd)

            if self.hide_from_capture:
                ok = user32.SetWindowDisplayAffinity(hwnd, WDA_EXCLUDEFROMCAPTURE)
                if not ok:
                    ok = user32.SetWindowDisplayAffinity(hwnd, WDA_MONITOR)
                self.set_status(("🔒 LOCKED (Click-Through) | " if self.is_locked else "") + ("Share: HIDDEN ✓" if ok else "Share: WARN"))
            else:
                user32.SetWindowDisplayAffinity(hwnd, WDA_NONE)
                self.set_status(("🔒 LOCKED (Click-Through) | " if self.is_locked else "") + "Share: VISIBLE")
        except Exception:
            pass

    def toggle_capture_stealth(self):
        self.hide_from_capture = not self.hide_from_capture
        self.root.after(0, self._hide_from_taskbar)
        self.set_status("Hidden on Share ✓" if self.hide_from_capture else "Visible on Share")

    def _build_ui(self):
        # Top draggable bar (lighter slate-glass so screen behind stays readable)
        self.header = tk.Frame(self.root, bg="#2c3a54", height=36, cursor="fleur")
        self.header.pack(fill="x", side="top")
        self.header.bind("<Button-1>", self._start_drag)
        self.header.bind("<B1-Motion>", self._on_drag)
        self.header.bind("<Double-Button-1>", lambda _e: self.toggle_fullscreen())

        title = tk.Label(
            self.header,
            text="  ⚡ AI Solver | +R: Refresh | +A: Listen | +M: Mic ON/OFF | +H: Hide | +L: Lock | +F: Full | +Q: Quit",
            bg="#2c3a54",
            fg="#e0f2fe",
            font=("Segoe UI", 8, "bold"),
        )
        title.pack(side="left", pady=6)
        title.bind("<Button-1>", self._start_drag)
        title.bind("<B1-Motion>", self._on_drag)
        title.bind("<Double-Button-1>", lambda _e: self.toggle_fullscreen())

        btn_collapse = tk.Button(
            self.header,
            text="—",
            command=self.toggle_collapse,
            bg="#3b4c6b",
            fg="#f8fafc",
            bd=0,
            padx=8,
            cursor="hand2",
        )
        btn_collapse.pack(side="right", padx=3, pady=4)

        self.fs_btn = tk.Button(
            self.header,
            text="⛶ Full",
            command=self.toggle_fullscreen,
            bg="#3b4c6b",
            fg="#f8fafc",
            font=("Segoe UI", 8, "bold"),
            bd=0,
            padx=8,
            cursor="hand2",
        )
        self.fs_size_btn = tk.Button(
            self.header,
            text="⚙ Size",
            command=self.set_custom_fullscreen_size,
            bg="#3b4c6b",
            fg="#f8fafc",
            font=("Segoe UI", 8),
            bd=0,
            padx=6,
            cursor="hand2",
        )
        self.fs_size_btn.pack(side="right", padx=2, pady=4)

        self.fs_btn.pack(side="right", padx=3, pady=4)

        # Custom opacity slider (15% - 100%)
        self.opac_lbl = tk.Label(
            self.header,
            text=f"{int(self.opacity_val * 100)}%",
            bg="#3b4c6b",
            fg="#f8fafc",
            font=("Segoe UI", 8),
            width=4,
        )
        self.opac_lbl.pack(side="right", padx=(0, 3), pady=4)

        self.opac_slider = tk.Scale(
            self.header,
            from_=15,
            to=100,
            orient="horizontal",
            showvalue=False,
            length=68,
            sliderlength=12,
            bg="#3b4c6b",
            fg="#f8fafc",
            troughcolor="#1e293b",
            highlightthickness=0,
            bd=0,
            command=self.set_opacity_percent,
        )
        self.opac_slider.set(int(self.opacity_val * 100))
        self.opac_slider.pack(side="right", padx=(2, 0), pady=4)

        # Text size controls (A- / size / A+)
        self.font_plus_btn = tk.Button(
            self.header,
            text="A+",
            command=lambda: self.change_font_size(1),
            bg="#3b4c6b",
            fg="#f8fafc",
            font=("Segoe UI", 8, "bold"),
            bd=0,
            padx=5,
            cursor="hand2",
        )
        self.font_plus_btn.pack(side="right", padx=1, pady=4)

        self.font_lbl = tk.Label(
            self.header,
            text=f"{self.font_size}pt",
            bg="#3b4c6b",
            fg="#f8fafc",
            font=("Segoe UI", 8),
            width=4,
        )
        self.font_lbl.pack(side="right", padx=1, pady=4)

        self.font_minus_btn = tk.Button(
            self.header,
            text="A-",
            command=lambda: self.change_font_size(-1),
            bg="#3b4c6b",
            fg="#f8fafc",
            font=("Segoe UI", 8, "bold"),
            bd=0,
            padx=5,
            cursor="hand2",
        )
        self.font_minus_btn.pack(side="right", padx=1, pady=4)

        self.lock_btn = tk.Button(
            self.header,
            text="🔓 Lock (+L)",
            command=self.toggle_lock,
            bg="#3b4c6b",
            fg="#f8fafc",
            font=("Segoe UI", 8, "bold"),
            bd=0,
            padx=8,
            cursor="hand2",
        )
        self.lock_btn.pack(side="right", padx=3, pady=4)

        # Action toolbar
        self.toolbar = tk.Frame(self.root, bg="#243047", pady=6, padx=8)
        self.toolbar.pack(fill="x", side="top")

        self.scan_btn = tk.Button(
            self.toolbar,
            text="🔄 Refresh (Ctrl+Alt+R)",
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

        self.audio_btn = tk.Button(
            self.toolbar,
            text="🎤 Listen (+A)",
            command=self.toggle_audio_recording,
            bg="#7c3aed",
            fg="#ffffff",
            font=("Segoe UI", 9, "bold"),
            bd=0,
            padx=10,
            pady=4,
            cursor="hand2",
        )
        self.audio_btn.pack(side="left", padx=(0, 6))

        self.copy_btn = tk.Button(
            self.toolbar,
            text="📋 Copy Answer",
            command=self.copy_answer,
            bg="#3b4c6b",
            fg="#f8fafc",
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
            bg="#243047",
            fg="#f1f5f9",
            selectcolor="#3b4c6b",
            activebackground="#243047",
            activeforeground="#ffffff",
            font=("Segoe UI", 9),
        )
        self.watch_chk.pack(side="left", padx=4)

        self.status_lbl = tk.Label(
            self.toolbar,
            text="Ready",
            bg="#243047",
            fg="#cbd5e1",
            font=("Segoe UI", 8),
        )
        self.status_lbl.pack(side="right")

        # Answer text box (lighter slate background so behind-screen content shows through cleanly)
        self.text_area = scrolledtext.ScrolledText(
            self.root,
            wrap="word",
            bg="#1e293b",
            fg="#f8fafc",
            insertbackground="#38bdf8",
            font=("Consolas", self.font_size),
            bd=0,
            padx=12,
            pady=10,
        )
        self.text_area.pack(fill="both", expand=True, padx=8, pady=(0, 8))
        self.text_area.insert("1.0", "Scanning screen for question...")

        # Bottom-right resize grip
        grip = tk.Label(self.root, text="◢", bg="#243047", fg="#94a3b8", cursor="size_nw_se")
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

    def change_font_size(self, delta: int):
        self.font_size = max(8, min(28, self.font_size + delta))
        self.text_area.config(font=("Consolas", self.font_size))
        self.font_lbl.config(text=f"{self.font_size}pt")
        self.set_status(f"Text size: {self.font_size}pt")

    def set_opacity_percent(self, val):
        pct = max(15, min(100, int(float(val))))
        self.opacity_val = pct / 100.0
        self.root.attributes("-alpha", self.opacity_val)
        self.opac_lbl.config(text=f"{pct}%")

    def cycle_opacity(self):
        self.opacity_idx = (self.opacity_idx + 1) % len(self.opacity_levels)
        pct = int(self.opacity_levels[self.opacity_idx] * 100)
        self.opac_slider.set(pct)
        self.set_opacity_percent(pct)
        self._hide_from_taskbar()

    def set_custom_fullscreen_size(self):
        """Set custom fullscreen dimensions (e.g. 100%, 80%, or 1200x700)."""
        from tkinter import simpledialog
        sw = self.root.winfo_screenwidth()
        sh = self.root.winfo_screenheight()
        cur = self.custom_fs_mode
        val = simpledialog.askstring(
            "Custom Fullscreen Size",
            f"Enter fullscreen size:\n- Percentage (e.g. 100%, 85%, 70%)\n- OR exact WxH (e.g. 1200x700)\nScreen: {sw}x{sh} | Current: {cur}",
            parent=self.root,
        )
        if not val:
            return
        val = val.strip().lower()
        if val.endswith("%"):
            try:
                pct = max(30, min(100, int(val[:-1].strip())))
                w = int(sw * pct / 100)
                h = int(sh * pct / 100)
                x = (sw - w) // 2
                y = (sh - h) // 2
                self.custom_fs_mode = f"{w}x{h}+{x}+{y}"
            except Exception:
                self.set_status("Invalid % (example: 85%)")
                return
        elif "x" in val:
            try:
                w_s, h_s = val.split("x", 1)
                w = max(340, min(sw, int(w_s.strip())))
                h = max(200, min(sh, int(h_s.strip())))
                x = (sw - w) // 2
                y = (sh - h) // 2
                self.custom_fs_mode = f"{w}x{h}+{x}+{y}"
            except Exception:
                self.set_status("Invalid size (example: 1200x700)")
                return
        else:
            self.set_status("Use e.g. 85% or 1200x700")
            return
        self.set_status(f"Custom Fullscreen set: {self.custom_fs_mode}")
        if self.is_fullscreen:
            self.root.geometry(self.custom_fs_mode)
            self._hide_from_taskbar()

    def _focus_window_behind(self, user32, kernel32, own_hwnd):
        """Pass keyboard focus to the first visible window behind the overlay."""
        try:
            fg = user32.GetForegroundWindow()
            nxt = user32.GetWindow(own_hwnd, GW_HWNDNEXT)
            while nxt:
                if nxt != own_hwnd and user32.IsWindowVisible(nxt) and user32.GetWindowTextLengthW(nxt) > 0:
                    cur_tid = kernel32.GetCurrentThreadId()
                    fg_tid = user32.GetWindowThreadProcessId(fg, None) if fg else 0
                    if fg_tid and fg_tid != cur_tid:
                        user32.AttachThreadInput(cur_tid, fg_tid, True)
                    user32.SetForegroundWindow(nxt)
                    if fg_tid and fg_tid != cur_tid:
                        user32.AttachThreadInput(cur_tid, fg_tid, False)
                    return
                nxt = user32.GetWindow(nxt, GW_HWNDNEXT)
        except Exception:
            pass

    def toggle_lock(self):
        def _do():
            self.is_locked = not self.is_locked
            self.text_area.config(state="disabled" if self.is_locked else "normal")
            self.root.attributes("-disabled", self.is_locked)
            self.lock_btn.config(
                text="🔒 Locked (+L)" if self.is_locked else "🔓 Lock (+L)",
                bg="#dc2626" if self.is_locked else "#3b4c6b",
            )
            self._hide_from_taskbar()
        self.root.after(0, _do)

    def toggle_fullscreen(self):
        def _do():
            if self.is_collapsed:
                self.toggle_collapse()
            if not self.is_fullscreen:
                self._pre_fs_geo = self.root.geometry()
                sw = self.root.winfo_screenwidth()
                sh = self.root.winfo_screenheight()
                if self.custom_fs_mode and self.custom_fs_mode != "full":
                    self.root.geometry(self.custom_fs_mode)
                else:
                    self.root.geometry(f"{sw}x{sh}+0+0")
                self.fs_btn.config(text="🗗 Restore")
                self.is_fullscreen = True
            else:
                if hasattr(self, "_pre_fs_geo"):
                    self.root.geometry(self._pre_fs_geo)
                else:
                    self.root.geometry("560x440+40+40")
                self.fs_btn.config(text="⛶ Full")
                self.is_fullscreen = False
            self._hide_from_taskbar()
        self.root.after(0, _do)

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
            was_disabled = self.is_locked
            if was_disabled:
                self.text_area.config(state="normal")
            self.text_area.delete("1.0", "end")
            self.text_area.insert("1.0", text)
            self.text_area.see("1.0")
            self.has_answer = True
            if was_disabled:
                self.text_area.config(state="disabled")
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
        was_visible = self.is_visible
        try:
            # Briefly hide overlay while grabbing screen so it never blocks the question
            if not only_if_changed and was_visible:
                self.root.after(0, self.root.withdraw)
                time.sleep(0.18)
            b64, img_hash = capture_screen_jpeg_b64()
            if not only_if_changed and was_visible:
                self.root.after(0, self._restore_overlay)
            if only_if_changed and img_hash == self.last_hash:
                return
            self.last_hash = img_hash
            self.set_status("Solving...")
            ans = solve_screenshot(b64)
            self.set_answer(ans)
            self.set_status("Solved ✓ (Share: HIDDEN)")
        except Exception as e:
            if not only_if_changed and was_visible:
                self.root.after(0, self._restore_overlay)
            self.set_status("Error")
            self.set_answer(f"Error reading/solving screen:\n{e}")
        finally:
            self.is_scanning = False

    def _restore_overlay(self):
        self.root.deiconify()
        self.root.attributes("-topmost", True)
        self._hide_from_taskbar()

    def toggle_audio_recording(self):
        """Single merged audio toggle (Ctrl+Alt+A): starts listening, press again to stop & solve."""
        if sd is None or np is None:
            self.set_answer("Audio packages (sounddevice, numpy) are not installed.\nRun: python -m pip install sounddevice numpy")
            return
        if not self.is_recording:
            self.audio_enabled = True
            self._cancel_recording = False
            self.is_recording = True
            self._audio_frames = []
            self.root.after(0, lambda: self.audio_btn.config(text="⏹ Stop & Solve", bg="#dc2626"))
            self.set_status("🔴 Listening... (Ctrl+Alt+A to stop & solve)")
            threading.Thread(target=self._record_audio_worker, daemon=True).start()
        else:
            self.is_recording = False

    def _record_audio_worker(self):
        samplerate = 16000
        try:
            def callback(indata, frames, time_info, status):
                if self.is_recording:
                    self._audio_frames.append(indata.copy())

            with sd.InputStream(samplerate=samplerate, channels=1, dtype="int16", callback=callback):
                t0 = time.time()
                last_sec = -1
                while self.is_recording and self.running:
                    elapsed = int(time.time() - t0)
                    if elapsed != last_sec:
                        last_sec = elapsed
                        self.set_status(f"🔴 Listening... {elapsed}s (Ctrl+Alt+A to stop & solve)")
                    time.sleep(0.05)
            self.is_recording = False
            self.root.after(0, lambda: self.audio_btn.config(
                text="🎤 Listen (+A)",
                bg="#7c3aed",
            ))

            if getattr(self, "_cancel_recording", False):
                self._audio_frames = []
                return

            if not self._audio_frames:
                self.set_status("No audio captured")
                return
            audio_np = np.concatenate(self._audio_frames, axis=0)
            buf = io.BytesIO()
            with wave.open(buf, "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(samplerate)
                wf.writeframes(audio_np.tobytes())
            self.set_status("Solving audio...")
            ans = solve_audio_wav(buf.getvalue())
            self.set_answer(ans)
            self.set_status("Audio Solved ✓")
        except Exception as e:
            self.is_recording = False
            self.root.after(0, lambda: self.audio_btn.config(
                text="🎤 Listen (+A)" if self.audio_enabled else "🔇 Audio OFF",
                bg="#7c3aed" if self.audio_enabled else "#475569",
            ))
            self.set_status("Audio Error")
            self.set_answer(f"Audio error:\n{e}")

    def _auto_watch_loop(self):
        while self.running:
            time.sleep(5)
            # Never overwrite an existing answer automatically; only Auto-Watch if no answer is pinned yet
            if self.auto_watch and not self.has_answer and not self.is_scanning:
                self._scan_worker(only_if_changed=True)

    def _debounced(self, name: str, cooldown: float = 0.28) -> bool:
        now = time.monotonic()
        if now - self._last_hotkey_ts.get(name, 0.0) < cooldown:
            return False
        self._last_hotkey_ts[name] = now
        return True

    def _register_hotkeys(self):
        if sys.platform == "win32":
            threading.Thread(target=self._win32_hotkey_loop, daemon=True).start()
            return
        if keyboard is not None:
            try:
                keyboard.add_hotkey("ctrl+alt+s", lambda: self.scan_screen_async(False))
                keyboard.add_hotkey("ctrl+alt+r", lambda: self.scan_screen_async(False))
                keyboard.add_hotkey("ctrl+alt+a", self.toggle_audio_recording)
                keyboard.add_hotkey("ctrl+alt+h", self.toggle_visibility)
                keyboard.add_hotkey("ctrl+alt+l", self.toggle_lock)
                keyboard.add_hotkey("ctrl+alt+f", self.toggle_fullscreen)
                keyboard.add_hotkey("ctrl+alt+q", self.quit_app)
            except Exception:
                pass

    def _win32_hotkey_loop(self):
        """Native Win32 RegisterHotKey loop (works without admin rights)."""
        try:
            from ctypes import wintypes
            user32 = ctypes.windll.user32
            user32.RegisterHotKey(None, 1, MOD_CONTROL | MOD_ALT, ord("S"))
            user32.RegisterHotKey(None, 2, MOD_CONTROL | MOD_ALT, ord("H"))
            user32.RegisterHotKey(None, 3, MOD_CONTROL | MOD_ALT, ord("L"))
            user32.RegisterHotKey(None, 4, MOD_CONTROL | MOD_ALT, ord("F"))
            user32.RegisterHotKey(None, 5, MOD_CONTROL | MOD_ALT, ord("Q"))
            user32.RegisterHotKey(None, 6, MOD_CONTROL | MOD_ALT, ord("A"))
            user32.RegisterHotKey(None, 7, MOD_CONTROL | MOD_ALT, ord("R"))
            msg = wintypes.MSG()
            while self.running and user32.GetMessageW(ctypes.byref(msg), None, 0, 0) != 0:
                if msg.message == WM_HOTKEY:
                    if msg.wParam in (1, 7) and self._debounced("scan"):
                        self.scan_screen_async(False)
                    elif msg.wParam == 2 and self._debounced("hide"):
                        self.toggle_visibility()
                    elif msg.wParam == 3 and self._debounced("lock"):
                        self.toggle_lock()
                    elif msg.wParam == 4 and self._debounced("full"):
                        self.toggle_fullscreen()
                    elif msg.wParam == 5:
                        self.quit_app()
                        break
                    elif msg.wParam == 6 and self._debounced("audio"):
                        self.toggle_audio_recording()
            for hid in (1, 2, 3, 4, 5, 6, 7):
                user32.UnregisterHotKey(None, hid)
        except Exception:
            pass

    def quit_app(self):
        self.running = False
        self.root.after(0, self.root.destroy)

    def run(self):
        self.root.mainloop()


if __name__ == "__main__":
    app = SolverOverlayApp()
    app.run()
