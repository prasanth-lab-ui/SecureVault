import { ShieldCheck, AlertTriangle, AlertCircle, CheckCircle2, X, Key, ShieldAlert } from 'lucide-react';
import { VaultEntry } from '../types';
import { estimateStrength } from '../lib/utils';
import { useTheme } from '../context/ThemeContext';

interface SecurityAuditModalProps {
  entries: VaultEntry[];
  onClose: () => void;
  onSelectEntry: (entry: VaultEntry) => void;
}

export function SecurityAuditModal({ entries, onClose, onSelectEntry }: SecurityAuditModalProps) {
  const { isDark } = useTheme();

  // Analyze passwords
  const activeEntries = entries.filter(e => !e.trashed);

  const passwordCounts: Record<string, number> = {};
  activeEntries.forEach(e => {
    if (e.password) {
      passwordCounts[e.password] = (passwordCounts[e.password] || 0) + 1;
    }
  });

  const weakEntries = activeEntries.filter(e => estimateStrength(e.password).score <= 2);
  const reusedEntries = activeEntries.filter(e => e.password && passwordCounts[e.password] > 1);
  const strongEntries = activeEntries.filter(e => estimateStrength(e.password).score >= 4);

  // Calculate health score (0 - 100)
  let healthScore = 100;
  if (activeEntries.length > 0) {
    const weakPenalty = (weakEntries.length / activeEntries.length) * 50;
    const reusePenalty = (reusedEntries.length / activeEntries.length) * 35;
    healthScore = Math.max(10, Math.round(100 - weakPenalty - reusePenalty));
  }

  const getScoreBadge = (score: number) => {
    if (score >= 85) return { color: 'text-emerald-500', bg: 'bg-emerald-500/10 border-emerald-500/30', label: 'Excellent Security' };
    if (score >= 60) return { color: 'text-amber-500', bg: 'bg-amber-500/10 border-amber-500/30', label: 'Needs Improvement' };
    return { color: 'text-rose-500', bg: 'bg-rose-500/10 border-rose-500/30', label: 'At Risk' };
  };

  const badge = getScoreBadge(healthScore);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div className={`w-full max-w-2xl border rounded-2xl shadow-2xl overflow-hidden desktop-window-shadow max-h-[85vh] flex flex-col ${
        isDark ? 'bg-zinc-900 border-zinc-800 text-zinc-100' : 'bg-white border-slate-200 text-slate-800'
      }`}>
        {/* Header */}
        <div className={`px-6 py-4 border-b flex items-center justify-between shrink-0 ${
          isDark ? 'border-zinc-800 bg-zinc-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <div className="flex items-center gap-2.5">
            <div className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
              isDark ? 'bg-indigo-600/20 border-indigo-500/30 text-indigo-400' : 'bg-indigo-50 border-indigo-200 text-indigo-600'
            }`}>
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <h3 className={`font-semibold text-sm ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>Security Audit & Vault Health</h3>
              <p className={`text-[11px] ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>Zero-knowledge local security inspector</p>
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

        {/* Body Content */}
        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Health Score Banner */}
          <div className={`p-5 rounded-xl border flex items-center justify-between ${
            isDark ? 'bg-zinc-950 border-zinc-800/80' : 'bg-slate-50 border-slate-200'
          }`}>
            <div className="space-y-1">
              <span className={`text-xs font-medium ${isDark ? 'text-zinc-400' : 'text-slate-500'}`}>Overall Vault Health Score</span>
              <div className="flex items-baseline gap-2">
                <span className={`text-3xl font-bold font-mono ${isDark ? 'text-zinc-100' : 'text-slate-900'}`}>{healthScore}%</span>
                <span className={`text-xs px-2 py-0.5 rounded-full border ${badge.bg} ${badge.color} font-medium`}>
                  {badge.label}
                </span>
              </div>
            </div>
            <div className={`w-16 h-16 rounded-full border-4 flex items-center justify-center relative ${
              isDark ? 'border-zinc-800' : 'border-slate-200'
            }`}>
              <div 
                className="w-12 h-12 rounded-full flex items-center justify-center font-mono font-bold text-sm text-indigo-500 bg-indigo-500/10"
              >
                {healthScore}
              </div>
            </div>
          </div>

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-3 gap-3">
            <div className={`p-3.5 rounded-xl border ${
              isDark ? 'bg-zinc-950/60 border-zinc-800/80' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2 text-rose-500 text-xs font-medium mb-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Weak Passwords</span>
              </div>
              <span className={`text-xl font-bold font-mono ${isDark ? 'text-zinc-200' : 'text-slate-900'}`}>{weakEntries.length}</span>
            </div>

            <div className={`p-3.5 rounded-xl border ${
              isDark ? 'bg-zinc-950/60 border-zinc-800/80' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2 text-amber-500 text-xs font-medium mb-1">
                <AlertCircle className="w-3.5 h-3.5" />
                <span>Reused Passwords</span>
              </div>
              <span className={`text-xl font-bold font-mono ${isDark ? 'text-zinc-200' : 'text-slate-900'}`}>{reusedEntries.length}</span>
            </div>

            <div className={`p-3.5 rounded-xl border ${
              isDark ? 'bg-zinc-950/60 border-zinc-800/80' : 'bg-slate-50 border-slate-200'
            }`}>
              <div className="flex items-center gap-2 text-emerald-500 text-xs font-medium mb-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Strong & Unique</span>
              </div>
              <span className={`text-xl font-bold font-mono ${isDark ? 'text-zinc-200' : 'text-slate-900'}`}>{strongEntries.length}</span>
            </div>
          </div>

          {/* Weak Items List */}
          {weakEntries.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-rose-500 flex items-center gap-1.5">
                <ShieldAlert className="w-3.5 h-3.5" />
                Weak Passwords ({weakEntries.length})
              </h4>
              <div className="space-y-1.5">
                {weakEntries.map(entry => (
                  <div
                    key={entry.id}
                    onClick={() => {
                      onSelectEntry(entry);
                      onClose();
                    }}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all group ${
                      isDark 
                        ? 'bg-zinc-950 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/60' 
                        : 'bg-slate-50 border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50'
                    }`}
                  >
                    <div>
                      <span className={`text-xs font-medium transition-colors ${
                        isDark ? 'text-zinc-200 group-hover:text-indigo-400' : 'text-slate-900 group-hover:text-indigo-600'
                      }`}>{entry.title}</span>
                      <p className={`text-[11px] font-mono ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>{entry.username || 'No username'}</p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-rose-500/10 text-rose-500 border border-rose-500/20">
                      Weak Password
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Reused Items List */}
          {reusedEntries.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-500 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" />
                Reused Passwords ({reusedEntries.length})
              </h4>
              <div className="space-y-1.5">
                {reusedEntries.map(entry => (
                  <div
                    key={entry.id}
                    onClick={() => {
                      onSelectEntry(entry);
                      onClose();
                    }}
                    className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer transition-all group ${
                      isDark 
                        ? 'bg-zinc-950 border-zinc-800 hover:border-zinc-700 hover:bg-zinc-800/60' 
                        : 'bg-slate-50 border-slate-200 hover:border-amber-300 hover:bg-amber-50/50'
                    }`}
                  >
                    <div>
                      <span className={`text-xs font-medium transition-colors ${
                        isDark ? 'text-zinc-200 group-hover:text-indigo-400' : 'text-slate-900 group-hover:text-indigo-600'
                      }`}>{entry.title}</span>
                      <p className={`text-[11px] font-mono ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>{entry.username || 'No username'}</p>
                    </div>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-amber-500/10 text-amber-500 border border-amber-500/20">
                      Reused in {passwordCounts[entry.password]} items
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {weakEntries.length === 0 && reusedEntries.length === 0 && (
            <div className={`p-8 text-center border rounded-xl ${
              isDark ? 'bg-zinc-950/40 border-zinc-800/60' : 'bg-slate-50 border-slate-200'
            }`}>
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <h4 className={`text-sm font-semibold ${isDark ? 'text-zinc-200' : 'text-slate-900'}`}>No Security Issues Found</h4>
              <p className={`text-xs mt-1 ${isDark ? 'text-zinc-500' : 'text-slate-500'}`}>All credentials in your vault are unique and meet high entropy criteria.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className={`px-6 py-4 border-t flex items-center justify-end shrink-0 ${
          isDark ? 'border-zinc-800 bg-zinc-950/60' : 'border-slate-200 bg-slate-50'
        }`}>
          <button
            onClick={onClose}
            className={`px-4 py-2 rounded-xl text-xs font-medium transition-colors ${
              isDark ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200' : 'bg-slate-200 hover:bg-slate-300 text-slate-800'
            }`}
          >
            Close Audit
          </button>
        </div>
      </div>
    </div>
  );
}
