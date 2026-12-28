import { PrivilegeOutcomeStatus } from '../../../application/privilege-outcome.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });

const createBody = z
  .object({
    reason: z.string().trim().min(3).max(500),
    roleCodes: z.array(z.string().min(1).max(60)).max(20).default([]),
    typeCodes: z.array(z.string().min(1).max(10)).max(50).default([]),
    siteIds: z.array(z.string().uuid()).max(50).default([]),
    capabilityKeys: z.array(z.string().min(1).max(60)).max(100).default([]),
  })
  .strict();

const approveBody = z
  .object({
    roleCodes: z.array(z.string().min(1).max(60)).max(20).optional(),
    typeCodes: z.array(z.string().min(1).max(10)).max(50).optional(),
    siteIds: z.array(z.string().uuid()).max(50).optional(),
    capabilityKeys: z.array(z.string().min(1).max(60)).max(100).optional(),
    note: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

const rejectBody = z.object({ note: z.string().trim().min(1).max(500).optional() }).strict();

const listQuery = z.object({ status: z.enum(['pending', 'approved', 'rejected', 'cancelled']).optional() }).strict();

export function accessRequestRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/access-requests/options', guard, async () => s.accessRequests.options());

  app.post('/access-requests', guard, async (req, reply) => {
    const created = await s.accessRequests.create(requirePrincipal(req), parse(createBody, req.body));
    return reply.status(201).send(created);
  });

  app.get('/access-requests/mine', guard, async (req) => ({ items: await s.accessRequests.mine(requirePrincipal(req)) }));

  app.post('/access-requests/:id/cancel', guard, async (req, reply) => {
    await s.accessRequests.cancel(requirePrincipal(req), parse(idParam, req.params).id);
    return reply.status(204).send();
  });

  app.get('/access-requests', guard, async (req) => s.accessRequests.list(requirePrincipal(req), parse(listQuery, req.query).status));

  app.post('/access-requests/:id/approve', guard, async (req, reply) => {
    // Granting beyond the ask waits for a second checker (202); as asked applies (204).
    const outcome = await s.accessRequests.approve(requirePrincipal(req), parse(idParam, req.params).id, parse(approveBody, req.body));
    return outcome.status === PrivilegeOutcomeStatus.Pending ? reply.status(202).send(outcome) : reply.status(204).send();
  });

  app.post('/access-requests/:id/reject', guard, async (req, reply) => {
    await s.accessRequests.reject(requirePrincipal(req), parse(idParam, req.params).id, parse(rejectBody, req.body).note);
    return reply.status(204).send();
  });
}
