import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it } from 'vitest';
import { inspectPdf, renderFilledPdf } from '../../../src/infrastructure/pdf/pdf-form.js';
import { classifyFlatForm } from '../../../src/domain/pdf-form.js';
import { needsArabicOverlay, overlayArabicValues } from '../../../src/infrastructure/pdf/pdf-form.js';
import { PDFName } from 'pdf-lib';
import { flatCdv, acroForm } from './scanning-printed-paper-form.js';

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
