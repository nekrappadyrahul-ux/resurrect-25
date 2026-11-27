import JSZip from 'jszip';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import {
  cleanExtractedText,
  detectHeadingHint,
  parseCsvNumericalSummary,
  validateUploadFileMeta,
} from '../src/shared/chunking.ts';
import type { ExtractedPage, NumericalChart } from '../src/shared/types.ts';

export interface ExtractionResult {
  fileName: string;
  fileType: string;
  fileSize: number;
  pages: ExtractedPage[];
  fullText: string;
  wordCount: number;
  csvChart: NumericalChart | null;
  usedOcr: boolean;
}

export type OcrFn = (params: {
  buffer: Buffer;
  mimeType: string;
  fileName: string;
  isPdfScan?: boolean;
}) => Promise<string>;

function hasMagicBytes(buffer: Buffer, expected: number[], offset = 0): boolean {
  if (buffer.length < offset + expected.length) return false;
  for (let i = 0; i < expected.length; i++) {
    if (buffer[offset + i] !== expected[i]) return false;
  }
  return true;
}

function verifyMagicBytes(ext: string, buffer: Buffer, fileName: string): void {
  if (ext === 'pdf') {
    const header = buffer.subarray(0, 1024).toString('latin1');
    if (!header.includes('%PDF-')) {
      throw new Error(`"${fileName}" is not a valid PDF file (missing %PDF header).`);
    }
  } else if (ext === 'docx' || ext === 'pptx') {
    // ZIP container: PK\x03\x04 or empty archive PK\x05\x06
    const isZip =
      hasMagicBytes(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
      hasMagicBytes(buffer, [0x50, 0x4b, 0x05, 0x06]);
    if (!isZip) {
      throw new Error(`"${fileName}" appears corrupted or is not a valid .${ext.toUpperCase()} archive.`);
    }
  } else if (ext === 'doc' || ext === 'ppt') {
    const isOle2 = hasMagicBytes(buffer, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    const isZip = hasMagicBytes(buffer, [0x50, 0x4b, 0x03, 0x04]);
    const isRtf = buffer.subarray(0, 16).toString('ascii').startsWith('{\\rtf');
    if (!isOle2 && !isZip && !isRtf) {
      throw new Error(`"${fileName}" is not a recognized legacy .${ext.toUpperCase()} binary document.`);
    }
  } else if (ext === 'png') {
    if (!hasMagicBytes(buffer, [0x89, 0x50, 0x4e, 0x47])) {
      throw new Error(`"${fileName}" is not a valid PNG image.`);
    }
  } else if (ext === 'jpg' || ext === 'jpeg') {
    if (!hasMagicBytes(buffer, [0xff, 0xd8, 0xff])) {
      throw new Error(`"${fileName}" is not a valid JPEG image.`);
    }
  } else if (ext === 'webp') {
    const riff = buffer.subarray(0, 4).toString('ascii') === 'RIFF';
    const webp = buffer.subarray(8, 12).toString('ascii') === 'WEBP';
    if (!riff || !webp) {
      throw new Error(`"${fileName}" is not a valid WEBP image.`);
    }
  }
}

function decodeXmlEntities(xml: string): string {
  return xml
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function extractLegacyOleText(buffer: Buffer): string {
  // Extract readable UTF-16LE runs and ASCII runs from legacy .doc/.ppt OLE2 binaries
  const chunks: string[] = [];
  let currentAscii = '';
  for (let i = 0; i < buffer.length; i++) {
    const b = buffer[i];
    if ((b >= 32 && b <= 126) || b === 10 || b === 13 || b === 9) {
      currentAscii += String.fromCharCode(b);
    } else {
      if (currentAscii.trim().length >= 24) {
        chunks.push(currentAscii.trim());
      }
      currentAscii = '';
    }
  }
  if (currentAscii.trim().length >= 24) {
    chunks.push(currentAscii.trim());
  }

  // Also scan UTF-16LE sequences common in WordDocument streams
  const utf16Runs: string[] = [];
  let currentUtf16 = '';
  for (let i = 0; i + 1 < buffer.length; i += 2) {
    const lo = buffer[i];
    const hi = buffer[i + 1];
    if (hi === 0 && ((lo >= 32 && lo <= 126) || lo === 10 || lo === 13)) {
      currentUtf16 += String.fromCharCode(lo);
    } else {
      if (currentUtf16.trim().length >= 20) {
        utf16Runs.push(currentUtf16.trim());
      }
      currentUtf16 = '';
    }
  }
  if (currentUtf16.trim().length >= 20) {
    utf16Runs.push(currentUtf16.trim());
  }

  const combined = utf16Runs.length > 0 ? utf16Runs : chunks;
  const filtered = combined.filter(
    (s) =>
      !/^(Microsoft|Root Entry|WordDocument|SummaryInformation|DocumentSummaryInformation|Times New Roman|Arial|Calibri)/i.test(
        s,
      ) && /[a-zA-Z]{3,}/.test(s),
  );
  return cleanExtractedText(Array.from(new Set(filtered)).join('\n\n'));
}

function paginatePlainText(text: string, charsPerPage = 2600): ExtractedPage[] {
  const cleaned = cleanExtractedText(text);
  if (!cleaned) return [];

  // Respect explicit [Page N] markers if present
  if (/\[Page\s+\d+\]/i.test(cleaned)) {
    const segments = cleaned.split(/\[Page\s+\d+\]/i).filter((s) => s.trim());
    return segments.map((seg, idx) => ({
      pageNumber: idx + 1,
      text: cleanExtractedText(seg),
      headingHint: detectHeadingHint(seg),
    }));
  }

  const paragraphs = cleaned.split(/\n{2,}/);
  const pages: ExtractedPage[] = [];
  let buf = '';
  for (const para of paragraphs) {
    if (buf && buf.length + para.length > charsPerPage) {
      pages.push({
        pageNumber: pages.length + 1,
        text: buf.trim(),
        headingHint: detectHeadingHint(buf),
      });
      buf = para;
    } else {
      buf = buf ? `${buf}\n\n${para}` : para;
    }
  }
  if (buf.trim()) {
    pages.push({
      pageNumber: pages.length + 1,
      text: buf.trim(),
      headingHint: detectHeadingHint(buf),
    });
  }
  return pages;
}

export async function extractDocument(
  file: { originalname: string; mimetype: string; buffer: Buffer },
  ocrFn?: OcrFn,
): Promise<ExtractionResult> {
  const meta = validateUploadFileMeta(file.originalname, file.mimetype, file.buffer.length);
  if (!meta.valid) {
    throw new Error(meta.error || 'Invalid uploaded file.');
  }

  const ext = meta.ext;
  verifyMagicBytes(ext, file.buffer, file.originalname);

  let pages: ExtractedPage[] = [];
  let csvChart: NumericalChart | null = null;
  let usedOcr = false;

  if (ext === 'txt' || ext === 'md' || ext === 'csv') {
    const text = cleanExtractedText(file.buffer.toString('utf-8'));
    if (!text) {
      throw new Error(`"${file.originalname}" contains no readable text.`);
    }
    if (ext === 'csv') {
      csvChart = parseCsvNumericalSummary(text, file.originalname);
    }
    pages = paginatePlainText(text);
  } else if (ext === 'pdf') {
    const parser = new PDFParse({ data: file.buffer });
    try {
      const result = await parser.getText();
      if (Array.isArray(result.pages) && result.pages.length > 0) {
        pages = result.pages
          .map((p, idx) => {
            const cleaned = cleanExtractedText(p.text || '');
            return {
              pageNumber: p.num || idx + 1,
              text: cleaned,
              headingHint: detectHeadingHint(cleaned),
            };
          })
          .filter((p) => p.text.length > 0);
      } else if (result.text) {
        pages = paginatePlainText(result.text);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/password|encrypted/i.test(msg)) {
        throw new Error(`"${file.originalname}" is password-protected or encrypted. Please remove the password and retry.`);
      }
      throw new Error(`Could not parse PDF "${file.originalname}": ${msg}`);
    } finally {
      await parser.destroy().catch(() => undefined);
    }

    const combinedLen = pages.reduce((acc, p) => acc + p.text.length, 0);
    if (combinedLen < 80 && ocrFn) {
      // Likely a scanned PDF — attempt Gemini PDF OCR
      const ocrText = await ocrFn({
        buffer: file.buffer,
        mimeType: 'application/pdf',
        fileName: file.originalname,
        isPdfScan: true,
      });
      const cleanedOcr = cleanExtractedText(ocrText);
      if (cleanedOcr.length > combinedLen) {
        pages = paginatePlainText(cleanedOcr);
        usedOcr = true;
      }
    }
  } else if (ext === 'docx') {
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const text = cleanExtractedText(result.value || '');
    if (!text) {
      throw new Error(`No readable text was found inside "${file.originalname}".`);
    }
    pages = paginatePlainText(text);
  } else if (ext === 'pptx') {
    const zip = await JSZip.loadAsync(file.buffer);
    const slideFiles = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const numA = parseInt(a.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
        const numB = parseInt(b.match(/slide(\d+)\.xml/i)?.[1] || '0', 10);
        return numA - numB;
      });

    if (slideFiles.length === 0) {
      throw new Error(`No slides were found inside "${file.originalname}".`);
    }

    for (let i = 0; i < slideFiles.length; i++) {
      const xml = await zip.files[slideFiles[i]].async('string');
      const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
        decodeXmlEntities(m[1]),
      );
      const slideText = cleanExtractedText(matches.join(' '));
      if (slideText) {
        pages.push({
          pageNumber: i + 1,
          text: slideText,
          headingHint: `Slide ${i + 1}`,
        });
      }
    }
  } else if (ext === 'doc' || ext === 'ppt') {
    // Some modern tools save .doc/.ppt with ZIP or RTF wrappers
    if (hasMagicBytes(file.buffer, [0x50, 0x4b, 0x03, 0x04])) {
      if (ext === 'doc') {
        const result = await mammoth.extractRawText({ buffer: file.buffer });
        pages = paginatePlainText(result.value || '');
      } else {
        const zip = await JSZip.loadAsync(file.buffer);
        const slideFiles = Object.keys(zip.files).filter((n) => /slide\d+\.xml$/i.test(n));
        for (let i = 0; i < slideFiles.length; i++) {
          const xml = await zip.files[slideFiles[i]].async('string');
          const matches = Array.from(xml.matchAll(/<a:t[^>]*>([\s\S]*?)<\/a:t>/g)).map((m) =>
            decodeXmlEntities(m[1]),
          );
          const slideText = cleanExtractedText(matches.join(' '));
          if (slideText) {
            pages.push({ pageNumber: i + 1, text: slideText, headingHint: `Slide ${i + 1}` });
          }
        }
      }
    } else {
      const legacyText = extractLegacyOleText(file.buffer);
      if (!legacyText) {
        throw new Error(
          `Could not extract readable text from legacy "${file.originalname}". Try saving as .${ext}x or .pdf.`,
        );
      }
      pages = paginatePlainText(legacyText);
    }
  } else if (meta.category === 'image') {
    if (!ocrFn) {
      throw new Error(`OCR service is unavailable to read image "${file.originalname}".`);
    }
    const mimeMap: Record<string, string> = {
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      webp: 'image/webp',
    };
    const ocrText = await ocrFn({
      buffer: file.buffer,
      mimeType: mimeMap[ext] || file.mimetype || 'image/png',
      fileName: file.originalname,
      isPdfScan: false,
    });
    const cleaned = cleanExtractedText(ocrText);
    if (!cleaned) {
      throw new Error(`No readable text or structured content could be extracted from "${file.originalname}".`);
    }
    pages = paginatePlainText(cleaned);
    usedOcr = true;
  }

  const fullText = cleanExtractedText(
    pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n'),
  );

  if (!fullText) {
    throw new Error(`No readable text could be extracted from "${file.originalname}".`);
  }

  const wordCount = fullText.split(/\s+/).filter(Boolean).length;

  return {
    fileName: file.originalname,
    fileType: ext.toUpperCase(),
    fileSize: file.buffer.length,
    pages,
    fullText,
    wordCount,
    csvChart,
    usedOcr,
  };
}
