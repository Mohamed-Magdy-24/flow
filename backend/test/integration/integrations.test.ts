import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Principal } from '../../src/domain/authorization.js';
import { startHarness, type Harness } from './harness.js';
import { runAsSystem } from '../../src/shared/tenant-context.js';
let h: Harness;
const tokens: Record<string, string> = {};
let integrationId = '';
let cfoPrincipal: Principal;
/**
 * The integration layer: an external system is configuration. An inbound call is authenticated by its
 * token, the same event twice makes one paper, an outbound call is retried and then kept as a dead
 * letter with the real error, and every call is in the log.
 */
beforeAll(async () => {
  h = await startHarness({ INTEGRATION_SECRET_KEY: 'test-integration-key-0123456789' });
  for (const key of ['cfo', 'employee', 'deptmanager', 'accountsadmin']) tokens[key] = await h.login(key);
  const created = await h.call('POST', '/integrations', {
    token: tokens.cfo!,
    body: { code: 'NAV', nameEn: 'NAV', nameAr: 'ناف', enabled: true },
  });
  expect(created.status).toBe(201);
  integrationId = created.body.id as string;
  // The connection belongs to the CFO, who created it, so a direct enqueue acts as them.
  cfoPrincipal = (await h.services.users.loadPrincipal(h.pool, h.ids.cfo!))!;
}, 180_000);
afterAll(async () => {
  await h?.stop();
});
describe('configuring an integration', () => {
  it('keeps a secret out of the database and never returns it', async () => {
    const added = await h.call('POST', `/integrations/${integrationId}/endpoints`, {
      token: tokens.cfo!,
      body: { direction: 'outbound', url: 'https://nav.example.invalid/hook', method: 'POST', headers: { 'x-flow': '1' }, bodyTemplate: '{"doc":"{{document.id}}"}', timeoutMs: 2000, secret: 'super-secret-value' },
    });
    expect(added.status).toBe(201);
    const detail = await h.call('GET', `/integrations/${integrationId}`, { token: tokens.cfo! });
    const endpoint = detail.body.endpoints.find((e: { direction: string }) => e.direction === 'outbound');
    expect(endpoint.hasSecret).toBe(true);
    expect(JSON.stringify(detail.body)).not.toContain('super-secret-value');
    const stored = await h.pool.query('SELECT secret_cipher FROM integration_endpoints WHERE id = $1', [endpoint.id]);
    expect(stored.rows[0].secret_cipher).not.toContain('super-secret-value');
  });
  it('makes its own sealing key when the environment has none, and keeps it for the next start', async () => {
    const other = await startHarness({ INTEGRATION_SECRET_KEY_FILE: `${process.env.FLOW_TEST_ATTACHMENTS_DIR ?? '/tmp/flow-test-attachments'}/generated-once.key` });
    try {
      const cfo = await other.login('cfo');
      const me = await other.call('GET', '/me', { token: cfo });
      expect(me.body.integrations.sealingAvailable).toBe(true);
      const created = await other.call('POST', '/integrations', { token: cfo, body: { code: 'NOKEY', nameEn: 'No key', nameAr: 'بلا مفتاح', enabled: true } });
      const saved = await other.call('POST', `/integrations/${created.body.id}/endpoints`, {
        token: cfo,
        body: { direction: 'outbound', url: 'https://nav.example.invalid/hook', method: 'POST', headers: {}, timeoutMs: 2000, secret: 'sealed-with-the-generated-key' },
      });
      expect(saved.status).toBe(201);
    } finally {
      await other.stop();
    }
    // A second installation on the same key file opens what the first sealed: the key is not thrown away.
    const again = await startHarness({ INTEGRATION_SECRET_KEY_FILE: `${process.env.FLOW_TEST_ATTACHMENTS_DIR ?? '/tmp/flow-test-attachments'}/generated-once.key` });
    try {
      const cfo = await again.login('cfo');
      const me = await again.call('GET', '/me', { token: cfo });
      expect(me.body.integrations.sealingAvailable).toBe(true);
    } finally {
      await again.stop();
    }
  }, 180_000);
});
describe('an inbound webhook', () => {
  it('accepts a payload once and never makes a second paper from the same event', async () => {
    const mapping = await h.call('POST', `/integrations/${integrationId}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: 'PR', siteId: h.sites.F1, createdByUserId: h.ids.employee, idempotencyField: 'eventId', requiredFields: ['eventId', 'summary'], fieldMap: { summary: 'summary' } },
    });
    expect(mapping.status).toBe(201);
    const issued = await h.call('POST', `/integrations/${integrationId}/tokens`, { token: tokens.cfo!, body: { label: 'NAV production' } });
    expect(issued.status).toBe(201);
    const token = issued.body.token as string;
    const first = await h.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-1', summary: 'Invoice from NAV' } });
    expect(first.status).toBe(202);
    expect(first.body.status).toBe('accepted');
    const second = await h.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-1', summary: 'Invoice from NAV' } });
    expect(second.status).toBe(200);
    expect(second.body.status).toBe('duplicate');
    const papers = await h.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary = 'Invoice from NAV'`);
    expect(papers.rows[0].n).toBe(1);
  });
  it('refuses a payload that is missing a required field, and records the refusal', async () => {
    const detail = await h.call('GET', `/integrations/${integrationId}`, { token: tokens.cfo! });
    const token = (await h.call('POST', `/integrations/${integrationId}/tokens`, { token: tokens.cfo!, body: { label: 'second' } })).body.token as string;
    const refused = await h.call('POST', `/integrations/webhook/${token}`, { body: { summary: 'No event id' } });
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields?.payload).toBe('missing_eventId');
    const calls = await h.call('GET', '/integrations/calls?direction=inbound', { token: tokens.cfo! });
    expect(calls.body.items.length).toBeGreaterThan(0);
    expect(detail.status).toBe(200);
  });
  it('refuses an unknown token', async () => {
    const refused = await h.call('POST', '/integrations/webhook/flow_thisIsNotARealToken', { body: { eventId: 'x' } });
    expect(refused.status).toBe(404);
  });
});
describe('an outbound call', () => {
  it('is retried, then kept as a dead letter with the real error, and can be replayed', async () => {
    // Nothing is listening at the .invalid address, so every attempt fails with the network error itself.
    const queued = await h.services.integrations.enqueue('document.approved', integrationId, null, { document: { id: 'doc-1' } }, null, cfoPrincipal);
    expect(queued).toBe(1);
    const first = await runAsSystem(() => h.services.integrations.dispatchDue());
    expect(first.failed + first.dead).toBeGreaterThan(0);
    const failedRow = await h.pool.query(`SELECT id, state, attempt, error FROM integration_calls WHERE direction = 'outbound' ORDER BY created_at DESC LIMIT 1`);
    expect(failedRow.rows[0].state).toBe('failed');
    expect(String(failedRow.rows[0].error).length).toBeGreaterThan(0);
    // Force the call to its last attempt and dispatch again: it becomes a dead letter, not silence.
    await h.pool.query(`UPDATE integration_calls SET attempt = 5, next_attempt_at = now() WHERE id = $1`, [failedRow.rows[0].id]);
    const last = await runAsSystem(() => h.services.integrations.dispatchDue());
    expect(last.dead).toBe(1);
    const dead = await h.pool.query('SELECT state, error, request FROM integration_calls WHERE id = $1', [failedRow.rows[0].id]);
    expect(dead.rows[0].state).toBe('dead');
    expect(dead.rows[0].request).toBeTruthy();
    const replayed = await h.call('POST', `/integrations/calls/${failedRow.rows[0].id}/replay`, { token: tokens.cfo! });
    expect(replayed.status).toBe(204);
    const after = await h.pool.query('SELECT state, attempt FROM integration_calls WHERE id = $1', [failedRow.rows[0].id]);
    expect(after.rows[0].state).toBe('pending');
    expect(after.rows[0].attempt).toBe(1);
  });
  it('is listed in the log with direction, endpoint, attempt and error', async () => {
    const log = await h.call('GET', '/integrations/calls?direction=outbound', { token: tokens.cfo! });
    expect(log.status).toBe(200);
    expect(log.body.items.length).toBeGreaterThan(0);
    const row = log.body.items[0];
    expect(row.direction).toBe('outbound');
    expect(row.endpointUrl).toContain('nav.example.invalid');
    expect(typeof row.attempt).toBe('number');
  });
});

