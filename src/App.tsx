/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { VaultData, KeyTokenInfo } from './types';
import { SetupScreen } from './components/SetupScreen';
import { LockScreen } from './components/LockScreen';
import { Dashboard } from './components/Dashboard';
import { useAutoLock } from './hooks/useAutoLock';
import { ReceiveScreen } from './components/ReceiveScreen';
import { YopassScreen } from './components/YopassScreen';
import { BackupModal } from './components/BackupModal';
import { loadVaultCiphertext, saveVaultCiphertext, isDesktopApp } from './lib/desktopBridge';
import { encryptVault, restoreSecureVaultPackage } from './lib/crypto';
import { DesktopTitlebar } from './components/DesktopTitlebar';
import { useTheme } from './context/ThemeContext';
import { Shield, Upload, ArrowLeft, Check, AlertTriangle, FileJson, KeyRound } from 'lucide-react';

export default function App() {
  const { isDark } = useTheme();
  const [hasVault, setHasVault] = useState<boolean | null>(null);
  const [sessionKey, setSessionKey] = useState<string | null>(null);
  const [vaultData, setVaultData] = useState<VaultData | null>(null);
  const [currentView, setCurrentView] = useState<'vault' | 'yopass' | 'restore'>('vault');
  
  const [shareData, setShareData] = useState<{d: string, k: string} | null>(() => {
    const hash = window.location.hash;
    if (hash.includes('#/share')) {
      const query = hash.split('?')[1];
      if (query) {
        const params = new URLSearchParams(query);
        const d = params.get('d');
        const k = params.get('k');
        if (d && k) return { d, k };
      }
    }
    return null;
  });

  // Check storage on startup
  useEffect(() => {
    async function checkVault() {
      try {
        const ciphertext = await loadVaultCiphertext();
        setHasVault(!!ciphertext);
      } catch (err) {
        console.error('Error checking vault:', err);
        setHasVault(false);
      }
    }
    checkVault();
  }, []);

  useEffect(() => {
    const checkHash = () => {
      const hash = window.location.hash;
      if (hash.includes('#/share')) {
        const query = hash.split('?')[1];
        if (query) {
          const params = new URLSearchParams(query);
          const d = params.get('d');
          const k = params.get('k');
          if (d && k) {
            setShareData({ d, k });
            return;
          }
        }
      }
      setShareData(null);
    };
    window.addEventListener('hashchange', checkHash);
    return () => window.removeEventListener('hashchange', checkHash);
  }, []);

  const handleLock = () => {
    // Zeroize key by clearing state
    setSessionKey(null);
    setVaultData(null);
  };

  // Implement auto-lock across the app when unlocked (5 minutes)
  const { secondsRemaining } = useAutoLock(
    () => {
      if (sessionKey) {
        handleLock();
      }
    },
    5,
    !!sessionKey
  );

  if (shareData) {
    return (
      <ReceiveScreen 
        data={shareData.d} 
        decryptionKey={shareData.k} 
        onClose={() => { 
          window.location.hash = ''; 
          setShareData(null); 
        }} 
      />
    );
  }

  if (currentView === 'yopass') {
    return <YopassScreen onBack={() => setCurrentView('vault')} />;
  }

  if (currentView === 'restore') {
    return (
      <StandaloneRestoreScreen
        onBack={() => setCurrentView('vault')}
        onRestoreSuccess={async (restoredVault, password, token) => {
          // Encrypt with restored key & token and write to disk
          const encrypted = await encryptVault(password, JSON.stringify(restoredVault), token);
          await saveVaultCiphertext(encrypted);
          
          if (token) {
            const tokenObj: KeyTokenInfo = {
              token,
              mnemonic: [],
              tokenFingerprint: restoredVault.keyTokenFingerprint || '',
              createdAt: new Date().toISOString(),
            };
            localStorage.setItem('vault.keyToken', JSON.stringify(tokenObj));
          }

          setHasVault(true);
          setVaultData(restoredVault);
          setSessionKey(password);
          setCurrentView('vault');
        }}
      />
    );
  }

  if (hasVault === null) return <div className="min-h-screen bg-[#090b0e]" />; // Loading state

  if (!hasVault) {
    return (
      <SetupScreen 
        onSetupComplete={(pwd, tokenInfo) => {
          setHasVault(true);
          setSessionKey(pwd);
          setVaultData({
            version: 2,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            keyTokenFingerprint: tokenInfo.tokenFingerprint,
            entries: []
          });
        }} 
        onOpenRestore={() => setCurrentView('restore')}
        onOpenYopass={() => setCurrentView('yopass')}
      />
    );
  }

  if (!sessionKey || !vaultData) {
    return (
      <LockScreen 
        onUnlock={(data, pwd) => {
          setVaultData(data);
          setSessionKey(pwd);
        }} 
        onOpenRestore={() => setCurrentView('restore')}
        onOpenYopass={() => setCurrentView('yopass')}
        onResetVault={() => {
          setHasVault(false);
          setVaultData(null);
          setSessionKey(null);
        }}
      />
    );
  }

  return (
    <Dashboard 
      vault={vaultData}
      sessionKey={sessionKey}
      secondsRemaining={secondsRemaining}
      onLock={handleLock}
      onUpdateVault={setVaultData}
    />
  );
}

/**
 * Standalone Restore Screen for Reinstalls & Disaster Recovery
 */
