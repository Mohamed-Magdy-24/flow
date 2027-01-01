import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { invalid } from '../../../shared/errors.js';
import { setDownloadHeaders } from '../download-headers.js';

const idParam = z.object({ id: z.string().uuid() });
const sendBody = z.object({ stickerId: z.string().uuid() }).strict();

/**
 * Stickers (his section 14: "send ... stickers, create stickers"). A person's own set, the picture
 * itself, and sending one into a chat.
 */
export function dmStickerRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/dm/stickers', guard, async (req) => {
    return { items: await s.stickers.list(requirePrincipal(req)) };
  });

  app.post('/dm/stickers', guard, async (req, reply) => {
    const file = await req.file({ limits: { fileSize: s.config.attachmentMaxBytes + 1, files: 1 } });
    if (!file) throw invalid('A picture is required');
    const row = await s.stickers.create(requirePrincipal(req), {
      fileName: file.filename, mimeType: file.mimetype, data: file.file,
    });
    return reply.status(201).send(row);
  });

  app.delete('/dm/stickers/:id', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    await s.stickers.remove(requirePrincipal(req), id);
    return reply.status(204).send();
  });

  app.get('/dm/stickers/:id/file', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const file = await s.stickers.open(requirePrincipal(req), id);
    reply.header('content-length', String(file.byteSize));
    setDownloadHeaders(reply, file.fileName, file.sha256);
    return reply.send(file.stream);
  });

  app.post('/dm/conversations/:id/stickers', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const b = parse(sendBody, req.body);
    return reply.status(201).send(await s.stickers.send(requirePrincipal(req), id, b.stickerId));
  });
}
