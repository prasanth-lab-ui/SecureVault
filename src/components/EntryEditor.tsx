import React, { useState, useEffect } from 'react';
import { VaultEntry } from '../types';
import { 
  ArrowLeft, Save, RefreshCw, Eye, EyeOff, Sparkles, Globe, User, 
  Key, Tag, FileText, Server, Database, Code, Bitcoin, Shield, Star, X, Folder
} from 'lucide-react';
import { estimateStrength } from '../lib/utils';
import { generateSecurePassword, PasswordGeneratorModal } from './PasswordGeneratorModal';
import { useTheme } from '../context/ThemeContext';

const CATEGORIES = [
  { id: 'login', label: 'Login & Password', icon: Key },
  { id: 'secure_note', label: 'Secure Note', icon: FileText },
  { id: 'cloud', label: 'Cloud & Server', icon: Server },
  { id: 'api', label: 'API Key & Token', icon: Code },
  { id: 'database', label: 'Database Credential', icon: Database },
  { id: 'crypto', label: 'Crypto & Web3 Wallet', icon: Bitcoin },
];

export function EntryEditor({ 
  entry, 
  onSave, 
  onCancel,
  customCategories = []
}: { 
  entry?: VaultEntry;
  onSave: (entry: VaultEntry) => void;
  onCancel: () => void;
  customCategories?: { id: string; label: string }[];
}) {
  const [title, setTitle] = useState(entry?.title || '');
  const [username, setUsername] = useState(entry?.username || '');
  const [password, setPassword] = useState(entry?.password || '');
  const [url, setUrl] = useState(entry?.url || '');
  const [category, setCategory] = useState(entry?.category || 'login');
  const [notes, setNotes] = useState(entry?.notes || '');
  const [favorite, setFavorite] = useState(!!entry?.favorite);
  const [tags, setTags] = useState<string[]>(entry?.tags || []);
  const [tagInput, setTagInput] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [showGeneratorModal, setShowGeneratorModal] = useState(false);

  // Keyboard shortcut ⌘S / Ctrl+S to save, Esc to cancel
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        if (title && password) {
          submitEntry();
        }
      } else if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [title, username, password, url, category, notes, favorite, tags]);

  const submitEntry = () => {
    if (!title.trim() || !password) return;
    const newEntry: VaultEntry = {
      id: entry?.id || crypto.randomUUID(),
      title: title.trim(),
      username: username.trim(),
      password,
      url: url.trim(),
      category,
      notes,
      favorite,
      tags,
      trashed: false,
      createdAt: entry?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    onSave(newEntry);
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ',') && tagInput.trim()) {
      e.preventDefault();
      const clean = tagInput.trim().replace(/^#/, '');
      if (clean && !tags.includes(clean)) {
        setTags([...tags, clean]);
      }
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  const { isDark } = useTheme();
  const strength = estimateStrength(password);

  return (
    <div className={`flex-1 flex flex-col h-full overflow-y-auto ${
      isDark ? 'bg-zinc-950 text-zinc-100' : 'bg-slate-50 text-slate-800'
    }`}>
      {showGeneratorModal && (
        <PasswordGeneratorModal
          onClose={() => setShowGeneratorModal(false)}
          onSelectPassword={(newPwd) => setPassword(newPwd)}
        />
      )}

      {/* Top Header / Breadcrumb */}
      <div className={`h-14 border-b px-6 flex items-center justify-between backdrop-blur sticky top-0 z-20 ${
        isDark ? 'border-zinc-800/80 bg-zinc-950/80' : 'border-slate-200 bg-white/80'
      }`}>
        <div className="flex items-center gap-3">
          <button
            onClick={onCancel}
            className={`p-1.5 rounded-lg transition-colors flex items-center gap-1 text-xs ${
              isDark ? 'hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline font-medium">Back</span>
          </button>
          <span className={isDark ? 'text-zinc-700' : 'text-slate-300'}>/</span>
          <h2 className={`text-sm font-semibold ${isDark ? 'text-zinc-200' : 'text-slate-900'}`}>
            {entry ? `Editing: ${entry.title}` : 'New Vault Credential'}
          </h2>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              isDark ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={submitEntry}
            disabled={!title.trim() || !password}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-medium text-xs shadow-sm transition-all cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Encrypted</span>
            <kbd className="hidden md:inline text-[9px] font-mono bg-indigo-700/80 px-1 rounded ml-1">⌘S</kbd>
          </button>
        </div>
      </div>

      {/* Editor Body */}
      <div className="max-w-3xl w-full mx-auto p-6 md:p-8 space-y-6">
        {/* Title & Favorite Row */}
        <div className={`p-6 rounded-2xl border space-y-5 ${
          isDark ? 'bg-zinc-900/70 border-zinc-800/80' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-xl border flex items-center justify-center text-indigo-500 shrink-0 ${
              isDark ? 'bg-gradient-to-br from-zinc-800 to-zinc-900 border-zinc-700' : 'bg-indigo-50 border-indigo-100'
            }`}>
              <Key className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <input
                type="text"
                required
                value={title}
                onChange={e => setTitle(e.target.value)}
                placeholder="Item Title (e.g. GitHub, AWS Production, Stripe)"
                className={`w-full text-xl font-bold bg-transparent focus:outline-none tracking-tight ${
                  isDark ? 'text-zinc-100 placeholder:text-zinc-600' : 'text-slate-900 placeholder:text-slate-400'
                }`}
                autoFocus
              />
              <span className={`text-[11px] ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>Master encrypted field</span>
            </div>
            <button
              type="button"
              onClick={() => setFavorite(!favorite)}
              className={`p-2.5 rounded-xl border transition-all ${
                favorite 
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                  : isDark 
                    ? 'bg-zinc-950 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                    : 'bg-slate-50 border-slate-200 text-slate-400 hover:text-slate-700'
              }`}
              title={favorite ? 'Favorited' : 'Mark as Favorite'}
            >
              <Star className={`w-4 h-4 ${favorite ? 'fill-amber-400' : ''}`} />
            </button>
          </div>

          {/* Category Selector Grid */}
          <div>
            <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-2.5 ${
              isDark ? 'text-zinc-400' : 'text-slate-500'
            }`}>
              Category
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {CATEGORIES.map(cat => {
                const IconComponent = cat.icon;
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all text-xs ${
                      active
                        ? isDark 
                          ? 'bg-indigo-600/15 border-indigo-500/40 text-indigo-300 shadow-sm'
                          : 'bg-indigo-50 border-indigo-300 text-indigo-700 shadow-sm'
                        : isDark
                          ? 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <IconComponent className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-medium truncate">{cat.label}</span>
                  </button>
                );
              })}
              {/* Custom categories */}
              {customCategories.map(cat => {
                const active = category === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategory(cat.id)}
                    className={`p-2.5 rounded-xl border text-left flex items-center gap-2.5 transition-all text-xs ${
                      active
                        ? isDark 
                          ? 'bg-indigo-600/15 border-indigo-500/40 text-indigo-300 shadow-sm'
                          : 'bg-indigo-50 border-indigo-300 text-indigo-700 shadow-sm'
                        : isDark
                          ? 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                    }`}
                  >
                    <Folder className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-medium truncate">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Credentials Form */}
        <div className={`p-6 rounded-2xl border space-y-5 ${
          isDark ? 'bg-zinc-900/70 border-zinc-800/80' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          {/* Username / Email */}
          <div>
            <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
              isDark ? 'text-zinc-400' : 'text-slate-600'
            }`}>
              <User className={`w-3.5 h-3.5 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
              Username / Email / Account ID
            </label>
            <input
              type="text"
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="e.g. user@domain.com or admin"
              className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono ${
                isDark 
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>

          {/* Password with Generator */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <label className={`text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5 ${
                isDark ? 'text-zinc-400' : 'text-slate-600'
              }`}>
                <Key className={`w-3.5 h-3.5 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
                Password / Secret Key *
              </label>
              <button
                type="button"
                onClick={() => setShowGeneratorModal(true)}
                className="flex items-center gap-1 text-[11px] font-medium text-indigo-500 hover:text-indigo-600 transition-colors"
              >
                <Sparkles className="w-3 h-3" />
                <span>Password Studio</span>
              </button>
            </div>

            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Enter secret password..."
                  className={`w-full pl-4 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono ${
                    isDark 
                      ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                      : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 ${
                    isDark ? 'text-zinc-500 hover:text-zinc-300' : 'text-slate-400 hover:text-slate-600'
                  }`}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setPassword(generateSecurePassword(20))}
                className={`p-2.5 rounded-xl border transition-colors shrink-0 ${
                  isDark 
                    ? 'bg-zinc-950 hover:bg-zinc-800 border-zinc-800 text-zinc-300 hover:text-white' 
                    : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900'
                }`}
                title="Quick Regenerate (20 chars)"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>

            {/* Strength Meter */}
            {password && (
              <div className="flex items-center justify-between gap-3 mt-2.5">
                <div className="flex items-center gap-1 flex-1 max-w-[200px]">
                  {[1, 2, 3, 4, 5].map((lvl) => (
                    <div
                      key={lvl}
                      className={`h-1 flex-1 rounded-full ${
                        lvl <= strength.score 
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

          {/* Website URL */}
          <div>
            <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
              isDark ? 'text-zinc-400' : 'text-slate-600'
            }`}>
              <Globe className={`w-3.5 h-3.5 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
              Website / Host URL
            </label>
            <input
              type="url"
              value={url}
              onChange={e => setUrl(e.target.value)}
              placeholder="https://console.aws.amazon.com"
              className={`w-full px-4 py-2.5 rounded-xl border text-sm focus:outline-none focus:border-indigo-500 transition-colors font-mono ${
                isDark 
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>
        </div>

        {/* Tags & Secure Notes */}
        <div className={`p-6 rounded-2xl border space-y-5 ${
          isDark ? 'bg-zinc-900/70 border-zinc-800/80' : 'bg-white border-slate-200 shadow-sm'
        }`}>
          {/* Tags */}
          <div>
            <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
              isDark ? 'text-zinc-400' : 'text-slate-600'
            }`}>
              <Tag className={`w-3.5 h-3.5 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
              Tags
            </label>
            <div className={`flex flex-wrap items-center gap-1.5 p-2 rounded-xl border min-h-[44px] ${
              isDark ? 'bg-zinc-950 border-zinc-800' : 'bg-slate-50 border-slate-200'
            }`}>
              {tags.map(t => (
                <span
                  key={t}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono ${
                    isDark ? 'bg-zinc-800 text-zinc-200' : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  #{t}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(t)}
                    className={`ml-0.5 hover:text-rose-500 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagInput}
                onChange={e => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                placeholder={tags.length === 0 ? "Type tag & press Enter (e.g. work, prod)..." : "Add more..."}
                className={`flex-1 bg-transparent px-2 py-1 text-xs focus:outline-none min-w-[140px] ${
                  isDark ? 'text-zinc-200 placeholder:text-zinc-600' : 'text-slate-800 placeholder:text-slate-400'
                }`}
              />
            </div>
          </div>

          {/* Secure Notes */}
          <div>
            <label className={`block text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5 ${
              isDark ? 'text-zinc-400' : 'text-slate-600'
            }`}>
              <FileText className={`w-3.5 h-3.5 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
              Secure Notes & Recovery Codes
            </label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Store SSH public keys, backup recovery codes, server IPs, or confidential memos..."
              rows={4}
              className={`w-full px-4 py-3 rounded-xl border text-xs focus:outline-none focus:border-indigo-500 transition-colors font-mono leading-relaxed resize-y ${
                isDark 
                  ? 'bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600' 
                  : 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400'
              }`}
            />
          </div>
        </div>

        {/* Security Summary Footer */}
        <div className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
          isDark ? 'bg-zinc-950/80 border-zinc-800/80 text-zinc-500' : 'bg-white border-slate-200 text-slate-500'
        }`}>
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-emerald-500" />
            <span>End-to-End Encrypted via AES-256-GCM + Argon2id</span>
          </div>
          <span className="font-mono text-[11px]">
            {entry ? `Created ${new Date(entry.createdAt).toLocaleDateString()}` : 'New Record'}
          </span>
        </div>
      </div>
    </div>
  );
}
