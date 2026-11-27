import React, { useState } from 'react';
import { LogOut, X } from 'lucide-react';
import type { SummaryMode, UserProfileRecord } from '../shared/types';

interface AccountModalProps {
  user: UserProfileRecord;
  isDark: boolean;
  onToggleTheme: () => void;
  onSavePreferences: (updates: {
    displayName?: string;
    defaultDepth?: SummaryMode;
  }) => Promise<void>;
  onSignOut: () => void;
  onClose: () => void;
}

export const AccountModal: React.FC<AccountModalProps> = ({
  user,
  isDark,
  onToggleTheme,
  onSavePreferences,
  onSignOut,
  onClose,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [defaultDepth, setDefaultDepth] = useState<SummaryMode>(user.defaultDepth);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSavePreferences({ displayName, defaultDepth });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <div className="w-full max-w-md rounded-2xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
            Account & Preferences
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="p-1.5 rounded-lg text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#202223]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3 p-3 rounded-xl bg-zinc-50 dark:bg-[#141516] border border-black/10 dark:border-[#292C2E]">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt={user.displayName}
              className="w-10 h-10 rounded-lg object-cover border border-black/10 dark:border-white/10"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="w-10 h-10 rounded-lg bg-zinc-200 dark:bg-[#292C2E] flex items-center justify-center text-sm font-semibold">
              {user.displayName.slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-sm font-medium text-zinc-900 dark:text-[#F5F5F5] truncate">
              {user.displayName}
            </div>
            <div className="text-xs text-zinc-500 dark:text-[#71717A] truncate">
              {user.email}
            </div>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700 dark:text-[#A1A1AA]">
              Display Name
            </label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-sm text-zinc-900 dark:text-[#F5F5F5] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-medium text-zinc-700 dark:text-[#A1A1AA]">
              Default Summary Depth
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(['beginner', 'intermediate', 'deep'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setDefaultDepth(m)}
                  className={`py-2 rounded-lg text-xs capitalize border transition-colors ${
                    defaultDepth === m
                      ? 'bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] border-transparent font-medium'
                      : 'border-black/10 dark:border-[#292C2E] text-zinc-700 dark:text-[#A1A1AA]'
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-zinc-700 dark:text-[#A1A1AA]">Interface Theme</span>
            <button
              type="button"
              onClick={onToggleTheme}
              className="px-3 py-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-xs text-zinc-800 dark:text-[#F5F5F5]"
            >
              {isDark ? 'Dark Mode' : 'Light Mode'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-black/10 dark:border-[#292C2E]">
            <button
              type="button"
              onClick={onSignOut}
              className="px-3 py-2 rounded-lg border border-black/10 dark:border-[#292C2E] text-xs text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-[#F5F5F5] flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out</span>
            </button>

            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
