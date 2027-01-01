import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * His words are that the roles belong to the paper card, not the approval card. The paper card owns
 * the four stage lists when every stage already carries the same ones, so nothing widens; a board
 * whose stages differ keeps them per stage, and the card says so rather than one list pretending to
 * cover the others.
 */
let h: Harness;
const tokens: Record<string, string> = {};
let workflowId = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee']) tokens[key] = await h.login(key);
  const made = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code: 'CPM', nameEn: 'Paper matrix', nameAr: 'مصفوفة الورقة',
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
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  workflowId = (types.body as { items: { id: string; workflowId: string }[] }).items.find((x) => x.id === (made.body as { id: string }).id)!.workflowId;
}, 180_000);

afterAll(async () => { await h?.stop(); });

type Node = { id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerRole: string | null; ownerUserId?: string | null; config: Record<string, unknown> };
type Canvas = { id: string; nodes: Node[]; edges: { from: string; to: string; branch?: string | null }[] };

const matrix = { viewRoleCodes: ['accounts_admin'], editRoleCodes: ['accounts_manager'], viewUserIds: [], editUserIds: [] };

describe('the paper card owning the stage matrix', () => {
  it('gives every stage the paper card lists when the stages agree', async () => {
    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: Canvas[] }).items.find((c) => c.id === workflowId)!;
    const trigger = mine.nodes.find((n) => n.kind === 'trigger')!;
    const first = mine.nodes.find((n) => n.kind === 'approval')!;
    const second = mine.nodes.filter((n) => n.kind === 'approval')[1]!;
    const paper: Node = {
      id: '00000000-0000-4000-8000-0000000000d1', kind: 'paper', label: 'The paper', icon: 'circle',
      posX: 600, posY: 300, ownerKind: 'none', ownerRole: null, config: { documentTypeCode: 'CPM', stagePermissions: matrix },
    };
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: {
        nodes: [trigger, first, second, paper].map((n) => ({ ...n, ownerUserId: n.ownerUserId ?? null })),
        edges: [{ from: trigger.id, to: first.id }, { from: first.id, to: second.id }],
      },
    });
    expect(saved.status).toBe(200);
    const steps = await h.pool.query(
      'SELECT view_role_codes, edit_role_codes FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    expect(steps.rows.map((r) => [r.view_role_codes, r.edit_role_codes])).toEqual([
      [['accounts_admin'], ['accounts_manager']],
      [['accounts_admin'], ['accounts_manager']],
    ]);
  }, 60_000);

  it('leaves the stages alone when their lists differ', async () => {
    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: Canvas[] }).items.find((c) => c.id === workflowId)!;
    const first = mine.nodes.find((n) => n.kind === 'approval')!;
    // One stage gets a list of its own: the stages no longer agree, so the paper card stops owning them.
    const nodes = mine.nodes.map((n) => (n.id === first.id
      ? { ...n, config: { ...n.config, stagePermissions: { viewRoleCodes: ['cfo'], editRoleCodes: [], viewUserIds: [], editUserIds: [] } } }
      : { ...n, ownerUserId: n.ownerUserId ?? null }));
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, { token: tokens.cfo!, body: { nodes, edges: mine.edges } });
    expect(saved.status).toBe(200);
    const steps = await h.pool.query('SELECT view_role_codes FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    expect(steps.rows.map((r) => r.view_role_codes)).toEqual([['cfo'], ['accounts_admin']]);
  }, 60_000);
});
