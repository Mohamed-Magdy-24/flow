import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { forbidden, notFound, unauthorized } from '../../../shared/errors.js';
import { hasCsrfHeader, readCookie, refreshCookieClear, refreshCookieSet, REFRESH_COOKIE } from '../refresh-cookie.js';
import type { TokenPair } from '../../../application/auth-service.js';
import { ACTION_ROLES } from '../../../domain/permissions.js';
import { ALL_ROLES } from '../../../domain/roles.js';
import { FULL_9 } from '../../../domain/workflow.js';

const loginBody = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(256) });
const patchMeBody = z.object({ locale: z.enum(['en', 'ar']) });

export function authRoutes(app: FastifyInstance, s: Services): void {
  const guard = authenticate(s);
  const loginLimit = { config: { rateLimit: { max: s.config.loginRateLimitPerMinute, timeWindow: '1 minute' } } };
  const secure = s.config.cookieSecure;

  const sendSession = (reply: import('fastify').FastifyReply, pair: TokenPair) => {
    reply.header('Set-Cookie', refreshCookieSet(pair.refreshToken, s.config.refreshTtlDays * 86400, secure));
    reply.header('Cache-Control', 'no-store');
    return { accessToken: pair.accessToken, expiresIn: pair.expiresIn };
  };

  app.post('/auth/login', loginLimit, async (req, reply) => {
    const body = parse(loginBody, req.body);
    return sendSession(reply, await s.auth.login(body.email, body.password, req.ip));
  });

  app.post('/auth/refresh', loginLimit, async (req, reply) => {
    if (!hasCsrfHeader(req.headers)) throw forbidden('Missing request header');
    const token = readCookie(req.headers.cookie, REFRESH_COOKIE);
    if (!token) throw unauthorized('Invalid refresh token');
    return sendSession(reply, await s.auth.refresh(token));
  });

  app.post('/auth/logout', async (req, reply) => {
    if (!hasCsrfHeader(req.headers)) throw forbidden('Missing request header');
    const token = readCookie(req.headers.cookie, REFRESH_COOKIE);
    if (token) await s.auth.logout(token);
    reply.header('Set-Cookie', refreshCookieClear(secure));
    return reply.status(204).send();
  });

  app.get('/me', { preHandler: guard }, async (req) => {
    const profile = await s.users.loadProfile(s.pool, requirePrincipal(req).id);
    if (!profile) throw notFound('User not found');
    // The web app reads the role-to-action map so button visibility follows the same rules as the server.
    return {
      ...profile,
      actions: ACTION_ROLES,
      catalog: { roles: ALL_ROLES, stageRoles: FULL_9.steps.map((s) => s.roleCode) },
    };
  });

  app.patch('/me', { preHandler: guard }, async (req, reply) => {
    await s.users.updateLocale(s.pool, requirePrincipal(req).id, parse(patchMeBody, req.body).locale);
    return reply.status(204).send();
  });
}
