@echo off
setlocal
cd /d "%~dp0"

echo ============================================================
echo   JobMemory AutoFill - Windows Installer ^& Startup Setup
echo ============================================================

where python >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Python 3.10+ not found in PATH.
  echo Please install Python from https://www.python.org/downloads/
  echo Make sure "Add python.exe to PATH" is checked during install.
  pause
  exit /b 1
)

if not exist ".venv" (
  echo [1/4] Creating local Python environment...
  python -m venv .venv
)

echo [2/4] Installing Windows UI Automation ^& System Tray packages...
call ".venv\Scripts\activate.bat"
pip install --quiet --upgrade pip
pip install --quiet -r engine\requirements.txt

echo [3/4] Adding silent auto-start to Windows Startup folder...
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "VBS_PATH=%~dp0Start-Silent.vbs"
powershell -NoProfile -Command "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('%STARTUP_DIR%\JobMemoryAutoFill.lnk'); $s.TargetPath='wscript.exe'; $s.Arguments='\"%VBS_PATH%\"'; $s.WorkingDirectory='%~dp0'; $s.Save()"

echo [4/4] Starting JobMemory AutoFill in background...
wscript.exe "%VBS_PATH%"
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:47892/"

echo.
echo [DONE] JobMemory AutoFill is running in your Windows System Tray!
echo Next step: Load "%~dp0chrome-edge-extension" in Chrome or Edge:
echo   1. Open chrome://extensions or edge://extensions
echo   2. Enable Developer Mode
echo   3. Click "Load unpacked" and choose the chrome-edge-extension folder.
echo.
pause
