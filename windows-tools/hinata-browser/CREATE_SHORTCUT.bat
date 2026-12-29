@echo off
title Create Hinata Browser Desktop Shortcut
set "APP_DIR=%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $sc = $ws.CreateShortcut([Environment]::GetFolderPath('Desktop') + '\Hinata Browser.lnk'); $sc.TargetPath = '%APP_DIR%RUN_HINATA.bat'; $sc.WorkingDirectory = '%APP_DIR%'; $sc.IconLocation = '%APP_DIR%assets\hinata_icon.ico'; $sc.Description = 'Hinata Browser'; $sc.Save()"
echo [OK] Desktop shortcut created with Hinata icon! You can also right-click it -> Pin to taskbar.
pause
