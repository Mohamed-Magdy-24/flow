import type { FastifyReply, FastifyRequest } from 'fastify';
import { forbidden, forbiddenBecause, passwordChangeRequired, unauthorized } from '../../shared/errors.js';
import { hasSiteAccess, siteScope } from '../../domain/authorization.js';
import { runAsSystem, runWithTenant, type TenantContext } from '../../shared/tenant-context.js';
import { capabilityDecision, type CapabilityKey } from '../../domain/capabilities.js';
import type { Services } from './context.js';

/** Resolves the principal and the tenant context the handler must run under. */
async function resolvePrincipal(services: Services, req: FastifyRequest): Promise<TenantContext> {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) throw unauthorized();
  let claims: { userId: string; jti: string };
  try {
    claims = await services.tokens.verifyAccess(header.slice(7));
  } catch {
    throw unauthorized('Invalid or expired token');
  }
  // A token ended by sign-out, a session end or a password change is refused even before its
  // expiry. The revocation check rides the principal read (one query, not two sequential ones
  // on every authenticated request); the refusal and its message are unchanged.
  // Identity resolution is a named system caller: no tenant context exists
  // until the principal (and its site reach) is loaded, and the RLS
  // context-required policies fail closed without one (migration 118).
  const { principal, tokenRevoked } = await runAsSystem(() =>
    services.users.loadAuthenticatedPrincipal(services.pool, claims.userId, claims.jti, new Date()));
  if (tokenRevoked) throw unauthorized('Invalid or expired token');
  if (!principal) throw unauthorized('Account unavailable');
  // After an administrator's reset only the routes that let the account pick a new password (and read its profile) are open.
  if (principal.mustChangePassword && req.routeOptions.config?.allowWhilePasswordChangeRequired !== true) throw passwordChangeRequired();
  req.principal = principal;
  // Tenant resolver: sites from the principal's server-side reach, never client input.
  // The typed scope carries a denied factory as an exclusion, so RLS sees it too.
  const scope = siteScope(principal);
  return {
    userId: principal.id,
    siteIds: scope.kind === 'sites' ? scope.ids : 'all',
    ...(scope.kind === 'allExcept' ? { excludedSiteIds: scope.excludedIds } : {}),
    roles: principal.roles,
  };
}

/**
 * Callback-style preHandler on purpose: the handler must run inside
 * runWithTenant so every query it makes (transaction or bare pool.query)
 * pins this principal's RLS context. AsyncLocalStorage.enterWith from an
 * async hook does not reach the handler -- Fastify invokes it from an
 * async context created before the hook ran -- so the context silently
 * never applied and RLS saw an empty, fail-closed scope.
 */
export function authenticate(services: Services) {
  return (req: FastifyRequest, _reply: FastifyReply, done: (err?: Error) => void): void => {
    resolvePrincipal(services, req).then(
      (ctx) => runWithTenant(ctx, () => done()),
      (err: Error) => done(err),
    );
  };
}

declare module 'fastify' {
  interface FastifyContextConfig {
    /** Route config flag: the few routes an account may use before it changes a temporary password. */
    allowWhilePasswordChangeRequired?: boolean;
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Reads X-Active-Site (spec 10): a site id the caller may access, or ALL, or absent. */
export function activeSite(req: FastifyRequest): string | undefined {
  const raw = req.headers['x-active-site'];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || value === 'ALL') return undefined;
  if (!UUID.test(value)) throw forbidden('Invalid active location');
  if (!req.principal || !hasSiteAccess(req.principal, value)) throw forbiddenBecause('no_location_access', 'No access to this location');
  return value;
}

/**
 * Authenticate, then require a capability before the route parses its body, so a caller without
 * the right gets 403 (never a 422 that leaks the body shape). The service still enforces it too.
 */
export function authenticateWith(services: Services, key: CapabilityKey) {
  return (req: FastifyRequest, _reply: FastifyReply, done: (err?: Error) => void): void => {
    resolvePrincipal(services, req).then(
      (ctx) => {
        const decision = capabilityDecision(req.principal!, key);
        if (!decision.allowed) {
          done(forbidden('You do not have permission for this action', decision.decidedBy?.code, decision.reason));
          return;
        }
        runWithTenant(ctx, () => done());
      },
      (err: Error) => done(err),
    );
  };
}
