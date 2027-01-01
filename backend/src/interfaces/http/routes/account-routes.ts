import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { invalid, notFound } from '../../../shared/errors.js';
import { RATE_LIMIT_WINDOW } from '../../../shared/constants.js';

const idParam = z.object({ id: z.string().uuid() });
const patchMe = z
  .object({
    fullName: z.string().trim().min(2).max(120).optional(),
    locale: z.enum(['en', 'ar']).optional(),
    /** The look this account picked; the web app applies it and every page follows. */
    theme: z.enum(['light', 'dark', 'reference']).optional(),
    /** The accent worn with that appearance; it remaps only the accent roles. */
    accent: z.enum(['steel', 'cobalt', 'clay']).optional(),
    jobTitle: z.string().trim().max(80).nullable().optional(),
    phone: z.string().trim().max(30).nullable().optional(),
  })
  .strict();
/** Strict, and no account id anywhere: onboarding state is only ever your own. */
const onboardingBody = z.object({ completed: z.boolean() }).strict();
/** Strict, and no account id anywhere: guides are fetched and acknowledged only for yourself. */
const guideAckBody = z.object({ roleCodes: z.array(z.string().trim().min(1).max(60)).min(1).max(50) }).strict();
const accessBody = z
  .object({
    typeCodes: z.array(z.string().min(1).max(10)).max(50),
    siteIds: z.array(z.string().uuid()).max(50),
    roleCodes: z.array(z.string().min(1).max(60)).max(20).optional(),
    departmentId: z.string().uuid().nullable().optional(),
  })
  .strict();

const capabilitiesBody = z
  .object({
    overrides: z.array(z.object({
      key: z.string().min(1).max(60),
      effect: z.enum(['allow', 'deny']),
      siteId: z.string().uuid().optional(),
      departmentId: z.string().uuid().optional(),
      expiresAt: z.string().datetime().optional(),
    }).strict()).max(150),
  })
  .strict();
const statusBody = z.object({ status: z.enum(['active', 'disabled']) }).strict();
const readOnlyBody = z.object({ readOnly: z.boolean() }).strict();

export function accountRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.patch('/me', guard, async (req, reply) => {
    await s.accounts.updateProfile(requirePrincipal(req), parse(patchMe, req.body));
    return reply.status(204).send();
  });

  app.patch('/me/onboarding', guard, async (req) =>
    s.accounts.setOnboarding(requirePrincipal(req), parse(onboardingBody, req.body).completed),
  );

  app.get('/me/guides', guard, async (req) => s.accounts.guideState(requirePrincipal(req)));

  app.post('/me/guides/ack', guard, async (req) =>
    s.accounts.ackGuides(requirePrincipal(req), parse(guideAckBody, req.body).roleCodes),
  );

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
    const pending = await s.accounts.setCapabilityOverrides(requirePrincipal(req), parse(idParam, req.params).id, parse(capabilitiesBody, req.body).overrides);
    return pending ? reply.status(202).send(pending) : reply.status(204).send();
  });
  app.put('/access/users/:id', { preHandler: authenticateWith(s, 'admin.access') }, async (req, reply) => {
    // Paper rights travel on their own endpoint. Accepting them here and dropping them was a silent
    // failure: the screen would report success and the grants would stay empty.
    if (req.body && typeof req.body === 'object' && 'paperPermissions' in (req.body as {[key: string]: unknown})) {
      throw invalid('Paper rights are set on PUT /access/users/:id/paper-permissions', { paperPermissions: 'separate_endpoint' });
    }
    const pending = await s.accounts.setAccess(requirePrincipal(req), parse(idParam, req.params).id, parse(accessBody, req.body));
    return pending ? reply.status(202).send(pending) : reply.status(204).send();
  });
  app.patch('/access/users/:id/status', guard, async (req, reply) => {
    const pending = await s.accounts.setStatus(requirePrincipal(req), parse(idParam, req.params).id, parse(statusBody, req.body).status);
    return pending ? reply.status(202).send(pending) : reply.status(204).send();
  });
  app.put('/access/users/:id/read-only', { preHandler: authenticateWith(s, 'admin.userRoles') }, async (req, reply) => {
    const pending = await s.accounts.setReadOnly(requirePrincipal(req), parse(idParam, req.params).id, parse(readOnlyBody, req.body).readOnly);
    return pending ? reply.status(202).send(pending) : reply.status(204).send();
  });
  app.delete('/access/users/:id', { preHandler: authenticateWith(s, 'users.delete') }, async (req, reply) => {
    await s.accounts.deleteUser(requirePrincipal(req), parse(idParam, req.params).id);
    return reply.status(204).send();
  });
  app.post('/access/users/:id/password-reset', { ...guard, config: { rateLimit: { max: 10, timeWindow: RATE_LIMIT_WINDOW } } }, async (req) =>
    s.auth.adminResetPassword(requirePrincipal(req), parse(idParam, req.params).id),
  );
  app.post('/access/users/:id/totp-reset', { ...guard, config: { rateLimit: { max: 10, timeWindow: RATE_LIMIT_WINDOW } } }, async (req) =>
    s.auth.adminResetTwoFactor(requirePrincipal(req), parse(idParam, req.params).id),
  );
  app.delete('/access/users/:id/sessions', guard, async (req, reply) => {
    await s.auth.adminEndSessions(requirePrincipal(req), parse(idParam, req.params).id);
    return reply.status(204).send();
  });
  app.post('/announce', { ...guard, config: { rateLimit: { max: 10, timeWindow: RATE_LIMIT_WINDOW } } }, async (req) =>
    s.accounts.announce(requirePrincipal(req), parse(z.object({
      siteId: z.string().uuid().optional(),
      siteIds: z.array(z.string().uuid()).max(50).optional(),
      departmentIds: z.array(z.string().uuid()).max(200).optional(),
      title: z.string().trim().min(2).max(120),
      body: z.string().trim().min(2).max(2000),
    }).strict(), req.body)),
  );
  app.post('/delegations/request', guard, async (req) =>
    s.accounts.requestDelegation(requirePrincipal(req), parse(z.object({ delegateId: z.string().uuid().optional(), note: z.string().trim().min(2).max(1000) }).strict(), req.body)),
  );
  app.get('/me/audit', guard, async (req) => ({ items: await s.accounts.ownAudit(requirePrincipal(req), 100) }));
}
