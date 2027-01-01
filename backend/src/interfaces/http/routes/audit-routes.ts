import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { pageParams, parse } from '../validation.js';
import { can } from '../../../domain/capabilities.js';
import { siteScope } from '../../../domain/authorization.js';
import { forbiddenBecause } from '../../../shared/errors.js';

const listQuery = z
  .object({
    user: z.string().max(100).optional(),
    document: z.string().max(40).optional(),
  })
  .strict();

export function auditRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/audit-log', guard, async (req) => {
    const p = requirePrincipal(req);
    if (!can(p, 'admin.audit')) throw forbiddenBecause('cannot_view_audit', 'Your account cannot view the audit log');
    const q = parse(listQuery, req.query);
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
    const res = await s.audit.list(s.pool, { user: q.user, document: q.document, scope: siteScope(p) }, page);
    return { items: res.items, total: res.total, page: page.page, pageSize: page.pageSize };
  });
}
