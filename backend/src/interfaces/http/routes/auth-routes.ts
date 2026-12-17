import { randomBytes } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { AppError, forbidden, notFound, unauthorized } from '../../../shared/errors.js';
import { hasCsrfHeader, readCookie, refreshCookieClear, sessionCookies, REMEMBER_COOKIE, REFRESH_COOKIE } from '../refresh-cookie.js';
import type { TokenPair } from '../../../application/auth-service.js';
import { ACTION_ROLES } from '../../../domain/permissions.js';
import { RoleRepository } from '../../../infrastructure/repositories/role-repository.js';
import { FULL_9 } from '../../../domain/workflow.js';
import { ACTION_CAPABILITY, CAPABILITIES, can } from '../../../domain/capabilities.js';
import { RATE_LIMIT_WINDOW, SECONDS_PER_DAY } from '../../../shared/constants.js';
import { ipRateLimitKey } from '../rate-limit-key.js';

// A stand-in session for a sign-up whose email already has an account. It has the same shape as a real one
// (JWT-looking access token, refresh cookie), so the answer does not show which emails exist. It is never stored and
// is rejected by every endpoint that checks a session.
const decoyPair = (accessTtlSeconds: number): TokenPair => {
  const part = (bytes: number) => randomBytes(bytes).toString('base64url');
  return { accessToken: `${part(24)}.${part(72)}.${part(32)}`, refreshToken: part(32), expiresIn: accessTtlSeconds };
};

const loginBody = z.object({ email: z.string().email().max(254), password: z.string().min(1).max(256), rememberMe: z.boolean().optional() });
const registerBody = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    email: z.string().email().max(254),
    password: z.string().min(8).max(128),
    departmentId: z.string().uuid().optional(),
    jobTitle: z.string().trim().min(2).max(80),
    locale: z.enum(['en', 'ar']).optional(),
    roleCode: z.string().max(40).optional(),
    siteId: z.string().uuid().optional(),
    activationCode: z.string().trim().max(40).optional(),
    /** Sign-up is session-only unless the client asks for "remember me" explicitly. */
    rememberMe: z.boolean().optional(),
  })
  .strict();

/** Sign-in and sign-up take JSON only. A form posted from another site cannot reach them with this content type. */
const requireJson = (headers: Record<string, unknown>): void => {
  const type = typeof headers['content-type'] === 'string' ? headers['content-type'] : '';
  if (!/^application\/json(?:\s*;|$)/iu.test(type.trim())) throw new AppError('bad_request', 'Send the request as JSON');
};

