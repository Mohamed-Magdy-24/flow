import { WebhookReceiptStatus } from '../../../domain/webhook-receipt.js';
import type { FastifyInstance } from 'fastify';
import { runAsSystem } from '../../../shared/tenant-context.js';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { ipRateLimitKey } from '../rate-limit-key.js';
import { definitionInput, tokenLabelInput, workflowInput } from '../../../application/automation-service.js';

const id = z.object({ id: z.string().uuid() });
const twoIds = z.object({ id: z.string().uuid(), tokenId: z.string().uuid() });
const webhookParams = z.object({ token: z.string().min(10).max(200) });
const publishBody = z.object({ versionId: z.string().uuid().optional() }).strict();
const runsQuery = z.object({
  workflowId: z.string().uuid().optional(),
  status: z.enum(['queued', 'running', 'waiting', 'succeeded', 'failed', 'cancelled']).optional(),
  documentId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});
const deliveriesQuery = z.object({ limit: z.coerce.number().int().min(1).max(200).optional() });

/**
 * Automations: the workflows a person builds on a canvas, their versions and tokens, the runs with
 * their step-by-step log, and the public endpoint a workflow can listen on.
 */
export function automationRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };
  // Named so the route-guard test sees the capability guard on every management route it covers.
  const guardManage = { preHandler: authenticateWith(s, 'admin.automations') };

  app.get('/automation/overview', guardManage, async (req) => s.automation.overview(requirePrincipal(req)));
  app.get('/automation/workflows', guardManage, async (req) => ({ items: await s.automation.list(requirePrincipal(req)) }));
  app.post('/automation/workflows', guardManage, async (req, reply) =>
    reply.status(201).send(await s.automation.create(requirePrincipal(req), parse(workflowInput, req.body))),
  );
  app.get('/automation/workflows/:id', guardManage, async (req) => s.automation.detail(requirePrincipal(req), parse(id, req.params).id));
  app.patch('/automation/workflows/:id', guardManage, async (req, reply) => {
    await s.automation.update(requirePrincipal(req), parse(id, req.params).id, parse(workflowInput.partial(), req.body));
    return reply.status(204).send();
  });
  app.delete('/automation/workflows/:id', guardManage, async (req, reply) => {
    await s.automation.archive(requirePrincipal(req), parse(id, req.params).id);
    return reply.status(204).send();
  });
  app.put('/automation/workflows/:id/definition', guardManage, async (req) =>
    s.automation.saveDefinition(requirePrincipal(req), parse(id, req.params).id, parse(definitionInput, req.body).definition),
  );
  app.post('/automation/workflows/:id/publish', guardManage, async (req) =>
    s.automation.publish(requirePrincipal(req), parse(id, req.params).id, parse(publishBody, req.body ?? {}).versionId),
  );
  app.post('/automation/workflows/:id/pause', guardManage, async (req, reply) => {
    await s.automation.pause(requirePrincipal(req), parse(id, req.params).id);
    return reply.status(204).send();
  });
  app.post('/automation/workflows/:id/resume', guardManage, async (req, reply) => {
    await s.automation.resume(requirePrincipal(req), parse(id, req.params).id);
    return reply.status(204).send();
  });
  app.get('/automation/workflows/:id/deliveries', guardManage, async (req) =>
    ({ items: await s.automation.deliveries(requirePrincipal(req), parse(id, req.params).id, parse(deliveriesQuery, req.query).limit) }),
  );
  app.post('/automation/workflows/:id/tokens', guardManage, async (req, reply) =>
    reply.status(201).send(await s.automation.issueToken(requirePrincipal(req), parse(id, req.params).id, parse(tokenLabelInput, req.body).label)),
  );
  app.delete('/automation/workflows/:id/tokens/:tokenId', guardManage, async (req, reply) => {
    const p = parse(twoIds, req.params);
    await s.automation.revokeToken(requirePrincipal(req), p.id, p.tokenId);
    return reply.status(204).send();
  });

  app.get('/automation/runs', guardManage, async (req) => ({ items: await s.automation.runs(requirePrincipal(req), parse(runsQuery, req.query)) }));
  // One run as the paper's own reader sees it: under automation.read and the paper's own visibility,
  // never admin.automations, so a creator can read why their paper's automation stopped without also
  // being able to cancel or replay anyone's run.
  app.get('/automation/runs/:id/paper', guard, async (req) => s.automation.runForPaper(requirePrincipal(req), parse(id, req.params).id));
  app.get('/automation/runs/:id', guardManage, async (req) => s.automation.runDetail(requirePrincipal(req), parse(id, req.params).id));
  app.post('/automation/runs/:id/cancel', guardManage, async (req, reply) => {
    await s.automationEngine.cancel(requirePrincipal(req), parse(id, req.params).id);
    return reply.status(204).send();
  });
  app.post('/automation/steps/:id/replay', guardManage, async (req, reply) => {
    await s.automationEngine.replay(requirePrincipal(req), parse(id, req.params).id);
    return reply.status(204).send();
  });

  /**
   * The public endpoint. The token in the path is the credential, the payload's idempotency key stops
   * the same event being acted on twice, the body is capped, and one token is limited per minute. A
   * refused call answers with the same reason codes as the rest of the API.
   */
  app.post(
    '/automation/webhook/:token',
    {
      bodyLimit: Math.min(s.config.automation.webhookMaxBytes * 2, 1_048_576),
      config: { rateLimit: { max: s.config.automation.webhookPerMinute, timeWindow: '1 minute', keyGenerator: ipRateLimitKey } },
    },
    async (req, reply) => {
      const { token } = parse(webhookParams, req.params);
      const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v.join(',') : String(v ?? '')]));
      const bytes = Number(headers['content-length'] ?? 0) || Buffer.byteLength(JSON.stringify(req.body ?? {}));
      // Named system caller: the token is the credential; there is no principal.
      const result = await runAsSystem(() => s.automation.receiveWebhook(token, req.body, headers, bytes));
      return reply.status(result.status === WebhookReceiptStatus.Duplicate ? 200 : 202).send(result);
    },
  );

  void guard;
}
