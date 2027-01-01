import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A link between two papers remembers the stage it was made at (document_links.node_id). The board
 * save rewrites every node, and the column is ON DELETE SET NULL, so the stage is silently forgotten
 * on any save - draft or publish. Once call-paper is removed that row is the only record of where the
 * child was raised, so it has to survive a save that does not change the route.
 */
let h: Harness;
const tokens: Record<string, string> = {};
let typeId = '';
let workflowId = '';
let parentId = '';
let childId = '';
let nodeId = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee']) tokens[key] = await h.login(key);
  const made = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code: 'CLK', nameEn: 'Linked paper', nameAr: 'ورقة مرتبطة',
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
    token: tokens.cfo!, body: { typeCodes: ['CLK'], siteIds: [h.sites.F1] },
  });
  expect((await h.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  const raise = async (summary: string) => {
    const r = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CLK', siteId: h.sites.F1, summary, amount: '10.00', currency: 'EGP', payload: {} },
    });
    expect(r.status).toBe(201);
    return (r.body as { id: string }).id;
  };
  parentId = await raise('The paper that raises another');
  childId = await raise('The paper it raises');
  const node = await h.pool.query("SELECT id FROM cycle_nodes WHERE workflow_id = $1 AND kind = 'approval' ORDER BY step_no LIMIT 1", [workflowId]);
  nodeId = node.rows[0].id as string;
  await h.pool.query(
    'INSERT INTO document_links (parent_document_id, child_document_id, node_id, required) VALUES ($1,$2,$3,true)',
    [parentId, childId, nodeId],
  );
}, 180_000);

afterAll(async () => { await h?.stop(); });

type Node = { id: string; kind: string; label: string; icon: string; posX: number; posY: number; ownerKind: string; ownerRole: string | null; ownerUserId?: string | null; config: Record<string, unknown> };
type Canvas = { id: string; nodes: Node[]; edges: { from: string; to: string }[] };

describe('a link between two papers remembers its stage', () => {
  it('keeps the stage when the board is saved without changing the route', async () => {
    const before = await h.pool.query('SELECT node_id FROM document_links WHERE parent_document_id = $1', [parentId]);
    expect(before.rows[0].node_id).toBe(nodeId);

    const canvas = await h.call('GET', '/admin/cycles', { token: tokens.cfo! });
    const mine = (canvas.body as { items: Canvas[] }).items.find((c) => c.id === workflowId)!;
    const saved = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: {
        nodes: mine.nodes.map((n) => ({ ...n, posX: n.posX + 10, ownerUserId: n.ownerUserId ?? null })),
        edges: mine.edges,
      },
    });
    expect(saved.status).toBe(200);

    const after = await h.pool.query('SELECT node_id FROM document_links WHERE parent_document_id = $1', [parentId]);
    expect(after.rows[0].node_id).toBe(nodeId);
  }, 60_000);
});
