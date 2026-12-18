import type { FastifyRequest } from 'fastify';

/**
 * What a rate limit counts against.
 *
 * Authenticated traffic counts against the account, not the address: a
 * factory behind one NAT egress shares one address, so an address budget is
 * a whole-site budget that a few dozen active people exhaust between them.
 * Each account gets its own budget wherever it connects from, and one
 * account's burst cannot starve its colleagues.
 *
 * The limiter runs before the authentication hook, so the principal is not
 * loaded yet. The access token is verified here -- signature, issuer,
 * audience and expiry, through the same TokenService the auth hook uses --
 * because keying on an unverified subject would let anyone spend another
 * account's budget by writing its id into a forged token. Verification is
 * local cryptography with no database read; the auth hook still loads the
 * principal and checks revocation exactly as before. A token that fails
 * verification (forged, expired, malformed) counts against the address, and
 * the auth hook refuses it as it always did.
 *
 * Unauthenticated traffic keeps the address key. The credential routes
 * (sign-in, sign-up, second factor) and the token webhooks pin the address
 * key explicitly through ipRateLimitKey: their limit exists to slow guessing
 * from one source, and letting a caller move that budget by attaching any
 * valid token would weaken it.
 */

export type AccessTokenVerifier = (token: string) => Promise<{ userId: string }>;

/** The address key: unauthenticated traffic, and the pinned credential/webhook limits. */
export function ipRateLimitKey(req: FastifyRequest): string {
  return `ip:${req.ip}`;
}

export async function rateLimitKey(req: FastifyRequest, verifyAccess: AccessTokenVerifier): Promise<string> {
  // If a future hook order loads the principal first, it is already verified.
  if (req.principal) return `user:${req.principal.id}`;
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return ipRateLimitKey(req);
  try {
    const claims = await verifyAccess(header.slice(7));
    return `user:${claims.userId}`;
  } catch {
    return ipRateLimitKey(req);
  }
}
