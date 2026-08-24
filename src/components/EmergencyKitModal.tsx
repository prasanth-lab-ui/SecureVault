import React, { useState } from 'react';
import { Shield, Key, Copy, Check, Download, Printer, X, AlertTriangle, FileText, CheckCircle2, Lock } from 'lucide-react';
import { KeyTokenInfo } from '../types';
import { generateEmergencyKitText } from '../lib/crypto';
import { saveEmergencyKitDialog, isDesktopApp } from '../lib/desktopBridge';
import { useTheme } from '../context/ThemeContext';

interface EmergencyKitModalProps {
  tokenInfo: KeyTokenInfo;
  vaultPath?: string;
  onClose: () => void;
}

export function EmergencyKitModal({ tokenInfo, vaultPath, onClose }: EmergencyKitModalProps) {
  const { isDark } = useTheme();
  const [copiedToken, setCopiedToken] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

  const handleCopyToken = () => {
    navigator.clipboard.writeText(tokenInfo.token);
    setCopiedToken(true);
    setTimeout(() => setCopiedToken(false), 2500);
  };

  const handleCopySeed = () => {
    navigator.clipboard.writeText(tokenInfo.mnemonic.join(' '));
    setCopiedSeed(true);
    setTimeout(() => setCopiedSeed(false), 2500);
  };

  const handleDownloadKit = async () => {
    const textContent = generateEmergencyKitText(tokenInfo, vaultPath);
    
    if (isDesktopApp()) {
      const result = await saveEmergencyKitDialog(textContent);
      if (result) {
        setDownloadSuccess(true);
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
    setTimeout(() => setDownloadSuccess(false), 3000);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
      <div className={`w-full max-w-2xl border rounded-3xl shadow-2xl overflow-hidden desktop-window-shadow max-h-[90vh] flex flex-col ${
        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-slate-200 text-slate-800'
      }`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between shrink-0 ${
          isDark ? 'border-zinc-800 bg-zinc-950/70' : 'border-slate-200 bg-slate-50/90'
        }`}>
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center shadow-md text-white">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`font-bold text-sm tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
                SecureVault Emergency Recovery Kit
              </h3>
              <p className={`text-[11px] ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                Crypto Vault Key Token & 12-Word Seed Recovery Phrase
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

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Notice Banner */}
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-xs flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <h4 className="font-semibold text-xs mb-0.5">Important Disaster Recovery Key</h4>
              <p className="text-[11px] leading-relaxed text-amber-400/90">
                If you ever delete this application, format your computer, or move to a new PC, this <strong>Crypto Key Token</strong> along with your Master Password is required to decrypt and restore your encrypted <code className="font-mono text-amber-300">.svault</code> backups.
              </p>
            </div>
          </div>

          {/* Key Token Card */}
          <div className={`p-4 rounded-2xl border space-y-2.5 ${
            isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                Crypto Recovery Key Token
              </span>
              <button
                onClick={handleCopyToken}
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-indigo-600/15 text-indigo-400 hover:bg-indigo-600/25 border border-indigo-500/30 transition-all cursor-pointer"
              >
                {copiedToken ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedToken ? 'Copied Token' : 'Copy Token'}</span>
              </button>
            </div>

            <div className={`p-3 rounded-xl border font-mono text-sm font-bold tracking-wider select-all break-all ${
              isDark ? 'bg-zinc-900/90 border-zinc-800 text-indigo-300' : 'bg-white border-slate-200 text-indigo-700'
            }`}>
              {tokenInfo.token}
            </div>

            <div className="flex items-center justify-between text-[11px] text-zinc-500">
              <span>Token Fingerprint: <span className="font-mono text-zinc-400 font-semibold">{tokenInfo.tokenFingerprint}</span></span>
              <span>128-bit Cryptographic Salt</span>
            </div>
          </div>

          {/* 12-Word Recovery Seed Phrase */}
          <div className={`p-4 rounded-2xl border space-y-3 ${
            isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-bold uppercase tracking-wider ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                12-Word Mnemonic Seed Phrase
              </span>
              <button
                onClick={handleCopySeed}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                  isDark ? 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800 text-zinc-300' : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700'
                }`}
              >
                {copiedSeed ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSeed ? 'Copied Phrase' : 'Copy All Words'}</span>
              </button>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {tokenInfo.mnemonic.map((word, idx) => (
                <div
                  key={idx}
                  className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-2 text-xs font-mono select-all ${
                    isDark ? 'bg-zinc-900/80 border-zinc-800 text-zinc-200' : 'bg-white border-slate-200 text-slate-800'
                  }`}
                >
                  <span className={`text-[10px] ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                    {(idx + 1).toString().padStart(2, '0')}.
                  </span>
                  <span className="font-semibold text-indigo-400">{word}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Storage Details */}
          {vaultPath && (
            <div className={`p-3.5 rounded-2xl border text-xs space-y-1 ${
              isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-400' : 'bg-slate-50 border-slate-200 text-slate-600'
            }`}>
              <div className="flex items-center justify-between">
                <span className="font-semibold">Vault File Storage Location:</span>
                <span className="font-mono text-[11px] text-emerald-500 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Active
                </span>
              </div>
              <p className="font-mono text-[11px] break-all text-zinc-300">
                {vaultPath}
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer Actions */}
        <div className={`px-6 py-4 border-t flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0 ${
          isDark ? 'border-zinc-800 bg-zinc-950/80' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handlePrint}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-center gap-2 transition-all cursor-pointer ${
                isDark ? 'border-zinc-800 hover:bg-zinc-800 text-zinc-300' : 'border-slate-300 hover:bg-slate-100 text-slate-700'
              }`}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print Kit</span>
            </button>
            <button
              onClick={handleDownloadKit}
              className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center justify-center gap-2 transition-all cursor-pointer shadow-md shadow-indigo-600/30"
            >
              {downloadSuccess ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
              <span>{downloadSuccess ? 'Emergency Kit Saved!' : 'Download Emergency Kit (.txt)'}</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className={`w-full sm:w-auto px-5 py-2.5 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
              isDark ? 'border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200' : 'border-slate-200 hover:bg-slate-200 text-slate-600'
            }`}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
