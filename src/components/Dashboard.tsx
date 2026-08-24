import React, { useState, useEffect, useMemo, useRef } from 'react';
import { VaultData, VaultEntry, VaultCategory, KeyTokenInfo, StorageInfo } from '../types';
import { encryptVault } from '../lib/crypto';
import { EntryEditor } from './EntryEditor';
import { ShareModal } from './ShareModal';
import { PasswordGeneratorModal } from './PasswordGeneratorModal';
import { SecurityAuditModal } from './SecurityAuditModal';
import { BackupModal } from './BackupModal';
import { StorageSettingsModal } from './StorageSettingsModal';
import { EmergencyKitModal } from './EmergencyKitModal';
import { DesktopTitlebar } from './DesktopTitlebar';
import { saveVaultCiphertext, getStorageDetails } from '../lib/desktopBridge';
import { 
  Search, Plus, Lock, Folder, Key, Globe, Shield, Copy, Check, Share2, 
  Star, Trash2, Edit3, Eye, EyeOff, Sparkles, SlidersHorizontal, ArrowUpDown,
  FileText, Server, Database, Code, Bitcoin, ExternalLink, ShieldCheck, 
  AlertTriangle, RefreshCw, Tag, Download, Command, CornerDownLeft, X,
  Layers, HardDrive, CheckCircle2, ChevronRight, Clock, Pin, PinOff,
  PanelLeftClose, PanelLeftOpen, KeyRound, FolderPlus, Minus
} from 'lucide-react';
import { estimateStrength } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';

const BUILTIN_CATEGORY_TABS: { id: VaultCategory; label: string; icon: any }[] = [
  { id: 'all', label: 'All Items', icon: Layers },
  { id: 'favorites', label: 'Favorites', icon: Star },
  { id: 'login', label: 'Logins', icon: Key },
  { id: 'secure_note', label: 'Secure Notes', icon: FileText },
  { id: 'cloud', label: 'Cloud & Servers', icon: Server },
  { id: 'api', label: 'API Keys', icon: Code },
  { id: 'database', label: 'Databases', icon: Database },
  { id: 'crypto', label: 'Crypto Wallets', icon: Bitcoin },
];

