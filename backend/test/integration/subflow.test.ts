import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A subflow stage invokes another paper type's cycle from inside a canvas: the parent waits
 * there, a linked paper of the invoked type is raised for the writer, and that paper's outcome
 * routes the parent down the true side (it completed) or the false side (it was returned,
 * withdrawn or cancelled). Built through the admin API, as the GM and CFO build it.
 */
let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'accountsmanager', 'accountant', 'cfo']) {
    tokens[key] = await h.login(key);
  }
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const granted: string[] = [];
const step = (roleCode: string, resolver: string) => ({
  roleCode,
  resolver,
  actionKind: 'approve',
  returnTo: 'creator',
  requiresSignature: false,
});

async function makeType(code: string, steps: unknown[]) {
  const r = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code,
      nameEn: `Test ${code}`,
      nameAr: `اختبار ${code}`,
      creatorRoles: ['standard_user'],
      amountRequired: true,
      minAttachments: 0,
      enabled: true,
      requiresSignature: false,
      allowSelfPayment: false,
      fields: [{ key: 'item', type: 'text', required: true, labelKey: 'custom.item' }],
      terminalState: 'APPROVED',
      steps,
      statuses: [],
    },
  });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  granted.push(code);
  const grant = await h.call('PUT', `/access/users/${me.body.id}`, {
    token: tokens.cfo!,
    body: { typeCodes: granted, siteIds: [h.sites.F1] },
  });
  expect(grant.status).toBe(204);
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  return types.body.items.find((t: { code: string }) => t.code === code) as { id: string; workflowId: string };
}

interface Card {
  label: string;
  kind?: string;
  role?: string;
  config?: Record<string, unknown>;
}

async function saveCycleRaw(workflowId: string, cards: Card[], edges: { from: string; to: string; branch?: 'true' | 'false' }[]) {
  const nodes = [
    { id: 'trigger', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 40, ownerKind: 'none', ownerRole: null, stepNo: null, config: {}, condition: null },
    ...cards.map((card, i) => ({
      id: card.label,
      kind: card.kind ?? 'approval',
      label: card.label,
      icon: 'check',
      posX: 340 + i * 320,
      posY: 40,
      ownerKind: card.role ? 'role' : 'none',
      ownerRole: card.role ?? null,
      stepNo: null,
      config: card.config ?? {},
      condition: null,
    })),
  ];
  return h.call('PUT', `/admin/cycles/${workflowId}`, {
    token: tokens.cfo!,
    body: { nodes, edges: edges.map((e) => ({ from: e.from, to: e.to, branch: e.branch ?? null })) },
  });
}

async function saveCycle(workflowId: string, cards: Card[], edges: { from: string; to: string; branch?: 'true' | 'false' }[]) {
  const r = await saveCycleRaw(workflowId, cards, edges);
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body as { nodes: { label: string; kind: string; stepNo: number | null }[] };
}

const detail = async (id: string, as = 'employee') => (await h.call('GET', `/documents/${id}`, { token: tokens[as]! })).body;

async function act(id: string, as: string, action: string, extra: Record<string, unknown> = {}) {
  const d = await detail(id, as);
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: d.version, ...extra } });
}

async function draft(typeCode: string) {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode, siteId: h.sites.F1, summary: 'Stationery for the finance office', amount: '12000.00', currency: 'EGP', payload: { item: 'Stationery' } },
  });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
}

const childOf = async (parentId: string) => {
  const links = await h.call('GET', `/documents/${parentId}/links`, { token: tokens.employee! });
  expect(links.body.children).toHaveLength(1);
  return links.body.children[0] as { childId: string; childTypeCode: string; kind: string; resolvedBranch: string | null };
};

