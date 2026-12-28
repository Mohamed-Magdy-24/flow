import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const cadence = z.enum(['weekly', 'monthly', 'quarterly', 'yearly']);

/**
 * Suggestions batch beside the paper: follow (#40), amount in words + QR print data (#52/#53),
 * recurring papers (#54), copy a cycle (#7), autobuild a cycle (#2).
 */
export function suggestionsRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/documents/:id/extras', guard, async (req) => {
    const origin = `${req.protocol}://${req.headers.host ?? ''}`;
    return s.paperExtras.extras(requirePrincipal(req), parse(idParam, req.params).id, origin);
  });
  app.post('/documents/:id/follow', guard, async (req) =>
    s.paperExtras.setFollow(requirePrincipal(req), parse(idParam, req.params).id, true));
  app.delete('/documents/:id/follow', guard, async (req) =>
    s.paperExtras.setFollow(requirePrincipal(req), parse(idParam, req.params).id, false));
  app.put('/documents/:id/waiting-reason', guard, async (req) => {
    const body = parse(z.object({ reason: z.string().trim().max(500).nullable() }).strict(), req.body);
    return s.paperExtras.setWaitingReason(requirePrincipal(req), parse(idParam, req.params).id, body.reason);
  });

  app.get('/recurring-papers', guard, async (req) => ({ items: await s.paperExtras.listRecurring(requirePrincipal(req)) }));
  app.post('/documents/:id/recurring', guard, async (req, reply) => {
    const body = parse(z.object({ cadence }).strict(), req.body);
    return reply.status(201).send(
      await s.paperExtras.createRecurring(requirePrincipal(req), parse(idParam, req.params).id, body.cadence));
  });
  app.patch('/recurring-papers/:id', guard, async (req) => {
    const body = parse(z.object({ active: z.boolean() }).strict(), req.body);
    return s.paperExtras.setRecurringActive(requirePrincipal(req), parse(idParam, req.params).id, body.active);
  });
  app.delete('/recurring-papers/:id', guard, async (req) =>
    s.paperExtras.deleteRecurring(requirePrincipal(req), parse(idParam, req.params).id));

  app.post('/admin/cycles/:id/copy', guard, async (req) => {
    const body = parse(z.object({ name: z.string().trim().max(120).optional() }).strict(), req.body ?? {});
    return s.paperExtras.copyCycle(requirePrincipal(req), parse(idParam, req.params).id, body.name);
  });
  app.post('/admin/cycles/autobuild', guard, async (req) => {
    const body = parse(z.object({
      roles: z.array(z.string().trim().min(1).max(40)).min(1).max(12),
      threshold: z.number().min(0).nullable().optional(),
      thresholdRole: z.string().trim().max(40).nullable().optional(),
      signatureRoles: z.array(z.string().trim().max(40)).max(12).optional(),
    }).strict(), req.body);
    return s.paperExtras.autobuild(requirePrincipal(req), body);
  });
}
