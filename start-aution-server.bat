@echo off
title MBCC Auction Local Server
color 0a

echo.
echo ========================================================
echo   Maheshpur Bajrang Cricket Club - Auction Server
echo ========================================================
echo.

REM Navigate to the directory where this batch file is located
cd /d "%~dp0"

REM Check if Python is available
python --version >nul 2>&1
if %errorlevel% neq 0 (
    echo ERROR: Python is not installed or not in your PATH.
    echo Please install Python from https://www.python.org/downloads/
    echo.
    pause
    exit /b 1
)

echo Starting local server on http://localhost:8000
echo Press CTRL+C in this window to stop the server.
echo.
echo Opening your browser automatically...
start "" "http://localhost:8000"

REM Start the Python HTTP server on port 8000
python -m http.server 8000

REM When server stops, show message
echo.
echo Server stopped.
pause