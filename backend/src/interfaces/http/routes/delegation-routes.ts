import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const createBody = z
  .object({
    delegatorId: z.string().uuid().optional(),
    delegateId: z.string().uuid(),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    docTypeIds: z.array(z.string().uuid()).max(50).optional(),
  })
  .strict();

export function delegationRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/delegations', guard, async (req) => ({ items: await s.delegations.list(requirePrincipal(req)) }));
  app.post('/delegations', guard, async (req, reply) =>
    reply.status(201).send(await s.delegations.create(requirePrincipal(req), parse(createBody, req.body))),
  );
  // The delegate accepts or declines; that answer is what puts the delegation in force.
  app.post('/delegations/:id/accept', guard, async (req) =>
    s.delegations.answer(requirePrincipal(req), parse(idParam, req.params).id, true),
  );
  app.post('/delegations/:id/decline', guard, async (req) =>
    s.delegations.answer(requirePrincipal(req), parse(idParam, req.params).id, false),
  );
  app.delete('/delegations/:id', guard, async (req, reply) => {
    await s.delegations.remove(requirePrincipal(req), parse(idParam, req.params).id);
    return reply.status(204).send();
  });
}
