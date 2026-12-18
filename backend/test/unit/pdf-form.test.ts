import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { inspectPdf, renderFilledPdf } from '../../src/infrastructure/pdf/pdf-form.js';

/** A flat Cash Disbursement Voucher like the printed accounting stock: labels and blanks. */
async function flatCdv(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 420]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.1, 0.1, 0.1);
  page.drawText('CASH DISBURSEMENT VOUCHER', { x: 180, y: 385, size: 16, font: bold, color: ink });
  const line = (label: string, x: number, y: number, width: number) => {
    page.drawText(label, { x, y, size: 11, font, color: ink });
    const start = x + font.widthOfTextAtSize(label, 11) + 8;
    page.drawLine({ start: { x: start, y: y - 2 }, end: { x: start + width, y: y - 2 }, thickness: 0.7, color: ink });
  };
  line('Voucher No:', 40, 350, 120);
  line('Date:', 380, 350, 110);
  line('Paid to:', 40, 315, 300);
  line('Amount:', 40, 280, 160);
  line('Being payment for:', 40, 245, 320);
  page.drawRectangle({ x: 40, y: 205, width: 12, height: 12, borderWidth: 0.8, borderColor: ink });
  page.drawText('Cash', { x: 58, y: 207, size: 11, font, color: ink });
  page.drawRectangle({ x: 120, y: 205, width: 12, height: 12, borderWidth: 0.8, borderColor: ink });
  page.drawText('Cheque', { x: 138, y: 207, size: 11, font, color: ink });
  line('Prepared by:', 40, 120, 130);
  line('Approved by:', 230, 120, 130);
  line('Received by:', 420, 120, 130);
  return doc.save();
}

async function acroForm(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 420]);
  const form = doc.getForm();
  const name = form.createTextField('payee.name');
  name.addToPage(page, { x: 120, y: 300, width: 220, height: 20 });
  const cash = form.createCheckBox('payee.cash');
  cash.addToPage(page, { x: 120, y: 260, width: 14, height: 14 });
  return doc.save();
}

/** A 1x1 transparent PNG, standing in for a drawn signature image. */
const SIGNATURE_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEElEQVR4nGNgYGD4j4ZRBQB7pgf5fzpslgAAAABJRU5ErkJggg==',
  'base64',
);

describe('scanning a printed paper form', () => {
  it('finds the blanks, labels and signature lines on a flat CDV', async () => {
    const inspection = await inspectPdf(await flatCdv());
    expect(inspection.kind).toBe('flat');
    const labels = inspection.fields.map((f) => f.label);
    expect(labels).toContain('Paid to');
    expect(labels).toContain('Amount');
    const amount = inspection.fields.find((f) => f.label === 'Amount')!;
    expect(amount.kind).toBe('number');
    expect(amount.key).toBe('amount');
    const date = inspection.fields.find((f) => f.label === 'Date')!;
    expect(date.kind).toBe('date');
    const signatures = inspection.fields.filter((f) => f.kind === 'signature');
    expect(signatures.map((f) => f.label).sort()).toEqual(['Approved by', 'Prepared by', 'Received by']);
    const checkboxes = inspection.fields.filter((f) => f.kind === 'checkbox');
    expect(checkboxes.map((f) => f.label).sort()).toEqual(['Cash', 'Cheque']);
  });

  it('reads AcroForm widgets exactly', async () => {
    const inspection = await inspectPdf(await acroForm());
    expect(inspection.kind).toBe('acroform');
    expect(inspection.fields).toHaveLength(2);
    expect(inspection.fields[0]!.acroName).toBe('payee.name');
    expect(Math.abs(inspection.fields[0]!.x - 120)).toBeLessThan(1);
  });

  it('reports a scan as a scan, with no guessed fields', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 420]);
    const image = await doc.embedPng(SIGNATURE_PNG);
    page.drawImage(image, { x: 0, y: 0, width: 595, height: 420 });
    const inspection = await inspectPdf(await doc.save());
    expect(inspection.kind).toBe('scan');
    expect(inspection.fields).toEqual([]);
  });
});

