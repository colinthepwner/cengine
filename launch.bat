@echo off
title cEngine Server
cd /d "%~dp0"
echo Starting cEngine...
node serve.js --open
if errorlevel 1 pause
