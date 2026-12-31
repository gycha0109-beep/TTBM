@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
 echo Node.js 24 is required. No software is installed automatically.
 pause
 exit /b 1
)
set TTBM_PORT=49382
powershell -NoProfile -Command "try { $r=Invoke-WebRequest http://127.0.0.1:49382/ -TimeoutSec 1; if($r.Content -notmatch 'TTBM') {throw 'Port occupied'} } catch { Start-Process -FilePath (Get-Command node).Source -ArgumentList @('src/server.mjs','--demo') -WorkingDirectory (Get-Location) -WindowStyle Hidden; Start-Sleep -Seconds 1 }; $chrome=Join-Path $env:LOCALAPPDATA 'Google\Chrome\Application\chrome.exe'; if(Test-Path $chrome){Start-Process -FilePath $chrome -ArgumentList '--app=http://127.0.0.1:49382/'}else{Start-Process 'http://127.0.0.1:49382/'}"
