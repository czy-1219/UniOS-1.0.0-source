@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 24 from https://nodejs.org then reopen this file.
  pause
  exit /b 1
)
call npm.cmd run personal -- --open-browser
if errorlevel 1 pause
