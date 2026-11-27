import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AnalysisPayload,
  AnalysisSessionRecord,
  ChatMessage,
  KnowledgeDocumentRecord,
  SavedKnowledgeItem,
  SummaryMode,
  UserProfileRecord,
} from '../shared/types';

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function clampString(val: string, maxLen: number): string {
  if (!val) return '';
  return val.length <= maxLen ? val : val.slice(0, maxLen);
}

function toMs(ts: unknown): number {
  if (!ts) return Date.now();
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as any).toMillis === 'function') {
    return (ts as any).toMillis();
  }
  return Date.now();
}

export async function ensureUserProfile(user: User): Promise<UserProfileRecord> {
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        email: String(data.email || user.email || ''),
        displayName: String(data.displayName || user.displayName || 'RKI User'),
        photoURL: typeof data.photoURL === 'string' ? data.photoURL : user.photoURL || undefined,
        theme: data.theme === 'light' ? 'light' : 'dark',
        defaultDepth:
          data.defaultDepth === 'beginner' || data.defaultDepth === 'deep'
            ? data.defaultDepth
            : 'intermediate',
      };
    }

    const profilePayload: Record<string, unknown> = {
      uid: user.uid,
      email: clampString(user.email || '', 320),
      displayName: clampString(user.displayName || 'RKI User', 160),
      theme: 'dark',
      defaultDepth: 'intermediate',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (user.photoURL) {
      profilePayload.photoURL = clampString(user.photoURL, 1000);
    }

    await setDoc(ref, profilePayload);
    return {
      uid: user.uid,
      email: String(profilePayload.email),
      displayName: String(profilePayload.displayName),
      photoURL: user.photoURL || undefined,
      theme: 'dark',
      defaultDepth: 'intermediate',
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
  }
}

export async function updateUserPreferences(
  uid: string,
  updates: Partial<Pick<UserProfileRecord, 'theme' | 'defaultDepth' | 'displayName'>>,
): Promise<void> {
  const ref = doc(db, 'users', uid);
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.theme === 'dark' || updates.theme === 'light') {
      payload.theme = updates.theme;
    }
    if (
      updates.defaultDepth === 'beginner' ||
      updates.defaultDepth === 'intermediate' ||
      updates.defaultDepth === 'deep'
    ) {
      payload.defaultDepth = updates.defaultDepth;
    }
    if (typeof updates.displayName === 'string' && updates.displayName.trim()) {
      payload.displayName = clampString(updates.displayName.trim(), 160);
    }
    await updateDoc(ref, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export function subscribeUserDocuments(
  uid: string,
  onData: (docs: KnowledgeDocumentRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'documents'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: KnowledgeDocumentRecord[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          fileName: String(data.fileName),
          fileType: String(data.fileType),
          fileSize: Number(data.fileSize) || 0,
          pageCount: Number(data.pageCount) || 1,
          wordCount: Number(data.wordCount) || 0,
          processingStatus: data.processingStatus || 'completed',
          summaryStatus: data.summaryStatus || 'ready',
          extractedText: String(data.extractedText || ''),
          pagesSummary: typeof data.pagesSummary === 'string' ? data.pagesSummary : undefined,
          lastSummaryMode: data.lastSummaryMode,
          errorMessage: typeof data.errorMessage === 'string' ? data.errorMessage : undefined,
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => onError?.(err),
  );
}

export async function createDocumentRecord(
  uid: string,
  input: {
    id: string;
    fileName: string;
    fileType: string;
    fileSize: number;
    pageCount: number;
    wordCount: number;
    extractedText: string;
    pagesSummary?: string;
    lastSummaryMode: SummaryMode;
  },
): Promise<void> {
  const ref = doc(db, 'users', uid, 'documents', input.id);
  try {
    const docData: Record<string, unknown> = {
      id: input.id,
      userId: uid,
      fileName: clampString(input.fileName, 260),
      fileType: clampString(input.fileType, 32),
      fileSize: Math.max(0, Math.round(input.fileSize)),
      pageCount: Math.max(0, Math.min(10000, Math.round(input.pageCount))),
      wordCount: Math.max(0, Math.min(5000000, Math.round(input.wordCount))),
      processingStatus: 'completed',
      summaryStatus: 'ready',
      extractedText: clampString(input.extractedText, 540000),
      lastSummaryMode: input.lastSummaryMode,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (input.pagesSummary) {
      docData.pagesSummary = clampString(input.pagesSummary, 145000);
    }
    await setDoc(ref, docData);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/documents/${input.id}`);
  }
}

export async function updateDocumentMode(
  uid: string,
  docId: string,
  mode: SummaryMode,
): Promise<void> {
  const ref = doc(db, 'users', uid, 'documents', docId);
  try {
    await updateDoc(ref, {
      lastSummaryMode: mode,
      summaryStatus: 'ready',
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/documents/${docId}`);
  }
}

export async function deleteDocumentRecord(uid: string, docId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'documents', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/documents/${docId}`);
  }
}

function serializePayloadSafe(payload: AnalysisPayload): string {
  const json = JSON.stringify(payload);
  if (json.length <= 680000) return json;
  const trimmed: AnalysisPayload = {
    ...payload,
    concepts: payload.concepts.slice(0, 12).map((c) => ({
      ...c,
      sourcePassage: c.sourcePassage.slice(0, 220),
    })),
    graph: {
      nodes: payload.graph.nodes.slice(0, 20).map((n) => ({
        ...n,
        sourcePassage: n.sourcePassage.slice(0, 200),
      })),
      edges: payload.graph.edges.slice(0, 40),
    },
  };
  return JSON.stringify(trimmed).slice(0, 690000);
}

export function subscribeUserSessions(
  uid: string,
  onData: (sessions: AnalysisSessionRecord[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'sessions'), orderBy('lastAccessedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: AnalysisSessionRecord[] = [];
      for (const d of snap.docs) {
        const data = d.data();
        try {
          const payload = JSON.parse(String(data.payloadJson || '{}')) as AnalysisPayload;
          const chatMessages = JSON.parse(String(data.chatMessagesJson || '[]')) as ChatMessage[];
          items.push({
            id: d.id,
            userId: String(data.userId),
            title: String(data.title),
            documentId: String(data.documentId),
            documentName: String(data.documentName),
            summaryMode: data.summaryMode || 'intermediate',
            status: data.status || 'completed',
            payload,
            chatMessages: Array.isArray(chatMessages) ? chatMessages : [],
            createdAtMs: toMs(data.createdAt),
            lastAccessedAtMs: toMs(data.lastAccessedAt),
          });
        } catch {
          // Skip malformed session JSON
        }
      }
      onData(items);
    },
    (err) => onError?.(err),
  );
}

export async function createSessionRecord(
  uid: string,
  session: {
    id: string;
    title: string;
    documentId: string;
    documentName: string;
    summaryMode: SummaryMode;
    payload: AnalysisPayload;
    chatMessages?: ChatMessage[];
  },
): Promise<void> {
  const ref = doc(db, 'users', uid, 'sessions', session.id);
  try {
    await setDoc(ref, {
      id: session.id,
      userId: uid,
      title: clampString(session.title, 240),
      documentId: session.documentId,
      documentName: clampString(session.documentName, 260),
      summaryMode: session.summaryMode,
      status: 'completed',
      payloadJson: serializePayloadSafe(session.payload),
      chatMessagesJson: clampString(JSON.stringify(session.chatMessages || []), 145000),
      createdAt: serverTimestamp(),
      lastAccessedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/sessions/${session.id}`);
  }
}

