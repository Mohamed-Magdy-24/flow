import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const id = z.object({ id: z.string().uuid() });
const createBody = z.object({
  code: z.string().regex(/^[A-Z0-9]{1,8}$/),
  nameEn: z.string().min(1).max(120),
  nameAr: z.string().min(1).max(120),
  address: z.string().max(300).optional(),
});
const updateBody = z
  .object({
    nameEn: z.string().min(1).max(120),
    nameAr: z.string().min(1).max(120),
    address: z.string().max(300),
    active: z.boolean(),
  })
  .partial()
  .strict();
const assignBody = z.object({ siteIds: z.array(z.string().uuid()).max(50) });

export function siteRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/sites', guard, async (req) => ({ items: await s.sites.list(requirePrincipal(req)) }));
  app.post('/sites', guard, async (req, reply) =>
    reply.status(201).send(await s.sites.create(requirePrincipal(req), parse(createBody, req.body))),
  );
  app.patch('/sites/:id', guard, async (req) =>
    s.sites.update(requirePrincipal(req), parse(id, req.params).id, parse(updateBody, req.body)),
  );
  app.get('/users', guard, async (req) => ({ items: await s.sites.listUsers(requirePrincipal(req)) }));
  app.put('/users/:id/sites', guard, async (req, reply) => {
    await s.sites.assignUserSites(requirePrincipal(req), parse(id, req.params).id, parse(assignBody, req.body).siteIds);
    return reply.status(204).send();
  });
}
