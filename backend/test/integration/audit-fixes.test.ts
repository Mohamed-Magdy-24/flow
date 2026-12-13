import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

/**
 * The audit's first block: a cycle that cannot be emptied, a paper that cannot be filed into a stage
 * nobody holds, departments the GM/CFO create and staff from the UI, and a configuration file that
 * imports back into the installation it came from.
 */
beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'cfo', 'accountsadmin']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function draft() {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: {
      typeCode: 'CDV',
      siteId: h.sites.F1,
      summary: 'Audit fix paper',
      amount: '250.00',
      currency: 'EGP',
      payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' },
    },
  });
  expect(r.status).toBe(201);
  const id = r.body.id as string;
  const v = (await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body.version as number;
  return { id, version: v };
}

describe('a cycle that would leave nothing to approve', () => {
  it('refuses a save with no approval stage, and says why', async () => {
    const wf = await h.pool.query(`SELECT workflow_id FROM document_types WHERE code = 'CDV'`);
    const workflowId = wf.rows[0].workflow_id as string;
    const nodes = await h.pool.query('SELECT id, kind FROM cycle_nodes WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    const body = {
      nodes: nodes.rows.map((n, i) => ({ id: n.id, kind: n.kind === 'approval' ? 'trigger' : n.kind, label: `n${i}`, posX: 40 + i * 200, posY: 80, config: {} })),
      edges: [],
    };
    const r = await h.call('PUT', `/admin/cycles/${workflowId}`, { token: tokens.cfo!, body });
    expect(r.status).toBe(422);
    expect(r.body.error.fields?.nodes).toBe('no_approval');
  });
});

describe('a paper that would reach nobody', () => {
  it('refuses the submit with a named reason, then accepts it once a manager is set', async () => {
    const dept = await h.pool.query(`SELECT id FROM departments WHERE site_id = $1 ORDER BY name_en LIMIT 1`, [h.sites.F1]);
    const departmentId = dept.rows[0].id as string;
    await h.pool.query('UPDATE departments SET manager_user_id = NULL WHERE id = $1', [departmentId]);
    await h.pool.query('UPDATE users SET department_id = $1 WHERE id = $2', [departmentId, h.ids.employee]);

    const { id, version } = await draft();
    const refused = await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version } });
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields?.step).toBe('no_holder');

    // The GM/CFO fix the holder from the UI: the department manager is the person the stage resolves to.
    const set = await h.call('PATCH', `/departments/${departmentId}`, { token: tokens.cfo!, body: { managerUserId: h.ids.deptmanager } });
    expect(set.status).toBe(204);

    const again = await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version } });
    expect(again.status).toBe(204);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(after.body.status).toBe('IN_REVIEW');
    expect(after.body.pendingHolders.map((x: { id: string }) => x.id)).toContain(h.ids.deptmanager);
  });
});

describe('departments the GM/CFO create', () => {
  it('creates one with a manager and lists it back', async () => {
    const created = await h.call('POST', '/departments', {
      token: tokens.cfo!,
      body: { siteId: h.sites.F1, nameEn: 'Stores', nameAr: 'المخازن', managerUserId: h.ids.deptmanager },
    });
    expect(created.status).toBe(201);
    const list = await h.call('GET', '/departments', { token: tokens.cfo! });
    const row = list.body.items.find((d: { id: string }) => d.id === created.body.id);
    expect(row.nameEn).toBe('Stores');
    expect(row.managerUserId).toBe(h.ids.deptmanager);
  });

  it('refuses a department with an unknown factory', async () => {
    const r = await h.call('POST', '/departments', {
      token: tokens.cfo!,
      body: { siteId: '00000000-0000-4000-8000-000000000000', nameEn: 'Nowhere', nameAr: 'لا مكان', managerUserId: null },
    });
    expect(r.status).toBe(422);
    expect(r.body.error.fields?.siteId).toBe('unknown');
  });
});

describe('the configuration file', () => {
  it('imports back into the installation it was exported from', async () => {
    const exported = await h.call('GET', '/configuration/export', { token: tokens.cfo! });
    expect(exported.status).toBe(200);
    const imported = await h.call('POST', '/configuration/import', { token: tokens.cfo!, body: { file: exported.body, dryRun: false } });
    expect(imported.status).toBe(200);
  });

  it('carries a label key for every field, including the ones added on the canvas', async () => {
    const exported = await h.call('GET', '/configuration/export', { token: tokens.cfo! });
    const types = exported.body.documentTypes as { formSchema: { fields: { key: string; labelKey?: string }[] } }[];
    const fields = types.flatMap((t) => t.formSchema.fields);
    expect(fields.length).toBeGreaterThan(0);
    for (const f of fields) expect(typeof f.labelKey).toBe('string');
  });
});
