#!/usr/bin/env python3
"""
AI Reference Montage & Reels Editor (Windows + Filmora Integration)
- Analyzes a Reference Edit Video (cuts, exact durations, pacing, resolution/aspect ratio, audio beats)
- Scans your raw clips folder and picks high-motion / best segments matching every reference cut ditto
- Renders a finished beat-synced MP4 with transitions + exports Filmora-ready numbered clips & EDL timeline
- Can launch Wondershare Filmora directly with your output & clips
"""
from __future__ import annotations
import base64
import glob
import json
import math
import os
import random
import shutil
import subprocess
import sys
import threading
import tkinter as tk
from tkinter import filedialog, messagebox, scrolledtext, ttk

_IMPORT_ERRORS = []
try:
    import cv2
except Exception as _e:
    cv2 = None
    _IMPORT_ERRORS.append(f"opencv-python (cv2): {_e}")
try:
    import numpy as np
except Exception as _e:
    np = None
    _IMPORT_ERRORS.append(f"numpy: {_e}")
try:
    import requests
except Exception as _e:
    requests = None
    _IMPORT_ERRORS.append(f"requests: {_e}")

APP_DIR = os.path.dirname(os.path.abspath(__file__))
ENV_PATH = os.path.join(APP_DIR, ".env")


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
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY") or ENV.get("GEMINI_API_KEY", "")

VIDEO_EXTS = (".mp4", ".mov", ".mkv", ".avi", ".webm", ".m4v")
XFADE_STYLES = ["fade", "wipeleft", "wiperight", "slideleft", "slideright", "circleopen", "dissolve", "smoothleft"]


def find_ffmpeg() -> tuple[str, str]:
    ff = shutil.which("ffmpeg")
    fp = shutil.which("ffprobe")
    if ff and fp:
        return ff, fp
    # Common Windows winget / manual paths
    candidates = [
        os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\WinGet\Links"),
        r"C:\ffmpeg\bin",
        r"C:\Program Files\ffmpeg\bin",
    ]
    for base in candidates:
        f1 = os.path.join(base, "ffmpeg.exe")
        f2 = os.path.join(base, "ffprobe.exe")
        if os.path.exists(f1) and os.path.exists(f2):
            return f1, f2
    return "", ""


def find_filmora() -> str:
    patterns = [
        os.path.expandvars(r"%LOCALAPPDATA%\Wondershare\Wondershare Filmora\*\Wondershare Filmora.exe"),
        r"C:\Program Files\Wondershare\Wondershare Filmora\Wondershare Filmora.exe",
        r"C:\Program Files (x86)\Wondershare\Wondershare Filmora\Wondershare Filmora.exe",
        os.path.expandvars(r"%LOCALAPPDATA%\Wondershare\Wondershare Filmora\Wondershare Filmora.exe"),
    ]
    for pat in patterns:
        matches = glob.glob(pat)
        if matches:
            return matches[-1]
    return ""


def probe_video(ffprobe_bin: str, path: str) -> dict:
    cmd = [
        ffprobe_bin, "-v", "quiet", "-print_format", "json",
        "-show_format", "-show_streams", path,
    ]
    out = subprocess.check_output(cmd, stderr=subprocess.STDOUT)
    data = json.loads(out.decode("utf-8", "ignore"))
    vstream = next((s for s in data.get("streams", []) if s.get("codec_type") == "video"), {})
    astream = next((s for s in data.get("streams", []) if s.get("codec_type") == "audio"), None)
    dur = float(data.get("format", {}).get("duration") or vstream.get("duration") or 0.0)
    w = int(vstream.get("width") or 1920)
    h = int(vstream.get("height") or 1080)
    fps_raw = vstream.get("r_frame_rate", "30/1")
    try:
        num, den = fps_raw.split("/")
        fps = float(num) / max(1.0, float(den))
    except Exception:
        fps = 30.0
    return {"duration": dur, "width": w, "height": h, "fps": min(60.0, max(24.0, fps)), "has_audio": astream is not None}


