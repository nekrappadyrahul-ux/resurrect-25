import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Download,
  Edit3,
  LogIn,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { SavedKnowledgeItem } from '../shared/types';

interface SavedKnowledgeViewProps {
  items: SavedKnowledgeItem[];
  isSignedIn: boolean;
  onSignIn: () => void;
  onCreateItem: (item: {
    itemType: SavedKnowledgeItem['itemType'];
    title: string;
    content: string;
    tags: string[];
  }) => Promise<void>;
  onUpdateItem: (
    itemId: string,
    updates: { title: string; content: string; tags: string[] },
  ) => Promise<void>;
  onDeleteItem: (itemId: string) => Promise<void>;
}

export const SavedKnowledgeView: React.FC<SavedKnowledgeViewProps> = ({
  items,
  isSignedIn,
  onSignIn,
  onCreateItem,
  onUpdateItem,
  onDeleteItem,
}) => {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState<'all' | SavedKnowledgeItem['itemType']>('all');
  const [creating, setCreating] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<SavedKnowledgeItem['itemType']>('note');
  const [newContent, setNewContent] = useState('');
  const [newTags, setNewTags] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (filterType !== 'all' && item.itemType !== filterType) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.content.toLowerCase().includes(q) ||
        (item.sourceDocName || '').toLowerCase().includes(q) ||
        item.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [items, filterType, search]);

  const handleExportMarkdown = () => {
    const md = filtered
      .map(
        (it) =>
          `## [${it.itemType.toUpperCase()}] ${it.title}\n${
            it.sourceDocName ? `Source: ${it.sourceDocName}${it.pageRef ? ` (${it.pageRef})` : ''}\n` : ''
          }\n${it.content}\n`,
      )
      .join('\n---\n\n');
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rki-saved-knowledge.md';
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isSignedIn) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-12 h-12 mx-auto rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] flex items-center justify-center">
          <Bookmark className="w-5 h-5 text-zinc-600 dark:text-[#A1A1AA]" />
        </div>
        <h2 className="text-lg font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
          Sign in to access Saved Knowledge
        </h2>
        <p className="text-sm text-zinc-600 dark:text-[#A1A1AA] max-w-md mx-auto">
          Save document summaries, extracted concepts, notes, and flashcards across sessions in your private knowledge base.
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
            Saved Knowledge
          </h1>
          <p className="text-xs text-zinc-500 dark:text-[#71717A] mt-0.5">
            {items.length} saved {items.length === 1 ? 'item' : 'items'} · summaries, concepts, notes & flashcards
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCreating((v) => !v)}
            className="px-3 py-1.5 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Note</span>
          </button>

          {filtered.length > 0 && (
            <button
              type="button"
              onClick={handleExportMarkdown}
              className="px-3 py-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] bg-white dark:bg-[#181A1B] text-xs text-zinc-800 dark:text-[#F5F5F5] hover:bg-zinc-100 dark:hover:bg-[#202223] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export MD</span>
            </button>
          )}
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 bg-zinc-100 dark:bg-[#141516] border border-black/10 dark:border-[#292C2E] rounded-lg p-0.5">
          {(['all', 'summary', 'concept', 'note', 'flashcard', 'passage'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`px-2.5 py-1 rounded-md text-xs capitalize transition-colors whitespace-nowrap shrink-0 ${
                filterType === t
                  ? 'bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] font-medium'
                  : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-[#F5F5F5]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-[#71717A] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search saved items..."
            className="pl-8 pr-3 py-1.5 rounded-lg bg-white dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-900 dark:text-[#F5F5F5] placeholder:text-zinc-400 dark:placeholder:text-[#71717A] focus:outline-none w-52"
          />
        </div>
      </div>

      {/* Create New Note Form */}
      {creating && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!newTitle.trim() || !newContent.trim()) return;
            await onCreateItem({
              itemType: newType,
              title: newTitle.trim(),
              content: newContent.trim(),
              tags: newTags
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            });
            setNewTitle('');
            setNewContent('');
            setNewTags('');
            setCreating(false);
          }}
          className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-4 space-y-3"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase font-mono text-zinc-500 dark:text-[#71717A]">
              Create Knowledge Entry
            </h3>
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="p-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-[#F5F5F5]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Title..."
              required
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-900 dark:text-[#F5F5F5] focus:outline-none"
            />
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as SavedKnowledgeItem['itemType'])}
              className="px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-900 dark:text-[#F5F5F5] focus:outline-none"
            >
              <option value="note">Note</option>
              <option value="flashcard">Flashcard</option>
              <option value="concept">Concept</option>
              <option value="passage">Passage</option>
            </select>
          </div>
          <textarea
            rows={4}
            value={newContent}
            onChange={(e) => setNewContent(e.target.value)}
            placeholder="Write your note, insight, or Q/A flashcard..."
            required
            className="w-full px-3 py-2 rounded-lg bg-zinc-50 dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-900 dark:text-[#F5F5F5] focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <input
              type="text"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              placeholder="Tags (comma-separated)..."
              className="flex-1 px-3 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-900 dark:text-[#F5F5F5] focus:outline-none"
            />
            <button
              type="submit"
              className="px-4 py-1.5 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium whitespace-nowrap shrink-0"
            >
              Save Entry
            </button>
          </div>
        </form>
      )}

      {/* List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-10 text-center text-sm text-zinc-600 dark:text-[#A1A1AA]">
          No saved knowledge entries found. Save summaries, concepts, or AI answers from any document analysis.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const isEditing = editingId === item.id;
            return (
              <article
                key={item.id}
                className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-4 flex flex-col justify-between gap-3"
              >
                {isEditing ? (
                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs font-medium text-zinc-900 dark:text-[#F5F5F5]"
                    />
                    <textarea
                      rows={4}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-zinc-50 dark:bg-[#171819] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-800 dark:text-[#F5F5F5]"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 rounded-md border border-black/10 dark:border-[#292C2E] text-xs text-zinc-600 dark:text-[#A1A1AA]"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await onUpdateItem(item.id, {
                            title: editTitle,
                            content: editContent,
                            tags: item.tags,
                          });
                          setEditingId(null);
                        }}
                        className="px-2.5 py-1 rounded-md bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium"
                      >
                        Save
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-mono uppercase text-zinc-500 dark:text-[#71717A]">
                            {item.itemType}
                            {item.pageRef ? ` · ${item.pageRef}` : ''}
                            {item.sourceDocName ? ` · ${item.sourceDocName}` : ''}
                          </div>
                          <h3 className="mt-0.5 text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                            {item.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            aria-label="Edit item"
                            onClick={() => {
                              setEditingId(item.id);
                              setEditTitle(item.title);
                              setEditContent(item.content);
                            }}
                            className="p-1.5 rounded-md text-zinc-500 hover:bg-zinc-100 dark:hover:bg-[#202223]"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label="Delete item"
                            onClick={() => onDeleteItem(item.id)}
                            className="p-1.5 rounded-md text-zinc-500 hover:text-red-500 hover:bg-zinc-100 dark:hover:bg-[#202223]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-600 dark:text-[#A1A1AA] whitespace-pre-wrap">
                        {item.content}
                      </p>
                    </div>

                    {item.tags.length > 0 && (
                      <div className="pt-2 border-t border-black/5 dark:border-[#292C2E] text-[11px] font-mono text-zinc-500 dark:text-[#71717A]">
                        {item.tags.join(' · ')}
                      </div>
                    )}
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
