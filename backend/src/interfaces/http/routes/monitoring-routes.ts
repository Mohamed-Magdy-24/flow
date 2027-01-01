import type { FastifyInstance } from 'fastify';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { activeSite, authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { monitoringQuery } from '../../../application/monitoring-service.js';
import { z } from 'zod';

const month = z.coerce.number().int().min(1).max(12);
const papersQuery = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
  measure: z.enum(['raised', 'withdrawn', 'paid', 'purchasing']),
  userId: z.string().uuid().optional(),
  fromMonth: month.optional(),
  toMonth: month.optional(),
}).refine((q) => q.fromMonth === undefined || q.toMonth === undefined || q.fromMonth <= q.toMonth,
  { message: 'The first month is after the last month', path: ['fromMonth'] });


export function monitoringRoutes(app: FastifyInstance, s: Services): void {
  // The papers behind one measure: the list his modules open.
  app.get('/monitoring/papers', { preHandler: authenticate(s) }, async (req) => {
    const q = parse(papersQuery, req.query ?? {});
    const items = await s.monitoring.papersFor(requirePrincipal(req), {
      year: q.year, measure: q.measure, userId: q.userId, activeSiteId: activeSite(req),
      window: { fromMonth: q.fromMonth, toMonth: q.toMonth },
    });
    return { items };
  });
  // Per-person monitoring: the papers each person raised and what they did with them, read from the
  // documents themselves for one fiscal year, limited to the factories the account can open.
  app.get('/monitoring/people', { preHandler: authenticate(s) }, async (req) => {
    // His words: "filters beyond year only" - a month range narrows the year the page is already on.
    const { year, fromMonth, toMonth } = parse(monitoringQuery, req.query ?? {});
    const { scope, items } = await s.monitoring.people(requirePrincipal(req), year, activeSite(req), { fromMonth, toMonth });
    return { year, scope, items };
  });
}
