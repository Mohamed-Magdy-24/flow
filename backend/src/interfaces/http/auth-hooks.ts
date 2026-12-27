import type { FastifyReply, FastifyRequest } from 'fastify';
import { forbidden, passwordChangeRequired, unauthorized } from '../../shared/errors.js';
import { hasSiteAccess, siteScope } from '../../domain/authorization.js';
import { enterTenant } from '../../infrastructure/db/tenant-context.js';
import { capabilityDecision, type CapabilityKey } from '../../domain/capabilities.js';
import type { Services } from './context.js';

export function authenticate(services: Services) {
  return async (req: FastifyRequest, _reply: FastifyReply): Promise<void> => {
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
    const { principal, tokenRevoked } = await services.users.loadAuthenticatedPrincipal(services.pool, claims.userId, claims.jti, new Date());
    if (tokenRevoked) throw unauthorized('Invalid or expired token');
    if (!principal) throw unauthorized('Account unavailable');
    // After an administrator's reset only the routes that let the account pick a new password (and read its profile) are open.
    if (principal.mustChangePassword && req.routeOptions.config?.allowWhilePasswordChangeRequired !== true) throw passwordChangeRequired();
    req.principal = principal;
    // Tenant resolver: sites from the principal's server-side reach, never client input.
    // The typed scope carries a denied factory as an exclusion, so RLS sees it too.
    const scope = siteScope(principal);
    enterTenant({
      userId: principal.id,
      siteIds: scope.kind === 'sites' ? scope.ids : 'all',
      ...(scope.kind === 'allExcept' ? { excludedSiteIds: scope.excludedIds } : {}),
      roles: principal.roles,
    });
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
  if (!req.principal || !hasSiteAccess(req.principal, value)) throw forbidden('No access to this location');
  return value;
}

/**
 * Authenticate, then require a capability before the route parses its body, so a caller without
 * the right gets 403 (never a 422 that leaks the body shape). The service still enforces it too.
 */
export function authenticateWith(services: Services, key: CapabilityKey) {
  const auth = authenticate(services);
  return async (req: FastifyRequest, reply: FastifyReply): Promise<void> => {
    await auth(req, reply);
    const decision = capabilityDecision(req.principal!, key);
    if (!decision.allowed) throw forbidden('You do not have permission for this action', decision.decidedBy?.code, decision.reason);
  };
}
