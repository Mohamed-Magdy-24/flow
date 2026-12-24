import { execFile } from 'node:child_process';
import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import type { PdfField } from '../../domain/pdf-form.js';
import { classifyScanPage, detectInkGeometry, type GrayImage, type OcrWord } from '../../domain/scan-form.js';

/**
 * OCR for a scanned or photographed paper form, entirely on this machine: poppler renders
 * each page to a grayscale image, tesseract (English + Arabic, both pinned in the Docker
 * image) reads the printed labels with word boxes, and the domain heuristics match labels
 * to the empty boxes and lines in the ink. No document ever leaves the server. When the
 * tools are not installed (a bare dev machine) this returns null and the scan is reported
 * as a scan with no fields, exactly as before.
 *
 * Bounds: at most MAX_PAGES pages, rendered at a DPI capped so a page image stays near
 * TARGET_WIDTH_PX however large the PDF page claims to be, one inspection at a time (OCR
 * is the heaviest CPU work in the process), a per-tool timeout and a total deadline, and
 * the temp directory is always removed.
 */

const MAX_PAGES = 6;
const TARGET_WIDTH_PX = 1700;
const MAX_IMAGE_BYTES = 32 * 1024 * 1024;
const RENDER_TIMEOUT_MS = 60_000;
const OCR_TIMEOUT_MS = 60_000;
const TOTAL_DEADLINE_MS = 170_000;
const TOOL_MAX_OUTPUT_BYTES = 16 * 1024 * 1024;

function run(cmd: string, args: string[], timeoutMs: number): Promise<Buffer | null> {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, maxBuffer: TOOL_MAX_OUTPUT_BYTES, encoding: 'buffer', killSignal: 'SIGKILL' }, (err, stdout) => {
      resolve(err ? null : stdout);
    });
  });
}

/** One inspection at a time: a queue of photo uploads must not starve the API of CPU. */
let chain: Promise<unknown> = Promise.resolve();
function serialized<T>(work: () => Promise<T>): Promise<T> {
  const next = chain.then(work, work);
  chain = next.catch(() => undefined);
  return next;
}

/** Parses a binary PGM (P5), the grayscale image pdftoppm writes. */
export function parsePgm(bytes: Buffer): GrayImage | null {
  let offset = 0;
  const token = (): string => {
    while (offset < bytes.length && /\s/.test(String.fromCharCode(bytes[offset]!))) offset++;
    if (bytes[offset] === 0x23) {
      while (offset < bytes.length && bytes[offset] !== 0x0a) offset++;
      return token();
    }
    const start = offset;
    while (offset < bytes.length && !/\s/.test(String.fromCharCode(bytes[offset]!))) offset++;
    return bytes.subarray(start, offset).toString('latin1');
  };
  if (token() !== 'P5') return null;
  const width = Number(token());
  const height = Number(token());
  const maxValue = Number(token());
  offset++; // the single whitespace byte after the header
  if (!Number.isInteger(width) || !Number.isInteger(height) || width <= 0 || height <= 0 || maxValue <= 0 || maxValue > 255) return null;
  if (width * height > 20_000_000 || offset + width * height > bytes.length) return null;
  return { width, height, data: new Uint8Array(bytes.subarray(offset, offset + width * height)) };
}

/** Tesseract TSV: word rows (level 5) with pixel boxes and confidence. */
export function parseTesseractTsv(text: string): OcrWord[] {
  const lines = text.split('\n');
  const header = (lines[0] ?? '').split('\t');
  const col = (name: string) => header.indexOf(name);
  const [level, left, top, width, height, conf, word] = [col('level'), col('left'), col('top'), col('width'), col('height'), col('conf'), col('text')];
  if ([level, left, top, width, height, conf, word].some((i) => i < 0)) return [];
  const words: OcrWord[] = [];
  for (const line of lines.slice(1)) {
    const cells = line.split('\t');
    if (Number(cells[level]) !== 5) continue;
    const text = (cells[word] ?? '').trim();
    const confidence = Number(cells[conf]);
    if (!text || !Number.isFinite(confidence) || confidence < 25) continue;
    const box = { x: Number(cells[left]), y: Number(cells[top]), width: Number(cells[width]), height: Number(cells[height]) };
    if (!Object.values(box).every(Number.isFinite) || box.width <= 0 || box.height <= 0) continue;
    words.push({ text, ...box, confidence });
  }
  return words;
}

