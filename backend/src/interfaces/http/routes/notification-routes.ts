import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { pageParams, parse } from '../validation.js';
import { notFound } from '../../../shared/errors.js';

const idParam = z.object({ id: z.string().uuid() });

export function notificationRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/notifications', guard, async (req) => {
    const page = pageParams(s.config, req.query as Record<string, unknown>);
    const res = await s.notifications.list(s.pool, requirePrincipal(req).id, page.limit, page.offset);
    return { items: res.rows, total: res.total, unread: res.unread, page: page.page, pageSize: page.pageSize };
  });

  app.post('/notifications/:id/read', guard, async (req, reply) => {
    const ok = await s.notifications.markRead(s.pool, requirePrincipal(req).id, parse(idParam, req.params).id);
    if (!ok) throw notFound('Notification not found');
    return reply.status(204).send();
  });

  app.post('/notifications/read-all', guard, async (req, reply) => {
    await s.notifications.markAllRead(s.pool, requirePrincipal(req).id);
    return reply.status(204).send();
  });
}
