import type {
  DocumentChunk,
  ExtractedPage,
  KnowledgeGraphEdge,
  KnowledgeGraphNode,
  NumericalChart,
} from './types';

export const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
  'pdf',
  'docx',
  'doc',
  'pptx',
  'ppt',
  'txt',
  'md',
  'csv',
]);

export const ALLOWED_IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
]);

export const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB per file

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.ceil(text.trim().length / 4);
}

export function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/\u0000/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function detectHeadingHint(text: string): string | undefined {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines.slice(0, 6)) {
    if (
      /^(chapter\s+\d+|section\s+\d+|part\s+[ivx\d]+|\d+\.\s+[A-Z]|#{1,3}\s+)/i.test(
        line,
      ) &&
      line.length <= 120
    ) {
      return line.replace(/^#{1,3}\s+/, '');
    }
  }
  return undefined;
}

export function chunkDocumentPages(
  pages: ExtractedPage[],
  maxTokensPerChunk = 2200,
  overlapTokens = 180,
): DocumentChunk[] {
  const cleanedPages = pages
    .map((p) => ({
      pageNumber: p.pageNumber,
      text: cleanExtractedText(p.text),
      headingHint: p.headingHint || detectHeadingHint(p.text),
    }))
    .filter((p) => p.text.length > 0);

  if (cleanedPages.length === 0) return [];

  const chunks: DocumentChunk[] = [];
  let bufferText = '';
  let startPage = cleanedPages[0].pageNumber;
  let endPage = cleanedPages[0].pageNumber;
  let currentChapter = cleanedPages[0].headingHint;

  const flushChunk = () => {
    const trimmed = bufferText.trim();
    if (!trimmed) return;
    chunks.push({
      chunkIndex: chunks.length,
      startPage,
      endPage,
      chapterTitle: currentChapter,
      text: trimmed,
      tokenEstimate: estimateTokens(trimmed),
    });
  };

  for (const page of cleanedPages) {
    const isChapterBoundary =
      Boolean(page.headingHint) &&
      page.headingHint !== currentChapter &&
      estimateTokens(bufferText) > maxTokensPerChunk * 0.45;

    if (isChapterBoundary && bufferText.trim()) {
      flushChunk();
      const tailChars = overlapTokens * 4;
      bufferText = tailChars > 0 ? bufferText.slice(-tailChars) + '\n\n' : '';
      startPage = page.pageNumber;
    }

    if (page.headingHint) {
      currentChapter = page.headingHint;
    }

    const paragraphs = page.text.split(/\n{2,}/);
    for (const para of paragraphs) {
      const pText = para.trim();
      if (!pText) continue;
      const taggedPara = `[Page ${page.pageNumber}] ${pText}`;

      // If single paragraph itself exceeds chunk budget, split by sentences/characters
      if (estimateTokens(taggedPara) > maxTokensPerChunk) {
        if (bufferText.trim()) {
          flushChunk();
          bufferText = '';
          startPage = page.pageNumber;
        }
        const maxChars = maxTokensPerChunk * 4;
        const overlapChars = overlapTokens * 4;
        let offset = 0;
        while (offset < pText.length) {
          const slice = pText.slice(offset, offset + maxChars);
          chunks.push({
            chunkIndex: chunks.length,
            startPage: page.pageNumber,
            endPage: page.pageNumber,
            chapterTitle: currentChapter,
            text: `[Page ${page.pageNumber}] ${slice}`,
            tokenEstimate: estimateTokens(slice),
          });
          if (offset + maxChars >= pText.length) break;
          offset += Math.max(200, maxChars - overlapChars);
        }
        startPage = page.pageNumber;
        endPage = page.pageNumber;
        continue;
      }

      if (estimateTokens(bufferText + '\n\n' + taggedPara) > maxTokensPerChunk) {
        flushChunk();
        const tailChars = overlapTokens * 4;
        const tail =
          tailChars > 0 && bufferText.length > tailChars
            ? bufferText.slice(-tailChars)
            : '';
        bufferText = tail ? `${tail}\n\n${taggedPara}` : taggedPara;
        startPage = page.pageNumber;
        endPage = page.pageNumber;
      } else {
        bufferText = bufferText ? `${bufferText}\n\n${taggedPara}` : taggedPara;
        endPage = page.pageNumber;
      }
    }
  }

  flushChunk();
  return chunks;
}

