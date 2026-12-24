@echo off
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -File ".\OPTIMIZE_WINDOWS.ps1"
pause
