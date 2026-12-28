import { execFile } from 'node:child_process';
import { PDFDocument } from 'pdf-lib';
import { PdfImportError, type PdfLayoutTextExtractor } from '../../application/productivity/pdf-import.js';
import { contentStreams } from './pdf-form/content-stream-tokens.js';
import { pageGeometry } from './pdf-form/page-geometry.js';

/**
 * Layout text for the PDF import (#60), no new dependency: poppler's
 * pdftotext — already in the server image and already trusted for
 * archive text extraction — reads the text layer with columns kept
 * (`-layout`), including the ToUnicode maps embedded subset fonts
 * need. Where poppler is absent (a bare dev machine) the in-process
 * pdf-lib reader the form inspection uses reconstructs lines from
 * positioned text runs instead; that path cannot decode CID fonts
 * without a ToUnicode map, so unreadable output is refused by name
 * rather than imported as garbage. Encrypted, damaged, scanned
 * (no text layer) and oversized-page-count files are refused here;
 * byte size is the import service's cap, as for CSV/XLSX.
 */

const MAX_PAGES = 100;
const MAX_TEXT_CHARS = 1_000_000;
const MAX_RUNS = 200_000;
const PDFTOTEXT_TIMEOUT_MS = 15_000;
const TOOL_MAX_OUTPUT_BYTES = 4 * 1024 * 1024;

type ToolResult = { kind: 'text'; text: string } | { kind: 'missing' } | { kind: 'failed' };

function pdftotext(bytes: Buffer): Promise<ToolResult> {
  return new Promise((resolve) => {
    const child = execFile(
      'pdftotext',
      ['-layout', '-enc', 'UTF-8', '-q', '-', '-'],
      { timeout: PDFTOTEXT_TIMEOUT_MS, maxBuffer: TOOL_MAX_OUTPUT_BYTES, encoding: 'utf8' },
      (err, stdout) => {
        if (!err) resolve({ kind: 'text', text: stdout });
        else if ((err as NodeJS.ErrnoException).code === 'ENOENT') resolve({ kind: 'missing' });
        else resolve({ kind: 'failed' });
      },
    );
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(bytes);
  });
}

/**
 * The pdf-lib fallback, exported so tests prove it even where poppler
 * exists: runs grouped into lines by page and baseline, a wide gap
 * between runs reading as the column break pdftotext would print.
 */
export async function pdfLibLayoutText(bytes: Buffer): Promise<string> {
  try {
    return await readPdfLibLayoutText(bytes);
  } catch (e) {
    if (e instanceof PdfImportError) throw e;
    throw new PdfImportError('The PDF could not be read; it may be encrypted or damaged');
  }
}

async function readPdfLibLayoutText(bytes: Buffer): Promise<string> {
  let doc: PDFDocument;
  try {
    doc = await PDFDocument.load(bytes);
    // pdf-lib parses lazily: a damaged file can load, then fail here.
    doc.getPageCount();
  } catch {
    throw new PdfImportError('The PDF could not be read; it may be encrypted or damaged');
  }
  if (doc.getPageCount() > MAX_PAGES) {
    throw new PdfImportError(`The PDF has more than ${MAX_PAGES} pages; split the file`);
  }
  const pages: string[] = [];
  let runCount = 0;
  for (let i = 0; i < doc.getPageCount(); i++) {
    const runs = pageGeometry(contentStreams(doc, i), i).runs
      .filter((run) => run.text.trim() !== '')
      .sort((a, b) => b.y - a.y || a.x - b.x);
    runCount += runs.length;
    if (runCount > MAX_RUNS) throw new PdfImportError('The PDF has too much text to import; split the file');
    const lines: string[] = [];
    let line: typeof runs = [];
    const flush = () => {
      if (line.length === 0) return;
      let text = '';
      let endX = 0;
      for (const run of line) {
        if (text && !text.endsWith(' ') && !run.text.startsWith(' ')) {
          // Run width is estimated from glyph count, as pageGeometry
          // advances its own text matrix; a gap past a glyph is a column.
          text += run.x - endX > run.size * 0.9 ? '   ' : ' ';
        }
        text += run.text;
        endX = run.x + run.text.length * run.size * 0.5;
      }
      lines.push(text);
      line = [];
    };
    for (const run of runs) {
      if (line.length > 0 && Math.abs(run.y - line[0]!.y) > 2) flush();
      line.push(run);
    }
    flush();
    pages.push(lines.join('\n'));
  }
  return pages.join('\n\f\n');
}

/** Mostly control/replacement characters: a font encoding we cannot read. */
function unreadable(text: string): boolean {
  const sample = text.slice(0, 10_000);
  if (!sample.trim()) return false;
  const bad = [...sample].filter((c) => {
    const code = c.codePointAt(0)!;
    return code === 0xfffd || (code < 0x20 && !'\n\r\t\f'.includes(c));
  }).length;
  return bad / sample.length > 0.05;
}

export const pdfLayoutTextExtractor: PdfLayoutTextExtractor = {
  async extract(bytes: Buffer): Promise<string> {
    // The header may sit after leading junk (the spec allows it); a
    // file with no %PDF- near the start is not a PDF at all.
    if (!bytes.subarray(0, 1024).includes(Buffer.from('%PDF-'))) {
      throw new PdfImportError('The file is not a PDF');
    }
    const tool = await pdftotext(bytes);
    if (tool.kind === 'text') {
      if ((tool.text.match(/\f/g) ?? []).length > MAX_PAGES) {
        throw new PdfImportError(`The PDF has more than ${MAX_PAGES} pages; split the file`);
      }
      if (!tool.text.trim()) {
        throw new PdfImportError(
          'The PDF has no extractable text (a scanned or image PDF); save the table as CSV or XLSX instead',
        );
      }
      return tool.text.slice(0, MAX_TEXT_CHARS);
    }
    // No poppler, or it refused the file: the in-process reader gets
    // its chance before the file is refused (it also names encryption).
    const text = await pdfLibLayoutText(bytes);
    if (!text.trim()) {
      throw new PdfImportError(
        'The PDF has no extractable text (a scanned or image PDF); save the table as CSV or XLSX instead',
      );
    }
    if (unreadable(text)) {
      throw new PdfImportError(
        'The PDF text could not be decoded on this server (embedded font without a readable encoding); '
        + 'save the table as CSV or XLSX instead',
      );
    }
    return text.slice(0, MAX_TEXT_CHARS);
  },
};
