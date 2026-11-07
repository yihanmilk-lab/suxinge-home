@echo off
setlocal
title Suxinge NestJS Backend 5190
cd /d "%~dp0"

echo ============================================
echo   Suxinge NestJS Backend
echo   API and static files: http://127.0.0.1:5190
echo   API keys stay in the backend process.
echo ============================================
echo.

if not exist ".env.local" (
  echo [Notice] .env.local was not found.
  echo          Copy .env.local.example to .env.local and configure keys.
  echo          Without keys, chat falls back to local templates.
  echo.
)

where node >nul 2>nul
if errorlevel 1 (
  echo [Error] Node.js was not found in PATH.
  echo.
  pause
  exit /b 1
)

rem Check the API port before starting NestJS.
set PORT=5190
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%PORT%" ^| findstr "LISTENING"') do (
  echo [Notice] Port %PORT% is already in use by PID %%p.
  echo          Stop the existing backend or change API_PORT.
  echo.
  pause
  exit /b 2
)

echo Starting NestJS backend. Keep this window open...
echo.

if exist ".env.database.local" (
  call npm run db:start
  if errorlevel 1 (
    echo [Error] Local database did not start. Review the output above.
    pause
    exit /b 3
  )
)

call npm run backend

echo.
echo ============================================
if errorlevel 1 (
  echo   Backend exited with an error. Review the output above.
) else (
  echo   Backend stopped.
)
echo   Press any key to close this window.
echo ============================================
pause >nul
endlocal
