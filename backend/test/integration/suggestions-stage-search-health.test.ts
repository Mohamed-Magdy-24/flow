import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'accountant', 'supervisor', 'cfo']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => {
  await h?.stop();
});

async function submittedPaper(): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee,
    body: {
      typeCode: 'CDV', siteId: h.sites.F1, summary: 'Zebraquill supplier payment', amount: '777001.50', currency: 'EGP',
      payload: { payee: 'Delta', paymentMethod: 'transfer', purpose: 'Stage matrix search health' },
    },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const draft = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
  const submitted = await h.call('POST', `/documents/${id}/submit`, {
    token: tokens.employee,
    body: { version: draft.body.version },
  });
  expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
  return id;
}

describe('suggestions #41/#28/#46', () => {
  it('stage matrix: viewer opens but cannot edit or approve; named editor edits content only', async () => {
    const id = await submittedPaper();
    // A BNF colleague with no part in this paper: no way in before the matrix.
    const outsider = await h.pool.query(
      `INSERT INTO users (email, full_name, password_hash)
       SELECT 'outsider@flow.test', 'Outsider Colleague', password_hash FROM users WHERE id = $1
       RETURNING id`,
      [h.ids.employee],
    );
    const outsiderId = outsider.rows[0].id as string;
    await h.pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'standard_user'`,
      [outsiderId],
    );
    await h.pool.query('INSERT INTO user_sites (user_id, site_id) VALUES ($1, $2)', [outsiderId, h.sites.F1]);
    tokens.outsider = await h.login('outsider');
    expect((await h.call('GET', `/documents/${id}`, { token: tokens.outsider })).status).toBe(404);
    expect((await h.call('GET', '/search?q=Zebraquill', { token: tokens.outsider })).body.items).toEqual([]);

    const doc = await h.pool.query('SELECT workflow_id, current_step FROM documents WHERE id = $1', [id]);
    await h.pool.query(
      `UPDATE workflow_steps SET view_role_codes = ARRAY['accountant'], view_user_ids = ARRAY[$4::uuid], edit_user_ids = ARRAY[$3::uuid]
        WHERE workflow_id = $1 AND step_no = $2`,
      [doc.rows[0].workflow_id, doc.rows[0].current_step, h.ids.supervisor, outsiderId],
    );

    const viewer = await h.call('GET', `/documents/${id}`, { token: tokens.outsider });
    expect(viewer.status, JSON.stringify(viewer.body)).toBe(200);
    expect(viewer.body.myStageAccess).toEqual({ view: true, edit: false });
    expect(viewer.body.currentStagePermissions.viewRoleCodes).toEqual(['accountant']);
    expect(viewer.body.actions.edit).toBe(false);
    expect(viewer.body.actions.approve).toBe(false);
    const refusedEdit = await h.call('PATCH', `/documents/${id}`, {
      token: tokens.outsider,
      body: { version: viewer.body.version, summary: 'Viewer rewrite', amount: '777001.50', currency: 'EGP', payload: viewer.body.payload },
    });
    expect(refusedEdit.status).toBe(403);

    const editor = await h.call('GET', `/documents/${id}`, { token: tokens.supervisor });
    expect(editor.status, JSON.stringify(editor.body)).toBe(200);
    expect(editor.body.myStageAccess).toEqual({ view: true, edit: true });
    expect(editor.body.actions.edit).toBe(true);
    expect(editor.body.actions.approve).toBe(false);
    const edited = await h.call('PATCH', `/documents/${id}`, {
      token: tokens.supervisor,
      body: { version: editor.body.version, summary: 'Zebraquill supplier payment corrected', amount: '777001.50', currency: 'EGP', payload: editor.body.payload },
    });
    expect(edited.status, JSON.stringify(edited.body)).toBe(204);
    const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
    expect(after.body.summary).toBe('Zebraquill supplier payment corrected');
    // Still waiting at the same stage: editing never decides.
    expect(after.body.status).toBe('IN_REVIEW');
    expect(after.body.currentStep).toBe(doc.rows[0].current_step);

    // Attachment the search test matches on.
    await h.pool.query(
      `INSERT INTO attachments (document_id, file_name, mime_type, byte_size, storage_key, sha256, uploaded_by)
       VALUES ($1, 'zebraquill-invoice.pdf', 'application/pdf', 10, 'test/zebraquill', repeat('a', 64), $2)`,
      [id, h.ids.employee],
    );
    (globalThis as { paperId?: string }).paperId = id;
  });

  it('canvas save derives the matrix onto the runtime step and reads it back', async () => {
    const cycles = (await h.call('GET', '/admin/cycles', { token: tokens.cfo })).body as {
      items: { id: string; code: string }[];
    };
    const full = cycles.items.find((cycle) => cycle.code === 'FULL_9')!;
    const copy = await h.call('POST', `/admin/cycles/${full.id}/copy`, { token: tokens.cfo, body: {} });
    expect(copy.status, JSON.stringify(copy.body)).toBe(200);
    const saved = await h.call('PUT', `/admin/cycles/${copy.body.id}`, {
      token: tokens.cfo,
      body: {
        nodes: [
          { id: 'n1', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 120, ownerKind: 'none', config: {} },
          {
            id: 'n2', kind: 'approval', label: 'CFO', icon: 'check', posX: 320, posY: 120, ownerKind: 'role', ownerRole: 'cfo',
            config: { stagePermissions: { viewRoleCodes: ['accountant'], editRoleCodes: [], viewUserIds: [], editUserIds: [h.ids.supervisor] } },
          },
        ],
        edges: [{ from: 'n1', to: 'n2' }],
      },
    });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    const approval = (saved.body.nodes as { kind: string; config: { stagePermissions?: unknown } }[]).find((n) => n.kind === 'approval')!;
    expect(approval.config.stagePermissions).toEqual({
      viewRoleCodes: ['accountant'], editRoleCodes: [], viewUserIds: [], editUserIds: [h.ids.supervisor],
    });
    const steps = await h.pool.query(
      'SELECT view_role_codes, edit_user_ids FROM workflow_steps WHERE workflow_id = $1',
      [copy.body.id],
    );
    expect(steps.rows[0].view_role_codes).toEqual(['accountant']);
    expect(steps.rows[0].edit_user_ids).toEqual([h.ids.supervisor]);

    const badRole = await h.call('PUT', `/admin/cycles/${copy.body.id}`, {
      token: tokens.cfo,
      body: {
        nodes: [
          { id: 'n1', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 120, ownerKind: 'none', config: {} },
          {
            id: 'n2', kind: 'approval', label: 'CFO', icon: 'check', posX: 320, posY: 120, ownerKind: 'role', ownerRole: 'cfo',
            config: { stagePermissions: { viewRoleCodes: ['no_such_role'], editRoleCodes: [], viewUserIds: [], editUserIds: [] } },
          },
        ],
        edges: [{ from: 'n1', to: 'n2' }],
      },
    });
    expect(badRole.status).toBe(422);
  });

  it('global search matches number/summary/amount/person/attachment without leaking', async () => {
    const id = (globalThis as { paperId?: string }).paperId!;
    const bySummary = await h.call('GET', '/search?q=Zebraquill', { token: tokens.employee });
    expect(bySummary.status, JSON.stringify(bySummary.body)).toBe(200);
    expect(bySummary.body.items.map((item: { id: string }) => item.id)).toContain(id);
    expect(bySummary.body.items[0].matchedOn).toContain('summary');

    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee });
    const byNumber = await h.call('GET', `/search?q=${encodeURIComponent(detail.body.number)}`, { token: tokens.cfo });
    expect(byNumber.body.items[0].id).toBe(id);
    expect(byNumber.body.items[0].matchedOn).toContain('number');

    const byAmount = await h.call('GET', '/search?q=777001.50', { token: tokens.cfo });
    expect(byAmount.body.items.map((item: { id: string }) => item.id)).toContain(id);
    expect(byAmount.body.items.find((item: { id: string }) => item.id === id).matchedOn).toContain('amount');

    const byPerson = await h.call('GET', '/search?q=Hana%20Employee', { token: tokens.cfo });
    expect(byPerson.body.items.map((item: { id: string }) => item.id)).toContain(id);

    // The stage viewer finds it by its attachment name.
    const byAttachment = await h.call('GET', '/search?q=zebraquill-invoice', { token: tokens.outsider });
    expect(byAttachment.body.items.map((item: { id: string }) => item.id)).toContain(id);
    expect(byAttachment.body.items.find((item: { id: string }) => item.id === id).attachmentName).toBe('zebraquill-invoice.pdf');

    // Another factory's employee gets nothing: no existence leak.
    const leaked = await h.call('GET', '/search?q=Zebraquill', { token: tokens.employee2 });
    expect(leaked.status).toBe(200);
    expect(leaked.body.items).toEqual([]);
    const leakedAmount = await h.call('GET', '/search?q=777001.50', { token: tokens.employee2 });
    expect(leakedAmount.body.items).toEqual([]);
  });

  it('cycle health is dashboard-scoped and reports the blocking stage from real papers', async () => {
    expect((await h.call('GET', '/dashboards/cycle-health?months=6', { token: tokens.employee })).status).toBe(403);
    const health = await h.call('GET', '/dashboards/cycle-health?months=6', { token: tokens.cfo });
    expect(health.status, JSON.stringify(health.body)).toBe(200);
    const cdv = (health.body.items as { typeCode: string | null }[]).find((item) => item.typeCode === 'CDV') as unknown as {
      pending: number;
      submitted: number;
      blockingStage: { stepNo: number; pending: number } | null;
      stages: { stepNo: number; pending: number }[];
      returnRate: { submitted: number; rate: number | null };
    };
    expect(cdv).toBeTruthy();
    expect(cdv.submitted).toBeGreaterThanOrEqual(1);
    expect(cdv.pending).toBeGreaterThanOrEqual(1);
    expect(cdv.blockingStage?.pending).toBeGreaterThanOrEqual(1);
    expect(cdv.stages.length).toBeGreaterThan(1);
    expect(cdv.returnRate.submitted).toBe(cdv.submitted);
  });
});
