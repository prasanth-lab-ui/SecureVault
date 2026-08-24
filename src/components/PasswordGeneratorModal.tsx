import { useState } from 'react';
import { X, Copy, Check, RefreshCw, Sliders, Shield, Sparkles, KeyRound } from 'lucide-react';
import { estimateStrength } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';

export function generateSecurePassword(
  length: number = 20,
  options: {
    upper: boolean;
    lower: boolean;
    numbers: boolean;
    symbols: boolean;
    avoidAmbiguous: boolean;
  } = {
    upper: true,
    lower: true,
    numbers: true,
    symbols: true,
    avoidAmbiguous: false,
  }
) {
  let lowerChars = 'abcdefghijklmnopqrstuvwxyz';
  let upperChars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let numberChars = '0123456789';
  let symbolChars = '!@#$%^&*()_+-=[]{}|;:,.<>?';

  if (options.avoidAmbiguous) {
    lowerChars = lowerChars.replace(/[il]/g, '');
    upperChars = upperChars.replace(/[IO]/g, '');
    numberChars = numberChars.replace(/[01]/g, '');
    symbolChars = symbolChars.replace(/[|;:,.<>]/g, '');
  }

  let charset = '';
  if (options.lower) charset += lowerChars;
  if (options.upper) charset += upperChars;
  if (options.numbers) charset += numberChars;
  if (options.symbols) charset += symbolChars;

  if (!charset) charset = lowerChars;

  const array = new Uint32Array(length);
  window.crypto.getRandomValues(array);

  let result = '';
  for (let i = 0; i < length; i++) {
    result += charset[array[i] % charset.length];
  }
  return result;
}

const PASSPHRASE_WORDS = [
  'apple', 'bridge', 'castle', 'dragon', 'eagle', 'forest', 'galaxy', 'harbor',
  'island', 'jungle', 'knight', 'lemon', 'matrix', 'nebula', 'ocean', 'planet',
  'quantum', 'river', 'shadow', 'timber', 'unity', 'vector', 'winter', 'xenon',
  'yellow', 'zenith', 'beacon', 'cosmos', 'delta', 'echo', 'falcon', 'glacier',
  'horizon', 'ignite', 'jasper', 'kinetic', 'lunar', 'meteor', 'nexus', 'orbit',
  'prism', 'radar', 'safari', 'thunder', 'ultra', 'vortex', 'whisper', 'yonder'
];

export function generatePassphrase(words = 4, separator = '-') {
  const array = new Uint32Array(words);
  window.crypto.getRandomValues(array);
  return Array.from(array)
    .map(val => PASSPHRASE_WORDS[val % PASSPHRASE_WORDS.length])
    .join(separator);
}

interface PasswordGeneratorModalProps {
  onClose: () => void;
  onSelectPassword?: (password: string) => void;
}

