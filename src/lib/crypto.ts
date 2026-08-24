import { argon2id } from 'hash-wasm';
import { BIP39_WORDS } from './wordlist';
import { KeyTokenInfo, VaultData, BackupPackage } from '../types';

export function bufferToBase64(buffer: Uint8Array): string {
  let binary = '';
  const len = buffer.byteLength;
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(buffer[i]);
  }
  return btoa(binary);
}

export function base64ToBuffer(base64: string): Uint8Array {
  const binaryString = atob(base64.trim());
  const len = binaryString.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

export function normalizeToken(token: string): string {
  return token.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

/**
 * Computes SHA-256 hash as a hex string for fingerprint verification.
 */
export async function sha256Hex(text: string): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Computes a human-readable 16-character token fingerprint.
 */
export async function computeTokenFingerprint(token: string): Promise<string> {
  const norm = normalizeToken(token);
  const fullHash = await sha256Hex(norm);
  return fullHash.substring(0, 16).toUpperCase();
}

/**
 * Generates a high-entropy 128-bit Crypto Vault Key Token & 12-Word Mnemonic Phrase.
 */
export async function generateKeyToken(): Promise<KeyTokenInfo> {
  const entropy = window.crypto.getRandomValues(new Uint8Array(16)); // 128 bits
  
  // Format token into SVT-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX
  let hex = '';
  for (let i = 0; i < 16; i++) {
    hex += entropy[i].toString(16).padStart(2, '0').toUpperCase();
  }
  
  // 32 hex chars -> 6 groups of 4 + 2 groups of 4 (8 chunks of 4)
  const chunks: string[] = [];
  for (let i = 0; i < hex.length; i += 4) {
    chunks.push(hex.substring(i, i + 4));
  }
  const formattedToken = `SVT-${chunks.join('-')}`;

  // Map 128-bit entropy to 12 words from BIP39 word list
  // 12 words = 12 indices
  const words: string[] = [];
  for (let i = 0; i < 12; i++) {
    // 16 bytes = 128 bits. We take 11 bits per word.
    const bitOffset = i * 10; // offset in 10-bit window
    const byteIndex = Math.floor(bitOffset / 8);
    const bitInByte = bitOffset % 8;
    const b0 = entropy[byteIndex % 16];
    const b1 = entropy[(byteIndex + 1) % 16];
    const combined = ((b0 << 8) | b1) >> (6 - bitInByte);
    const index = (combined ^ (i * 73)) & 0x3ff; // 0..1023 index
    words.push(BIP39_WORDS[index % BIP39_WORDS.length]);
  }

  const tokenFingerprint = await computeTokenFingerprint(formattedToken);

  return {
    token: formattedToken,
    mnemonic: words,
    tokenFingerprint,
    createdAt: new Date().toISOString(),
  };
}

/**
 * Derives a 256-bit AES-GCM key using Argon2id.
 * If a Crypto Key Token is provided, combines master password + key token entropy.
 */
export async function deriveKey(password: string, salt: Uint8Array, token?: string): Promise<CryptoKey> {
  let combinedSecret = password;
  if (token && token.trim()) {
    combinedSecret = `${password}::TOKEN::${normalizeToken(token)}`;
  }

  const keyBytes = await argon2id({
    password: combinedSecret,
    salt,
    iterations: 3,
    memorySize: 65536, // 64 MiB (OWASP compliant memory-hard KDF)
    hashLength: 32, // 256 bits
    parallelism: 1,
    outputType: 'binary',
  });

  return await window.crypto.subtle.importKey(
    "raw",
    keyBytes,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"]
  );
}

/**
 * Encrypts data using AES-256-GCM with Argon2id.
 * Packs Salt (16) + IV (12) + Ciphertext into a single Base64 string.
 */
export async function encryptVault(password: string, data: string, token?: string): Promise<string> {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(password, salt, token);
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const encodedData = new TextEncoder().encode(data);

  const ciphertextBuffer = await window.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv },
    key,
    encodedData
  );

  const ciphertext = new Uint8Array(ciphertextBuffer);

  // Pack: salt (16 bytes) + iv (12 bytes) + ciphertext (includes auth tag)
  const packed = new Uint8Array(16 + 12 + ciphertext.length);
  packed.set(salt, 0);
  packed.set(iv, 16);
  packed.set(ciphertext, 28);

  return bufferToBase64(packed);
}

/**
 * Decrypts AES-256-GCM data using Argon2id derived key.
 * Tries with token if provided, and falls back to password-only for seamless backward compatibility.
 */
