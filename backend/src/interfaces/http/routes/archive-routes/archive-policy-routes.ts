import type { FastifyInstance } from 'fastify';
import type { Services } from '../../context.js';
import { requirePrincipal } from '../../context.js';
import { parse } from '../../validation.js';
import { policyBody, idParam } from './archive-route-inputs.js';
import { registerArchiveItemRoutes } from './archive-item-and-navision-routes.js';

export function registerArchivePolicyRoutes(app: FastifyInstance, s: Services, __prev: Awaited<ReturnType<typeof registerArchiveItemRoutes>>) {
const { guard } = __prev;
app.put('/archive/policy', guard, async (req) => {
    const body = parse(policyBody, req.body);
    return s.archive.setPolicy(requirePrincipal(req), body.autoArchiveDays);
  });
app.post('/archive/documents/:id/file', guard, async (req, reply) => {
    const { id } = parse(idParam, req.params);
    const r = await s.archive.fileNow(requirePrincipal(req), id);
    return reply.status(r.filed ? 201 : 200).send({ itemId: r.itemId });
  });
return { ...__prev, guard };
}

export function archiveRoutes(app: FastifyInstance, s: Services): void {
const __s1 = registerArchiveItemRoutes(app, s);
const __s2 = registerArchivePolicyRoutes(app, s, __s1);
}
