@echo off
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -File ".\RESTORE_DEFAULTS.ps1"
pause
