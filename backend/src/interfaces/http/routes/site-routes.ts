import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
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
const createUserBody = z
  .object({
    email: z.string().email().max(254),
    fullName: z.string().min(2).max(200),
    password: z.string().min(8).max(128),
    roleCodes: z.array(z.string().min(1).max(60)).max(20),
    departmentId: z.string().uuid().optional(),
    siteIds: z.array(z.string().uuid()).max(50).optional(),
  })
  .strict();
const departmentBody = z
  .object({
    siteId: z.string().uuid(),
    nameEn: z.string().trim().min(1).max(120),
    nameAr: z.string().trim().min(1).max(120),
    managerUserId: z.string().uuid().nullable().optional(),
  })
  .strict();
const departmentUpdateBody = z
  .object({
    siteId: z.string().uuid(),
    nameEn: z.string().trim().min(1).max(120),
    nameAr: z.string().trim().min(1).max(120),
    managerUserId: z.string().uuid().nullable(),
  })
  .partial()
  .strict();
const rolesBody = z.object({ roleCodes: z.array(z.string().min(1).max(60)).min(1).max(20) });

export function siteRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/sites', guard, async (req) => ({ items: await s.sites.list(requirePrincipal(req)) }));
  app.post('/sites', { preHandler: authenticateWith(s, 'admin.factories') }, async (req, reply) =>
    reply.status(201).send(await s.sites.create(requirePrincipal(req), parse(createBody, req.body))),
  );
  app.patch('/sites/:id', { preHandler: authenticateWith(s, 'admin.factories') }, async (req) =>
    s.sites.update(requirePrincipal(req), parse(id, req.params).id, parse(updateBody, req.body)),
  );
  app.get('/users', guard, async (req) => ({ items: await s.sites.listUsers(requirePrincipal(req), (req.query as {[key: string]: unknown}).includeDisabled === '1') }));
  // Maker-checker: a new account waits bare and disabled for a checker (202).
  app.post('/users', { preHandler: authenticateWith(s, 'admin.userRoles') }, async (req, reply) =>
    reply.status(202).send(await s.sites.createUser(requirePrincipal(req), parse(createUserBody, req.body))));
  app.put('/users/:id/roles', { preHandler: authenticateWith(s, 'admin.userRoles') }, async (req, reply) => {
    const pending = await s.sites.assignUserRoles(requirePrincipal(req), parse(id, req.params).id, parse(rolesBody, req.body).roleCodes);
    return pending ? reply.status(202).send(pending) : reply.status(204).send();
  });
  app.get('/departments', guard, async (req) => ({ items: await s.sites.listDepartments(requirePrincipal(req)) }));
  app.post('/departments', { preHandler: authenticateWith(s, 'admin.userRoles') }, async (req, reply) =>
    reply.status(201).send(await s.sites.createDepartment(requirePrincipal(req), parse(departmentBody, req.body))),
  );
  app.patch('/departments/:id', { preHandler: authenticateWith(s, 'admin.userRoles') }, async (req, reply) => {
    await s.sites.updateDepartment(requirePrincipal(req), parse(id, req.params).id, parse(departmentUpdateBody, req.body));
    return reply.status(204).send();
  });
  app.put('/users/:id/sites', { preHandler: authenticateWith(s, 'admin.access') }, async (req, reply) => {
    const pending = await s.sites.assignUserSites(requirePrincipal(req), parse(id, req.params).id, parse(assignBody, req.body).siteIds);
    return pending ? reply.status(202).send(pending) : reply.status(204).send();
  });
}
