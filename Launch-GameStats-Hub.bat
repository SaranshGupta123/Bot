@echo off
title GameStats Hub - Cross-Platform Coach, Live Deals & Free Games (Windows)
cd /d "%~dp0"
echo =========================================================================
echo   Starting GameStats Cross-Platform API (Windows) + Web Hub
echo   API: http://localhost:3005/api/gamestats/*
echo   Web: http://localhost:5173/#gamestats
echo =========================================================================
start "GameStats API + Bot" cmd /k "node modules\gameStats.js"
timeout /t 2 /nobreak >nul
start "GameStats Web Hub" cmd /k "cd /d \"%~dp0multiwebsite - Copy\" && npm run dev -- --open /#gamestats"
