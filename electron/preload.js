const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  // Folder selection
  selectFolder: () => ipcRenderer.invoke('folder:select'),

  // Scan operations
  startScan: (folderPath) => ipcRenderer.invoke('scan:start', folderPath),
  cancelScan: () => ipcRenderer.invoke('scan:cancel'),

  // Repair operations
  startRepair: (sourcePath, destinationPath, profile) => 
    ipcRenderer.invoke('scan:repair', { sourcePath, destinationPath, profile }),
  
  onRepairProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('repair:progress', handler);
    return () => ipcRenderer.removeListener('repair:progress', handler);
  },

  // Progress listener
  onScanProgress: (callback) => {
    const handler = (_event, data) => callback(data);
    ipcRenderer.on('scan:progress', handler);
    return () => ipcRenderer.removeListener('scan:progress', handler);
  },

  // Platform info
  getPlatformInfo: () => ipcRenderer.invoke('platform:info'),

  // Reveal folder
  revealFolder: (folderPath) => ipcRenderer.invoke('folder:reveal', folderPath),

  // Temp folder cleanup
  cleanupTemp: () => ipcRenderer.invoke('temp:cleanup'),
});
