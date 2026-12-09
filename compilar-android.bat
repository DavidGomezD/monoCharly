@echo off
chcp 65001 > nul
title Compilar Mono Charly para Android
cd /d C:\Proyectos\practicaPhaser
echo.
echo === 1/2 npm run build ===
call npm run build
if errorlevel 1 ( echo. & echo ERROR en npm run build & pause & exit /b 1 )
echo.
echo === 2/2 npx cap sync android ===
call npx cap sync android
if errorlevel 1 ( echo. & echo ERROR en cap sync & pause & exit /b 1 )
echo.
echo ===============================================
echo  LISTO: juego compilado y copiado a Android
echo ===============================================
pause
