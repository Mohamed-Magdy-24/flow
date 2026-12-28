import { invalid } from '../shared/errors.js';
import { CSV_IMPORT_MAX_BYTES } from '../domain/csv-import.js';
import { parseXlsxTable, XlsxImportError } from './productivity/xlsx-import.js';
import { pdfTextToTable, PdfImportError, type PdfLayoutTextExtractor } from './productivity/pdf-import.js';

/**
 * The binary sources of the #60 import: an .xlsx (first worksheet) or
 * a text-layer PDF table, each read into the same string table the
 * CSV path validates, under the same byte cap. Reader refusals keep
 * their named reason (not a spreadsheet, encrypted PDF, no text
 * layer, no header row) as the validation error the route returns.
 */
export async function importFileTable(
  format: 'xlsx' | 'pdf',
  bytes: Buffer,
  pdfText: PdfLayoutTextExtractor,
): Promise<string[][]> {
  if (bytes.length > CSV_IMPORT_MAX_BYTES) {
    throw invalid(format === 'pdf' ? 'The PDF file is too large' : 'The spreadsheet file is too large');
  }
  try {
    return format === 'pdf'
      ? pdfTextToTable(await pdfText.extract(bytes))
      : parseXlsxTable(bytes);
  } catch (e) {
    if (e instanceof XlsxImportError || e instanceof PdfImportError) throw invalid(e.message);
    throw e;
  }
}
