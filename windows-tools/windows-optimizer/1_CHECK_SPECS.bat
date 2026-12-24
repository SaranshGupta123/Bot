@echo off
cd /d "%~dp0"
powershell -ExecutionPolicy Bypass -File ".\CHECK_SPECS.ps1"
pause
