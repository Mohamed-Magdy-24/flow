import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A stage asks a person, not a value. He asked for approval to have two states, true and false, so a
 * signing or review stage can send an approved paper on and a returned one back - without inventing a
 * field condition to hang the two sides on. The false side names who receives the returned paper.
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
      code: 'CDO', nameEn: 'Two outcomes', nameAr: 'نتيجتان',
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

type Node = { id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerRole: string | null; ownerUserId?: string | null; config: Record<string, unknown>; condition?: unknown };
type Canvas = { id: string; nodes: Node[]; edges: { from: string; to: string; branch?: string | null }[] };

describe('a stage with two outcomes and no condition', () => {
  it('saves, and the false side says where a returned paper goes', async () => {
    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: Canvas[] }).items.find((c) => c.id === workflowId)!;
    const trigger = mine.nodes.find((n) => n.kind === 'trigger')!;
    const card = (kind: string, role: string, y: number, id: string): Node => ({
      id, kind, label: role, icon: 'circle', posX: 200, posY: y, ownerKind: 'role', ownerRole: role, config: {},
    });
    const sign = card('sign', 'dept_manager', 100, '00000000-0000-4000-8000-0000000000b1');
    const review = card('review', 'factory_manager', 260, '00000000-0000-4000-8000-0000000000b2');
    const back = card('action', 'accounts_admin', 420, '00000000-0000-4000-8000-0000000000b3');
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: {
        nodes: [trigger, sign, review, back].map((n) => ({ ...n, ownerUserId: n.ownerUserId ?? null })),
        edges: [
          { from: trigger.id, to: sign.id },
          { from: sign.id, to: review.id, branch: 'true' },
          { from: sign.id, to: back.id, branch: 'false' },
          { from: review.id, to: back.id },
        ],
      },
    });
    expect(saved.status).toBe(200);

    const steps = await h.pool.query(
      'SELECT step_no, role_code, return_to FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    expect(steps.rows.map((r) => r.role_code)).toEqual(['dept_manager', 'factory_manager']);
    // Approved goes on; returned goes to the card the false side names, and that card is held by
    // accounts_admin, so the paper goes back there rather than to whoever raised it.
    expect(steps.rows[0].return_to).toBe('accounts_admin');
  }, 60_000);
});
