import { createHash } from 'node:crypto';

/**
 * HTTP idempotency keys: a client that creates a paper sends one key per
 * intended creation, so a double-submit or a retry after a lost response is
 * recognised as the same request instead of raising a second draft.
 *
 * The key is scoped to the account that sent it and bound to a hash of the
 * exact request. The same key with the same request replays the stored
 * response; the same key with a different request is a client bug and is
 * refused, because replaying would hand back a paper the caller did not ask
 * for and creating would break the promise the key makes.
 */

/** How long a stored response may be replayed. After this the key may be reused as new. */
export const IDEMPOTENCY_RETENTION_HOURS = 24;

/** Printable ASCII with no spaces: what a header value can carry without ambiguity, 1-255 chars. */
const KEY_PATTERN = /^[!-~]{1,255}$/;

export function isValidIdempotencyKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

/**
 * JSON with object keys sorted at every depth, so two encodings of the same
 * request hash alike however the client ordered its fields. Arrays keep
 * their order: order is part of what was sent.
 */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  const entries = Object.entries(value as {[key: string]: unknown})
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
}

/**
 * True when a database error is the claim table's primary key refusing a
 * second claim for the same account and key -- the losing side of a
 * concurrent double-submit, whose work has already rolled back.
 */
export function isIdempotencyClaimConflict(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) return false;
  const e = err as { code?: string; constraint?: string };
  return e.code === '23505' && e.constraint === 'http_idempotency_keys_pkey';
}

/** Binds a key to one request: the operation and the exact body it carried. */
export function idempotencyRequestHash(method: string, path: string, body: unknown): string {
  return createHash('sha256').update(`${method} ${path}\n${canonicalJson(body)}`, 'utf8').digest('hex');
}
