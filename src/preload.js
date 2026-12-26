const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("promptApi", {
  load: () => ipcRenderer.invoke("store:load"),
  save: (data) => ipcRenderer.invoke("store:save", data),
  newId: () => ipcRenderer.invoke("store:newId"),
  pickImage: () => ipcRenderer.invoke("image:pick"),
  attachImage: (promptId, sourcePath) => ipcRenderer.invoke("image:attach", promptId, sourcePath),
  removeImage: (imageName) => ipcRenderer.invoke("image:remove", imageName),
  copyText: (text) => ipcRenderer.invoke("clipboard:write", text),
  exportData: (payload) => ipcRenderer.invoke("data:export", payload),
  importData: () => ipcRenderer.invoke("data:import"),
  extras: () => ipcRenderer.invoke("library:extras"),
  loadSaves: () => ipcRenderer.invoke("saves:load"),
  saveSaves: (list) => ipcRenderer.invoke("saves:save", list),
  pickMetaImage: () => ipcRenderer.invoke("image:meta"),
  request: (payload) => ipcRenderer.invoke("net:request", payload),
});
