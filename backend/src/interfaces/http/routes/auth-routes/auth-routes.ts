import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../../context.js';
import { requirePrincipal } from '../../context.js';
import { authenticate } from '../../auth-hooks.js';
import { parse } from '../../validation.js';
import { forbidden, notFound, unauthorized } from '../../../../shared/errors.js';
import { hasCsrfHeader, readCookie, refreshCookieClear, sessionCookies, REMEMBER_COOKIE, REFRESH_COOKIE } from '../../refresh-cookie.js';
import type { TokenPair } from '../../../../application/auth-service.js';
import { ACTION_ROLES } from '../../../../domain/permissions.js';
import { RoleRepository } from '../../../../infrastructure/repositories/role-repository.js';
import { FULL_9 } from '../../../../domain/workflow.js';
import { ACTION_CAPABILITY, CAPABILITIES, can } from '../../../../domain/capabilities.js';
import { RATE_LIMIT_WINDOW, SECONDS_PER_DAY } from '../../../../shared/constants.js';
import { ipRateLimitKey } from '../../rate-limit-key.js';
import { runAsSystem } from '../../../../shared/tenant-context.js';
import { requireJson, loginBody, registerBody, decoyPair } from './auth-route-inputs.js';

export function registerAuthRoutes(app: FastifyInstance, s: Services) {
const guard = authenticate(s);
const loginLimit = { config: { rateLimit: { max: s.config.loginRateLimitPerMinute, timeWindow: RATE_LIMIT_WINDOW, keyGenerator: ipRateLimitKey } } };
const secure = s.config.cookieSecure;
const rememberFlagSeconds = s.config.refreshAbsoluteTtlDays * SECONDS_PER_DAY;
const sendSession = (reply: import('fastify').FastifyReply, pair: TokenPair, rememberMe: boolean) => {
    reply.header('Set-Cookie', sessionCookies(pair.refreshToken, rememberMe, { secure, refreshTtlSeconds: s.config.refreshTtlDays * SECONDS_PER_DAY, rememberFlagSeconds }));
    reply.header('Cache-Control', 'no-store');
    return { accessToken: pair.accessToken, expiresIn: pair.expiresIn };
  };
// Unauthenticated auth routes are named system callers: no principal exists yet,
// and a no-context transaction is fail-closed (see tenant-context.ts).
app.post('/auth/login', loginLimit, async (req, reply) => {
    requireJson(req.headers);
    const body = parse(loginBody, req.body);
    const outcome = await runAsSystem(() => s.auth.login(body.email, body.password, req.ip));
    // The password was right and the PIN is still owed. No cookie is set and no session exists
    // until the PIN arrives; the challenge token alone grants nothing.
    if (outcome.kind === 'pin') {
      reply.header('Cache-Control', 'no-store');
      return { pinRequired: true, challengeToken: outcome.challengeToken, expiresIn: outcome.expiresIn };
    }
    return sendSession(reply, outcome.pair, body.rememberMe === true);
  });
const pinStepBody = z
    .object({
      challengeToken: z.string().min(16).max(256),
      pin: z.string().trim().min(1).max(32),
      rememberMe: z.boolean().optional(),
    })
    .strict();
app.post('/auth/login/pin', loginLimit, async (req, reply) => {
    requireJson(req.headers);
    const body = parse(pinStepBody, req.body);
    return sendSession(reply, await runAsSystem(() => s.auth.verifyPin(body.challengeToken, body.pin, req.ip)), body.rememberMe === true);
  });
app.post('/auth/register', loginLimit, async (req, reply) => {
    requireJson(req.headers);
    const body = parse(registerBody, req.body);
    const rememberMe = body.rememberMe === true;
    const { rememberMe: _choice, ...account } = body;
    const created = await runAsSystem(() => s.accounts.register(account));
    if (!created) {
      // Same status, shape and cookie as a new account, but no real session: the owner of that email is told through the audit trail.
      await runAsSystem(() => s.auth.burnPasswordCheck(body.password));
      return reply.status(201).send(sendSession(reply, decoyPair(s.config.jwtAccessTtlSeconds), rememberMe));
    }
    const outcome = await runAsSystem(() => s.auth.login(body.email, body.password, req.ip));
    // A brand-new account has no second factor, so this is always a session.
    if (outcome.kind !== 'session') throw unauthorized('Invalid credentials');
    return reply.status(201).send(sendSession(reply, outcome.pair, rememberMe));
  });
app.get('/auth/registration-options', async () => runAsSystem(() => s.accounts.registrationOptions()));
app.post('/auth/refresh', async (req, reply) => {
    if (!hasCsrfHeader(req.headers)) throw forbidden('Missing request header');
    const token = readCookie(req.headers.cookie, REFRESH_COOKIE);
    if (!token) throw unauthorized('Invalid refresh token');
    return sendSession(reply, await runAsSystem(() => s.auth.refresh(token)), readCookie(req.headers.cookie, REMEMBER_COOKIE) === '1');
  });
app.post('/auth/logout', async (req, reply) => {
    if (!hasCsrfHeader(req.headers)) throw forbidden('Missing request header');
    const token = readCookie(req.headers.cookie, REFRESH_COOKIE);
    if (token) await runAsSystem(() => s.auth.logout(token));
    reply.header('Set-Cookie', refreshCookieClear(secure));
    return reply.status(204).send();
  });
app.get('/me', { preHandler: guard, config: { allowWhilePasswordChangeRequired: true } }, async (req) => {
    const profile = await s.users.loadProfile(s.pool, requirePrincipal(req).id);
    if (!profile) throw notFound('User not found');
    // The web app reads the role-to-action map so button visibility follows the same rules as the server.
    const principal = requirePrincipal(req);
    // Only the actions this account's own roles can perform, and the capability list only for people who manage it.
    const mine = new Set<string>(principal.roles);
    const actions = Object.fromEntries(Object.entries(ACTION_ROLES).map(([a, roles]) => [a, (roles as readonly string[]).filter((r) => mine.has(r))]));
    return {
      ...profile,
      // The web app shows the password form first while this is true.
      mustChangePassword: principal.mustChangePassword === true,
      actions,
      // What this account may do after per-user overrides, keyed by the same action names the UI asks about.
      effective: { ...Object.fromEntries(Object.entries(ACTION_CAPABILITY).map(([a, k]) => [a, can(principal, k)])), ...Object.fromEntries(CAPABILITIES.filter((c) => c.enforced).map((c) => [c.key, can(principal, c.key)])) },
      catalog: await (async () => {
        const catalogue = await new RoleRepository().listActive(s.pool);
        return {
          roles: catalogue.map((r) => r.code),
          roleDetails: catalogue.map((r) => ({
            code: r.code, nameEn: r.nameEn, nameAr: r.nameAr, isSystem: r.isSystem,
            allSites: r.allSites, siteWideView: r.siteWideView, topApprover: r.topApprover,
            adminGrantOnly: r.adminGrantOnly, signupOffered: r.signupOffered, claimScope: r.claimScope,
          })),
          stageRoles: FULL_9.steps.map((s) => s.roleCode),
          capabilities: can(principal, 'admin.userRoles') ? CAPABILITIES : [],
        };
      })(),
      // Whether this account may connect an account of its own, and how many connections it can use:
      // the menus and screens stay away when both are empty, and an invitation appears when the first is true.
      integrations: await s.integrations.summaryFor(principal),
    };
  });
const changePasswordBody = z.object({ currentPassword: z.string().min(1).max(256), newPassword: z.string().min(8).max(128) }).strict();
const sessionParams = z.object({ id: z.string().uuid() });
app.post('/me/password', { preHandler: guard, ...loginLimit, config: { ...loginLimit.config, allowWhilePasswordChangeRequired: true } }, async (req, reply) => {
    const body = parse(changePasswordBody, req.body);
    // A password change keeps the sign-in's lifetime choice instead of turning into a long session.
    return sendSession(reply, await s.auth.changePassword(requirePrincipal(req).id, body.currentPassword, body.newPassword), readCookie(req.headers.cookie, REMEMBER_COOKIE) === '1');
  });
app.get('/me/sessions', { preHandler: guard }, async (req) => {
    const items = await s.auth.listSessions(requirePrincipal(req).id, readCookie(req.headers.cookie, REFRESH_COOKIE) ?? null);
    return { items };
  });
app.delete('/me/sessions/:id', { preHandler: guard }, async (req, reply) => {
    const { id } = parse(sessionParams, req.params);
    await s.auth.endSession(requirePrincipal(req).id, id);
    return reply.status(204).send();
  });
app.post('/me/sessions/revoke-others', { preHandler: guard }, async (req, reply) => {
    await s.auth.endOtherSessions(requirePrincipal(req).id, readCookie(req.headers.cookie, REFRESH_COOKIE) ?? null);
    return reply.status(204).send();
  });
const singleSessionBody = z.object({ enabled: z.boolean() }).strict();
app.get('/me/single-session', { preHandler: guard }, async (req) => s.auth.singleSession(requirePrincipal(req).id));
app.put('/me/single-session', { preHandler: guard }, async (req) =>
  s.auth.setSingleSession(requirePrincipal(req).id, parse(singleSessionBody, req.body).enabled, readCookie(req.headers.cookie, REFRESH_COOKIE) ?? null));
const pinSetBody = z.object({ password: z.string().min(1).max(256), pin: z.string().trim().min(1).max(32) }).strict();
const pinChangeBody = z.object({ currentPin: z.string().trim().min(1).max(32), pin: z.string().trim().min(1).max(32) }).strict();
app.get('/me/pin', { preHandler: guard }, async (req) => s.auth.pinStatus(requirePrincipal(req).id));
app.post('/me/pin', { preHandler: guard, ...loginLimit, config: { ...loginLimit.config } }, async (req, reply) => {
    const body = parse(pinSetBody, req.body);
    reply.header('Cache-Control', 'no-store');
    return s.auth.setPin(requirePrincipal(req).id, body.password, body.pin);
  });
app.put('/me/pin', { preHandler: guard, ...loginLimit, config: { ...loginLimit.config } }, async (req, reply) => {
    const body = parse(pinChangeBody, req.body);
    reply.header('Cache-Control', 'no-store');
    return s.auth.changePin(requirePrincipal(req).id, body.currentPin, body.pin);
  });
return { guard, loginLimit, secure, rememberFlagSeconds, sendSession, pinStepBody, changePasswordBody, sessionParams };
}

export function authRoutes(app: FastifyInstance, s: Services): void {
const __s1 = registerAuthRoutes(app, s);
}
