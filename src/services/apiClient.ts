import { auth } from '../lib/firebase';
import type { AnalysisPayload, ChatMessage, SummaryMode } from '../shared/types';

async function getBearerHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Please sign in with Google before running AI document analysis.');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

export interface AnalyzeResponse {
  payload: AnalysisPayload;
  extractedText: string;
  pagesSummary: string;
  usedOcr: boolean;
}

export async function analyzeDocumentsApi(
  files: File[],
  mode: SummaryMode,
  prompt?: string,
): Promise<AnalyzeResponse> {
  const headers = await getBearerHeaders();
  const formData = new FormData();
  for (const file of files) {
    formData.append('files', file);
  }
  formData.append('mode', mode);
  if (prompt?.trim()) {
    formData.append('prompt', prompt.trim());
  }

  const res = await fetch('/api/documents/analyze', {
    method: 'POST',
    headers,
    body: formData,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Document analysis failed (${res.status}).`);
  }
  return data as AnalyzeResponse;
}

export async function regenerateSummaryApi(params: {
  fileName: string;
  extractedText: string;
  mode: SummaryMode;
  fileType: string;
  fileSize: number;
  pageCount: number;
  wordCount: number;
}): Promise<AnalysisPayload> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/documents/regenerate', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Could not regenerate summary (${res.status}).`);
  }
  return data.payload as AnalysisPayload;
}

export async function askDocumentAiApi(params: {
  fileName: string;
  extractedText: string;
  question: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  mode: SummaryMode;
}): Promise<ChatMessage> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/documents/chat', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(params),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Question could not be answered (${res.status}).`);
  }
  return data.message as ChatMessage;
}
