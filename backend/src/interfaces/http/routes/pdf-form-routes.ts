import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { pdfMapInput } from '../../../application/pdf-form-service.js';
import { invalid } from '../../../shared/errors.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const renderQuery = z.object({ mode: z.enum(['full', 'inputs']).default('full') });

/**
 * The printed PDF form behind a paper type: upload and scan it, confirm the field map and
 * signature roles, calibrate inputs-only printing, and render a paper back onto the form.
 * Template work is gated by the same capability as creating the type itself.
 */
export function pdfFormRoutes(app: FastifyInstance, s: Services): void {
  const adminGuard = { preHandler: authenticateWith(s, 'admin.documentTypes') };
  const guard = { preHandler: authenticate(s) };

  app.post('/admin/document-types/:id/pdf-template', adminGuard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const file = await req.file({ limits: { fileSize: 20 * 1024 * 1024 + 1, files: 1 } });
    if (!file) throw invalid('A PDF file is required');
    const bytes = await file.toBuffer();
    return reply.status(201).send(await s.pdfForms.uploadTemplate(requirePrincipal(req), id, file.filename, bytes));
  });

  app.get('/admin/document-types/:id/pdf-template', adminGuard, async (req) =>
    s.pdfForms.templateOf(parse(idParam, req.params).id),
  );

  app.put('/admin/document-types/:id/pdf-template/map', adminGuard, async (req) =>
    s.pdfForms.saveMap(requirePrincipal(req), parse(idParam, req.params).id, parse(pdfMapInput, req.body)),
  );

  app.get('/documents/:id/pdf-form', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const { mode } = parse(renderQuery, req.query);
    const rendered = await s.pdfForms.renderPaper(requirePrincipal(req), id, mode);
    reply.header('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(rendered.fileName)}`);
    return reply.type('application/pdf').send(Buffer.from(rendered.bytes));
  });
}
