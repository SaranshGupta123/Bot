@echo off
title GEMINI VIDEO FLOW STUDIO (1-Min Continuous AI Video Builder)
cd /d "%~dp0"
echo ============================================================
echo   GEMINI VIDEO FLOW STUDIO - 1-Min Continuous Video Engine
echo   Opening http://127.0.0.1:4190 ...
echo ============================================================
start "" cmd /c "timeout /t 2 >nul & start http://127.0.0.1:4190"
node server.mjs
pause
