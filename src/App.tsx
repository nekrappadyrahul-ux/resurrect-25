import { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Menu } from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { DocumentsView } from './components/DocumentsView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HistoryView } from './components/HistoryView';
import { NewChatWorkspace } from './components/NewChatWorkspace';
import { ResultsWorkspace } from './components/ResultsWorkspace';
import { SavedKnowledgeView } from './components/SavedKnowledgeView';
import { RkiLogo3D, Sidebar } from './components/Sidebar';
import {
  auth,
  signInWithGoogle,
  signOutGoogle,
  testFirestoreConnection,
} from './lib/firebase';
import {
  analyzeDocumentsApi,
  askDocumentAiApi,
  regenerateSummaryApi,
} from './services/apiClient';
import {
  createDocumentRecord,
  createSessionRecord,
  deleteDocumentRecord,
  deleteSavedKnowledgeItem,
  deleteSessionRecord,
  ensureUserProfile,
  makeSafeId,
  saveKnowledgeItem,
  subscribeSavedKnowledge,
  subscribeUserDocuments,
  subscribeUserSessions,
  updateDocumentMode,
  updateKnowledgeItem,
  updateSessionRecord,
  updateUserPreferences,
} from './services/firestoreService';
import {
  answerSampleQuestion,
  buildSampleAnalysis,
  SAMPLE_DOCUMENT_NAME,
  SAMPLE_DOCUMENT_TEXT,
} from './shared/sampleDocument';
import type {
  AnalysisPayload,
  AnalysisSessionRecord,
  ChatMessage,
  ConceptItem,
  CoreState,
  KnowledgeDocumentRecord,
  KnowledgeGraphNode,
  NavSection,
  ResultTab,
  SavedKnowledgeItem,
  SummaryMode,
  UserProfileRecord,
} from './shared/types';

