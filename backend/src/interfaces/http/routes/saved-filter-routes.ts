import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { documentFilterParams } from '../../../domain/document-filters.js';

const idParam = z.object({ id: z.string().uuid() });
const shareParam = z.object({ id: z.string().uuid(), shareId: z.string().uuid() });
const name = z.string().trim().min(1).max(60);
const createBody = z.object({ name, params: documentFilterParams }).strict();
const updateBody = z.object({ name: name.optional(), params: documentFilterParams.optional() }).strict();
/** A share names exactly one subject: a person, a role, or a factory. */
const shareBody = z
  .object({
    subjectKind: z.enum(['user', 'role', 'site']),
    userId: z.string().uuid().optional(),
    role: z.string().trim().min(1).max(40).optional(),
    siteId: z.string().uuid().optional(),
  })
  .strict();

export function savedFilterRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/saved-filters', guard, async (req) => ({ items: await s.savedFilters.list(requirePrincipal(req)) }));
  app.post('/saved-filters', guard, async (req, reply) =>
    reply.status(201).send(await s.savedFilters.create(requirePrincipal(req), parse(createBody, req.body))),
  );
  app.patch('/saved-filters/:id', guard, async (req) =>
    s.savedFilters.update(requirePrincipal(req), parse(idParam, req.params).id, parse(updateBody, req.body)),
  );
  app.post('/saved-filters/:id/shares', guard, async (req, reply) =>
    reply.status(201).send(await s.savedFilters.share(requirePrincipal(req), parse(idParam, req.params).id, parse(shareBody, req.body))),
  );
  app.delete('/saved-filters/:id/shares/:shareId', guard, async (req) => {
    const params = parse(shareParam, req.params);
    return s.savedFilters.unshare(requirePrincipal(req), params.id, params.shareId);
  });
  app.delete('/saved-filters/:id', guard, async (req, reply) => {
    await s.savedFilters.remove(requirePrincipal(req), parse(idParam, req.params).id);
    return reply.status(204).send();
  });
}