export async function updateSessionRecord(
  uid: string,
  sessionId: string,
  updates: {
    title?: string;
    summaryMode?: SummaryMode;
    payload?: AnalysisPayload;
    chatMessages?: ChatMessage[];
  },
): Promise<void> {
  const ref = doc(db, 'users', uid, 'sessions', sessionId);
  try {
    const patch: Record<string, unknown> = {
      lastAccessedAt: serverTimestamp(),
    };
    if (updates.title) patch.title = clampString(updates.title, 240);
    if (updates.summaryMode) patch.summaryMode = updates.summaryMode;
    if (updates.payload) patch.payloadJson = serializePayloadSafe(updates.payload);
    if (updates.chatMessages) {
      patch.chatMessagesJson = clampString(JSON.stringify(updates.chatMessages), 145000);
    }
    await updateDoc(ref, patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/sessions/${sessionId}`);
  }
}

export async function deleteSessionRecord(uid: string, sessionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/sessions/${sessionId}`);
  }
}

export function subscribeSavedKnowledge(
  uid: string,
  onData: (items: SavedKnowledgeItem[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  const q = query(collection(db, 'users', uid, 'savedKnowledge'), orderBy('updatedAt', 'desc'));
  return onSnapshot(
    q,
    (snap) => {
      const items: SavedKnowledgeItem[] = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          userId: String(data.userId),
          itemType: data.itemType || 'note',
          title: String(data.title),
          content: String(data.content),
          sourceDocName: typeof data.sourceDocName === 'string' ? data.sourceDocName : undefined,
          sessionId: typeof data.sessionId === 'string' ? data.sessionId : undefined,
          pageRef: typeof data.pageRef === 'string' ? data.pageRef : undefined,
          tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
          createdAtMs: toMs(data.createdAt),
          updatedAtMs: toMs(data.updatedAt),
        };
      });
      onData(items);
    },
    (err) => onError?.(err),
  );
}

export async function saveKnowledgeItem(
  uid: string,
  item: {
    itemType: SavedKnowledgeItem['itemType'];
    title: string;
    content: string;
    sourceDocName?: string;
    sessionId?: string;
    pageRef?: string;
    tags?: string[];
  },
): Promise<string> {
  const id = makeSafeId('saved');
  const ref = doc(db, 'users', uid, 'savedKnowledge', id);
  try {
    const cleanTags = (item.tags || [])
      .map((t) => clampString(t.trim(), 40))
      .filter(Boolean)
      .slice(0, 10);
    const data: Record<string, unknown> = {
      id,
      userId: uid,
      itemType: item.itemType,
      title: clampString(item.title.trim() || 'Saved Knowledge', 240),
      content: clampString(item.content.trim() || 'No content', 39000),
      tags: cleanTags,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (item.sourceDocName) data.sourceDocName = clampString(item.sourceDocName, 260);
    if (item.sessionId) data.sessionId = clampString(item.sessionId, 128);
    if (item.pageRef) data.pageRef = clampString(item.pageRef, 64);
    await setDoc(ref, data);
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `users/${uid}/savedKnowledge/${id}`);
  }
}

export async function updateKnowledgeItem(
  uid: string,
  itemId: string,
  updates: { title: string; content: string; tags?: string[] },
): Promise<void> {
  const ref = doc(db, 'users', uid, 'savedKnowledge', itemId);
  try {
    await updateDoc(ref, {
      title: clampString(updates.title.trim(), 240),
      content: clampString(updates.content.trim(), 39000),
      tags: (updates.tags || []).map((t) => clampString(t.trim(), 40)).filter(Boolean).slice(0, 10),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/savedKnowledge/${itemId}`);
  }
}

export async function deleteSavedKnowledgeItem(uid: string, itemId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'users', uid, 'savedKnowledge', itemId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/savedKnowledge/${itemId}`);
  }
}
