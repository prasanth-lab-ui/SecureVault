import { StorageInfo } from '../types';

declare global {
  interface Window {
    electronAPI?: {
      isDesktop: boolean;
      minimizeWindow: () => Promise<void>;
      maximizeWindow: () => Promise<void>;
      closeWindow: () => Promise<void>;
      isMaximized: () => Promise<boolean>;
      getStorageInfo: () => Promise<StorageInfo>;
      readVault: () => Promise<string | null>;
      writeVault: (ciphertext: string) => Promise<StorageInfo>;
      setVaultPath: (newDirectory: string, moveExisting?: boolean) => Promise<StorageInfo>;
      resetDefaultPath: (moveExisting?: boolean) => Promise<StorageInfo>;
      deleteVault: () => Promise<boolean>;
      selectFolder: () => Promise<string | null>;
      selectBackupFile: () => Promise<{ filePath: string; fileName: string; content: string } | null>;
      saveBackupFile: (content: string, suggestedName?: string) => Promise<{ filePath: string; fileName: string } | null>;
      saveEmergencyKit: (content: string) => Promise<{ filePath: string; fileName: string } | null>;
      revealInExplorer: () => Promise<boolean>;
    };
  }
}

export function isDesktopApp(): boolean {
  return typeof window !== 'undefined' && !!window.electronAPI && !!window.electronAPI.isDesktop;
}

/**
 * Loads the encrypted vault ciphertext from disk (in Desktop mode) or localStorage (in Web mode).
 */
export async function loadVaultCiphertext(): Promise<string | null> {
  if (isDesktopApp() && window.electronAPI) {
    try {
      const data = await window.electronAPI.readVault();
      if (data) return data;
    } catch (err) {
      console.error('Error reading desktop vault:', err);
    }
  }
  return localStorage.getItem('vault.enc');
}

/**
 * Saves the encrypted vault ciphertext to disk (in Desktop mode) and localStorage.
 */
export async function saveVaultCiphertext(ciphertext: string): Promise<StorageInfo | null> {
  // Always update localStorage as immediate fallback
  localStorage.setItem('vault.enc', ciphertext);

  if (isDesktopApp() && window.electronAPI) {
    try {
      return await window.electronAPI.writeVault(ciphertext);
    } catch (err) {
      console.error('Error writing desktop vault:', err);
    }
  }
  return null;
}

/**
 * Retrieves current storage details (file path, file size, status).
 */
export async function getStorageDetails(): Promise<StorageInfo> {
  if (isDesktopApp() && window.electronAPI) {
    try {
      return await window.electronAPI.getStorageInfo();
    } catch (err) {
      console.error('Error fetching desktop storage info:', err);
    }
  }

  const raw = localStorage.getItem('vault.enc');
  return {
    vaultPath: 'Browser Local Storage (Isolated Browser Cache)',
    exists: !!raw,
    sizeBytes: raw ? raw.length : 0,
    lastModified: null,
    isDefault: true,
    defaultPath: 'Browser Local Storage',
    isDesktop: false,
  };
}

/**
 * Changes the vault storage folder path (Desktop only).
 */
export async function changeVaultFolder(newDir: string, moveExisting = true): Promise<StorageInfo> {
  if (isDesktopApp() && window.electronAPI) {
    return await window.electronAPI.setVaultPath(newDir, moveExisting);
  }
  throw new Error('Custom filesystem path is only available in the Desktop Application.');
}

/**
 * Resets storage location to default OS AppData folder.
 */
export async function resetVaultFolder(moveExisting = true): Promise<StorageInfo> {
  if (isDesktopApp() && window.electronAPI) {
    return await window.electronAPI.resetDefaultPath(moveExisting);
  }
  throw new Error('Default OS AppData is only available in the Desktop Application.');
}

/**
 * Wipes the active vault and configuration to allow a fresh setup.
 */
export async function deleteVaultToFresh(): Promise<boolean> {
  localStorage.removeItem('vault.enc');
  localStorage.removeItem('vault.keyToken');
  if (isDesktopApp() && window.electronAPI) {
    try {
      await window.electronAPI.deleteVault();
      return true;
    } catch (err) {
      console.error('Error deleting desktop vault:', err);
    }
  }
  return true;
}

/**
 * Native folder picker.
 */
export async function openFolderPicker(): Promise<string | null> {
  if (isDesktopApp() && window.electronAPI) {
    return await window.electronAPI.selectFolder();
  }
  return null;
}

/**
 * Native file open dialog for backups.
 */
export async function openBackupFileDialog(): Promise<{ filePath: string; fileName: string; content: string } | null> {
  if (isDesktopApp() && window.electronAPI) {
    return await window.electronAPI.selectBackupFile();
  }
  return null;
}

/**
 * Native file save dialog for backups.
 */
export async function saveBackupFileDialog(content: string, suggestedName?: string): Promise<{ filePath: string; fileName: string } | null> {
  if (isDesktopApp() && window.electronAPI) {
    return await window.electronAPI.saveBackupFile(content, suggestedName);
  }
  return null;
}

/**
 * Native save dialog for Emergency Recovery Kit.
 */
export async function saveEmergencyKitDialog(content: string): Promise<{ filePath: string; fileName: string } | null> {
  if (isDesktopApp() && window.electronAPI) {
    return await window.electronAPI.saveEmergencyKit(content);
  }
  return null;
}

/**
 * Reveals active vault folder in File Explorer / Finder.
 */
export async function revealStorageInExplorer(): Promise<boolean> {
  if (isDesktopApp() && window.electronAPI) {
    return await window.electronAPI.revealInExplorer();
  }
  return false;
}

/**
 * Window Controls
 */
export async function minimizeDesktopWindow(): Promise<void> {
  if (isDesktopApp() && window.electronAPI) {
    await window.electronAPI.minimizeWindow();
  }
}

export async function maximizeDesktopWindow(): Promise<void> {
  if (isDesktopApp() && window.electronAPI) {
    await window.electronAPI.maximizeWindow();
  }
}

export async function closeDesktopWindow(): Promise<void> {
  if (isDesktopApp() && window.electronAPI) {
    await window.electronAPI.closeWindow();
  }
}
