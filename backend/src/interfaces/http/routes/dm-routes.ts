import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const openBody = z.object({ userId: z.string().uuid(), documentId: z.string().uuid().optional() }).strict();
const messageBody = z.object({
  body: z.string().max(4000).optional(),
  /** The paper the message names, when it names one. */
  documentId: z.string().uuid().optional(),
}).strict();
const listQuery = z.object({ limit: z.coerce.number().int().min(1).max(200).default(100) });

export function dmRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/dm/contacts', guard, async (req) => {
    return { items: await s.dms.contacts(requirePrincipal(req)) };
  });

  app.get('/dm/conversations', guard, async (req) => {
    const q = parse(z.object({ includeArchived: z.enum(['1', '0']).optional() }).strict(), req.query);
    return s.dms.list(requirePrincipal(req), q.includeArchived === '1');
  });

  app.post('/dm/conversations', guard, async (req, reply) => {
    const b = parse(openBody, req.body);
    const result = await s.dms.open(requirePrincipal(req), b.userId, b.documentId);
    return reply.status(result.reused ? 200 : 201).send(result);
  });

  app.get('/dm/conversations/:id/messages', guard, async (req) => {
    const { id } = parse(idParam, req.params);
    const q = parse(listQuery, req.query);
    return { items: await s.dms.listMessages(requirePrincipal(req), id, q.limit) };
  });

  app.post('/dm/conversations/:id/messages', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const b = parse(messageBody, req.body);
    return reply.status(201).send(await s.dms.post(requirePrincipal(req), id, b.body ?? '', b.documentId));
  });

  // Pin and archive are this person's own view of the chat.
  app.post('/dm/conversations/:id/pin', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const b = parse(z.object({ pinned: z.boolean() }).strict(), req.body);
    await s.dms.pin(requirePrincipal(req), id, b.pinned);
    return reply.status(204).send();
  });

  app.post('/dm/conversations/:id/archive', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const b = parse(z.object({ archived: z.boolean() }).strict(), req.body);
    await s.dms.archive(requirePrincipal(req), id, b.archived);
    return reply.status(204).send();
  });

  app.post('/dm/conversations/:id/read', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    await s.dms.markRead(requirePrincipal(req), id);
    return reply.status(204).send();
  });
}