describe('a stage that completes', () => {
  it('queues the outbound call the node fires, with the paper on it', async () => {
    // The approval travels on a connection the approver may use: the CFO shares theirs with the
    // department manager, so the call names the manager who approved and the CFO whose account carried it.
    const shared = await h.call('POST', `/integrations/${integrationId}/shares`, {
      token: tokens.cfo!,
      body: { subjectKind: 'user', userId: h.ids.deptmanager! },
    });
    expect(shared.status).toBe(201);
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Outbound event check', amount: '75.00', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } },
    });
    expect(created.status).toBe(201);
    const id = created.body.id as string;
    const v = (await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body.version as number;
    expect((await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: v } })).status).toBe(204);
    const v2 = (await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body.version as number;
    const approved = await h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: v2 } });
    expect(approved.status).toBe(204);

    const queued = await h.pool.query(
      `SELECT event, document_id, request FROM integration_calls WHERE direction = 'outbound' AND document_id = $1`,
      [id],
    );
    expect(queued.rowCount).toBeGreaterThan(0);
    expect(queued.rows[0].event).toBe('stage.approved');
    expect(JSON.stringify(queued.rows[0].request)).toContain(id);
    const audit = await h.pool.query('SELECT actor_user_id, owner_user_id, share_id FROM integration_calls WHERE document_id = $1', [id]);
    expect(audit.rows[0].actor_user_id).toBe(h.ids.deptmanager);
    expect(audit.rows[0].owner_user_id).toBe(h.ids.cfo);
    expect(audit.rows[0].share_id).not.toBeNull();
  });
});

