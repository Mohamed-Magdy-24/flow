import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'finance', 'cfo', 'gm']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

interface Node { id: string; kind: string; label: string; stepNo: number | null; ownerRole: string | null }
interface Cycle { id: string; code: string; stepCount: number; nodes: Node[]; edges: { from: string; to: string }[] }

describe('the cycle canvas', () => {
  it('starts every existing cycle as a canvas with a trigger and its steps in order', async () => {
    const r = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    expect(r.status).toBe(200);
    const cycles = (r.body as { items: Cycle[] }).items;
    expect(cycles.length).toBeGreaterThan(0);
    const cdv = cycles.find((c) => c.code === 'FULL_9')!;
    expect(cdv.nodes.some((n) => n.kind === 'trigger')).toBe(true);
    expect(cdv.stepCount).toBeGreaterThan(1);
    expect(cdv.edges.length).toBeGreaterThan(0);
  });

  it('is only for the CFO and GM', async () => {
    expect((await h.call('GET', '/admin/cycles', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('GET', '/admin/cycles', { token: tokens.finance! })).status).toBe(403);
  });

  it('saves the whole canvas and derives the runtime steps from the order the edges walk', async () => {
    const cycles = (await h.call('GET', '/admin/cycles', { token: tokens.cfo! })).body as { items: Cycle[] };
    const full = cycles.items.find((c) => c.code === 'FULL_9')!;
    const save = await h.call('PUT', `/admin/cycles/${full.id}`, {
      token: tokens.cfo!,
      body: {
        nodes: [
          { id: 'n1', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 120, ownerKind: 'none', config: {} },
          { id: 'n2', kind: 'approval', label: 'Department manager', icon: 'check', posX: 280, posY: 120, ownerKind: 'role', ownerRole: 'dept_manager', config: { requiresSignature: true } },
          { id: 'n3', kind: 'approval', label: 'CFO', icon: 'check', posX: 520, posY: 120, ownerKind: 'role', ownerRole: 'cfo', config: {} },
          { id: 'n4', kind: 'action', label: 'Treasury pays', icon: 'coins', posX: 760, posY: 120, ownerKind: 'role', ownerRole: 'treasury_manager', config: {} },
        ],
        edges: [{ from: 'n1', to: 'n2' }, { from: 'n2', to: 'n3' }, { from: 'n3', to: 'n4' }],
      },
    });
    expect(save.status).toBe(200);
    // The save stores a draft and the harness publishes it, so the derived steps are read back
    // from the live cycle rather than from the save response.
    const live = (await h.call('GET', '/admin/cycles', { token: tokens.cfo! })).body as { items: Cycle[] };
    const saved = live.items.find((c) => c.id === full.id)!;
    expect(saved.nodes).toHaveLength(4);
    expect(saved.edges).toHaveLength(3);
    const approvals = saved.nodes.filter((n) => n.kind === 'approval').sort((a, b) => (a.stepNo ?? 0) - (b.stepNo ?? 0));
    expect(approvals.map((n) => n.ownerRole)).toEqual(['dept_manager', 'cfo']);
    expect(approvals.map((n) => n.stepNo)).toEqual([1, 2]);
    // The runtime follows the canvas: the same two stages, in that order.
    const steps = await h.pool.query('SELECT step_no, role_code FROM workflow_steps WHERE workflow_id = $1 ORDER BY step_no', [full.id]);
    expect(steps.rows.map((r) => r.role_code)).toEqual(['dept_manager', 'cfo']);
  });

  it('keeps the document type canvas in step with the type it belongs to', async () => {
    const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const cdv = (types.body as { items: { id: string; code: string }[] }).items.find((t) => t.code === 'CDV')!;
    const canvas = await h.call('GET', `/admin/document-types/${cdv.id}/canvas`, { token: tokens.cfo! });
    expect(canvas.status).toBe(200);
    const current = canvas.body as Cycle;
    expect(current.nodes.map((n) => n.kind).sort()).toEqual(['attachment', 'cycle_link', 'field_group']);
    const saved = await h.call('PUT', `/admin/document-types/${cdv.id}/canvas`, {
      token: tokens.cfo!,
      body: {
        nodes: [
          { id: 'f1', kind: 'field_group', label: 'Payee and purpose', icon: 'list', posX: 40, posY: 100, ownerKind: 'none', config: { amountRequired: true, fields: [{ key: 'payee', type: 'text', required: true, labelEn: 'Payee', labelAr: 'المستفيد' }] } },
          { id: 'a1', kind: 'attachment', label: 'Attachments', icon: 'paperclip', posX: 300, posY: 100, ownerKind: 'none', config: { minAttachments: 1 } },
        ],
        edges: [{ from: 'f1', to: 'a1' }],
      },
    });
    expect(saved.status).toBe(200);
    const row = await h.pool.query('SELECT form_schema, min_attachments FROM document_types WHERE id = $1', [cdv.id]);
    expect(row.rows[0].min_attachments).toBe(1);
    expect((row.rows[0].form_schema as { amountRequired: boolean }).amountRequired).toBe(true);
    expect((row.rows[0].form_schema as { fields: { key: string }[] }).fields.map((f) => f.key)).toEqual(['payee']);
  });

  it('rejects an edge that points at a node which is not on the canvas', async () => {
    const cycles = (await h.call('GET', '/admin/cycles', { token: tokens.cfo! })).body as { items: Cycle[] };
    const cdv = cycles.items.find((c) => c.code === 'FULL_9')!;
    const bad = await h.call('PUT', `/admin/cycles/${cdv.id}`, {
      token: tokens.cfo!,
      body: { nodes: [{ kind: 'trigger', label: 'Start', icon: 'send', posX: 0, posY: 0, ownerKind: 'none', config: {} }], edges: [{ from: '00000000-0000-4000-8000-000000000001', to: '00000000-0000-4000-8000-000000000002' }] },
    });
    expect(bad.status).toBe(422);
  });
});
