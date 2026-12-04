@echo off
title Fexzy Prime - Record Voice Clone
cd /d "%~dp0"
call .venv\Scripts\activate.bat
python record_voice.py
pause