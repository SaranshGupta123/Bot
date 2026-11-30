@echo off
title Restore Normal Windows Internet
echo Restoring Windows System Proxy to normal DIRECT internet...
reg.exe add "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v ProxyEnable /t REG_DWORD /d 0 /f
reg.exe delete "HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings" /v AutoConfigURL /f 2>nul
echo.
echo DONE! Normal Windows internet is restored.
pause
