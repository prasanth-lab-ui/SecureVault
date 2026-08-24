const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;

// Get default vault location in user's OS AppData
function getDefaultVaultDir() {
  const defaultDir = path.join(app.getPath('userData'), 'vault_data');
  if (!fs.existsSync(defaultDir)) {
    fs.mkdirSync(defaultDir, { recursive: true });
  }
  return defaultDir;
}

function getConfigFile() {
  return path.join(app.getPath('userData'), 'config.json');
}

function getActiveVaultPath() {
  try {
    const configFile = getConfigFile();
    if (fs.existsSync(configFile)) {
      const config = JSON.parse(fs.readFileSync(configFile, 'utf8'));
      if (config && config.vaultPath && typeof config.vaultPath === 'string') {
        return config.vaultPath;
      }
    }
  } catch (err) {
    console.error('Error reading config.json:', err);
  }
  return path.join(getDefaultVaultDir(), 'vault.enc');
}

function setActiveVaultPath(newPath) {
  const configFile = getConfigFile();
  const config = {
    vaultPath: newPath,
    updatedAt: new Date().toISOString()
  };
  fs.writeFileSync(configFile, JSON.stringify(config, null, 2), 'utf8');
}

function getStorageInfo() {
  const currentPath = getActiveVaultPath();
  const defaultPath = path.join(getDefaultVaultDir(), 'vault.enc');
  const exists = fs.existsSync(currentPath);
  let sizeBytes = 0;
  let lastModified = null;

  if (exists) {
    try {
      const stats = fs.statSync(currentPath);
      sizeBytes = stats.size;
      lastModified = stats.mtime.toISOString();
    } catch (e) {
      console.error('Error getting vault stats:', e);
    }
  }

  return {
    vaultPath: currentPath,
    exists,
    sizeBytes,
    lastModified,
    isDefault: path.normalize(currentPath) === path.normalize(defaultPath),
    defaultPath,
    isDesktop: true
  };
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    frame: false, // Frameless for custom desktop titlebar
    titleBarStyle: 'hidden',
    backgroundColor: '#090b0e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: false,
    },
    icon: path.join(__dirname, '../assets/icon.png'),
    show: false,
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  const devServerUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:3000';
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

  if (isDev && !process.env.TEST_PROD) {
    mainWindow.loadURL(devServerUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// -----------------------------------------------------------------------------
// IPC Handlers: Window Controls
// -----------------------------------------------------------------------------
ipcMain.handle('window:minimize', () => {
  if (mainWindow) mainWindow.minimize();
});

ipcMain.handle('window:maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow.maximize();
    }
  }
});

ipcMain.handle('window:close', () => {
  if (mainWindow) mainWindow.close();
});

ipcMain.handle('window:isMaximized', () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});

// -----------------------------------------------------------------------------
// IPC Handlers: Vault Storage & File Operations
// -----------------------------------------------------------------------------
ipcMain.handle('storage:getInfo', async () => {
  return getStorageInfo();
});

ipcMain.handle('storage:readVault', async () => {
  const currentPath = getActiveVaultPath();
  if (fs.existsSync(currentPath)) {
    return fs.readFileSync(currentPath, 'utf8');
  }
  return null;
});

