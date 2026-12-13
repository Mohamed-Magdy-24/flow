import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { budgetInput } from '../../../application/budget-service.js';

const yearQuery = z.object({ year: z.coerce.number().int().min(2000).max(2100) });

export function budgetRoutes(app: FastifyInstance, s: Services): void {
  app.get('/budgets', { preHandler: authenticate(s) }, async (req) => {
    const year = parse(yearQuery, req.query ?? {}).year;
    return { items: await s.budgets.list(requirePrincipal(req), year) };
  });
  app.put('/budgets', { preHandler: authenticateWith(s, 'admin.budgets') }, async (req, reply) => {
    await s.budgets.set(requirePrincipal(req), parse(budgetInput, req.body));
    return reply.status(204).send();
  });
}
