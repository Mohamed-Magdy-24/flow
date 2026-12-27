import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const noteBody = z.object({ note: z.string().trim().min(1).max(500).optional() }).strict();
const listQuery = z
  .object({
    status: z.enum(['pending', 'approved', 'rejected', 'cancelled', 'conflict']).optional(),
    kind: z
      .enum(['rules', 'role', 'capability', 'account-access', 'paper-permissions', 'access-request', 'config-import'])
      .optional(),
    mine: z.enum(['true', 'false']).optional(),
  })
  .strict();

/**
 * The checker inbox: privilege changes waiting for a second pair of eyes.
 * Proposals are made by the surfaces that own the change (rules, access
 * requests); this surface only lists and decides them.
 */
export function privilegeChangeRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/privilege-changes', guard, async (req) => {
    const q = parse(listQuery, req.query ?? {});
    return s.privilegeChanges.list(requirePrincipal(req), {
      status: q.status,
      kind: q.kind,
      mine: q.mine === 'true',
    });
  });

  app.get('/privilege-changes/:id', guard, async (req) =>
    s.privilegeChanges.get(requirePrincipal(req), parse(idParam, req.params).id),
  );

  app.post('/privilege-changes/:id/approve', guard, async (req) =>
    s.privilegeChanges.approve(requirePrincipal(req), parse(idParam, req.params).id, parse(noteBody, req.body ?? {}).note),
  );

  app.post('/privilege-changes/:id/reject', guard, async (req) =>
    s.privilegeChanges.reject(requirePrincipal(req), parse(idParam, req.params).id, parse(noteBody, req.body ?? {}).note),
  );

  app.post('/privilege-changes/:id/cancel', guard, async (req) =>
    s.privilegeChanges.cancel(requirePrincipal(req), parse(idParam, req.params).id),
  );
}