export interface ScanInspection {
  fields: PdfField[];
  textChars: number;
}

/**
 * Proposes the field map for a scanned PDF, or null when OCR tooling is unavailable.
 * Pages beyond MAX_PAGES are left unproposed; the person mapping the form sees the count.
 */
export function inspectScannedPdf(bytes: Uint8Array, pages: { width: number; height: number }[]): Promise<ScanInspection | null> {
  return serialized(async () => {
    const started = Date.now();
    const pageCount = Math.min(pages.length, MAX_PAGES);
    if (pageCount === 0) return null;
    const widest = Math.max(...pages.slice(0, pageCount).map((p) => p.width));
    const dpi = Math.round(Math.min(220, Math.max(72, (TARGET_WIDTH_PX / widest) * 72)));
    const dir = await mkdtemp(join(tmpdir(), 'flow-scan-'));
    try {
      const input = join(dir, 'template.pdf');
      await writeFile(input, bytes, { mode: 0o600 });
      const rendered = await run('pdftoppm', ['-gray', '-r', String(dpi), '-f', '1', '-l', String(pageCount), input, join(dir, 'page')], RENDER_TIMEOUT_MS);
      if (!rendered) return null;
      const images = (await readdir(dir)).filter((f) => f.endsWith('.pgm')).sort();
      if (images.length === 0) return null;
      const fields: PdfField[] = [];
      let textChars = 0;
      for (let page = 0; page < Math.min(images.length, pageCount); page++) {
        if (Date.now() - started > TOTAL_DEADLINE_MS) break;
        const imagePath = join(dir, images[page]!);
        const raw = await readFile(imagePath);
        if (raw.length > MAX_IMAGE_BYTES) continue;
        const image = parsePgm(raw);
        if (!image) continue;
        const tsv =
          (await run('tesseract', [imagePath, 'stdout', '-l', 'eng+ara', '--psm', '6', 'tsv'], OCR_TIMEOUT_MS)) ??
          (await run('tesseract', [imagePath, 'stdout', '--psm', '6', 'tsv'], OCR_TIMEOUT_MS));
        if (!tsv) return fields.length ? { fields, textChars } : null;
        const words = parseTesseractTsv(tsv.toString('utf8'));
        textChars += words.reduce((sum, w) => sum + w.text.length, 0);
        const { boxes, lines } = detectInkGeometry(image);
        fields.push(...classifyScanPage(words, boxes, lines, page, pages[page]!, image));
      }
      return { fields, textChars };
    } catch {
      return null;
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  });
}

/**
 * A photographed paper becomes a one-page PDF template at the photo's own aspect, so the
 * existing fill, sign and print flow works on it unchanged and the OCR render is bounded
 * by the page size, not by the camera's megapixels.
 */
export async function imageToPdfTemplate(bytes: Uint8Array, kind: 'png' | 'jpeg'): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const image = kind === 'png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
  if (image.width > 12_000 || image.height > 12_000 || image.width * image.height > 60_000_000) {
    throw new Error('The photo is too large');
  }
  const scale = Math.min(595 / image.width, 1190 / image.height);
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const page = doc.addPage([width, height]);
  page.drawImage(image, { x: 0, y: 0, width, height });
  return doc.save();
}

/** One template page as a PNG, for the mapping overlay. Null when poppler is unavailable. */
export async function renderTemplatePagePng(bytes: Uint8Array, page: number): Promise<Buffer | null> {
  const dir = await mkdtemp(join(tmpdir(), 'flow-page-'));
  try {
    const input = join(dir, 'template.pdf');
    await writeFile(input, bytes, { mode: 0o600 });
    const rendered = await run(
      'pdftoppm',
      ['-png', '-r', '130', '-f', String(page + 1), '-l', String(page + 1), '-singlefile', input, join(dir, 'page')],
      30_000,
    );
    if (!rendered) return null;
    const png = await readFile(join(dir, 'page.png')).catch(() => null);
    return png && png.length > 8 && png.subarray(1, 4).toString('latin1') === 'PNG' ? png : null;
  } catch {
    return null;
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}
