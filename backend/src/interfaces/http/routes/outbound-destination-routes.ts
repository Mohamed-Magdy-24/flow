import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import {
  destinationDecisionInput,
  destinationRequestInput,
} from '../../../application/outbound-destination-service.js';

const id = z.object({ id: z.string().uuid() });
const listQuery = z.object({
  status: z.enum(['pending', 'approved', 'revoked']).optional(),
});

/**
 * The outbound destination registry: every user-configured address Flow may
 * call, pending until an integration administrator approves the exact
 * scheme/host/port/base path. Listing and deciding are administrator acts;
 * requesting (registering a pending destination) is open to any signed-in
 * account, the same act saving a source or endpoint performs implicitly.
 * No route here makes an outbound call.
 */
export function outboundDestinationRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };
  const guardManage = { preHandler: authenticateWith(s, 'admin.integrations') };

  app.get('/outbound-destinations', guardManage, async (req) => ({
    items: await s.outboundDestinations.list(requirePrincipal(req), parse(listQuery, req.query).status),
  }));
  app.post('/outbound-destinations', guard, async (req, reply) =>
    reply.status(201).send(
      await s.outboundDestinations.request(requirePrincipal(req), parse(destinationRequestInput, req.body)),
    ),
  );
  app.post('/outbound-destinations/:id/approve', guardManage, async (req) =>
    s.outboundDestinations.approve(
      requirePrincipal(req),
      parse(id, req.params).id,
      parse(destinationDecisionInput, req.body ?? {}),
    ),
  );
  app.post('/outbound-destinations/:id/revoke', guardManage, async (req) =>
    s.outboundDestinations.revoke(requirePrincipal(req), parse(id, req.params).id),
  );
}
