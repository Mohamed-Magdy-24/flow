import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { activeSite, authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const query = z.object({
  q: z.string().trim().min(2).max(80),
  limit: z.coerce.number().int().min(1).max(20).default(10),
});

/** Global instant search (#28): number, summary, amount, person, attachment — scoped to what the account may open. */
export function searchRoutes(app: FastifyInstance, s: Services): void {
  app.get('/search', { preHandler: authenticate(s) }, async (req) => {
    const parsed = parse(query, req.query);
    return s.globalSearch.search(requirePrincipal(req), parsed.q, parsed.limit, activeSite(req));
  });
}
