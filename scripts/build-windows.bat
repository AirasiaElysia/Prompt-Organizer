@echo off
setlocal
cd /d "%~dp0\.."
echo [Prompt Forge] 正在安装依赖...
call npm install
if errorlevel 1 goto :fail
echo [Prompt Forge] 正在打包 Windows 安装包和便携版...
call npm run dist:win
if errorlevel 1 goto :fail
echo.
echo 完成。产物在 dist 目录：
echo   PromptForge-1.2.0-setup.exe
echo   PromptForge-1.2.0-portable.exe
goto :eof
:fail
echo 打包失败。
exit /b 1
