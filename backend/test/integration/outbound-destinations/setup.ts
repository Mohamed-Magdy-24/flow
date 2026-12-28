import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

/**
 * The SSRF destination registry end to end: saving a source or endpoint
 * registers a pending destination and makes zero outbound calls until an
 * integration administrator approves the exact scheme/host/port/base path;
 * revoking stops calls again; queued dispatch is held, not burned.
 */

export const ctx = {
  h: undefined as unknown as Harness,
  hits: 0,
  base: '',
  integrationId: '',
  sourceId: '',
  destinationId: '',
};
let server: Server;
export const tokens: Record<string, string> = {};

beforeAll(async () => {
  server = createServer((_req, res) => {
    ctx.hits += 1;
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ value: [{ id: 'A-1', title: 'Northwind order one' }] }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  ctx.base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  ctx.h = await startHarness();
  // The GM as well as the CFO: a destination is approved by an administrator other than the
  // one who requested it, so the fixture needs a second administrator to approve with.
  for (const key of ['cfo', 'gm', 'employee']) tokens[key] = await ctx.h.login(key);
  const integration = await ctx.h.call('POST', '/integrations', {
    token: tokens.cfo!,
    body: { code: 'DEST1', nameEn: 'Destination registry', nameAr: 'وجهات', enabled: true },
  });
  ctx.integrationId = integration.body.id;
  await ctx.h.call('POST', `/integrations/${ctx.integrationId}/mappings`, {
    token: tokens.cfo!,
    body: {
      targetKind: 'create_document', typeCode: 'PR', siteId: ctx.h.sites.F1,
      createdByUserId: ctx.h.ids.employee, idempotencyField: 'id', requiredFields: ['id'],
      fieldMap: { title: 'summary' },
    },
  });
}, 180_000);

afterAll(async () => {
  await ctx.h?.stop();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});
