/** The server's import cap (CSV_IMPORT_MAX_BYTES), checked before upload. */
export const SPREADSHEET_IMPORT_MAX_BYTES = 1_048_576;

export type SpreadsheetPick =
  | { format: 'csv'; name: string; csv: string }
  | { format: 'xlsx'; name: string; xlsxBase64: string }
  | { format: 'pdf'; name: string; pdfBase64: string }
  | { format: 'unsupported'; name: string }
  | { format: 'tooLarge'; name: string };

/**
 * Reads a picked file for the import endpoint (#60): CSV stays text,
 * an .xlsx or a PDF travels as base64 for the server's own reader
 * (the PDF must hold a text table naming the import columns), and
 * anything else (an old .xls) is refused here with a clear sentence
 * instead of failing as garbled rows.
 */
export async function readSpreadsheetPick(file: File): Promise<SpreadsheetPick> {
  const name = file.name;
  const lower = name.toLowerCase();
  const isXlsx = lower.endsWith('.xlsx')
    || file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const isCsv = lower.endsWith('.csv') || file.type === 'text/csv';
  const isPdf = lower.endsWith('.pdf') || file.type === 'application/pdf';
  if (!isXlsx && !isCsv && !isPdf) return { format: 'unsupported', name };
  if (file.size > SPREADSHEET_IMPORT_MAX_BYTES) return { format: 'tooLarge', name };
  if (isCsv && !isXlsx && !isPdf) return { format: 'csv', name, csv: await file.text() };
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  const base64 = btoa(binary);
  return isPdf && !isXlsx
    ? { format: 'pdf', name, pdfBase64: base64 }
    : { format: 'xlsx', name, xlsxBase64: base64 };
}
