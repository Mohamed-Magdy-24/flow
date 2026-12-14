import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import type { AutomationEngine } from '../../src/application/automation-engine.js';

/**
 * A run must not be created for a paper the account it acts as cannot reach. Refusing only when the
 * action executes leaves the run row behind, and the row names the paper - which confirms to anyone
 * reading the runs list that a paper exists in a factory they have no business in.
 */
let h: Harness;
let cfo = '';
let employee = '';

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pumpUntil(engine: AutomationEngine, check: () => Promise<boolean>, rounds = 60, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  throw new Error('the engine did not reach the expected state');
}

const node = (id: string, kind: string, config: Record<string, unknown>) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });

beforeAll(async () => {
  h = await startHarness({ AUTOMATION_RETRY_BASE_MS: '40', AUTOMATION_RETRY_MAX_MS: '120', AUTOMATION_MAX_ATTEMPTS: '2' });
  cfo = await h.login('cfo');
  employee = await h.login('employee');
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

describe('a workflow that would cross a factory boundary', () => {
  it('creates no run, leaves the paper untouched, and does not confirm the paper exists', async () => {
    // The acting account reaches BNF only: one factory, and no reach beyond its own.
    const actingId = h.ids['employee'] as string;
    await h.pool.query('DELETE FROM user_sites WHERE user_id = $1', [actingId]);
    await h.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)', [actingId, h.sites.F1]);
    await h.pool.query(`DELETE FROM user_capabilities WHERE user_id = $1 AND capability = 'visibility.otherFactories'`, [actingId]);

    const created = await h.call('POST', '/automation/workflows', {
      token: cfo,
      body: { nameEn: 'Watch every voucher', nameAr: 'راقب كل إذن', ownerUserId: h.ids['cfo'], actingUserId: actingId },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const workflowId = created.body.id as string;
    const saved = await h.call('PUT', `/automation/workflows/${workflowId}/definition`, {
      token: cfo,
      body: {
        definition: {
          version: 1,
          nodes: [node('t', 'trigger', { type: 'paper_created', typeCodes: ['CDV'] }), node('n', 'action', { action: 'notify', audience: 'owner', subjectEn: 'x', subjectAr: 'x', bodyEn: 'x', bodyAr: 'x' }), node('e', 'end', {})],
          edges: [{ from: 't', to: 'n', when: null }, { from: 'n', to: 'e', when: null }],
        },
      },
    });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    const published = await h.call('POST', `/automation/workflows/${workflowId}/publish`, { token: cfo, body: {} });
    expect(published.status, JSON.stringify(published.body)).toBe(200);

    // A paper in the other factory, created by someone who does reach it.
    const paper = await h.call('POST', '/documents', {
      token: cfo,
      body: { typeCode: 'CDV', siteId: h.sites.F2, summary: 'A paper in the other factory', amount: '700.00', currency: 'EGP', payload: { payee: 'Delta', paymentMethod: 'cash', purpose: 'boundary' } },
    });
    expect(paper.status, JSON.stringify(paper.body)).toBe(201);
    const paperId = paper.body.id as string;

    await pumpUntil(h.services.automationEngine, async () => {
      const d = await h.pool.query(`SELECT outcome FROM automation_event_deliveries WHERE workflow_id = $1`, [workflowId]);
      return d.rows.length > 0;
    });

    // Nothing ran: no run row at all, so nothing anywhere names the paper as an automation's subject.
    const runs = await h.pool.query('SELECT id, document_id FROM automation_runs WHERE workflow_id = $1', [workflowId]);
    expect(runs.rows).toEqual([]);

    // The delivery says why, in the workflow's own record, and it names no paper.
    const delivery = await h.pool.query<{ outcome: string; reason_code: string; run_id: string | null }>(
      `SELECT outcome, reason_code, run_id FROM automation_event_deliveries WHERE workflow_id = $1`,
      [workflowId],
    );
    expect(delivery.rows).toEqual([{ outcome: 'filtered', reason_code: 'paper_out_of_reach', run_id: null }]);

    // The caller's view: the runs list holds nothing that mentions the paper.
    const listed = await h.call('GET', '/automation/runs?limit=100', { token: cfo });
    expect(listed.status).toBe(200);
    expect(JSON.stringify(listed.body)).not.toContain(paperId);

    // And the paper itself was never touched: no step, no notification, no audit entry by the engine.
    const steps = await h.pool.query('SELECT id FROM automation_steps');
    expect(steps.rows).toEqual([]);
    const paperAfter = await h.call('GET', `/documents/${paperId}`, { token: cfo });
    expect(paperAfter.status).toBe(200);
    expect(paperAfter.body.status).toBe('DRAFT');
  }, 120_000);

  it('still runs for a paper inside the factories the account reaches', async () => {
    const workflow = await h.pool.query<{ id: string }>(`SELECT id FROM automation_workflows ORDER BY created_at DESC LIMIT 1`);
    const workflowId = workflow.rows[0]!.id;
    const paper = await h.call('POST', '/documents', {
      token: cfo,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'A paper in the reachable factory', amount: '120.00', currency: 'EGP', payload: { payee: 'Nile', paymentMethod: 'cash', purpose: 'boundary' } },
    });
    expect(paper.status, JSON.stringify(paper.body)).toBe(201);
    await pumpUntil(h.services.automationEngine, async () => {
      const r = await h.pool.query('SELECT status FROM automation_runs WHERE workflow_id = $1', [workflowId]);
      return r.rows.some((x) => x.status === 'succeeded');
    });
    const runs = await h.pool.query('SELECT document_id FROM automation_runs WHERE workflow_id = $1', [workflowId]);
    expect(runs.rows.map((r) => r.document_id)).toEqual([paper.body.id]);
  }, 120_000);
});
