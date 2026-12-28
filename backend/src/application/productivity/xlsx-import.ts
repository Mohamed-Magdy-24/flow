import { inflateRawSync } from 'node:zlib';
import { attributes, sharedStrings, textRuns, xmlText } from './xlsx-xml.js';

/**
 * Minimal .xlsx reader for the spreadsheet import, no extra dependency:
 * a zip of XML parts inflated with Node's zlib, first worksheet as the
 * same string table the CSV import validates. Read twin of
 * tabular-export's writer. Deliberately narrow, limits named not
 * guessed: shared/inline/formula-cached strings, numbers, booleans,
 * ISO dates as text. A date-formatted numeric cell arrives as its
 * serial (styles unread) — format such a column as text in Excel.
 * Zip64/encrypted/non-deflate refused; unpacked sizes capped before
 * inflating, so a zip bomb stops at the cap.
 */
export class XlsxImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'XlsxImportError';
  }
}

const MAX_ENTRIES = 128;
const MAX_ENTRY_BYTES = 4 * 1_048_576;
const MAX_TOTAL_BYTES = 8 * 1_048_576;
const MAX_ROWS = 5_000;
const MAX_COLUMNS = 64;

interface ZipEntry {
  name: string;
  method: number;
  compressedSize: number;
  size: number;
  localOffset: number;
}

