import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const grantList = z.object({
  grants: z
    .array(
      z.object({ permission: z.string().min(1).max(60), siteId: z.string().uuid(), counterpartSiteId: z.string().uuid().nullish() }).strict(),
    )
    .max(500),
}).strict();

/** Who may create, send, receive and print a paper, factory by factory, for one person at a time. */
export function paperPermissionRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/access/paper-permissions', guard, async (req) => s.paperPermissions.overview(requirePrincipal(req)));

  app.get('/access/users/:id/paper-permissions', guard, async (req) => ({
    grants: await s.paperPermissions.forUser(requirePrincipal(req), parse(idParam, req.params).id),
  }));

  app.put('/access/users/:id/paper-permissions', guard, async (req, reply) => {
    const outcome = await s.paperPermissions.replace(requirePrincipal(req), parse(idParam, req.params).id, parse(grantList, req.body).grants);
    return reply.status('privilegeChangeRequestId' in outcome ? 202 : 200).send(outcome);
  });

  app.get('/me/paper-permissions', guard, async (req) => ({ grants: await s.paperPermissions.mine(requirePrincipal(req)) }));
}
