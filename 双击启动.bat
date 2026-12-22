@echo off
title Fox Word Island
if not exist "%~dp0web\index.html" (
  echo [ERROR] web\index.html is missing. Keep this file inside the project folder.
  echo Please take a screenshot of this window and send it to the AI.
  pause
  exit /b 1
)
set "PAGE=%~dp0web\index.html"
set "URL=file:///%PAGE:\=/%"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
echo Starting ...
if exist "%EDGE%" (
  start "" "%EDGE%" --app="%URL%"
  exit /b 0
)
if exist "%CHROME%" (
  start "" "%CHROME%" --app="%URL%"
  exit /b 0
)
echo Edge / Chrome not found, opening with the default browser.
start "" "%PAGE%"
timeout /t 5 >nul
exit /b 0
