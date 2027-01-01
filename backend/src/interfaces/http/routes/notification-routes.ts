import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { pageParams, parse } from '../validation.js';
import { notFound } from '../../../shared/errors.js';
import { NOTIFICATION_EVENTS } from '../../../domain/notification-events.js';
import { isTimeZone } from '../../../domain/quiet-hours.js';
import { invalid } from '../../../shared/errors.js';
import { notificationActions } from '../../../application/productivity/notification-action.js';

const idParam = z.object({ id: z.string().uuid() });
const prefBody = z.object({ event: z.enum(NOTIFICATION_EVENTS), muted: z.boolean() }).strict();

export function notificationRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/notifications', guard, async (req) => {
    const page = pageParams(s.config, req.query as {[key: string]: unknown});
    const res = await s.notifications.list(s.pool, requirePrincipal(req), page.limit, page.offset);
    // Approve/return from the notification (#36): offered only while the
    // paper still stands in review; the act endpoint re-checks authority.
    const items = res.rows.map((row) => ({
      ...row,
      actions: row.documentStatus === 'IN_REVIEW' ? notificationActions(row) : [],
    }));
    return { items, total: res.total, unread: res.unread, page: page.page, pageSize: page.pageSize };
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

  // The events the server itself accepts, sent with the mutes: a screen that draws its own list drifts
  // from this one, and an event nobody can see is an event nobody can mute.
  app.get('/notification-prefs', guard, async (req) => ({
    muted: await s.notifications.listMutes(s.pool, requirePrincipal(req).id), events: NOTIFICATION_EVENTS,
  }));

  app.put('/notification-prefs', guard, async (req, reply) => {
    const body = parse(prefBody, req.body);
    await s.notifications.setMute(s.pool, requirePrincipal(req).id, body.event, body.muted);
    return reply.status(204).send();
  });

  // Quiet hours + snooze (#23): push and the realtime ping are held, the
  // notification itself is still stored and listed.
  const quietBody = z.object({
    enabled: z.boolean(),
    startMinute: z.number().int().min(0).max(1439),
    endMinute: z.number().int().min(0).max(1439),
    timeZone: z.string().min(1).max(64),
    // Optional: clients without the digest choice keep the stored window.
    digestMinutes: z.union([z.literal(0), z.literal(60), z.literal(240), z.literal(720)]).optional(),
  }).strict();
  app.get('/notification-prefs/quiet-hours', guard, async (req) =>
    s.notifications.quietHours(s.pool, requirePrincipal(req).id));
  app.put('/notification-prefs/quiet-hours', guard, async (req) => {
    const body = parse(quietBody, req.body);
    if (!isTimeZone(body.timeZone)) throw invalid('Unknown time zone', { timeZone: 'unknown' });
    if (body.enabled && body.startMinute === body.endMinute) {
      throw invalid('Quiet hours need a start and a different end', { endMinute: 'same_as_start' });
    }
    await s.notifications.setQuietHours(s.pool, requirePrincipal(req).id, body);
    return s.notifications.quietHours(s.pool, requirePrincipal(req).id);
  });
  const snoozeBody = z.object({ until: z.string().datetime().nullable() }).strict();
  app.put('/notification-prefs/snooze', guard, async (req) => {
    const body = parse(snoozeBody, req.body);
    const until = body.until ? new Date(body.until) : null;
    if (until && (until.getTime() <= Date.now() || until.getTime() > Date.now() + 7 * 86_400_000)) {
      throw invalid('Snooze must end within the next seven days', { until: 'out_of_range' });
    }
    await s.notifications.setSnooze(s.pool, requirePrincipal(req).id, until);
    return s.notifications.quietHours(s.pool, requirePrincipal(req).id);
  });
}
