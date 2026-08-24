import React, { useState, useEffect } from 'react';
import { encryptVault, generateKeyToken, generateEmergencyKitText } from '../lib/crypto';
import { VaultData, KeyTokenInfo, StorageInfo } from '../types';
import { 
  Lock, KeyRound, ShieldAlert, CheckCircle2, ArrowRight, Eye, EyeOff, 
  ShieldCheck, Share2, Copy, Check, Download, HardDrive, FolderOpen, 
  Sparkles, RefreshCw, Upload, ArrowLeft
} from 'lucide-react';
import { estimateStrength } from '../lib/utils';
import { DesktopTitlebar } from './DesktopTitlebar';
import { useTheme } from '../context/ThemeContext';
import { 
  saveVaultCiphertext, getStorageDetails, changeVaultFolder, 
  openFolderPicker, saveEmergencyKitDialog, isDesktopApp 
} from '../lib/desktopBridge';

interface SetupScreenProps {
  onSetupComplete: (pwd: string, tokenInfo: KeyTokenInfo) => void;
  onOpenRestore: () => void;
  onOpenYopass: () => void;
}

export function SetupScreen({ 
  onSetupComplete, 
  onOpenRestore, 
  onOpenYopass 
}: SetupScreenProps) {
  const { isDark } = useTheme();
  
  // Steps: 1 = Password, 2 = Crypto Key Token Generation & Save, 3 = Storage Location Confirmation
  const [step, setStep] = useState<1 | 2 | 3>(1);
  
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Key Token State
  const [tokenInfo, setTokenInfo] = useState<KeyTokenInfo | null>(null);
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [hasConfirmedTokenSave, setHasConfirmedTokenSave] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  // Storage Location State
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);

  useEffect(() => {
    getStorageDetails().then(setStorageInfo).catch(console.error);
  }, []);

  const handleStep1Next = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      // Generate unique 128-bit Crypto Vault Key Token & 12-Word Seed
      const generatedToken = await generateKeyToken();
      setTokenInfo(generatedToken);
      setStep(2);
    } catch (err: any) {
      setError(err.message || 'Failed to generate cryptographic token.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopyToken = () => {
    if (tokenInfo) {
      navigator.clipboard.writeText(tokenInfo.token);
      setCopiedToken(true);
      setTimeout(() => setCopiedToken(false), 2000);
    }
  };

  const handleCopySeed = () => {
    if (tokenInfo) {
      navigator.clipboard.writeText(tokenInfo.mnemonic.join(' '));
      setCopiedSeed(true);
      setTimeout(() => setCopiedSeed(false), 2000);
    }
  };

  const handleDownloadEmergencyKit = async () => {
    if (!tokenInfo) return;
    const textContent = generateEmergencyKitText(tokenInfo, storageInfo?.vaultPath);
    
    if (isDesktopApp()) {
      const result = await saveEmergencyKitDialog(textContent);
      if (result) {
        setDownloadSuccess(true);
        setHasConfirmedTokenSave(true);
        setTimeout(() => setDownloadSuccess(false), 3000);
        return;
      }
    }

    // Web fallback
    const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SecureVault-Emergency-Kit-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setDownloadSuccess(true);
    setHasConfirmedTokenSave(true);
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  const handleChangeStorageFolder = async () => {
    try {
      const folder = await openFolderPicker();
      if (folder) {
        const updated = await changeVaultFolder(folder, false);
        setStorageInfo(updated);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to select storage directory');
    }
  };

  const handleFinalInitialize = async () => {
    if (!tokenInfo) return;
    setLoading(true);
    setError('');

    try {
      const initialVault: VaultData = {
        version: 2,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        keyTokenFingerprint: tokenInfo.tokenFingerprint,
        entries: []
      };

      const vaultJson = JSON.stringify(initialVault);
      // Encrypt with combined master password + Key Token
      const encrypted = await encryptVault(password, vaultJson, tokenInfo.token);
      
      // Save directly to computer disk via Desktop Bridge & localStorage
      await saveVaultCiphertext(encrypted);

      // Save token metadata in localStorage for fast local unlock
      localStorage.setItem('vault.keyToken', JSON.stringify(tokenInfo));

      onSetupComplete(password, tokenInfo);
    } catch (err: any) {
      setError(err.message || 'Failed to initialize encrypted vault.');
    } finally {
      setLoading(false);
    }
  };

  const strength = estimateStrength(password);

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden transition-colors ${
      isDark ? 'bg-[#090b0e] text-zinc-100' : 'bg-slate-100 text-slate-900'
    }`}>
      <DesktopTitlebar isUnlocked={false} />

      <div className="flex-1 flex items-center justify-center p-4 relative overflow-y-auto">
        {/* Decorative backdrop glow */}
        <div className={`absolute w-[500px] h-[500px] rounded-full blur-3xl pointer-events-none -top-20 -right-20 ${
          isDark ? 'bg-indigo-600/10' : 'bg-indigo-500/10'
        }`} />
        <div className={`absolute w-[400px] h-[400px] rounded-full blur-3xl pointer-events-none -bottom-20 -left-20 ${
          isDark ? 'bg-purple-600/10' : 'bg-purple-500/10'
        }`} />

        <div className={`w-full max-w-xl border rounded-3xl p-6 sm:p-8 shadow-2xl backdrop-blur-xl desktop-window-shadow relative z-10 animate-in fade-in zoom-in-95 duration-200 my-auto ${
          isDark ? 'bg-zinc-900/90 border-zinc-800 text-zinc-100' : 'bg-white/95 border-slate-200 text-slate-800 shadow-slate-200/80'
        }`}>
          {/* Wizard Step Progress Header */}
          <div className="flex items-center justify-between mb-6 pb-4 border-b border-zinc-800/60">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-white shadow-md shadow-indigo-600/20">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h1 className={`text-base font-bold tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
                  {step === 1 && 'Step 1: Create Master Password'}
                  {step === 2 && 'Step 2: Save Crypto Key Token'}
                  {step === 3 && 'Step 3: Storage Location on Disk'}
                </h1>
                <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  {step === 1 && 'Set up your primary vault authentication password'}
                  {step === 2 && 'Hardware-grade recovery key token & 12-word seed phrase'}
                  {step === 3 && 'Confirm where your encrypted vault file is saved'}
                </p>
              </div>
            </div>

            {/* Step Indicators */}
            <div className="flex items-center gap-1.5 font-mono text-xs">
              <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] ${
                step >= 1 ? 'bg-indigo-600 text-white' : isDark ? 'bg-zinc-800 text-zinc-500' : 'bg-slate-200 text-slate-500'
              }`}>1</span>
              <div className={`w-3 h-0.5 ${step >= 2 ? 'bg-indigo-600' : isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
              <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] ${
                step >= 2 ? 'bg-indigo-600 text-white' : isDark ? 'bg-zinc-800 text-zinc-500' : 'bg-slate-200 text-slate-500'
              }`}>2</span>
              <div className={`w-3 h-0.5 ${step >= 3 ? 'bg-indigo-600' : isDark ? 'bg-zinc-800' : 'bg-slate-200'}`} />
              <span className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] ${
                step >= 3 ? 'bg-indigo-600 text-white' : isDark ? 'bg-zinc-800 text-zinc-500' : 'bg-slate-200 text-slate-500'
              }`}>3</span>
            </div>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-xs flex items-center gap-2 mb-4 animate-in fade-in">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* ================================================================= */}
          {/* STEP 1: Set Master Password */}
          {/* ================================================================= */}
          {step === 1 && (
            <form onSubmit={handleStep1Next} className="space-y-4">
              <div className="space-y-2">
                <label className={`block text-[11px] font-semibold uppercase tracking-wider ${
                  isDark ? 'text-zinc-400' : 'text-slate-600'
                }`}>
                  Master Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter a strong master password (min 8 chars)"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className={`w-full pl-4 pr-10 py-3 rounded-xl border text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono ${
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

                {password && (
                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-1 flex-1">
                      {[1, 2, 3, 4, 5].map((level) => (
                        <div
                          key={level}
                          className={`h-1.5 flex-1 rounded-full ${
                            level <= strength.score 
                              ? 'bg-indigo-500' 
                              : isDark ? 'bg-zinc-800' : 'bg-slate-200'
                          } transition-all`}
                        />
                      ))}
                    </div>
                    <span className={`text-[11px] font-mono ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                      {strength.label} Strength
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <label className={`block text-[11px] font-semibold uppercase tracking-wider ${
                  isDark ? 'text-zinc-400' : 'text-slate-600'
                }`}>
                  Confirm Master Password
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Confirm your master password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={`w-full px-4 py-3 rounded-xl border text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono ${
                    isDark 
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                  }`}
                  disabled={loading}
                />
              </div>

              <button
                type="submit"
                disabled={loading || !password || !confirm}
                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs tracking-wide shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer mt-4"
              >
                <span>Continue to Crypto Key Token</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              {/* Restore existing vault callout */}
              <div className={`mt-5 pt-4 border-t flex items-center justify-between text-xs ${
                isDark ? 'border-zinc-800/80 text-zinc-400' : 'border-slate-200 text-slate-500'
              }`}>
                <button
                  type="button"
                  onClick={onOpenRestore}
                  className={`flex items-center gap-2 font-medium transition-colors ${
                    isDark ? 'text-indigo-400 hover:text-indigo-300' : 'text-indigo-600 hover:text-indigo-700'
                  }`}
                >
                  <Upload className="w-4 h-4" />
                  <span>Already have a backup & Key Token? Restore Vault</span>
                </button>
              </div>
            </form>
          )}

          {/* ================================================================= */}
          {/* STEP 2: Crypto Vault Key Token & Seed Phrase */}
          {/* ================================================================= */}
          {step === 2 && tokenInfo && (
            <div className="space-y-4 animate-in fade-in">
              <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="leading-relaxed">
                  <strong>Crypto Vault Recovery Factor:</strong> This 128-bit Key Token and 12-word seed phrase is your disaster recovery key. If you ever delete this app or format your computer, you will need it to restore your backup files.
                </span>
              </div>

              {/* Token Box */}
              <div className={`p-4 rounded-2xl border space-y-2 ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    Crypto Vault Key Token
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyToken}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-600/15 text-indigo-400 hover:bg-indigo-600/25 border border-indigo-500/30 transition-all cursor-pointer"
                  >
                    {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedToken ? 'Copied Token' : 'Copy'}</span>
                  </button>
                </div>
                <div className={`p-2.5 rounded-xl border font-mono text-xs font-bold tracking-wider select-all break-all ${
                  isDark ? 'bg-zinc-900 text-indigo-300 border-zinc-800' : 'bg-white text-indigo-700 border-slate-200'
                }`}>
                  {tokenInfo.token}
                </div>
              </div>

              {/* 12-Word Seed Phrase */}
              <div className={`p-4 rounded-2xl border space-y-2.5 ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    12-Word Recovery Seed Phrase
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySeed}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                      isDark ? 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800 text-zinc-300' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                    }`}
                  >
                    {copiedSeed ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedSeed ? 'Copied' : 'Copy All'}</span>
                  </button>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5">
                  {tokenInfo.mnemonic.map((word, idx) => (
                    <div
                      key={idx}
                      className={`px-2 py-1 rounded-lg border flex items-center gap-1.5 text-[11px] font-mono ${
                        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-200' : 'bg-white border-slate-200 text-slate-800'
                      }`}
                    >
                      <span className={`text-[9px] ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                        {(idx + 1).toString().padStart(2, '0')}.
                      </span>
                      <span className="font-semibold text-indigo-400">{word}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Emergency Kit Download Button */}
              <button
                type="button"
                onClick={handleDownloadEmergencyKit}
                className={`w-full py-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold transition-all cursor-pointer ${
                  downloadSuccess 
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                    : (isDark ? 'bg-zinc-950 border-zinc-800 hover:border-zinc-700 text-zinc-200' : 'bg-slate-50 border-slate-300 hover:bg-slate-100 text-slate-800')
                }`}
              >
                {downloadSuccess ? <Check className="w-4 h-4" /> : <Download className="w-4 h-4 text-indigo-500" />}
                <span>{downloadSuccess ? 'Emergency Recovery Kit Saved!' : 'Download Emergency Recovery Kit (.txt)'}</span>
              </button>

              {/* Confirmation Checkbox */}
              <label className="flex items-center gap-3 p-2 rounded-xl cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={hasConfirmedTokenSave}
                  onChange={(e) => setHasConfirmedTokenSave(e.target.checked)}
                  className="w-4 h-4 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600"
                />
                <span className={`text-xs ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
                  I have saved my Crypto Key Token and understand it cannot be recovered if lost.
                </span>
              </label>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className={`px-4 py-3 rounded-xl border text-xs font-medium transition-colors ${
                    isDark ? 'border-zinc-800 hover:bg-zinc-800 text-zinc-400' : 'border-slate-300 hover:bg-slate-100 text-slate-600'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!hasConfirmedTokenSave}
                  onClick={() => setStep(3)}
                  className="flex-1 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  <span>Continue to Storage Location</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* STEP 3: Storage Location on Disk Confirmation */}
          {/* ================================================================= */}
          {step === 3 && (
            <div className="space-y-4 animate-in fade-in">
              <div className={`p-4 rounded-2xl border space-y-3 ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    Vault File Destination on this PC
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-indigo-950/60 border border-indigo-800/80 text-indigo-400">
                    {storageInfo?.isDefault ? 'Default OS AppData' : 'Custom Folder'}
                  </span>
                </div>

                <div className={`p-3 rounded-xl border font-mono text-xs break-all select-all ${
                  isDark ? 'bg-zinc-900 text-zinc-200 border-zinc-800' : 'bg-white text-slate-800 border-slate-200'
                }`}>
                  {storageInfo?.vaultPath || 'OS AppData Directory'}
                </div>

                <div className="flex items-center justify-between">
                  <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    You can change this storage directory anytime in Settings.
                  </p>
                  {isDesktopApp() && (
                    <button
                      type="button"
                      onClick={handleChangeStorageFolder}
                      className="text-xs text-indigo-500 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                    >
                      <FolderOpen className="w-3.5 h-3.5" />
                      <span>Change Folder</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Ready to Initialize Banner */}
              <div className="p-3.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-xs flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>
                  Ready to initialize zero-knowledge vault using Argon2id (64MB memory-hard) and AES-256-GCM encryption.
                </span>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className={`px-4 py-3.5 rounded-xl border text-xs font-medium transition-colors ${
                    isDark ? 'border-zinc-800 hover:bg-zinc-800 text-zinc-400' : 'border-slate-300 hover:bg-slate-100 text-slate-600'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={handleFinalInitialize}
                  className="flex-1 py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/30 transition-all cursor-pointer"
                >
                  {loading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Deriving Argon2id Key & Encrypting...</span>
                    </>
                  ) : (
                    <>
                      <KeyRound className="w-4 h-4" />
                      <span>Initialize & Encrypt Vault</span>
                      <CheckCircle2 className="w-4 h-4 ml-1" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Quick share button */}
          <div className={`mt-6 pt-4 border-t flex items-center justify-between text-xs ${
            isDark ? 'border-zinc-800/80 text-zinc-400' : 'border-slate-200 text-slate-500'
          }`}>
            <button 
              onClick={onOpenYopass}
              className={`flex items-center gap-1.5 transition-colors group ${
                isDark ? 'hover:text-indigo-400' : 'hover:text-indigo-600'
              }`}
            >
              <Share2 className="w-3.5 h-3.5 text-zinc-400 group-hover:text-indigo-500" />
              <span>One-Time Secret Share (Yopass)</span>
            </button>
            <span className="text-[11px] font-mono text-zinc-500">SecureVault v2.4 Desktop</span>
          </div>
        </div>
      </div>
    </div>
  );
}
