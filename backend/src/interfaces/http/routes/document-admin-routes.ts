import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { createTypeInput, typeInput } from '../../../application/document-admin-service.js';

const idParam = z.object({ id: z.string().uuid() });

export function documentAdminRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };
  app.get('/admin/document-types', guard, async (req) => ({ items: await s.documentAdmin.list(requirePrincipal(req)) }));
  app.post('/admin/document-types', { preHandler: authenticateWith(s, 'admin.documentTypes') }, async (req, reply) =>
    reply.status(201).send(await s.documentAdmin.create(requirePrincipal(req), parse(createTypeInput, req.body))),
  );
  app.put('/admin/document-types/:id', { preHandler: authenticateWith(s, 'admin.documentTypes') }, async (req) =>
    s.documentAdmin.update(requirePrincipal(req), parse(idParam, req.params).id, parse(typeInput, req.body)),
  );
}
