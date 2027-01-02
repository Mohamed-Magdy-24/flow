import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { activeSite, authenticate } from '../auth-hooks.js';
import { can } from '../../../domain/capabilities.js';
import { forbiddenBecause } from '../../../shared/errors.js';
import { parse } from '../validation.js';
import { toXlsx } from '../../../application/productivity/tabular-export.js';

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
  // It also answers as a workbook, which is the second Excel file he asked for: the same figures the
  // cards show, one row per person, so whoever needs to work on them outside the app can.
  app.get('/dashboards/decision-time', { preHandler: authenticate(s) }, async (req, reply) => {
    const q = parse(query, req.query);
    const report = await s.decisionTime.report(requirePrincipal(req), activeSite(req));
    if (q.download !== '1') return report;
    if (!can(requirePrincipal(req), 'reports.download.summary')) {
      throw forbiddenBecause('cannot_download_report', 'Downloading this report is not allowed for your account');
    }
    const bytes = toXlsx({
      title: 'Average decision time',
      headers: ['Approver', 'Role', 'Papers decided', 'Average hours', 'Total hours'],
      rows: report.people.map((person) => [
        person.name, person.roleCode, person.decidedCount, person.avgHours, person.totalHours,
      ]),
    });
    reply.header('content-type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    reply.header('x-content-type-options', 'nosniff');
    reply.header('content-disposition', 'attachment; filename="average-decision-time.xlsx"');
    return reply.send(bytes);
  });
  // Per-cycle health (#46): same scope and capability as the summary.
  app.get('/dashboards/cycle-health', { preHandler: authenticate(s) }, async (req) => {
    const q = parse(query, req.query);
    return s.cycleHealth.list(requirePrincipal(req), activeSite(req), q.months);
  });
}
