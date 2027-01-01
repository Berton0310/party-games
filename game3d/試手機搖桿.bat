@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto nonode
if not exist node_modules\pinyin-pro call npm install
if errorlevel 1 goto fail
call npm start
pause
exit /b
:nonode
echo 這台電腦還沒有 Node.js，先到 https://nodejs.org 安裝，再點一次這個檔案
pause
exit /b
:fail
echo 下載需要的套件失敗，檢查網路後再點一次
pause
