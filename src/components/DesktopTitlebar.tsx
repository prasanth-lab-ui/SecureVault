import { Shield, Lock, Search, Plus, Sparkles, Key, RefreshCw, Moon, Sun, HardDrive, Minus, Square, X } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { minimizeDesktopWindow, maximizeDesktopWindow, closeDesktopWindow, isDesktopApp } from '../lib/desktopBridge';

interface DesktopTitlebarProps {
  onLock?: () => void;
  onNewEntry?: () => void;
  onOpenSearch?: () => void;
  onOpenGenerator?: () => void;
  onOpenStorageSettings?: () => void;
  secondsRemaining?: number;
  vaultEntryCount?: number;
  isUnlocked?: boolean;
}

export function DesktopTitlebar({
  onLock,
  onNewEntry,
  onOpenSearch,
  onOpenGenerator,
  onOpenStorageSettings,
  secondsRemaining,
  vaultEntryCount,
  isUnlocked = true,
}: DesktopTitlebarProps) {
  const { theme, isDark, toggleTheme } = useTheme();

  const formatTime = (secs?: number) => {
    if (secs === undefined || secs <= 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const handleClose = () => {
    if (isDesktopApp()) {
      closeDesktopWindow();
    } else if (onLock) {
      onLock();
    }
  };

  const handleMinimize = () => {
    if (isDesktopApp()) {
      minimizeDesktopWindow();
    }
  };

  const handleMaximize = () => {
    if (isDesktopApp()) {
      maximizeDesktopWindow();
    }
  };

  return (
    <header className={`h-12 border-b px-4 flex items-center justify-between select-none backdrop-blur-md z-30 shrink-0 transition-colors duration-200 ${
      isDark 
        ? 'bg-zinc-950/90 border-zinc-800/80 text-zinc-100' 
        : 'bg-white/95 border-slate-200/90 text-slate-800 shadow-xs'
    }`}
    style={{ WebkitAppRegion: 'drag' } as any}
    >
      {/* Left: Window Traffic Lights & App Branding */}
      <div className="flex items-center gap-4" style={{ WebkitAppRegion: 'no-drag' } as any}>
        {/* Window Controls */}
        <div className="flex items-center gap-2 group mr-2">
          <button 
            onClick={handleClose}
            title={isDesktopApp() ? "Close SecureVault" : "Lock Vault (⌘L)"}
            className="w-3 h-3 rounded-full bg-rose-500 hover:bg-rose-600 transition-colors shadow-sm cursor-pointer flex items-center justify-center text-[8px] text-rose-950 font-bold opacity-90 group-hover:opacity-100"
          >
            <span className="hidden group-hover:inline">×</span>
          </button>
          <button 
            onClick={handleMinimize}
            title="Minimize Window"
            className="w-3 h-3 rounded-full bg-amber-500 hover:bg-amber-600 transition-colors shadow-sm cursor-pointer flex items-center justify-center text-[8px] text-amber-950 font-bold opacity-90 group-hover:opacity-100"
          >
            <span className="hidden group-hover:inline">−</span>
          </button>
          <button 
            onClick={handleMaximize}
            title="Zoom / Fullscreen Window"
            className="w-3 h-3 rounded-full bg-emerald-500 hover:bg-emerald-600 transition-colors shadow-sm cursor-pointer flex items-center justify-center text-[8px] text-emerald-950 font-bold opacity-90 group-hover:opacity-100"
          >
            <span className="hidden group-hover:inline">+</span>
          </button>
        </div>

        {/* Brand */}
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded-md bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center shadow-inner">
            <Shield className="w-3.5 h-3.5 text-white" />
          </div>
          <div className="flex items-center gap-2">
            <span className={`font-semibold text-xs tracking-tight ${isDark ? 'text-zinc-200' : 'text-slate-900'}`}>
              SecureVault
            </span>
            <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded border ${
              isDark 
                ? 'text-zinc-500 bg-zinc-900 border-zinc-800' 
                : 'text-slate-500 bg-slate-100 border-slate-200'
            }`}>
              Desktop v2.4
            </span>
          </div>
        </div>
      </div>

      {/* Center: Search / Command Bar Trigger */}
      {isUnlocked && (
        <div className="flex-1 max-w-md mx-6" style={{ WebkitAppRegion: 'no-drag' } as any}>
          <button
            onClick={onOpenSearch}
            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg border text-xs transition-all shadow-inner group cursor-pointer ${
              isDark
                ? 'bg-zinc-900/90 hover:bg-zinc-900 border-zinc-800/90 hover:border-zinc-700 text-zinc-400 hover:text-zinc-200'
                : 'bg-slate-100/90 hover:bg-slate-100 border-slate-200/90 hover:border-slate-300 text-slate-500 hover:text-slate-800'
            }`}
          >
            <div className="flex items-center gap-2 truncate">
              <Search className={`w-3.5 h-3.5 transition-colors ${
                isDark ? 'text-zinc-500 group-hover:text-indigo-400' : 'text-slate-400 group-hover:text-indigo-600'
              }`} />
              <span className={`truncate font-normal ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>
                Search credentials, notes, keys...
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0 ml-2">
              <kbd className={`text-[10px] font-mono px-1.5 py-0.5 rounded shadow-xs border ${
                isDark 
                  ? 'bg-zinc-800 text-zinc-400 border-zinc-700' 
                  : 'bg-white text-slate-600 border-slate-300'
              }`}>
                ⌘K
              </kbd>
            </div>
          </button>
        </div>
      )}

      {/* Right: Status & Quick Controls */}
      <div className="flex items-center gap-2.5" style={{ WebkitAppRegion: 'no-drag' } as any}>
        {/* Storage Location Button */}
        {onOpenStorageSettings && (
          <button
            onClick={onOpenStorageSettings}
            title="Manage Vault Storage Location"
            className={`p-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
              isDark
                ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-zinc-200'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-200 hover:border-slate-300 text-slate-600 hover:text-slate-900'
            }`}
          >
            <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
            <span className="hidden xl:inline text-xs">Storage</span>
          </button>
        )}

        {/* Theme Toggle Button (Dark / Light) */}
        <button
          onClick={toggleTheme}
          title={isDark ? "Switch to Light Theme" : "Switch to Dark Theme"}
          className={`p-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
            isDark
              ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 hover:border-zinc-700 text-amber-400 hover:text-amber-300'
              : 'bg-slate-100 hover:bg-slate-200 border-slate-200 hover:border-slate-300 text-indigo-600 hover:text-indigo-700'
          }`}
        >
          {isDark ? (
            <>
              <Sun className="w-3.5 h-3.5 text-amber-400 animate-in spin-in-180 duration-300" />
              <span className="hidden xl:inline text-xs font-medium text-zinc-300">Light</span>
            </>
          ) : (
            <>
              <Moon className="w-3.5 h-3.5 text-indigo-600 animate-in spin-in-180 duration-300" />
              <span className="hidden xl:inline text-xs font-medium text-slate-700">Dark</span>
            </>
          )}
        </button>

        {isUnlocked && (
          <>
            {/* Auto-Lock Indicator */}
            {secondsRemaining !== undefined && (
              <div 
                title={`Auto-lock in ${formatTime(secondsRemaining)}`}
                className={`hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-mono ${
                  isDark
                    ? 'bg-zinc-900 border-zinc-800 text-zinc-400'
                    : 'bg-slate-100 border-slate-200 text-slate-600'
                }`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${secondsRemaining < 60 ? 'bg-amber-400 animate-pulse' : 'bg-emerald-500'}`} />
                <span>{formatTime(secondsRemaining)}</span>
              </div>
            )}

            {/* Password Generator */}
            {onOpenGenerator && (
              <button
                onClick={onOpenGenerator}
                title="Password Generator Studio"
                className={`p-1.5 rounded-lg border text-xs flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 hover:border-zinc-700 text-zinc-300 hover:text-white'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-200 hover:border-slate-300 text-slate-700 hover:text-slate-950'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
                <span className="hidden md:inline text-xs font-medium">Generator</span>
              </button>
            )}

            {/* New Entry Button */}
            {onNewEntry && (
              <button
                onClick={onNewEntry}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs shadow-sm shadow-indigo-950/20 transition-all cursor-pointer active:scale-95"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New</span>
                <kbd className="hidden lg:inline text-[9px] font-mono bg-indigo-700/80 px-1 rounded ml-0.5">⌘N</kbd>
              </button>
            )}

            {/* Lock Button */}
            {onLock && (
              <button
                onClick={onLock}
                title="Lock Vault (⌘L)"
                className={`p-1.5 rounded-lg border text-xs flex items-center gap-1.5 cursor-pointer transition-all ${
                  isDark
                    ? 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-rose-400'
                    : 'bg-slate-100 hover:bg-slate-200 border-slate-200 hover:border-slate-300 text-slate-600 hover:text-rose-600'
                }`}
              >
                <Lock className="w-3.5 h-3.5" />
                <span className="hidden xl:inline text-xs">Lock</span>
              </button>
            )}
          </>
        )}

        {!isUnlocked && (
          <div className={`flex items-center gap-1.5 text-xs font-mono ${isDark ? 'text-zinc-400' : 'text-slate-600'}`}>
            <Lock className="w-3.5 h-3.5 text-amber-500" />
            <span>Vault Encrypted</span>
          </div>
        )}
      </div>
    </header>
  );
}