function RkiWorkspaceApp() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    const saved = typeof window !== 'undefined' ? localStorage.getItem('rki-theme') : null;
    return saved !== 'light';
  });

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<NavSection>('new-chat');
  const [accountOpen, setAccountOpen] = useState(false);

  // Auth & User data
  const [userProfile, setUserProfile] = useState<UserProfileRecord | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [documents, setDocuments] = useState<KnowledgeDocumentRecord[]>([]);
  const [sessions, setSessions] = useState<AnalysisSessionRecord[]>([]);
  const [savedItems, setSavedItems] = useState<SavedKnowledgeItem[]>([]);

  // Active workspace / analysis state
  const [selectedMode, setSelectedMode] = useState<SummaryMode>('intermediate');
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [promptText, setPromptText] = useState('');
  const [coreState, setCoreState] = useState<CoreState>('idle');
  const [processingStage, setProcessingStage] = useState('');
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);

  const [activePayload, setActivePayload] = useState<AnalysisPayload | null>(null);
  const [activeExtractedText, setActiveExtractedText] = useState('');
  const [activeDocumentId, setActiveDocumentId] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [activeChatMessages, setActiveChatMessages] = useState<ChatMessage[]>([]);
  const [activeResultTab, setActiveResultTab] = useState<ResultTab>('summary');
  const [regeneratingMode, setRegeneratingMode] = useState(false);
  const [chatLoading, setChatLoading] = useState(false);

  // Sync Tailwind dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('rki-theme', isDark ? 'dark' : 'light');
  }, [isDark]);

  // Verify Firestore connection on boot
  useEffect(() => {
    void testFirestoreConnection();
  }, []);

  // Auth & Firestore subscriptions
  useEffect(() => {
    let unsubDocs: (() => void) | undefined;
    let unsubSessions: (() => void) | undefined;
    let unsubSaved: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      unsubDocs?.();
      unsubSessions?.();
      unsubSaved?.();

      if (!firebaseUser) {
        setUserProfile(null);
        setDocuments([]);
        setSessions([]);
        setSavedItems([]);
        setAuthLoading(false);
        return;
      }

      try {
        const profile = await ensureUserProfile(firebaseUser);
        setUserProfile(profile);
        setIsDark(profile.theme !== 'light');
        setSelectedMode(profile.defaultDepth);
        setAuthError(null);

        unsubDocs = subscribeUserDocuments(firebaseUser.uid, setDocuments);
        unsubSessions = subscribeUserSessions(firebaseUser.uid, setSessions);
        unsubSaved = subscribeSavedKnowledge(firebaseUser.uid, setSavedItems);
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : 'Failed to load profile.');
      } finally {
        setAuthLoading(false);
      }
    });

    return () => {
      unsubAuth();
      unsubDocs?.();
      unsubSessions?.();
      unsubSaved?.();
    };
  }, []);

  const handleToggleTheme = async () => {
    const next = !isDark;
    setIsDark(next);
    if (userProfile) {
      await updateUserPreferences(userProfile.uid, { theme: next ? 'dark' : 'light' }).catch(
        () => undefined,
      );
    }
  };

  const handleSignIn = async () => {
    setAuthError(null);
    setWorkspaceError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (!/popup-closed-by-user/i.test(msg)) {
        setAuthError(msg);
      }
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    setAccountOpen(false);
    handleResetToNewChat();
  };

  const handleResetToNewChat = () => {
    setActiveSection('new-chat');
    setActivePayload(null);
    setActiveExtractedText('');
    setActiveDocumentId(null);
    setActiveSessionId(null);
    setActiveChatMessages([]);
    setSelectedFiles([]);
    setPromptText('');
    setWorkspaceError(null);
    setCoreState('idle');
    setProcessingStage('');
  };

  const handleAddFiles = (files: File[]) => {
    setWorkspaceError(null);
    setSelectedFiles((prev) => {
      const combined = [...prev, ...files].slice(0, 5);
      setCoreState(combined.length > 0 ? 'upload' : 'idle');
      return combined;
    });
  };

  const handleRemoveFile = (idx: number) => {
    setSelectedFiles((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setCoreState(next.length > 0 ? 'upload' : 'idle');
      return next;
    });
  };

  const handleAnalyzeFiles = async () => {
    if (selectedFiles.length === 0) return;
    if (!userProfile) {
      await handleSignIn();
      return;
    }

    setWorkspaceError(null);
    setCoreState('processing');
    setProcessingStage('Extracting text and structural boundaries...');

    const stageTimer = setTimeout(() => {
      setCoreState('summarizing');
      setProcessingStage('Synthesizing summary, concepts, and knowledge graph...');
    }, 1800);

    try {
      const result = await analyzeDocumentsApi(selectedFiles, selectedMode, promptText);
      clearTimeout(stageTimer);

      const docId = makeSafeId('doc');
      const sessionId = makeSafeId('ses');

      await createDocumentRecord(userProfile.uid, {
        id: docId,
        fileName: result.payload.documentMeta.fileName,
        fileType: result.payload.documentMeta.fileType,
        fileSize: result.payload.documentMeta.fileSize,
        pageCount: result.payload.documentMeta.pageCount,
        wordCount: result.payload.documentMeta.wordCount,
        extractedText: result.extractedText,
        pagesSummary: result.pagesSummary,
        lastSummaryMode: selectedMode,
      });

      await createSessionRecord(userProfile.uid, {
        id: sessionId,
        title: result.payload.summary.title || result.payload.documentMeta.fileName,
        documentId: docId,
        documentName: result.payload.documentMeta.fileName,
        summaryMode: selectedMode,
        payload: result.payload,
        chatMessages: [],
      });

      setActivePayload(result.payload);
      setActiveExtractedText(result.extractedText);
      setActiveDocumentId(docId);
      setActiveSessionId(sessionId);
      setActiveChatMessages([]);
      setActiveResultTab('summary');
      setCoreState('completed');
      setProcessingStage('');
    } catch (err) {
      clearTimeout(stageTimer);
      setCoreState('error');
      setProcessingStage('');
      setWorkspaceError(err instanceof Error ? err.message : 'Document analysis failed.');
    }
  };

  const handleExploreSample = () => {
    setWorkspaceError(null);
    setActiveSection('new-chat');
    setActivePayload(buildSampleAnalysis(selectedMode));
    setActiveExtractedText(SAMPLE_DOCUMENT_TEXT);
    setActiveDocumentId(null);
    setActiveSessionId(null);
    setActiveChatMessages([]);
    setActiveResultTab('summary');
    setCoreState('completed');
  };

  const handleChangeModeInResults = async (nextMode: SummaryMode) => {
    if (!activePayload || activePayload.summary.mode === nextMode) return;
    setSelectedMode(nextMode);

    if (activePayload.documentMeta.isSample) {
      setActivePayload(buildSampleAnalysis(nextMode));
      return;
    }

    if (!userProfile || !activeExtractedText) return;
    setRegeneratingMode(true);
    try {
      const updated = await regenerateSummaryApi({
        fileName: activePayload.documentMeta.fileName,
        extractedText: activeExtractedText,
        mode: nextMode,
        fileType: activePayload.documentMeta.fileType,
        fileSize: activePayload.documentMeta.fileSize,
        pageCount: activePayload.documentMeta.pageCount,
        wordCount: activePayload.documentMeta.wordCount,
      });
      setActivePayload(updated);
      if (activeSessionId) {
        await updateSessionRecord(userProfile.uid, activeSessionId, {
          summaryMode: nextMode,
          payload: updated,
        });
      }
      if (activeDocumentId) {
        await updateDocumentMode(userProfile.uid, activeDocumentId, nextMode);
      }
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Could not update summary mode.');
    } finally {
      setRegeneratingMode(false);
    }
  };

  const handleAskQuestion = async (question: string) => {
    if (!activePayload) return;
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: question,
      grounded: true,
      createdAt: new Date().toISOString(),
    };
    const nextHistory = [...activeChatMessages, userMsg];
    setActiveChatMessages(nextHistory);
    setChatLoading(true);

    try {
      let assistantMsg: ChatMessage;
      if (activePayload.documentMeta.isSample) {
        assistantMsg = answerSampleQuestion(question);
      } else {
        if (!userProfile) {
          await handleSignIn();
          setChatLoading(false);
          return;
        }
        assistantMsg = await askDocumentAiApi({
          fileName: activePayload.documentMeta.fileName,
          extractedText: activeExtractedText,
          question,
          history: activeChatMessages.map((m) => ({ role: m.role, content: m.content })),
          mode: activePayload.summary.mode,
        });
      }

      const updatedMsgs = [...nextHistory, assistantMsg];
      setActiveChatMessages(updatedMsgs);

      if (userProfile && activeSessionId && !activePayload.documentMeta.isSample) {
        await updateSessionRecord(userProfile.uid, activeSessionId, {
          chatMessages: updatedMsgs,
        });
      }
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'assistant',
        content: err instanceof Error ? err.message : 'Could not complete your question.',
        grounded: false,
        createdAt: new Date().toISOString(),
      };
      setActiveChatMessages([...nextHistory, errMsg]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleSaveSummary = async () => {
    if (!userProfile || !activePayload) return;
    const summaryText = [
      activePayload.summary.overview,
      ...activePayload.summary.keyTakeaways.map((k) => `- ${k}`),
      activePayload.summary.conclusion,
    ]
      .filter(Boolean)
      .join('\n\n');

    await saveKnowledgeItem(userProfile.uid, {
      itemType: 'summary',
      title: `${activePayload.summary.title} (${activePayload.summary.mode})`,
      content: summaryText,
      sourceDocName: activePayload.documentMeta.fileName,
      sessionId: activeSessionId || undefined,
      tags: [activePayload.summary.mode, activePayload.documentMeta.fileType],
    });
  };

  const handleSaveConcept = async (item: ConceptItem | KnowledgeGraphNode) => {
    if (!userProfile || !activePayload) return;
    const title = 'name' in item ? item.name : item.label;
    const pageRef = 'sourcePage' in item ? item.sourcePage : item.pageRef;
    const content = [
      'definition' in item && item.definition ? item.definition : '',
      item.explanation,
      item.sourcePassage ? `Source: "${item.sourcePassage}"` : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    await saveKnowledgeItem(userProfile.uid, {
      itemType: 'concept',
      title,
      content,
      sourceDocName: activePayload.documentMeta.fileName,
      sessionId: activeSessionId || undefined,
      pageRef,
      tags: [item.chapter.slice(0, 32)],
    });
  };

  const handleSaveChatAnswer = async (msg: ChatMessage) => {
    if (!userProfile || !activePayload) return;
    await saveKnowledgeItem(userProfile.uid, {
      itemType: 'note',
      title: `AI Insight · ${activePayload.documentMeta.fileName}`,
      content: msg.content,
      sourceDocName: activePayload.documentMeta.fileName,
      sessionId: activeSessionId || undefined,
      pageRef: msg.citations?.[0]?.pageRef,
      tags: ['ask-ai'],
    });
  };

  const handleOpenDocument = (doc: KnowledgeDocumentRecord) => {
    const existingSession = sessions.find((s) => s.documentId === doc.id);
    if (existingSession) {
      setActiveSection('new-chat');
      setActivePayload(existingSession.payload);
      setActiveExtractedText(doc.extractedText);
      setActiveDocumentId(doc.id);
      setActiveSessionId(existingSession.id);
      setActiveChatMessages(existingSession.chatMessages);
      setActiveResultTab('summary');
      setCoreState('completed');
      return;
    }
    void handleReprocessDocument(doc, doc.lastSummaryMode || selectedMode);
  };

  const handleReprocessDocument = async (
    doc: KnowledgeDocumentRecord,
    mode: SummaryMode,
  ) => {
    if (!userProfile) return;
    const updatedPayload = await regenerateSummaryApi({
      fileName: doc.fileName,
      extractedText: doc.extractedText,
      mode,
      fileType: doc.fileType,
      fileSize: doc.fileSize,
      pageCount: doc.pageCount,
      wordCount: doc.wordCount,
    });
    const sessionId = makeSafeId('ses');
    await createSessionRecord(userProfile.uid, {
      id: sessionId,
      title: updatedPayload.summary.title || doc.fileName,
      documentId: doc.id,
      documentName: doc.fileName,
      summaryMode: mode,
      payload: updatedPayload,
      chatMessages: [],
    });
    await updateDocumentMode(userProfile.uid, doc.id, mode);

    setActiveSection('new-chat');
    setActivePayload(updatedPayload);
    setActiveExtractedText(doc.extractedText);
    setActiveDocumentId(doc.id);
    setActiveSessionId(sessionId);
    setActiveChatMessages([]);
    setActiveResultTab('summary');
    setCoreState('completed');
  };

  const handleOpenSession = (session: AnalysisSessionRecord) => {
    const doc = documents.find((d) => d.id === session.documentId);
    setActiveSection('new-chat');
    setActivePayload(session.payload);
    setActiveExtractedText(doc?.extractedText || SAMPLE_DOCUMENT_TEXT);
    setActiveDocumentId(session.documentId);
    setActiveSessionId(session.id);
    setActiveChatMessages(session.chatMessages);
    setActiveResultTab('summary');
    setCoreState('completed');
  };

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#FAFAFA] dark:bg-[#101112] text-zinc-900 dark:text-[#F5F5F5]">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onNewChat={handleResetToNewChat}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        isDark={isDark}
        onToggleTheme={handleToggleTheme}
        user={userProfile}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
        onOpenAccount={() => setAccountOpen(true)}
        counts={{
          documents: documents.length,
          saved: savedItems.length,
          history: sessions.length,
        }}
      />

      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Mobile Top Bar */}
        <header className="md:hidden shrink-0 h-13 px-4 border-b border-black/10 dark:border-white/10 bg-[#F4F4F5] dark:bg-[#141516] flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 -ml-2 rounded-lg text-zinc-700 dark:text-[#F5F5F5] hover:bg-black/5 dark:hover:bg-[#202223]"
          >
            <Menu className="w-5 h-5" />
          </button>
          <RkiLogo3D />
          <div className="w-8" />
        </header>

        {authError && (
          <div className="px-4 py-2.5 bg-red-500/10 border-b border-red-500/20 text-xs text-red-700 dark:text-red-300 flex items-center justify-between">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="underline ml-3 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        <main className="flex-1 overflow-y-auto">
          {activeSection === 'new-chat' && !activePayload && (
            <NewChatWorkspace
              coreState={coreState}
              processingStage={processingStage}
              errorMessage={workspaceError}
              selectedMode={selectedMode}
              onSelectMode={(m) => {
                setSelectedMode(m);
                if (userProfile) {
                  void updateUserPreferences(userProfile.uid, { defaultDepth: m }).catch(
                    () => undefined,
                  );
                }
              }}
              selectedFiles={selectedFiles}
              onAddFiles={handleAddFiles}
              onRemoveFile={handleRemoveFile}
              promptText={promptText}
              onChangePrompt={setPromptText}
              onAnalyze={handleAnalyzeFiles}
              onExploreSample={handleExploreSample}
              isDark={isDark}
              isSignedIn={Boolean(userProfile)}
              onRequireSignIn={handleSignIn}
            />
          )}

          {activeSection === 'new-chat' && activePayload && (
            <ResultsWorkspace
              payload={activePayload}
              chatMessages={activeChatMessages}
              activeTab={activeResultTab}
              onSelectTab={setActiveResultTab}
              onChangeMode={handleChangeModeInResults}
              regeneratingMode={regeneratingMode}
              onSaveSummary={handleSaveSummary}
              onSaveConcept={handleSaveConcept}
              onSaveChatAnswer={handleSaveChatAnswer}
              onAskQuestion={handleAskQuestion}
              chatLoading={chatLoading}
              isDark={isDark}
              isSignedIn={Boolean(userProfile)}
              onRequireSignIn={handleSignIn}
            />
          )}

          {activeSection === 'documents' && (
            <DocumentsView
              documents={documents}
              isSignedIn={Boolean(userProfile)}
              onSignIn={handleSignIn}
              onOpenDocument={handleOpenDocument}
              onReprocessDocument={handleReprocessDocument}
              onDeleteDocument={async (id) => {
                if (userProfile) await deleteDocumentRecord(userProfile.uid, id);
              }}
            />
          )}

          {activeSection === 'saved' && (
            <SavedKnowledgeView
              items={savedItems}
              isSignedIn={Boolean(userProfile)}
              onSignIn={handleSignIn}
              onCreateItem={async (item) => {
                if (userProfile) await saveKnowledgeItem(userProfile.uid, item);
              }}
              onUpdateItem={async (itemId, updates) => {
                if (userProfile) await updateKnowledgeItem(userProfile.uid, itemId, updates);
              }}
              onDeleteItem={async (itemId) => {
                if (userProfile) await deleteSavedKnowledgeItem(userProfile.uid, itemId);
              }}
            />
          )}

          {activeSection === 'history' && (
            <HistoryView
              sessions={sessions}
              isSignedIn={Boolean(userProfile)}
              onSignIn={handleSignIn}
              onOpenSession={handleOpenSession}
              onDeleteSession={async (id) => {
                if (userProfile) await deleteSessionRecord(userProfile.uid, id);
              }}
            />
          )}
        </main>
      </div>

      {accountOpen && userProfile && (
        <AccountModal
          user={userProfile}
          isDark={isDark}
          onToggleTheme={handleToggleTheme}
          onSavePreferences={async (updates) => {
            await updateUserPreferences(userProfile.uid, updates);
            setUserProfile((prev) => (prev ? { ...prev, ...updates } : prev));
            if (updates.defaultDepth) setSelectedMode(updates.defaultDepth);
          }}
          onSignOut={handleSignOut}
          onClose={() => setAccountOpen(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <RkiWorkspaceApp />
    </ErrorBoundary>
  );
}
