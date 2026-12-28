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
    // The manager really is unset here, so that is the reason the screen reads. Without it the
    // refusal cannot be told apart from a stage a rule blocked.
    expect(refused.body.error.fields?.reason).toBe('manager_unset');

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

describe('wiring a cycle canvas', () => {
  it('saves a link drawn between two cards, and keeps it', async () => {
    const listed = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    // The purchase-requisition cycle, so the voucher cycle's approval chain stays as seeded.
    const cycle = listed.body.items.find((c: { code: string }) => c.code.startsWith('PR')) ?? listed.body.items[1];
    const nodes = cycle.nodes as { id: string }[];
    const body = {
      nodes: (cycle.nodes as Record<string, unknown>[]).map((n) => ({
        id: n.id, kind: n.kind, label: n.label, icon: n.icon, posX: n.posX, posY: n.posY,
        ownerKind: n.ownerKind, ownerUserId: n.ownerUserId, ownerRole: n.ownerRole,
        stepNo: n.stepNo, config: n.config, condition: n.condition,
      })),
      edges: [...(cycle.edges as { from: string; to: string }[]).filter((e) => e.from !== nodes[0]!.id).map((e) => ({ from: e.from, to: e.to })), { from: nodes[0]!.id, to: nodes[2]!.id }],
    };
    const saved = await h.call('PUT', `/admin/cycles/${cycle.id}`, { token: tokens.cfo!, body });
    expect(saved.status).toBe(200);
    const stored = await h.pool.query('SELECT count(*)::int AS n FROM cycle_edges WHERE workflow_id = $1', [cycle.id]);
    expect(stored.rows[0].n).toBe((cycle.edges as unknown[]).length);
    const again = await h.call('PUT', `/admin/cycles/${cycle.id}`, { token: tokens.cfo!, body });
    expect(again.status).toBe(200);
    const steps = await h.pool.query('SELECT step_no FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [cycle.id]);
    expect(steps.rows.map((r) => r.step_no)).toEqual(steps.rows.map((_: unknown, i: number) => i + 1));
  });
});

describe('a stage that raises another paper', () => {
  it('writes the spawn the panel sets into the column the engine reads, and raises the paper', async () => {
    const listed = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const cycle = listed.body.items.find((c: { code: string }) => c.code === 'CDV_1') ?? listed.body.items[0];
    const nodes = cycle.nodes as Record<string, unknown>[];
    const first = nodes.find((n) => n.kind === 'approval' && n.stepNo === 1) as Record<string, unknown>;
    const body = {
      nodes: nodes.map((n) => ({
        id: n.id, kind: n.kind, label: n.label, icon: n.icon, posX: n.posX, posY: n.posY,
        ownerKind: n.ownerKind, ownerUserId: n.ownerUserId, ownerRole: n.ownerRole, stepNo: n.stepNo,
        condition: n.condition,
        config: n.id === first.id ? { ...(n.config as object), spawns: [{ typeCode: 'PR', required: true }] } : n.config,
      })),
      edges: (cycle.edges as { from: string; to: string }[]).map((e) => ({ from: e.from, to: e.to })),
    };
    // Saving the board stores a draft and the harness publishes it, so the column the engine
    // reads is written by the time the save call returns.
    const saved = await h.call('PUT', `/admin/cycles/${cycle.id}`, { token: tokens.cfo!, body });
    expect(saved.status).toBe(200);
    const column = await h.pool.query('SELECT spawns FROM cycle_nodes WHERE workflow_id = $1 AND step_no = 1', [cycle.id]);
    expect(column.rows[0].spawns).toEqual([{ typeCode: 'PR', required: true }]);

    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Spawn check', amount: '90.00', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } },
    });
    expect(created.status).toBe(201);
    const id = created.body.id as string;
    const v = (await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body.version as number;
    expect((await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: v } })).status).toBe(204);
    const v2 = (await h.call('GET', `/documents/${id}`, { token: tokens.employee! })).body.version as number;
    const approved = await h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: v2 } });
    expect(approved.status).toBe(204);
    const links = await h.pool.query('SELECT child_document_id FROM document_links WHERE parent_document_id = $1', [id]);
    expect(links.rowCount).toBe(1);
    const child = await h.pool.query('SELECT t.code FROM documents d JOIN document_types t ON t.id = d.doc_type_id WHERE d.id = $1', [links.rows[0].child_document_id]);
    expect(child.rows[0].code).toBe('PR');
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
