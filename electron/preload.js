'use strict';

/* 页面本身不依赖 Node。这里只暴露桌面壳身份，供以后扩展，不改原页面行为。 */
const { contextBridge } = require('electron');

function desktopVersion() {
  const hit = process.argv.find((arg) => String(arg).startsWith('--prompt-forge-version='));
  return hit ? String(hit).slice('--prompt-forge-version='.length) : '';
}

contextBridge.exposeInMainWorld('PromptForgeDesktop', {
  platform: process.platform,
  isDesktopApp: true,
  version: desktopVersion()
});
