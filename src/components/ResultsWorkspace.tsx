import React, { useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  GitBranch,
  Layers,
  Loader2,
  MessageSquare,
  Send,
  Sparkles,
} from 'lucide-react';
import type {
  AnalysisPayload,
  ChatMessage,
  ConceptItem,
  KnowledgeGraphNode,
  ResultTab,
  SummaryMode,
} from '../shared/types';
import { GraphicalAnalysis } from './GraphicalAnalysis';
import { InteractiveKnowledgeGraph } from './InteractiveKnowledgeGraph';

interface ResultsWorkspaceProps {
  payload: AnalysisPayload;
  chatMessages: ChatMessage[];
  activeTab: ResultTab;
  onSelectTab: (tab: ResultTab) => void;
  onChangeMode: (mode: SummaryMode) => void;
  regeneratingMode: boolean;
  onSaveSummary: () => Promise<void>;
  onSaveConcept: (concept: ConceptItem | KnowledgeGraphNode) => Promise<void>;
  onSaveChatAnswer: (msg: ChatMessage) => Promise<void>;
  onAskQuestion: (question: string) => Promise<void>;
  chatLoading: boolean;
  isDark: boolean;
  isSignedIn: boolean;
  onRequireSignIn: () => void;
}

const TABS: { id: ResultTab; label: string; icon: React.ReactNode }[] = [
  { id: 'summary', label: 'Summary', icon: <BookOpen className="w-3.5 h-3.5" /> },
  { id: 'concepts', label: 'Concepts', icon: <Sparkles className="w-3.5 h-3.5" /> },
  { id: 'graph', label: 'Graph', icon: <GitBranch className="w-3.5 h-3.5" /> },
  { id: 'chapters', label: 'Chapters', icon: <Layers className="w-3.5 h-3.5" /> },
  { id: 'ask-ai', label: 'Ask AI', icon: <MessageSquare className="w-3.5 h-3.5" /> },
];

const QUICK_PROMPTS = [
  'Summarize key points and conclusions',
  'Create 3 study flashcards from this document',
  'Generate exam practice questions with page citations',
];

function renderFormattedText(text: string): React.ReactNode {
  const lines = text.split('\n');
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g);
    return (
      <React.Fragment key={lineIdx}>
        {parts.map((part, pIdx) => {
          if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
            return (
              <strong key={pIdx} className="font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                {part.slice(2, -2)}
              </strong>
            );
          }
          return <React.Fragment key={pIdx}>{part}</React.Fragment>;
        })}
        {lineIdx < lines.length - 1 && <br />}
      </React.Fragment>
    );
  });
}

