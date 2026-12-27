import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A stage of a cycle is a rule on that stage. The role it names holds it; everyone else is refused
 * there by a rule that says which stage it is and whose it is. Two stages of one cycle held by the
 * same role are two rules, not a duplicate and not one grant covering both.
 */
let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 120_000);

afterAll(async () => {
  await h?.stop();
});

describe('a stage of an approval cycle', () => {
  it('is a rule on the stage for its role, and a refusal for everyone else', async () => {
    const steps = await h.pool.query(
      `SELECT ws.id, ws.role_code, ws.workflow_id FROM workflow_steps ws ORDER BY ws.workflow_id, ws.step_no`,
    );
    expect(steps.rows.length).toBeGreaterThan(0);

    for (const step of steps.rows) {
      const rules = await h.pool.query(
        `SELECT code, subject_kind, subject_role_code, effect, note FROM access_rules WHERE resource_step_id = $1 ORDER BY subject_kind`,
        [step.id],
      );
      const byKind = Object.fromEntries(rules.rows.map((r) => [r.subject_kind, r]));
      expect(byKind.role, `no role rule for step ${step.id}`).toBeTruthy();
      expect(byKind.role.subject_role_code).toBe(step.role_code);
      expect(byKind.role.effect).toBe('allow');
      expect(byKind.everyone, `no refusal for step ${step.id}`).toBeTruthy();
      expect(byKind.everyone.effect).toBe('deny');
      expect(byKind.everyone.note).toContain(step.role_code);
    }
  });

  it('grants a stage to its own role and to no other role, which is what the column used to decide', async () => {
    const steps = await h.pool.query(`SELECT id, role_code FROM workflow_steps`);
    const roles = (await h.pool.query(`SELECT code FROM roles`)).rows.map((r) => r.code as string);
    for (const step of steps.rows) {
      const allowed = await h.pool.query(
        `SELECT subject_role_code FROM access_rules
          WHERE resource_step_id = $1 AND subject_kind = 'role' AND effect = 'allow'`,
        [step.id],
      );
      // Exactly the role the stage names, and nothing else: the old check was hasRole(step.role_code).
      expect(allowed.rows.map((r) => r.subject_role_code)).toEqual([step.role_code]);
      for (const role of roles) {
        const holds = allowed.rows.some((r) => r.subject_role_code === role);
        expect(holds).toBe(role === step.role_code);
      }
    }
  });

  it('gives two stages of one cycle held by the same role a rule each, not one and not a duplicate', async () => {
    const same = await h.pool.query(
      `SELECT workflow_id, role_code, count(*)::int AS n, array_agg(id) AS ids
         FROM workflow_steps GROUP BY workflow_id, role_code HAVING count(*) > 1 LIMIT 1`,
    );
    if (same.rows.length === 0) return; // no such cycle in the seed: nothing to prove
    for (const id of same.rows[0].ids) {
      const rules = await h.pool.query(
        `SELECT 1 FROM access_rules WHERE resource_step_id = $1 AND subject_kind = 'role'`,
        [id],
      );
      expect(rules.rows).toHaveLength(1);
    }
  });

  it('lets a person write a rule about one stage, which is what the screen offers', async () => {
    const cfo = await h.login('cfo');
    const gm = await h.login('gm');
    const stages = await h.call('GET', '/rules/stages', { token: cfo });
    expect(stages.status).toBe(200);
    expect(stages.body.items.length).toBeGreaterThan(0);
    const stage = stages.body.items[0];

    const made = await h.call('POST', '/rules', {
      token: cfo,
      body: {
        subject: { kind: 'person', userId: h.ids.employee },
        action: 'documents.approve',
        resource: { kind: 'step', stepId: stage.id },
        effect: 'deny',
      },
    });
    expect(made.status).toBe(201);

    const list = await h.call('GET', '/rules', { token: cfo });
    const row = list.body.rules.find((r: { code: string }) => r.code === made.body.code);
    expect(row.resource.kind).toBe('step');
    expect(row.resource.stepId).toBe(stage.id);
    // A deny written on the screen is a hard deny: the word the person used does the thing they meant.
    expect(row.hardDeny).toBe(true);

    { const del = await h.call('DELETE', `/rules/${made.body.id}`, { token: cfo }); if (del.status === 202) await h.call('POST', `/privilege-changes/${del.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} }); }
  });

  it('keeps the rules true when a stage is added to a cycle', async () => {
    const wf = await h.pool.query('SELECT id FROM workflows ORDER BY code LIMIT 1');
    const workflowId = wf.rows[0].id as string;
    const next = await h.pool.query('SELECT COALESCE(max(step_no), 0) + 1 AS n FROM workflow_steps WHERE workflow_id = $1', [workflowId]);
    const stepNo = next.rows[0].n as number;
    const added = await h.pool.query(
      `INSERT INTO workflow_steps (workflow_id, step_no, role_code, resolver, action_kind)
       VALUES ($1, $2, 'finance_manager', 'fixed_role', 'approve') RETURNING id`,
      [workflowId, stepNo],
    );
    const stepId = added.rows[0].id as string;

    const rules = await h.pool.query(
      `SELECT subject_kind, effect FROM access_rules WHERE resource_step_id = $1 ORDER BY subject_kind`,
      [stepId],
    );
    expect(rules.rows.map((r) => `${r.subject_kind}:${r.effect}`)).toEqual(['everyone:deny', 'role:allow']);

    await h.pool.query('DELETE FROM workflow_steps WHERE id = $1', [stepId]);
    const gone = await h.pool.query('SELECT 1 FROM access_rules WHERE resource_step_id = $1', [stepId]);
    expect(gone.rows).toHaveLength(0);
  });
});
