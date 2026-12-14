import type { FastifyError, FastifyInstance } from 'fastify';
import { AppError } from '../../shared/errors.js';

const PG_FOREIGN_KEY = '23503';
const PG_UNIQUE = '23505';
const PG_CHECK = '23514';
/** SQLSTATE class 22: the database refused a value (bad text encoding, out of range, malformed id). */
const PG_DATA_EXCEPTION_CLASS = '22';

export function registerErrorHandler(app: FastifyInstance): void {
  app.setNotFoundHandler((_req, reply) => {
    void reply.status(404).send({ error: { code: 'not_found', message: 'Route not found' } });
  });

  app.setErrorHandler((err: FastifyError | AppError | (Error & { code?: string }), req, reply) => {
    if (err instanceof AppError) {
      return reply.status(err.httpStatus).send({ error: { code: err.code, message: err.message, fields: err.fields, ...(err.rule ? { rule: err.rule } : {}), ...(err.ruleReason ? { ruleReason: err.ruleReason } : {}) } });
    }
    const code = (err as { code?: string }).code;
    if (code === PG_FOREIGN_KEY || code === PG_CHECK) {
      return reply.status(422).send({ error: { code: 'validation_failed', message: 'Reference or value is not valid' } });
    }
    if (typeof code === 'string' && code.startsWith(PG_DATA_EXCEPTION_CLASS) && code.length === 5) {
      return reply.status(422).send({ error: { code: 'validation_failed', message: 'Value is not valid' } });
    }
    if (code === PG_UNIQUE) {
      return reply.status(409).send({ error: { code: 'conflict', message: 'Already exists' } });
    }
    const status = (err as FastifyError).statusCode;
    if (status && status >= 400 && status < 500) {
      return reply.status(status).send({ error: { code: status === 429 ? 'rate_limited' : 'bad_request', message: err.message } });
    }
    req.log.error({ err }, 'unhandled error');
    return reply.status(500).send({ error: { code: 'internal', message: 'Internal error' } });
  });
}
