@echo off
rem ECar Stations - start everything with one double-click (or: start.bat --help)
cd /d "%~dp0"
title ECar Stations

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js is needed to run the launcher: https://nodejs.org  ^(version 20.19 or newer^)
  echo.
  pause
  exit /b 1
)

node scripts\dev.mjs %*
if errorlevel 1 (
  echo.
  echo The launcher stopped with an error - read the message above.
  pause
)
