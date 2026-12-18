@echo off
cd /d "%~dp0"
if not exist ".env" (
    copy ".env.example" ".env" >nul
    echo Please paste your OPENAI_API_KEY or GEMINI_API_KEY into .env and run again.
    notepad ".env"
    exit /b
)
python -c "import mss, PIL, requests, keyboard, sounddevice, numpy" 2>nul
if errorlevel 1 (
    echo Installing required packages...
    python -m pip install -r requirements.txt
)
start "" pythonw screen_solver.py