export const ResultsWorkspace: React.FC<ResultsWorkspaceProps> = ({
  payload,
  chatMessages,
  activeTab,
  onSelectTab,
  onChangeMode,
  regeneratingMode,
  onSaveSummary,
  onSaveConcept,
  onSaveChatAnswer,
  onAskQuestion,
  chatLoading,
  isDark,
  isSignedIn,
  onRequireSignIn,
}) => {
  const [questionInput, setQuestionInput] = useState('');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(
    payload.chapters[0]?.id || null,
  );

  const flashNotice = (label: string) => {
    setSavedNotice(label);
    setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleSaveSummaryClick = async () => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    await onSaveSummary();
    flashNotice('Summary saved');
  };

  const handleSaveConceptClick = async (item: ConceptItem | KnowledgeGraphNode) => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    await onSaveConcept(item);
    flashNotice('Concept saved');
  };

  const handleSaveAnswerClick = async (msg: ChatMessage) => {
    if (!isSignedIn) {
      onRequireSignIn();
      return;
    }
    await onSaveChatAnswer(msg);
    flashNotice('Answer saved');
  };

  const handleChatSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = questionInput.trim();
    if (!q || chatLoading) return;
    setQuestionInput('');
    await onAskQuestion(q);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-5">
      {/* Document Header */}
      <header className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-[#71717A]">
              {payload.documentMeta.isSample ? 'Sample Preview · ' : ''}
              {payload.documentMeta.fileType} · {payload.documentMeta.pageCount} pages ·{' '}
              {payload.documentMeta.wordCount.toLocaleString()} words ·{' '}
              {payload.documentMeta.chunkCount} chunks
            </div>
            <h1 className="text-lg sm:text-xl font-semibold font-display text-zinc-900 dark:text-[#F5F5F5] truncate">
              {payload.summary.title || payload.documentMeta.fileName}
            </h1>
            <p className="text-xs text-zinc-500 dark:text-[#71717A] truncate">
              Source: {payload.documentMeta.fileName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {/* Summary Depth Mode Switcher */}
            <div className="inline-flex items-center rounded-lg bg-zinc-100 dark:bg-[#141516] border border-black/10 dark:border-[#292C2E] p-0.5">
              {(['beginner', 'intermediate', 'deep'] as const).map((m) => {
                const active = payload.summary.mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    disabled={regeneratingMode}
                    onClick={() => onChangeMode(m)}
                    className={`px-2.5 py-1.5 rounded-md text-xs capitalize transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] font-medium'
                        : 'text-zinc-600 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-[#F5F5F5]'
                    }`}
                  >
                    {m}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSaveSummaryClick}
              className="px-3 py-1.5 rounded-lg border border-black/10 dark:border-white/10 bg-zinc-50 dark:bg-[#141516] hover:bg-zinc-100 dark:hover:bg-[#202223] text-xs font-medium text-zinc-900 dark:text-[#F5F5F5] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {savedNotice ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>{savedNotice}</span>
                </>
              ) : (
                <>
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>Save Summary</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 5 Results Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-black/10 dark:border-[#292C2E] pt-3">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112]'
                    : 'text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#202223] hover:text-zinc-900 dark:hover:text-[#F5F5F5]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
          {regeneratingMode && (
            <span className="ml-auto inline-flex items-center gap-1.5 text-xs text-zinc-500 dark:text-[#A1A1AA] whitespace-nowrap shrink-0">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>Updating depth...</span>
            </span>
          )}
        </div>
      </header>

      {/* TAB 1: SUMMARY */}
      {activeTab === 'summary' && (
        <div className="space-y-4">
          <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-wider text-zinc-500 dark:text-[#71717A]">
              Executive Overview · {payload.summary.mode} Mode
            </div>
            <p className="text-sm leading-relaxed text-zinc-800 dark:text-[#F5F5F5]">
              {payload.summary.overview}
            </p>
          </section>

          <div className="space-y-3">
            {payload.summary.sections.map((sec, idx) => (
              <section
                key={`${sec.heading}-${idx}`}
                className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                    {sec.heading}
                  </h2>
                  <span className="text-xs font-mono text-zinc-500 dark:text-[#71717A]">
                    {sec.pageRange}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-zinc-700 dark:text-[#A1A1AA]">
                  {sec.content}
                </p>
                {sec.keyPoints.length > 0 && (
                  <ul className="space-y-1.5 pt-1">
                    {sec.keyPoints.map((pt, pIdx) => (
                      <li
                        key={pIdx}
                        className="text-xs text-zinc-700 dark:text-[#F5F5F5] flex items-start gap-2"
                      >
                        <span className="text-zinc-400 dark:text-[#71717A] mt-0.5">—</span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {payload.summary.definitions.length > 0 && (
              <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-3">
                <h3 className="text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                  Key Definitions
                </h3>
                <div className="space-y-3">
                  {payload.summary.definitions.map((def, idx) => (
                    <div
                      key={`${def.term}-${idx}`}
                      className="rounded-lg border border-black/10 dark:border-[#292C2E] bg-zinc-50 dark:bg-[#141516] p-3 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                          {def.term}
                        </span>
                        {def.pageRef && (
                          <span className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A]">
                            {def.pageRef}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                        {def.definition}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <section className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 space-y-4">
              <div className="space-y-2">
                <h3 className="text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                  Key Takeaways
                </h3>
                <ul className="space-y-2">
                  {payload.summary.keyTakeaways.map((tk, idx) => (
                    <li
                      key={idx}
                      className="text-xs leading-relaxed text-zinc-700 dark:text-[#A1A1AA] flex items-start gap-2"
                    >
                      <span className="font-mono text-zinc-400 dark:text-[#71717A]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-zinc-800 dark:text-[#F5F5F5]">{tk}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {payload.summary.examples.length > 0 && (
                <div className="space-y-2 pt-3 border-t border-black/10 dark:border-[#292C2E]">
                  <h3 className="text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                    Grounded Examples
                  </h3>
                  <ul className="space-y-1.5">
                    {payload.summary.examples.map((ex, idx) => (
                      <li key={idx} className="text-xs text-zinc-600 dark:text-[#A1A1AA] leading-relaxed">
                        · {ex}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-black/10 dark:border-[#292C2E] space-y-1">
                <div className="text-xs font-semibold text-zinc-900 dark:text-[#F5F5F5]">
                  Conclusion
                </div>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                  {payload.summary.conclusion}
                </p>
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: CONCEPTS */}
      {activeTab === 'concepts' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rki-perspective">
          {payload.concepts.map((concept) => (
            <article
              key={concept.id}
              className="rki-card-3d rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-mono uppercase text-zinc-500 dark:text-[#71717A]">
                      {concept.category} · {concept.sourcePage} · Score {concept.importanceScore}/100
                    </div>
                    <h3 className="mt-0.5 text-base font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                      {concept.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleSaveConceptClick(concept)}
                    aria-label={`Save ${concept.name}`}
                    className="p-1.5 rounded-lg border border-black/10 dark:border-[#292C2E] text-zinc-600 dark:text-[#A1A1AA] hover:bg-zinc-100 dark:hover:bg-[#202223] shrink-0"
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="text-xs font-medium text-zinc-800 dark:text-[#F5F5F5]">
                  {concept.definition}
                </p>
                <p className="text-xs leading-relaxed text-zinc-600 dark:text-[#A1A1AA]">
                  {concept.explanation}
                </p>

                {concept.sourcePassage && (
                  <blockquote className="text-[11px] italic text-zinc-500 dark:text-[#71717A] bg-zinc-50 dark:bg-[#141516] border border-black/10 dark:border-[#292C2E] rounded-lg p-2.5">
                    "{concept.sourcePassage}"
                  </blockquote>
                )}
              </div>

              <div className="pt-2 border-t border-black/10 dark:border-[#292C2E] flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500 dark:text-[#71717A]">
                <span className="truncate">{concept.chapter}</span>
                <span>{concept.relatedConcepts.slice(0, 3).join(' · ')}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* TAB 3: GRAPH & GRAPHICAL ANALYSIS */}
      {activeTab === 'graph' && (
        <div className="space-y-6">
          <InteractiveKnowledgeGraph
            nodes={payload.graph.nodes}
            edges={payload.graph.edges}
            documentName={payload.documentMeta.fileName}
            isDark={isDark}
            onSaveConcept={handleSaveConceptClick}
          />
          <GraphicalAnalysis payload={payload} isDark={isDark} />
        </div>
      )}

      {/* TAB 4: CHAPTERS */}
      {activeTab === 'chapters' && (
        <div className="space-y-3">
          {payload.chapters.map((ch, idx) => {
            const open = expandedChapterId === ch.id;
            return (
              <div
                key={ch.id}
                className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setExpandedChapterId(open ? null : ch.id)}
                  className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-[#202223] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A]">
                      Section {String(idx + 1).padStart(2, '0')} · {ch.pageRange}
                    </div>
                    <div className="text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5] truncate">
                      {ch.title}
                    </div>
                  </div>
                  {open ? (
                    <ChevronUp className="w-4 h-4 text-zinc-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
                  )}
                </button>

                {open && (
                  <div className="px-4 pb-4 pt-1 border-t border-black/5 dark:border-[#292C2E] space-y-2.5">
                    <p className="text-xs leading-relaxed text-zinc-700 dark:text-[#A1A1AA]">
                      {ch.summary}
                    </p>
                    {ch.topics.length > 0 && (
                      <div className="text-[11px] font-mono text-zinc-500 dark:text-[#71717A]">
                        Topics: {ch.topics.join(' · ')}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 5: ASK AI (GROUNDED RAG CHAT) */}
      {activeTab === 'ask-ai' && (
        <div className="rounded-xl border border-black/10 dark:border-white/10 bg-white dark:bg-[#181A1B] flex flex-col min-h-[460px]">
          <div className="p-4 border-b border-black/10 dark:border-[#292C2E] flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold font-display text-zinc-900 dark:text-[#F5F5F5]">
                Ask Document AI
              </h2>
              <p className="text-xs text-zinc-500 dark:text-[#71717A]">
                Answers are grounded strictly in extracted passages from {payload.documentMeta.fileName}.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((qp) => (
                <button
                  key={qp}
                  type="button"
                  disabled={chatLoading}
                  onClick={() => onAskQuestion(qp)}
                  className="px-2.5 py-1 rounded-md border border-black/10 dark:border-[#292C2E] bg-zinc-50 dark:bg-[#141516] hover:bg-zinc-100 dark:hover:bg-[#202223] text-[11px] text-zinc-700 dark:text-[#A1A1AA] whitespace-nowrap shrink-0"
                >
                  {qp}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 p-4 space-y-4 overflow-y-auto max-h-[480px]">
            {chatMessages.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm text-zinc-600 dark:text-[#A1A1AA]">
                  Ask a question about concepts, evidence, methods, or generate study flashcards.
                </p>
                <p className="text-xs text-zinc-500 dark:text-[#71717A]">
                  If the document does not contain the answer, RKI will tell you explicitly.
                </p>
              </div>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] rounded-xl px-4 py-3 text-xs leading-relaxed space-y-2 ${
                      msg.role === 'user'
                        ? 'bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112]'
                        : 'bg-zinc-50 dark:bg-[#141516] border border-black/10 dark:border-[#292C2E] text-zinc-800 dark:text-[#F5F5F5]'
                    }`}
                  >
                    <div className="break-words">
                      {msg.role === 'assistant' ? renderFormattedText(msg.content) : msg.content}
                    </div>

                    {msg.role === 'assistant' && msg.citations && msg.citations.length > 0 && (
                      <div className="pt-2 border-t border-black/10 dark:border-[#292C2E] space-y-1">
                        <div className="text-[10px] font-mono uppercase text-zinc-500 dark:text-[#71717A]">
                          Document Citations
                        </div>
                        {msg.citations.map((c, idx) => (
                          <div
                            key={idx}
                            className="text-[11px] text-zinc-600 dark:text-[#A1A1AA]"
                          >
                            <span className="font-mono text-zinc-800 dark:text-[#F5F5F5]">
                              [{c.pageRef} · {c.section}]
                            </span>{' '}
                            "{c.excerpt}"
                          </div>
                        ))}
                      </div>
                    )}

                    {msg.role === 'assistant' && (
                      <div className="pt-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleSaveAnswerClick(msg)}
                          className="text-[11px] text-zinc-500 dark:text-[#A1A1AA] hover:text-zinc-900 dark:hover:text-[#F5F5F5] inline-flex items-center gap-1"
                        >
                          <Bookmark className="w-3 h-3" />
                          <span>Save Note</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
            {chatLoading && (
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-[#A1A1AA]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Searching document passages...</span>
              </div>
            )}
          </div>

          <form
            onSubmit={handleChatSubmit}
            className="p-3 border-t border-black/10 dark:border-[#292C2E] flex items-center gap-2 bg-[#F8F8F9] dark:bg-[#171819] rounded-b-xl"
          >
            <input
              type="text"
              value={questionInput}
              onChange={(e) => setQuestionInput(e.target.value)}
              placeholder="Ask a question grounded in this document..."
              disabled={chatLoading}
              className="flex-1 bg-transparent px-2 py-1.5 text-sm text-zinc-900 dark:text-[#F5F5F5] placeholder:text-zinc-400 dark:placeholder:text-[#71717A] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!questionInput.trim() || chatLoading}
              aria-label="Send question"
              className="px-3.5 py-2 rounded-lg bg-zinc-900 text-white dark:bg-[#F5F5F5] dark:text-[#101112] text-xs font-medium disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Ask</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
