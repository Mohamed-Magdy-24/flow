import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Services } from '../context.js';
import { requirePrincipal } from '../context.js';
import { authenticate, authenticateWith } from '../auth-hooks.js';
import { parse } from '../validation.js';
import { endpointInput, integrationInput, mappingInput } from '../../../application/integration-service.js';

const id = z.object({ id: z.string().uuid() });
const twoIds = z.object({ id: z.string().uuid(), tokenId: z.string().uuid() });
const tokenBody = z.object({ label: z.string().trim().min(1).max(80) }).strict();
const webhookParams = z.object({ token: z.string().min(10).max(200) });
const callsQuery = z.object({
  direction: z.enum(['inbound', 'outbound']).optional(),
  state: z.enum(['pending', 'delivered', 'failed', 'dead']).optional(),
  integrationId: z.string().uuid().optional(),
  documentId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
});

/**
 * Integrations: the configuration surface for anything outside Flow, the public endpoint an external
 * system posts to, and the log of every call in both directions.
 */
export function integrationRoutes(app: FastifyInstance, s: Services): void {
  const guard = { preHandler: authenticate(s) };
  // Named so the route-guard test sees the guard on every management route it covers.
  const guardManage = { preHandler: authenticateWith(s, 'admin.integrations') };

  app.get('/integrations', guard, async (req) => ({ items: await s.integrations.list(requirePrincipal(req)) }));
  app.post('/integrations', guardManage, async (req, reply) => reply.status(201).send(await s.integrations.create(requirePrincipal(req), parse(integrationInput, req.body))));
  app.get('/integrations/:id', guard, async (req) => s.integrations.detail(requirePrincipal(req), parse(id, req.params).id));
  app.patch('/integrations/:id', guardManage, async (req, reply) => {
    await s.integrations.update(requirePrincipal(req), parse(id, req.params).id, parse(integrationInput.partial(), req.body));
    return reply.status(204).send();
  });
  app.post('/integrations/:id/endpoints', guardManage, async (req, reply) =>
    reply.status(201).send(await s.integrations.addEndpoint(requirePrincipal(req), parse(id, req.params).id, parse(endpointInput, req.body))),
  );
  app.post('/integrations/:id/tokens', guardManage, async (req, reply) =>
    reply.status(201).send(await s.integrations.issueToken(requirePrincipal(req), parse(id, req.params).id, parse(tokenBody, req.body).label)),
  );
  app.delete('/integrations/:id/tokens/:tokenId', guardManage, async (req, reply) => {
    const p = parse(twoIds, req.params);
    await s.integrations.revokeToken(requirePrincipal(req), p.id, p.tokenId);
    return reply.status(204).send();
  });
  app.post('/integrations/:id/mappings', guardManage, async (req, reply) =>
    reply.status(201).send(await s.integrations.addMapping(requirePrincipal(req), parse(id, req.params).id, parse(mappingInput, req.body))),
  );

  app.get('/integrations/calls', guard, async (req) => ({ items: await s.integrations.calls(requirePrincipal(req), parse(callsQuery, req.query)) }));
  app.post('/integrations/calls/:id/replay', guardManage, async (req, reply) => {
    await s.integrations.replay(requirePrincipal(req), parse(id, req.params).id);
    return reply.status(204).send();
  });

  /**
   * The public endpoint. It carries no session: the token in the path is the credential, the payload's
   * idempotency field stops a repeated event from making a second paper, and the mapping decides what
   * the payload becomes.
   */
  app.post('/integrations/webhook/:token', { config: { rateLimit: { max: 120, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { token } = parse(webhookParams, req.params);
    const headers = Object.fromEntries(Object.entries(req.headers).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v.join(',') : String(v ?? '')]));
    const result = await s.integrations.receiveWebhook(token, req.body, headers);
    return reply.status(result.status === 'duplicate' ? 200 : 202).send(result);
  });
}
