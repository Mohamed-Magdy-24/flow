import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate } from '../auth-hooks.js';
import { parse } from '../validation.js';

const idParam = z.object({ id: z.string().uuid() });
const printBody = z.object({ copy: z.enum(['soft', 'hard']) }).strict();

/** The printable page of a paper, and the record of every copy taken out of the system. */
export function printRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };

  app.get('/documents/:id/print-sheet', guard, async (req) => s.prints.sheet(requirePrincipal(req), parse(idParam, req.params).id));

  app.post('/documents/:id/prints', guard, async (req, reply) => {
    const body = parse(printBody, req.body);
    return reply.status(201).send(await s.prints.record(requirePrincipal(req), parse(idParam, req.params).id, body.copy));
  });

  app.get('/documents/:id/prints', guard, async (req) => ({
    items: await s.prints.history(requirePrincipal(req), parse(idParam, req.params).id),
  }));
}
