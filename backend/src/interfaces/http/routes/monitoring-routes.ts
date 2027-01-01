import type { FastifyInstance } from 'fastify';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { activeSite, authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { monitoringQuery } from '../../../application/monitoring-service.js';

export function monitoringRoutes(app: FastifyInstance, s: Services): void {
  // Per-person monitoring: the papers each person raised and what they did with them, read from the
  // documents themselves for one fiscal year, limited to the factories the account can open.
  app.get('/monitoring/people', { preHandler: authenticate(s) }, async (req) => {
    const { year } = parse(monitoringQuery, req.query ?? {});
    const { scope, items } = await s.monitoring.people(requirePrincipal(req), year, activeSite(req));
    return { year, scope, items };
  });
}