export function PasswordGeneratorModal({ onClose, onSelectPassword }: PasswordGeneratorModalProps) {
  const [mode, setMode] = useState<'random' | 'passphrase' | 'pin'>('random');
  const [length, setLength] = useState(20);
  const [passphraseWords, setPassphraseWords] = useState(4);
  const [pinLength, setPinLength] = useState(6);
  const [options, setOptions] = useState({
    upper: true,
    lower: true,
    numbers: true,
    symbols: true,
    avoidAmbiguous: false,
  });
  const [generated, setGenerated] = useState<string>(() => generateSecurePassword(20));
  const [copied, setCopied] = useState(false);

  const handleRegenerate = () => {
    if (mode === 'random') {
      setGenerated(generateSecurePassword(length, options));
    } else if (mode === 'passphrase') {
      setGenerated(generatePassphrase(passphraseWords));
    } else {
      const pinArray = new Uint32Array(pinLength);
      window.crypto.getRandomValues(pinArray);
      setGenerated(Array.from(pinArray).map(v => (v % 10).toString()).join(''));
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generated);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const { isDark } = useTheme();
  const strength = estimateStrength(generated);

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
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`font-semibold text-sm ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>Password Studio</h3>
              <p className={`text-[11px] ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>Cryptographically secure PRNG generator</p>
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
        <div className="p-6 space-y-6">
          {/* Mode Switcher */}
          <div className={`grid grid-cols-3 gap-1 p-1 border rounded-xl text-xs font-medium ${
            isDark ? 'bg-zinc-950 border-zinc-800/80' : 'bg-slate-100 border-slate-200'
          }`}>
            <button
              onClick={() => { setMode('random'); setGenerated(generateSecurePassword(length, options)); }}
              className={`py-1.5 rounded-lg transition-all ${
                mode === 'random' 
                  ? isDark ? 'bg-zinc-800 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm' 
                  : isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Password
            </button>
            <button
              onClick={() => { setMode('passphrase'); setGenerated(generatePassphrase(passphraseWords)); }}
              className={`py-1.5 rounded-lg transition-all ${
                mode === 'passphrase' 
                  ? isDark ? 'bg-zinc-800 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm' 
                  : isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Passphrase
            </button>
            <button
              onClick={() => { 
                setMode('pin'); 
                const pinArray = new Uint32Array(pinLength);
                window.crypto.getRandomValues(pinArray);
                setGenerated(Array.from(pinArray).map(v => (v % 10).toString()).join(''));
              }}
              className={`py-1.5 rounded-lg transition-all ${
                mode === 'pin' 
                  ? isDark ? 'bg-zinc-800 text-white shadow-sm' : 'bg-white text-slate-900 shadow-sm' 
                  : isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              PIN Code
            </button>
          </div>

          {/* Generated Result Display */}
          <div className={`relative p-4 rounded-xl border flex flex-col gap-3 group ${
            isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className={`font-mono text-base font-semibold break-all select-all tracking-wider py-1 ${
              isDark ? 'text-indigo-300' : 'text-indigo-600'
            }`}>
              {generated}
            </div>

            {/* Strength Meter */}
            <div className={`flex items-center justify-between gap-3 pt-2 border-t text-xs ${
              isDark ? 'border-zinc-800/80' : 'border-slate-200'
            }`}>
              <div className="flex items-center gap-1.5 flex-1 max-w-[160px]">
                {[1, 2, 3, 4, 5].map((lvl) => (
                  <div
                    key={lvl}
                    className={`h-1.5 flex-1 rounded-full ${
                      lvl <= strength.score 
                        ? 'bg-indigo-500' 
                        : isDark ? 'bg-zinc-800' : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span className={`text-[11px] font-mono ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  {strength.label} Entropy
                </span>
                <button
                  onClick={handleRegenerate}
                  title="Generate New"
                  className={`p-1.5 rounded-lg transition-colors ${
                    isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white' : 'bg-slate-200 hover:bg-slate-300 text-slate-700 hover:text-slate-900'
                  }`}
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Controls */}
          {mode === 'random' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <div className={`flex justify-between text-xs font-medium ${
                  isDark ? 'text-zinc-300' : 'text-slate-700'
                }`}>
                  <span>Length</span>
                  <span className="font-mono text-indigo-500 font-semibold">{length} characters</span>
                </div>
                <input
                  type="range"
                  min="8"
                  max="64"
                  value={length}
                  onChange={(e) => {
                    const newLen = parseInt(e.target.value, 10);
                    setLength(newLen);
                    setGenerated(generateSecurePassword(newLen, options));
                  }}
                  className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-indigo-500 ${
                    isDark ? 'bg-zinc-800' : 'bg-slate-200'
                  }`}
                />
              </div>

              {/* Toggles */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <label className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                  isDark 
                    ? 'bg-zinc-950/50 border-zinc-800/80 hover:border-zinc-700 text-zinc-300' 
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                }`}>
                  <input
                    type="checkbox"
                    checked={options.upper}
                    onChange={(e) => {
                      const next = { ...options, upper: e.target.checked };
                      setOptions(next);
                      setGenerated(generateSecurePassword(length, next));
                    }}
                    className="rounded bg-zinc-800 border-zinc-700 text-indigo-600 focus:ring-0"
                  />
                  <span>Uppercase (A-Z)</span>
                </label>
                <label className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                  isDark 
                    ? 'bg-zinc-950/50 border-zinc-800/80 hover:border-zinc-700 text-zinc-300' 
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                }`}>
                  <input
                    type="checkbox"
                    checked={options.lower}
                    onChange={(e) => {
                      const next = { ...options, lower: e.target.checked };
                      setOptions(next);
                      setGenerated(generateSecurePassword(length, next));
                    }}
                    className="rounded bg-zinc-800 border-zinc-700 text-indigo-600 focus:ring-0"
                  />
                  <span>Lowercase (a-z)</span>
                </label>
                <label className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                  isDark 
                    ? 'bg-zinc-950/50 border-zinc-800/80 hover:border-zinc-700 text-zinc-300' 
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                }`}>
                  <input
                    type="checkbox"
                    checked={options.numbers}
                    onChange={(e) => {
                      const next = { ...options, numbers: e.target.checked };
                      setOptions(next);
                      setGenerated(generateSecurePassword(length, next));
                    }}
                    className="rounded bg-zinc-800 border-zinc-700 text-indigo-600 focus:ring-0"
                  />
                  <span>Numbers (0-9)</span>
                </label>
                <label className={`flex items-center gap-2 p-2.5 rounded-lg border cursor-pointer ${
                  isDark 
                    ? 'bg-zinc-950/50 border-zinc-800/80 hover:border-zinc-700 text-zinc-300' 
                    : 'bg-slate-50 border-slate-200 hover:border-slate-300 text-slate-700'
                }`}>
                  <input
                    type="checkbox"
                    checked={options.symbols}
                    onChange={(e) => {
                      const next = { ...options, symbols: e.target.checked };
                      setOptions(next);
                      setGenerated(generateSecurePassword(length, next));
                    }}
                    className="rounded bg-zinc-800 border-zinc-700 text-indigo-600 focus:ring-0"
                  />
                  <span>Symbols (!@#$)</span>
                </label>
              </div>
            </div>
          )}

          {mode === 'passphrase' && (
            <div className="space-y-2">
              <div className={`flex justify-between text-xs font-medium ${
                isDark ? 'text-zinc-300' : 'text-slate-700'
              }`}>
                <span>Number of Words</span>
                <span className="font-mono text-indigo-500 font-semibold">{passphraseWords} words</span>
              </div>
              <input
                type="range"
                min="3"
                max="8"
                value={passphraseWords}
                onChange={(e) => {
                  const words = parseInt(e.target.value, 10);
                  setPassphraseWords(words);
                  setGenerated(generatePassphrase(words));
                }}
                className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-indigo-500 ${
                  isDark ? 'bg-zinc-800' : 'bg-slate-200'
                }`}
              />
            </div>
          )}

          {mode === 'pin' && (
            <div className="space-y-2">
              <div className={`flex justify-between text-xs font-medium ${
                isDark ? 'text-zinc-300' : 'text-slate-700'
              }`}>
                <span>PIN Digits</span>
                <span className="font-mono text-indigo-500 font-semibold">{pinLength} digits</span>
              </div>
              <input
                type="range"
                min="4"
                max="12"
                value={pinLength}
                onChange={(e) => {
                  const digits = parseInt(e.target.value, 10);
                  setPinLength(digits);
                  const pinArray = new Uint32Array(digits);
                  window.crypto.getRandomValues(pinArray);
                  setGenerated(Array.from(pinArray).map(v => (v % 10).toString()).join(''));
                }}
                className={`w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-indigo-500 ${
                  isDark ? 'bg-zinc-800' : 'bg-slate-200'
                }`}
              />
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className={`px-6 py-4 border-t flex items-center justify-end gap-3 ${
          isDark ? 'border-zinc-800 bg-zinc-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <button
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
              isDark ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200'
            }`}
          >
            Cancel
          </button>
          <button
            onClick={handleCopy}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
              isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
            }`}
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied!' : 'Copy to Clipboard'}</span>
          </button>
          {onSelectPassword && (
            <button
              onClick={() => {
                onSelectPassword(generated);
                onClose();
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium transition-colors shadow-sm"
            >
              <span>Use in Form</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
