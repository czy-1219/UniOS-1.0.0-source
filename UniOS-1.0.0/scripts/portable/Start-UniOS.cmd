@echo off
setlocal
cd /d "%~dp0"
if not exist "%~dp0runtime\node.exe" (
  echo Please extract the entire UniOS ZIP before starting.
  pause
  exit /b 1
)
"%~dp0runtime\node.exe" "%~dp0launch.mjs" %*
if errorlevel 1 (
  pause
  exit /b 1
)
