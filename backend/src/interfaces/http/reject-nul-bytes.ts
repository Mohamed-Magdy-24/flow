import type { FastifyInstance } from 'fastify';
import { invalid } from '../../shared/errors.js';

const NUL = '\u0000';

function hasNul(value: unknown, depth = 0): boolean {
  if (typeof value === 'string') return value.includes(NUL);
  if (depth > 20 || value === null || typeof value !== 'object') return false;
  const entries = Array.isArray(value) ? value : Object.entries(value).flat();
  return entries.some((v) => hasNul(v, depth + 1));
}

/** PostgreSQL cannot store a NUL character in text. Refuse it up front with a validation error instead of a database failure. */
export function rejectNulBytes(app: FastifyInstance): void {
  app.addHook('preValidation', async (req) => {
    if (hasNul(req.query) || hasNul(req.body) || hasNul(req.params)) throw invalid('The request carries a character that cannot be stored. Remove it and try again.', { _: 'nul_character' });
  });
}
