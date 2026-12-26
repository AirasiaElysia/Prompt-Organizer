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
    width: 1360,
    height: 860,
    minWidth: 1100,
    minHeight: 700,
    backgroundColor: "#12141c",
    title: "ComfyUI 提示词管理器",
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

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
