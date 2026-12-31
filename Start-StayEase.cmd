@echo off
cd /d "%~dp0"
title StayEase Server - port 3001
set "PORT=3001"
echo StayEase: http://localhost:3001/
echo Keep this window open while using StayEase.
echo.
call npm start
echo.
echo StayEase has stopped.
pause
