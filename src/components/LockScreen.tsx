import React, { useState, useEffect } from 'react';
import { decryptVault } from '../lib/crypto';
import { VaultData, KeyTokenInfo } from '../types';
import { 
  Lock, KeyRound, Fingerprint, Eye, EyeOff, ShieldCheck, Share2, 
  Sparkles, ArrowRight, HardDrive, Upload, AlertTriangle, FileText, RefreshCw, Trash2 
} from 'lucide-react';
import { DesktopTitlebar } from './DesktopTitlebar';
import { useTheme } from '../context/ThemeContext';
import { loadVaultCiphertext, getStorageDetails, deleteVaultToFresh } from '../lib/desktopBridge';

interface LockScreenProps {
  onUnlock: (vault: VaultData, pwd: string, tokenInfo?: KeyTokenInfo | null) => void;
  onOpenRestore: () => void;
  onOpenYopass: () => void;
  onResetVault: () => void;
}

export function LockScreen({ 
  onUnlock, 
  onOpenRestore, 
  onOpenYopass,
  onResetVault 
}: LockScreenProps) {
  const { isDark } = useTheme();
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [storagePath, setStoragePath] = useState<string>('');
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  useEffect(() => {
    getStorageDetails().then(info => {
      setStoragePath(info.vaultPath);
    }).catch(console.error);
  }, []);

  const handleUnlock = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!password) return;

    setLoading(true);
    setError('');
    
    try {
      const encryptedData = await loadVaultCiphertext();
      if (!encryptedData) throw new Error("Vault ciphertext not found on device.");

      // Check for saved local keyToken
      let tokenStr: string | undefined;
      let parsedTokenInfo: KeyTokenInfo | null = null;
      try {
        const savedToken = localStorage.getItem('vault.keyToken');
        if (savedToken) {
          parsedTokenInfo = JSON.parse(savedToken);
          tokenStr = parsedTokenInfo?.token;
        }
      } catch (e) {
        console.warn('Could not parse local keyToken', e);
      }

      const decryptedJson = await decryptVault(password, encryptedData, tokenStr);
      const vaultData: VaultData = JSON.parse(decryptedJson);
      
      const masterPwd = password; 
      setPassword(''); 
      onUnlock(vaultData, masterPwd, parsedTokenInfo);
    } catch (err: any) {
      setError(err.message || 'Incorrect master password or corrupted vault.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden transition-colors ${
      isDark ? 'bg-[#090b0e] text-zinc-100' : 'bg-slate-100 text-slate-900'
    }`}>
      {/* Desktop Window Titlebar */}
      <DesktopTitlebar isUnlocked={false} />

      {/* Main Center Stage */}
      <div className="flex-1 flex items-center justify-center p-4 relative overflow-hidden">
        {/* Subtle decorative radial background glow */}
        <div className={`absolute w-[500px] h-[500px] rounded-full blur-3xl pointer-events-none -top-20 -left-20 ${
          isDark ? 'bg-indigo-600/10' : 'bg-indigo-500/10'
        }`} />
        <div className={`absolute w-[400px] h-[400px] rounded-full blur-3xl pointer-events-none -bottom-20 -right-20 ${
          isDark ? 'bg-purple-600/5' : 'bg-purple-500/10'
        }`} />

        {/* Lock Window Card */}
        <div className={`w-full max-w-md border rounded-3xl p-8 shadow-2xl backdrop-blur-xl desktop-window-shadow relative z-10 animate-in fade-in zoom-in-95 duration-200 ${
          isDark ? 'bg-zinc-900/90 border-zinc-800 text-zinc-100' : 'bg-white/95 border-slate-200 text-slate-800 shadow-slate-200/80'
        }`}>
          {/* Header */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 border border-indigo-400/30 flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-4 group">
              <Lock className="w-8 h-8 text-white transition-transform group-hover:scale-105" />
            </div>
            <h1 className={`text-xl font-bold tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>Unlock SecureVault</h1>
            <p className={`text-xs mt-1 max-w-[280px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
              Protected by Argon2id memory-hard key derivation and AES-256-GCM.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleUnlock} className="space-y-4">
            <div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Master Password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`w-full pl-4 pr-10 py-3.5 rounded-xl border text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono ${
                    isDark 
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                  }`}
                  disabled={loading}
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 transition-colors ${
                    isDark ? 'text-zinc-500 hover:text-zinc-300' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            
            {error && (
              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2 animate-in fade-in">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
            
            <button
              type="submit"
              disabled={loading || !password}
              className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs tracking-wide shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-98"
            >
              {loading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>Deriving Argon2id Key...</span>
                </>
              ) : (
                <>
                  <KeyRound className="w-4 h-4" />
                  <span>Unlock Vault</span>
                  <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </>
              )}
            </button>

            {/* Restore & Reset options */}
            <div className="pt-2 flex flex-col items-center gap-2">
              <button
                type="button"
                onClick={onOpenRestore}
                className={`text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isDark ? 'text-indigo-400 hover:text-indigo-300' : 'text-indigo-600 hover:text-indigo-700'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Restore from Backup & Crypto Key Token</span>
              </button>

              <button
                type="button"
                onClick={() => setShowResetConfirm(true)}
                className={`text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
                  isDark ? 'text-zinc-500 hover:text-rose-400' : 'text-slate-400 hover:text-rose-600'
                }`}
              >
                <RefreshCw className="w-3 h-3" />
                <span>Forgot password? Reset & Start Fresh</span>
              </button>
            </div>
          </form>

          {/* Quick Sharing Switcher & Storage indicator */}
          <div className={`mt-6 pt-5 border-t flex items-center justify-between text-xs ${
            isDark ? 'border-zinc-800/80 text-zinc-400' : 'border-slate-200 text-slate-500'
          }`}>
            <button 
              onClick={onOpenYopass}
              className={`flex items-center gap-1.5 transition-colors group ${
                isDark ? 'hover:text-indigo-400' : 'hover:text-indigo-600'
              }`}
            >
              <Share2 className="w-3.5 h-3.5 text-zinc-400 group-hover:text-indigo-500" />
              <span>One-Time Secret</span>
            </button>
            <div className={`flex items-center gap-1 text-[11px] font-mono ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>Zero-Knowledge</span>
            </div>
          </div>
        </div>
      </div>

      {/* Reset Vault Confirmation Modal */}
      {showResetConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className={`w-full max-w-md border rounded-3xl p-6 shadow-2xl space-y-4 ${
            isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-slate-200 text-slate-900'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                isDark ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-rose-50 text-rose-600 border border-rose-200'
              }`}>
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold">Reset Vault & Start Fresh?</h3>
                <p className={`text-xs ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  This will erase current local vault data on this device.
                </p>
              </div>
            </div>

            <p className={`text-xs leading-relaxed ${isDark ? 'text-zinc-300' : 'text-slate-600'}`}>
              If you don't remember your Master Password and don't have a backup package with your Recovery Key Token, resetting will allow you to create a completely new vault from scratch.
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowResetConfirm(false)}
                disabled={isResetting}
                className={`px-4 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  isDark ? 'hover:bg-zinc-800 text-zinc-300' : 'hover:bg-slate-100 text-slate-700'
                }`}
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={isResetting}
                onClick={async () => {
                  setIsResetting(true);
                  try {
                    await deleteVaultToFresh();
                    setShowResetConfirm(false);
                    onResetVault();
                  } catch (err) {
                    console.error('Failed to reset vault', err);
                  } finally {
                    setIsResetting(false);
                  }
                }}
                className="px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold shadow-lg shadow-rose-600/30 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                {isResetting ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Reset & Create New Vault</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
