$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
Write-Host '[Prompt Forge] 正在安装依赖...'
npm install
Write-Host '[Prompt Forge] 正在打包 Windows 安装包和便携版...'
npm run dist:win
Write-Host ''
Write-Host '完成。产物在 dist 目录：'
Write-Host '  PromptForge-1.0.0-setup.exe'
Write-Host '  PromptForge-1.0.0-portable.exe'
