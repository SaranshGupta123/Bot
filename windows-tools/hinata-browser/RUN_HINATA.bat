@echo off
title Hinata Browser
cd /d "%~dp0"

where python >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed or not in PATH.
    pause
    exit /b 1
)

python -c "import PyQt6, PyQt6.QtWebEngineWidgets" >nul 2>&1
if errorlevel 1 (
    echo [Hinata Browser] First-time setup: installing PyQt6 + WebEngine + psutil...
    python -m pip install -r requirements.txt
    if errorlevel 1 (
        echo [ERROR] Failed to install dependencies.
        pause
        exit /b 1
    )
)

start "" pythonw "%~dp0hinata_browser.py"
