@echo off
cd /d "%~dp0"
title AI Reference Montage Editor
if not exist ".env" (
    copy ".env.example" ".env" >nul
)

set "PY_CMD=python"
where python >nul 2>nul
if errorlevel 1 (
    where py >nul 2>nul
    if errorlevel 1 (
        echo ERROR: Python is not installed or not in PATH.
        echo Install Python 3.10+ from https://www.python.org/downloads/
        pause
        exit /b 1
    )
    set "PY_CMD=py -3"
)

echo Checking Python version...
%PY_CMD% --version

where ffmpeg >nul 2>nul
if errorlevel 1 (
    echo FFmpeg not found in PATH. Trying winget install...
    winget install Gyan.FFmpeg --accept-source-agreements --accept-package-agreements
)

%PY_CMD% -c "import cv2, numpy, requests" 2>nul
if errorlevel 1 (
    echo Installing required Python packages (opencv-python, numpy, requests)...
    %PY_CMD% -m pip install --upgrade -r requirements.txt
)

echo Launching AI Reference Montage Editor...
%PY_CMD% ai_montage_editor.py
if errorlevel 1 (
    echo.
    echo ERROR: Editor exited with an error. Check the output above or editor_error.log.
    pause
)
