@echo off
setlocal
cd /d "%~dp0"
python build_windows.py %*
exit /b %errorlevel%
