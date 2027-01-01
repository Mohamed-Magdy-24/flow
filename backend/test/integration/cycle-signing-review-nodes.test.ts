import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A signing stage and a review stage are the same step to the engine and differ in one thing: a
 * signing stage cannot be decided without a signature. They are separate cards so the board says
 * which ask it is, instead of a checkbox inside one card's config.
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
      code: 'CSR', nameEn: 'Signed and reviewed', nameAr: 'موقّعة ومراجعة',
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
type Canvas = { id: string; nodes: Node[]; edges: { from: string; to: string }[] };

describe('a signing card and a review card', () => {
  it('derive the same step kind, and differ in whether the holder must sign', async () => {
    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: Canvas[] }).items.find((c) => c.id === workflowId)!;
    const trigger = mine.nodes.find((n) => n.kind === 'trigger')!;
    const card = (kind: string, role: string, y: number): Node => ({
      id: `00000000-0000-4000-8000-00000000001${kind === 'sign' ? '1' : '2'}`,
      kind, label: kind === 'sign' ? 'Signature' : 'Review', icon: 'circle',
      posX: 200, posY: y, ownerKind: 'role', ownerRole: role, config: {},
    });
    const sign = card('sign', 'dept_manager', 100);
    const review = card('review', 'factory_manager', 260);
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: {
        nodes: [trigger, sign, review].map((n) => ({ ...n, ownerUserId: n.ownerUserId ?? null })),
        edges: [{ from: trigger.id, to: sign.id }, { from: sign.id, to: review.id }],
      },
    });
    expect(saved.status).toBe(200);

    const steps = await h.pool.query(
      'SELECT step_no, role_code, action_kind, requires_signature FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no',
      [workflowId],
    );
    expect(steps.rows.map((r) => [r.role_code, r.action_kind, r.requires_signature])).toEqual([
      ['dept_manager', 'approve', true],
      ['factory_manager', 'approve', false],
    ]);
  }, 60_000);

  it('keeps a card saved before the split working, with the choice it was given', async () => {
    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: Canvas[] }).items.find((c) => c.id === workflowId)!;
    const approval = mine.nodes.find((n) => n.kind === 'sign')!;
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: {
        nodes: mine.nodes.map((n) => (n.id === approval.id
          ? { ...n, kind: 'approval', config: { ...n.config, requiresSignature: true } }
          : { ...n, ownerUserId: n.ownerUserId ?? null })),
        edges: mine.edges,
      },
    });
    expect(saved.status).toBe(200);
    const steps = await h.pool.query(
      'SELECT requires_signature FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [workflowId]);
    expect(steps.rows.map((r) => r.requires_signature)).toEqual([true, false]);
  }, 60_000);
});
