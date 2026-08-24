export interface VaultEntry {
  id: string;
  title: string;
  username: string;
  password: string;
  url?: string;
  notes?: string;
  category: string;
  tags: string[];
  favorite?: boolean;
  trashed?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface VaultData {
  version: number;
  createdAt: string;
  updatedAt?: string;
  keyTokenFingerprint?: string;
  keyTokenSalt?: string;
  entries: VaultEntry[];
  customCategories?: { id: string; label: string }[];
}

// Built-in filter/category types
export type BuiltinCategory = 'all' | 'favorites' | 'login' | 'secure_note' | 'cloud' | 'api' | 'database' | 'crypto';

// Selected view can be a built-in category, 'trash' (separate section), or a custom category id
export type VaultCategory = BuiltinCategory | 'trash' | (string & {});

export type DesktopTheme = 'dark' | 'light' | 'system';

export interface KeyTokenInfo {
  token: string; // Formatted SVT-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
  mnemonic: string[]; // 12-word seed phrase
  tokenFingerprint: string; // SHA-256 hash preview (first 16 chars)
  createdAt: string;
}

export interface StorageInfo {
  vaultPath: string;
  exists: boolean;
  sizeBytes: number;
  lastModified: string | null;
  isDefault: boolean;
  defaultPath: string;
  isDesktop: boolean;
}

export interface BackupPackage {
  magic: 'SECUREVAULT_BACKUP_V2';
  version: number;
  app: string;
  exportedAt: string;
  entryCount: number;
  tokenFingerprint: string;
  salt: string;
  iv: string;
  ciphertext: string;
  signature: string;
}