ipcMain.handle('storage:writeVault', async (_event, ciphertext) => {
  const currentPath = getActiveVaultPath();
  const dir = path.dirname(currentPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Safe atomic write via temporary file
  const tmpPath = `${currentPath}.tmp`;
  fs.writeFileSync(tmpPath, ciphertext, 'utf8');
  fs.renameSync(tmpPath, currentPath);

  return getStorageInfo();
});

ipcMain.handle('storage:setVaultPath', async (_event, newDirectory, moveExisting = true) => {
  if (!newDirectory || typeof newDirectory !== 'string') {
    throw new Error('Invalid directory path');
  }

  if (!fs.existsSync(newDirectory)) {
    fs.mkdirSync(newDirectory, { recursive: true });
  }

  const oldPath = getActiveVaultPath();
  const newPath = path.join(newDirectory, 'vault.enc');

  // If old vault exists and user wishes to migrate
  if (moveExisting && fs.existsSync(oldPath) && oldPath !== newPath) {
    const data = fs.readFileSync(oldPath, 'utf8');
    fs.writeFileSync(newPath, data, 'utf8');
  }

  setActiveVaultPath(newPath);
  return getStorageInfo();
});

ipcMain.handle('storage:resetDefaultPath', async (_event, moveExisting = true) => {
  const defaultDir = getDefaultVaultDir();
  const defaultPath = path.join(defaultDir, 'vault.enc');
  const oldPath = getActiveVaultPath();

  if (moveExisting && fs.existsSync(oldPath) && oldPath !== defaultPath) {
    const data = fs.readFileSync(oldPath, 'utf8');
    fs.writeFileSync(defaultPath, data, 'utf8');
  }

  setActiveVaultPath(defaultPath);
  return getStorageInfo();
});

ipcMain.handle('storage:deleteVault', async () => {
  const currentPath = getActiveVaultPath();
  if (fs.existsSync(currentPath)) {
    fs.unlinkSync(currentPath);
  }
  const defaultPath = path.join(getDefaultVaultDir(), 'vault.enc');
  if (fs.existsSync(defaultPath)) {
    fs.unlinkSync(defaultPath);
  }
  const configFile = getConfigFile();
  if (fs.existsSync(configFile)) {
    fs.unlinkSync(configFile);
  }
  return true;
});

// -----------------------------------------------------------------------------
// IPC Handlers: Native Dialogs & Shell
// -----------------------------------------------------------------------------
ipcMain.handle('dialog:selectFolder', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Select SecureVault Storage Folder',
    properties: ['openDirectory', 'createDirectory'],
    buttonLabel: 'Select Storage Folder',
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return result.filePaths[0];
  }
  return null;
});

ipcMain.handle('dialog:selectBackupFile', async () => {
  if (!mainWindow) return null;
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'Open Encrypted SecureVault Backup',
    filters: [
      { name: 'SecureVault Backup (.svault, .json)', extensions: ['svault', 'json'] },
      { name: 'All Files', extensions: ['*'] }
    ],
    properties: ['openFile'],
  });

  if (!result.canceled && result.filePaths.length > 0) {
    const filePath = result.filePaths[0];
    const content = fs.readFileSync(filePath, 'utf8');
    const fileName = path.basename(filePath);
    return { filePath, fileName, content };
  }
  return null;
});

ipcMain.handle('dialog:saveBackupFile', async (_event, content, suggestedName) => {
  if (!mainWindow) return null;
  const defaultFileName = suggestedName || `securevault-backup-${new Date().toISOString().split('T')[0]}.svault`;
  
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save Encrypted SecureVault Backup',
    defaultPath: path.join(app.getPath('documents'), defaultFileName),
    filters: [
      { name: 'SecureVault Encrypted Package (*.svault)', extensions: ['svault'] },
      { name: 'JSON Backup (*.json)', extensions: ['json'] }
    ],
  });

  if (!result.canceled && result.filePath) {
    fs.writeFileSync(result.filePath, content, 'utf8');
    return { filePath: result.filePath, fileName: path.basename(result.filePath) };
  }
  return null;
});

ipcMain.handle('dialog:saveEmergencyKit', async (_event, content) => {
  if (!mainWindow) return null;
  const defaultFileName = `SecureVault-Emergency-Kit-${new Date().toISOString().split('T')[0]}.txt`;
  
  const result = await dialog.showSaveDialog(mainWindow, {
    title: 'Save SecureVault Emergency Kit',
    defaultPath: path.join(app.getPath('documents'), defaultFileName),
    filters: [
      { name: 'Text Document (*.txt)', extensions: ['txt'] },
      { name: 'All Files', extensions: ['*'] }
    ],
  });

  if (!result.canceled && result.filePath) {
    fs.writeFileSync(result.filePath, content, 'utf8');
    return { filePath: result.filePath, fileName: path.basename(result.filePath) };
  }
  return null;
});

ipcMain.handle('shell:revealInExplorer', async () => {
  const currentPath = getActiveVaultPath();
  if (fs.existsSync(currentPath)) {
    shell.showItemInFolder(currentPath);
    return true;
  } else {
    const dir = path.dirname(currentPath);
    if (fs.existsSync(dir)) {
      shell.openPath(dir);
      return true;
    }
  }
  return false;
});
