const { app, BrowserWindow, ipcMain, dialog, clipboard, protocol, net } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");
const { createStore } = require("./store");

protocol.registerSchemesAsPrivileged([
  {
    scheme: "promptimg",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true,
    },
  },
]);

let mainWindow;
let store;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1180,
    minHeight: 740,
    backgroundColor: "#0b0c10",
    title: "Prompt Forge · 提示词管理器",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "..", "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
}

app.whenReady().then(() => {
  store = createStore(app.getPath("userData"));

  protocol.handle("promptimg", (request) => {
    const url = new URL(request.url);
    const name = decodeURIComponent(url.pathname.replace(/^\//, ""));
    const file = store.resolveImage(name);
    if (!file) return new Response("Not found", { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });

  ipcMain.handle("store:load", () => store.load());
  ipcMain.handle("store:save", (_event, data) => store.save(data));
  ipcMain.handle("store:newId", () => store.newId());
  ipcMain.handle("image:attach", (_event, promptId, sourcePath) => store.attachImage(promptId, sourcePath));
  ipcMain.handle("image:remove", (_event, imageName) => store.removeImage(imageName));
  ipcMain.handle("image:pick", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "选择预览图片",
      properties: ["openFile"],
      filters: [{ name: "图片", extensions: ["png", "jpg", "jpeg", "webp", "gif", "bmp"] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return result.filePaths[0];
  });
  ipcMain.handle("clipboard:write", (_event, text) => {
    clipboard.writeText(String(text ?? ""));
    return true;
  });
  ipcMain.handle("data:export", async (_event, payload) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: "导出提示词库",
      defaultPath: "prompt-library.json",
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (result.canceled || !result.filePath) return false;
    return store.exportData(result.filePath, payload);
  });
  ipcMain.handle("data:import", async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: "导入提示词库",
      properties: ["openFile"],
      filters: [{ name: "JSON", extensions: ["json"] }],
    });
    if (result.canceled || !result.filePaths[0]) return null;
    return store.importData(result.filePaths[0]);
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
