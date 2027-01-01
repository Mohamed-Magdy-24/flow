import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const params = z.object({ id: z.string().uuid(), documentId: z.string().uuid() });

/**
 * His section 14, his decision: "run it through a cycle once" on a paper received in a chat makes a new
 * paper of the same type on the same cycle and sends it to walk. The received paper is never reopened.
 */
export function chatPaperRunRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.post('/dm/conversations/:id/papers/:documentId/rerun', guard, async (req, reply) => {
    const { id, documentId } = parse(params, req.params);
    return reply.status(201).send(await s.paperRun.rerun(requirePrincipal(req), id, documentId));
  });
}
