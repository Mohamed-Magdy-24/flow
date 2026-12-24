import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A paper that comes back, is edited and is sent again must move exactly as a new one does: every
 * remaining stage decides it, the decision rows carry the person who gave them and the moment, and a
 * stage configured to raise another paper raises it, with its own number and its link.
 *
 * The type and the cycle here are built through the admin API, as the GM and CFO build them, so
 * nothing in the engine can be passing because a fixture happens to fit it.
 */
let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'factorymanager', 'accountsmanager', 'accountant', 'cfo']) {
    tokens[key] = await h.login(key);
  }
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const granted: string[] = [];

const step = (roleCode: string, resolver: string, extra: Record<string, unknown> = {}) => ({
  roleCode,
  resolver,
  actionKind: 'approve',
  returnTo: 'creator',
  requiresSignature: false,
  ...extra,
});

async function makeType(code: string, steps: unknown[], opts: { minAttachments?: number } = {}) {
  const r = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code,
      nameEn: `Test ${code}`,
      nameAr: `اختبار ${code}`,
      creatorRoles: ['standard_user'],
      amountRequired: true,
      minAttachments: opts.minAttachments ?? 0,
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
  const grant = await h.call('PUT', `/access/users/${me.body.id}`, { token: tokens.cfo!, body: { typeCodes: granted, siteIds: [h.sites.F1] } });
  expect(grant.status).toBe(204);
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  return types.body.items.find((t: { code: string }) => t.code === code) as { id: string; workflowId: string };
}

/** The cycle as the canvas keeps it: cards, the edges between them, and the side each edge carries. */
async function saveCycle(
  workflowId: string,
  cards: { label: string; role: string; condition?: unknown; config?: Record<string, unknown> }[],
  edges: { from: string; to: string; branch?: 'true' | 'false' }[],
) {
  const nodes = [
    { id: 'trigger', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 40, ownerKind: 'none', ownerRole: null, stepNo: null, config: {}, condition: null },
    ...cards.map((card, i) => ({
      id: card.label,
      kind: 'approval',
      label: card.label,
      icon: 'check',
      posX: 340 + i * 320,
      posY: 40,
      ownerKind: 'role',
      ownerRole: card.role,
      stepNo: null,
      config: card.config ?? {},
      condition: card.condition ?? null,
    })),
  ];
  const r = await h.call('PUT', `/admin/cycles/${workflowId}`, {
    token: tokens.cfo!,
    body: { nodes, edges: edges.map((e) => ({ from: e.from, to: e.to, branch: e.branch ?? null })) },
  });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body as { nodes: { label: string; stepNo: number | null }[] };
}

