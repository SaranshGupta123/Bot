@echo off
title NetMerge Pro — Multi-WAN Network Merger
start "" http://localhost:8090
node "%~dp0server.js"
pause
