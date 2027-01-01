import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A stage inserted above a paper that is waiting must not move the paper. The paper is tied to a
 * stage number, not to a stage, so a board that renumbers under it would hand the paper to a
 * different holder with different rules while the screen still says it is where it was.
 */
let h: Harness;
const tokens: Record<string, string> = {};
let typeId = '';
let workflowId = '';
let paperId = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager', 'factorymanager']) tokens[key] = await h.login(key);
  const made = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code: 'CIN', nameEn: 'In-flight paper', nameAr: 'ورقة في الطريق',
      creatorRoles: ['standard_user'], amountRequired: false, minAttachments: 0, enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'note', type: 'text', required: false, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
      steps: [
        { roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve' },
        { roleCode: 'factory_manager', resolver: 'fixed_role', actionKind: 'approve' },
      ],
    },
  });
  expect(made.status).toBe(201);
  typeId = (made.body as { id: string }).id;
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  workflowId = (types.body as { items: { id: string; workflowId: string }[] }).items.find((x) => x.id === typeId)!.workflowId;

  const me = await h.call('GET', '/me', { token: tokens.employee! });
  const granted = await h.call('PUT', `/access/users/${(me.body as { id: string }).id}`, {
    token: tokens.cfo!, body: { typeCodes: ['CIN'], siteIds: [h.sites.F1] },
  });
  expect(granted.status).toBe(202);
  expect((await h.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);

  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CIN', siteId: h.sites.F1, summary: 'Waiting at the first stage', amount: '10.00', currency: 'EGP', payload: {} },
  });
  expect(created.status).toBe(201);
  paperId = (created.body as { id: string }).id;
  const d = await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! });
  expect((await h.call('POST', `/documents/${paperId}/submit`, { token: tokens.employee!, body: { version: d.body.version } })).status).toBe(204);
}, 180_000);

afterAll(async () => { await h?.stop(); });

type Node = { id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerRole: string | null; ownerUserId?: string | null; config: Record<string, unknown> };
type Canvas = { id: string; nodes: Node[]; edges: { from: string; to: string }[] };

const stageOf = async (): Promise<{ workflow_id: string; current_step: number | null; role: string | null }> => {
  const r = await h.pool.query(
    `SELECT d.workflow_id, d.current_step, s.role_code AS role
       FROM documents d
       LEFT JOIN workflow_steps s ON s.workflow_id = d.workflow_id AND s.step_no = d.current_step
      WHERE d.id = $1`, [paperId]);
  return { workflow_id: r.rows[0].workflow_id as string, current_step: r.rows[0].current_step as number | null, role: r.rows[0].role as string | null };
};

describe('a stage inserted above a paper that is waiting', () => {
  it('leaves the paper on the stage and with the holder it had', async () => {
    const before = await stageOf();
    expect(before.current_step).toBe(1);
    expect(before.role).toBe('dept_manager');

    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: Canvas[] }).items.find((c) => c.id === workflowId)!;
    const trigger = mine.nodes.find((n) => n.kind === 'trigger')!;
    const approval = mine.nodes.find((n) => n.kind === 'approval')!;
    // A new stage above the one the paper is waiting at: every number after it shifts by one.
    const inserted: Node = {
      id: '00000000-0000-4000-8000-000000000001', kind: 'approval', label: 'Inserted above', icon: 'circle',
      posX: approval.posX, posY: approval.posY - 120, ownerKind: 'role', ownerRole: 'gm', config: {},
    };
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: {
        nodes: [trigger, inserted, approval].map((n) => ({ ...n, ownerUserId: n.ownerUserId ?? null })),
        edges: [{ from: trigger.id, to: inserted.id }, { from: inserted.id, to: approval.id }],
      },
    });
    expect(saved.status).toBe(200);

    const after = await stageOf();
    // Either the paper keeps its own route (a new version) or the board was saved where it stood.
    // What it must never do is stand on a different stage with a different holder.
    expect(after.role).toBe('dept_manager');
    if (after.workflow_id === before.workflow_id) {
      expect(after.current_step).toBe(before.current_step);
    }
  }, 60_000);
});
