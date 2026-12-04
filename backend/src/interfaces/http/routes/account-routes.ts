import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { invalid, notFound } from '../../../shared/errors.js';

const idParam = z.object({ id: z.string().uuid() });
const patchMe = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    locale: z.enum(['en', 'ar']).optional(),
    jobTitle: z.string().trim().max(80).nullable().optional(),
    phone: z.string().trim().max(30).nullable().optional(),
  })
  .strict();
const accessBody = z
  .object({
    typeCodes: z.array(z.string().min(1).max(10)).max(50),
    siteIds: z.array(z.string().uuid()).max(50),
    roleCodes: z.array(z.string().min(1).max(60)).max(20).optional(),
    departmentId: z.string().uuid().nullable().optional(),
  })
  .strict();

const capabilitiesBody = z
  .object({ overrides: z.array(z.object({ key: z.string().min(1).max(60), effect: z.enum(['allow', 'deny']), siteId: z.string().uuid().optional() }).strict()).max(100) })
  .strict();

export function accountRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.patch('/me', guard, async (req, reply) => {
    await s.accounts.updateProfile(requirePrincipal(req), parse(patchMe, req.body));
    return reply.status(204).send();
  });

  app.post('/me/avatar', guard, async (req, reply) => {
    const file = await req.file({ limits: { fileSize: s.config.avatarMaxBytes + 1, files: 1 } });
    if (!file) throw invalid('A file is required');
    const buf = await file.toBuffer();
    await s.accounts.setAvatar(requirePrincipal(req), buf);
    return reply.status(204).send();
  });

  app.delete('/me/avatar', guard, async (req, reply) => {
    await s.accounts.removeAvatar(requirePrincipal(req));
    return reply.status(204).send();
  });

  app.get('/users/:id/avatar', guard, async (req, reply) => {
    const a = await s.accounts.avatar(requirePrincipal(req), parse(idParam, req.params).id);
    if (!a) throw notFound('No photo');
    reply.header('content-type', a.mime);
    reply.header('cache-control', 'private, max-age=60');
    reply.header('x-content-type-options', 'nosniff');
    return reply.send(a.data);
  });

  app.get('/directory', guard, async (req) => ({ items: await s.accounts.directory(requirePrincipal(req)) }));

  app.get('/access/options', guard, async (req) => s.accounts.accessOptions(requirePrincipal(req)));
  app.get('/access/users', guard, async (req) => ({ items: await s.accounts.listAccess(requirePrincipal(req)) }));
  app.get('/access/users/:id/capabilities', guard, async (req) => ({ overrides: await s.accounts.listCapabilityOverrides(requirePrincipal(req), parse(idParam, req.params).id) }));
  app.put('/access/users/:id/capabilities', { preHandler: authenticateWith(s, 'admin.userRoles') }, async (req, reply) => {
    await s.accounts.setCapabilityOverrides(requirePrincipal(req), parse(idParam, req.params).id, parse(capabilitiesBody, req.body).overrides);
    return reply.status(204).send();
  });
  app.put('/access/users/:id', { preHandler: authenticateWith(s, 'admin.access') }, async (req, reply) => {
    await s.accounts.setAccess(requirePrincipal(req), parse(idParam, req.params).id, parse(accessBody, req.body));
    return reply.status(204).send();
  });
}
