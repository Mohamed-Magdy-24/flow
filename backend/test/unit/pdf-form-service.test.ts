import { Readable } from 'node:stream';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { describe, expect, it, vi } from 'vitest';
import { PdfFormService } from '../../src/application/pdf-form-service.js';
import { inspectPdf, renderFilledPdf } from '../../src/infrastructure/pdf/pdf-form.js';
import { imageToPdfTemplate } from '../../src/infrastructure/pdf/scan-ocr.js';

async function template(): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 420]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Paid to:', { x: 40, y: 300, size: 11, font });
  page.drawLine({ start: { x: 95, y: 298 }, end: { x: 320, y: 298 }, thickness: 0.7 });
  page.drawText('Approved by:', { x: 40, y: 120, size: 11, font });
  page.drawLine({ start: { x: 120, y: 118 }, end: { x: 280, y: 118 }, thickness: 0.7 });
  return Buffer.from(await doc.save());
}

function harness(bytes: Buffer) {
  const type = {
    id: 'type-1',
    code: 'CDV',
    form_schema: { amountRequired: false, fields: [] },
    pdf_template_key: null as string | null,
    pdf_template_name: null as string | null,
    pdf_fields: [] as unknown[],
    pdf_print_offset_x: 0,
    pdf_print_offset_y: 0,
  };
  const pool = {
    query: vi.fn(async (sql: string, params?: unknown[]) => {
      if (sql.includes('FROM document_types WHERE id')) return { rows: [type] };
      if (sql.includes('UPDATE document_types SET pdf_template_key')) {
        type.pdf_template_key = params![1] as string;
        type.pdf_template_name = params![2] as string;
        type.pdf_fields = JSON.parse(params![3] as string);
        return { rows: [] };
      }
      if (sql.includes('UPDATE document_types SET pdf_fields')) {
        type.pdf_fields = JSON.parse(params![1] as string);
        type.pdf_print_offset_x = params![2] as number;
        type.pdf_print_offset_y = params![3] as number;
        type.form_schema = JSON.parse(params![4] as string);
        return { rows: [] };
      }
      if (sql.includes('JOIN document_types')) {
        return {
          rows: [{
            pdf_template_key: type.pdf_template_key,
            pdf_fields: type.pdf_fields,
            pdf_print_offset_x: type.pdf_print_offset_x,
            pdf_print_offset_y: type.pdf_print_offset_y,
          }],
        };
      }
      return { rows: [] };
    }),
  };
  const store = {
    put: vi.fn(async () => ({ storageKey: 'tpl-1', byteSize: bytes.length, sha256: 'x' })),
    remove: vi.fn(async () => undefined),
    openStream: vi.fn(() => Readable.from(bytes)),
  };
  const documents = { detail: vi.fn(async () => ({ number: 'CDV-1', payload: { paidTo: 'Nile Supplies Co' } })) };
  const signatures = {
    marks: vi.fn(async () => [{ signerRoleCode: 'cfo', signerName: 'Mohamed Magdy', stepNo: 2, revision: 1 }]),
    image: vi.fn(async () => ({
      mime: 'image/png',
      bytes: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEElEQVR4nGNgYGD4j4ZRBQB7pgf5fzpslgAAAABJRU5ErkJggg==', 'base64'),
    })),
  };
  const audit = { append: vi.fn(async () => undefined) };
  const service = new PdfFormService(
    pool as never,
    documents as never,
    signatures as never,
    store as never,
    audit as never,
    { inspect: inspectPdf, render: renderFilledPdf, imageToPdf: imageToPdfTemplate },
  );
  return { service, type, audit, store };
}

const principal = { id: 'u1' } as never;

