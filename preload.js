const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('monitor', Object.freeze({
  getStats: () => ipcRenderer.invoke('get-stats')
}));
