const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isDesktop: true,

  // Window Controls
  minimizeWindow: () => ipcRenderer.invoke('window:minimize'),
  maximizeWindow: () => ipcRenderer.invoke('window:maximize'),
  closeWindow: () => ipcRenderer.invoke('window:close'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),

  // Storage & Vault operations
  getStorageInfo: () => ipcRenderer.invoke('storage:getInfo'),
  readVault: () => ipcRenderer.invoke('storage:readVault'),
  writeVault: (ciphertext) => ipcRenderer.invoke('storage:writeVault', ciphertext),
  setVaultPath: (newDirectory, moveExisting) => ipcRenderer.invoke('storage:setVaultPath', newDirectory, moveExisting),
  resetDefaultPath: (moveExisting) => ipcRenderer.invoke('storage:resetDefaultPath', moveExisting),
  deleteVault: () => ipcRenderer.invoke('storage:deleteVault'),

  // Native Dialogs
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),
  selectBackupFile: () => ipcRenderer.invoke('dialog:selectBackupFile'),
  saveBackupFile: (content, suggestedName) => ipcRenderer.invoke('dialog:saveBackupFile', content, suggestedName),
  saveEmergencyKit: (content) => ipcRenderer.invoke('dialog:saveEmergencyKit', content),

  // Shell operations
  revealInExplorer: () => ipcRenderer.invoke('shell:revealInExplorer'),
});
