import React, { useMemo, useState } from 'react';
import { ExternalLink, History as HistoryIcon, LogIn, Search, Trash2 } from 'lucide-react';
import type { AnalysisSessionRecord } from '../shared/types';

interface HistoryViewProps {
  sessions: AnalysisSessionRecord[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onOpenSession: (session: AnalysisSessionRecord) => void;
  onDeleteSession: (sessionId: string) => Promise<void>;
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  sessions,
  isSignedIn,
  onSignIn,
  onOpenSession,
  onDeleteSession,
}) => {
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return sessions;
    return sessions.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        s.documentName.toLowerCase().includes(q) ||
        s.summaryMode.toLowerCase().includes(q),
    );
  }, [sessions, search]);

  if (!isSignedIn) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] flex items-center justify-center">
          <HistoryIcon className="w-5 h-5 text-zinc-600 dark:text-[#A1A1AA]" />
        </div>
        <h2 className="text-lg font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
          Sign in to access Analysis History
        </h2>
        <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] max-w-md mx-auto">
          Every document analysis, summary mode switch, and Ask AI conversation is saved to your session history.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium hover:opacity-90 whitespace-nowrap shrink-0"
        >
          <LogIn className="w-3.5 h-3.5" />
          <span>Sign in with Google</span>
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
            Analysis History
          </h1>
          <p className="text-xs text-zinc-500 dark:text-[#71717A] mt-0.5">
            {sessions.length} saved {sessions.length === 1 ? 'session' : 'sessions'}
          </p>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter history..."
            className="pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-900 dark:text-[#F5F5F5] placeholder:text-zinc-400 dark:placeholder:text-[#71717A] focus:outline-none w-52"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-10 text-center text-sm text-zinc-600 dark:text-[#A1A1AA]">
          No analysis sessions recorded yet.
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((session) => {
            const when = new Date(session.lastAccessedAtMs).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            });
            return (
              <div
                key={session.id}
                className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0 space-y-1">
                  <h3 className="text-sm font-medium text-zinc-900 dark:text-[#F5F5F5] truncate">
                    {session.title}
                  </h3>
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A] flex flex-wrap gap-x-2">
                    <span>{session.documentName}</span>
                    <span>·</span>
                    <span className="capitalize">{session.summaryMode} mode</span>
                    <span>·</span>
                    <span>{session.chatMessages.length} chat messages</span>
                    <span>·</span>
                    <span>{when}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenSession(session)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Resume</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Delete session"
                    onClick={() => onDeleteSession(session.id)}
                    className="p-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-zinc-500 hover:text-red-500"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
