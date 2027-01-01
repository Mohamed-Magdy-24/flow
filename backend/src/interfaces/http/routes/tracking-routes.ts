import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

/** A calendar day, the same shape every list filter reads: YYYY-MM-DD, and a real day. */
const calendarDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-15').refine((v) => {
  const [y, m, d] = v.split('-').map(Number) as [number, number, number];
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
}, 'That is not a real calendar date');

const stuckQuery = z.object({
  hours: z.coerce.number().min(0).max(24 * 365).default(24),
  siteId: z.string().uuid().optional(),
  // His filter row: the paper type, who is holding it, and how long it has waited.
  type: z.string().max(40).optional(),
  holder: z.string().max(120).optional(),
  /** The days the paper reached the stage it is sitting in. */
  from: calendarDay.optional(),
  to: calendarDay.optional(),
  /** Whose papers: everything the viewer may see, his own, or his department's. */
  whose: z.enum(['all', 'mine', 'department']).optional(),
}).refine((q) => !q.from || !q.to || q.from <= q.to, { message: 'The first date is after the last date', path: ['from'] });
const loadQuery = z.object({ siteId: z.string().uuid().optional() });

export function trackingRoutes(app: FastifyInstance, s: Services): void {
  app.get('/tracking/stuck', { preHandler: authenticate(s) }, async (req) => {
    const q = parse(stuckQuery, req.query);
    return {
      items: await s.tracking.stuck(requirePrincipal(req), {
        minHours: q.hours, siteId: q.siteId, typeCode: q.type ?? null, holder: q.holder ?? null,
        from: q.from ?? null, to: q.to ?? null, whose: q.whose ?? null,
      }),
    };
  });
  app.get('/tracking/workload', { preHandler: authenticate(s) }, async (req) => {
    const q = parse(loadQuery, req.query);
    return { holders: await s.tracking.workload(requirePrincipal(req), { siteId: q.siteId }) };
  });
  app.get('/tracking/documents/:id/trail', { preHandler: authenticate(s) }, async (req) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    return { events: await s.tracking.trail(requirePrincipal(req), id) };
  });
  app.get('/tracking/documents/:id/movements', { preHandler: authenticate(s) }, async (req) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    return { items: await s.tracking.movements(requirePrincipal(req), id) };
  });
  app.get('/tracking/documents/:id/movement-targets', { preHandler: authenticate(s) }, async (req) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    return s.tracking.movementTargets(requirePrincipal(req), id);
  });
  app.post('/tracking/documents/:id/movements', { preHandler: authenticate(s) }, async (req, reply) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    const body = parse(z.object({ toSiteId: z.string().uuid(), note: z.string().max(500).optional() }).strict(), req.body);
    return reply.status(201).send(await s.tracking.sendToFactory(requirePrincipal(req), id, body.toSiteId, body.note));
  });
  app.post('/tracking/documents/:id/movements/:movementId/receive', { preHandler: authenticate(s) }, async (req, reply) => {
    const { id, movementId } = parse(z.object({ id: z.string().uuid(), movementId: z.string().uuid() }), req.params);
    await s.tracking.receiveFromFactory(requirePrincipal(req), id, movementId);
    return reply.status(204).send();
  });
  app.get('/tracking/documents/:id/paper', { preHandler: authenticate(s) }, async (req) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    return s.tracking.paper(requirePrincipal(req), id);
  });
  app.post('/tracking/documents/:id/transfer', { preHandler: authenticate(s) }, async (req) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    const body = parse(z.object({ userId: z.string().uuid() }).strict(), req.body);
    return s.tracking.transferPaper(requirePrincipal(req), id, body.userId);
  });
  app.post('/tracking/documents/:id/remind', { preHandler: authenticate(s) }, async (req) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    return s.tracking.remind(requirePrincipal(req), id);
  });
  app.put('/tracking/documents/:id/paper', { preHandler: authenticate(s) }, async (req) => {
    const { id } = parse(z.object({ id: z.string().uuid() }), req.params);
    const body = parse(z.object({ holder: z.string().trim().max(120).nullable().optional(), location: z.string().trim().max(120).nullable().optional() }), req.body);
    return s.tracking.setPaper(requirePrincipal(req), id, { holder: body.holder ?? null, location: body.location ?? null });
  });
}