export function Dashboard({ 
  vault, 
  sessionKey, 
  secondsRemaining,
  onLock,
  onUpdateVault 
}: { 
  vault: VaultData;
  sessionKey: string;
  secondsRemaining?: number;
  onLock: () => void;
  onUpdateVault: (newVault: VaultData) => void;
}) {
  const [selectedCategory, setSelectedCategory] = useState<VaultCategory>('all');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'title' | 'updated' | 'strength'>('title');
  const [selectedEntryId, setSelectedEntryId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  
  // Custom categories
  const [isAddingCategory, setIsAddingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');

  // Permanent delete confirmation
  const [confirmDeleteEntry, setConfirmDeleteEntry] = useState<VaultEntry | null>(null);
  const [confirmEmptyTrash, setConfirmEmptyTrash] = useState(false);

  // Auto-sliding sidebar on hover (opens on cursor hover, closes on cursor leave)
  const [isSidebarHovered, setIsSidebarHovered] = useState(false);
  const [isSidebarPinned, setIsSidebarPinned] = useState(false);
  const isSidebarExpanded = isSidebarPinned || isSidebarHovered;
  
  // Reveal toggles
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, boolean>>({});

  // Modals
  const [sharingSecret, setSharingSecret] = useState<string | null>(null);
  const [showGeneratorModal, setShowGeneratorModal] = useState(false);
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [showStorageModal, setShowStorageModal] = useState(false);
  const [showEmergencyKitModal, setShowEmergencyKitModal] = useState(false);

  // Recovery Key Token Info
  const [keyTokenInfo, setKeyTokenInfo] = useState<KeyTokenInfo | null>(() => {
    try {
      const saved = localStorage.getItem('vault.keyToken');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);

  useEffect(() => {
    getStorageDetails().then(setStorageInfo).catch(console.error);
  }, []);

  const { theme, isDark } = useTheme();

  // Notification Toast
  const [toastMessage, setToastMessage] = useState<{ text: string; timeout?: number } | null>(null);
  const toastTimeoutRef = useRef<number | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);

  // Helper to show clipboard notification
  const triggerToast = (text: string) => {
    if (toastTimeoutRef.current) window.clearTimeout(toastTimeoutRef.current);
    setToastMessage({ text });
    toastTimeoutRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // Active entries (excluding or including trash based on category)
  const allEntries = vault.entries || [];
  
  // Extract all unique tags
  const allTags = useMemo(() => {
    const set = new Set<string>();
    allEntries.forEach(e => {
      if (!e.trashed && e.tags) {
        e.tags.forEach(t => set.add(t));
      }
    });
    return Array.from(set).sort();
  }, [allEntries]);

  // Filtered entries
  const filteredEntries = useMemo(() => {
    return allEntries.filter(e => {
      // Category filter
      if (selectedCategory === 'trash') {
        if (!e.trashed) return false;
      } else {
        if (e.trashed) return false;
        if (selectedCategory === 'favorites' && !e.favorite) return false;
        if (selectedCategory !== 'all' && selectedCategory !== 'favorites' && e.category !== selectedCategory) {
          return false;
        }
      }

      // Tag filter
      if (selectedTag && (!e.tags || !e.tags.includes(selectedTag))) {
        return false;
      }

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchesTitle = e.title?.toLowerCase().includes(q);
        const matchesUser = e.username?.toLowerCase().includes(q);
        const matchesUrl = e.url?.toLowerCase().includes(q);
        const matchesNotes = e.notes?.toLowerCase().includes(q);
        const matchesCategory = e.category?.toLowerCase().includes(q);
        const matchesTags = e.tags?.some(t => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesUser && !matchesUrl && !matchesNotes && !matchesCategory && !matchesTags) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      if (sortBy === 'title') {
        return (a.title || '').localeCompare(b.title || '');
      } else if (sortBy === 'updated') {
        return new Date(b.updatedAt || 0).getTime() - new Date(a.updatedAt || 0).getTime();
      } else if (sortBy === 'strength') {
        return estimateStrength(b.password).score - estimateStrength(a.password).score;
      }
      return 0;
    });
  }, [allEntries, selectedCategory, selectedTag, search, sortBy]);

  // Selected entry object
  const selectedEntry = useMemo(() => {
    return allEntries.find(e => e.id === selectedEntryId) || filteredEntries[0] || null;
  }, [allEntries, selectedEntryId, filteredEntries]);

  // Auto-select first item when selection is lost
  useEffect(() => {
    if (!selectedEntryId && filteredEntries.length > 0) {
      setSelectedEntryId(filteredEntries[0].id);
    }
  }, [filteredEntries, selectedEntryId]);

  // Save entry to vault & encrypt
  const handleSaveEntry = async (entry: VaultEntry) => {
    let updatedEntries = [...allEntries];
    const existingIndex = updatedEntries.findIndex(e => e.id === entry.id);
    
    if (existingIndex >= 0) {
      updatedEntries[existingIndex] = entry;
    } else {
      updatedEntries.push(entry);
    }

    const newVault: VaultData = {
      ...vault,
      updatedAt: new Date().toISOString(),
      entries: updatedEntries,
    };

    const encrypted = await encryptVault(sessionKey, JSON.stringify(newVault), keyTokenInfo?.token);
    await saveVaultCiphertext(encrypted);
    onUpdateVault(newVault);
    setSelectedEntryId(entry.id);
    setIsAdding(false);
    setIsEditing(false);
    triggerToast(`Encrypted record "${entry.title}" saved.`);
  };

  // Toggle favorite
  const handleToggleFavorite = async (entry: VaultEntry, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const updated = { ...entry, favorite: !entry.favorite, updatedAt: new Date().toISOString() };
    await handleSaveEntry(updated);
  };

  // Move to trash / restore / permanent delete
  const handleToggleTrash = async (entry: VaultEntry, permanent = false) => {
    let updatedEntries: VaultEntry[];
    if (permanent) {
      updatedEntries = allEntries.filter(e => e.id !== entry.id);
      triggerToast(`Permanently deleted "${entry.title}".`);
    } else {
      const isNowTrashed = !entry.trashed;
      updatedEntries = allEntries.map(e => e.id === entry.id ? { ...e, trashed: isNowTrashed, updatedAt: new Date().toISOString() } : e);
      triggerToast(isNowTrashed ? `Moved "${entry.title}" to Trash.` : `Restored "${entry.title}".`);
    }

    const newVault: VaultData = { ...vault, updatedAt: new Date().toISOString(), entries: updatedEntries };
    const encrypted = await encryptVault(sessionKey, JSON.stringify(newVault), keyTokenInfo?.token);
    await saveVaultCiphertext(encrypted);
    onUpdateVault(newVault);
    if (selectedEntryId === entry.id) {
      setSelectedEntryId(null);
    }
  };

  // Empty all trash permanently
  const handleEmptyTrash = async () => {
    const updatedEntries = allEntries.filter(e => !e.trashed);
    const newVault: VaultData = { ...vault, updatedAt: new Date().toISOString(), entries: updatedEntries };
    const encrypted = await encryptVault(sessionKey, JSON.stringify(newVault), keyTokenInfo?.token);
    await saveVaultCiphertext(encrypted);
    onUpdateVault(newVault);
    setSelectedEntryId(null);
    setConfirmEmptyTrash(false);
    triggerToast('Trash emptied — all items permanently deleted.');
  };

  // Add custom category
  const handleAddCustomCategory = async (name: string) => {
    if (!name.trim()) return;
    const id = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const existing = vault.customCategories || [];
    if (existing.some(c => c.id === id) || BUILTIN_CATEGORY_TABS.some(t => t.id === id)) {
      triggerToast('Category already exists.');
      return;
    }
    const newCustomCategories = [...existing, { id, label: name.trim() }];
    const newVault: VaultData = { ...vault, updatedAt: new Date().toISOString(), customCategories: newCustomCategories };
    const encrypted = await encryptVault(sessionKey, JSON.stringify(newVault), keyTokenInfo?.token);
    await saveVaultCiphertext(encrypted);
    onUpdateVault(newVault);
    setIsAddingCategory(false);
    setNewCategoryName('');
    triggerToast(`Category "${name.trim()}" added.`);
  };

  // Remove custom category
  const handleRemoveCustomCategory = async (catId: string) => {
    const existing = vault.customCategories || [];
    const newCustomCategories = existing.filter(c => c.id !== catId);
    // Move entries in this category to 'login' as default
    const updatedEntries = allEntries.map(e => e.category === catId ? { ...e, category: 'login', updatedAt: new Date().toISOString() } : e);
    const newVault: VaultData = { ...vault, updatedAt: new Date().toISOString(), entries: updatedEntries, customCategories: newCustomCategories };
    const encrypted = await encryptVault(sessionKey, JSON.stringify(newVault), keyTokenInfo?.token);
    await saveVaultCiphertext(encrypted);
    onUpdateVault(newVault);
    if (selectedCategory === catId) setSelectedCategory('all');
    triggerToast(`Category removed. Its items moved to Logins.`);
  };

  // Copy password with auto-clear
  const handleCopyPassword = (password: string, title?: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(password);
    triggerToast(`Password copied (auto-clearing in 30s)`);
    setTimeout(() => {
      navigator.clipboard.writeText('');
    }, 30000);
  };

  // Copy username
  const handleCopyUsername = (username: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    navigator.clipboard.writeText(username);
    triggerToast('Username copied to clipboard');
  };

  // Global Desktop Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // ⌘K or / to search
      if (((e.metaKey || e.ctrlKey) && e.key === 'k') || (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA')) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      // ⌘N for new entry
      else if ((e.metaKey || e.ctrlKey) && e.key === 'n') {
        e.preventDefault();
        setIsAdding(true);
        setIsEditing(false);
      }
      // ⌘L to lock
      else if ((e.metaKey || e.ctrlKey) && e.key === 'l') {
        e.preventDefault();
        onLock();
      }
      // ⌘C to copy password of selected item
      else if ((e.metaKey || e.ctrlKey) && e.key === 'c' && selectedEntry && !isAdding && !isEditing && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        handleCopyPassword(selectedEntry.password, selectedEntry.title);
      }
      // ⌘B to copy username of selected item
      else if ((e.metaKey || e.ctrlKey) && e.key === 'b' && selectedEntry && !isAdding && !isEditing && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        handleCopyUsername(selectedEntry.username);
      }
      // Esc to clear search or close modes
      else if (e.key === 'Escape') {
        if (search) setSearch('');
        if (isAdding) setIsAdding(false);
        if (isEditing) setIsEditing(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedEntry, isAdding, isEditing, search, onLock]);

  // Get category icon helper
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'login': return Key;
      case 'secure_note': return FileText;
      case 'cloud': return Server;
      case 'api': return Code;
      case 'database': return Database;
      case 'crypto': return Bitcoin;
      default: return Folder; // Custom categories get Folder icon
    }
  };

  // Calculate vault health metric for sidebar badge
  const activeEntries = allEntries.filter(e => !e.trashed);
  const trashedEntries = allEntries.filter(e => e.trashed);
  const customCategories = vault.customCategories || [];
  const weakCount = activeEntries.filter(e => estimateStrength(e.password).score <= 2).length;
  const healthPercent = activeEntries.length > 0 
    ? Math.max(10, Math.round(100 - (weakCount / activeEntries.length) * 50))
    : 100;

  return (
    <div className={`flex flex-col h-screen w-screen overflow-hidden select-none transition-colors duration-150 ${
      isDark ? 'bg-[#090b0e] text-zinc-100' : 'bg-slate-100 text-slate-900'
    }`}>
      {/* Desktop Window Title Bar */}
      <DesktopTitlebar
        onLock={onLock}
        onNewEntry={() => { setIsAdding(true); setIsEditing(false); }}
        onOpenSearch={() => searchInputRef.current?.focus()}
        onOpenGenerator={() => setShowGeneratorModal(true)}
        onOpenStorageSettings={() => setShowStorageModal(true)}
        secondsRemaining={secondsRemaining}
        vaultEntryCount={activeEntries.length}
        isUnlocked={true}
      />

      {/* Main 3-Pane Desktop Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* ========================================================================= */}
        {/* PANE 1: Desktop Navigation Sliding Sidebar (Opens on Hover, Closes on Leave) */}
        {/* ========================================================================= */}
        <aside 
          onMouseEnter={() => setIsSidebarHovered(true)}
          onMouseLeave={() => setIsSidebarHovered(false)}
          className={`relative flex flex-col justify-between shrink-0 transition-all duration-300 ease-in-out z-20 ${
            isDark 
              ? 'bg-zinc-950 border-r border-zinc-800/80' 
              : 'bg-slate-50/95 border-r border-slate-200/90 shadow-sm'
          } ${
            isSidebarExpanded ? (isDark ? 'w-64 shadow-2xl shadow-black/60' : 'w-64 shadow-xl shadow-slate-300/40') : 'w-16'
          }`}
        >
          <div className="p-2.5 space-y-4 overflow-y-auto overflow-x-hidden">
            {/* Top Bar / Pin & Health Indicator */}
            {isSidebarExpanded ? (
              <div className="flex items-center justify-between px-1.5 pt-0.5 animate-in fade-in duration-200">
                <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                  Navigation
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setIsSidebarPinned(!isSidebarPinned)}
                    title={isSidebarPinned ? 'Unpin sidebar (auto-collapse on cursor leave)' : 'Pin sidebar open'}
                    className={`p-1.5 rounded-lg text-xs transition-colors ${
                      isSidebarPinned 
                        ? (isDark ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border border-indigo-200')
                        : (isDark ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70')
                    }`}
                  >
                    {isSidebarPinned ? <Pin className="w-3.5 h-3.5 fill-indigo-400" /> : <PinOff className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            ) : null}

            {/* Vault Status & Health Widget */}
            <div 
              onClick={() => setShowAuditModal(true)}
              title={`Vault Security Health: ${healthPercent}% - Click to inspect`}
              className={`rounded-xl border transition-all cursor-pointer group ${
                isDark 
                  ? 'bg-zinc-900/70 border-zinc-800/80 hover:border-zinc-700 hover:bg-zinc-900' 
                  : 'bg-white border-slate-200/90 hover:border-slate-300 hover:bg-slate-50 shadow-xs'
              } ${
                isSidebarExpanded ? 'p-3' : 'p-2 flex flex-col items-center justify-center'
              }`}
            >
              {isSidebarExpanded ? (
                <div className="animate-in fade-in duration-150">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-6 h-6 rounded-lg border flex items-center justify-center ${
                        isDark 
                          ? 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400' 
                          : 'bg-indigo-50 border-indigo-200 text-indigo-600'
                      }`}>
                        <ShieldCheck className="w-3.5 h-3.5" />
                      </div>
                      <span className={`text-xs font-semibold group-hover:text-indigo-500 transition-colors ${
                        isDark ? 'text-zinc-200' : 'text-slate-800'
                      }`}>Vault Security</span>
                    </div>
                    <span className="text-[11px] font-mono font-bold text-indigo-500">{healthPercent}%</span>
                  </div>
                  <div className={`w-full h-1.5 rounded-full overflow-hidden ${isDark ? 'bg-zinc-800' : 'bg-slate-200'}`}>
                    <div 
                      className={`h-full transition-all duration-500 ${healthPercent >= 80 ? 'bg-emerald-500' : healthPercent >= 60 ? 'bg-amber-500' : 'bg-rose-500'}`}
                      style={{ width: `${healthPercent}%` }}
                    />
                  </div>
                  <p className={`text-[10px] mt-2 flex items-center justify-between ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                    <span>{activeEntries.length} items secured</span>
                    <span className="text-indigo-500 font-medium group-hover:underline">Run Audit →</span>
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1">
                  <div className={`w-8 h-8 rounded-lg border flex items-center justify-center relative ${
                    isDark 
                      ? 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400' 
                      : 'bg-indigo-50 border-indigo-200 text-indigo-600'
                  }`}>
                    <ShieldCheck className="w-4 h-4" />
                    <span className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 ${isDark ? 'border-zinc-950' : 'border-white'} ${
                      healthPercent >= 80 ? 'bg-emerald-500' : healthPercent >= 60 ? 'bg-amber-500' : 'bg-rose-500'
                    }`} />
                  </div>
                  <span className={`text-[9px] font-mono font-bold ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>{healthPercent}%</span>
                </div>
              )}
            </div>

            {/* Navigation Categories List */}
            <div className="space-y-1">
              {isSidebarExpanded && (
                <span className={`px-2 text-[10px] font-bold uppercase tracking-wider block mb-1 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                  Categories
                </span>
              )}
              {/* Built-in categories */}
              {BUILTIN_CATEGORY_TABS.map(tab => {
                const Icon = tab.icon;
                const isActive = selectedCategory === tab.id && !selectedTag;
                
                let count = 0;
                if (tab.id === 'all') count = activeEntries.length;
                else if (tab.id === 'favorites') count = activeEntries.filter(e => e.favorite).length;
                else count = activeEntries.filter(e => e.category === tab.id).length;

                return (
                  <button
                    key={tab.id}
                    onClick={() => { setSelectedCategory(tab.id); setSelectedTag(null); }}
                    title={`${tab.label} (${count})`}
                    className={`w-full flex items-center rounded-xl text-xs font-medium transition-all group ${
                      isSidebarExpanded
                        ? 'justify-between px-3 py-2'
                        : 'justify-center p-2.5'
                    } ${
                      isActive
                        ? (isDark 
                            ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 shadow-sm' 
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold shadow-xs')
                        : (isDark 
                            ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent' 
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 border border-transparent')
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive 
                          ? (isDark ? 'text-indigo-400' : 'text-indigo-600') 
                          : (isDark ? 'text-zinc-500 group-hover:text-zinc-300' : 'text-slate-400 group-hover:text-slate-600')
                      }`} />
                      {isSidebarExpanded && (
                        <span className="truncate whitespace-nowrap">{tab.label}</span>
                      )}
                    </div>

                    {isSidebarExpanded && count > 0 && (
                      <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                        isActive 
                          ? (isDark ? 'bg-indigo-600/30 text-indigo-200' : 'bg-indigo-100 text-indigo-700') 
                          : (isDark ? 'bg-zinc-900 text-zinc-500' : 'bg-slate-200/70 text-slate-600')
                      }`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}

              {/* Custom categories */}
              {customCategories.map(cat => {
                const isActive = selectedCategory === cat.id && !selectedTag;
                const count = activeEntries.filter(e => e.category === cat.id).length;

                return (
                  <button
                    key={cat.id}
                    onClick={() => { setSelectedCategory(cat.id); setSelectedTag(null); }}
                    title={`${cat.label} (${count})`}
                    className={`w-full flex items-center rounded-xl text-xs font-medium transition-all group ${
                      isSidebarExpanded
                        ? 'justify-between px-3 py-2'
                        : 'justify-center p-2.5'
                    } ${
                      isActive
                        ? (isDark 
                            ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30 shadow-sm' 
                            : 'bg-indigo-50 text-indigo-700 border border-indigo-200 font-semibold shadow-xs')
                        : (isDark 
                            ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent' 
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 border border-transparent')
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Folder className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive 
                          ? (isDark ? 'text-indigo-400' : 'text-indigo-600') 
                          : (isDark ? 'text-zinc-500 group-hover:text-zinc-300' : 'text-slate-400 group-hover:text-slate-600')
                      }`} />
                      {isSidebarExpanded && (
                        <span className="truncate whitespace-nowrap">{cat.label}</span>
                      )}
                    </div>

                    {isSidebarExpanded && (
                      <div className="flex items-center gap-1 shrink-0">
                        {count > 0 && (
                          <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md ${
                            isActive 
                              ? (isDark ? 'bg-indigo-600/30 text-indigo-200' : 'bg-indigo-100 text-indigo-700') 
                              : (isDark ? 'bg-zinc-900 text-zinc-500' : 'bg-slate-200/70 text-slate-600')
                          }`}>
                            {count}
                          </span>
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); handleRemoveCustomCategory(cat.id); }}
                          title="Remove category"
                          className={`p-0.5 rounded opacity-0 group-hover:opacity-100 transition-opacity ${
                            isDark ? 'hover:bg-zinc-800 text-zinc-500 hover:text-rose-400' : 'hover:bg-slate-200 text-slate-400 hover:text-rose-500'
                          }`}
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </button>
                );
              })}

              {/* Add Category Button / Inline Input */}
              {isSidebarExpanded ? (
                isAddingCategory ? (
                  <div className={`flex items-center gap-1.5 px-2 py-1`}>
                    <input
                      autoFocus
                      type="text"
                      value={newCategoryName}
                      onChange={e => setNewCategoryName(e.target.value)}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleAddCustomCategory(newCategoryName);
                        if (e.key === 'Escape') { setIsAddingCategory(false); setNewCategoryName(''); }
                      }}
                      placeholder="Category name..."
                      className={`flex-1 px-2.5 py-1.5 rounded-lg text-xs focus:outline-none focus:border-indigo-500 border ${
                        isDark 
                          ? 'bg-zinc-950 border-zinc-800 text-zinc-200 placeholder:text-zinc-600' 
                          : 'bg-white border-slate-300 text-slate-800 placeholder:text-slate-400'
                      }`}
                    />
                    <button
                      onClick={() => handleAddCustomCategory(newCategoryName)}
                      className="p-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
                      title="Add category"
                    >
                      <Check className="w-3 h-3" />
                    </button>
                    <button
                      onClick={() => { setIsAddingCategory(false); setNewCategoryName(''); }}
                      className={`p-1.5 rounded-lg transition-colors ${
                        isDark ? 'hover:bg-zinc-800 text-zinc-400' : 'hover:bg-slate-200 text-slate-500'
                      }`}
                      title="Cancel"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setIsAddingCategory(true)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium transition-all border border-dashed ${
                      isDark 
                        ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900 border-zinc-800 hover:border-zinc-700' 
                        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100 border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <FolderPlus className="w-4 h-4 shrink-0" />
                    <span>Add Category</span>
                  </button>
                )
              ) : (
                <button
                  onClick={() => { setIsSidebarHovered(true); setIsAddingCategory(true); }}
                  title="Add Category"
                  className={`w-full flex justify-center p-2.5 rounded-xl text-xs border border-transparent transition-all ${
                    isDark ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/60'
                  }`}
                >
                  <FolderPlus className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* ── Separate Trash Section ── */}
            <div className={`pt-2 mt-1 border-t space-y-1 ${isDark ? 'border-zinc-800/80' : 'border-slate-200'}`}>
              {isSidebarExpanded && (
                <span className={`px-2 text-[10px] font-bold uppercase tracking-wider block mb-1 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                  Trash
                </span>
              )}
              {(() => {
                const isActive = selectedCategory === 'trash' && !selectedTag;
                const count = trashedEntries.length;
                return (
                  <button
                    onClick={() => { setSelectedCategory('trash'); setSelectedTag(null); }}
                    title={`Trash (${count})`}
                    className={`w-full flex items-center rounded-xl text-xs font-medium transition-all group ${
                      isSidebarExpanded
                        ? 'justify-between px-3 py-2'
                        : 'justify-center p-2.5'
                    } ${
                      isActive
                        ? (isDark 
                            ? 'bg-rose-600/10 text-rose-300 border border-rose-500/30 shadow-sm' 
                            : 'bg-rose-50 text-rose-700 border border-rose-200 font-semibold shadow-xs')
                        : (isDark 
                            ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent' 
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 border border-transparent')
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Trash2 className={`w-4 h-4 shrink-0 transition-colors ${
                        isActive 
                          ? (isDark ? 'text-rose-400' : 'text-rose-600') 
                          : (isDark ? 'text-zinc-500 group-hover:text-zinc-300' : 'text-slate-400 group-hover:text-slate-600')
                      }`} />
                      {isSidebarExpanded && (
                        <span className="truncate whitespace-nowrap">Trash</span>
                      )}
                    </div>
                    {isSidebarExpanded && count > 0 && (
                      <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded-md shrink-0 ${
                        isActive 
                          ? (isDark ? 'bg-rose-600/20 text-rose-200' : 'bg-rose-100 text-rose-700') 
                          : (isDark ? 'bg-zinc-900 text-zinc-500' : 'bg-slate-200/70 text-slate-600')
                      }`}>
                        {count}
                      </span>
                    )}
                  </button>
                );
              })()}
            </div>

            {/* Tags Section */}
            {allTags.length > 0 && (
              <div className="space-y-1 pt-1">
                {isSidebarExpanded ? (
                  <>
                    <span className={`px-2 text-[10px] font-bold uppercase tracking-wider block mb-1 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                      Tags
                    </span>
                    {allTags.map(tag => {
                      const isActive = selectedTag === tag;
                      const count = activeEntries.filter(e => e.tags && e.tags.includes(tag)).length;
                      return (
                        <button
                          key={tag}
                          onClick={() => { setSelectedTag(isActive ? null : tag); }}
                          className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                            isActive
                              ? (isDark ? 'bg-indigo-600/15 text-indigo-300 border border-indigo-500/30' : 'bg-indigo-50 text-indigo-700 border border-indigo-200')
                              : (isDark ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900 border border-transparent' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60 border border-transparent')
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <Tag className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
                            <span className="truncate">#{tag}</span>
                          </div>
                          <span className={`text-[10px] font-mono ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>{count}</span>
                        </button>
                      );
                    })}
                  </>
                ) : (
                  <div className={`pt-2 border-t flex justify-center ${isDark ? 'border-zinc-900' : 'border-slate-200'}`}>
                    <button
                      onClick={() => setIsSidebarHovered(true)}
                      title={`${allTags.length} Tags available`}
                      className={`p-2 rounded-lg ${isDark ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900' : 'text-slate-400 hover:text-slate-600 hover:bg-slate-200/60'}`}
                    >
                      <Tag className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Sidebar Bottom Utilities */}
          <div className={`border-t ${
            isDark ? 'border-zinc-800/80 bg-zinc-950/80' : 'border-slate-200/90 bg-slate-100/60'
          } ${
            isSidebarExpanded ? 'p-3 space-y-1' : 'p-2 space-y-2 flex flex-col items-center'
          }`}>
            <button
              onClick={() => setShowStorageModal(true)}
              title="Vault Storage Location"
              className={`flex items-center rounded-xl text-xs transition-colors cursor-pointer ${
                isDark ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
              } ${
                isSidebarExpanded ? 'w-full gap-2.5 px-3 py-2' : 'p-2 justify-center'
              }`}
            >
              <HardDrive className={`w-4 h-4 shrink-0 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
              {isSidebarExpanded && <span className="truncate whitespace-nowrap">Storage Location</span>}
            </button>
            <button
              onClick={() => setShowBackupModal(true)}
              title="Backup & Restore Vault"
              className={`flex items-center rounded-xl text-xs transition-colors cursor-pointer ${
                isDark ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
              } ${
                isSidebarExpanded ? 'w-full gap-2.5 px-3 py-2' : 'p-2 justify-center'
              }`}
            >
              <Download className={`w-4 h-4 shrink-0 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
              {isSidebarExpanded && <span className="truncate whitespace-nowrap">Backup & Restore</span>}
            </button>
            {keyTokenInfo && (
              <button
                onClick={() => setShowEmergencyKitModal(true)}
                title="Crypto Recovery Key Token"
                className={`flex items-center rounded-xl text-xs transition-colors cursor-pointer ${
                  isDark ? 'text-indigo-400/90 hover:text-indigo-300 hover:bg-zinc-900' : 'text-indigo-600 hover:text-indigo-700 hover:bg-slate-200/70'
                } ${
                  isSidebarExpanded ? 'w-full gap-2.5 px-3 py-2' : 'p-2 justify-center'
                }`}
              >
                <KeyRound className="w-4 h-4 shrink-0 text-indigo-500" />
                {isSidebarExpanded && <span className="truncate whitespace-nowrap font-medium">Recovery Key Kit</span>}
              </button>
            )}
            <button
              onClick={() => setSharingSecret('')}
              title="One-Time Share Link"
              className={`flex items-center rounded-xl text-xs transition-colors cursor-pointer ${
                isDark ? 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900' : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/70'
              } ${
                isSidebarExpanded ? 'w-full gap-2.5 px-3 py-2' : 'p-2 justify-center'
              }`}
            >
              <Share2 className={`w-4 h-4 shrink-0 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
              {isSidebarExpanded && <span className="truncate whitespace-nowrap">One-Time Share</span>}
            </button>
          </div>
        </aside>

        {/* ========================================================================= */}
        {/* PANE 2: Item Browser Column */}
        {/* ========================================================================= */}
        <section className={`w-80 sm:w-96 border-r flex flex-col shrink-0 ${
          isDark ? 'bg-zinc-900/60 border-zinc-800/80' : 'bg-white border-slate-200/90'
        }`}>
          {/* Search and Sort Toolbar */}
          <div className={`p-3 border-b space-y-2.5 ${
            isDark ? 'border-zinc-800/80 bg-zinc-950/40' : 'border-slate-200/80 bg-slate-50/70'
          }`}>
            {/* Search Input */}
            <div className="relative">
              <Search className={`w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`} />
              <input
                ref={searchInputRef}
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Filter credentials..."
                className={`w-full pl-8 pr-8 py-2 rounded-xl text-xs focus:outline-none focus:border-indigo-500 transition-colors ${
                  isDark 
                    ? 'bg-zinc-950 border border-zinc-800 text-zinc-200 placeholder:text-zinc-600' 
                    : 'bg-white border border-slate-300 text-slate-800 placeholder:text-slate-400 shadow-2xs'
                }`}
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 ${isDark ? 'text-zinc-500 hover:text-zinc-300' : 'text-slate-400 hover:text-slate-600'}`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Sort & Count Header */}
            <div className={`flex items-center justify-between text-[11px] px-1 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
              <span className="font-mono">{filteredEntries.length} {filteredEntries.length === 1 ? 'item' : 'items'}</span>
              
              <div className="flex items-center gap-2">
                {selectedCategory === 'trash' && trashedEntries.length > 0 && (
                  <button
                    onClick={() => setConfirmEmptyTrash(true)}
                    className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium transition-colors ${
                      isDark ? 'text-rose-400 hover:bg-rose-500/10 hover:text-rose-300' : 'text-rose-600 hover:bg-rose-50 hover:text-rose-700'
                    }`}
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Empty Trash</span>
                  </button>
                )}
                <div className="flex items-center gap-1.5">
                  <ArrowUpDown className={`w-3 h-3 ${isDark ? 'text-zinc-600' : 'text-slate-400'}`} />
                  <select
                    value={sortBy}
                    onChange={(e: any) => setSortBy(e.target.value)}
                    className={`bg-transparent focus:outline-none text-[11px] cursor-pointer ${
                      isDark ? 'text-zinc-400 hover:text-zinc-200' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <option value="title" className={isDark ? 'bg-zinc-900 text-zinc-200' : 'bg-white text-slate-800'}>Name (A-Z)</option>
                    <option value="updated" className={isDark ? 'bg-zinc-900 text-zinc-200' : 'bg-white text-slate-800'}>Recently Modified</option>
                    <option value="strength" className={isDark ? 'bg-zinc-900 text-zinc-200' : 'bg-white text-slate-800'}>Entropy Strength</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Item Cards List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-1">
            {filteredEntries.map(entry => {
              const Icon = getCategoryIcon(entry.category);
              const isSelected = selectedEntry?.id === entry.id && !isAdding;
              const strength = estimateStrength(entry.password);

              return (
                <div
                  key={entry.id}
                  onClick={() => {
                    setSelectedEntryId(entry.id);
                    setIsAdding(false);
                    setIsEditing(false);
                  }}
                  className={`p-3 rounded-2xl border transition-all cursor-pointer relative group ${
                    isSelected
                      ? (isDark 
                          ? 'bg-zinc-800/90 border-zinc-700 shadow-md shadow-black/20' 
                          : 'bg-indigo-50/80 border-indigo-200 shadow-xs text-indigo-950')
                      : (isDark 
                          ? 'bg-zinc-950/40 border-zinc-900/80 hover:bg-zinc-900 hover:border-zinc-800' 
                          : 'bg-white border-slate-200/80 hover:bg-slate-50 hover:border-slate-300 shadow-2xs')
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Icon */}
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                      isSelected
                        ? (isDark ? 'bg-indigo-600 text-white border-indigo-500 shadow-inner' : 'bg-indigo-600 text-white border-indigo-600 shadow-xs')
                        : (isDark ? 'bg-zinc-900 text-zinc-400 border-zinc-800 group-hover:text-indigo-400' : 'bg-slate-100 text-slate-500 border-slate-200 group-hover:text-indigo-600')
                    }`}>
                      <Icon className="w-4 h-4" />
                    </div>

                    {/* Meta info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-1">
                        <h4 className={`text-xs font-semibold truncate ${
                          isSelected 
                            ? (isDark ? 'text-white' : 'text-indigo-950 font-bold') 
                            : (isDark ? 'text-zinc-200' : 'text-slate-900')
                        }`}>
                          {entry.title}
                        </h4>
                        {entry.favorite && (
                          <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                        )}
                      </div>

                      <p className={`text-[11px] font-mono truncate mt-0.5 ${
                        isDark ? 'text-zinc-400' : 'text-slate-500'
                      }`}>
                        {entry.username || entry.url || 'No account ID'}
                      </p>

                      {/* Mini strength bar + category */}
                      <div className="flex items-center gap-2 mt-2">
                        <div className="flex items-center gap-0.5 w-10">
                          {[1, 2, 3, 4, 5].map((l) => (
                            <div
                              key={l}
                              className={`h-1 flex-1 rounded-full ${
                                l <= strength.score ? 'bg-indigo-500' : (isDark ? 'bg-zinc-800' : 'bg-slate-200')
                              }`}
                            />
                          ))}
                        </div>
                        <span className={`text-[9px] font-mono uppercase tracking-wider truncate ${
                          isDark ? 'text-zinc-500' : 'text-slate-400'
                        }`}>
                          {entry.category}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Hover Quick Actions */}
                  <div className={`absolute right-2 top-2 hidden group-hover:flex items-center gap-1 border rounded-lg p-1 shadow-sm backdrop-blur ${
                    isDark ? 'bg-zinc-900/90 border-zinc-800' : 'bg-white/95 border-slate-200'
                  }`}>
                    <button
                      onClick={(e) => handleCopyPassword(entry.password, entry.title, e)}
                      title="Copy Password"
                      className={`p-1 rounded transition-colors ${
                        isDark ? 'hover:bg-zinc-800 text-zinc-400 hover:text-white' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSharingSecret(entry.password);
                      }}
                      title="Share One-Time Link"
                      className={`p-1 rounded transition-colors ${
                        isDark ? 'hover:bg-zinc-800 text-zinc-400 hover:text-white' : 'hover:bg-slate-100 text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}

            {filteredEntries.length === 0 && (
              <div className="p-8 text-center space-y-3 mt-6">
                <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center mx-auto ${
                  isDark ? 'bg-zinc-950 border-zinc-800 text-zinc-600' : 'bg-slate-100 border-slate-200 text-slate-400'
                }`}>
                  <Key className="w-6 h-6" />
                </div>
                <div>
                  <h5 className={`text-xs font-semibold ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>No Credentials Found</h5>
                  <p className={`text-[11px] mt-1 ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                    {search ? 'Try clearing search filters.' : 'Click "+ New" to add your first secret.'}
                  </p>
                </div>
                <button
                  onClick={() => { setIsAdding(true); setIsEditing(false); }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium inline-flex items-center gap-1.5 shadow-sm transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Create Item</span>
                </button>
              </div>
            )}
          </div>
        </section>

        {/* ========================================================================= */}
        {/* PANE 3: Inspector / Detail & Edit Pane */}
        {/* ========================================================================= */}
        <main className={`flex-1 flex flex-col overflow-hidden ${
          isDark ? 'bg-zinc-950' : 'bg-slate-50/60'
        }`}>
          {/* Edit / Add Mode */}
          {(isAdding || isEditing) ? (
            <EntryEditor
              entry={isEditing ? selectedEntry || undefined : undefined}
              onSave={handleSaveEntry}
              onCancel={() => { setIsAdding(false); setIsEditing(false); }}
              customCategories={customCategories}
            />
          ) : selectedEntry ? (
            <div className="flex-1 flex flex-col h-full overflow-y-auto">
              {/* Detail Header */}
              <div className={`p-6 border-b backdrop-blur sticky top-0 z-10 flex items-center justify-between ${
                isDark ? 'border-zinc-800/80 bg-zinc-950/70' : 'border-slate-200/80 bg-white/90 shadow-xs'
              }`}>
                <div className="flex items-center gap-4">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 border border-indigo-400/30 flex items-center justify-center text-white shadow-lg shadow-indigo-950/50 shrink-0">
                    {(() => {
                      const Icon = getCategoryIcon(selectedEntry.category);
                      return <Icon className="w-7 h-7" />;
                    })()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2.5">
                      <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>{selectedEntry.title}</h2>
                      <button
                        onClick={(e) => handleToggleFavorite(selectedEntry, e)}
                        className={`p-1 rounded-lg transition-colors ${
                          isDark ? 'hover:bg-zinc-800 text-zinc-500 hover:text-amber-400' : 'hover:bg-slate-100 text-slate-400 hover:text-amber-500'
                        }`}
                        title={selectedEntry.favorite ? 'Unstar' : 'Mark Favorite'}
                      >
                        <Star className={`w-4 h-4 ${selectedEntry.favorite ? 'text-amber-400 fill-amber-400' : ''}`} />
                      </button>
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded-md border uppercase tracking-wider ${
                        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-400' : 'bg-slate-100 border-slate-200 text-slate-600'
                      }`}>
                        {selectedEntry.category}
                      </span>
                      <span className={`text-[11px] ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                        Updated {new Date(selectedEntry.updatedAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Primary Action Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSharingSecret(selectedEntry.password)}
                    className={`p-2 rounded-xl border transition-colors flex items-center gap-1.5 text-xs ${
                      isDark 
                        ? 'bg-zinc-900 hover:bg-zinc-850 border-zinc-800 text-zinc-300 hover:text-white' 
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900 shadow-2xs'
                    }`}
                    title="Generate One-Time Ephemeral Share Link"
                  >
                    <Share2 className="w-3.5 h-3.5 text-indigo-500" />
                    <span className="hidden sm:inline">Share</span>
                  </button>
                  <button
                    onClick={() => setIsEditing(true)}
                    className={`p-2 rounded-xl border transition-colors flex items-center gap-1.5 text-xs ${
                      isDark 
                        ? 'bg-zinc-900 hover:bg-zinc-850 border-zinc-800 text-zinc-300 hover:text-white' 
                        : 'bg-white hover:bg-slate-50 border-slate-200 text-slate-700 hover:text-slate-900 shadow-2xs'
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Edit</span>
                  </button>
                  {selectedEntry.trashed ? (
                    /* In trash: restore or permanent delete */
                    <>
                      <button
                        onClick={() => handleToggleTrash(selectedEntry)}
                        className={`p-2 rounded-xl border transition-colors flex items-center gap-1.5 text-xs ${
                          isDark 
                            ? 'bg-zinc-900 hover:bg-emerald-500/10 border-zinc-800 hover:border-emerald-500/30 text-zinc-300 hover:text-emerald-400' 
                            : 'bg-white hover:bg-emerald-50 border-slate-200 hover:border-emerald-200 text-slate-700 hover:text-emerald-700 shadow-2xs'
                        }`}
                        title="Restore from Trash"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Restore</span>
                      </button>
                      <button
                        onClick={() => setConfirmDeleteEntry(selectedEntry)}
                        className={`p-2 rounded-xl border transition-colors ${
                          isDark 
                            ? 'bg-rose-600/10 hover:bg-rose-600/20 border-rose-500/30 hover:border-rose-500/50 text-rose-400 hover:text-rose-300' 
                            : 'bg-rose-50 hover:bg-rose-100 border-rose-200 hover:border-rose-300 text-rose-600 hover:text-rose-700 shadow-2xs'
                        }`}
                        title="Delete Permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  ) : (
                    /* Not in trash: soft delete to trash */
                    <button
                      onClick={() => handleToggleTrash(selectedEntry)}
                      className={`p-2 rounded-xl border transition-colors ${
                        isDark 
                          ? 'bg-zinc-900 hover:bg-rose-500/10 border-zinc-800 hover:border-rose-500/30 text-zinc-400 hover:text-rose-400' 
                          : 'bg-white hover:bg-rose-50 border-slate-200 hover:border-rose-200 text-slate-500 hover:text-rose-600 shadow-2xs'
                      }`}
                      title="Move to Trash"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Detail Fields Body */}
              <div className="p-6 md:p-8 space-y-6 max-w-4xl">
                {/* Username / Account Card */}
                {selectedEntry.username && (
                  <div className={`p-4 rounded-2xl border flex items-center justify-between group ${
                    isDark ? 'bg-zinc-900/60 border-zinc-800/80' : 'bg-white border-slate-200/90 shadow-xs'
                  }`}>
                    <div className="space-y-1 min-w-0 pr-4">
                      <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>Username / Account</span>
                      <span className={`text-sm font-mono select-all block truncate font-medium ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>
                        {selectedEntry.username}
                      </span>
                    </div>
                    <button
                      onClick={() => handleCopyUsername(selectedEntry.username)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0 shadow-sm ${
                        isDark ? 'bg-zinc-800 hover:bg-zinc-750 text-zinc-200 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                )}

                {/* Password Card with Entropy rating */}
                <div className={`p-5 rounded-2xl border space-y-4 ${
                  isDark ? 'bg-zinc-900/60 border-zinc-800/80' : 'bg-white border-slate-200/90 shadow-xs'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="space-y-1 flex-1 min-w-0 pr-4">
                      <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>Password</span>
                      <div className={`font-mono text-base font-semibold break-all select-all tracking-wider ${
                        isDark ? 'text-indigo-300' : 'text-indigo-700'
                      }`}>
                        {revealedPasswords[selectedEntry.id] ? selectedEntry.password : '••••••••••••••••••••'}
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => setRevealedPasswords(p => ({ ...p, [selectedEntry.id]: !p[selectedEntry.id] }))}
                        className={`p-2 rounded-xl transition-colors ${
                          isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-zinc-200' : 'bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-slate-700'
                        }`}
                        title={revealedPasswords[selectedEntry.id] ? 'Hide' : 'Reveal'}
                      >
                        {revealedPasswords[selectedEntry.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <button
                        onClick={() => handleCopyPassword(selectedEntry.password, selectedEntry.title)}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5 transition-all shadow-sm shadow-indigo-950"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Password</span>
                      </button>
                    </div>
                  </div>

                  {/* Password Security Analysis */}
                  {(() => {
                    const str = estimateStrength(selectedEntry.password);
                    return (
                      <div className={`pt-3 border-t flex items-center justify-between text-xs ${
                        isDark ? 'border-zinc-800/80 text-zinc-400' : 'border-slate-100 text-slate-500'
                      }`}>
                        <div className="flex items-center gap-2">
                          <div className="flex items-center gap-1 w-20">
                            {[1, 2, 3, 4, 5].map((lvl) => (
                              <div
                                key={lvl}
                                className={`h-1.5 flex-1 rounded-full ${lvl <= str.score ? 'bg-indigo-500' : (isDark ? 'bg-zinc-800' : 'bg-slate-200')}`}
                              />
                            ))}
                          </div>
                          <span className={`font-mono text-[11px] ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>{str.label} Security</span>
                        </div>
                        <span className={`text-[11px] font-mono ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>{selectedEntry.password.length} characters</span>
                      </div>
                    );
                  })()}
                </div>

                {/* Website URL Card */}
                {selectedEntry.url && (
                  <div className={`p-4 rounded-2xl border flex items-center justify-between ${
                    isDark ? 'bg-zinc-900/60 border-zinc-800/80' : 'bg-white border-slate-200/90 shadow-xs'
                  }`}>
                    <div className="space-y-1 min-w-0 pr-4">
                      <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>Website URL</span>
                      <a
                        href={selectedEntry.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs font-mono text-indigo-500 hover:text-indigo-600 hover:underline block truncate"
                      >
                        {selectedEntry.url}
                      </a>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(selectedEntry.url || '');
                          triggerToast('URL copied to clipboard');
                        }}
                        className={`p-2 rounded-xl transition-colors ${
                          isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                        title="Copy URL"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      <a
                        href={selectedEntry.url}
                        target="_blank"
                        rel="noreferrer"
                        className={`p-2 rounded-xl transition-colors ${
                          isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900'
                        }`}
                        title="Open in Browser"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                )}

                {/* Secure Notes Card */}
                {selectedEntry.notes && (
                  <div className={`p-5 rounded-2xl border space-y-2 ${
                    isDark ? 'bg-zinc-900/60 border-zinc-800/80' : 'bg-white border-slate-200/90 shadow-xs'
                  }`}>
                    <div className="flex items-center justify-between">
                      <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>Secure Notes</span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(selectedEntry.notes || '');
                          triggerToast('Secure note copied to clipboard');
                        }}
                        className="text-[11px] font-medium text-indigo-500 hover:text-indigo-600 flex items-center gap-1 transition-colors"
                      >
                        <Copy className="w-3 h-3" />
                        <span>Copy Notes</span>
                      </button>
                    </div>
                    <div className={`p-3.5 rounded-xl border font-mono text-xs whitespace-pre-wrap leading-relaxed ${
                      isDark ? 'bg-zinc-950 border-zinc-800/80 text-zinc-200' : 'bg-slate-50 border-slate-200 text-slate-800'
                    }`}>
                      {selectedEntry.notes}
                    </div>
                  </div>
                )}

                {/* Tags Card */}
                {selectedEntry.tags && selectedEntry.tags.length > 0 && (
                  <div className={`p-4 rounded-2xl border space-y-2 ${
                    isDark ? 'bg-zinc-900/60 border-zinc-800/80' : 'bg-white border-slate-200/90 shadow-xs'
                  }`}>
                    <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>Tags</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedEntry.tags.map(tag => (
                        <span
                          key={tag}
                          onClick={() => setSelectedTag(tag)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-mono cursor-pointer transition-colors ${
                            isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-300' : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                          }`}
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Local Security Badge */}
                <div className={`p-4 rounded-xl border flex items-center justify-between text-xs ${
                  isDark ? 'bg-zinc-950/60 border-zinc-800/80 text-zinc-500' : 'bg-slate-100/80 border-slate-200 text-slate-500'
                }`}>
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    <span>Zero-Knowledge Protected (AES-256-GCM + Argon2id)</span>
                  </div>
                  <span className="font-mono text-[11px]">ID: {selectedEntry.id.slice(0, 8)}</span>
                </div>
              </div>
            </div>
          ) : (
            /* Desktop Empty State */
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center max-w-md mx-auto">
              <div className={`w-16 h-16 rounded-3xl border flex items-center justify-center mb-6 shadow-inner text-indigo-500 ${
                isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200 shadow-sm'
              }`}>
                <Shield className="w-8 h-8" />
              </div>
              <h3 className={`text-base font-semibold ${isDark ? 'text-zinc-200' : 'text-slate-800'}`}>No Item Selected</h3>
              <p className={`text-xs mt-1 mb-8 leading-relaxed ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>
                Select an entry from the list to view its credentials, or create a new password record.
              </p>

              {/* Keyboard Shortcuts Reference */}
              <div className={`w-full p-4 rounded-2xl border space-y-2.5 text-left text-xs ${
                isDark ? 'bg-zinc-900/60 border-zinc-800/80' : 'bg-white border-slate-200 shadow-xs'
              }`}>
                <span className={`text-[10px] font-bold uppercase tracking-wider block ${isDark ? 'text-zinc-500' : 'text-slate-400'}`}>Keyboard Shortcuts</span>
                <div className={`flex justify-between ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                  <span>Quick Search</span>
                  <kbd className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-100 text-slate-700'}`}>⌘K / /</kbd>
                </div>
                <div className={`flex justify-between ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                  <span>New Entry</span>
                  <kbd className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-100 text-slate-700'}`}>⌘N</kbd>
                </div>
                <div className={`flex justify-between ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                  <span>Lock Vault</span>
                  <kbd className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-100 text-slate-700'}`}>⌘L</kbd>
                </div>
                <div className={`flex justify-between ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
                  <span>Copy Password</span>
                  <kbd className={`font-mono text-[11px] px-1.5 py-0.5 rounded ${isDark ? 'bg-zinc-800 text-zinc-300' : 'bg-slate-100 text-slate-700'}`}>⌘C</kbd>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Floating Notification Toast */}
      {toastMessage && (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 border px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2.5 text-xs backdrop-blur-md animate-in fade-in slide-in-from-bottom-3 duration-200 ${
          isDark ? 'bg-zinc-900 border-zinc-700 text-zinc-200' : 'bg-slate-900 border-slate-800 text-white'
        }`}>
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Permanent Delete Confirmation Dialog */}
      {confirmDeleteEntry && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl space-y-4 ${
            isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isDark ? 'bg-rose-600/15 text-rose-400' : 'bg-rose-50 text-rose-600'
              }`}>
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>Permanent Delete</h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  This action cannot be undone.
                </p>
              </div>
            </div>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
              Are you sure you want to permanently delete <strong>"{confirmDeleteEntry.title}"</strong>? This will remove the encrypted record forever.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setConfirmDeleteEntry(null)}
                className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isDark ? 'text-zinc-300 hover:bg-zinc-800' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await handleToggleTrash(confirmDeleteEntry, true);
                  setConfirmDeleteEntry(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm transition-all"
              >
                Delete Forever
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty Trash Confirmation Dialog */}
      {confirmEmptyTrash && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl space-y-4 ${
            isDark ? 'bg-zinc-900 border-zinc-800' : 'bg-white border-slate-200'
          }`}>
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                isDark ? 'bg-rose-600/15 text-rose-400' : 'bg-rose-50 text-rose-600'
              }`}>
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className={`text-sm font-bold ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>Empty Trash</h3>
                <p className={`text-xs mt-0.5 ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                  This action cannot be undone.
                </p>
              </div>
            </div>
            <p className={`text-xs leading-relaxed ${isDark ? 'text-zinc-300' : 'text-slate-700'}`}>
              Are you sure you want to permanently delete <strong>all {trashedEntries.length} trashed item{trashedEntries.length !== 1 ? 's' : ''}</strong>? Every record will be removed forever.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                onClick={() => setConfirmEmptyTrash(false)}
                className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
                  isDark ? 'text-zinc-300 hover:bg-zinc-800' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Cancel
              </button>
              <button
                onClick={handleEmptyTrash}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm transition-all"
              >
                Empty Trash Forever
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embedded Desktop Modals */}
      {sharingSecret !== null && (
        <ShareModal 
          secret={sharingSecret} 
          onClose={() => setSharingSecret(null)} 
        />
      )}

      {showGeneratorModal && (
        <PasswordGeneratorModal
          onClose={() => setShowGeneratorModal(false)}
        />
      )}

      {showAuditModal && (
        <SecurityAuditModal
          entries={vault.entries}
          onClose={() => setShowAuditModal(false)}
          onSelectEntry={(entry) => {
            setSelectedEntryId(entry.id);
            setIsAdding(false);
            setIsEditing(false);
          }}
        />
      )}

      {showBackupModal && (
        <BackupModal
          vault={vault}
          sessionKey={sessionKey}
          keyTokenInfo={keyTokenInfo}
          onRestoreVault={onUpdateVault}
          onClose={() => setShowBackupModal(false)}
          onOpenEmergencyKit={() => setShowEmergencyKitModal(true)}
        />
      )}

      {showStorageModal && (
        <StorageSettingsModal
          onClose={() => setShowStorageModal(false)}
          onOpenEmergencyKit={() => setShowEmergencyKitModal(true)}
          onStoragePathChanged={setStorageInfo}
        />
      )}

      {showEmergencyKitModal && keyTokenInfo && (
        <EmergencyKitModal
          tokenInfo={keyTokenInfo}
          vaultPath={storageInfo?.vaultPath}
          onClose={() => setShowEmergencyKitModal(false)}
        />
      )}
    </div>
  );
}
