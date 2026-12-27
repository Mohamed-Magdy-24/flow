import { z } from 'zod';
import type { Principal } from '../../domain/authorization.js';
import type { PdfField } from '../../domain/pdf-form.js';
import type { PdfSignatureStamp } from '../ports.js';
import { invalid } from '../../shared/errors.js';
import { validateSignatureImage } from '../../domain/signature.js';
import { PdfFormService } from './part_0.js';

const __proto_PdfFormService_renderPaper: PdfFormService['renderPaper'] = async function(this: PdfFormService, p: Principal, documentId: string, mode: 'full' | 'inputs') {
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
  };
try { PdfFormService.prototype.renderPaper = __proto_PdfFormService_renderPaper; } catch { queueMicrotask(() => { PdfFormService.prototype.renderPaper = __proto_PdfFormService_renderPaper; }); }

export const pdfFieldInput = z.object({
  key: z.string().regex(/^[a-z][a-zA-Z0-9]*$/),
  label: z.string().max(120),
  kind: z.enum(['text', 'number', 'date', 'checkbox', 'signature']),
  page: z.number().int().min(0).max(200),
  x: z.number().min(-50).max(5000),
  y: z.number().min(-50).max(5000),
  width: z.number().min(4).max(2000),
  height: z.number().min(4).max(1000),
  source: z.enum(['acroform', 'line', 'box', 'checkbox', 'ocr']),
  confidence: z.number().min(0).max(1).optional(),
  norm: z
    .object({
      x: z.number().min(-0.1).max(1.1),
      y: z.number().min(-0.1).max(1.1),
      width: z.number().min(0).max(1.1),
      height: z.number().min(0).max(1.1),
    })
    .optional(),
  roleCode: z.string().max(80).nullable().optional(),
  acroName: z.string().max(200).optional(),
});

export const pdfMapInput = z.object({
  fields: z.array(pdfFieldInput).max(300),
  printOffsetX: z.number().min(-200).max(200).default(0),
  printOffsetY: z.number().min(-200).max(200).default(0),
});

export const MAX_TEMPLATE_BYTES = 20 * 1024 * 1024;
