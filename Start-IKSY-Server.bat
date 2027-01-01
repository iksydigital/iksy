@echo off
title IKSY Digital - Local JSON Server
cd /d "%~dp0"
echo Starting IKSY Digital with live JSON file storage...
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0server.ps1"
pause