describe('an endpoint that belongs to one node', () => {
  it('hears only its own stage, and an endpoint with no node hears every stage', async () => {
    const cycles = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const cycle = cycles.body.items.find((c: { code: string }) => c.code.startsWith('FULL')) ?? cycles.body.items[0];
    const firstNode = (cycle.nodes as { id: string; stepNo: number | null; kind: string }[]).find((n) => n.kind === 'approval' && n.stepNo === 1);
    const otherNode = (cycle.nodes as { id: string; stepNo: number | null; kind: string }[]).find((n) => n.kind === 'approval' && n.stepNo === 2);
    expect(firstNode).toBeTruthy();
    expect(otherNode).toBeTruthy();

    const scoped = await h.call('POST', `/integrations/${integrationId}/endpoints`, {
      token: tokens.cfo!,
      body: { direction: 'outbound', url: 'https://nav.example.invalid/stage-one', method: 'POST', headers: {}, timeoutMs: 1000, cycleNodeId: firstNode!.id },
    });
    expect(scoped.status).toBe(201);
    const wrongStage = await h.services.integrations.enqueue('stage.approved', integrationId, null, { step: 2 }, otherNode!.id, cfoPrincipal);
    const rightStage = await h.services.integrations.enqueue('stage.approved', integrationId, null, { step: 1 }, firstNode!.id, cfoPrincipal);
    // Two endpoints exist: one unscoped (hears everything) and the one on stage 1.
    expect(wrongStage).toBe(1);
    expect(rightStage).toBe(2);
  });
});

describe('who may configure integrations', () => {
  it('refuses an account without the capability, with a reason', async () => {
    const refused = await h.call('POST', '/integrations', { token: tokens.employee!, body: { code: 'NOPE', nameEn: 'No', nameAr: 'لا', enabled: true } });
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe('forbidden');
  });
});