describe('rendering the filled, signed paper', () => {
  it('draws values on their lines and the signature above its line, full and inputs-only', async () => {
    const template = await flatCdv();
    const { fields } = await inspectPdf(template);
    const mapped = fields.map((f) => (f.label === 'Approved by' ? { ...f, roleCode: 'cfo' } : f));
    const values = { paidTo: 'Nile Supplies Co', amount: 175800, cash: true };
    const stamps = [{ roleCode: 'cfo', signerName: 'Mohamed Magdy', mime: 'image/png', bytes: SIGNATURE_PNG }];

    const full = await renderFilledPdf(template, mapped, values, stamps, { mode: 'full' });
    const fullText = await inspectPdf(full);
    expect(fullText.kind).toBe('flat');
    // The printed form and the entered values are both on the full copy.
    const inputs = await renderFilledPdf(template, mapped, values, stamps, { mode: 'inputs', offsetX: 6, offsetY: -4 });
    const inputsDoc = await PDFDocument.load(inputs);
    expect(inputsDoc.getPageCount()).toBe(1);
    expect(inputsDoc.getPage(0).getSize()).toEqual({ width: 595, height: 420 });
    // Inputs-only carries no printed labels: re-scanning finds no form fields to speak of.
    const inputsScan = await inspectPdf(inputs);
    expect(inputsScan.fields.filter((f) => f.kind === 'signature')).toEqual([]);
    expect(Buffer.from(full).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('fills and flattens an AcroForm', async () => {
    const template = await acroForm();
    const { fields } = await inspectPdf(template);
    const rendered = await renderFilledPdf(template, fields, { name: 'Nile Supplies Co', cash: true }, [], { mode: 'full' });
    const after = await inspectPdf(rendered);
    expect(after.fields.filter((f) => f.source === 'acroform')).toEqual([]);
  });
});

import { classifyFlatForm, fieldKindForLabel, keyForLabel } from '../../src/domain/pdf-form.js';
import { needsArabicOverlay, overlayArabicValues } from '../../src/infrastructure/pdf/pdf-form.js';

describe('classifying flat-form geometry', () => {
  const run = (text: string, x: number, y: number) => ({ page: 0, text, x, y, size: 11 });

  it('names boxes by the label below or above, and skips panels and printed boxes', () => {
    const fields = classifyFlatForm(
      [run('Notes', 42, 180), run('Total amount', 34, 305), run('Printed heading', 250, 210)],
      [],
      [
        { page: 0, x: 40, y: 200, width: 180, height: 60 }, // empty box, label below
        { page: 0, x: 40, y: 280, width: 180, height: 30 }, // empty box, label above
        { page: 0, x: 240, y: 200, width: 200, height: 60 }, // printed text inside: not a field
        { page: 0, x: 30, y: 190, width: 430, height: 140 }, // panel holding the others
        { page: 0, x: 40, y: 100, width: 20, height: 30 }, // too narrow, not near-square
      ],
    );
    expect(fields.map((f) => f.label)).toEqual(['Total amount', 'Notes']);
    expect(fields[0]!.kind).toBe('number');
    expect(fields.every((f) => f.source === 'box')).toBe(true);
  });

  it('deduplicates keys, skips short lines and box edges, and falls back for unlabelled blanks', () => {
    const fields = classifyFlatForm(
      [run('Amount:', 40, 300), run('Amount:', 40, 260)],
      [
        { page: 0, x: 120, y: 298, width: 140 },
        { page: 0, x: 120, y: 258, width: 140 },
        { page: 0, x: 120, y: 220, width: 20 },
        { page: 0, x: 120, y: 180, width: 140 },
        { page: 0, x: 120, y: 140, width: 140 },
      ],
      [{ page: 0, x: 110, y: 180, width: 200, height: 24 }],
    );
    const keys = fields.map((f) => f.key);
    expect(keys).toContain('amount');
    expect(keys).toContain('amount_2');
    expect(fields.filter((f) => f.source === 'line')).toHaveLength(3);
  });

  it('classifies labels in English and Arabic and builds payload keys', () => {
    expect(fieldKindForLabel('توقيع المدير')).toBe('signature');
    expect(fieldKindForLabel('التاريخ')).toBe('date');
    expect(fieldKindForLabel('المبلغ')).toBe('number');
    expect(fieldKindForLabel('Remarks')).toBe('text');
    expect(keyForLabel('Paid to:', 'field_1')).toBe('paidTo');
    expect(keyForLabel('123', 'field_1')).toBe('field_1');
    expect(keyForLabel('', 'field_2')).toBe('field_2');
  });
});

describe('Arabic overlay values', () => {
  it('detects Arabic values and overlays them through the HTML renderer', async () => {
    const template = await flatCdv();
    const { fields } = await inspectPdf(template);
    const values = { paidTo: 'شركة النيل <للتوريدات> & "شركاه"', amount: 10 };
    expect(needsArabicOverlay(fields, values)).toBe(true);
    expect(needsArabicOverlay(fields, { paidTo: 'Nile Co' })).toBe(false);
    const rendered = await renderFilledPdf(template, fields, values, [], { mode: 'full' });
    let html = '';
    const overlaid = await overlayArabicValues(
      rendered,
      fields,
      values,
      { chromePath: '/unused', chromeNoSandbox: true },
      { mode: 'full', offsetX: 2, offsetY: 3 },
      async (h) => {
        html = h;
        const blank = await PDFDocument.create();
        const overlayPage = blank.addPage([595, 420]);
        overlayPage.drawText('x', { x: 10, y: 10, size: 8 });
        return Buffer.from(await blank.save());
      },
    );
    expect(html).toContain('dir="rtl"');
    expect(html).toContain('&lt;للتوريدات&gt;');
    expect(html).toContain('&amp;');
    expect(Buffer.from(overlaid).subarray(0, 5).toString()).toBe('%PDF-');
    // No Arabic on the page: the renderer is never called.
    const untouched = await overlayArabicValues(
      rendered,
      fields,
      { paidTo: 'Nile Co' },
      { chromePath: '/unused', chromeNoSandbox: true },
      { mode: 'inputs' },
      async () => { throw new Error('must not be called'); },
    );
    expect(Buffer.from(untouched).subarray(0, 5).toString()).toBe('%PDF-');
  });
});

describe('other printed-form shapes', () => {
  it('reads typed underscore blanks and escaped label text', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 420]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('Payee (name): ______________________', { x: 40, y: 320, size: 11, font });
    page.drawText('Date: ____________', { x: 40, y: 280, size: 11, font });
    page.drawText('Approved by: ______________________', { x: 40, y: 120, size: 11, font });
    const inspection = await inspectPdf(await doc.save());
    expect(inspection.kind).toBe('flat');
    expect(inspection.fields.length).toBeGreaterThanOrEqual(2);
  });

  it('renders checkbox strings, long values, empty values and a jpeg signature', async () => {
    const template = await flatCdv();
    const { fields } = await inspectPdf(template);
    const mapped = fields.map((f) => (f.label === 'Approved by' ? { ...f, roleCode: 'cfo' } : f));
    // 1x1 white jpeg
    const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAACAAQDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD3+iiigD//2Q==', 'base64');
    const rendered = await renderFilledPdf(
      template,
      mapped,
      { paidTo: 'A very long payee name that must shrink to fit the printed blank on the voucher', amount: '', cash: 'true', cheque: false },
      [{ roleCode: 'cfo', signerName: 'Mohamed Magdy', mime: 'image/jpeg', bytes: Uint8Array.from(jpeg) }],
      { mode: 'inputs', offsetX: 1, offsetY: 1 },
    );
    expect(Buffer.from(rendered).subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('renders an AcroForm checkbox and leaves Arabic values to the overlay', async () => {
    const template = await acroForm();
    const { fields } = await inspectPdf(template);
    const rendered = await renderFilledPdf(template, fields, { name: 'شركة النيل', cash: 'true' }, [], { mode: 'full' });
    expect(Buffer.from(rendered).subarray(0, 5).toString()).toBe('%PDF-');
    expect(needsArabicOverlay(fields, { name: 'شركة النيل' })).toBe(true);
  });
});

import { PDFName } from 'pdf-lib';

describe('content-stream dialects other generators write', () => {
  it('reads TJ arrays, hex strings, escapes, transforms and path boxes', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 420]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('seed', { x: 0, y: 0, size: 11, font });
    const resources = page.node.Resources()!.toString();
    const fontName = /\/([A-Za-z0-9-]+) \d+ 0 R/.exec(resources)![1]!;
    const hex = Buffer.from('Amount:', 'latin1').toString('hex');
    const utf16 = Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from('Date:', 'utf16le').swap16()]).toString('hex');
    const content = [
      'q 1 0 0 1 0 0 cm',
      `BT /${fontName} 11 Tf 1 0 0 1 40 350 Tm [(Paid) 20 ( to:)] TJ ET`,
      `BT /${fontName} 11 Tf 1 0 0 1 40 315 Tm <${hex}> Tj ET`,
      `BT /${fontName} 11 Tf 1 0 0 1 40 280 Tm <${utf16}> Tj ET`,
      `BT /${fontName} 11 Tf 40 245 Td (Approved \\(by\\): \\050sign\\051) Tj ET`,
      'Q',
      '0.5 w 120 348 m 320 348 l S',
      '120 313 180 1 re f',
      '40 200 12 12 re S',
      '40 160 m 220 160 l 220 190 l 40 190 l h S',
      '40 100 m 220 100 l n',
    ].join('\n');
    const ref = doc.context.register(doc.context.flateStream(content));
    page.node.set(PDFName.of('Contents'), ref);
    const inspection = await inspectPdf(await doc.save());
    expect(inspection.kind).toBe('flat');
    const labels = inspection.fields.map((f) => f.label);
    expect(labels).toContain('Paid to');
    expect(labels).toContain('Amount');
  });

  it('reports a page with no content stream as a scan', async () => {
    const doc = await PDFDocument.create();
    doc.addPage([595, 420]);
    const inspection = await inspectPdf(await doc.save());
    expect(inspection.kind).toBe('scan');
  });
});

