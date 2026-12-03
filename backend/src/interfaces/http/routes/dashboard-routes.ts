import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { activeSite, authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { forbidden } from '../../../shared/errors.js';
import { hasSiteAccess } from '../../../domain/authorization.js';

const query = z.object({ months: z.coerce.number().int().min(1).max(24).default(6) });

export function dashboardRoutes(app: FastifyInstance, s: Services): void {
  app.get('/dashboards/summary', { preHandler: authenticate(s) }, async (req) => {
    const q = parse(query, req.query);
    const siteId = activeSite(req);
    if (siteId && !hasSiteAccess(requirePrincipal(req), siteId)) throw forbidden('No access to this factory');
    return s.dashboards.summary(requirePrincipal(req), { siteId, months: q.months });
  });
}
