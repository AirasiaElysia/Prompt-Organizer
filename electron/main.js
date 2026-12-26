'use strict';

const { app, BrowserWindow, Menu, shell, dialog, session } = require('electron');
const path = require('path');
const { startComfyProxy } = require('./comfy-proxy');

const APP_VERSION = app.getVersion();
const APP_TITLE = 'Prompt Forge ' + APP_VERSION + ' · 动漫提示词生成器';
const isDev = !app.isPackaged;

let mainWindow = null;
let proxyHandle = null;

function iconPath() {
  if (process.platform === 'win32') {
    return path.join(__dirname, '..', 'assets', 'icon.ico');
  }
  return path.join(__dirname, '..', 'assets', 'icon.png');
}

function pagePath() {
  return path.join(__dirname, '..', 'app', 'index.html');
}

function isExternalUrl(url) {
  return /^(https?:|mailto:)/i.test(url);
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1100,
    minHeight: 720,
    title: APP_TITLE,
    icon: iconPath(),
    backgroundColor: '#0b0c10',
    autoHideMenuBar: false,
    show: false,
    webPreferences: {
      additionalArguments: ['--prompt-forge-version=' + APP_VERSION],
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      // 原页面会直连本机 ComfyUI、翻译接口和模型接口；桌面壳关掉浏览器同源限制，功能与原页面一致。
      webSecurity: false
    }
  });

  mainWindow.setMenuBarVisibility(true);

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  mainWindow.on('page-title-updated', (event) => {
    event.preventDefault();
    mainWindow.setTitle(APP_TITLE);
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternalUrl(url)) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith('file://')) return;
    event.preventDefault();
    if (isExternalUrl(url)) shell.openExternal(url);
  });

  mainWindow.loadFile(pagePath());

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function buildMenu() {
  const template = [
    {
      label: '文件',
      submenu: [
        {
          label: '重新载入',
          accelerator: 'CmdOrCtrl+R',
          click: () => { if (mainWindow) mainWindow.reload(); }
        },
        { type: 'separator' },
        {
          label: '退出',
          accelerator: process.platform === 'darwin' ? 'Cmd+Q' : 'Alt+F4',
          click: () => app.quit()
        }
      ]
    },
    {
      label: '编辑',
      submenu: [
        { label: '撤销', role: 'undo' },
        { label: '重做', role: 'redo' },
        { type: 'separator' },
        { label: '剪切', role: 'cut' },
        { label: '复制', role: 'copy' },
        { label: '粘贴', role: 'paste' },
        { label: '全选', role: 'selectAll' }
      ]
    },
    {
      label: '查看',
      submenu: [
        { label: '实际大小', role: 'resetZoom' },
        { label: '放大', role: 'zoomIn' },
        { label: '缩小', role: 'zoomOut' },
        { type: 'separator' },
        { label: '全屏', role: 'togglefullscreen' },
        ...(isDev
          ? [{ type: 'separator' }, { label: '开发者工具', role: 'toggleDevTools' }]
          : [])
      ]
    },
    {
      label: '窗口',
      submenu: [
        { label: '最小化', role: 'minimize' },
        { label: '关闭', role: 'close' }
      ]
    },
    {
      label: '帮助',
      submenu: [
        {
          label: '关于 Prompt Forge',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: '关于 Prompt Forge',
              message: 'Prompt Forge ' + APP_VERSION,
              detail:
                '动漫提示词生成器 · Windows 桌面版。\n版本 ' + APP_VERSION + '\n\n' +
                '勾选左侧标签后，右侧会实时生成提示词。\n\n' +
                '本机 ComfyUI 生图默认地址为 http://127.0.0.1:8188，应用会同时提供 8199 代理。',
              buttons: ['确定']
            });
          }
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(async () => {
    if (process.platform === 'win32') {
      app.setAppUserModelId('com.promptforge.desktop');
    }

    session.defaultSession.on('will-download', (_event, item) => {
      item.setSaveDialogOptions({
        title: '保存文件',
        defaultPath: item.getFilename()
      });
    });

    proxyHandle = await startComfyProxy();

    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (proxyHandle && proxyHandle.server) {
      try { proxyHandle.server.close(); } catch (e) { /* ignore */ }
    }
    if (process.platform !== 'darwin') app.quit();
  });
}
