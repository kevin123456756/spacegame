@echo off
chcp 65001 >nul
title ESTACION KHIONE-7 - Instalador y Lanzador
color 0B

echo.
echo  ============================================
echo    ESTACION KHIONE-7  ::  Walking Simulator
echo  ============================================
echo.

rem -- Comprobar Node.js --
where node >nul 2>nul
if errorlevel 1 (
    color 0C
    echo  [ERROR] Node.js no esta instalado.
    echo  Descargalo desde: https://nodejs.org
    echo.
    pause
    exit /b 1
)
for /f "delims=" %%v in ('node --version') do echo  [OK] Node.js detectado: %%v

rem -- Instalar dependencias si faltan --
if not exist node_modules (
    echo.
    echo  Instalando dependencias ^(three + vite^), esto puede tardar un minuto...
    call npm install
    if errorlevel 1 (
        color 0C
        echo  [ERROR] Fallo la instalacion. Revisa tu conexion e intenta de nuevo.
        pause
        exit /b 1
    )
    echo  [OK] Dependencias instaladas.
) else (
    echo  [OK] Dependencias ya instaladas.
)

rem -- Abrir navegador cuando el servidor este listo --
echo.
echo  Iniciando servidor... se abrira http://localhost:5173
start "" cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:5173"

rem -- Lanzar servidor de desarrollo (Ctrl+C para detener) --
call npm run dev

echo.
echo  Servidor detenido.
pause
