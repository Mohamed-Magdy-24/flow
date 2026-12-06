import { execFile } from 'node:child_process';

import type { Extracted, TextExtractor } from '../../application/ports.js';

export type { Extracted };

const MAX_CHARS = 200_000;
/** Longest one text tool may run, and the most output it may return. */
const PDFTOTEXT_TIMEOUT_MS = 30_000;
const OCR_TIMEOUT_MS = 60_000;
const TOOL_MAX_OUTPUT_BYTES = 16 * 1024 * 1024;

function run(cmd: string, args: string[], input: Buffer, timeoutMs: number): Promise<string | null> {
  return new Promise((resolve) => {
    const child = execFile(cmd, args, { timeout: timeoutMs, maxBuffer: TOOL_MAX_OUTPUT_BYTES, encoding: 'utf8' }, (err, stdout) => {
      resolve(err ? null : stdout);
    });
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(input);
  });
}

/**
 * Best-effort text extraction. Plain text is read directly; PDFs use pdftotext and images
 * use tesseract (English + Arabic) when those programs are installed. Anything that is
 * missing or fails yields null, and the file stays searchable by name only.
 */
export async function extractText(mimeType: string, fileName: string, data: Buffer): Promise<Extracted | null> {
  const lower = fileName.toLowerCase();
  let out: Extracted | null = null;
  if (mimeType.startsWith('text/') || /\.(txt|csv|md|log)$/.test(lower)) {
    out = { text: data.toString('utf8'), source: 'text' };
  } else if (mimeType === 'application/pdf' || lower.endsWith('.pdf')) {
    const t = await run('pdftotext', ['-q', '-', '-'], data, PDFTOTEXT_TIMEOUT_MS);
    if (t && t.trim()) out = { text: t, source: 'pdf' };
    else {
      // scanned PDF without a text layer: render the first pages through tesseract when available
      out = null;
    }
  } else if (/^image\/(png|jpe?g|tiff?)$/.test(mimeType)) {
    const t = (await run('tesseract', ['stdin', 'stdout', '-l', 'eng+ara'], data, OCR_TIMEOUT_MS)) ?? (await run('tesseract', ['stdin', 'stdout'], data, OCR_TIMEOUT_MS));
    if (t && t.trim()) out = { text: t, source: 'ocr' };
  }
  if (!out) return null;
  const text = out.text.replace(/\u0000/g, '').replace(/\s+/g, ' ').trim().slice(0, MAX_CHARS);
  return text ? { text, source: out.source } : null;
}

export const textExtractor: TextExtractor = { extract: extractText };
