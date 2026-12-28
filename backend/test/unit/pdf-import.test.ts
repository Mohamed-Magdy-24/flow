import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { pdfTextToTable, PdfImportError } from '../../src/application/productivity/pdf-import.js';
import { pdfLayoutTextExtractor, pdfLibLayoutText } from '../../src/infrastructure/pdf/pdf-import-text.js';
import { parseCsvPapers, CSV_IMPORT_MAX_BYTES } from '../../src/domain/csv-import.js';
import { importFileTable } from '../../src/application/csv-import-file.js';

/** A printed table the way a spreadsheet export draws it: one run per cell. */
async function tablePdf(rows: string[][]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([842, 595]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const cols = [40, 130, 220, 460, 540, 620];
  rows.forEach((row, i) => row.forEach((cell, j) => {
    page.drawText(cell, { x: cols[j]!, y: 520 - i * 24, size: 11, font });
  }));
  return Buffer.from(await doc.save());
}

const paperRows = [
  ['type_code', 'site_code', 'summary', 'amount', 'currency', 'field_payee'],
  ['CDV', 'BNF', 'March cartons paid', '1250.50', 'EGP', 'Acme'],
  ['CDV', 'BNF', 'April waste removal', '300', 'EGP', 'Beta Co'],
];

describe('pdf import table reconstruction', () => {
  it('reads layout columns, dropping title, repeated header and page numbers', () => {
    const text = [
      'Old papers 2024',
      'type code   site_code   summary          amount   currency',
      'CDV         BNF         March cartons    1250.50  EGP',
      '1',
      '\ftype_code   site_code   summary          amount   currency',
      'CDV         BNF         April waste      300      EGP',
      'Page 2 of 2',
    ].join('\n');
    expect(pdfTextToTable(text)).toEqual([
      ['type_code', 'site_code', 'summary', 'amount', 'currency'],
      ['CDV', 'BNF', 'March cartons', '1250.50', 'EGP'],
      ['CDV', 'BNF', 'April waste', '300', 'EGP'],
    ]);
  });

  it('reads pipe- and comma-separated tables, keeping field key case', () => {
    expect(pdfTextToTable(
      '| type_code | site_code | summary | field_paymentMethod |\n| CDV | BNF | March cartons | cash |',
    )).toEqual([
      ['type_code', 'site_code', 'summary', 'field_paymentMethod'],
      ['CDV', 'BNF', 'March cartons', 'cash'],
    ]);
    expect(pdfTextToTable('email,full_name\nsara@flow.test,Sara')).toEqual([
      ['email', 'full_name'],
      ['sara@flow.test', 'Sara'],
    ]);
  });

  it('refuses text with no header row, and no text at all, by name', () => {
    expect(() => pdfTextToTable('Dear sir, please pay the attached invoice.'))
      .toThrow(/header row must name the columns/);
    expect(() => pdfTextToTable('  \n\f ')).toThrow(/no extractable text/);
    expect(() => pdfTextToTable('x')).toThrow(PdfImportError);
  });
});

describe('pdf import text extraction', () => {
  it('extracts a generated table PDF into the import validation table', async () => {
    const bytes = await tablePdf(paperRows);
    const table = pdfTextToTable(await pdfLayoutTextExtractor.extract(bytes));
    expect(table).toEqual(paperRows);
    const parsed = parseCsvPapers(table);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows[0]).toMatchObject({ typeCode: 'CDV', summary: 'March cartons paid', amount: '1250.50' });
  });

  it('the pdf-lib fallback alone reconstructs the same table', async () => {
    const bytes = await tablePdf(paperRows);
    expect(pdfTextToTable(await pdfLibLayoutText(bytes))).toEqual(paperRows);
  });

  it('refuses non-PDF bytes, a blank (scanned-like) PDF and a damaged PDF', async () => {
    await expect(pdfLayoutTextExtractor.extract(Buffer.from('email,full_name\nsara@flow.test,Sara')))
      .rejects.toThrow(/not a PDF/);
    const blank = await PDFDocument.create();
    blank.addPage([595, 420]);
    await expect(pdfLayoutTextExtractor.extract(Buffer.from(await blank.save())))
      .rejects.toThrow(/no extractable text/);
    await expect(pdfLayoutTextExtractor.extract(Buffer.from('%PDF-1.7\nnot really a pdf')))
      .rejects.toThrow(PdfImportError);
  });
});

describe('pdf import file source', () => {
  it('enforces the shared byte cap and converts reader refusals', async () => {
    const stub = { extract: async () => { throw new PdfImportError('The file is not a PDF'); } };
    await expect(importFileTable('pdf', Buffer.alloc(CSV_IMPORT_MAX_BYTES + 1), stub))
      .rejects.toThrow(/PDF file is too large/);
    await expect(importFileTable('pdf', Buffer.from('%PDF-'), stub))
      .rejects.toThrow(/not a PDF/);
  });
});
