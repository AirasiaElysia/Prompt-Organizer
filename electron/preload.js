const { contextBridge, ipcRenderer } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");

contextBridge.exposeInMainWorld("desktop", {
  loadCatalog: () => ipcRenderer.invoke("load-catalog"),
  dataRoot: () => ipcRenderer.invoke("data-root"),
  copyText: (text) => ipcRenderer.invoke("copy-text", text),
  openExternal: (url) => ipcRenderer.invoke("open-external", url),
  setTheme: (dark) => ipcRenderer.invoke("set-theme", dark),
  fileUrl: (root, relative) => pathToFileURL(path.join(root, relative)).href,
});
