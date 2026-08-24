import { useState } from 'react';
import { generateShareData } from '../lib/crypto';
import { X, Copy, Check, Share2, Link, Clock, ShieldCheck, QrCode, Lock } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export function ShareModal({ secret = '', onClose }: { secret?: string, onClose: () => void }) {
  const { isDark } = useTheme();
  const [inputValue, setInputValue] = useState(secret);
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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className={`w-full max-w-lg border rounded-2xl shadow-2xl overflow-hidden desktop-window-shadow ${
        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-slate-200 text-slate-800'
      }`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between ${
          isDark ? 'border-zinc-800 bg-zinc-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
              isDark ? 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400' : 'bg-indigo-50 border-indigo-200 text-indigo-600'
            }`}>
              <Share2 className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`font-semibold text-sm ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>Secure Ephemeral Share</h3>
              <p className={`text-[11px] ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>Zero-knowledge client-encrypted payload link</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
              isDark ? 'hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200' : 'hover:bg-slate-100 text-slate-400 hover:text-slate-700'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {!shareLink ? (
            <div className="space-y-4">
              <div>
                <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-2 ${
                  isDark ? 'text-zinc-400' : 'text-slate-600'
                }`}>
                  Secret Content to Encrypt
                </label>
                <textarea
                  value={inputValue}
                  onChange={e => setInputValue(e.target.value)}
                  placeholder="Paste confidential password, token, or memo..."
                  rows={4}
                  className={`w-full px-4 py-3 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 transition-colors font-mono leading-relaxed resize-none ${
                    isDark 
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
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
                    isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <option value="3600000">1 Hour (Recommended)</option>
                  <option value="86400000">24 Hours</option>
                  <option value="604800000">7 Days</option>
                  <option value="never">Never (Indefinite until burned)</option>
                </select>
              </div>

              <div className={`p-3.5 rounded-xl border text-[11px] flex items-start gap-2.5 ${
                isDark ? 'bg-zinc-950 border-zinc-800/80 text-zinc-400' : 'bg-slate-50 border-slate-200 text-slate-600'
              }`}>
                <ShieldCheck className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                <span>
                  The secret is encrypted directly on your desktop machine with AES-256-GCM. The decryption key is embedded solely in the URL fragment (<code className={isDark ? 'text-zinc-300' : 'text-slate-800 font-semibold'}>#hash</code>) and never transmitted to any server.
                </span>
              </div>

              <button
                onClick={handleGenerateLink}
                disabled={!inputValue || loading}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white font-medium text-xs flex items-center justify-center gap-2 shadow-sm transition-all cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{loading ? 'Encrypting Payload...' : 'Generate Encrypted Link'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className={`p-4 rounded-xl border space-y-3 text-center ${
                isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
              }`}>
                <div className="w-10 h-10 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-500 flex items-center justify-center mx-auto">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h4 className={`text-sm font-semibold ${isDark ? 'text-zinc-200' : 'text-slate-900'}`}>Encrypted One-Time Link Ready</h4>
                  <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>Send this link to the recipient. Once opened, it burns automatically.</p>
                </div>

                <div className="flex gap-2 pt-2">
                  <input
                    type="text"
                    readOnly
                    value={shareLink}
                    className={`flex-1 px-3 py-2 rounded-xl border text-xs font-mono focus:outline-none truncate ${
                      isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-300' : 'bg-white border-slate-200 text-slate-800'
                    }`}
                  />
                  <button
                    onClick={handleCopy}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0 shadow-sm"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <button
                onClick={() => {
                  setShareLink(null);
                  setInputValue('');
                }}
                className={`w-full py-2.5 rounded-xl text-xs font-medium transition-colors ${
                  isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
                }`}
              >
                Create Another Link
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
