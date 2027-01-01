import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError } from '../../shared/errors.js';

const PG_FOREIGN_KEY = '23503';
const PG_UNIQUE = '23505';
const PG_CHECK = '23514';
/** SQLSTATE class 22: the database refused a value (bad text encoding, out of range, malformed id). */
const PG_DATA_EXCEPTION_CLASS = '22';

/**
 * A refusal the database itself raised, said in words a person can act on.
 *
 * A unique or foreign-key violation used to leave the handler as "Already exists" or "Reference or
 * value is not valid": it named neither the field nor the cause. Postgres tells us the constraint
 * and the key it refused, so the answer names the field and says which of the two things went
 * wrong - a value somebody else already uses, or a reference that points at nothing.
 */
export function describeDatabaseError(err: { code?: string; constraint?: string; detail?: string }): { status: number; code: string; message: string; fields?: {[key: string]: string} } | null {
  const code = err.code ?? '';
  const column = /Key \(([a-z0-9_]+)\)/.exec(err.detail ?? '')?.[1]
    ?? /^[a-z0-9_]+?_(.+)_(key|pkey|fkey|idx|check|chk)$/.exec(err.constraint ?? '')?.[1]
    ?? null;
  const words = column ? column.replace(/_/g, ' ') : 'value';
  if (code === PG_UNIQUE) {
    return { status: 409, code: 'conflict', message: `That ${words} is already used by another record.`, ...(column ? { fields: { [column]: 'duplicate' } } : {}) };
  }
  if (code === PG_FOREIGN_KEY) {
    return { status: 422, code: 'validation_failed', message: `That ${words} does not exist, so this cannot be saved.`, ...(column ? { fields: { [column]: 'unknown_reference' } } : {}) };
  }
  if (code === PG_CHECK) {
    return { status: 422, code: 'validation_failed', message: `That ${words} is not allowed here.` };
  }
  if (typeof code === 'string' && code.startsWith(PG_DATA_EXCEPTION_CLASS) && code.length === 5) {
    return { status: 422, code: 'validation_failed', message: `That ${words} cannot be read as the value this field needs.` };
  }
  return null;
}

export function registerErrorHandler(app: FastifyInstance): void {
  app.setNotFoundHandler((_req, reply) => {
    void reply.status(404).send({ error: { code: 'not_found', message: 'Route not found' } });
  });

  app.setErrorHandler((err: FastifyError | AppError | (Error & { code?: string }), req, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.httpStatus).send({ error: { code: err.code, message: err.message, fields: err.fields, ...(err.rule ? { rule: err.rule } : {}), ...(err.ruleReason ? { ruleReason: err.ruleReason } : {}) } });
    }
    const described = describeDatabaseError(err as { code?: string; constraint?: string; detail?: string });
    if (described) {
      return reply.status(described.status).send({ error: { code: described.code, message: described.message, ...(described.fields ? { fields: described.fields } : {}) } });
    }
    const status = (err as FastifyError).statusCode;
    if (status && status >= 400 && status < 500) {
      return reply.status(status).send({ error: { code: status === 429 ? 'rate_limited' : 'bad_request', message: err.message } });
    }
    req.log.error({ err }, 'unhandled error');
    return reply.status(500).send({ error: { code: 'internal', message: 'Internal error' } });
  });
}
