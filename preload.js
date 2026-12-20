const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('monitor', {
  getStats: () => ipcRenderer.invoke('get-stats')
});
