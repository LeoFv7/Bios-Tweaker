const { contextBridge, ipcRenderer } = require('electron')
contextBridge.exposeInMainWorld('desktop', {
  windows: process.platform === 'win32',
  scan: () => ipcRenderer.invoke('scan'),
  save: (name, data) => ipcRenderer.invoke('save', name, data),
})
