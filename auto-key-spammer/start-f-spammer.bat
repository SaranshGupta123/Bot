@echo off
title Auto 'F' Key Spammer (Admin Mode)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0f-spammer.ps1" -DelayMs 65 -HoldMs 35
