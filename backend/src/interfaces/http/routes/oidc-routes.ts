import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { parse } from '../validation.js';
import { readCookie, sessionCookies } from '../refresh-cookie.js';
import { RATE_LIMIT_WINDOW, SECONDS_PER_DAY, API_PREFIX } from '../../../shared/constants.js';
import { ipRateLimitKey } from '../rate-limit-key.js';
import { runAsSystem } from '../../../shared/tenant-context.js';
import { requireJson } from './auth-routes/auth-route-inputs.js';
import type { LoginOutcome } from '../../../application/auth-service/password-and-recovery.js';
import { OidcStatus } from '../../../application/oidc/oidc-types.js';

/**
 * Single sign-on routes (#58). All unauthenticated, all run as system
 * like the password sign-in, and all refuse while the operator has not
 * enabled a provider — the sign-in screens ask /status first and show
 * no button at all when it answers disabled.
 *
 * Web: start sets the binding secret as an HttpOnly SameSite=Lax cookie
 * (Lax, not Strict, or the browser would not send it back on the
 * provider's cross-site redirect), the callback checks it, sets the
 * usual session cookies and redirects into the app. A two-step account
 * is redirected to the sign-in screen with the challenge in the URL
 * fragment, which browsers never send to a server or a log.
 * Mobile: start hands the binding secret to the app, the provider
 * returns to this same callback in the phone's browser, and the app
 * claims the finished sign-in with the secret. The callback page for
 * mobile only says to go back to the app; it carries no token.
 */
const BINDING_COOKIE = 'flow_oidc_bind';
const BINDING_PATH = `${API_PREFIX}/auth/oidc`;

const startBody = z.object({
  client: z.enum(['web', 'mobile']),
  rememberMe: z.boolean().optional(),
}).strict();
const claimBody = z.object({ bindingSecret: z.string().min(16).max(256) }).strict();
const callbackQuery = z.object({
  code: z.string().min(1).max(4096).optional(),
  state: z.string().min(16).max(256),
  error: z.string().max(128).optional(),
}).passthrough();

