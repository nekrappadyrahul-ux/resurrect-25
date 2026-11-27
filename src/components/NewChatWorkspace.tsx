import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowUp,
  BookOpen,
  File as FileIcon,
  FileText,
  Image as ImageIcon,
  Loader2,
  Plus,
  Sparkles,
  X,
} from 'lucide-react';
import { validateUploadFileMeta } from '../shared/chunking';
import type { CoreState, SummaryMode } from '../shared/types';
import { KnowledgeCore3D } from './KnowledgeCore3D';

interface NewChatWorkspaceProps {
  coreState: CoreState;
  processingStage: string;
  errorMessage: string | null;
  selectedMode: SummaryMode;
  onSelectMode: (mode: SummaryMode) => void;
  selectedFiles: File[];
  onAddFiles: (files: File[]) => void;
  onRemoveFile: (index: number) => void;
  promptText: string;
  onChangePrompt: (val: string) => void;
  onAnalyze: () => void;
  onExploreSample: () => void;
  isDark: boolean;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
}

const MODE_CARDS: {
  id: SummaryMode;
  title: string;
  subtitle: string;
  detail: string;
}[] = [
  {
    id: 'beginner',
    title: 'Beginner',
    subtitle: 'Clear concepts & plain language',
    detail: 'Structured explanations, analogies, and glossary terms.',
  },
  {
    id: 'intermediate',
    title: 'Intermediate',
    subtitle: 'Balanced analytical depth',
    detail: 'Complete section synthesis, relationships, and evidence.',
  },
  {
    id: 'deep',
    title: 'Deep',
    subtitle: 'Executive & technical compression',
    detail: 'High-signal insights, mechanisms, and quantitative takeaways.',
  },
];

