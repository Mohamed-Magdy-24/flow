import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
const day = 24 * 3600 * 1000;

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'accountsadmin', 'accountant', 'cfo', 'gm']) {
    tokens[key] = await h.login(key);
  }
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function submitted(summary: string): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: {
      typeCode: 'CDV', siteId: h.sites.F1, summary, amount: '100.00', currency: 'EGP',
      payload: { payee: 'Delta', paymentMethod: 'transfer', purpose: 'Quorum and escalation' },
    },
  });
  expect(created.status).toBe(201);
  const id = created.body.id as string;
  const submitted = await h.call('POST', `/documents/${id}/submit`, {
    token: tokens.employee!, body: { version: created.body.version },
  });
  expect(submitted.status).toBe(204);
  return id;
}

async function detail(id: string, who: string) {
  const r = await h.call('GET', `/documents/${id}`, { token: tokens[who]! });
  expect(r.status).toBe(200);
  return r.body;
}

async function approve(id: string, who: string): Promise<number> {
  const version = (await detail(id, 'employee')).version as number;
  const r = await h.call('POST', `/documents/${id}/approve`, { token: tokens[who]!, body: { version } });
  return r.status;
}

async function events(userKey: string, docId: string): Promise<string[]> {
  const r = await h.pool.query(
    'SELECT event FROM notifications WHERE user_id = $1 AND document_id = $2',
    [h.ids[userKey], docId],
  );
  return r.rows.map((x) => x.event as string);
}

describe('parallel approval / quorum (#15)', () => {
  it('a stage needing two approvers stays until the second distinct approval', async () => {
    // Stage 3 (accounts admin) needs two seats; the accountant holds the second.
    await h.pool.query(
      `INSERT INTO user_roles (user_id, role_id)
       SELECT $1, id FROM roles WHERE code = 'accounts_admin' ON CONFLICT DO NOTHING`,
      [h.ids.accountant],
    );
    await h.pool.query(
      `UPDATE workflow_steps SET approval_quorum = 2
        WHERE step_no = 3 AND workflow_id = (SELECT workflow_id FROM document_types WHERE code = 'CDV')`,
    );
    const id = await submitted('Quorum paper');
    expect(await approve(id, 'deptmanager')).toBe(204);
    expect(await approve(id, 'factorymanager')).toBe(204);

    expect(await approve(id, 'accountsadmin')).toBe(204);
    const waiting = await detail(id, 'employee');
    expect(waiting.currentStep).toBe(3);
    expect(waiting.quorum).toEqual({ required: 2, approved: 1 });
    const pendingNames = ((await detail(id, 'cfo')).pendingHolders as { name: string }[]).map((x) => x.name);
    expect(pendingNames).not.toContain('Adel Accounts Admin');
    expect(pendingNames).toContain('Amal Accountant');
    expect((await detail(id, 'accountsadmin')).actions.approve).toBe(false);

    // The same seat cannot vote twice.
    expect(await approve(id, 'accountsadmin')).toBe(409);

    expect(await approve(id, 'accountant')).toBe(204);
    const moved = await detail(id, 'employee');
    expect(moved.currentStep).toBe(4);
    const votes = await h.pool.query(
      'SELECT approver_id FROM step_approvals WHERE document_id = $1 AND step_no = 3',
      [id],
    );
    expect(votes.rowCount).toBe(2);
  });
});

describe('time escalation (#13) with deputy (#14)', () => {
  it('tells the manager at 24h and transfers the stage to them at 48h, for this paper only', async () => {
    const id = await submitted('Escalation paper');
    await h.pool.query(
      `UPDATE step_instances SET assigned_at = now() - interval '30 hours' WHERE document_id = $1`,
      [id],
    );
    const first = await h.services.sla.sweep({ remindAfterHours: 24, escalateAfterHours: 48 });
    expect(first.managerNotified).toBeGreaterThanOrEqual(1);
    expect(await events('deptmanager', id)).toContain('step_reminder');
    // The holder is the department manager, so their manager is the factory manager.
    expect(await events('factorymanager', id)).toContain('step_escalated');
    expect(await events('cfo', id)).not.toContain('step_escalated');

    await h.pool.query(
      `UPDATE step_instances SET assigned_at = now() - interval '50 hours' WHERE document_id = $1`,
      [id],
    );
    const second = await h.services.sla.sweep({ remindAfterHours: 24, escalateAfterHours: 48 });
    expect(second.transferred).toBeGreaterThanOrEqual(1);
    expect(await events('cfo', id)).toContain('step_escalated');
    expect(await events('factorymanager', id)).toContain('document_reassigned');

    const delegation = await h.pool.query(
      `SELECT delegator_id, delegate_id, origin FROM delegations WHERE document_id = $1`,
      [id],
    );
    expect(delegation.rowCount).toBe(1);
    expect(delegation.rows[0]).toMatchObject({
      delegator_id: h.ids.deptmanager,
      delegate_id: h.ids.factorymanager,
      origin: 'escalation',
    });
    const assignee = await h.pool.query(
      'SELECT assignee_id FROM step_instances WHERE document_id = $1 AND decided_at IS NULL',
      [id],
    );
    expect(assignee.rows[0].assignee_id).toBe(h.ids.factorymanager);

    // Transferred means transferred: the original holder no longer decides it.
    expect(await approve(id, 'deptmanager')).toBe(403);
    expect(await approve(id, 'factorymanager')).toBe(204);
    expect((await detail(id, 'employee')).currentStep).toBe(2);

    // The transfer delegation is scoped to that paper: another paper at the
    // same stage is not the factory manager's to approve.
    const other = await submitted('Not transferred');
    expect(await approve(other, 'factorymanager')).toBe(403);

    const audit = await h.pool.query(
      `SELECT action FROM audit_log WHERE entity_id = $1 AND action = 'transfer'`,
      [id],
    );
    expect(audit.rowCount).toBe(1);
  });

  it('transfers to an active deputy before the manager', async () => {
    const create = await h.call('POST', '/delegations', {
      token: tokens.deptmanager!,
      body: {
        delegateId: h.ids.accountant,
        startsAt: new Date(Date.now() - 60_000).toISOString(),
        endsAt: new Date(Date.now() + day).toISOString(),
      },
    });
    expect(create.status).toBe(201);
    // A delegation is in force only once the delegate accepts it.
    expect((await h.call('POST', `/delegations/${(create.body as { id: string }).id}/accept`, { token: tokens.accountant! })).status).toBe(200);
    const id = await submitted('Deputy transfer paper');
    await h.pool.query(
      `UPDATE step_instances SET assigned_at = now() - interval '50 hours' WHERE document_id = $1`,
      [id],
    );
    const swept = await h.services.sla.sweep({ remindAfterHours: 24, escalateAfterHours: 48 });
    expect(swept.transferred).toBeGreaterThanOrEqual(1);
    const assignee = await h.pool.query(
      'SELECT assignee_id FROM step_instances WHERE document_id = $1 AND decided_at IS NULL',
      [id],
    );
    expect(assignee.rows[0].assignee_id).toBe(h.ids.accountant);
    // No new delegation was minted: the deputy's own covers it.
    const minted = await h.pool.query('SELECT 1 FROM delegations WHERE document_id = $1', [id]);
    expect(minted.rowCount).toBe(0);
    expect(await approve(id, 'accountant')).toBe(204);
    expect((await detail(id, 'employee')).currentStep).toBe(2);
  });
});
