@echo off
chcp 65001 > nul
title Compilar Mono Charly para Android
cd /d C:\Proyectos\practicaPhaser
echo.
echo === 1/3 npm install (dependencias nuevas, como las fuentes) ===
call npm install
if errorlevel 1 ( echo. & echo ERROR en npm install & pause & exit /b 1 )
echo.
echo === 2/3 npm run build ===
call npm run build
if errorlevel 1 ( echo. & echo ERROR en npm run build & pause & exit /b 1 )
echo.
echo === 3/3 npx cap sync android ===
call npx cap sync android
if errorlevel 1 ( echo. & echo ERROR en cap sync & pause & exit /b 1 )
echo.
echo ===============================================
echo  LISTO: juego compilado y copiado a Android.
echo  Ahora en Android Studio: Build - Generate App Bundles or APKs - Generate APKs
echo ===============================================
pause