export function oidcRoutes(app: FastifyInstance, s: Services): void {
  const secure = s.config.cookieSecure;
  const webBase = s.config.webUrl.replace(/\/+$/, '');
  const loginLimit = {
    config: {
      rateLimit: { max: s.config.loginRateLimitPerMinute, timeWindow: RATE_LIMIT_WINDOW, keyGenerator: ipRateLimitKey },
    },
  };
  // The app polls the claim while the person is at the provider; the
  // secret it presents is 256-bit, so a poll-friendly limit is safe.
  const claimLimit = {
    config: { rateLimit: { max: 90, timeWindow: RATE_LIMIT_WINDOW, keyGenerator: ipRateLimitKey } },
  };
  const bindingCookie = (value: string, maxAge: number) => [
    `${BINDING_COOKIE}=${value}`,
    `Path=${BINDING_PATH}`,
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
    ...(secure ? ['Secure'] : []),
  ].join('; ');
  const clearBinding = bindingCookie('', 0);
  const sessionCookieLines = (outcome: Extract<LoginOutcome, { kind: 'session' }>, rememberMe: boolean) =>
    sessionCookies(outcome.pair.refreshToken, rememberMe, {
      secure,
      refreshTtlSeconds: s.config.refreshTtlDays * SECONDS_PER_DAY,
      rememberFlagSeconds: s.config.refreshAbsoluteTtlDays * SECONDS_PER_DAY,
    });
  const mobilePage = (reply: FastifyReply, ok: boolean) => reply
    .header('Cache-Control', 'no-store')
    .header('Set-Cookie', clearBinding)
    .type('text/html; charset=utf-8')
    .send(`<!doctype html><html lang="en"><head><meta charset="utf-8">`
      + `<meta name="viewport" content="width=device-width, initial-scale=1"><title>Flow</title></head>`
      + `<body><p>${ok
        ? 'Sign-in finished. You can go back to the Flow app.'
        : 'Sign-in did not finish. Go back to the Flow app and try again.'}</p>`
      + `<p dir="rtl" lang="ar">${ok
        ? 'انتهى تسجيل الدخول. يمكنك العودة إلى تطبيق Flow.'
        : 'لم يكتمل تسجيل الدخول. عُد إلى تطبيق Flow وحاول مرة أخرى.'}</p>`
      + `</body></html>`);

  app.get('/auth/oidc/status', async (_req, reply) => {
    reply.header('Cache-Control', 'no-store');
    return s.oidc.status();
  });

  app.post('/auth/oidc/start', loginLimit, async (req, reply) => {
    requireJson(req.headers);
    const body = parse(startBody, req.body);
    const started = await runAsSystem(() => s.oidc.start(body.client, body.rememberMe === true));
    reply.header('Cache-Control', 'no-store');
    if (body.client === 'web') {
      // The binding secret never reaches script: cookie only.
      reply.header('Set-Cookie', bindingCookie(started.bindingSecret, started.expiresIn));
      return { authorizationUrl: started.authorizationUrl, expiresIn: started.expiresIn };
    }
    return {
      authorizationUrl: started.authorizationUrl,
      bindingSecret: started.bindingSecret,
      expiresIn: started.expiresIn,
    };
  });

  app.get('/auth/oidc/callback', loginLimit, async (req, reply) => {
    const query = parse(callbackQuery, req.query);
    const bindingSecret = readCookie(req.headers.cookie, BINDING_COOKIE) ?? null;
    reply.header('Cache-Control', 'no-store');
    try {
      if (query.error || !query.code) {
        const clientKind = await runAsSystem(() => s.oidc.abandon(query.state));
        if (clientKind === 'mobile') return mobilePage(reply, false);
        return reply.header('Set-Cookie', clearBinding).redirect(`${webBase}/login?oidc=error`);
      }
      const result = await runAsSystem(() => s.oidc.callback({
        code: query.code!,
        state: query.state,
        bindingSecret,
      }));
      if ('failed' in result) {
        if (result.clientKind === 'mobile') return mobilePage(reply, false);
        return reply.header('Set-Cookie', clearBinding).redirect(`${webBase}/login?oidc=error`);
      }
      if (result.clientKind === 'mobile') return mobilePage(reply, true);
      if (result.outcome.kind === 'two_factor') {
        const fragment = new URLSearchParams({
          oidcChallenge: result.outcome.challengeToken,
          expiresIn: String(result.outcome.expiresIn),
        });
        return reply.header('Set-Cookie', clearBinding)
          .redirect(`${webBase}/login#${fragment.toString()}`);
      }
      return reply
        .header('Set-Cookie', [...sessionCookieLines(result.outcome, result.rememberMe), clearBinding])
        .redirect(`${webBase}/`);
    } catch {
      // One generic landing for every refusal: the reason stays in the
      // audit log, not in a URL the provider or a shoulder can read.
      if (bindingSecret) {
        return reply.header('Set-Cookie', clearBinding).redirect(`${webBase}/login?oidc=error`);
      }
      return mobilePage(reply, false);
    }
  });

  app.post('/auth/oidc/claim', claimLimit, async (req, reply) => {
    requireJson(req.headers);
    const body = parse(claimBody, req.body);
    const result = await runAsSystem(() => s.oidc.claim(body.bindingSecret));
    reply.header('Cache-Control', 'no-store');
    if (result.status !== OidcStatus.Ready) return { status: result.status };
    if (result.outcome.kind === 'two_factor') {
      return {
        status: OidcStatus.Ready,
        twoFactorRequired: true,
        challengeToken: result.outcome.challengeToken,
        expiresIn: result.outcome.expiresIn,
      };
    }
    reply.header('Set-Cookie', sessionCookieLines(result.outcome, result.rememberMe));
    return {
      status: OidcStatus.Ready,
      accessToken: result.outcome.pair.accessToken,
      expiresIn: result.outcome.pair.expiresIn,
    };
  });
}
