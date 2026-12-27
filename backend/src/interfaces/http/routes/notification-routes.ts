import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { pageParams, parse } from '../validation.js';
import { notFound } from '../../../shared/errors.js';
import { NOTIFICATION_EVENTS } from '../../../domain/notification-events.js';

const idParam = z.object({ id: z.string().uuid() });
const prefBody = z.object({ event: z.enum(NOTIFICATION_EVENTS), muted: z.boolean() }).strict();

export function notificationRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/notifications', guard, async (req) => {
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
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

  app.get('/notification-prefs', guard, async (req) => ({ muted: await s.notifications.listMutes(s.pool, requirePrincipal(req).id) }));

  app.put('/notification-prefs', guard, async (req, reply) => {
    const body = parse(prefBody, req.body);
    await s.notifications.setMute(s.pool, requirePrincipal(req).id, body.event, body.muted);
    return reply.status(204).send();
  });
}
