import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { invalid } from '../../../shared/errors.js';

const idParam = z.object({ id: z.string().uuid() });

export function attachmentRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.post('/documents/:id/attachments', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const file = await req.file({ limits: { fileSize: s.config.attachmentMaxBytes + 1, files: 1 } });
    if (!file) throw invalid('A file is required');
    const row = await s.attachments.upload(requirePrincipal(req), id, {
      fileName: file.filename,
      mimeType: file.mimetype,
      data: file.file,
    });
    return reply.status(201).send(row);
  });

  app.get('/documents/:id/attachments', guard, async (req) => {
    const { id } = parse(idParam, req.params);
    return { items: await s.attachments.list(requirePrincipal(req), id) };
  });

  app.get('/attachments/:id/download', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const { row, stream } = await s.attachments.openDownload(requirePrincipal(req), id);
    reply.header('content-type', row.mimeType);
    reply.header('content-length', String(row.byteSize));
    reply.header('content-disposition', `attachment; filename*=UTF-8''${encodeURIComponent(row.fileName)}`);
    reply.header('x-content-sha256', row.sha256);
    return reply.send(stream);
  });
}
