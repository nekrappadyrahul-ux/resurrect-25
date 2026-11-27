import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  analyzeExtractedDocument,
  answerDocumentQuestion,
  regenerateSummaryForMode,
  runOcrWithGemini,
} from './server/aiEngine.ts';
import {
  createRateLimiter,
  requireFirebaseAuth,
  type AuthenticatedRequest,
} from './server/authMiddleware.ts';
import { extractDocument, type ExtractionResult } from './server/extractor.ts';
import { cleanExtractedText, MAX_FILE_SIZE_BYTES } from './src/shared/chunking.ts';
import type { NumericalChart, SummaryMode } from './src/shared/types.ts';

const PORT = 3000;
const app = express();

app.use(express.json({ limit: '5mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 5,
  },
});

const aiRateLimit = createRateLimiter(20, 2 * 60 * 1000);

function parseMode(val: unknown): SummaryMode {
  if (val === 'beginner' || val === 'intermediate' || val === 'deep') {
    return val;
  }
  return 'intermediate';
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'rki-v2',
    aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
  });
});

app.post(
  '/api/documents/analyze',
  requireFirebaseAuth,
  aiRateLimit,
  upload.array('files', 5),
  async (req: AuthenticatedRequest, res) => {
    try {
      const files = (req.files as Express.Multer.File[]) || [];
      if (files.length === 0) {
        res.status(400).json({ error: 'Please select at least one document or image to analyze.' });
        return;
      }

      const mode = parseMode(req.body?.mode);
      const userPrompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';

      const extractedList: ExtractionResult[] = [];
      for (const file of files) {
        const result = await extractDocument(
          {
            originalname: file.originalname,
            mimetype: file.mimetype,
            buffer: file.buffer,
          },
          runOcrWithGemini,
        );
        extractedList.push(result);
      }

      const primary = extractedList[0];
      const combinedFileName =
        extractedList.length === 1
          ? primary.fileName
          : `${primary.fileName} (+${extractedList.length - 1} more)`;

      const mergedPages = extractedList.flatMap((doc, docIdx) =>
        doc.pages.map((p) => ({
          pageNumber: p.pageNumber,
          text:
            extractedList.length > 1
              ? `[Source: ${doc.fileName}]\n${p.text}`
              : p.text,
          headingHint:
            p.headingHint || (extractedList.length > 1 ? `${doc.fileName} · Part ${docIdx + 1}` : undefined),
        })),
      );

      // Re-number sequential pages smoothly when merging multiple files
      const sequentialPages = mergedPages.map((p, idx) => ({
        ...p,
        pageNumber: idx + 1,
      }));

      const fullText = cleanExtractedText(
        sequentialPages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n'),
      );
      const totalSize = extractedList.reduce((acc, d) => acc + d.fileSize, 0);
      const totalWords = extractedList.reduce((acc, d) => acc + d.wordCount, 0);
      const csvCharts: NumericalChart[] = extractedList
        .map((d) => d.csvChart)
        .filter((c): c is NumericalChart => Boolean(c));

      const payload = await analyzeExtractedDocument({
        fileName: combinedFileName,
        fileType:
          extractedList.length === 1
            ? primary.fileType
            : Array.from(new Set(extractedList.map((d) => d.fileType))).join('+'),
        fileSize: totalSize,
        pages: sequentialPages,
        fullText,
        wordCount: totalWords,
        csvCharts,
        mode,
        userPrompt,
      });

      res.json({
        payload,
        extractedText: fullText,
        pagesSummary: sequentialPages
          .slice(0, 30)
          .map((p) => `Page ${p.pageNumber}: ${p.text.slice(0, 220)}`)
          .join('\n'),
        usedOcr: extractedList.some((d) => d.usedOcr),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Document analysis failed.';
      const status =
        /exceeds|empty|not a valid|unsupported|password|corrupted|No readable text/i.test(msg)
          ? 400
          : /GEMINI_API_KEY/i.test(msg)
            ? 503
            : 500;
      res.status(status).json({ error: msg });
    }
  },
);

app.post(
  '/api/documents/regenerate',
  requireFirebaseAuth,
  aiRateLimit,
  async (req: AuthenticatedRequest, res) => {
    try {
      const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : '';
      const extractedText =
        typeof req.body?.extractedText === 'string' ? req.body.extractedText.trim() : '';
      const mode = parseMode(req.body?.mode);

      if (!fileName || !extractedText) {
        res.status(400).json({ error: 'Missing document text for summary regeneration.' });
        return;
      }

      const payload = await regenerateSummaryForMode({
        fileName,
        extractedText,
        mode,
        existingMeta: {
          fileType: String(req.body?.fileType || 'DOC'),
          fileSize: Number(req.body?.fileSize) || extractedText.length,
          pageCount: Number(req.body?.pageCount) || 1,
          wordCount: Number(req.body?.wordCount) || extractedText.split(/\s+/).length,
        },
      });

      res.json({ payload });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not regenerate summary.';
      res.status(/GEMINI_API_KEY/i.test(msg) ? 503 : 500).json({ error: msg });
    }
  },
);

app.post(
  '/api/documents/chat',
  requireFirebaseAuth,
  aiRateLimit,
  async (req: AuthenticatedRequest, res) => {
    try {
      const fileName = typeof req.body?.fileName === 'string' ? req.body.fileName.trim() : '';
      const extractedText =
        typeof req.body?.extractedText === 'string' ? req.body.extractedText.trim() : '';
      const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
      const mode = parseMode(req.body?.mode);
      const history = Array.isArray(req.body?.history)
        ? req.body.history
            .filter(
              (m: any) =>
                m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string',
            )
            .map((m: any) => ({ role: m.role, content: m.content.slice(0, 2000) }))
        : [];

      if (!fileName || !extractedText || !question) {
        res.status(400).json({ error: 'Question and document context are required.' });
        return;
      }

      const message = await answerDocumentQuestion({
        fileName,
        extractedText,
        question: question.slice(0, 1500),
        history,
        mode,
      });

      res.json({ message });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Document chat request failed.';
      res.status(/GEMINI_API_KEY/i.test(msg) ? 503 : 500).json({ error: msg });
    }
  },
);

// Multer & Express safe error handler
app.use(
  (
    err: unknown,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        res.status(400).json({ error: 'Uploaded file exceeds the 25 MB size limit.' });
        return;
      }
      if (err.code === 'LIMIT_FILE_COUNT') {
        res.status(400).json({ error: 'You can upload up to 5 files per analysis.' });
        return;
      }
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Unexpected server error.';
    res.status(500).json({ error: msg });
  },
);

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RKI V2 server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
