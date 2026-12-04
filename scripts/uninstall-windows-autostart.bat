@echo off
setlocal
set "LNK_PATH=%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\RoverPresence.lnk"

if exist "%LNK_PATH%" del /f /q "%LNK_PATH%"

powershell -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -Command ^
  "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*presence-agent.mjs*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"

echo.
echo [OK] Rover Presence autostart removed and background process stopped.
echo.
pause