export function retrieveRelevantChunks(
  chunks: DocumentChunk[],
  query: string,
  topK = 5,
): DocumentChunk[] {
  if (chunks.length <= topK) return chunks;
  const terms = query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3);

  const scored = chunks.map((chunk) => {
    const lower = chunk.text.toLowerCase();
    let score = 0;
    for (const term of terms) {
      let idx = lower.indexOf(term);
      let hits = 0;
      while (idx !== -1 && hits < 8) {
        score += 1;
        hits += 1;
        idx = lower.indexOf(term, idx + term.length);
      }
    }
    if (chunk.chapterTitle) {
      const chLower = chunk.chapterTitle.toLowerCase();
      for (const term of terms) {
        if (chLower.includes(term)) score += 3;
      }
    }
    return { chunk, score };
  });

  scored.sort((a, b) => b.score - a.score || a.chunk.chunkIndex - b.chunk.chunkIndex);
  const top = scored.slice(0, topK).map((s) => s.chunk);
  top.sort((a, b) => a.chunkIndex - b.chunkIndex);
  return top;
}

export function wrapUntrustedDocumentContent(docName: string, content: string): string {
  const safeName = docName.replace(/[\r\n<>]/g, '_').slice(0, 120);
  const escaped = content
    .replace(/<\/untrusted_document_content>/gi, '[escaped_closing_tag]')
    .replace(/<untrusted_document_content/gi, '[escaped_opening_tag');
  return `<untrusted_document_content filename="${safeName}">\n${escaped}\n</untrusted_document_content>`;
}

export function validateUploadFileMeta(
  fileName: string,
  mimeType: string,
  sizeBytes: number,
): {
  valid: boolean;
  ext: string;
  category: 'document' | 'image';
  error?: string;
} {
  const parts = fileName.toLowerCase().split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1] : '';

  if (sizeBytes <= 0) {
    return { valid: false, ext, category: 'document', error: `File "${fileName}" is empty (0 bytes).` };
  }
  if (sizeBytes > MAX_FILE_SIZE_BYTES) {
    return {
      valid: false,
      ext,
      category: 'document',
      error: `File "${fileName}" exceeds the 25 MB upload limit.`,
    };
  }
  if (ALLOWED_DOCUMENT_EXTENSIONS.has(ext)) {
    return { valid: true, ext, category: 'document' };
  }
  if (ALLOWED_IMAGE_EXTENSIONS.has(ext) || mimeType.startsWith('image/')) {
    if (!ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
      return {
        valid: false,
        ext,
        category: 'image',
        error: `Image format ".${ext}" is not supported. Use JPG, JPEG, PNG, or WEBP.`,
      };
    }
    return { valid: true, ext, category: 'image' };
  }
  return {
    valid: false,
    ext,
    category: 'document',
    error: `Unsupported file type ".${ext || 'unknown'}". Supported formats: PDF, DOCX, DOC, PPTX, PPT, TXT, MD, CSV, JPG, PNG, WEBP.`,
  };
}

