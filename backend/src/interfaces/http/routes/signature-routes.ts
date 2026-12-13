import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { RATE_LIMIT_WINDOW } from '../../../shared/constants.js';

/** The account's own signature, drawn in the browser or uploaded, as base64 image data. */
const signatureBody = z.object({ mime: z.enum(['image/png', 'image/jpeg']), data: z.string().min(1).max(1_000_000) }).strict();

/**
 * A manager's signature: theirs alone. They set it once here, and every approval they give carries
 * it, stamped with their name and Flow ID. There is no route that reads another account's signature.
 */
export function signatureRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/me/signature', guard, async (req, reply) => {
    const mine = await s.signatures.mine(requirePrincipal(req));
    reply.header('content-type', mine.mime);
    reply.header('cache-control', 'private, no-store');
    reply.header('x-content-type-options', 'nosniff');
    return reply.send(mine.bytes);
  });

  app.put('/me/signature', { ...guard, config: { rateLimit: { max: 20, timeWindow: RATE_LIMIT_WINDOW } } }, async (req, reply) => {
    await s.signatures.set(requirePrincipal(req), parse(signatureBody, req.body));
    return reply.status(204).send();
  });

  app.delete('/me/signature', guard, async (req, reply) => {
    await s.signatures.remove(requirePrincipal(req));
    return reply.status(204).send();
  });
}