export function authRoutes(app: FastifyInstance, s: Services): void {
  const guard = authenticate(s);
  // Credential routes count against the address even when a token is attached:
  // the limit slows guessing from one source, and a caller must not be able to
  // move that budget by presenting any valid token (see rate-limit-key.ts).
  const loginLimit = { config: { rateLimit: { max: s.config.loginRateLimitPerMinute, timeWindow: RATE_LIMIT_WINDOW, keyGenerator: ipRateLimitKey } } };
  const secure = s.config.cookieSecure;
  // The remember flag lives as long as the longest possible sign-in (absolute lifetime), so it cannot expire first.
  const rememberFlagSeconds = s.config.refreshAbsoluteTtlDays * SECONDS_PER_DAY;

  // rememberMe=false sets a session cookie, so the browser forgets the sign-in when it closes. Every sign-in
  // and sign-up passes its choice explicitly; the default for sign-up is off (session-only) unless the client opts in.
  // A session-only sign-in also clears a stale remember flag from an earlier "remember me" sign-in
  // on the same browser, or the next refresh would quietly make this session long-lived again.
  const sendSession = (reply: import('fastify').FastifyReply, pair: TokenPair, rememberMe: boolean) => {
    reply.header('Set-Cookie', sessionCookies(pair.refreshToken, rememberMe, { secure, refreshTtlSeconds: s.config.refreshTtlDays * SECONDS_PER_DAY, rememberFlagSeconds }));
    reply.header('Cache-Control', 'no-store');
    return { accessToken: pair.accessToken, expiresIn: pair.expiresIn };
  };

  app.post('/auth/login', loginLimit, async (req, reply) => {
    requireJson(req.headers);
    const body = parse(loginBody, req.body);
    const outcome = await s.auth.login(body.email, body.password, req.ip);
    // The password was right and a code is still owed. No cookie is set and no session exists
    // until the code arrives; the challenge token alone grants nothing.
    if (outcome.kind === 'two_factor') {
      reply.header('Cache-Control', 'no-store');
      return { twoFactorRequired: true, challengeToken: outcome.challengeToken, expiresIn: outcome.expiresIn };
    }
    return sendSession(reply, outcome.pair, body.rememberMe === true);
  });

  const twoFactorBody = z
    .object({
      challengeToken: z.string().min(16).max(256),
      // A TOTP code, or a recovery code in its grouped form.
      code: z.string().trim().min(6).max(32),
      rememberMe: z.boolean().optional(),
    })
    .strict();

  // The second half of sign-in, in the same rate-limit class as the password step.
  app.post('/auth/login/totp', loginLimit, async (req, reply) => {
    requireJson(req.headers);
    const body = parse(twoFactorBody, req.body);
    return sendSession(reply, await s.auth.verifyTwoFactor(body.challengeToken, body.code, req.ip), body.rememberMe === true);
  });

  app.post('/auth/register', loginLimit, async (req, reply) => {
    requireJson(req.headers);
    const body = parse(registerBody, req.body);
    const rememberMe = body.rememberMe === true;
    const { rememberMe: _choice, ...account } = body;
    const created = await s.accounts.register(account);
    if (!created) {
      // Same status, shape and cookie as a new account, but no real session: the owner of that email is told through the audit trail.
      await s.auth.burnPasswordCheck(body.password);
      return reply.status(201).send(sendSession(reply, decoyPair(s.config.jwtAccessTtlSeconds), rememberMe));
    }
    const outcome = await s.auth.login(body.email, body.password, req.ip);
    // A brand-new account has no second factor, so this is always a session.
    if (outcome.kind !== 'session') throw unauthorized('Invalid credentials');
    return reply.status(201).send(sendSession(reply, outcome.pair, rememberMe));
  });

  // Public: the registration form offers the departments a new account can join.
  // Not in the sign-in limit either: every sign-up screen opening on the same address (an office or an emulator)
  // shared that small budget and got 429, which the app shows as "could not reach the server". It keeps the global limit.
  app.get('/auth/registration-options', async () => s.accounts.registrationOptions());

  // Refresh is not in the login-class limit: the apps refresh on every expired access token, and sharing that
  // small per-address budget with sign-in and registration made ordinary use fail with 429. It keeps the global limit.
  app.post('/auth/refresh', async (req, reply) => {
    if (!hasCsrfHeader(req.headers)) throw forbidden('Missing request header');
    const token = readCookie(req.headers.cookie, REFRESH_COOKIE);
    if (!token) throw unauthorized('Invalid refresh token');
    return sendSession(reply, await s.auth.refresh(token), readCookie(req.headers.cookie, REMEMBER_COOKIE) === '1');
  });

  app.post('/auth/logout', async (req, reply) => {
    if (!hasCsrfHeader(req.headers)) throw forbidden('Missing request header');
    const token = readCookie(req.headers.cookie, REFRESH_COOKIE);
    if (token) await s.auth.logout(token);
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

  // Security: change the password, list signed-in sessions, end one or all other sessions.
  const changePasswordBody = z.object({ currentPassword: z.string().min(1).max(256), newPassword: z.string().min(8).max(128) }).strict();
  const sessionParams = z.object({ id: z.string().uuid() });

  // Rate limited like sign-in: the current password is checked here, and a stolen session must not be able to guess it.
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

  // Two-factor authentication. Every step that checks a password or a code sits in the sign-in
  // rate-limit class, and every answer that carries a secret or recovery codes is no-store.
  const totpPasswordBody = z.object({ password: z.string().min(1).max(256) }).strict();
  const totpCodeBody = z.object({ code: z.string().trim().min(6).max(32) }).strict();
  const totpPasswordCodeBody = z
    .object({ password: z.string().min(1).max(256), code: z.string().trim().min(6).max(32) })
    .strict();
  const guardedTotpLimit = { preHandler: guard, ...loginLimit, config: { ...loginLimit.config } };

  app.get('/me/totp', { preHandler: guard }, async (req) => s.auth.totpStatus(requirePrincipal(req).id));

  app.post('/me/totp/enroll', guardedTotpLimit, async (req, reply) => {
    const body = parse(totpPasswordBody, req.body);
    reply.header('Cache-Control', 'no-store');
    return s.auth.beginTotpEnrollment(requirePrincipal(req).id, body.password);
  });

  app.post('/me/totp/confirm', guardedTotpLimit, async (req, reply) => {
    const body = parse(totpCodeBody, req.body);
    reply.header('Cache-Control', 'no-store');
    return s.auth.confirmTotpEnrollment(requirePrincipal(req).id, body.code);
  });

  app.post('/me/totp/disable', guardedTotpLimit, async (req, reply) => {
    const body = parse(totpPasswordCodeBody, req.body);
    await s.auth.disableTotp(
      requirePrincipal(req).id,
      body.password,
      body.code,
      readCookie(req.headers.cookie, REFRESH_COOKIE) ?? null,
    );
    return reply.status(204).send();
  });

  app.post('/me/totp/recovery-codes', guardedTotpLimit, async (req, reply) => {
    const body = parse(totpPasswordCodeBody, req.body);
    reply.header('Cache-Control', 'no-store');
    return s.auth.regenerateRecoveryCodes(requirePrincipal(req).id, body.password, body.code);
  });
}