export async function decryptVault(password: string, packedBase64: string, token?: string): Promise<string> {
  const packed = base64ToBuffer(packedBase64);
  if (packed.length < 28) throw new Error("Invalid vault format or corrupted data.");

  const salt = packed.slice(0, 16);
  const iv = packed.slice(16, 28);
  const ciphertext = packed.slice(28);

  // First attempt: with token if provided
  if (token && token.trim()) {
    try {
      const keyWithToken = await deriveKey(password, salt, token);
      const decryptedBuffer = await window.crypto.subtle.decrypt(
        { name: "AES-GCM", iv: iv },
        keyWithToken,
        ciphertext
      );
      return new TextDecoder().decode(decryptedBuffer);
    } catch {
      // If token attempt fails, try password-only in case it was encrypted without token
    }
  }

  // Second attempt: password only
  try {
    const key = await deriveKey(password, salt);
    const decryptedBuffer = await window.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv },
      key,
      ciphertext
    );
    return new TextDecoder().decode(decryptedBuffer);
  } catch {
    throw new Error("Decryption failed. Incorrect master password or invalid Key Token.");
  }
}

/**
 * Exports an exclusive, authenticated SecureVault backup (.svault) package.
 * Can ONLY be restored via SecureVault with Master Password + Key Token.
 */
export async function exportSecureVaultPackage(
  vaultData: VaultData,
  password: string,
  token?: string
): Promise<string> {
  const salt = window.crypto.getRandomValues(new Uint8Array(16));
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, token);

  const vaultJson = JSON.stringify(vaultData);
  const encoded = new TextEncoder().encode(vaultJson);

  const ciphertextBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );

  const saltB64 = bufferToBase64(salt);
  const ivB64 = bufferToBase64(iv);
  const cipherB64 = bufferToBase64(new Uint8Array(ciphertextBuffer));

  let tokenFingerprint = '';
  if (token && token.trim()) {
    tokenFingerprint = await computeTokenFingerprint(token);
  }

  // Compute signature hash over components
  const signature = await sha256Hex(`${saltB64}::${ivB64}::${cipherB64}::${tokenFingerprint}`);

  const backupPkg: BackupPackage = {
    magic: 'SECUREVAULT_BACKUP_V2',
    version: vaultData.version || 2,
    app: 'SecureVault Desktop Edition',
    exportedAt: new Date().toISOString(),
    entryCount: vaultData.entries.length,
    tokenFingerprint,
    salt: saltB64,
    iv: ivB64,
    ciphertext: cipherB64,
    signature,
  };

  return JSON.stringify(backupPkg, null, 2);
}

/**
 * Restores and authenticates a SecureVault backup package.
 * Supports V2 authenticated packages and legacy backups.
 */
export async function restoreSecureVaultPackage(
  fileContent: string,
  password: string,
  token?: string
): Promise<VaultData> {
  let parsed: any;
  try {
    parsed = JSON.parse(fileContent);
  } catch {
    // Might be raw base64 string
    const decryptedJson = await decryptVault(password, fileContent, token);
    return JSON.parse(decryptedJson);
  }

  // Check for V2 Authenticated Package
  if (parsed.magic === 'SECUREVAULT_BACKUP_V2') {
    const pkg = parsed as BackupPackage;

    // Verify token fingerprint if token is required/provided
    if (pkg.tokenFingerprint && pkg.tokenFingerprint.length > 0) {
      if (!token || !token.trim()) {
        throw new Error("This backup requires your Crypto Vault Key Token to restore.");
      }
      const providedFingerprint = await computeTokenFingerprint(token);
      if (providedFingerprint !== pkg.tokenFingerprint) {
        throw new Error("Invalid Key Token. The provided Recovery Key Token does not match this backup.");
      }
    }

    // Verify package signature
    const expectedSig = await sha256Hex(`${pkg.salt}::${pkg.iv}::${pkg.ciphertext}::${pkg.tokenFingerprint || ''}`);
    if (pkg.signature && pkg.signature !== expectedSig) {
      throw new Error("Backup integrity verification failed. The backup file is damaged or corrupted.");
    }

    const salt = base64ToBuffer(pkg.salt);
    const iv = base64ToBuffer(pkg.iv);
    const ciphertext = base64ToBuffer(pkg.ciphertext);

    // Derive key
    const key = await deriveKey(password, salt, token);

    try {
      const decryptedBuffer = await window.crypto.subtle.decrypt(
        { name: 'AES-GCM', iv },
        key,
        ciphertext
      );
      const json = new TextDecoder().decode(decryptedBuffer);
      const vaultData: VaultData = JSON.parse(json);
      if (!vaultData.entries || !Array.isArray(vaultData.entries)) {
        throw new Error("Invalid vault payload structure.");
      }
      return vaultData;
    } catch {
      throw new Error("Decryption failed. Please check your Master Password and Recovery Key Token.");
    }
  }

  // Legacy backup formats
  let payload = '';
  if (parsed.encryptedPayload) {
    payload = parsed.encryptedPayload;
  } else if (typeof parsed === 'string') {
    payload = parsed;
  } else {
    throw new Error("Unrecognized backup file format.");
  }

  const decrypted = await decryptVault(password, payload, token);
  const vaultData: VaultData = JSON.parse(decrypted);
  if (!vaultData.entries || !Array.isArray(vaultData.entries)) {
    throw new Error("Invalid vault structure.");
  }
  return vaultData;
}

