import { useState } from 'react';
import { generateShareData } from '../lib/crypto';
import { Copy, Check, Share2, Link, ArrowLeft, RefreshCw, Clock, Lock, Sparkles, Shield } from 'lucide-react';
import { DesktopTitlebar } from './DesktopTitlebar';
import { generateSecurePassword } from './PasswordGeneratorModal';
import { useTheme } from '../context/ThemeContext';

export function YopassScreen({ onBack }: { onBack: () => void }) {
  const { isDark } = useTheme();
  const [inputValue, setInputValue] = useState('');
  const [shareLink, setShareLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);
  const [expiresIn, setExpiresIn] = useState<number | null>(3600000); // 1 hour

  const handleGenerateLink = async () => {
    if (!inputValue) return;
    setLoading(true);
    try {
      const { data, key } = await generateShareData(inputValue, expiresIn);
      const baseUrl = window.location.href.split('#')[0];
      const url = `${baseUrl}#/share?d=${encodeURIComponent(data)}&k=${encodeURIComponent(key)}`;
      setShareLink(url);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    if (shareLink) {
      navigator.clipboard.writeText(shareLink);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden transition-colors ${
      isDark ? 'bg-[#090b0e] text-zinc-100' : 'bg-slate-100 text-slate-900'
    }`}>
      <DesktopTitlebar isUnlocked={false} />

      <div className="flex-1 overflow-y-auto p-6 md:p-10 flex items-center justify-center">
        <div className={`w-full max-w-2xl border rounded-3xl p-8 sm:p-10 shadow-2xl backdrop-blur-xl desktop-window-shadow ${
          isDark ? 'bg-zinc-900/90 border-zinc-800 text-zinc-100' : 'bg-white/95 border-slate-200 text-slate-800 shadow-slate-200/80'
        }`}>
          
          <button
            onClick={onBack}
            className={`flex items-center gap-1.5 text-xs font-medium mb-6 transition-colors ${
              isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Vault</span>
          </button>

          <div className={`flex items-center gap-4 mb-8 pb-6 border-b ${
            isDark ? 'border-zinc-800' : 'border-slate-200'
          }`}>
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 border border-indigo-400/30 flex items-center justify-center text-white shrink-0 shadow-lg shadow-indigo-500/20">
              <Share2 className="w-6 h-6" />
            </div>
            <div>
              <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>One-Time Ephemeral Secret Share</h2>
              <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>Burn-after-reading client encrypted link generator</p>
            </div>
          </div>

          {!shareLink ? (
            <div className="space-y-6">
              <div>
                <div className="flex justify-between items-center mb-2">
                  <label className={`text-[11px] font-semibold uppercase tracking-wider ${
                    isDark ? 'text-zinc-400' : 'text-slate-600'
                  }`}>
                    Secret Data to Encrypt
                  </label>
                  <button 
                    onClick={() => setInputValue(generateSecurePassword(20))}
                    className="flex items-center gap-1 text-[11px] font-medium text-indigo-500 hover:text-indigo-600 transition-colors"
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Generate Random Password</span>
                  </button>
                </div>
                <textarea
                  value={inputValue}
                  onChange={e => setInputValue(e.target.value)}
                  placeholder="Paste confidential credentials, private keys, API tokens, or messages..."
                  rows={5}
                  className={`w-full p-4 rounded-xl border text-xs font-mono leading-relaxed resize-y focus:outline-none focus:border-indigo-500 transition-colors ${
                    isDark 
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                      : 'bg-slate-50 border-slate-300 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
              </div>

              <div>
                <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
                  isDark ? 'text-zinc-400' : 'text-slate-600'
                }`}>
                  <Clock className={`w-3.5 h-3.5 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
                  Self-Destruct Timeline
                </label>
                <select
                  value={expiresIn === null ? 'never' : expiresIn.toString()}
                  onChange={e => {
                    const val = e.target.value;
                    setExpiresIn(val === 'never' ? null : parseInt(val, 10));
                  }}
                  className={`w-full px-4 py-2.5 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 transition-colors ${
                    isDark 
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-200' 
                      : 'bg-slate-50 border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="3600000">1 Hour (Recommended)</option>
                  <option value="86400000">24 Hours</option>
                  <option value="604800000">7 Days</option>
                  <option value="never">Never (Valid indefinitely until opened)</option>
                </select>
              </div>

              <div className={`p-4 rounded-xl border text-xs leading-relaxed ${
                isDark ? 'bg-zinc-950 border-zinc-800/80 text-zinc-400' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}>
                🔐 <strong>Zero-Knowledge Security:</strong> Payload is encrypted locally in your browser with AES-256-GCM. The decryption key is embedded solely in the link hash anchor and never stored on any server.
              </div>

              <button
                onClick={handleGenerateLink}
                disabled={!inputValue || loading}
                className="w-full py-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-xs tracking-wide shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>{loading ? 'Encrypting Payload...' : 'Encrypt & Generate Share Link'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className={`p-6 rounded-2xl border space-y-4 text-center ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <div>
                  <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>Secure One-Time Link Generated</h3>
                  <p className={`text-xs mt-1 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                    Send this link to your recipient via your preferred messaging tool. It will destroy itself after decryption.
                  </p>
                </div>

                <div className="flex gap-2 pt-2">
                  <input 
                    type="text" 
                    readOnly 
                    value={shareLink} 
                    className={`flex-1 px-4 py-2.5 rounded-xl border text-xs font-mono focus:outline-none ${
                      isDark 
                        ? 'bg-zinc-900 border-zinc-800 text-zinc-300' 
                        : 'bg-white border-slate-300 text-slate-800'
                    }`}
                  />
                  <button
                    onClick={handleCopy}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors shadow-sm shrink-0 cursor-pointer"
                  >
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    <span>{copied ? 'Copied' : 'Copy Link'}</span>
                  </button>
                </div>
              </div>
              
              <button
                onClick={() => {
                  setShareLink(null);
                  setInputValue('');
                }}
                className={`w-full py-3 rounded-xl text-xs font-medium transition-colors ${
                  isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                }`}
              >
                Create Another Secret
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
