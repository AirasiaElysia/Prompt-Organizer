const { app, BrowserWindow, ipcMain, clipboard, shell, nativeTheme } = require("electron");
const fs = require("fs");
const path = require("path");

const dataRoot = path.join(__dirname, "..", "data");

function createWindow() {
  const win = new BrowserWindow({
    width: 1600,
    height: 980,
    minWidth: 1180,
    minHeight: 760,
    backgroundColor: "#F2F2F7",
    title: "提示词整理",
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  win.maximize();
  win.loadFile(path.join(__dirname, "..", "renderer", "index.html"));
}

app.whenReady().then(() => {
  ipcMain.handle("load-catalog", () => {
    const raw = fs.readFileSync(path.join(dataRoot, "catalog.json"), "utf8");
    return JSON.parse(raw);
  });

  ipcMain.handle("data-root", () => dataRoot);

  ipcMain.handle("copy-text", (_event, text) => {
    clipboard.writeText(String(text ?? ""));
    return true;
  });

  ipcMain.handle("set-theme", (_event, dark) => {
    nativeTheme.themeSource = dark ? "dark" : "light";
    BrowserWindow.getAllWindows().forEach((win) => {
      win.setBackgroundColor(dark ? "#000000" : "#F2F2F7");
    });
    return true;
  });

  ipcMain.handle("open-external", (_event, url) => {
    if (typeof url === "string" && /^https?:\/\//.test(url)) {
      return shell.openExternal(url);
    }
    return false;
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
