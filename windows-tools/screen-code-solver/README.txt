=== AI Screen Coding Question Solver (Windows) ===

Features:
- Captures & solves coding questions visible on your screen using OpenAI / Gemini Vision.
- Displays the answer permanently in a draggable, resizable, always-on-top overlay.
- Visible on screen share (uses normal display affinity, not excluded from capture).
- Hidden from Windows Taskbar & Alt+Tab (uses WS_EX_TOOLWINDOW + pythonw.exe).
- Cannot be closed with Alt+F4 or an X button — only quits from the System Tray icon ("Exit") or Task Manager (pythonw.exe).

Quick Setup:
1. Extract this folder anywhere on your Windows PC.
2. Copy `.env.example` to `.env` and paste your `OPENAI_API_KEY` or `GEMINI_API_KEY`.
3. Double-click `RUN_SOLVER.bat`.

Shortcuts:
- Ctrl + Alt + S : Scan & solve coding question on screen right now
- Ctrl + Alt + H : Temporarily hide/show the overlay
- Auto-Watch checkbox / Tray menu : Automatically re-solves whenever the screen changes
- System Tray -> Exit (or Task Manager -> pythonw.exe) : Quit completely
