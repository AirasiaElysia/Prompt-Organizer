'use strict';

/* 页面本身不依赖 Node。这里只暴露桌面壳身份，供以后扩展，不改原页面行为。 */
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('PromptForgeDesktop', {
  platform: process.platform,
  isDesktopApp: true
});
