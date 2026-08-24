import { useState, useEffect } from 'react';
import { decryptShareData } from '../lib/crypto';
import { Shield, Unlock, Copy, Check, Lock, AlertTriangle, ArrowLeft, Flame, Clock } from 'lucide-react';
import { DesktopTitlebar } from './DesktopTitlebar';
import { useTheme } from '../context/ThemeContext';

export function ReceiveScreen({ data, decryptionKey, onClose }: { data: string, decryptionKey: string, onClose: () => void }) {
  const { isDark } = useTheme();
  const [decryptedValue, setDecryptedValue] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [isDecrypting, setIsDecrypting] = useState(false);

  useEffect(() => {
    if (localStorage.getItem(`burned_${data}`)) {
      setError('This secure payload link has already been opened and destroyed (burn-after-reading).');
    }
  }, [data]);

  const handleDecrypt = async () => {
    setIsDecrypting(true);
    setError('');
    try {
      if (localStorage.getItem(`burned_${data}`)) {
        throw new Error('This secure link has already been opened and destroyed.');
      }
      
      // Small smooth delay for decryption
      await new Promise(resolve => setTimeout(resolve, 400));
      const result = await decryptShareData(decodeURIComponent(data), decodeURIComponent(decryptionKey));
      setDecryptedValue(result);
      
      // Burn it locally
      localStorage.setItem(`burned_${data}`, 'true');
      
      // Remove hash from window location to prevent accidental replay
      window.history.replaceState(null, '', window.location.pathname);
    } catch (e: any) {
      setError(e.message || 'Failed to decrypt payload. The link might be expired, corrupted, or burned.');
    } finally {
      setIsDecrypting(false);
    }
  };

  const handleCopy = () => {
    if (decryptedValue) {
      navigator.clipboard.writeText(decryptedValue);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden transition-colors ${
      isDark ? 'bg-[#090b0e] text-zinc-100' : 'bg-slate-100 text-slate-900'
    }`}>
      <DesktopTitlebar isUnlocked={false} />

      <div className="flex-1 flex items-center justify-center p-4 relative overflow-hidden">
        <div className={`w-full max-w-xl border rounded-3xl p-8 sm:p-10 shadow-2xl backdrop-blur-xl desktop-window-shadow relative z-10 animate-in fade-in zoom-in-95 duration-200 ${
          isDark ? 'bg-zinc-900/90 border-zinc-800 text-zinc-100' : 'bg-white/95 border-slate-200 text-slate-800 shadow-slate-200/80'
        }`}>
          
          <div className="flex flex-col items-center text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 border border-indigo-400/30 flex items-center justify-center shadow-lg shadow-indigo-500/20 mb-4">
              <Shield className="w-8 h-8 text-white" />
            </div>
            <h1 className={`text-xl font-bold tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>Encrypted Delivery Payload</h1>
            <p className={`text-xs mt-1 max-w-sm ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
              End-to-end zero-knowledge client message. The key is in the URL hash.
            </p>
          </div>

          {!decryptedValue && !error && (
            <div className="space-y-6">
              <div className={`p-4 rounded-xl border text-xs space-y-2 ${
                isDark ? 'bg-zinc-950 border-zinc-800/80 text-zinc-300' : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}>
                <div className="flex items-center gap-2 text-indigo-500 font-medium">
                  <Flame className="w-4 h-4 text-amber-500" />
                  <span>Burn-After-Reading Protected</span>
                </div>
                <p className={`leading-relaxed ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                  Once you decrypt this message, the key token will be burned. Make sure you copy or record any required credentials immediately.
                </p>
              </div>

              <button
                onClick={handleDecrypt}
                disabled={isDecrypting}
                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs tracking-wide shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {isDecrypting ? (
                  <>
                    <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Decrypting AES-256-GCM...</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-4 h-4" />
                    <span>Decrypt Secure Payload</span>
                  </>
                )}
              </button>
            </div>
          )}

          {error && (
            <div className="space-y-6 text-center">
              <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 space-y-2">
                <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
                <h4 className="font-semibold text-sm">Unable to Decrypt</h4>
                <p className="text-xs opacity-90">{error}</p>
              </div>
              
              <button
                onClick={onClose}
                className={`px-6 py-2.5 rounded-xl text-xs font-medium transition-colors ${
                  isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                }`}
              >
                Go to Vault Dashboard
              </button>
            </div>
          )}

          {decryptedValue && (
            <div className="space-y-6">
              <div>
                <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
                  isDark ? 'text-zinc-400' : 'text-slate-600'
                }`}>
                  <Unlock className="w-3.5 h-3.5 text-emerald-500" />
                  Decrypted Secret Content
                </label>
                <div className="relative">
                  <textarea
                    readOnly
                    value={decryptedValue}
                    rows={5}
                    className={`w-full p-4 rounded-xl border text-sm font-mono resize-none focus:outline-none focus:border-indigo-500 leading-relaxed ${
                      isDark 
                        ? 'bg-zinc-950 border-zinc-800 text-zinc-100' 
                        : 'bg-slate-50 border-slate-300 text-slate-900'
                    }`}
                  />
                  <button
                    onClick={handleCopy}
                    className={`absolute top-3 right-3 p-2 rounded-lg border transition-colors ${
                      isDark 
                        ? 'bg-zinc-900 border-zinc-800 hover:bg-zinc-800 text-zinc-300 hover:text-white' 
                        : 'bg-white border-slate-200 hover:bg-slate-100 text-slate-700 hover:text-slate-900 shadow-sm'
                    }`}
                    title="Copy Secret"
                  >
                    {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
              
              <div className="flex items-center justify-between pt-2">
                <span className={`text-[11px] font-mono ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                  Payload Burned locally
                </span>
                <button
                  onClick={onClose}
                  className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-md transition-colors"
                >
                  Done
                </button>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
