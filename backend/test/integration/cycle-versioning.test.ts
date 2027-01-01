import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A cycle is a route papers walk. Editing it must never move a paper that is already on it: the paper
 * finishes on the route it started on, and the type moves to a new version of the cycle.
 */
let h: Harness;
const tokens: Record<string, string> = {};
let typeId = '';
let workflowId = '';
let paperId = '';

const stepOf = (roleCode: string) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : 'fixed_role',
  actionKind: 'approve',
});

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager', 'factorymanager']) tokens[key] = await h.login(key);
  const made = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code: 'CVX',
      nameEn: 'Versioning paper',
      nameAr: 'ورقة النسخ',
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'note', type: 'text', required: false, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
      steps: [stepOf('dept_manager'), stepOf('factory_manager')],
    },
  });
  expect(made.status).toBe(201);
  typeId = (made.body as { id: string }).id;
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const row = (types.body as { items: { id: string; workflowId: string }[] }).items.find((x) => x.id === typeId);
  workflowId = row!.workflowId;

  // The employee needs access to the new type before it can raise a paper of it.
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  const granted = await h.call('PUT', `/access/users/${(me.body as { id: string }).id}`, {
    token: tokens.cfo!,
    body: { typeCodes: ['CVX'], siteIds: [h.sites.F1] },
  });
  expect(granted.status).toBe(202);
  expect((await h.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);

  // A paper that has actually started on the route.
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CVX', siteId: h.sites.F1, summary: 'On the old route', amount: '10.00', currency: 'EGP', payload: {} },
  });
  expect(created.status).toBe(201);
  paperId = (created.body as { id: string }).id;
  const d = await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! });
  const sent = await h.call('POST', `/documents/${paperId}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
  expect(sent.status).toBe(204);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('editing a cycle that has papers on it', () => {
  it('gives the type a new version and leaves the paper on the route it started on', async () => {
    const before = await h.pool.query('SELECT workflow_id, status FROM documents WHERE id = $1', [paperId]);
    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: { id: string; nodes: { id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerRole: string | null; config: Record<string, unknown> }[]; edges: { from: string; to: string }[] }[] }).items.find((c) => c.id === workflowId);
    expect(mine).toBeTruthy();

    // One stage instead of two: the route really changes.
    const trigger = mine!.nodes.find((n) => n.kind === 'trigger')!;
    const approval = mine!.nodes.find((n) => n.kind === 'approval')!;
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: {
        nodes: [
          { id: trigger.id, kind: 'trigger', label: trigger.label, icon: trigger.icon, posX: trigger.posX, posY: trigger.posY, ownerKind: trigger.ownerKind, ownerRole: trigger.ownerRole, config: trigger.config },
          { id: approval.id, kind: 'approval', label: approval.label, icon: approval.icon, posX: approval.posX, posY: approval.posY, ownerKind: 'role', ownerRole: 'cfo', config: {} },
        ],
        edges: [{ from: trigger.id, to: approval.id }],
      },
    });
    expect(saved.status).toBe(200);
    // The save stores a draft and the harness publishes it; publishing is the step that versions
    // the route and moves the type onto the new workflow.
    const moved = await h.pool.query('SELECT workflow_id FROM document_types WHERE id = $1', [typeId]);
    const newWorkflowId = moved.rows[0].workflow_id as string;
    expect(newWorkflowId).not.toBe(workflowId);

    const after = await h.pool.query('SELECT workflow_id FROM documents WHERE id = $1', [paperId]);
    expect(after.rows[0].workflow_id).toBe(before.rows[0].workflow_id);

    const type = await h.pool.query('SELECT workflow_id FROM document_types WHERE id = $1', [typeId]);
    expect(type.rows[0].workflow_id).toBe(newWorkflowId);

    // The old route is intact, stage for stage.
    const oldSteps = await h.pool.query('SELECT role_code FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    expect(oldSteps.rows.map((r) => r.role_code)).toEqual(['dept_manager', 'factory_manager']);
    const newSteps = await h.pool.query('SELECT role_code FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [newWorkflowId]);
    expect(newSteps.rows.map((r) => r.role_code)).toEqual(['cfo']);
  }, 60_000);

  it('raises a paper after the edit on the new route, while the paper in flight advances on its own', async () => {
    // A paper raised after the edit: the type has moved, so this one starts on the new route.
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CVX', siteId: h.sites.F1, summary: 'Raised after the edit', amount: '12.00', currency: 'EGP', payload: {} },
    });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const fresh = await h.pool.query('SELECT workflow_id FROM documents WHERE id = $1', [created.body.id]);
    expect(fresh.rows[0].workflow_id).not.toBe(workflowId);

    // The paper already in flight still walks its own route: its first stage is the department manager's,
    // which the new route does not even have.
    const before = await h.call('GET', `/documents/${paperId}`, { token: tokens.deptmanager! });
    expect(before.body.currentStep).toBe(1);
    const acted = await h.call('POST', `/documents/${paperId}/approve`, { token: tokens.deptmanager!, body: { version: before.body.version } });
    expect(acted.status, JSON.stringify(acted.body)).toBe(204);
    const after = await h.call('GET', `/documents/${paperId}`, { token: tokens.deptmanager! });
    expect(after.body.status).toBe('IN_REVIEW');
    expect(after.body.currentStep).toBe(2);
    const stillOld = await h.pool.query('SELECT workflow_id FROM documents WHERE id = $1', [paperId]);
    expect(stillOld.rows[0].workflow_id).toBe(workflowId);
  }, 60_000);

  it('lets an edit to the type apply to new papers while the paper in flight finishes as it started', async () => {
    const beforeEdit = await h.call('GET', `/documents/${paperId}`, { token: tokens.deptmanager! });
    const edited = await h.call('PUT', `/admin/document-types/${typeId}`, {
      token: tokens.cfo!,
      body: {
        nameEn: 'Versioning paper',
        nameAr: 'ورقة النسخ',
        creatorRoles: ['standard_user'],
        amountRequired: false,
        minAttachments: 0,
        enabled: true,
        terminalState: 'APPROVED',
        fields: [
          { key: 'note', type: 'text', required: false, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' },
          { key: 'addedLater', type: 'text', required: false, labelKey: 'custom.addedLater', labelEn: 'Added later', labelAr: 'أضيف لاحقًا' },
        ],
        steps: [stepOf('cfo')],
      },
    });
    expect(edited.status, JSON.stringify(edited.body)).toBe(200);

    // The paper in flight did not change shape: same revision, no field it never had, same route.
    const afterEdit = await h.call('GET', `/documents/${paperId}`, { token: tokens.deptmanager! });
    expect(afterEdit.body.revision).toBe(beforeEdit.body.revision);
    expect(afterEdit.body.payload.addedLater).toBeUndefined();
    const route = await h.pool.query('SELECT workflow_id FROM documents WHERE id = $1', [paperId]);
    expect(route.rows[0].workflow_id).toBe(workflowId);

    // And it finishes on the route it started on: the second stage of the old route approves it.
    const finished = await h.call('POST', `/documents/${paperId}/approve`, { token: tokens.factorymanager!, body: { version: afterEdit.body.version } });
    expect(finished.status, JSON.stringify(finished.body)).toBe(204);
    const done = await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! });
    expect(done.body.status).toBe('APPROVED');
  }, 60_000);

  it('saves a board that only moved cards without making a version', async () => {
    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const current = (canvas.body as { items: { id: string; nodes: { id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerRole: string | null; config: Record<string, unknown> }[]; edges: { from: string; to: string }[] }[] }).items.find((c) => c.nodes.length > 0 && c.id !== workflowId);
    const nodes = current!.nodes.map((n) => ({ ...n, posX: n.posX + 40, posY: n.posY + 20 }));
    const saved = await h.call('PUT', `/admin/cycles/${current!.id}`, { token: tokens.cfo!, body: { nodes, edges: current!.edges } });
    expect(saved.status).toBe(200);
    expect((saved.body as { id: string }).id).toBe(current!.id);
  }, 60_000);
});
