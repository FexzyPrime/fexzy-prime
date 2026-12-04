@echo off
title Fexzy Prime - Live Voice Node
cd /d "%~dp0"
call .venv\Scripts\activate.bat
python prime_voice.py
pause