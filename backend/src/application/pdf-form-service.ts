import { Readable } from 'node:stream';
import type pg from 'pg';
import { z } from 'zod';
import type { Principal } from '../domain/authorization.js';
import type { PdfField } from '../domain/pdf-form.js';
import type { PdfFormPort, PdfSignatureStamp } from './ports.js';
import type { AuditRepository } from '../infrastructure/repositories/audit-repository.js';
import type { DocumentSignatureRepository } from '../infrastructure/repositories/document-signature-repository.js';
import type { AttachmentStore } from '../infrastructure/storage/local-attachment-store.js';
import { invalid, notFound } from '../shared/errors.js';
import { validateSignatureImage } from '../domain/signature.js';
import type { DocumentReadService } from './document-read-service.js';

export const pdfFieldInput = z.object({
  key: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
  label: z.string().min(1).max(120),
  kind: z.enum(['text', 'number', 'date', 'checkbox', 'signature']),
  page: z.number().int().min(0).max(200),
  x: z.number().min(-50).max(5000),
  y: z.number().min(-50).max(5000),
  width: z.number().min(4).max(2000),
  height: z.number().min(4).max(1000),
  source: z.enum(['acroform', 'line', 'box', 'checkbox']),
  roleCode: z.string().max(80).nullable().optional(),
  acroName: z.string().max(200).optional(),
});

export const pdfMapInput = z.object({
  fields: z.array(pdfFieldInput).max(300),
  printOffsetX: z.number().min(-200).max(200).default(0),
  printOffsetY: z.number().min(-200).max(200).default(0),
});

const MAX_TEMPLATE_BYTES = 20 * 1024 * 1024;

/**
 * The printed form behind a paper type. An admin uploads the PDF once; the system scans it
 * (AcroForm widgets exactly, flat blanks by geometry, a scan reported as a scan), the admin
 * confirms the field map and which stage role signs under each signature line, and from then
 * on the type's papers fill those fields in the system and print back onto the same form -
 * whole, or inputs-only onto pre-printed stock with the type's calibration offsets.
 */
export class PdfFormService {
  constructor(
    private readonly pool: pg.Pool,
    private readonly documents: DocumentReadService,
    private readonly signatures: DocumentSignatureRepository,
    private readonly store: AttachmentStore,
    private readonly audit: AuditRepository,
    private readonly pdf: PdfFormPort,
  ) {}

  private async typeRow(typeId: string) {
    const r = await this.pool.query(
      'SELECT id, code, form_schema, pdf_template_key, pdf_template_name, pdf_fields, pdf_print_offset_x, pdf_print_offset_y FROM document_types WHERE id = $1',
      [typeId],
    );
    if (!r.rows[0]) throw notFound('Document type not found');
    return r.rows[0];
  }

  /** Uploads the template, scans it, stores it, and returns the detected field map to confirm. */
  async uploadTemplate(p: Principal, typeId: string, fileName: string, bytes: Buffer) {
    if (bytes.length === 0 || bytes.length > MAX_TEMPLATE_BYTES) throw invalid('The PDF template is empty or too large');
    if (!bytes.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw invalid('The template is not a PDF');
    const type = await this.typeRow(typeId);
    let inspection;
    try {
      inspection = await this.pdf.inspect(bytes);
    } catch {
      throw invalid('The PDF could not be read');
    }
    const stored = await this.store.put(typeId, fileName, Readable.from(bytes), MAX_TEMPLATE_BYTES);
    await this.pool.query(
      'UPDATE document_types SET pdf_template_key = $2, pdf_template_name = $3, pdf_fields = $4::jsonb WHERE id = $1',
      [typeId, stored.storageKey, fileName, JSON.stringify(inspection.fields)],
    );
    if (type.pdf_template_key) await this.store.remove(type.pdf_template_key as string).catch(() => undefined);
    await this.audit.append(this.pool, {
      actorId: p.id, entity: 'document_type', entityId: typeId, action: 'pdf_template_upload',
      before: null, after: { fileName, kind: inspection.kind, fields: inspection.fields.length },
    });
    return { fileName, ...inspection };
  }

  /** The confirmed map: fields, signature roles, calibration. Non-signature fields join the form. */
  async saveMap(p: Principal, typeId: string, input: z.infer<typeof pdfMapInput>) {
    const type = await this.typeRow(typeId);
    if (!type.pdf_template_key) throw invalid('Upload a PDF template before mapping its fields');
    const fields = input.fields as PdfField[];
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
    return {
      fileName: (type.pdf_template_name as string | null) ?? null,
      fields: (type.pdf_fields ?? []) as PdfField[],
      printOffsetX: Number(type.pdf_print_offset_x ?? 0),
      printOffsetY: Number(type.pdf_print_offset_y ?? 0),
    };
  }

  /**
   * The paper rendered back onto its printed form: full (template + values + signatures) or
   * inputs-only (values + signatures alone, for the pre-printed sheet in the printer).
   */
  async renderPaper(p: Principal, documentId: string, mode: 'full' | 'inputs'): Promise<{ fileName: string; bytes: Uint8Array }> {
    const doc = await this.documents.detail(p, documentId);
    const typeResult = await this.pool.query(
      `SELECT t.pdf_template_key, t.pdf_fields, t.pdf_print_offset_x, t.pdf_print_offset_y
       FROM documents d JOIN document_types t ON t.id = d.document_type_id WHERE d.id = $1`,
      [documentId],
    );
    const type = typeResult.rows[0];
    if (!type?.pdf_template_key) throw invalid('This paper type has no PDF form template');
    const fields = (type.pdf_fields ?? []) as PdfField[];
    const chunks: Buffer[] = [];
    for await (const chunk of this.store.openStream(type.pdf_template_key as string)) chunks.push(chunk as Buffer);
    const template = Buffer.concat(chunks);

    const stamps: PdfSignatureStamp[] = [];
    // Only the current cycle's marks go on the form: a returned-and-resubmitted paper must
    // not print the superseded revision's signature over the new cycle's line. A stored
    // picture that fails the image checks is left off rather than failing the whole render.
    const revision = (doc as { revision?: number }).revision;
    for (const mark of await this.signatures.marks(this.pool, documentId)) {
      if (!mark.signerRoleCode) continue;
      if (revision !== undefined && mark.revision !== revision) continue;
      const image = await this.signatures.image(this.pool, documentId, mark.stepNo, mark.revision);
      if (!image) continue;
      try {
        validateSignatureImage(image.mime, image.bytes, Number.MAX_SAFE_INTEGER);
      } catch {
        continue;
      }
      stamps.push({ roleCode: mark.signerRoleCode, signerName: mark.signerName, mime: image.mime, bytes: image.bytes });
    }
    const values = (doc.payload ?? {}) as Record<string, unknown>;
    const options = {
      mode,
      offsetX: mode === 'inputs' ? Number(type.pdf_print_offset_x ?? 0) : 0,
      offsetY: mode === 'inputs' ? Number(type.pdf_print_offset_y ?? 0) : 0,
    };
    const bytes = await this.pdf.render(template, fields, values, stamps, options);
    await this.audit.append(this.pool, {
      actorId: p.id, entity: 'document', entityId: documentId, action: 'pdf_form_render',
      before: null, after: { mode, signatures: stamps.length },
    });
    return { fileName: `${doc.number ?? documentId}-${mode}.pdf`, bytes };
  }
}