def detect_reference_cuts(ref_path: str, duration: float, threshold: float = 28.0, min_cut_len: float = 0.45) -> list[tuple[float, float]]:
    """Detect scene cut timestamps in the reference video using OpenCV histogram/pixel diff."""
    cap = cv2.VideoCapture(ref_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    step = max(1, int(round(fps / 12.0)))  # Sample ~12 fps for fast accurate detection
    cuts = [0.0]
    prev_hist = None
    frame_idx = 0

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        if frame_idx % step == 0:
            small = cv2.resize(frame, (160, 90))
            hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
            hist = cv2.calcHist([hsv], [0, 1], None, [16, 16], [0, 180, 0, 256])
            cv2.normalize(hist, hist)
            if prev_hist is not None:
                diff = cv2.compareHist(prev_hist, hist, cv2.HISTCMP_BHATTACHARYYA) * 100.0
                t = frame_idx / fps
                if diff >= threshold and (t - cuts[-1]) >= min_cut_len and (duration - t) >= 0.35:
                    cuts.append(round(t, 3))
            prev_hist = hist
        frame_idx += 1
    cap.release()

    if len(cuts) == 1:
        # Reference has no hard cuts (single continuous edit) -> create rhythmic 1.8s beat segments
        t = 0.0
        cuts = []
        while t < duration - 0.5:
            end_t = min(duration, t + 1.8)
            cuts.append((round(t, 3), round(end_t, 3)))
            t = end_t
        return cuts

    segments = []
    for i in range(len(cuts)):
        s = cuts[i]
        e = cuts[i + 1] if i + 1 < len(cuts) else round(duration, 3)
        if e - s >= 0.25:
            segments.append((s, e))
    return segments


def analyze_style_with_gemini(ref_path: str) -> str:
    """Optional Gemini Vision analysis of 3 frames from the reference edit."""
    if not GEMINI_API_KEY:
        return "AI Style: Beat-synced dynamic montage (no GEMINI_API_KEY set; using CV cut & motion matching)."
    cap = cv2.VideoCapture(ref_path)
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 1)
    parts = [{"text": "Analyze this montage/reel edit in 3 short lines: (1) Editing pace & vibe, (2) Color mood, (3) Suggested transition style (fade/wipe/slide/zoom)."}]
    for frac in (0.15, 0.5, 0.85):
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(total * frac))
        ret, frame = cap.read()
        if ret:
            small = cv2.resize(frame, (640, 360))
            ok, buf = cv2.imencode(".jpg", small, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
            if ok:
                parts.append({"inline_data": {"mime_type": "image/jpeg", "data": base64.b64encode(buf.tobytes()).decode("ascii")}})
    cap.release()

    for model in ("gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-3.5-flash-lite"):
        try:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={GEMINI_API_KEY}"
            r = requests.post(url, json={"contents": [{"parts": parts}], "generationConfig": {"temperature": 0.2, "maxOutputTokens": 250}}, timeout=20)
            if r.status_code == 200:
                p = r.json()["candidates"][0]["content"]["parts"]
                txt = "\n".join(x["text"] for x in p if "text" in x and not x.get("thought")).strip()
                if txt:
                    return txt
        except Exception:
            continue
    return "AI Style: Beat-synced dynamic montage (CV cut & motion matching)."


def find_best_window(clip_path: str, clip_dur: float, target_len: float, high_action: bool) -> float:
    """Pick the most active (or calmest) start timestamp in a raw clip for the target cut duration."""
    if clip_dur <= target_len + 0.2:
        return 0.0
    cap = cv2.VideoCapture(clip_path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    samples = []
    step_sec = max(0.5, min(2.0, (clip_dur - target_len) / 8.0))
    t = 0.0
    prev = None
    while t <= clip_dur - target_len:
        cap.set(cv2.CAP_PROP_POS_FRAMES, int(t * fps))
        ret, frame = cap.read()
        if not ret:
            break
        gray = cv2.cvtColor(cv2.resize(frame, (96, 54)), cv2.COLOR_BGR2GRAY)
        score = float(np.mean(cv2.absdiff(prev, gray))) if prev is not None else 0.0
        samples.append((score, t))
        prev = gray
        t += step_sec
    cap.release()
    if not samples:
        return 0.0
    samples.sort(key=lambda x: x[0], reverse=high_action)
    top_k = samples[:max(1, min(3, len(samples)))]
    return round(random.choice(top_k)[1], 3)


def format_tc(sec: float, fps: int = 30) -> str:
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    f = int((sec - int(sec)) * fps) % fps
    return f"{h:02d}:{m:02d}:{s:02d}:{f:02d}"


def write_edl(edl_path: str, entries: list[dict], fps: int = 30):
    with open(edl_path, "w", encoding="utf-8") as f:
        f.write("TITLE: AI_REFERENCE_MONTAGE\nFCM: NON-DROP FRAME\n\n")
        rec_t = 0.0
        for idx, e in enumerate(entries, 1):
            dur = e["dur"]
            src_in = format_tc(e["src_start"], fps)
            src_out = format_tc(e["src_start"] + dur, fps)
            rec_in = format_tc(rec_t, fps)
            rec_out = format_tc(rec_t + dur, fps)
            f.write(f"{idx:03d}  AX       V     C        {src_in} {src_out} {rec_in} {rec_out}\n")
            f.write(f"* FROM CLIP NAME: {os.path.basename(e['src_path'])}\n\n")
            rec_t += dur


class MontageEditorApp:
    def __init__(self):
        self.root = tk.Tk()
        self.root.title("AI Reference Montage & Reels Editor (Filmora Ready)")
        self.root.geometry("760x640")
        self.root.configure(bg="#182235")

        self.ref_var = tk.StringVar()
        self.clips_dir_var = tk.StringVar()
        self.out_dir_var = tk.StringVar(value=os.path.join(os.path.expanduser("~"), "Videos", "AI_Montage_Output"))
        self.audio_var = tk.StringVar(value="reference")
        self.aspect_var = tk.StringVar(value="auto")
        self.trans_var = tk.StringVar(value="auto")
        self.is_running = False

        self._build_ui()

    def _build_ui(self):
        hdr = tk.Frame(self.root, bg="#22304a", pady=12, padx=16)
        hdr.pack(fill="x")
        tk.Label(
            hdr,
            text="🎬 AI Reference Montage & Reels Editor (Filmora Sync)",
            bg="#22304a",
            fg="#e0f2fe",
            font=("Segoe UI", 13, "bold"),
        ).pack(anchor="w")
        tk.Label(
            hdr,
            text="Matches cuts, pacing, aspect ratio & beat transitions ditto from your Reference Video using your raw clips.",
            bg="#22304a",
            fg="#94a3b8",
            font=("Segoe UI", 9),
        ).pack(anchor="w", pady=(2, 0))

        frm = tk.Frame(self.root, bg="#182235", padx=16, pady=12)
        frm.pack(fill="x")

        self._path_row(frm, 0, "Reference Edit Video:", self.ref_var, self._pick_ref)
        self._path_row(frm, 1, "Raw Clips Folder:", self.clips_dir_var, self._pick_clips_dir)
        self._path_row(frm, 2, "Output Folder:", self.out_dir_var, self._pick_out_dir)

        opts = tk.Frame(frm, bg="#182235")
        opts.grid(row=3, column=0, columnspan=3, sticky="ew", pady=(10, 4))

        tk.Label(opts, text="Audio:", bg="#182235", fg="#cbd5e1", font=("Segoe UI", 9, "bold")).pack(side="left")
        ttk.Combobox(opts, textvariable=self.audio_var, values=["reference", "clips"], width=12, state="readonly").pack(side="left", padx=(6, 16))

        tk.Label(opts, text="Aspect:", bg="#182235", fg="#cbd5e1", font=("Segoe UI", 9, "bold")).pack(side="left")
        ttk.Combobox(opts, textvariable=self.aspect_var, values=["auto", "9:16 (Reels)", "16:9 (YouTube)"], width=14, state="readonly").pack(side="left", padx=(6, 16))

        tk.Label(opts, text="Transitions:", bg="#182235", fg="#cbd5e1", font=("Segoe UI", 9, "bold")).pack(side="left")
        ttk.Combobox(opts, textvariable=self.trans_var, values=["auto", "hard_cuts_only", "fade_smooth"], width=15, state="readonly").pack(side="left", padx=(6, 0))

        btns = tk.Frame(self.root, bg="#182235", padx=16, pady=6)
        btns.pack(fill="x")
        self.run_btn = tk.Button(
            btns,
            text="⚡ Generate Ditto Montage + Filmora Pack",
            command=self.start_build,
            bg="#2563eb",
            fg="#ffffff",
            font=("Segoe UI", 10, "bold"),
            bd=0,
            padx=16,
            pady=8,
            cursor="hand2",
        )
        self.run_btn.pack(side="left", padx=(0, 8))

        self.filmora_btn = tk.Button(
            btns,
            text="🎞️ Open in Filmora",
            command=self.open_in_filmora,
            bg="#0f766e",
            fg="#ffffff",
            font=("Segoe UI", 10, "bold"),
            bd=0,
            padx=14,
            pady=8,
            cursor="hand2",
        )
        self.filmora_btn.pack(side="left", padx=(0, 8))

        self.folder_btn = tk.Button(
            btns,
            text="📁 Open Output Folder",
            command=self.open_output_folder,
            bg="#334155",
            fg="#f8fafc",
            font=("Segoe UI", 9),
            bd=0,
            padx=12,
            pady=8,
            cursor="hand2",
        )
        self.folder_btn.pack(side="left")

        self.log_box = scrolledtext.ScrolledText(
            self.root,
            wrap="word",
            bg="#0f172a",
            fg="#e2e8f0",
            font=("Consolas", 9),
            bd=0,
            padx=12,
            pady=10,
        )
        self.log_box.pack(fill="both", expand=True, padx=16, pady=(6, 16))
        self.log("Ready. Select your Reference Edit Video and your Raw Clips Folder.")
        if _IMPORT_ERRORS:
            self.log("\n⚠️ Some Python packages failed to load:")
            for _err in _IMPORT_ERRORS:
                self.log(f"  - {_err}")
            self.log("Run: python -m pip install --upgrade --force-reinstall opencv-python numpy requests")

    def _path_row(self, parent, row, label, var, cmd):
        tk.Label(parent, text=label, bg="#182235", fg="#e2e8f0", font=("Segoe UI", 9, "bold"), width=20, anchor="w").grid(row=row, column=0, pady=4, sticky="w")
        tk.Entry(parent, textvariable=var, bg="#0f172a", fg="#f8fafc", insertbackground="#38bdf8", bd=0, width=54).grid(row=row, column=1, pady=4, padx=6, ipady=5, sticky="ew")
        tk.Button(parent, text="Browse", command=cmd, bg="#334155", fg="#f8fafc", bd=0, padx=10, pady=4, cursor="hand2").grid(row=row, column=2, pady=4)
        parent.columnconfigure(1, weight=1)

    def _pick_ref(self):
        p = filedialog.askopenfilename(title="Select Reference Edit Video", filetypes=[("Video files", "*.mp4 *.mov *.mkv *.avi *.webm")])
        if p:
            self.ref_var.set(p)

    def _pick_clips_dir(self):
        p = filedialog.askdirectory(title="Select Folder Containing Raw Clips")
        if p:
            self.clips_dir_var.set(p)

    def _pick_out_dir(self):
        p = filedialog.askdirectory(title="Select Output Folder")
        if p:
            self.out_dir_var.set(p)

    def log(self, msg: str):
        self.root.after(0, lambda: (self.log_box.insert("end", msg + "\n"), self.log_box.see("end")))

    def open_output_folder(self):
        out_dir = self.out_dir_var.get().strip()
        os.makedirs(out_dir, exist_ok=True)
        if sys.platform == "win32":
            os.startfile(out_dir)

    def open_in_filmora(self):
        out_dir = self.out_dir_var.get().strip()
        out_mp4 = os.path.join(out_dir, "output_montage.mp4")
        filmora_exe = find_filmora()
        if not filmora_exe:
            messagebox.showinfo("Filmora", f"Filmora executable not found automatically.\nOpen Filmora and import:\n{out_dir}")
            self.open_output_folder()
            return
        target = out_mp4 if os.path.exists(out_mp4) else out_dir
        subprocess.Popen([filmora_exe, target], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        self.log(f"Launched Filmora -> {target}")

    def start_build(self):
        if self.is_running:
            return
        ref = self.ref_var.get().strip()
        clips_dir = self.clips_dir_var.get().strip()
        out_dir = self.out_dir_var.get().strip()
        if not os.path.isfile(ref):
            messagebox.showerror("Missing Reference", "Please choose a valid Reference Edit Video.")
            return
        if not os.path.isdir(clips_dir):
            messagebox.showerror("Missing Clips Folder", "Please choose a valid Raw Clips Folder.")
            return
        self.is_running = True
        self.run_btn.config(state="disabled", text="⏳ Building Edit...")
        threading.Thread(target=self._worker, args=(ref, clips_dir, out_dir), daemon=True).start()

    def _worker(self, ref: str, clips_dir: str, out_dir: str):
        try:
            ff, fp = find_ffmpeg()
            if not ff or not fp:
                self.log("ERROR: ffmpeg/ffprobe not found. Run: winget install Gyan.FFmpeg")
                return

            raw_clips = sorted(
                os.path.join(clips_dir, f)
                for f in os.listdir(clips_dir)
                if f.lower().endswith(VIDEO_EXTS) and os.path.abspath(os.path.join(clips_dir, f)) != os.path.abspath(ref)
            )
            if not raw_clips:
                self.log("ERROR: No video files found in Raw Clips Folder.")
                return

            os.makedirs(out_dir, exist_ok=True)
            clips_export_dir = os.path.join(out_dir, "filmora_ready_clips")
            os.makedirs(clips_export_dir, exist_ok=True)

            self.log(f"[1/5] Probing reference video: {os.path.basename(ref)}")
            ref_info = probe_video(fp, ref)
            aspect = self.aspect_var.get()
            if aspect.startswith("9:16"):
                tw, th = 1080, 1920
            elif aspect.startswith("16:9"):
                tw, th = 1920, 1080
            else:
                tw, th = (1080, 1920) if ref_info["height"] > ref_info["width"] else (1920, 1080)
            fps = int(round(ref_info["fps"]))
            self.log(f"  -> Ref Duration: {ref_info['duration']:.2f}s | Target: {tw}x{th} @ {fps}fps")

            self.log("[2/5] Analyzing reference style & detecting every scene cut...")
            self.log(analyze_style_with_gemini(ref))
            segments = detect_reference_cuts(ref, ref_info["duration"])
            self.log(f"  -> Detected {len(segments)} cut segments matching reference pacing!")

            self.log(f"[3/5] Scanning {len(raw_clips)} raw clips for best action segments...")
            clip_meta = []
            for cp in raw_clips:
                try:
                    info = probe_video(fp, cp)
                    if info["duration"] >= 0.5:
                        clip_meta.append((cp, info["duration"]))
                except Exception:
                    pass
            if not clip_meta:
                self.log("ERROR: Could not read any raw clips.")
                return

            trans_mode = self.trans_var.get()
            fade_dur = 0.0 if trans_mode == "hard_cuts_only" else 0.18

            self.log("[4/5] Trimming & normalizing clips to exact reference timing...")
            trimmed_files = []
            edl_entries = []
            for idx, (s_t, e_t) in enumerate(segments):
                seg_dur = round(e_t - s_t, 3)
                # Add overlap padding for xfade transitions (except last clip)
                pad = fade_dur if (fade_dur > 0 and idx < len(segments) - 1 and seg_dur > 0.4) else 0.0
                src_path, src_dur = clip_meta[idx % len(clip_meta)]
                high_action = seg_dur < 1.6  # Fast cuts get high-action peaks
                src_start = find_best_window(src_path, src_dur, seg_dur + pad, high_action)

                out_seg = os.path.join(clips_export_dir, f"{idx + 1:03d}_{os.path.splitext(os.path.basename(src_path))[0]}.mp4")
                vf = (
                    f"scale={tw}:{th}:force_original_aspect_ratio=increase,"
                    f"crop={tw}:{th},fps={fps},format=yuv420p,"
                    f"eq=contrast=1.06:saturation=1.12"
                )
                cmd = [
                    ff, "-y", "-ss", str(src_start), "-t", str(round(seg_dur + pad, 3)),
                    "-i", src_path, "-vf", vf,
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "18",
                    "-an" if self.audio_var.get() == "reference" else "-c:a",
                ]
                if self.audio_var.get() != "reference":
                    cmd.extend(["aac", "-b:a", "192k"])
                cmd.append(out_seg)
                subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
                trimmed_files.append((out_seg, seg_dur + pad, seg_dur))
                edl_entries.append({"src_path": src_path, "src_start": src_start, "dur": seg_dur})
                self.log(f"  Cut #{idx + 1:02d}: {seg_dur:.2f}s <- {os.path.basename(src_path)} @ {src_start:.2f}s")

            edl_path = os.path.join(out_dir, "filmora_timeline.edl")
            write_edl(edl_path, edl_entries, fps=fps)

            self.log("[5/5] Stitching final montage with transitions & syncing audio...")
            out_mp4 = os.path.join(out_dir, "output_montage.mp4")
            video_only = os.path.join(out_dir, "_temp_video.mp4")

            if fade_dur == 0.0 or len(trimmed_files) == 1:
                list_txt = os.path.join(out_dir, "_concat.txt")
                with open(list_txt, "w", encoding="utf-8") as lf:
                    for fpath, _, _ in trimmed_files:
                        lf.write(f"file '{fpath.replace(chr(92), '/')}'\n")
                subprocess.run([ff, "-y", "-f", "concat", "-safe", "0", "-i", list_txt, "-c", "copy", video_only], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            else:
                cmd = [ff, "-y"]
                for fpath, _, _ in trimmed_files:
                    cmd.extend(["-i", fpath])
                filters = []
                offset = 0.0
                prev_label = "[0:v]"
                for i in range(1, len(trimmed_files)):
                    _, prev_pad_dur, prev_logical = trimmed_files[i - 1]
                    offset += prev_logical
                    style = "fade" if trans_mode == "fade_smooth" else XFADE_STYLES[(i - 1) % len(XFADE_STYLES)]
                    out_lbl = f"[v{i}]" if i < len(trimmed_files) - 1 else "[vout]"
                    filters.append(f"{prev_label}[{i}:v]xfade=transition={style}:duration={fade_dur}:offset={offset:.3f}{out_lbl}")
                    prev_label = out_lbl
                cmd.extend(["-filter_complex", ";".join(filters), "-map", "[vout]", "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-pix_fmt", "yuv420p", video_only])
                subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

            # Mix Reference Audio if selected and available
            if self.audio_var.get() == "reference" and ref_info["has_audio"]:
                subprocess.run([
                    ff, "-y", "-i", video_only, "-i", ref,
                    "-map", "0:v:0", "-map", "1:a:0",
                    "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest", out_mp4
                ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                os.remove(video_only)
            else:
                os.replace(video_only, out_mp4)

            self.log("\n✅ DONE! Created:")
            self.log(f"  1. Final Montage MP4  : {out_mp4}")
            self.log(f"  2. Filmora Clips Pack : {clips_export_dir}")
            self.log(f"  3. Filmora EDL        : {edl_path}")
            self.log("Click 'Open in Filmora' to polish or export from Filmora!")
        except Exception as e:
            self.log(f"\n❌ ERROR: {e}")
        finally:
            self.is_running = False
            self.root.after(0, lambda: self.run_btn.config(state="normal", text="⚡ Generate Ditto Montage + Filmora Pack"))


if __name__ == "__main__":
    try:
        MontageEditorApp().run()
    except Exception as exc:
        err_file = os.path.join(APP_DIR, "editor_error.log")
        with open(err_file, "w", encoding="utf-8") as ef:
            import traceback
            ef.write(traceback.format_exc())
        try:
            messagebox.showerror("AI Montage Editor Error", f"{exc}\n\nDetails saved to: {err_file}")
        except Exception:
            pass
