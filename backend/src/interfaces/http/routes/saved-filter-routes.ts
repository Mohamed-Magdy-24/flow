import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const createBody = z
  .object({
    name: z.string().min(1).max(60),
    params: z
      .object({
        q: z.string().max(100).optional(),
        status: z.string().max(30).optional(),
        type: z.string().max(10).optional(),
        sort: z.enum(['updated', 'waiting']).optional(),
      })
      .strict(),
  })
  .strict();

export function savedFilterRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/saved-filters', guard, async (req) => ({ items: await s.savedFilters.list(requirePrincipal(req)) }));
  app.post('/saved-filters', guard, async (req, reply) =>
    reply.status(201).send(await s.savedFilters.create(requirePrincipal(req), parse(createBody, req.body))),
  );
  app.delete('/saved-filters/:id', guard, async (req, reply) => {
    await s.savedFilters.remove(requirePrincipal(req), parse(idParam, req.params).id);
    return reply.status(204).send();
  });
}
