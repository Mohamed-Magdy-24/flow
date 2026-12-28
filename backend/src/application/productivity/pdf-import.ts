import { parseCsv } from '../archive-core.js';

/**
 * PDF import (#60), the pure half: layout text from a text-layer PDF
 * (a printed/exported table of old papers or accounts) back into the
 * same string table the CSV/XLSX import validates. No new dependency:
 * the text itself comes through the port below — poppler's pdftotext
 * (already in the server image for archive extraction) with the
 * in-process pdf-lib reader as fallback, wired in composition.
 *
 * Deliberately narrow, limits named not guessed: the table's header
 * row must name the import columns exactly as the CSV/XLSX screens do
 * (`type_code, site_code, summary, …` / `email, full_name, …`, spaces
 * read as underscores); title lines before it, repeated headers and
 * page numbers are dropped. Cells are separated by tabs, pipes or
 * 2+ spaces (the layout pdftotext preserves), or the whole text may
 * be comma-separated. A wrapped cell is NOT merged back — its
 * continuation line reports as its own row error in the preview, so
 * nothing is silently guessed. Scanned/image PDFs have no text layer
 * and are refused by the extractor; OCR import is not attempted.
 */
export class PdfImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfImportError';
  }
}

/** Layout-preserved text of a PDF, or a PdfImportError naming why not. */
export interface PdfLayoutTextExtractor {
  extract(bytes: Buffer): Promise<string>;
}

const KNOWN_COLUMNS = new Set([
  'email', 'full_name', 'job_title', 'locale', 'site_code', 'department_name',
  'type_code', 'summary', 'amount', 'currency', 'password',
]);
const FIELD_COLUMN = /^field_[a-z][a-zA-Z0-9]*$/;
const MAX_TABLE_ROWS = 5_000;

const normalizeHeaderCell = (cell: string): string =>
  cell.trim().toLowerCase().replace(/\s+/g, '_');

/** A header row names at least two known import columns and nothing else. */
function isHeaderRow(cells: string[]): boolean {
  const names = cells.map(normalizeHeaderCell).filter(Boolean);
  return names.length >= 2
    && names.every((name) => KNOWN_COLUMNS.has(name) || FIELD_COLUMN.test(name));
}

function splitLine(line: string): string[] {
  const trimmed = line.trim();
  const cells = /[\t|]/.test(trimmed)
    ? trimmed.split(/[\t|]/)
    : trimmed.split(/\s{2,}/);
  const out = cells.map((cell) => cell.trim());
  while (out.length > 0 && out[0] === '') out.shift();
  while (out.length > 0 && out[out.length - 1] === '') out.pop();
  return out;
}

const isPageNumber = (cells: string[]): boolean =>
  cells.length === 1 && /^(\d{1,4}|page \d+( of \d+)?)$/i.test(cells[0]!);

/** Rows from the header down: repeated headers and page numbers dropped. */
function tableFrom(rows: string[][]): string[][] | null {
  const headerAt = rows.findIndex(isHeaderRow);
  if (headerAt < 0) return null;
  const header = rows[headerAt]!.map((cell, i) =>
    // field_<key> keeps the key's case; the rest normalize like the CSV path.
    /^field_/i.test(cell.trim()) ? `field_${cell.trim().slice(6)}` : normalizeHeaderCell(cell) || `column_${i + 1}`);
  const headerKey = header.join('\u0000');
  const table = [header];
  for (const row of rows.slice(headerAt + 1)) {
    if (row.every((cell) => cell.trim() === '') || isPageNumber(row)) continue;
    const normalized = row.map((cell, i) =>
      /^field_/i.test(cell.trim()) ? `field_${cell.trim().slice(6)}` : normalizeHeaderCell(cell) || `column_${i + 1}`);
    if (normalized.join('\u0000') === headerKey) continue;
    table.push(row.map((cell) => cell.trim()));
    if (table.length > MAX_TABLE_ROWS) {
      throw new PdfImportError(`The PDF table has more than ${MAX_TABLE_ROWS} rows; split the file`);
    }
  }
  return table;
}

/** The import table in layout text, or a PdfImportError naming the gap. */
export function pdfTextToTable(text: string): string[][] {
  if (!text.trim()) {
    throw new PdfImportError(
      'The PDF has no extractable text (a scanned or image PDF); save the table as CSV or XLSX instead',
    );
  }
  const lines = text.replace(/\f/g, '\n').split(/\r?\n/);
  const layout = tableFrom(lines.map(splitLine).filter((row) => row.length > 0));
  if (layout) return layout;
  // A PDF printed from CSV text keeps its commas instead of columns.
  const comma = tableFrom(parseCsv(text.replace(/\f/g, '\n')));
  if (comma) return comma;
  throw new PdfImportError(
    'No import table found in the PDF text: the header row must name the columns '
    + '(type_code, site_code, summary, … for papers; email, full_name, … for accounts)',
  );
}
