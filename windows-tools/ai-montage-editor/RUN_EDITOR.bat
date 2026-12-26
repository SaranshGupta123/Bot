@echo off
cd /d "%~dp0"
if not exist ".env" (
    copy ".env.example" ".env" >nul
)
where ffmpeg >nul 2>nul
if errorlevel 1 (
    echo FFmpeg not found. Installing via winget...
    winget install Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
)
python -c "import cv2, numpy, requests" 2>nul
if errorlevel 1 (
    echo Installing required Python packages...
    python -m pip install -r requirements.txt
)
start "" pythonw ai_montage_editor.py
