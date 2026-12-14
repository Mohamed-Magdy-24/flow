import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A pull source reads a record set from an ERP and turns each record into a paper, using the record's
 * key as the idempotency key, so a second pull of the same records makes nothing and says so.
 */
let h: Harness;
const tokens: Record<string, string> = {};
let server: Server;
let integrationId = '';
let sourceId = '';

const RECORDS = [
  { id: 'A-1', title: 'Northwind order one' },
  { id: 'A-2', title: 'Northwind order two' },
];

beforeAll(async () => {
  server = createServer((req, res) => {
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ value: RECORDS }));
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;

  h = await startHarness();
  for (const key of ['cfo', 'employee']) tokens[key] = await h.login(key);
  const integration = await h.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'ODATA1', nameEn: 'OData source', nameAr: 'مصدر', enabled: true } });
  integrationId = (integration.body as { id: string }).id;
  await h.call('POST', `/integrations/${integrationId}/mappings`, {
    token: tokens.cfo!,
    body: { targetKind: 'create_document', typeCode: 'PR', siteId: h.sites.F1, createdByUserId: h.ids.employee, idempotencyField: 'id', requiredFields: ['id'], fieldMap: { title: 'summary' } },
  });
  const made = await h.call('POST', `/integrations/${integrationId}/sources`, {
    token: tokens.cfo!,
    body: { kind: 'odata', name: 'Northwind', serviceUrl: `http://127.0.0.1:${port}/v4/orders`, entitySet: 'Orders', top: 10, keyField: 'id', headers: {} },
  });
  expect(made.status).toBe(201);
  sourceId = (made.body as { id: string }).id;
}, 180_000);

afterAll(async () => {
  await h?.stop();
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

describe('an OData pull source', () => {
  it('turns each record into one paper and reports the counts', async () => {
    const pull = await h.call('POST', `/integrations/${integrationId}/sources/${sourceId}/pull`, { token: tokens.cfo! });
    expect(pull.status).toBe(201);
    const body = pull.body as { records: number; created: number; skipped: number };
    expect(body.records).toBe(2);
    expect(body.created).toBe(2);
    const papers = await h.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary IN ('Northwind order one','Northwind order two')`);
    expect(papers.rows[0].n).toBe(2);
  }, 60_000);

  it('skips the same records on a second pull instead of making them again', async () => {
    const pull = await h.call('POST', `/integrations/${integrationId}/sources/${sourceId}/pull`, { token: tokens.cfo! });
    expect(pull.status).toBe(201);
    const body = pull.body as { records: number; created: number; skipped: number };
    expect(body.created).toBe(0);
    expect(body.skipped).toBe(2);
    const papers = await h.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary IN ('Northwind order one','Northwind order two')`);
    expect(papers.rows[0].n).toBe(2);
  }, 60_000);
});
