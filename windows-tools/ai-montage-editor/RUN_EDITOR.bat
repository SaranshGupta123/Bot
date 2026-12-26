@echo off
cd /d "%~dp0"
if not exist ".env" (
    copy ".env.example" ".env" >nul
)

set "PY_CMD=python"
where python >nul 2>nul
if errorlevel 1 (
    where py >nul 2>nul
    if errorlevel 1 (
        echo ERROR: Python is not installed or not in PATH.
        pause
        exit /b 1
    )
    set "PY_CMD=py -3"
)

where ffmpeg >nul 2>nul
if errorlevel 1 (
    echo FFmpeg not found in PATH. Trying winget install...
    winget install Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
)

%PY_CMD% -c "import cv2, numpy, requests" 2>nul
if errorlevel 1 (
    echo Installing required Python packages (opencv-python, numpy, requests)...
    %PY_CMD% -m pip install -r requirements.txt
    if errorlevel 1 (
        echo ERROR: Failed to install Python packages.
        pause
        exit /b 1
    )
)

echo Launching AI Reference Montage Editor...
start "" %PY_CMD% ai_montage_editor.py
