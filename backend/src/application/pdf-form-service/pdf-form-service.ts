import { __PdfFormService_renderPaper as __delegate_PdfFormService_renderPaper } from './paper-rendering-and-inputs.js';
import { Readable } from 'node:stream';
import type pg from 'pg';
import { z } from 'zod';
import type { Principal } from '../../domain/authorization.js';
import type { PdfField } from '../../domain/pdf-form.js';
import type { PdfFormPort } from '../ports.js';
import type { AuditRepository } from '../../infrastructure/repositories/audit-repository.js';
import type { DocumentSignatureRepository } from '../../infrastructure/repositories/document-signature-repository.js';
import type { AttachmentStore } from '../../infrastructure/storage/local-attachment-store.js';
import { invalid, notFound } from '../../shared/errors.js';
import type { DocumentReadService } from '../document-read-service.js';
import { MAX_TEMPLATE_BYTES, pdfMapInput } from './paper-rendering-and-inputs.js';

export class PdfFormService {
constructor(
     readonly pool: pg.Pool,
     readonly documents: DocumentReadService,
     readonly signatures: DocumentSignatureRepository,
     readonly store: AttachmentStore,
     readonly audit: AuditRepository,
     readonly pdf: PdfFormPort,
  ) {}
 async typeRow(typeId: string) {
    const r = await this.pool.query(
      'SELECT id, code, form_schema, pdf_template_key, pdf_template_name, pdf_fields, pdf_print_offset_x, pdf_print_offset_y FROM document_types WHERE id = $1',
      [typeId],
    );
    if (!r.rows[0]) throw notFound('Document type not found');
    return r.rows[0];
  }
async uploadTemplate(p: Principal, typeId: string, fileName: string, bytes: Buffer) {
    if (bytes.length === 0 || bytes.length > MAX_TEMPLATE_BYTES) throw invalid('The form template is empty or too large');
    const isPdf = bytes.subarray(0, 5).equals(Buffer.from('%PDF-'));
    const imageKind = bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      ? ('png' as const)
      : bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
        ? ('jpeg' as const)
        : null;
    if (!isPdf && !imageKind) throw invalid('The template is not a PDF or a photo of the paper (PNG or JPEG)');
    const type = await this.typeRow(typeId);
    let template: Buffer = bytes;
    if (imageKind) {
      if (!this.pdf.imageToPdf) throw invalid('Photo templates are not available on this server');
      try {
        template = Buffer.from(await this.pdf.imageToPdf(bytes, imageKind));
      } catch {
        throw invalid('The photo could not be read');
      }
    }
    let inspection;
    try {
      inspection = await this.pdf.inspect(template);
    } catch {
      throw invalid('The form template could not be read');
    }
    const stored = await this.store.put(typeId, fileName, Readable.from(template), MAX_TEMPLATE_BYTES);
    await this.pool.query(
      'UPDATE document_types SET pdf_template_key = $2, pdf_template_name = $3, pdf_fields = $4::jsonb WHERE id = $1',
      [typeId, stored.storageKey, fileName, JSON.stringify(inspection.fields)],
    );
    if (type.pdf_template_key) await this.store.remove(type.pdf_template_key as string).catch(() => undefined);
    await this.audit.append(this.pool, {
      actorId: p.id, entity: 'document_type', entityId: typeId, action: 'pdf_template_upload',
      before: null,
      after: { fileName, kind: inspection.kind, fields: inspection.fields.length, ocr: inspection.ocr ?? false, photo: Boolean(imageKind) },
    });
    return { fileName, ...inspection, photo: Boolean(imageKind) };
  }
async saveMap(p: Principal, typeId: string, input: z.infer<typeof pdfMapInput>) {
    const type = await this.typeRow(typeId);
    if (!type.pdf_template_key) throw invalid('Upload a PDF template before mapping its fields');
    const fields = (input.fields as PdfField[]).map((f, i) => (f.label.trim() ? f : { ...f, label: `Field ${i + 1}` }));
    const schema = (type.form_schema ?? { amountRequired: false, fields: [] }) as {
      amountRequired: boolean;
      fields: { key: string; type: string; required: boolean; labelEn?: string; labelAr?: string }[];
    };
    const known = new Set(schema.fields.map((f) => f.key));
    for (const field of fields) {
      if (field.kind === 'signature' || field.kind === 'checkbox' || known.has(field.key)) continue;
      schema.fields.push({
        key: field.key,
        type: field.kind === 'number' ? 'number' : field.kind === 'date' ? 'date' : 'text',
        required: false,
        labelEn: field.label,
        labelAr: field.label,
      });
      known.add(field.key);
    }
    await this.pool.query(
      `UPDATE document_types SET pdf_fields = $2::jsonb, pdf_print_offset_x = $3, pdf_print_offset_y = $4, form_schema = $5::jsonb WHERE id = $1`,
      [typeId, JSON.stringify(fields), input.printOffsetX, input.printOffsetY, JSON.stringify(schema)],
    );
    await this.audit.append(this.pool, {
      actorId: p.id, entity: 'document_type', entityId: typeId, action: 'pdf_template_map',
      before: null, after: { fields: fields.length, printOffsetX: input.printOffsetX, printOffsetY: input.printOffsetY },
    });
    return this.templateOf(typeId);
  }
async templateOf(typeId: string) {
    const type = await this.typeRow(typeId);
    let pages: { width: number; height: number }[] = [];
    if (type.pdf_template_key && this.pdf.pageSizes) {
      try {
        pages = await this.pdf.pageSizes(await this.templateBytes(type.pdf_template_key as string));
      } catch {
        pages = [];
      }
    }
    return {
      fileName: (type.pdf_template_name as string | null) ?? null,
      fields: (type.pdf_fields ?? []) as PdfField[],
      printOffsetX: Number(type.pdf_print_offset_x ?? 0),
      printOffsetY: Number(type.pdf_print_offset_y ?? 0),
      pages,
    };
  }
 async templateBytes(storageKey: string): Promise<Buffer> {
    const chunks: Buffer[] = [];
    for await (const chunk of this.store.openStream(storageKey)) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks);
  }
async templatePageImage(typeId: string, page: number): Promise<Buffer> {
    const type = await this.typeRow(typeId);
    if (!type.pdf_template_key) throw invalid('This paper type has no PDF form template');
    if (!this.pdf.renderPagePng) throw invalid('The page preview is not available on this server');
    const png = await this.pdf.renderPagePng(await this.templateBytes(type.pdf_template_key as string), page);
    if (!png) throw invalid('The page preview could not be rendered');
    return png;
  }

  renderPaper(p: Principal, documentId: string, mode: 'full' | 'inputs'): Promise<{ fileName: string; bytes: Uint8Array }> { return __delegate_PdfFormService_renderPaper.call(this, p, documentId, mode); }
}

