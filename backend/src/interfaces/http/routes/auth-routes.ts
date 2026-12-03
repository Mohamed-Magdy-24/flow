import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { notFound } from '../../../shared/errors.js';

const loginBody = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(256) });
const refreshBody = z.object({ refreshToken: z.string().min(20).max(200) });
const patchMeBody = z.object({ locale: z.enum(['en', 'ar']) });

export function authRoutes(app: FastifyInstance, s: Services): void {
  const guard = authenticate(s);
  const loginLimit = { config: { rateLimit: { max: s.config.loginRateLimitPerMinute, timeWindow: '1 minute' } } };

  app.post('/auth/login', loginLimit, async (req) => {
    const body = parse(loginBody, req.body);
    return s.auth.login(body.email, body.password);
  });

  app.post('/auth/refresh', loginLimit, async (req) => s.auth.refresh(parse(refreshBody, req.body).refreshToken));

  app.post('/auth/logout', async (req, reply) => {
    await s.auth.logout(parse(refreshBody, req.body).refreshToken);
    return reply.status(204).send();
  });

  app.get('/me', { preHandler: guard }, async (req) => {
    const profile = await s.users.loadProfile(s.pool, requirePrincipal(req).id);
    if (!profile) throw notFound('User not found');
    return profile;
  });

  app.patch('/me', { preHandler: guard }, async (req, reply) => {
    await s.users.updateLocale(s.pool, requirePrincipal(req).id, parse(patchMeBody, req.body).locale);
    return reply.status(204).send();
  });
}