function StandaloneRestoreScreen({
  onBack,
  onRestoreSuccess,
}: {
  onBack: () => void;
  onRestoreSuccess: (vault: VaultData, pwd: string, token?: string) => Promise<void>;
}) {
  const { isDark } = useTheme();
  const [fileName, setFileName] = useState('');
  const [fileContent, setFileContent] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [keyToken, setKeyToken] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const handleSelectFile = async () => {
    setError('');
    if (isDesktopApp() && window.electronAPI) {
      const fileData = await window.electronAPI.selectBackupFile();
      if (fileData) {
        setFileName(fileData.fileName);
        setFileContent(fileData.content);
      }
    }
  };

  const handleWebFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError('');
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (evt) => {
      setFileContent(evt.target?.result as string);
    };
    reader.readAsText(file);
  };

  const handleExecuteRestore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileContent || !password) return;

    setLoading(true);
    setError('');

    try {
      const restored = await restoreSecureVaultPackage(
        fileContent, 
        password, 
        keyToken.trim() || undefined
      );

      setSuccess(`Vault authenticated successfully! Restoring ${restored.entries.length} items...`);
      setTimeout(async () => {
        await onRestoreSuccess(restored, password, keyToken.trim() || undefined);
      }, 1000);
    } catch (err: any) {
      setError(err.message || 'Decryption failed. Please verify your Master Password and Crypto Key Token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden transition-colors ${
      isDark ? 'bg-[#090b0e] text-zinc-100' : 'bg-slate-100 text-slate-900'
    }`}>
      <DesktopTitlebar isUnlocked={false} />

      <div className="flex-1 flex items-center justify-center p-4 relative overflow-y-auto">
        <div className={`w-full max-w-lg border rounded-3xl p-8 shadow-2xl backdrop-blur-xl desktop-window-shadow relative z-10 animate-in fade-in zoom-in-95 duration-200 my-auto ${
          isDark ? 'bg-zinc-900/90 border-zinc-800 text-zinc-100' : 'bg-white/95 border-slate-200 text-slate-800 shadow-slate-200/80'
        }`}>
          {/* Header */}
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-zinc-800/60">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md">
                <Upload className="w-5 h-5" />
              </div>
              <div>
                <h1 className={`text-base font-bold tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
                  Restore Vault from Backup
                </h1>
                <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  Disaster Recovery with Crypto Key Token & Master Password
                </p>
              </div>
            </div>

            <button
              onClick={onBack}
              className={`p-2 rounded-xl border text-xs flex items-center gap-1 transition-colors cursor-pointer ${
                isDark ? 'border-zinc-800 hover:bg-zinc-800 text-zinc-400' : 'border-slate-300 hover:bg-slate-100 text-slate-600'
              }`}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2.5 mb-4 animate-in fade-in">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 text-xs flex items-center gap-2.5 mb-4 animate-in fade-in">
              <Check className="w-4 h-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          <form onSubmit={handleExecuteRestore} className="space-y-4">
            {/* Step A: Select File */}
            <div>
              <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-1.5 ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                1. Select .svault Backup File
              </label>

              {isDesktopApp() ? (
                <div 
                  onClick={handleSelectFile}
                  className={`p-4 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                    isDark 
                      ? 'border-zinc-800 hover:border-indigo-500 bg-zinc-950/40' 
                      : 'border-slate-300 hover:border-indigo-400 bg-slate-50'
                  }`}
                >
                  <FileJson className="w-7 h-7 mx-auto mb-1.5 text-indigo-500" />
                  <span className="text-xs font-semibold block">
                    {fileName ? fileName : 'Click to select .svault file from computer'}
                  </span>
                  <span className={`text-[10px] mt-0.5 block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                    Native Secure File Browser
                  </span>
                </div>
              ) : (
                <label className={`block p-4 border-2 border-dashed rounded-2xl text-center cursor-pointer transition-all ${
                  isDark 
                    ? 'border-zinc-800 hover:border-indigo-500 bg-zinc-950/40' 
                    : 'border-slate-300 hover:border-indigo-400 bg-slate-50'
                }`}>
                  <FileJson className="w-7 h-7 mx-auto mb-1.5 text-indigo-500" />
                  <span className="text-xs font-semibold block">
                    {fileName ? fileName : 'Choose .svault backup file'}
                  </span>
                  <input
                    type="file"
                    accept=".svault,.json"
                    onChange={handleWebFile}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Step B: Enter Master Password */}
            <div className="space-y-1.5">
              <label className={`block text-[11px] font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                2. Master Password
              </label>
              <input
                type="password"
                placeholder="Enter Master Password used for this backup"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={`w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono ${
                  isDark 
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                }`}
                disabled={loading}
              />
            </div>

            {/* Step C: Enter Crypto Key Token */}
            <div className="space-y-1.5">
              <label className={`block text-[11px] font-semibold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                3. Crypto Vault Key Token (from Emergency Recovery Kit)
              </label>
              <input
                type="text"
                placeholder="SVT-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX"
                value={keyToken}
                onChange={(e) => setKeyToken(e.target.value)}
                className={`w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono uppercase ${
                  isDark 
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                    : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                }`}
                disabled={loading}
              />
              <span className={`text-[10px] block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                Found on your printed or saved Emergency Recovery Kit sheet.
              </span>
            </div>

            <button
              type="submit"
              disabled={loading || !fileContent || !password}
              className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs tracking-wide shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer mt-5"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Authenticating HMAC & Decrypting Vault...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Authenticate & Restore Vault</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
