@echo off
setlocal
set "SCRIPT_DIR=%~dp0"
set "VBS_PATH=%SCRIPT_DIR%start-presence-hidden.vbs"
set "STARTUP_DIR=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup"
set "LNK_PATH=%STARTUP_DIR%\RoverPresence.lnk"

powershell -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command ^
  "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('%LNK_PATH%');" ^
  "$s.TargetPath='wscript.exe';" ^
  "$s.Arguments='\"%VBS_PATH%\"';" ^
  "$s.WorkingDirectory='%SCRIPT_DIR%..';" ^
  "$s.Description='Rover Live Desktop Presence';" ^
  "$s.Save()"

wscript.exe "%VBS_PATH%"

echo.
echo [OK] Rover Presence autostart installed and started in background!
echo Shortcut: %LNK_PATH%
echo.
pause
