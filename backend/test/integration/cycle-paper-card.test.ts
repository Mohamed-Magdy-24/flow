import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A paper card names the paper it raises and marks where that paper is raised. It is not a stage:
 * nothing waits on it, no step is derived from it, and the two sides a call-paper card was drawn with
 * stay exactly as they were so nothing moves under a paper.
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
      code: 'CPC', nameEn: 'Paper card', nameAr: 'كارت ورقة',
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

describe('a paper card', () => {
  it('is saved as a card that raises a paper, and derives no stage', async () => {
    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: Canvas[] }).items.find((c) => c.id === workflowId)!;
    const trigger = mine.nodes.find((n) => n.kind === 'trigger')!;
    const first = mine.nodes.find((n) => n.kind === 'approval')!;
    const second = mine.nodes.filter((n) => n.kind === 'approval')[1]!;
    const paper: Node = {
      id: '00000000-0000-4000-8000-0000000000c1', kind: 'paper', label: 'The child paper', icon: 'circle',
      posX: 600, posY: 200, ownerKind: 'none', ownerRole: null,
      // Both sides kept as a call-paper card was drawn, with the unused one recorded.
      config: { documentTypeCode: 'CPC', unusedSide: 'false' },
    };
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: {
        nodes: [trigger, first, second, paper].map((n) => ({ ...n, ownerUserId: n.ownerUserId ?? null })),
        edges: [
          { from: trigger.id, to: first.id },
          { from: first.id, to: second.id },
          { from: paper.id, to: second.id, branch: 'true' },
          { from: paper.id, to: trigger.id, branch: 'false' },
        ],
      },
    });
    expect(saved.status).toBe(200);

    const steps = await h.pool.query('SELECT step_no, role_code FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    expect(steps.rows.map((r) => r.role_code)).toEqual(['dept_manager', 'factory_manager']);
    const card = await h.pool.query("SELECT step_no, config FROM cycle_nodes WHERE workflow_id = $1 AND kind = 'paper'", [workflowId]);
    expect(card.rowCount).toBe(1);
    expect(card.rows[0].step_no).toBeNull();
    expect(card.rows[0].config.documentTypeCode).toBe('CPC');
  }, 60_000);
});