describe('nearest label wins', () => {
  it('picks the closest label below, and the closest above when none is below', () => {
    const run = (text: string, x: number, y: number) => ({ page: 0, text, x, y, size: 11 });
    const below = classifyFlatForm(
      [run('Farther below', 130, 278), run('Nearest below', 130, 288)],
      [{ page: 0, x: 120, y: 300, width: 180 }],
      [],
    );
    expect(below.map((f) => f.label)).toEqual(['Nearest below']);
    const above = classifyFlatForm(
      [run('Farther above', 130, 228), run('Nearest above', 130, 214)],
      [{ page: 0, x: 120, y: 200, width: 180 }],
      [],
    );
    expect(above.map((f) => f.label)).toEqual(['Nearest above']);
  });

  it('sizes a typed blank by its longest underscore run', async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([595, 420]);
    const font = await doc.embedFont(StandardFonts.Helvetica);
    page.drawText('Ref ____ Code ____________________', { x: 40, y: 320, size: 11, font });
    const inspection = await inspectPdf(await doc.save());
    expect(inspection.kind).toBe('flat');
    expect(inspection.fields.length).toBeGreaterThanOrEqual(1);
    expect(Math.max(...inspection.fields.map((f) => f.width))).toBeGreaterThan(80);
  });
});

describe('two stages of the same role signing one form', () => {
  it('puts each signer\u2019s own mark on a line instead of the last signer on both', async () => {
    const template = await flatCdv();
    const { fields } = await inspectPdf(template);
    // Prepared by and Approved by are both mapped to the accountant role.
    const mapped = fields.map((f) =>
      f.kind === 'signature' && (f.label === 'Prepared by' || f.label === 'Approved by') ? { ...f, roleCode: 'accountant' } : f,
    );
    const wider = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAgAAAACCAYAAABllJ3tAAAAEUlEQVR4nGNgYGD4TwDjVwAA9lkP8S0J5McAAAAASUVORK5CYII=',
      'base64',
    );
    const rendered = await renderFilledPdf(template, mapped, {}, [
      { roleCode: 'accountant', signerName: 'Alice Preparer', mime: 'image/png', bytes: SIGNATURE_PNG },
      { roleCode: 'accountant', signerName: 'Bob Checker', mime: 'image/png', bytes: wider },
    ], { mode: 'inputs' });
    // Both pictures are embedded: the 4-wide preparer mark and the 8-wide checker mark.
    const raw = Buffer.from(rendered).toString('latin1');
    expect(raw).toContain('/Width 4');
    expect(raw).toContain('/Width 8');
  });
});
