import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { conditionSchema } from '../../../domain/rules/condition.js';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { PrivilegeOutcomeStatus } from '../../../application/privilege-outcome.js';

const idParam = z.object({ id: z.string().uuid() });
const userParam = z.object({ userId: z.string().uuid() });
const documentParam = z.object({ documentId: z.string().uuid() });

const subject = z
  .object({
    kind: z.enum(['person', 'role', 'department', 'factory', 'everyone']),
    userId: z.string().uuid().nullish(),
    roleCode: z.string().min(2).max(40).nullish(),
    siteId: z.string().uuid().nullish(),
    departmentId: z.string().uuid().nullish(),
  })
  .strict();

const resource = z
  .object({
    kind: z.enum(['global', 'factory', 'ownFactories', 'department', 'ownDepartment', 'documentType', 'step', 'paper', 'field', 'report', 'screen', 'route']),
    siteId: z.string().uuid().nullish(),
    departmentId: z.string().uuid().nullish(),
    documentTypeId: z.string().uuid().nullish(),
    stepId: z.string().uuid().nullish(),
    paperId: z.string().uuid().nullish(),
    name: z.string().min(1).max(80).nullish(),
    counterpartSiteId: z.string().uuid().nullish(),
  })
  .strict();

const ruleBody = z
  .object({
    subject,
    action: z.string().min(1).max(60),
    resource,
    condition: conditionSchema.nullish(),
    effect: z.enum(['allow', 'deny']),
    hardDeny: z.boolean().optional(),
    priority: z.number().int().min(-1000).max(1000).optional(),
    expiresAt: z.string().datetime().nullish(),
    note: z.string().max(400).nullish(),
  })
  .strict();

const whyQuery = z.object({
  userId: z.string().uuid(),
  documentId: z.string().uuid().optional(),
  action: z.string().min(1).max(60).optional(),
});

/** The rules screen: the rules, their change log, the why panel, and who can do what. */
export function rulesRoutes(app: FastifyInstance, s: Services): void {
  const guardRead = { preHandler: authenticateWith(s, 'access.rules.view') };
  const guardWrite = { preHandler: authenticateWith(s, 'access.rules.manage') };

  app.get('/rules', guardRead, async (req) => s.rules.list(requirePrincipal(req)));

  // Maker-checker: an expansion waits for a checker (202, nothing applied yet);
  // a restrictive change applies at once (201/204 as before).
  app.post('/rules', guardWrite, async (req, reply) => {
    const outcome = await s.rules.create(requirePrincipal(req), parse(ruleBody, req.body));
    return reply.status(outcome.status === PrivilegeOutcomeStatus.Pending ? 202 : 201).send(outcome);
  });

  app.patch('/rules/:id', guardWrite, async (req, reply) => {
    const outcome = await s.rules.update(requirePrincipal(req), parse(idParam, req.params).id, parse(ruleBody, req.body));
    return outcome.status === PrivilegeOutcomeStatus.Pending ? reply.status(202).send(outcome) : reply.status(204).send();
  });

  app.delete('/rules/:id', guardWrite, async (req, reply) => {
    const outcome = await s.rules.remove(requirePrincipal(req), parse(idParam, req.params).id);
    return outcome.status === PrivilegeOutcomeStatus.Pending ? reply.status(202).send(outcome) : reply.status(204).send();
  });

  app.get('/rules/stages', guardRead, async (req) => ({ items: await s.rules.stages(requirePrincipal(req)) }));

  app.get('/rules/history', guardRead, async (req) => ({
    entries: await s.rules.history(requirePrincipal(req), (req.query as { code?: string }).code),
  }));

  app.get('/rules/why', guardRead, async (req) => s.rules.why(requirePrincipal(req), parse(whyQuery, req.query ?? {})));

  app.get('/rules/who/person/:userId', guardRead, async (req) => s.rules.whoFor(requirePrincipal(req), parse(userParam, req.params).userId));

  app.get('/rules/who/paper/:documentId', guardRead, async (req) => s.rules.whoOnPaper(requirePrincipal(req), parse(documentParam, req.params).documentId));
}