async function attach(id: string, token: string) {
  const boundary = `----flow${Date.now()}`;
  const raw = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="quote.pdf"\r\nContent-Type: application/pdf\r\n\r\n%PDF-1.4 quotation\r\n--${boundary}--\r\n`,
    'utf8',
  );
  const res = await h.app.inject({
    method: 'POST',
    url: `/api/v1/documents/${id}/attachments`,
    headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: raw,
  });
  expect(res.statusCode, res.body).toBe(201);
}

const detail = async (id: string, as = 'employee') => (await h.call('GET', `/documents/${id}`, { token: tokens[as]! })).body;

async function act(id: string, as: string, action: string, extra: Record<string, unknown> = {}) {
  const d = await detail(id, as);
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: d.version, ...extra } });
}

async function draft(typeCode: string, amount: string, summary = 'Stationery for the finance office') {
  const r = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode, siteId: h.sites.F1, summary, amount, currency: 'EGP', payload: { item: 'Stationery' } },
  });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
}

const stepRows = async (id: string) =>
  (
    await h.pool.query(
      'SELECT step_no, revision, assignee_id, decision, decided_at FROM step_instances WHERE document_id = $1 ORDER BY revision, step_no',
      [id],
    )
  ).rows as { step_no: number; revision: number; assignee_id: string | null; decision: string | null; decided_at: Date | null }[];

const userId = async (key: string) => (await h.call('GET', '/me', { token: tokens[key]! })).body.id as string;

describe('a returned, edited and resubmitted paper', () => {
  it('is decided by every remaining stage, records who decided and when, and raises its child paper', async () => {
    const type = await makeType('PRQ', [
      step('dept_manager', 'creator_department_manager'),
      step('factory_manager', 'creator_factory_manager'),
      step('accounts_manager', 'fixed_role'),
      step('accountant', 'fixed_role'),
    ], { minAttachments: 1 });
    const cycle = await saveCycle(
      type.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        { label: 'factory', role: 'factory_manager', config: { resolver: 'creator_factory_manager' } },
        // The stage that raises the voucher: the panel sets the type code, the engine reads it.
        { label: 'accounts', role: 'accounts_manager', config: { resolver: 'fixed_role', spawns: [{ typeCode: 'PCV', required: true }] } },
        { label: 'accounting', role: 'accountant', config: { resolver: 'fixed_role' } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'factory' },
        { from: 'factory', to: 'accounts' },
        { from: 'accounts', to: 'accounting' },
      ],
    );
    expect(cycle.nodes.map((n) => [n.label, n.stepNo])).toEqual([
      ['Paper raised', null],
      ['dept', 1],
      ['factory', 2],
      ['accounts', 3],
      ['accounting', 4],
    ]);

    const id = await draft('PRQ', '12000.00');
    await attach(id, tokens.employee!);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    const submitted = await detail(id);
    const number = submitted.number as string;
    expect(number).toMatch(/^PRQ-BNF-\d{4}-\d{5}$/);

    const returned = await act(id, 'deptmanager', 'return', { comment: 'Attach the dated quotation, please' });
    expect(returned.status, JSON.stringify(returned.body)).toBe(204);
    expect((await detail(id)).status).toBe('RETURNED');

    const cur = await detail(id);
    const edited = await h.call('PATCH', `/documents/${id}`, {
      token: tokens.employee!,
      body: { version: cur.version, summary: 'Stationery for the finance office, dated quote', amount: '12000.00', currency: 'EGP', payload: { item: 'Stationery, dated quote' } },
    });
    expect(edited.status).toBe(204);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);

    const resubmitted = await detail(id);
    expect(resubmitted.status).toBe('IN_REVIEW');
    expect(resubmitted.currentStep).toBe(1);
    expect(resubmitted.revision).toBe(2);
    expect(resubmitted.number).toBe(number);

    // Every remaining stage, in order, with the person the cycle names for it.
    const chain: [string, number][] = [
      ['deptmanager', 2],
      ['factorymanager', 3],
      ['accountsmanager', 4],
      ['accountant', 0],
    ];
    for (const [who, nextStep] of chain) {
      const before = await detail(id, who);
      expect(before.actions.approve, `${who} can approve at stage ${before.currentStep}`).toBe(true);
      const approved = await act(id, who, 'approve');
      expect(approved.status, `${who}: ${JSON.stringify(approved.body)}`).toBe(204);
      const after = await detail(id, who);
      if (nextStep === 0) {
        expect(after.status).toBe('APPROVED');
        expect(after.currentStep).toBeNull();
      } else {
        expect(after.status).toBe('IN_REVIEW');
        expect(after.currentStep).toBe(nextStep);
      }
      expect(after.revision).toBe(2);
      expect(after.number).toBe(number);
    }

    // The decision rows carry the real holder and the moment the decision was given.
    const rows = await stepRows(id);
    const decided = rows.filter((r) => r.revision === 2 && r.decision !== null);
    expect(decided.map((r) => r.step_no)).toEqual([1, 2, 3, 4]);
    for (const [who, stage] of [['deptmanager', 1], ['factorymanager', 2], ['accountsmanager', 3], ['accountant', 4]] as [string, number][]) {
      const row = decided.find((r) => r.step_no === stage)!;
      expect(row.assignee_id).toBe(await userId(who));
      expect(row.decided_at).not.toBeNull();
      expect(row.decision).toBe('approved');
    }
    expect(rows.filter((r) => r.revision === 2 && r.decided_at === null)).toHaveLength(0);

    // The child the accounts stage raises exists as its own paper: its own number, its own type, its link.
    // Paper-flow visibility: the employee who raised the parent is not granted the PCV, so the
    // child is hidden from them; the accountant who holds it sees the link.
    const hidden = await h.call('GET', `/documents/${id}/links`, { token: tokens.employee! });
    expect(hidden.body.children).toHaveLength(0);
    const links = await h.call('GET', `/documents/${id}/links`, { token: tokens.accountant! });
    expect(links.body.children).toHaveLength(1);
    const childId = links.body.children[0].childId as string;
    const child = (await h.pool.query('SELECT d.number, d.status, d.summary, t.code FROM documents d JOIN document_types t ON t.id = d.doc_type_id WHERE d.id = $1', [childId])).rows[0];
    expect(child.code).toBe('PCV');
    expect(child.number).toMatch(/^PCV-BNF-\d{4}-\d{5}$/);
    expect(child.status).toBe('DRAFT');
    const link = (await h.pool.query('SELECT node_id, required, created_by FROM document_links WHERE parent_document_id = $1 AND child_document_id = $2', [id, childId])).rows[0];
    expect(link.node_id).toBeTruthy();
    expect(link.required).toBe(true);
    expect(link.created_by).toBe(await userId('accountsmanager'));
    const spawned = (await h.pool.query("SELECT after FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'spawned_from_parent'", [childId])).rows[0];
    expect(spawned.after.number).toBe(child.number);
  });

  it('refuses a batch where nothing could be decided, with the reason the screen shows', async () => {
    const id = await draft('PRQ', '12000.00');
    await attach(id, tokens.employee!);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    // The accountant does not hold stage 1, so this batch decides nothing.
    const version = (await detail(id, 'accountant')).version as number;
    const bulk = await h.call('POST', '/documents/bulk-approve', {
      token: tokens.accountant!,
      body: { items: [{ id, version }] },
    });
    expect(bulk.status).toBe(422);
    expect(bulk.body.error.code).toBe('validation_failed');
    expect(bulk.body.error.fields.step).toBeTruthy();
    expect(bulk.body.results[0].ok).toBe(false);
    expect(bulk.body.results[0].code).toBe('forbidden');
    const after = await detail(id);
    expect(after.currentStep).toBe(1);
    expect(after.status).toBe('IN_REVIEW');
  });
});

describe('a stage that reaches nobody', () => {
  it('is refused when the paper is filed, not at the moment a decision is thrown away', async () => {
    const type = await makeType('BRQ', [
      step('dept_manager', 'creator_department_manager'),
      step('factory_manager', 'creator_factory_manager'),
      step('cfo', 'fixed_role'),
      step('purchasing_officer', 'fixed_role'),
    ]);
    await saveCycle(
      type.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        // The branch: over fifty thousand goes to the CFO, anything else to purchasing.
        { label: 'factory', role: 'factory_manager', config: { resolver: 'creator_factory_manager' }, condition: { field: 'amount', op: 'gt', value: '50000' } },
        { label: 'cfo', role: 'cfo', config: { resolver: 'fixed_role' } },
        { label: 'purchasing', role: 'purchasing_officer', config: { resolver: 'fixed_role' } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'factory' },
        { from: 'factory', to: 'cfo', branch: 'true' },
        { from: 'factory', to: 'purchasing', branch: 'false' },
      ],
    );

    // Nobody holds purchasing_officer at this factory, so the side this paper takes cannot be decided.
    const small = await draft('BRQ', '1000.00');
    const refused = await act(small, 'employee', 'submit');
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields.step).toBe('no_holder');
    expect((await detail(small)).status).toBe('DRAFT');

    // The other side of the same branch is held, so a paper that takes it is accepted.
    const large = await draft('BRQ', '90000.00');
    expect((await act(large, 'employee', 'submit')).status).toBe(204);
    expect((await detail(large)).currentStep).toBe(1);
  });

  it('keeps the decision when the org changes under a paper, and takes it once the stage has a holder again', async () => {
    const id = await draft('PRQ', '12000.00');
    await attach(id, tokens.employee!);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    expect((await detail(id)).currentStep).toBe(2);

    // The accounts manager leaves the factory: stage 3 now reaches nobody.
    const accountsManager = await userId('accountsmanager');
    await h.pool.query('DELETE FROM user_sites WHERE user_id = $1', [accountsManager]);
    const refused = await act(id, 'factorymanager', 'approve');
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields.step).toBe('no_holder');
    expect(refused.body.error.message).toContain('Stage 3');

    // Nothing was thrown away: the paper is still at stage 2, the stage is still open, undecided.
    const still = await detail(id);
    expect(still.status).toBe('IN_REVIEW');
    expect(still.currentStep).toBe(2);
    const open = (await stepRows(id)).find((r) => r.step_no === 2 && r.decided_at === null)!;
    expect(open).toBeTruthy();

    // With the holder back, the same decision goes through.
    await h.pool.query('INSERT INTO user_sites (user_id, site_id, is_default) VALUES ($1, $2, false)', [accountsManager, h.sites.F1]);
    expect((await act(id, 'factorymanager', 'approve')).status).toBe(204);
    expect((await detail(id)).currentStep).toBe(3);
    const decided = (await stepRows(id)).find((r) => r.step_no === 2)!;
    expect(decided.assignee_id).toBe(await userId('factorymanager'));
    expect(decided.decided_at).not.toBeNull();
  });
});

describe('a stage set to raise a paper', () => {
  it('refuses the decision, with the reason, when the type it names does not exist', async () => {
    const type = await makeType('SRQ', [
      step('dept_manager', 'creator_department_manager'),
      step('accounts_manager', 'fixed_role'),
    ]);
    await saveCycle(
      type.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        { label: 'accounts', role: 'accounts_manager', config: { resolver: 'fixed_role', spawns: [{ typeCode: 'ZZZ', required: false }] } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'accounts' },
      ],
    );
    const id = await draft('SRQ', '500.00');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);

    const refused = await act(id, 'accountsmanager', 'approve');
    expect(refused.status).toBe(422);
    expect(refused.body.error.fields.spawn).toBe('unknown_type');
    expect(refused.body.error.message).toContain('ZZZ');

    // The decision and the paper it should have raised are written together or not at all.
    const after = await detail(id);
    expect(after.currentStep).toBe(2);
    const links = await h.call('GET', `/documents/${id}/links`, { token: tokens.employee! });
    expect(links.body.children).toHaveLength(0);
    const open = (await stepRows(id)).find((r) => r.step_no === 2 && r.decided_at === null);
    expect(open).toBeTruthy();
  });
});

describe('a true/false condition stage', () => {
  it('sends each paper down only the side its values choose, to the end of that side', async () => {
    const type = await makeType('CRQ', [
      step('dept_manager', 'creator_department_manager'),
      step('factory_manager', 'creator_factory_manager'),
      step('cfo', 'fixed_role'),
      step('accountant', 'fixed_role'),
    ]);
    const cycle = await saveCycle(
      type.workflowId,
      [
        { label: 'dept', role: 'dept_manager', config: { resolver: 'creator_department_manager' } },
        { label: 'factory', role: 'factory_manager', config: { resolver: 'creator_factory_manager' }, condition: { field: 'amount', op: 'gt', value: '50000' } },
        { label: 'cfo', role: 'cfo', config: { resolver: 'fixed_role' } },
        { label: 'accountant', role: 'accountant', config: { resolver: 'fixed_role' } },
      ],
      [
        { from: 'trigger', to: 'dept' },
        { from: 'dept', to: 'factory' },
        { from: 'factory', to: 'cfo', branch: 'true' },
        { from: 'factory', to: 'accountant', branch: 'false' },
      ],
    );
    const stepOf = (label: string) => cycle.nodes.find((n) => n.label === label)?.stepNo;

    // Over the limit: true side to the CFO, and approving there ends the cycle — the paper is
    // never sent through the accountant stage on the false side.
    const large = await draft('CRQ', '90000.00');
    expect((await act(large, 'employee', 'submit')).status).toBe(204);
    expect((await act(large, 'deptmanager', 'approve')).status).toBe(204);
    expect((await act(large, 'factorymanager', 'approve')).status).toBe(204);
    expect((await detail(large)).currentStep).toBe(stepOf('cfo'));
    expect((await act(large, 'cfo', 'approve')).status).toBe(204);
    expect((await detail(large)).status).toBe('APPROVED');
    expect((await stepRows(large)).map((r) => r.step_no)).not.toContain(stepOf('accountant'));

    // Under the limit: false side to the accountant, and approving there ends the cycle.
    const small = await draft('CRQ', '1000.00');
    expect((await act(small, 'employee', 'submit')).status).toBe(204);
    expect((await act(small, 'deptmanager', 'approve')).status).toBe(204);
    expect((await act(small, 'factorymanager', 'approve')).status).toBe(204);
    expect((await detail(small)).currentStep).toBe(stepOf('accountant'));
    expect((await act(small, 'accountant', 'approve')).status).toBe(204);
    expect((await detail(small)).status).toBe('APPROVED');
    expect((await stepRows(small)).map((r) => r.step_no)).not.toContain(stepOf('cfo'));
  });

  it('refuses to save a condition stage whose false side is not connected', async () => {
    const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const workflowId = types.body.items.find((t: { code: string }) => t.code === 'CRQ').workflowId as string;
    const nodes = [
      { id: 'trigger', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 40, ownerKind: 'none', ownerRole: null, stepNo: null, config: {}, condition: null },
      { id: 'factory', kind: 'approval', label: 'factory', icon: 'check', posX: 340, posY: 40, ownerKind: 'role', ownerRole: 'factory_manager', stepNo: null, config: {}, condition: { field: 'amount', op: 'gt', value: '50000' } },
      { id: 'cfo', kind: 'approval', label: 'cfo', icon: 'check', posX: 660, posY: 40, ownerKind: 'role', ownerRole: 'cfo', stepNo: null, config: {}, condition: null },
    ];
    const r = await h.call('PUT', `/admin/cycles/${workflowId}`, {
      token: tokens.cfo!,
      body: { nodes, edges: [{ from: 'trigger', to: 'factory', branch: null }, { from: 'factory', to: 'cfo', branch: 'true' }] },
    });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.branch).toBe('invalid_route');
  });
});
