@echo off
chcp 65001 >nul
title REMINISCENCIA — Lanzador 3D WebGL2 / Three.js
cd /d "%~dp0"

echo.
echo  ========================================================
echo    REMINISCENCIA  ^|  Three.js 3D CRT ^& VHS Studio
echo  ========================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
    echo  [ERROR] No se encontro Node.js en el sistema.
    echo  Descargalo desde https://nodejs.org e intenta de nuevo.
    echo.
    pause
    exit /b 1
)

if not exist "node_modules" (
    echo  [1/2] Instalando dependencias por primera vez...
    call npm install
    if errorlevel 1 (
        echo.
        echo  [ERROR] Fallo la instalacion de dependencias.
        pause
        exit /b 1
    )
    echo.
)

:: Comprobar si ya hay una instancia activa en el puerto 5173
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 5173); $c.Close(); exit 0 } catch { exit 1 }"
if %errorlevel% equ 0 (
    echo  Servidor ya activo en http://127.0.0.1:5173/
    echo  Abriendo en tu navegador...
    start "" "http://127.0.0.1:5173/"
    timeout /t 2 >nul
    exit /b 0
)

echo  Iniciando servidor local y abriendo en el navegador...
echo  URL: http://127.0.0.1:5173/
echo.
echo  (Manten esta ventana abierta mientras ves la escena.
echo   Cierrala o pulsa Ctrl+C cuando termines.)
echo.

call npx vite --host 127.0.0.1 --port 5173 --open

if errorlevel 1 (
    echo.
    echo  [ERROR] No se pudo iniciar el servidor Vite.
    pause
)