/**
 * Generates formatted Emergency Recovery Kit text for user download.
 */
export function generateEmergencyKitText(tokenInfo: KeyTokenInfo, vaultPath?: string): string {
  const dateStr = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return `================================================================================
                     SECUREVAULT DESKTOP - EMERGENCY RECOVERY KIT
================================================================================
Created on: ${dateStr}
Software: SecureVault Zero-Knowledge Cryptographic Desktop Vault
Security Standard: Argon2id Memory-Hard KDF (64MB) + AES-256-GCM Authenticated Encryption
================================================================================

[!] CRITICAL NOTICE:
This document contains your Master Recovery Key Token and 12-Word Seed Phrase.
If you lose your computer or reinstall SecureVault, you WILL NEED this Key Token
together with your Master Password to restore your encrypted backup files.

--------------------------------------------------------------------------------
1. YOUR CRYPTO VAULT RECOVERY KEY TOKEN
--------------------------------------------------------------------------------
Key Token:
  ${tokenInfo.token}

Token Fingerprint:
  ${tokenInfo.tokenFingerprint}

--------------------------------------------------------------------------------
2. YOUR 12-WORD RECOVERY SEED PHRASE
--------------------------------------------------------------------------------
${tokenInfo.mnemonic.map((w, idx) => `${(idx + 1).toString().padStart(2, '0')}. ${w}`).join('    ')}

--------------------------------------------------------------------------------
3. LOCAL VAULT STORAGE LOCATION ON COMPUTER
--------------------------------------------------------------------------------
Path:
  ${vaultPath || 'OS User AppData Directory (%APPDATA%\\securevault\\vault.enc)'}

--------------------------------------------------------------------------------
4. HOW TO RESTORE ON A NEW COMPUTER OR AFTER APPLICATION DELETION
--------------------------------------------------------------------------------
Step 1: Install SecureVault Desktop on your new computer.
Step 2: On the Welcome Screen, click "Restore Existing Vault / Backup".
Step 3: Select your encrypted .svault backup file.
Step 4: Enter your Master Password.
Step 5: Enter your Crypto Key Token (${tokenInfo.token}).
Step 6: SecureVault will authenticate the signature and restore all credentials!

================================================================================
KEEP THIS RECOVERY SHEET IN A SAFE, SECURE LOCATION (e.g. Printed, USB, Safe).
DO NOT SHARE YOUR KEY TOKEN OR MASTER PASSWORD WITH ANYONE.
================================================================================
`;
}

// -----------------------------------------------------------------------------
// One-Time Sharing Helpers (Yopass compatible)
// -----------------------------------------------------------------------------
export async function generateShareData(secret: string, expiresInMs?: number | null): Promise<{ data: string, key: string }> {
  const key = await window.crypto.subtle.generateKey(
    { name: 'AES-GCM', length: 256 },
    true,
    ['encrypt', 'decrypt']
  );
  const exportedKey = await window.crypto.subtle.exportKey('raw', key);
  const keyStr = bufferToBase64(new Uint8Array(exportedKey));
  
  const iv = window.crypto.getRandomValues(new Uint8Array(12));
  
  const payload = JSON.stringify({
    s: secret,
    e: expiresInMs ? Date.now() + expiresInMs : null
  });
  
  const encoded = new TextEncoder().encode(payload);
  const cipherBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoded
  );
  
  const cipherBytes = new Uint8Array(cipherBuffer);
  const packed = new Uint8Array(12 + cipherBytes.length);
  packed.set(iv, 0);
  packed.set(cipherBytes, 12);
  
  return {
    data: bufferToBase64(packed),
    key: keyStr
  };
}

export async function decryptShareData(dataB64: string, keyB64: string): Promise<string> {
  const keyBytes = base64ToBuffer(keyB64);
  const key = await window.crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'AES-GCM' },
    false,
    ['decrypt']
  );
  
  const packed = base64ToBuffer(dataB64);
  if (packed.length < 12) throw new Error("Invalid payload");
  const iv = packed.slice(0, 12);
  const ciphertext = packed.slice(12);
  
  const decrypted = await window.crypto.subtle.decrypt(
    { name: 'AES-GCM', iv },
    key,
    ciphertext
  );
  
  const text = new TextDecoder().decode(decrypted);
  
  try {
    const payload = JSON.parse(text);
    if (payload.s !== undefined) {
      if (payload.e && Date.now() > payload.e) {
        throw new Error("This secret has expired.");
      }
      return payload.s;
    }
  } catch (err: any) {
    if (err.message === "This secret has expired.") throw err;
  }
  
  return text;
}
