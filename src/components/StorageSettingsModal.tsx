import React, { useState, useEffect } from 'react';
import { HardDrive, Folder, FolderOpen, RefreshCw, Check, AlertTriangle, ExternalLink, ShieldCheck, X, Copy, KeyRound, Sparkles } from 'lucide-react';
import { StorageInfo, KeyTokenInfo } from '../types';
import { getStorageDetails, changeVaultFolder, resetVaultFolder, openFolderPicker, revealStorageInExplorer, isDesktopApp } from '../lib/desktopBridge';
import { useTheme } from '../context/ThemeContext';

interface StorageSettingsModalProps {
  onClose: () => void;
  onOpenEmergencyKit?: () => void;
  onStoragePathChanged?: (newInfo: StorageInfo) => void;
}

export function StorageSettingsModal({ onClose, onOpenEmergencyKit, onStoragePathChanged }: StorageSettingsModalProps) {
  const { isDark } = useTheme();
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [customPathInput, setCustomPathInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [copiedPath, setCopiedPath] = useState(false);

  useEffect(() => {
    loadInfo();
  }, []);

  const loadInfo = async () => {
    setLoading(true);
    try {
      const info = await getStorageDetails();
      setStorageInfo(info);
      setCustomPathInput(info.vaultPath);
    } catch (e: any) {
      setError(e.message || 'Failed to read storage settings');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyPath = () => {
    if (storageInfo?.vaultPath) {
      navigator.clipboard.writeText(storageInfo.vaultPath);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 2000);
    }
  };

  const handleSelectFolder = async () => {
    setError('');
    setSuccess('');
    setActionLoading(true);
    try {
      const selectedDir = await openFolderPicker();
      if (!selectedDir) {
        setActionLoading(false);
        return;
      }

      const updatedInfo = await changeVaultFolder(selectedDir, true);
      setStorageInfo(updatedInfo);
      setSuccess(`Storage folder updated successfully to: ${selectedDir}`);
      if (onStoragePathChanged) onStoragePathChanged(updatedInfo);
    } catch (err: any) {
      setError(err.message || 'Failed to change storage folder.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleManualPathSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customPathInput.trim()) return;
    setError('');
    setSuccess('');
    setActionLoading(true);
    try {
      const updatedInfo = await changeVaultFolder(customPathInput.trim(), true);
      setStorageInfo(updatedInfo);
      setSuccess(`Storage folder updated to: ${customPathInput.trim()}`);
      setShowManualInput(false);
      if (onStoragePathChanged) onStoragePathChanged(updatedInfo);
    } catch (err: any) {
      setError(err.message || 'Failed to set directory path.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleResetDefault = async () => {
    setError('');
    setSuccess('');
    setActionLoading(true);
    try {
      const updatedInfo = await resetVaultFolder(true);
      setStorageInfo(updatedInfo);
      setSuccess('Vault location successfully reset to default OS AppData folder.');
      if (onStoragePathChanged) onStoragePathChanged(updatedInfo);
    } catch (err: any) {
      setError(err.message || 'Failed to reset default location.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReveal = async () => {
    await revealStorageInExplorer();
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className={`w-full max-w-xl border rounded-3xl shadow-2xl overflow-hidden desktop-window-shadow ${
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
              <HardDrive className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`font-bold text-sm tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
                Vault Storage Location
              </h3>
              <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                Manage where your encrypted ciphertext is saved on this computer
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

        {/* Body Content */}
        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2.5">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2.5">
              <Check className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {/* Active Path Box */}
          <div className={`p-4 rounded-2xl border space-y-3 ${
            isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                Active Vault Path on Disk
              </span>
              <div className="flex items-center gap-2">
                {storageInfo?.isDefault ? (
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                    isDark ? 'bg-indigo-950/60 border-indigo-800/80 text-indigo-400' : 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  }`}>
                    Default OS AppData
                  </span>
                ) : (
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border ${
                    isDark ? 'bg-emerald-950/60 border-emerald-800/80 text-emerald-400' : 'bg-emerald-50 border-emerald-200 text-emerald-700'
                  }`}>
                    Custom Directory
                  </span>
                )}
                <button
                  onClick={handleCopyPath}
                  title="Copy full path"
                  className={`p-1.5 rounded-lg border text-xs transition-colors cursor-pointer ${
                    isDark ? 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800 text-zinc-300' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                  }`}
                >
                  {copiedPath ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>

            <div className={`p-3 rounded-xl border font-mono text-xs break-all select-all ${
              isDark ? 'bg-zinc-900/90 border-zinc-800 text-zinc-200' : 'bg-white border-slate-200 text-slate-800'
            }`}>
              {loading ? 'Reading storage location...' : storageInfo?.vaultPath || 'Not configured'}
            </div>

            <div className="flex flex-wrap items-center justify-between text-[11px] text-zinc-500 gap-2">
              <div className="flex items-center gap-3">
                <span>Size: <strong className={isDark ? 'text-zinc-300' : 'text-slate-700'}>{formatBytes(storageInfo?.sizeBytes || 0)}</strong></span>
                <span>Format: <strong className="text-indigo-500">Argon2id + AES-256-GCM</strong></span>
              </div>
              {storageInfo?.lastModified && (
                <span>Last Saved: <strong className={isDark ? 'text-zinc-400' : 'text-slate-600'}>{new Date(storageInfo.lastModified).toLocaleTimeString()}</strong></span>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              onClick={handleSelectFolder}
              disabled={actionLoading || !isDesktopApp()}
              className="py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-semibold flex items-center justify-center gap-2 shadow-md shadow-indigo-600/20 transition-all cursor-pointer"
            >
              <FolderOpen className="w-4 h-4" />
              <span>Change Storage Location...</span>
            </button>

            <button
              onClick={handleReveal}
              disabled={!isDesktopApp()}
              className={`py-3 px-4 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                isDark 
                  ? 'border-zinc-800 hover:bg-zinc-800 text-zinc-200' 
                  : 'border-slate-300 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <ExternalLink className="w-4 h-4" />
              <span>Reveal in File Explorer</span>
            </button>
          </div>

          {!storageInfo?.isDefault && (
            <div className="flex justify-end">
              <button
                onClick={handleResetDefault}
                disabled={actionLoading || !isDesktopApp()}
                className={`text-[11px] font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isDark ? 'text-zinc-500 hover:text-indigo-400' : 'text-slate-500 hover:text-indigo-600'
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reset to Default OS Location (%APPDATA%)</span>
              </button>
            </div>
          )}

          {/* Recovery Key Token Section */}
          {onOpenEmergencyKit && (
            <div className={`p-4 rounded-2xl border flex items-center justify-between gap-3 ${
              isDark ? 'bg-indigo-950/20 border-indigo-900/40 text-zinc-300' : 'bg-indigo-50/50 border-indigo-200 text-indigo-950'
            }`}>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white shrink-0 shadow-sm">
                  <KeyRound className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-xs">Emergency Recovery Key & Kit</h4>
                  <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                    View your Crypto Vault Key Token and 12-word seed phrase
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onOpenEmergencyKit();
                }}
                className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 shadow-sm transition-all cursor-pointer"
              >
                View Kit
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`px-6 py-4 border-t flex justify-end ${
          isDark ? 'border-zinc-800 bg-zinc-950/80' : 'border-slate-200 bg-slate-50'
        }`}>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium cursor-pointer transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
