import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const postBody = z.object({ body: z.string().max(4000).default(''), attachmentId: z.string().uuid().optional(), mentionUserIds: z.array(z.string().uuid()).max(10).default([]) }).strict();
const editBody = z.object({ body: z.string().min(1).max(4000) }).strict();

export function chatRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/documents/:id/messages', guard, async (req) => {
    const { id } = parse(idParam, req.params);
    return { items: await s.chat.list(requirePrincipal(req), id) };
  });

  app.post('/documents/:id/messages', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const b = parse(postBody, req.body);
    return reply.status(201).send(await s.chat.post(requirePrincipal(req), id, b.body, b.attachmentId, b.mentionUserIds));
  });

  app.patch('/messages/:id', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    await s.chat.edit(requirePrincipal(req), id, parse(editBody, req.body).body);
    return reply.status(204).send();
  });

  app.post('/messages/:id/hide', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    await s.chat.hide(requirePrincipal(req), id);
    return reply.status(204).send();
  });
}