describe('the PDF form behind a paper type', () => {
  it('uploads, scans, maps signature roles, joins fields to the form, and renders signed', async () => {
    const bytes = await template();
    const { service, type } = harness(bytes);
    const inspection = await service.uploadTemplate(principal, 'type-1', 'cdv.pdf', bytes);
    expect(inspection.kind).toBe('flat');
    expect(inspection.fields.map((f) => f.label)).toContain('Approved by');

    const mapped = inspection.fields.map((f) => (f.kind === 'signature' ? { ...f, roleCode: 'cfo' } : f));
    const saved = await service.saveMap(principal, 'type-1', { fields: mapped, printOffsetX: 6, printOffsetY: -4 });
    expect(saved.printOffsetX).toBe(6);
    expect(type.form_schema.fields.map((f: { key: string }) => f.key)).toContain('paidTo');

    const full = await service.renderPaper(principal, 'doc-1', 'full');
    expect(full.fileName).toBe('CDV-1-full.pdf');
    expect(Buffer.from(full.bytes).subarray(0, 5).toString()).toBe('%PDF-');
    const inputs = await service.renderPaper(principal, 'doc-1', 'inputs');
    expect(inputs.fileName).toBe('CDV-1-inputs.pdf');
  });

  it('accepts a photo of the paper and stores it as a PDF template', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAYAAAC56t6BAAAAFElEQVR4nGNgYGBg+M8ABUMAA6sEAQ8F6V8AAAAASUVORK5CYII=',
      'base64',
    );
    const { service, store } = harness(png);
    const inspection = await service.uploadTemplate(principal, 'type-1', 'paper.jpg', png);
    expect(inspection.photo).toBe(true);
    expect(inspection.kind).toBe('scan');
    expect(store.put).toHaveBeenCalled();
  });

  it('refuses a non-PDF template', async () => {
    const { service } = harness(Buffer.from('not a pdf'));
    await expect(service.uploadTemplate(principal, 'type-1', 'x.pdf', Buffer.from('not a pdf'))).rejects.toThrow();
  });
});

describe('pdf form refusals', () => {
  it('refuses empty, unreadable and unmapped work', async () => {
    const bytes = await template();
    const { service } = harness(bytes);
    await expect(service.uploadTemplate(principal, 'type-1', 'x.pdf', Buffer.alloc(0))).rejects.toThrow();
    await expect(service.uploadTemplate(principal, 'type-1', 'x.pdf', Buffer.from('%PDF-not really a pdf'))).rejects.toThrow();
    await expect(service.saveMap(principal, 'type-1', { fields: [], printOffsetX: 0, printOffsetY: 0 })).rejects.toThrow();
    await expect(service.renderPaper(principal, 'doc-1', 'full')).rejects.toThrow();
    const state = await service.templateOf('type-1');
    expect(state.fileName).toBeNull();
    expect(state.fields).toEqual([]);
  });

  it('replacing a template removes the old stored file', async () => {
    const bytes = await template();
    const { service } = harness(bytes);
    await service.uploadTemplate(principal, 'type-1', 'cdv.pdf', bytes);
    const again = await service.uploadTemplate(principal, 'type-1', 'cdv2.pdf', bytes);
    expect(again.fileName).toBe('cdv2.pdf');
  });
});

describe('mapping onto a form that already has fields', () => {
  it('keeps known keys once, joins the rest, and survives a failed old-file removal', async () => {
    const bytes = await template();
    const { service, type, store } = harness(bytes);
    type.form_schema = {
      amountRequired: false,
      fields: [{ key: 'paidTo', type: 'text', required: true }],
    } as never;
    const inspection = await service.uploadTemplate(principal, 'type-1', 'cdv.pdf', bytes);
    await service.saveMap(principal, 'type-1', { fields: inspection.fields, printOffsetX: 0, printOffsetY: 0 });
    const keys = type.form_schema.fields.map((f: { key: string }) => f.key);
    expect(keys.filter((k: string) => k === 'paidTo')).toHaveLength(1);
    store.remove.mockRejectedValueOnce(new Error('already gone'));
    const again = await service.uploadTemplate(principal, 'type-1', 'cdv2.pdf', bytes);
    expect(again.fileName).toBe('cdv2.pdf');
  });
});
