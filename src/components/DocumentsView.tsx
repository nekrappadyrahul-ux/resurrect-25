import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ExternalLink,
  FileText,
  LogIn,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import type { KnowledgeDocumentRecord, SummaryMode } from '../shared/types';

interface DocumentsViewProps {
  documents: KnowledgeDocumentRecord[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onOpenDocument: (doc: KnowledgeDocumentRecord) => void;
  onReprocessDocument: (doc: KnowledgeDocumentRecord, mode: SummaryMode) => Promise<void>;
  onDeleteDocument: (docId: string) => Promise<void>;
}

export const DocumentsView: React.FC<DocumentsViewProps> = ({
  documents,
  isSignedIn,
  onSignIn,
  onOpenDocument,
  onReprocessDocument,
  onDeleteDocument,
}) => {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'newest' | 'name' | 'size'>('newest');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? documents.filter(
          (d) =>
            d.fileName.toLowerCase().includes(q) || d.fileType.toLowerCase().includes(q),
        )
      : [...documents];

    list.sort((a, b) => {
      if (sortBy === 'name') return a.fileName.localeCompare(b.fileName);
      if (sortBy === 'size') return b.fileSize - a.fileSize;
      return b.updatedAtMs - a.updatedAtMs;
    });
    return list;
  }, [documents, search, sortBy]);

  if (!isSignedIn) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] flex items-center justify-center">
          <FileText className="w-5 h-5 text-zinc-600 dark:text-[#A1A1AA]" />
        </div>
        <h2 className="text-lg font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
          Sign in to access My Documents
        </h2>
        <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] max-w-md mx-auto">
          Your uploaded documents, extracted text, and reprocessing controls are stored privately under your Google account.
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
            My Documents
          </h1>
          <p className="text-xs text-zinc-500 dark:text-[#71717A] mt-0.5">
            {documents.length} {documents.length === 1 ? 'document' : 'documents'} indexed in your workspace
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search files..."
              className="pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-900 dark:text-[#F5F5F5] placeholder:text-zinc-400 dark:placeholder:text-[#71717A] focus:outline-none w-48"
            />
          </div>

          <div className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] px-2.5 py-1.5 text-xs text-zinc-700 dark:text-[#A1A1AA]">
            <ArrowUpDown className="w-3.5 h-3.5" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'name' | 'size')}
              aria-label="Sort documents"
              className="bg-transparent focus:outline-none text-xs"
            >
              <option value="newest" className="bg-white dark:bg-[#181A1B]">Newest</option>
              <option value="name" className="bg-white dark:bg-[#181A1B]">Name</option>
              <option value="size" className="bg-white dark:bg-[#181A1B]">Size</option>
            </select>
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-10 text-center space-y-2">
          <p className="text-sm text-zinc-700 dark:text-[#A1A1AA]">
            {documents.length === 0
              ? 'No documents uploaded yet. Start in New Chat to analyze your first document.'
              : 'No documents match your search query.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((doc) => {
            const isBusy = busyId === doc.id;
            const dateStr = new Date(doc.createdAtMs).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            });
            const sizeStr =
              doc.fileSize > 1024 * 1024
                ? `${(doc.fileSize / (1024 * 1024)).toFixed(1)} MB`
                : `${Math.max(1, Math.round(doc.fileSize / 1024))} KB`;

            return (
              <div
                key={doc.id}
                className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <FileText className="w-4 h-4 text-zinc-500 dark:text-[#A1A1AA] shrink-0" />
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-[#F5F5F5] truncate">
                      {doc.fileName}
                    </h3>
                  </div>
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A] flex flex-wrap gap-x-2">
                    <span>{doc.fileType}</span>
                    <span>·</span>
                    <span>{sizeStr}</span>
                    <span>·</span>
                    <span>{doc.pageCount} pages</span>
                    <span>·</span>
                    <span>{dateStr}</span>
                    <span>·</span>
                    <span>Status: {doc.processingStatus}</span>
                    <span>·</span>
                    <span>Summary: {doc.lastSummaryMode || doc.summaryStatus}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenDocument(doc)}
                    className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium hover:opacity-90 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open</span>
                  </button>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={async () => {
                      setBusyId(doc.id);
                      try {
                        await onReprocessDocument(doc, doc.lastSummaryMode || 'intermediate');
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-xs text-zinc-700 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#202223] flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isBusy ? 'animate-spin' : ''}`} />
                    <span>{isBusy ? 'Reprocessing...' : 'Reprocess'}</span>
                  </button>

                  {confirmDeleteId === doc.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={async () => {
                          await onDeleteDocument(doc.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-xs font-medium whitespace-nowrap shrink-0"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-xs text-zinc-600 dark:text-[#A1A1AA] whitespace-nowrap shrink-0"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      aria-label={`Delete ${doc.fileName}`}
                      onClick={() => setConfirmDeleteId(doc.id)}
                      className="p-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-zinc-500 dark:text-[#71717A] hover:text-red-500 hover:border-red-500/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
