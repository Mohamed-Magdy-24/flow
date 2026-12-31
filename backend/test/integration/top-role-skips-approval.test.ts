import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'cfo', 'gm']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const paper = (summary: string) => ({
  typeCode: 'CDV',
  siteId: h.sites.F1,
  summary,
  amount: '120.00',
  currency: 'EGP',
  payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Top role' },
});

async function submitAs(key: string, summary: string): Promise<string> {
  const made = await h.call('POST', '/documents', { token: tokens[key]!, body: paper(summary) });
  expect(made.status).toBe(201);
  const sent = await h.call('POST', `/documents/${made.body.id}/submit`, { token: tokens[key]!, body: { version: made.body.version } });
  expect([200, 204]).toContain(sent.status);
  return made.body.id as string;
}

/**
 * His rule: the administrator is the CEO, the GM and the CFO in level, and his own paper needs no
 * approval from anyone. The paper still enters the cycle and takes its number; it arrives approved,
 * and the trail says the chain was passed, by whom and when.
 */
describe('a top role\'s own paper passes the chain', () => {
  it.each(['cfo', 'gm'])('%s submits a paper and it is approved at once, with no stage', async (key) => {
    const id = await submitAs(key, `Top role ${key}`);
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens[key]! });
    expect(detail.body.status).toBe('APPROVED');
    expect(detail.body.currentStep).toBeNull();
    expect(detail.body.number).toMatch(/^CDV-/);
    const steps = await h.pool.query('SELECT count(*)::int AS n FROM step_instances WHERE document_id = $1', [id]);
    expect(steps.rows[0].n).toBe(0);
    const handover = await h.pool.query('SELECT kind, step_no, handed_over_by FROM handover_log WHERE document_id = $1 ORDER BY handed_over_at DESC LIMIT 1', [id]);
    expect(handover.rows[0].kind).toBe('self_approve');
    expect(handover.rows[0].step_no).toBeNull();
    expect(handover.rows[0].handed_over_by).toBe(h.ids[key]);
    const audit = await h.pool.query(`SELECT actor_id, after FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'submit_self_approved'`, [id]);
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0].actor_id).toBe(h.ids[key]);
    expect((audit.rows[0].after as { skippedApproval: boolean }).skippedApproval).toBe(true);
  });

  it('an ordinary writer still walks the chain', async () => {
    const id = await submitAs('employee', 'Ordinary paper');
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(detail.body.status).toBe('IN_REVIEW');
    expect(detail.body.currentStep).toBe(1);
    const steps = await h.pool.query('SELECT count(*)::int AS n FROM step_instances WHERE document_id = $1', [id]);
    expect(steps.rows[0].n).toBe(1);
    const audit = await h.pool.query(`SELECT count(*)::int AS n FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'submit'`, [id]);
    expect(audit.rows[0].n).toBe(1);
  });

  it('nobody is asked to approve a paper that already passed, and its writer is not told to approve it', async () => {
    const id = await submitAs('cfo', 'Quiet approval');
    const deptManagerNotes = await h.call('GET', '/notifications', { token: tokens.deptmanager! });
    const aboutIt = (deptManagerNotes.body.items as { documentId: string | null; event: string }[]).filter((n) => n.documentId === id);
    expect(aboutIt.filter((n) => n.event === 'document_awaiting_you')).toHaveLength(0);
    // And the paper itself is approved, not waiting on the manager who would have held stage one.
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.cfo! });
    expect(detail.body.status).toBe('APPROVED');
    expect(detail.body.pendingHolders ?? []).toEqual([]);
  });
});

describe('the top level has full access', () => {
  it('the administrator, the CFO and the GM hold every capability the catalogue knows, except deleting accounts for the two who are not the administrator', async () => {
    const everything = (await h.pool.query('SELECT DISTINCT capability FROM role_capabilities')).rows.map((r) => (r as { capability: string }).capability);
    expect(everything.length).toBeGreaterThan(40);
    for (const role of ['administrator', 'cfo', 'gm']) {
      const held = (await h.pool.query('SELECT capability FROM role_capabilities WHERE role_code = $1', [role])).rows.map((r) => (r as { capability: string }).capability);
      const missing = everything.filter((c) => !held.includes(c));
      const expectedMissing = role === 'administrator' ? [] : ['users.delete'];
      expect(missing.sort()).toEqual(expectedMissing);
    }
  });

  it('the capability is enforced, not just listed: the CFO can now pay an approved voucher', async () => {
    const made = await h.call('POST', '/documents', { token: tokens.cfo!, body: paper('Payable voucher') });
    expect(made.body.status).toBe('DRAFT');
    const sent = await h.call('POST', `/documents/${made.body.id}/submit`, { token: tokens.cfo!, body: { version: made.body.version } });
    expect([200, 204]).toContain(sent.status);
    const current = await h.call('GET', `/documents/${made.body.id}`, { token: tokens.cfo! });
    const paid = await h.call('POST', `/documents/${made.body.id}/pay`, { token: tokens.cfo!, body: { version: current.body.version, reference: 'TRX-1' } });
    expect(paid.status).toBeLessThan(300);
    const detail = await h.call('GET', `/documents/${made.body.id}`, { token: tokens.cfo! });
    expect(detail.body.status).toBe('PAID');
  });
});