function readZipDirectory(bytes: Buffer): ZipEntry[] {
  // End of central directory: scan the tail (comment may follow it).
  let eocd = -1;
  const tail = Math.max(0, bytes.length - 65_557);
  for (let i = bytes.length - 22; i >= tail; i--) {
    if (bytes.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new XlsxImportError('The file is not a valid .xlsx spreadsheet');
  const total = bytes.readUInt16LE(eocd + 10);
  const dirSize = bytes.readUInt32LE(eocd + 12);
  const dirOffset = bytes.readUInt32LE(eocd + 16);
  if (total === 0xffff || dirOffset === 0xffffffff) throw new XlsxImportError('Zip64 spreadsheets are not supported; save a smaller file');
  if (total > MAX_ENTRIES) throw new XlsxImportError('The spreadsheet has too many parts');
  if (dirOffset + dirSize > bytes.length) throw new XlsxImportError('The file is not a valid .xlsx spreadsheet');
  const entries: ZipEntry[] = [];
  let p = dirOffset;
  let totalSize = 0;
  for (let n = 0; n < total; n++) {
    if (p + 46 > bytes.length || bytes.readUInt32LE(p) !== 0x02014b50) {
      throw new XlsxImportError('The file is not a valid .xlsx spreadsheet');
    }
    const flags = bytes.readUInt16LE(p + 8);
    const method = bytes.readUInt16LE(p + 10);
    const compressedSize = bytes.readUInt32LE(p + 20);
    const size = bytes.readUInt32LE(p + 24);
    const nameLength = bytes.readUInt16LE(p + 28);
    const extraLength = bytes.readUInt16LE(p + 30);
    const commentLength = bytes.readUInt16LE(p + 32);
    const localOffset = bytes.readUInt32LE(p + 42);
    const name = bytes.subarray(p + 46, p + 46 + nameLength).toString('utf8');
    if ((flags & 1) !== 0) throw new XlsxImportError('Password-protected spreadsheets are not supported');
    if (compressedSize === 0xffffffff || size === 0xffffffff) throw new XlsxImportError('Zip64 spreadsheets are not supported; save a smaller file');
    if (method !== 0 && method !== 8) throw new XlsxImportError('The spreadsheet uses an unsupported compression method');
    if (size > MAX_ENTRY_BYTES) throw new XlsxImportError('The spreadsheet is too large when unpacked');
    totalSize += size;
    if (totalSize > MAX_TOTAL_BYTES) throw new XlsxImportError('The spreadsheet is too large when unpacked');
    entries.push({ name, method, compressedSize, size, localOffset });
    p += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function readEntry(bytes: Buffer, entry: ZipEntry): Buffer {
  const p = entry.localOffset;
  if (p + 30 > bytes.length || bytes.readUInt32LE(p) !== 0x04034b50) {
    throw new XlsxImportError('The file is not a valid .xlsx spreadsheet');
  }
  const nameLength = bytes.readUInt16LE(p + 26);
  const extraLength = bytes.readUInt16LE(p + 28);
  const start = p + 30 + nameLength + extraLength;
  const compressed = bytes.subarray(start, start + entry.compressedSize);
  if (compressed.length !== entry.compressedSize) throw new XlsxImportError('The file is not a valid .xlsx spreadsheet');
  let data: Buffer;
  try {
    data = entry.method === 0
      ? Buffer.from(compressed)
      : inflateRawSync(compressed, { maxOutputLength: MAX_ENTRY_BYTES });
  } catch {
    throw new XlsxImportError('The spreadsheet could not be unpacked');
  }
  if (data.length !== entry.size) throw new XlsxImportError('The file is not a valid .xlsx spreadsheet');
  return data;
}

/** First worksheet part: workbook order via its relationships, else the first sheet part. */
function firstSheetPart(parts: Map<string, string>): string {
  const workbook = parts.get('xl/workbook.xml');
  const rels = parts.get('xl/_rels/workbook.xml.rels');
  if (workbook && rels) {
    const sheet = /<sheet\b[^>]*>/.exec(workbook)?.[0];
    const relId = sheet ? attributes(sheet).get('r:id') : undefined;
    if (relId) {
      for (const match of rels.matchAll(/<Relationship\b[^>]*>/g)) {
        const attrs = attributes(match[0]);
        if (attrs.get('Id') !== relId) continue;
        const target = (attrs.get('Target') ?? '').replace(/^\//, '');
        const part = target.startsWith('xl/') ? target : `xl/${target.replace(/^\.\//, '')}`;
        if (parts.has(part)) return part;
      }
    }
  }
  const sheets = [...parts.keys()].filter((name) => /^xl\/worksheets\/[^/]+\.xml$/.test(name)).sort();
  if (sheets.length === 0) throw new XlsxImportError('The spreadsheet has no worksheet');
  return sheets[0]!;
}

function columnIndex(ref: string | undefined, fallback: number): number {
  const letters = ref ? /^[A-Z]+/i.exec(ref)?.[0] : undefined;
  if (!letters) return fallback;
  let index = 0;
  for (const letter of letters.toUpperCase()) index = index * 26 + (letter.charCodeAt(0) - 64);
  return index - 1;
}

function cellValue(attrs: Map<string, string>, inner: string, shared: string[]): string {
  const type = attrs.get('t') ?? 'n';
  if (type === 'inlineStr') return textRuns(inner);
  const value = /<v>([\s\S]*?)<\/v>/.exec(inner)?.[1];
  if (value === undefined) return '';
  const text = xmlText(value);
  if (type === 's') {
    const index = Number.parseInt(text, 10);
    if (!Number.isInteger(index) || index < 0 || index >= shared.length) {
      throw new XlsxImportError('The spreadsheet is not a valid .xlsx spreadsheet');
    }
    return shared[index]!;
  }
  if (type === 'b') return text === '1' || text.toLowerCase() === 'true' ? 'TRUE' : 'FALSE';
  if (type === 'n' && /e/i.test(text)) {
    const num = Number(text);
    return Number.isFinite(num) ? String(num) : text;
  }
  // str (formula cached text), e (error text, left for row validation
  // to refuse), d (ISO date) and plain numbers all arrive as text.
  return text;
}

/** The first worksheet as a string table, empty rows dropped like the CSV parser drops them. */
export function parseXlsxTable(bytes: Buffer): string[][] {
  const entries = readZipDirectory(bytes);
  const wanted = new Set(['xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/sharedStrings.xml']);
  const parts = new Map<string, string>();
  for (const entry of entries) {
    if (wanted.has(entry.name) || /^xl\/worksheets\/[^/]+\.xml$/.test(entry.name)) {
      parts.set(entry.name, readEntry(bytes, entry).toString('utf8'));
    }
  }
  const shared = sharedStrings(parts.get('xl/sharedStrings.xml') ?? null);
  const sheetXml = parts.get(firstSheetPart(parts))!;
  const table: string[][] = [];
  for (const rowMatch of sheetXml.matchAll(/<row\b[^>]*(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    if (table.length > MAX_ROWS) throw new XlsxImportError(`The spreadsheet has more than ${MAX_ROWS} rows; split the file`);
    const row: string[] = [];
    let nextColumn = 0;
    for (const cellMatch of (rowMatch[1] ?? '').matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = attributes(cellMatch[1] ?? '');
      const column = columnIndex(attrs.get('r'), nextColumn);
      if (column >= MAX_COLUMNS) throw new XlsxImportError(`The spreadsheet has more than ${MAX_COLUMNS} columns`);
      while (row.length <= column) row.push('');
      row[column] = cellValue(attrs, cellMatch[2] ?? '', shared);
      nextColumn = column + 1;
    }
    while (row.length > 0 && row[row.length - 1] === '') row.pop();
    if (row.some((cell) => cell.trim() !== '')) table.push(row);
  }
  return table;
}
