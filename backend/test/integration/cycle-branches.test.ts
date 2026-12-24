import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

/**
 * A node carries a true/false condition, and the two sides of the branch are configured on the cycle.
 * Stage one of the CDV cycle asks whether the amount is above 1,000: above goes straight to accounts,
 * below goes to the factory manager first. Nothing about that rule is written in the source.
 */
beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'accountsadmin']) tokens[key] = await h.login(key);
  const wf = await h.pool.query(`SELECT workflow_id FROM document_types WHERE code = 'CDV'`);
  const workflowId = wf.rows[0].workflow_id as string;
  await h.pool.query(`UPDATE cycle_nodes SET condition = '{"field":"amount","op":"gt","value":"1000"}'::jsonb WHERE workflow_id = $1 AND step_no = 1`, [workflowId]);
  const nodes = await h.pool.query('SELECT id, step_no FROM cycle_nodes WHERE workflow_id = $1 AND step_no IN (1,2,3)', [workflowId]);
  const id = (step: number) => nodes.rows.find((r) => r.step_no === step).id as string;
  await h.pool.query(`INSERT INTO cycle_edges (workflow_id, from_node, to_node, branch) VALUES ($1,$2,$3,'true'), ($1,$2,$4,'false') ON CONFLICT (from_node, to_node, COALESCE(branch, '')) DO UPDATE SET branch = EXCLUDED.branch`, [
    workflowId,
    id(1),
    id(3),
    id(2),
  ]);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function draft(amount: string) {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: {
      typeCode: 'CDV',
      siteId: h.sites.F1,
      summary: `Branch test ${amount}`,
      amount,
      currency: 'EGP',
      payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' },
    },
  });
  expect(r.status).toBe(201);
  const id = r.body.id as string;
  const v = (await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body.version as number;
  await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: v } });
  return id;
}

const approveAs = async (id: string, who: string) => {
  const v = (await h.call('GET', `/documents/${id}`, { token: tokens[who]! })).body.version as number;
  return h.call('POST', `/documents/${id}/approve`, { token: tokens[who]!, body: { version: v } });
};

describe('a true/false branch on a stage', () => {
  it('takes the true side when the paper satisfies the condition, skipping the stages it does not need', async () => {
    const id = await draft('5000.00');
    expect((await approveAs(id, 'deptmanager')).status).toBe(204);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(after.body.currentStep).toBe(3);
    expect(after.body.stepRole).toBe('accounts_admin');
  });

  it('takes the false side when it does not', async () => {
    const id = await draft('500.00');
    expect((await approveAs(id, 'deptmanager')).status).toBe(204);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(after.body.currentStep).toBe(2);
    expect(after.body.stepRole).toBe('factory_manager');
  });
});
