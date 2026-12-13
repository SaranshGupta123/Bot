"""Windows UI Automation background watcher for desktop forms & dialogs.

Monitors focused editable controls on Windows (excluding terminals, IDEs, chats,
and browser web DOM surfaces handled with higher accuracy by the Chrome/Edge extension),
learns typed form fields on blur, and fills empty matching desktop fields without asking.
Strictly ignores password fields (IsPassword=True) and sensitive patterns.
"""

from __future__ import annotations

import os
import threading
import time
from typing import Any, Dict, Optional

from semantic_matcher import SemanticJobMemory


IGNORED_PROCESSES = {
    "code.exe",
    "devenv.exe",
    "pycharm64.exe",
    "idea64.exe",
    "cmd.exe",
    "powershell.exe",
    "pwsh.exe",
    "windowsterminal.exe",
    "conhost.exe",
    "discord.exe",
    "whatsapp.exe",
    "telegram.exe",
    "slack.exe",
    "teams.exe",
    "ms-teams.exe",
    "notepad.exe",
    "notepad++.exe",
    # Browser DOM inputs are handled natively with React/ShadowDOM precision by the extension
    "chrome.exe",
    "msedge.exe",
    "brave.exe",
    "firefox.exe",
    "opera.exe",
}


def _get_foreground_process_name() -> str:
    """Return lowercase executable name of the foreground Windows window."""
    if os.name != "nt":
        return ""
    try:
        import ctypes
        from ctypes import wintypes

        user32 = ctypes.windll.user32
        kernel32 = ctypes.windll.kernel32
        hwnd = user32.GetForegroundWindow()
        if not hwnd:
            return ""
        pid = wintypes.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(pid))
        if not pid.value:
            return ""
        PROCESS_QUERY_LIMITED_INFORMATION = 0x1000
        handle = kernel32.OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, False, pid.value)
        if not handle:
            return ""
        try:
            buf = ctypes.create_unicode_buffer(512)
            size = wintypes.DWORD(512)
            if kernel32.QueryFullProcessImageNameW(handle, 0, buf, ctypes.byref(size)):
                return os.path.basename(buf.value).lower()
        finally:
            kernel32.CloseHandle(handle)
    except Exception:
        return ""
    return ""


class WindowsUIAWatcher:
    """Low-overhead Windows background form watcher using COM UIAutomation."""

    def __init__(self, memory: SemanticJobMemory):
        self.memory = memory
        self._stop_event = threading.Event()
        self._thread: Optional[threading.Thread] = None
        self.available = os.name == "nt"
        self.status_note = "Ready" if self.available else "Standby (non-Windows host)"

    def start(self) -> None:
        if not self.available or self._thread is not None:
            return
        self._thread = threading.Thread(target=self._run_loop, name="WinUIAWatcher", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop_event.set()

    def _run_loop(self) -> None:
        try:
            import uiautomation as auto  # type: ignore
        except Exception as exc:
            self.status_note = f"uiautomation unavailable ({exc})"
            self.available = False
            return

        self.status_note = "Active (watching Windows desktop forms)"
        last_control_sig = ""
        last_meta: Optional[Dict[str, Any]] = None
        last_val = ""
        recently_autofilled_sigs: Dict[str, float] = {}

        with auto.UIAutomationInitializerInThread():
            while not self._stop_event.is_set():
                try:
                    proc = _get_foreground_process_name()
                    if not proc or proc in IGNORED_PROCESSES:
                        # Commit any previous non-ignored field when user switches away
                        if last_meta and last_val:
                            last_meta["value"] = last_val
                            self.memory.learn(last_meta)
                        last_control_sig = ""
                        last_meta = None
                        last_val = ""
                        time.sleep(0.55)
                        continue

                    ctrl = auto.GetFocusedControl()
                    if not ctrl:
                        time.sleep(0.45)
                        continue

                    ctrl_type = getattr(ctrl, "ControlTypeName", "")
                    if ctrl_type not in ("EditControl", "ComboBoxControl"):
                        if last_meta and last_val:
                            last_meta["value"] = last_val
                            self.memory.learn(last_meta)
                        last_control_sig = ""
                        last_meta = None
                        last_val = ""
                        time.sleep(0.45)
                        continue

                    # Strict safety check: never inspect password fields
                    if getattr(ctrl, "IsPassword", False):
                        last_control_sig = ""
                        last_meta = None
                        last_val = ""
                        time.sleep(0.5)
                        continue

                    name = (getattr(ctrl, "Name", "") or "").strip()
                    auto_id = (getattr(ctrl, "AutomationId", "") or "").strip()
                    runtime_id = tuple(ctrl.GetRuntimeId() or ())
                    sig = f"{proc}:{runtime_id}:{auto_id}:{name}"

                    current_val = ""
                    try:
                        vp = ctrl.GetValuePattern()
                        if vp:
                            current_val = (vp.Value or "").strip()
                    except Exception:
                        current_val = ""

                    # Same control remains focused -> track latest typed value
                    if sig == last_control_sig:
                        last_val = current_val
                        time.sleep(0.35)
                        continue

                    # Focus moved to a NEW control -> learn from the previous control
                    if last_meta and last_val:
                        last_meta["value"] = last_val
                        self.memory.learn(last_meta)

                    top_win = ""
                    try:
                        win = auto.GetForegroundWindow()
                        top_win = getattr(win, "Name", "") or ""
                    except Exception:
                        pass

                    meta: Dict[str, Any] = {
                        "label": name or auto_id,
                        "automationId": auto_id,
                        "name": auto_id,
                        "appName": proc,
                        "pageTitle": top_win,
                        "type": "text",
                        "isPassword": False,
                    }

                    # If the newly focused control is empty and desktop auto-fill is enabled, fill it silently
                    if (
                        not current_val
                        and (name or auto_id)
                        and self.memory.state["settings"].get("fillDesktopWindows", True)
                        and time.time() - recently_autofilled_sigs.get(sig, 0) > 20
                    ):
                        match = self.memory.resolve_field(meta)
                        if match and match.get("value"):
                            try:
                                vp = ctrl.GetValuePattern()
                                if vp and not vp.IsReadOnly:
                                    vp.SetValue(str(match["value"]))
                                    current_val = str(match["value"])
                                    recently_autofilled_sigs[sig] = time.time()
                                    self.memory._record_event(
                                        "autofill",
                                        name or auto_id,
                                        match.get("concept"),
                                        str(match["value"]),
                                        proc,
                                    )
                            except Exception:
                                pass

                    last_control_sig = sig
                    last_meta = meta
                    last_val = current_val
                except Exception:
                    pass

                time.sleep(0.38)
