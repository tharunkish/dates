@echo off
cd /d "%~dp0"

:: Start Vite preview server in background if port 4173 is not already listening
netstat -ano | findstr ":4173 " | findstr "LISTENING" >nul
if errorlevel 1 (
  start "" /min cmd /c "npm run preview -- --port 4173"
  timeout /t 2 /nobreak >nul
)

:: Open in default browser
start "" "http://localhost:4173"
