import React, { useState } from 'react';
import { Download, Upload, Shield, X, Check, AlertTriangle, FileJson, KeyRound, HardDrive, FileText, CheckCircle2, Lock } from 'lucide-react';
import { VaultData, KeyTokenInfo } from '../types';
import { encryptVault, exportSecureVaultPackage, restoreSecureVaultPackage, generateEmergencyKitText } from '../lib/crypto';
import { saveVaultCiphertext, openBackupFileDialog, saveBackupFileDialog, saveEmergencyKitDialog, isDesktopApp } from '../lib/desktopBridge';
import { useTheme } from '../context/ThemeContext';

interface BackupModalProps {
  vault: VaultData;
  sessionKey: string;
  keyTokenInfo?: KeyTokenInfo | null;
  onRestoreVault: (vault: VaultData) => void;
  onClose: () => void;
  onOpenEmergencyKit?: () => void;
}

export function BackupModal({ 
  vault, 
  sessionKey, 
  keyTokenInfo, 
  onRestoreVault, 
  onClose,
  onOpenEmergencyKit 
}: BackupModalProps) {
  const { isDark } = useTheme();
  const [activeTab, setActiveTab] = useState<'export' | 'import'>('export');
  
  // Restore State
  const [importPassword, setImportPassword] = useState('');
  const [importToken, setImportToken] = useState(keyTokenInfo?.token || '');
  const [importedFileContent, setImportedFileContent] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string>('');
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [isKitDownloaded, setIsKitDownloaded] = useState(false);

  const handleDownloadBackup = async () => {
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      // Export exclusive authenticated .svault package with Key Token binding
      const backupPackageString = await exportSecureVaultPackage(
        vault, 
        sessionKey, 
        keyTokenInfo?.token
      );

      const defaultName = `securevault-backup-${new Date().toISOString().split('T')[0]}.svault`;

      if (isDesktopApp()) {
        const result = await saveBackupFileDialog(backupPackageString, defaultName);
        if (result) {
          setSuccess(`Encrypted backup successfully saved to: ${result.fileName}`);
          return;
        }
      }

      // Web download fallback
      const blob = new Blob([backupPackageString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = defaultName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setSuccess('Encrypted .svault backup downloaded successfully.');
    } catch (e: any) {
      setError(e.message || 'Failed to export encrypted backup');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadEmergencyKit = async () => {
    if (!keyTokenInfo) {
      if (onOpenEmergencyKit) onOpenEmergencyKit();
      return;
    }
    const textContent = generateEmergencyKitText(keyTokenInfo);
    
    if (isDesktopApp()) {
      const result = await saveEmergencyKitDialog(textContent);
      if (result) {
        setIsKitDownloaded(true);
        setTimeout(() => setIsKitDownloaded(false), 3000);
        return;
      }
    }

    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SecureVault-Emergency-Kit-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setIsKitDownloaded(true);
    setTimeout(() => setIsKitDownloaded(false), 3000);
  };

  const handleSelectNativeFile = async () => {
    setError('');
    setSuccess('');
    try {
      const fileData = await openBackupFileDialog();
      if (fileData) {
        setFileName(fileData.fileName);
        setImportedFileContent(fileData.content);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to read selected backup file');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    setSuccess('');
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const text = event.target?.result as string;
        setImportedFileContent(text);
      } catch (err) {
        setError('Invalid backup file format');
      }
    };
    reader.readAsText(file);
  };

  const handleRestore = async () => {
    if (!importedFileContent || !importPassword) return;
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      // Restore authenticated package with Key Token verification
      const restoredVault: VaultData = await restoreSecureVaultPackage(
        importedFileContent,
        importPassword,
        importToken.trim() || undefined
      );

      // Re-encrypt with active session key and save to computer disk + localStorage
      const reEncrypted = await encryptVault(sessionKey, JSON.stringify(restoredVault), keyTokenInfo?.token);
      await saveVaultCiphertext(reEncrypted);

      onRestoreVault(restoredVault);
      setSuccess(`Successfully authenticated & restored ${restoredVault.entries.length} items to vault.`);
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err.message || 'Decryption failed. Please check your password and Key Token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className={`w-full max-w-lg border rounded-3xl shadow-2xl overflow-hidden desktop-window-shadow ${
        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-slate-200 text-slate-800'
      }`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between ${
          isDark ? 'border-zinc-800 bg-zinc-950/70' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-3">
            <div className={`w-8 h-8 rounded-xl border flex items-center justify-center ${
              isDark ? 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400' : 'bg-indigo-50 border-indigo-200 text-indigo-600'
            }`}>
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`font-bold text-sm tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
                Vault Backup & Portability
              </h3>
              <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                Encrypted snapshots restorable exclusively via SecureVault
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
              isDark ? 'hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200' : 'hover:bg-slate-200 text-slate-400 hover:text-slate-700'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Buttons */}
        <div className={`grid grid-cols-2 p-1.5 mx-6 mt-6 border rounded-2xl text-xs font-medium ${
          isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-100 border-slate-200'
        }`}>
          <button
            onClick={() => { setActiveTab('export'); setError(''); setSuccess(''); }}
            className={`py-2 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'export' 
                ? (isDark ? 'bg-zinc-800 text-white shadow-sm font-semibold' : 'bg-white text-slate-900 shadow-sm font-semibold') 
                : (isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-slate-600 hover:text-slate-900')
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Encrypted Backup</span>
          </button>
          <button
            onClick={() => { setActiveTab('import'); setError(''); setSuccess(''); }}
            className={`py-2 rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
              activeTab === 'import' 
                ? (isDark ? 'bg-zinc-800 text-white shadow-sm font-semibold' : 'bg-white text-slate-900 shadow-sm font-semibold') 
                : (isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-slate-600 hover:text-slate-900')
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Restore Backup</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-2.5 text-rose-500 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center gap-2.5 text-emerald-500 text-xs">
              <Check className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {activeTab === 'export' ? (
            <div className="space-y-4">
              <div className={`p-4 rounded-2xl border text-xs space-y-2.5 ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex justify-between">
                  <span className={isDark ? 'text-zinc-400' : 'text-slate-600'}>Vault Items:</span>
                  <span className={`font-mono font-bold ${isDark ? 'text-zinc-200' : 'text-slate-900'}`}>{vault.entries.length} credentials</span>
                </div>
                <div className="flex justify-between">
                  <span className={isDark ? 'text-zinc-400' : 'text-slate-600'}>Protection Factor:</span>
                  <span className="font-mono text-indigo-500 font-semibold">Master Password + Crypto Key Token</span>
                </div>
                <div className="flex justify-between">
                  <span className={isDark ? 'text-zinc-400' : 'text-slate-600'}>Signature:</span>
                  <span className="font-mono text-emerald-500">HMAC-SHA256 Authenticated</span>
                </div>
              </div>

              <p className={`text-xs leading-relaxed ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                The exported <code className="text-indigo-500 font-semibold">.svault</code> file contains your authenticated zero-knowledge ciphertext. It can only be restored through this SecureVault application using your Master Password and Crypto Key Token.
              </p>

              <div className="space-y-2 pt-1">
                <button
                  onClick={handleDownloadBackup}
                  disabled={loading}
                  className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>{loading ? 'Encrypting & Packaging...' : 'Download Encrypted .svault Backup'}</span>
                </button>

                {keyTokenInfo && (
                  <button
                    onClick={handleDownloadEmergencyKit}
                    type="button"
                    className={`w-full py-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-medium transition-colors cursor-pointer ${
                      isDark ? 'border-zinc-800 hover:bg-zinc-800 text-zinc-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    {isKitDownloaded ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <FileText className="w-3.5 h-3.5 text-indigo-400" />}
                    <span>{isKitDownloaded ? 'Emergency Kit Downloaded' : 'Download Emergency Kit Recovery Sheet (.txt)'}</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* File Selector */}
              {isDesktopApp() ? (
                <div 
                  onClick={handleSelectNativeFile}
                  className={`p-5 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                    isDark 
                      ? 'border-zinc-800 hover:border-indigo-500 bg-zinc-950/40 hover:bg-zinc-950' 
                      : 'border-slate-300 hover:border-indigo-400 bg-slate-50 hover:bg-indigo-50/20'
                  }`}
                >
                  <FileJson className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-indigo-400' : 'text-indigo-600'}`} />
                  <span className={`text-xs font-semibold block ${isDark ? 'text-zinc-200' : 'text-slate-800'}`}>
                    {fileName ? fileName : 'Click to select .svault backup file'}
                  </span>
                  <span className={`text-[11px] mt-1 block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                    Choose your encrypted SecureVault file from disk
                  </span>
                </div>
              ) : (
                <label className={`block p-5 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                  isDark 
                    ? 'border-zinc-800 hover:border-indigo-500 bg-zinc-950/40' 
                    : 'border-slate-300 hover:border-indigo-400 bg-slate-50'
                }`}>
                  <FileJson className={`w-8 h-8 mx-auto mb-2 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
                  <span className={`text-xs font-semibold block ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                    {fileName ? fileName : 'Choose .svault backup file'}
                  </span>
                  <span className={`text-[11px] mt-1 block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                    Click or drag and drop file here
                  </span>
                  <input
                    type="file"
                    accept=".svault,.json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              )}

              {importedFileContent && (
                <div className="space-y-3 pt-1 animate-in fade-in">
                  <div className="space-y-1">
                    <label className={`block text-[11px] font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                      Master Password for this Backup
                    </label>
                    <input
                      type="password"
                      value={importPassword}
                      onChange={(e) => setImportPassword(e.target.value)}
                      placeholder="Enter the Master Password for this backup"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 transition-colors font-mono ${
                        isDark 
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                          : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                      }`}
                      autoFocus
                    />
                  </div>

                  <div className="space-y-1">
                    <label className={`block text-[11px] font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                      Crypto Vault Key Token (Optional if legacy backup)
                    </label>
                    <input
                      type="text"
                      value={importToken}
                      onChange={(e) => setImportToken(e.target.value)}
                      placeholder="SVT-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 transition-colors font-mono uppercase ${
                        isDark 
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                          : 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400'
                      }`}
                    />
                  </div>
                </div>
              )}

              <button
                onClick={handleRestore}
                disabled={!importedFileContent || !importPassword || loading}
                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer mt-2"
              >
                <Upload className="w-4 h-4" />
                <span>{loading ? 'Authenticating & Decrypting...' : 'Restore Vault Credentials'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
