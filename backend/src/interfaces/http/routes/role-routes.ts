import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';

/** The role catalogue (migration 091): list, create and edit roles as data. */
const flags = {
  nameEn: z.string().trim().min(1).max(120),
  nameAr: z.string().trim().min(1).max(120),
  allSites: z.boolean(),
  siteWideView: z.boolean(),
  topApprover: z.boolean(),
  adminGrantOnly: z.boolean(),
  signupOffered: z.boolean(),
  claimScope: z.enum(['none', 'global', 'factory', 'department']),
  capabilities: z.array(z.string().min(1).max(60)).max(200),
};
const createBody = z.object({ code: z.string().trim().min(2).max(60), ...flags }).strict();
const updateBody = z.object({ ...flags, active: z.boolean() }).strict();
const codeParam = z.object({ code: z.string().min(1).max(60) });

export function roleRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticateWith(s, 'admin.userRoles') };

  app.get('/roles', guard, async (req) => ({ items: await s.roles.list(requirePrincipal(req)) }));
  // Maker-checker: an expansion waits for a checker (202, nothing applied yet).
  app.post('/roles', guard, async (req, reply) => {
    const outcome = await s.roles.create(requirePrincipal(req), parse(createBody, req.body));
    return reply.status('privilegeChangeRequestId' in outcome ? 202 : 201).send(outcome);
  });
  app.put('/roles/:code', guard, async (req, reply) => {
    const outcome = await s.roles.update(requirePrincipal(req), parse(codeParam, req.params).code, parse(updateBody, req.body));
    return reply.status('privilegeChangeRequestId' in outcome ? 202 : 200).send(outcome);
  });
}