export const NewChatWorkspace: React.FC<NewChatWorkspaceProps> = ({
  coreState,
  processingStage,
  errorMessage,
  selectedMode,
  onSelectMode,
  selectedFiles,
  onAddFiles,
  onRemoveFile,
  promptText,
  onChangePrompt,
  onAnalyze,
  onExploreSample,
  isDark,
  isSignedIn,
  onRequireSignIn,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const docInputRef = useRef<HTMLInputElement | null>(null);
  const imgInputRef = useRef<HTMLInputElement | null>(null);
  const anyInputRef = useRef<HTMLInputElement | null>(null);
  const menuWrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuWrapperRef.current && !menuWrapperRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleIncomingFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setLocalError(null);
    const validFiles: File[] = [];

    for (const file of Array.from(fileList)) {
      const check = validateUploadFileMeta(file.name, file.type, file.size);
      if (!check.valid) {
        setLocalError(check.error || 'Unsupported file.');
        continue;
      }
      validFiles.push(file);
    }

    if (validFiles.length > 0) {
      onAddFiles(validFiles);
    }
    setMenuOpen(false);
  };

  const isBusy = coreState === 'processing' || coreState === 'summarizing';
  const activeError = errorMessage || localError;

  return (
    <div
      className="min-h-full flex flex-col items-center justify-center px-4 py-8 sm:py-10"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        handleIncomingFiles(e.dataTransfer.files);
      }}
    >
      <div className="w-full max-w-3xl mx-auto flex flex-col items-center space-y-6">
        {/* Central 3D Knowledge Core */}
        <KnowledgeCore3D
          state={coreState}
          isDark={isDark}
          fileCount={selectedFiles.length}
          errorMessage={activeError || undefined}
        />

        {/* Hero Copy */}
        <div className="text-center space-y-2 max-w-xl">
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight font-display text-zinc-900 dark:text-[#F5F5F5]">
            Turn documents into knowledge.
          </h1>
          <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
            Upload a document, understand the important concepts, and build knowledge faster.
          </p>
        </div>

        {/* Error Banner */}
        {activeError && (
          <div
            role="alert"
            className="w-full rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{activeError}</span>
          </div>
        )}

        {/* Active Processing Banner */}
        {isBusy && (
          <div className="w-full rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-zinc-800 dark:text-[#F5F5F5]">
              <Loader2 className="w-4 h-4 animate-spin shrink-0 text-zinc-600 dark:text-[#A1A1AA]" />
              <span>{processingStage || 'Processing document...'}</span>
            </div>
            <span className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A] uppercase">
              {selectedMode}
            </span>
          </div>
        )}

        {/* Glass-Grey Input & Upload Surface */}
        <div
          className={`w-full rounded-2xl border transition-colors bg-[#F8F8F9] dark:bg-[#171819] p-3 sm:p-4 shadow-sm ${
            isDragging
              ? 'border-zinc-900 dark:border-white/40'
              : 'border-black/10 dark:border-white/10'
          }`}
        >
          {/* Hidden File Inputs */}
          <input
            ref={docInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,.csv"
            className="hidden"
            onChange={(e) => {
              handleIncomingFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={imgInputRef}
            type="file"
            multiple
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              handleIncomingFiles(e.target.files);
              e.target.value = '';
            }}
          />
          <input
            ref={anyInputRef}
            type="file"
            multiple
            accept=".pdf,.docx,.doc,.pptx,.ppt,.txt,.md,.csv,.jpg,.jpeg,.png,.webp"
            className="hidden"
            onChange={(e) => {
              handleIncomingFiles(e.target.files);
              e.target.value = '';
            }}
          />

          {/* Selected Files List */}
          {selectedFiles.length > 0 && (
            <div className="flex flex-wrap gap-2 mb-3 pb-3 border-b border-black/10 dark:border-[#292C2E]">
              {selectedFiles.map((file, idx) => (
                <div
                  key={`${file.name}-${idx}`}
                  className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-white dark:bg-[#181A1B] border border-black/10 dark:border-[#292C2E] text-xs text-zinc-800 dark:text-[#F5F5F5]"
                >
                  <FileText className="w-3.5 h-3.5 text-zinc-500 dark:text-[#A1A1AA] shrink-0" />
                  <span className="max-w-[180px] truncate">{file.name}</span>
                  <span className="text-[11px] font-mono text-zinc-400 dark:text-[#71717A]">
                    {file.size > 1024 * 1024
                      ? `${(file.size / (1024 * 1024)).toFixed(1)}MB`
                      : `${Math.max(1, Math.round(file.size / 1024))}KB`}
                  </span>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => onRemoveFile(idx)}
                    disabled={isBusy}
                    className="p-0.5 rounded hover:bg-black/5 dark:hover:bg-[#202223] text-zinc-500 dark:text-[#71717A]"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Main Input Bar */}
          <div className="flex items-end gap-2.5">
            <div ref={menuWrapperRef} className="relative shrink-0">
              <button
                type="button"
                aria-label="Add document, image, or file"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((o) => !o)}
                disabled={isBusy}
                className="w-9 h-9 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] hover:bg-zinc-100 dark:hover:bg-[#202223] flex items-center justify-center text-zinc-800 dark:text-[#F5F5F5] transition-colors"
              >
                <Plus className="w-4 h-4" />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute left-0 bottom-11 z-30 w-52 rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] shadow-xl p-1.5 space-y-0.5"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => docInputRef.current?.click()}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-zinc-800 dark:text-[#F5F5F5] hover:bg-zinc-100 dark:hover:bg-[#202223] text-left"
                  >
                    <FileText className="w-3.5 h-3.5 text-zinc-500 dark:text-[#A1A1AA]" />
                    <div>
                      <div className="font-medium">Document</div>
                      <div className="text-[10px] text-zinc-500 dark:text-[#71717A]">
                        PDF, DOCX, PPTX, MD, CSV
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => imgInputRef.current?.click()}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-zinc-800 dark:text-[#F5F5F5] hover:bg-zinc-100 dark:hover:bg-[#202223] text-left"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-zinc-500 dark:text-[#A1A1AA]" />
                    <div>
                      <div className="font-medium">Image</div>
                      <div className="text-[10px] text-zinc-500 dark:text-[#71717A]">
                        OCR for JPG, PNG, WEBP
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => anyInputRef.current?.click()}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs text-zinc-800 dark:text-[#F5F5F5] hover:bg-zinc-100 dark:hover:bg-[#202223] text-left"
                  >
                    <FileIcon className="w-3.5 h-3.5 text-zinc-500 dark:text-[#A1A1AA]" />
                    <div>
                      <div className="font-medium">File</div>
                      <div className="text-[10px] text-zinc-500 dark:text-[#71717A]">
                        Browse any supported file
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <textarea
              rows={2}
              value={promptText}
              onChange={(e) => onChangePrompt(e.target.value)}
              disabled={isBusy}
              placeholder="Optional focus instruction (e.g., focus on causal mechanisms, experimental results, or key definitions)..."
              className="flex-1 resize-none bg-transparent text-sm text-zinc-900 dark:text-[#F5F5F5] placeholder:text-zinc-400 dark:placeholder:text-[#71717A] focus:outline-none py-1.5 leading-relaxed"
            />

            <button
              type="button"
              onClick={() => {
                if (!isSignedIn && selectedFiles.length > 0) {
                  onRequireSignIn();
                  return;
                }
                onAnalyze();
              }}
              disabled={isBusy || selectedFiles.length === 0}
              aria-label="Analyze document"
              className={`h-9 px-3.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
                selectedFiles.length > 0 && !isBusy
                  ? 'bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] hover:opacity-90'
                  : 'bg-zinc-200 text-zinc-400 dark:bg-[#292C2E] dark:text-[#71717A] cursor-not-allowed'
              }`}
            >
              {isBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ArrowUp className="w-3.5 h-3.5" />
              )}
              <span>Analyze</span>
            </button>
          </div>

          <div className="mt-2.5 pt-2.5 border-t border-black/5 dark:border-[#292C2E]/70 flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-[#71717A]">
            <span>
              Supports PDF, DOCX, PPTX, TXT, MD, CSV & OCR Images · Drag & drop or use +
            </span>
            {!isSignedIn && (
              <button
                type="button"
                onClick={onRequireSignIn}
                className="text-zinc-800 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-[#F5F5F5] underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                Sign in with Google for personal AI workspace
              </button>
            )}
          </div>
        </div>

        {/* Summary Depth Mode Selector */}
        <div className="w-full grid grid-cols-1 sm:grid-cols-3 gap-3 rki-perspective">
          {MODE_CARDS.map((card) => {
            const active = selectedMode === card.id;
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectMode(card.id)}
                disabled={isBusy}
                className={`rki-card-3d text-left rounded-xl p-4 border transition-colors ${
                  active
                    ? 'bg-white dark:bg-[#181A1B] border-zinc-900 dark:border-white/30'
                    : 'bg-zinc-100/70 dark:bg-[#141516] border-black/10 dark:border-white/10 hover:bg-white dark:hover:bg-[#181A1B]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                    {card.title}
                  </span>
                  <span className="text-[10px] font-mono uppercase text-zinc-500 dark:text-[#71717A]">
                    {active ? 'Selected' : 'Depth'}
                  </span>
                </div>
                <div className="mt-1 text-xs font-medium text-zinc-700 dark:text-[#A1A1AA]">
                  {card.subtitle}
                </div>
                <p className="mt-1 text-[11px] text-zinc-500 dark:text-[#71717A] leading-relaxed">
                  {card.detail}
                </p>
              </button>
            );
          })}
        </div>

        {/* Sample Paper Exploration Action */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            onClick={onExploreSample}
            disabled={isBusy}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] hover:bg-zinc-100 dark:hover:bg-[#202223] text-xs font-medium text-zinc-800 dark:text-[#F5F5F5] transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5 text-zinc-500 dark:text-[#A1A1AA]" />
            <span>Explore Sample Paper (Distributed Consensus)</span>
          </button>
          <span className="inline-flex items-center gap-1.5 text-[11px] text-zinc-500 dark:text-[#71717A]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Interactive graph, chapters, charts & Q&A preview</span>
          </span>
        </div>
      </div>
    </div>
  );
};
