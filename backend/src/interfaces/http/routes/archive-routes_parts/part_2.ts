import type { FastifyInstance } from 'fastify';
import type { Services } from '../../context.js';
import { requirePrincipal } from '../../context.js';
import { parse } from '../../validation.js';
import { policyBody, idParam } from './part_0.js';
import { __archiveRoutes_part1 } from './part_1.js';

export function __archiveRoutes_part2(app: FastifyInstance, s: Services, __prev: Awaited<ReturnType<typeof __archiveRoutes_part1>>) {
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
const __s1 = __archiveRoutes_part1(app, s);
const __s2 = __archiveRoutes_part2(app, s, __s1);
}
