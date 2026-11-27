export type SummaryMode = 'beginner' | 'intermediate' | 'deep';

export type CoreState =
  | 'idle'
  | 'upload'
  | 'processing'
  | 'summarizing'
  | 'completed'
  | 'error';

export type NavSection = 'new-chat' | 'documents' | 'saved' | 'history';

export type ResultTab = 'summary' | 'concepts' | 'graph' | 'chapters' | 'ask-ai';

export interface ExtractedPage {
  pageNumber: number;
  text: string;
  headingHint?: string;
}

export interface DocumentChunk {
  chunkIndex: number;
  startPage: number;
  endPage: number;
  chapterTitle?: string;
  text: string;
  tokenEstimate: number;
}

export interface SummarySection {
  heading: string;
  pageRange: string;
  content: string;
  keyPoints: string[];
}

export interface DefinitionEntry {
  term: string;
  definition: string;
  pageRef?: string;
}

export interface DocumentSummary {
  title: string;
  mode: SummaryMode;
  generatedAt: string;
  overview: string;
  sections: SummarySection[];
  definitions: DefinitionEntry[];
  keyTakeaways: string[];
  examples: string[];
  conclusion: string;
}

export interface ConceptItem {
  id: string;
  name: string;
  category: 'concept' | 'topic' | 'entity' | 'idea';
  definition: string;
  explanation: string;
  importanceScore: number; // 1-100 AI-estimated heuristic score
  importanceRationale: string;
  sourcePage: string;
  chapter: string;
  relatedConcepts: string[];
  sourcePassage: string;
}

export interface ChapterNode {
  id: string;
  title: string;
  level: number;
  pageRange: string;
  summary: string;
  topics: string[];
  children?: ChapterNode[];
}

export interface TopicShare {
  topic: string;
  count: number;
  percentage: number;
  methodExplanation: string;
}

export interface TimelineEvent {
  dateOrPeriod: string;
  title: string;
  description: string;
  pageRef: string;
}

export interface NumericalDataPoint {
  label: string;
  value: number;
}

export interface NumericalChart {
  title: string;
  chartType: 'bar' | 'line' | 'pie';
  xLabel: string;
  yLabel: string;
  sourceNote: string;
  data: NumericalDataPoint[];
}

export interface ProcessStep {
  id: string;
  title: string;
  description: string;
  dependencies: string[];
  phase: string;
}

export interface KnowledgeGraphNode {
  id: string;
  label: string;
  type: 'concept' | 'topic' | 'entity' | 'idea';
  importance: number;
  pageRef: string;
  chapter: string;
  explanation: string;
  sourcePassage: string;
  relatedConcepts: string[];
}

export interface KnowledgeGraphEdge {
  source: string;
  target: string;
  relation: string;
  weight: number;
}

export interface AnalysisPayload {
  documentMeta: {
    fileName: string;
    fileType: string;
    fileSize: number;
    pageCount: number;
    wordCount: number;
    chunkCount: number;
    isSample?: boolean;
    modelUsed: string;
  };
  summary: DocumentSummary;
  concepts: ConceptItem[];
  chapters: ChapterNode[];
  graph: {
    nodes: KnowledgeGraphNode[];
    edges: KnowledgeGraphEdge[];
  };
  topicDistribution: TopicShare[];
  timeline: TimelineEvent[];
  numericalCharts: NumericalChart[];
  processDiagram: ProcessStep[];
  visualizationsAvailable: {
    knowledgeGraph: boolean;
    chapterMap: boolean;
    conceptImportance: boolean;
    topicDistribution: boolean;
    timeline: boolean;
    dataAnalysis: boolean;
    processDiagram: boolean;
  };
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: { pageRef: string; section: string; excerpt: string }[];
  grounded: boolean;
  createdAt: string;
}

export interface KnowledgeDocumentRecord {
  id: string;
  userId: string;
  fileName: string;
  fileType: string;
  fileSize: number;
  pageCount: number;
  wordCount: number;
  processingStatus: 'completed' | 'failed' | 'processing';
  summaryStatus: 'ready' | 'none' | 'error';
  extractedText: string;
  pagesSummary?: string;
  lastSummaryMode?: SummaryMode;
  errorMessage?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AnalysisSessionRecord {
  id: string;
  userId: string;
  title: string;
  documentId: string;
  documentName: string;
  summaryMode: SummaryMode;
  status: 'completed' | 'error' | 'processing';
  payload: AnalysisPayload;
  chatMessages: ChatMessage[];
  createdAtMs: number;
  lastAccessedAtMs: number;
}

export interface SavedKnowledgeItem {
  id: string;
  userId: string;
  itemType: 'summary' | 'concept' | 'note' | 'flashcard' | 'passage';
  title: string;
  content: string;
  sourceDocName?: string;
  sessionId?: string;
  pageRef?: string;
  tags: string[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  theme: 'dark' | 'light';
  defaultDepth: SummaryMode;
}
