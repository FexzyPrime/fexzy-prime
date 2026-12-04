@echo off
title Fexzy Prime - Windows 11 Setup
cd /d "%~dp0"

echo ====================================================
echo   FEXZY PRIME - LOCAL WINDOWS 11 VOICE SETUP ($0)
echo ====================================================
echo.

python --version >nul 2>&1
if errorlevel 1 (
    echo [ERROR] Python is not installed yet.
    echo Please install Python 3.11 or 3.12 from https://www.python.org/downloads/
    echo IMPORTANT: Check the box "Add python.exe to PATH" during install.
    pause
    exit /b 1
)

if not exist ".venv" (
    echo Creating isolated Python environment (.venv)...
    python -m venv .venv
)

call .venv\Scripts\activate.bat

echo Upgrading pip...
python -m pip install --upgrade pip

echo Installing CPU-only PyTorch and Kyutai Pocket TTS (saves ~3GB vs GPU build)...
pip install pocket-tts --extra-index-url https://download.pytorch.org/whl/cpu

echo Installing Moonshine local STT and audio helpers...
pip install -r requirements.txt

if not exist ".env" (
    copy .env.example .env >nul
    echo.
    echo Created desktop\.env from template!
    echo NEXT: Open desktop\.env in Notepad and paste your Supabase Anon Key + Login Password.
)

echo.
echo ====================================================
echo   SETUP COMPLETE!
echo   Step 1: Fill in desktop\.env
echo   Step 2: Double-click record_voice.bat (20 sec voice clone)
echo   Step 3: Double-click start_prime.bat
echo ====================================================
pause