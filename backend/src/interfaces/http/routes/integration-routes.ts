import { WebhookReceiptStatus } from '../../../domain/webhook-receipt.js';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { ipRateLimitKey } from '../rate-limit-key.js';
import { runAsSystem } from '../../../shared/tenant-context.js';
import { REVOKE_REASONS, endpointInput, integrationInput, mappingInput, shareInput } from '../../../application/integration-service.js';
import { sourceInput, writeBackInput } from '../../../application/odata-source-service.js';

const id = z.object({ id: z.string().uuid() });
const twoIds = z.object({ id: z.string().uuid(), tokenId: z.string().uuid() });
const sourceParams = z.object({ id: z.string().uuid(), sourceId: z.string().uuid() });
const shareParams = z.object({ id: z.string().uuid(), shareId: z.string().uuid() });
const mappingParams = z.object({ id: z.string().uuid(), mappingId: z.string().uuid() });
const tokenBody = z.object({ label: z.string().trim().min(1).max(80) }).strict();
const webhookParams = z.object({ token: z.string().min(10).max(200) });
const revokeBody = z.object({ reason: z.enum(REVOKE_REASONS).optional() }).strict();
const callsQuery = z.object({
  direction: z.enum(['inbound', 'outbound']).optional(),
  state: z.enum(['pending', 'delivered', 'failed', 'dead']).optional(),
  integrationId: z.string().uuid().optional(),
  documentId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

/**
 * Integrations: the connections a person makes to the systems outside Flow, the public endpoint an
 * external system posts to, and the log of every use in both directions.
 *
 * A connection belongs to the person who made it. The routes that change one are the owner's; the
 * routes that only say a connection exists are for whoever can see it; and no route returns a secret to
 * anybody, an administrator included.
 */
export function integrationRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };
  // Named so the route-guard test sees the guard on every management route it covers.
  const guardManage = { preHandler: authenticateWith(s, 'admin.integrations') };

  // What this account can reach right now: its own connections and the ones shared with it.
  app.get('/integrations/usable', guard, async (req) => ({ items: await s.integrations.usable(requirePrincipal(req)) }));
  app.get('/integrations/summary', guard, async (req) => s.integrations.summaryFor(requirePrincipal(req)));
  app.get('/integrations', guard, async (req) => ({ items: await s.integrations.list(requirePrincipal(req)) }));
  // Creating is authenticated, not administrator-only: the service admits an
  // administrator (any connection) or a person linking their own external
  // account to a factory they reach (integrations.ownAccount).
  app.post('/integrations', guard, async (req, reply) => reply.status(201).send(await s.integrations.create(requirePrincipal(req), parse(integrationInput, req.body))));
  app.get('/integrations/:id', guard, async (req) => s.integrations.detail(requirePrincipal(req), parse(id, req.params).id));
  app.patch('/integrations/:id', guard, async (req, reply) => {
    await s.integrations.update(requirePrincipal(req), parse(id, req.params).id, parse(integrationInput.partial(), req.body));
    return reply.status(204).send();
  });
  app.post('/integrations/:id/endpoints', guard, async (req, reply) =>
    reply.status(201).send(await s.integrations.addEndpoint(requirePrincipal(req), parse(id, req.params).id, parse(endpointInput, req.body))),
  );
  app.post('/integrations/:id/tokens', guard, async (req, reply) =>
    reply.status(201).send(await s.integrations.issueToken(requirePrincipal(req), parse(id, req.params).id, parse(tokenBody, req.body).label)),
  );
  app.delete('/integrations/:id/tokens/:tokenId', guard, async (req, reply) => {
    const p = parse(twoIds, req.params);
    await s.integrations.revokeToken(requirePrincipal(req), p.id, p.tokenId);
    return reply.status(204).send();
  });
  app.post('/integrations/:id/mappings', guard, async (req, reply) =>
    reply.status(201).send(await s.integrations.addMapping(requirePrincipal(req), parse(id, req.params).id, parse(mappingInput, req.body))),
  );
  app.delete('/integrations/:id/mappings/:mappingId', guard, async (req, reply) => {
    const p = parse(mappingParams, req.params);
    await s.integrations.deleteMapping(requirePrincipal(req), p.id, p.mappingId);
    return reply.status(204).send();
  });


  // A pull source: an external system Flow reads from (OData v4 today), described as data like every other
  // integration. The pull turns each record into a paper through the integration's mapping; the write-back
  // sends one value the other way and records the real answer, including a refusal.
  app.get('/integrations/:id/sources', guard, async (req) => ({ items: await s.odataSources.list(requirePrincipal(req), parse(id, req.params).id) }));
  app.post('/integrations/:id/sources', guard, async (req, reply) =>
    reply.status(201).send(await s.odataSources.add(requirePrincipal(req), parse(id, req.params).id, parse(sourceInput, req.body))),
  );
  app.post('/integrations/:id/sources/:sourceId/test', guard, async (req) => {
    const p = parse(sourceParams, req.params);
    return s.odataSources.test(requirePrincipal(req), p.id, p.sourceId);
  });
  // A pull raises papers under the owner's credentials, so it is owner-only
  // under the own-account right, like adding/testing/writing back. A share
  // on a company connection grants browsing the archive, never pulling.
  app.post('/integrations/:id/sources/:sourceId/pull', guard, async (req, reply) => {
    const p = parse(sourceParams, req.params);
    return reply.status(201).send(await s.odataSources.pull(requirePrincipal(req), p.id, p.sourceId));
  });
  app.post('/integrations/:id/sources/:sourceId/write-back', guard, async (req, reply) => {
    const p = parse(sourceParams, req.params);
    return reply.status(201).send(await s.odataSources.writeBack(requirePrincipal(req), p.id, p.sourceId, parse(writeBackInput, req.body)));
  });

  // Health: the owner's own probe. It uses the owner's sealed secret on the server and returns the
  // outcome, never the secret.
  app.post('/integrations/:id/test', guard, async (req) => s.integrations.test(requirePrincipal(req), parse(id, req.params).id));

  // Sharing: named people, a role, or a factory. The owner shares and the owner takes it back.
  app.get('/integrations/:id/shares', guard, async (req) => ({ items: await s.integrations.shares(requirePrincipal(req), parse(id, req.params).id) }));
  app.post('/integrations/:id/shares', guard, async (req, reply) =>
    reply.status(201).send(await s.integrations.share(requirePrincipal(req), parse(id, req.params).id, parse(shareInput, req.body))),
  );
  app.delete('/integrations/:id/shares/:shareId', guard, async (req, reply) => {
    const p = parse(shareParams, req.params);
    const result = await s.integrations.revokeShare(requirePrincipal(req), p.id, p.shareId);
    return reply.status(200).send(result);
  });

  // Stopping a connection: its owner, or an administrator cutting off a compromised account.
  app.post('/integrations/:id/revoke', guard, async (req) => {
    const body = parse(revokeBody, req.body ?? {});
    return s.integrations.revoke(requirePrincipal(req), parse(id, req.params).id, body.reason);
  });

  /**
   * One pass of the push queue now, for the person watching: papers that reached a status a rule names are
   * written to the system of record and their codes come back. The same pass runs on the server's own clock.
   */
  app.post('/integrations/push/run', guardManage, async (req) => {
    const p = requirePrincipal(req);
    // The same system sweep the timer runs, triggered by an administrator:
    // it reads other owners' source secrets through the definer accessor,
    // which answers only under the system context (migration 121). The
    // guard above is who may trigger it; the sweep itself is system work.
    const { queued, pass } = await runAsSystem(async () => ({
      queued: await s.paperPush.queueDue(),
      pass: await s.paperPush.dispatchDue(),
    }));
    return { queuedForPush: queued, ...pass, by: p.id };
  });

  app.get('/integrations/calls', guard, async (req) => ({ items: await s.integrations.calls(requirePrincipal(req), parse(callsQuery, req.query)) }));
  app.post('/integrations/calls/:id/replay', guard, async (req, reply) => {
    await s.integrations.replay(requirePrincipal(req), parse(id, req.params).id);
    return reply.status(204).send();
  });

  /**
   * The public endpoint. It carries no session: the token in the path is the credential, the payload's
   * idempotency field stops a repeated event from making a second paper, and the mapping decides what
   * the payload becomes.
   */
  app.post('/integrations/webhook/:token', { config: { rateLimit: { max: 120, timeWindow: '1 minute', keyGenerator: ipRateLimitKey } } }, async (req, reply) => {
    const { token } = parse(webhookParams, req.params);
    const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v.join(',') : String(v ?? '')]));
    // Named system caller: the token is the credential; there is no principal.
    const result = await runAsSystem(() => s.integrations.receiveWebhook(token, req.body, headers));
    return reply.status(result.status === WebhookReceiptStatus.Duplicate ? 200 : 202).send(result);
  });
}
