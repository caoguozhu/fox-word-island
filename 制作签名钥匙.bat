@echo off
title Danci Shubao - signing key
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\make_key.ps1"
pause