describe('a subflow stage invoking another paper type', () => {
  it('waits on the linked paper, then takes the true side when it completes', async () => {
    await makeType('VCH', [step('dept_manager', 'creator_department_manager')]);
    const parent = await makeType('PRX', [
      step('dept_manager', 'creator_department_manager'),
      step('accountant', 'fixed_role'),
      step('accounts_manager', 'fixed_role'),
    ]);
    const cycle = await saveCycle(
      parent.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        { label: 'voucher', kind: 'subflow', config: { subflowTypeCode: 'VCH' } },
        { label: 'accounting', role: 'accountant', config: { resolver: 'fixed_role' } },
        { label: 'accounts', role: 'accounts_manager', config: { resolver: 'fixed_role' } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'voucher' },
        { from: 'voucher', to: 'accounting', branch: 'true' },
        { from: 'voucher', to: 'accounts', branch: 'false' },
      ],
    );
    const stepOf = (label: string) => cycle.nodes.find((n) => n.label === label)?.stepNo;
    expect(stepOf('voucher')).toBe(2);

    const id = await draft('PRX');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);

    // The parent waits at the subflow stage and the linked voucher exists as the writer's draft,
    // carrying the shared field and the amount, with its own number.
    const waiting = await detail(id);
    expect(waiting.status).toBe('IN_REVIEW');
    expect(waiting.currentStep).toBe(stepOf('voucher'));
    const link = await childOf(id);
    expect(link.childTypeCode).toBe('VCH');
    expect(link.kind).toBe('subflow');
    expect(link.resolvedBranch).toBeNull();
    const child = await detail(link.childId);
    expect(child.status).toBe('DRAFT');
    expect(child.number).toMatch(/^VCH-BNF-\d{4}-\d{5}$/);
    expect(child.payload.item).toBe('Stationery');
    expect(Number(child.amount)).toBe(12000);

    // Nobody decides the waiting stage itself, not even the CFO.
    const refused = await h.call('POST', `/documents/${id}/approve`, {
      token: tokens.cfo!,
      body: { version: waiting.version },
    });
    expect(refused.status).toBe(409);
    expect(refused.body.error.fields.step).toBe('subflow_waiting');
    expect(waiting.actions.approve).toBe(false);

    // The child runs its own cycle: the waiting parent does not hold it back.
    expect((await act(link.childId, 'employee', 'submit')).status).toBe(204);
    expect((await act(link.childId, 'deptmanager', 'approve')).status).toBe(204);
    expect((await detail(link.childId)).status).toBe('APPROVED');

    // Completion routes the parent down the true side, to accounting, never to accounts.
    const released = await detail(id);
    expect(released.status).toBe('IN_REVIEW');
    expect(released.currentStep).toBe(stepOf('accounting'));
    expect((await childOf(id)).resolvedBranch).toBe('true');
    const handover = (await h.pool.query('SELECT kind FROM handover_log WHERE document_id = $1 ORDER BY handed_over_at, kind', [id])).rows.map((r) => r.kind);
    expect(handover).toContain('subflow_start');
    expect(handover).toContain('subflow_true');
    const audit = (await h.pool.query("SELECT action FROM audit_log WHERE entity = 'document' AND entity_id = $1", [id])).rows.map((r) => r.action);
    expect(audit).toContain('subflow_started');
    expect(audit).toContain('subflow_resolved');

    expect((await act(id, 'accountant', 'approve')).status).toBe(204);
    expect((await detail(id)).status).toBe('APPROVED');
  });

  it('takes the false side when the linked paper is returned', async () => {
    const id = await draft('PRX');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    const link = await childOf(id);
    expect((await act(link.childId, 'employee', 'submit')).status).toBe(204);
    const returned = await act(link.childId, 'deptmanager', 'return', { comment: 'Attach the dated quotation, please' });
    expect(returned.status, JSON.stringify(returned.body)).toBe(204);
    expect((await detail(link.childId)).status).toBe('RETURNED');

    const released = await detail(id);
    expect(released.status).toBe('IN_REVIEW');
    // False side: accounts manager, the stage after accounting in numbering.
    expect(released.currentStep).toBe(4);
    expect((await childOf(id)).resolvedBranch).toBe('false');
    expect((await act(id, 'accountsmanager', 'approve')).status).toBe(204);
    expect((await detail(id)).status).toBe('APPROVED');
  });

  it('takes the false side when the linked paper is withdrawn before it runs', async () => {
    const id = await draft('PRX');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    const link = await childOf(id);
    expect((await act(link.childId, 'employee', 'withdraw')).status).toBe(204);
    const released = await detail(id);
    expect(released.currentStep).toBe(4);
    expect((await childOf(id)).resolvedBranch).toBe('false');
  });

  it('refuses a subflow that invokes its own type, an unknown type, or a loop of types', async () => {
    const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const prx = types.body.items.find((t: { code: string }) => t.code === 'PRX').workflowId as string;
    const cards = (code: string): Card[] => [
      { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
      { label: 'invoke', kind: 'subflow', config: { subflowTypeCode: code } },
      { label: 'accounting', role: 'accountant', config: { resolver: 'fixed_role' } },
    ];
    const edges = [
      { from: 'trigger', to: 'dept' },
      { from: 'dept', to: 'invoke' },
      { from: 'invoke', to: 'accounting', branch: 'true' as const },
      { from: 'invoke', to: 'accounting', branch: 'false' as const },
    ];
    const self = await saveCycleRaw(prx, cards('PRX'), edges);
    expect(self.status).toBe(422);
    expect(self.body.error.fields.subflow).toBe('self_reference');
    const unknown = await saveCycleRaw(prx, cards('ZZZ'), edges);
    expect(unknown.status).toBe(422);
    expect(unknown.body.error.fields.subflow).toBe('unknown_type');

    const a = await makeType('CYA', [step('dept_manager', 'creator_department_manager')]);
    const b = await makeType('CYB', [step('dept_manager', 'creator_department_manager')]);
    await saveCycle(a.workflowId, cards('CYB'), edges);
    const loop = await saveCycleRaw(b.workflowId, cards('CYA'), edges);
    expect(loop.status).toBe(422);
    expect(loop.body.error.fields.subflow).toBe('cycle');
    expect(loop.body.error.message).toContain('CYA');
  });
});