export function parseCsvNumericalSummary(
  csvText: string,
  fileName: string,
): NumericalChart | null {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;

  const splitRow = (row: string) =>
    row.split(',').map((cell) => cell.trim().replace(/^"|"$/g, ''));

  const headers = splitRow(lines[0]);
  if (headers.length < 2) return null;

  const rows = lines.slice(1, 25).map(splitRow);
  let labelCol = 0;
  let valueCol = -1;

  for (let c = 1; c < headers.length; c++) {
    const numericCount = rows.filter((r) => {
      const val = Number((r[c] ?? '').replace(/[%,$]/g, ''));
      return r[c] !== '' && Number.isFinite(val);
    }).length;
    if (numericCount >= Math.max(2, Math.floor(rows.length * 0.6))) {
      valueCol = c;
      break;
    }
  }

  if (valueCol === -1) return null;

  const data = rows
    .map((r) => {
      const rawVal = (r[valueCol] ?? '').replace(/[%,$]/g, '');
      const value = Number(rawVal);
      return {
        label: (r[labelCol] || 'Row').slice(0, 32),
        value,
      };
    })
    .filter((d) => Number.isFinite(d.value));

  if (data.length < 2) return null;

  return {
    title: `${headers[valueCol]} by ${headers[labelCol]}`,
    chartType: 'bar',
    xLabel: headers[labelCol],
    yLabel: headers[valueCol],
    sourceNote: `Directly parsed from ${fileName} (${data.length} rows)`,
    data: data.slice(0, 15),
  };
}

export function validateAndNormalizeGraph(
  rawNodes: KnowledgeGraphNode[],
  rawEdges: KnowledgeGraphEdge[],
): { nodes: KnowledgeGraphNode[]; edges: KnowledgeGraphEdge[] } {
  const byNormId = new Map<string, KnowledgeGraphNode>();
  const labelToId = new Map<string, string>();

  const normalizeKey = (s: string) =>
    s
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

  for (const node of rawNodes || []) {
    if (!node || !node.label || !node.label.trim()) continue;
    const labelClean = node.label.trim();
    const labelKey = labelClean.toLowerCase();
    const id = normalizeKey(node.id || labelClean) || `node-${byNormId.size + 1}`;

    if (labelToId.has(labelKey)) {
      const existingId = labelToId.get(labelKey)!;
      const existing = byNormId.get(existingId)!;
      existing.importance = Math.max(existing.importance, Math.min(100, Math.max(1, Number(node.importance) || 50)));
      existing.relatedConcepts = Array.from(
        new Set([...existing.relatedConcepts, ...(node.relatedConcepts || [])]),
      );
      continue;
    }

    if (byNormId.has(id)) continue;

    labelToId.set(labelKey, id);
    byNormId.set(id, {
      id,
      label: labelClean.slice(0, 80),
      type: ['concept', 'topic', 'entity', 'idea'].includes(node.type)
        ? node.type
        : 'concept',
      importance: Math.min(100, Math.max(1, Math.round(Number(node.importance) || 60))),
      pageRef: node.pageRef || 'p. 1',
      chapter: node.chapter || 'General',
      explanation: node.explanation || 'Extracted from document content.',
      sourcePassage: node.sourcePassage || '',
      relatedConcepts: Array.isArray(node.relatedConcepts) ? node.relatedConcepts.slice(0, 8) : [],
    });
  }

  const validIds = new Set(byNormId.keys());
  const edgeKeys = new Set<string>();
  const edges: KnowledgeGraphEdge[] = [];

  for (const edge of rawEdges || []) {
    if (!edge || !edge.source || !edge.target) continue;
    const srcNorm =
      labelToId.get(edge.source.trim().toLowerCase()) || normalizeKey(edge.source);
    const tgtNorm =
      labelToId.get(edge.target.trim().toLowerCase()) || normalizeKey(edge.target);

    if (!validIds.has(srcNorm) || !validIds.has(tgtNorm) || srcNorm === tgtNorm) {
      continue;
    }

    const pairKey = [srcNorm, tgtNorm].sort().join('::') + '::' + (edge.relation || 'relates');
    if (edgeKeys.has(pairKey)) continue;
    edgeKeys.add(pairKey);

    edges.push({
      source: srcNorm,
      target: tgtNorm,
      relation: (edge.relation || 'relates to').trim().slice(0, 48),
      weight: Math.min(10, Math.max(1, Number(edge.weight) || 2)),
    });
  }

  return {
    nodes: Array.from(byNormId.values()),
    edges,
  };
}
