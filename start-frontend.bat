@echo off
setlocal
title 素心阁前端 5200
cd /d "%~dp0"

echo ============================================
echo   素心阁 前端开发服务 (Vite)
echo   页面地址 http://127.0.0.1:5200
echo   /api 已代理到网关 5190
echo ============================================
echo.
echo 提示: 请先双击另一个窗口 start-gateway.bat
echo       否则对话会降级到本地回复
echo.

rem 端口占用预检
set PORT=5200
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%PORT%" ^| findstr "LISTENING"') do (
  echo [提示] 端口 %PORT% 已被占用, PID=%%p
  echo        很可能已有一个前端窗口在运行, 直接用那个窗口
  echo        要重启请先关掉旧窗口
  echo.
  pause
  exit /b 2
)

echo 正在启动, 请保持本窗口开启 ......
echo.

call npm run dev

echo.
echo ============================================
if errorlevel 1 (
  echo   前端异常退出, 请看上方报错提示
) else (
  echo   前端正常退出
)
echo   按任意键关闭窗口
echo ============================================
pause >nul
endlocal
