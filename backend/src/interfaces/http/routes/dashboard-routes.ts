import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { activeSite, authenticate } from '../auth-hooks.js';
import { can } from '../../../domain/capabilities.js';
import { forbiddenBecause } from '../../../shared/errors.js';
import { parse } from '../validation.js';

const query = z.object({
  months: z.coerce.number().int().min(1).max(24).default(6),
  download: z.enum(['1']).optional(),
  /** The viewer's zone, so a month bucket is the month they are living in. */
  tz: z.string().regex(/^[A-Za-z][A-Za-z_+-]*\/[A-Za-z0-9_+\-/]+$/).max(60).optional(),
});

export function dashboardRoutes(app: FastifyInstance, s: Services): void {
  app.get('/dashboards/summary', { preHandler: authenticate(s) }, async (req) => {
    const q = parse(query, req.query);
    const siteId = activeSite(req);
    if (q.download && !can(requirePrincipal(req), 'reports.download.summary')) throw forbiddenBecause('cannot_download_report', 'Downloading this report is not allowed for your account');
    return s.dashboards.summary(requirePrincipal(req), { siteId, months: q.months, timeZone: q.tz });
  });
  // His average-decision report: a card per person, with the papers and the hours the server recorded.
  app.get('/dashboards/decision-time', { preHandler: authenticate(s) }, async (req) => {
    parse(query, req.query);
    return s.decisionTime.report(requirePrincipal(req), activeSite(req));
  });
  // Per-cycle health (#46): same scope and capability as the summary.
  app.get('/dashboards/cycle-health', { preHandler: authenticate(s) }, async (req) => {
    const q = parse(query, req.query);
    return s.cycleHealth.list(requirePrincipal(req), activeSite(req), q.months);
  });
}
