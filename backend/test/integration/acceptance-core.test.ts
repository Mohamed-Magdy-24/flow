import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import { placementAnchorFor } from '../../src/domain/paper-form.js';
import { renderVoucherHtml } from '../../src/infrastructure/pdf/voucher-pdf.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager', 'factorymanager', 'accountsadmin', 'accountsmanager', 'cfo', 'gm']) {
    tokens[key] = await h.login(key);
  }
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) => {
  const d = await h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  return h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: d.body.version, ...body } });
};

async function upload(token: string, docId: string, name: string, slot?: string) {
  const boundary = '----flowacceptance';
  const body = [
    `--${boundary}`,
    `Content-Disposition: form-data; name="file"; filename="${name}"`,
    'Content-Type: text/plain',
    '',
    `contents of ${name}`,
    `--${boundary}--`,
    '',
  ].join('\r\n');
  const res = await h.app.inject({
    method: 'POST',
    url: `/api/v1/documents/${docId}/attachments${slot ? `?slot=${slot}` : ''}`,
    headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: body,
  });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}

describe('acceptance core: slots, person stages, placement, cancel by role, both factories', () => {
  it('a type names its required attachment slots and a named person holds a stage', async () => {
    const made = await h.call('POST', '/admin/document-types', {
      token: tokens.gm!,
      body: {
        code: 'ACC',
        nameEn: 'Acceptance paper',
        nameAr: 'مستند قبول',
        creatorRoles: ['standard_user'],
        amountRequired: false,
        minAttachments: 0,
        enabled: true,
        requiresSignature: false,
        allowSelfPayment: false,
        fields: [{ key: 'note', type: 'text', required: true, labelEn: 'Note', labelAr: 'ملاحظة' }],
        attachmentSlots: [
          { key: 'invoice', nameEn: 'Supplier invoice', nameAr: 'فاتورة المورد', required: true },
          { key: 'delivery', nameEn: 'Delivery note', nameAr: 'إذن التسليم', required: false },
        ],
        signaturePlacements: [
          { subjectKind: 'role', roleCode: 'dept_manager', userId: null, anchor: 'note' },
          { subjectKind: 'person', roleCode: null, userId: h.ids.accountsadmin, anchor: 'footer' },
        ],
        terminalState: 'APPROVED',
        steps: [
          { roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve', returnTo: 'creator', requiresSignature: false },
          { roleCode: null, assigneeUserId: h.ids.accountsadmin, resolver: 'fixed_role', actionKind: 'approve', returnTo: 'creator', requiresSignature: false },
        ],
        statuses: [],
      },
    });
    expect(made.status).toBe(201);
    // The standard role alone never grants creation (migration 078): the type is
    // granted to the employee on the access screen, as an administrator would.
    await h.pool.query(
      `INSERT INTO user_type_grants (user_id, doc_type_id, granted_by) SELECT $1, id, $2 FROM document_types WHERE code = 'ACC' ON CONFLICT DO NOTHING`,
      [h.ids.employee, h.ids.gm],
    );
    await h.pool.query('SELECT flow_refresh_person_rules($1)', [h.ids.employee]);

    const draft = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'ACC', siteId: h.sites.F1, summary: 'Acceptance paper one', amount: null, currency: null, payload: { note: 'hello' } },
    });
    expect(draft.status).toBe(201);
    const id = draft.body.id as string;

    // The detail carries the slots so every client can show the checklist.
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(detail.body.attachmentSlots.map((s: { key: string }) => s.key)).toEqual(['invoice', 'delivery']);
    expect(detail.body.workflowSteps[1].assigneeName).toBe('Adel Accounts Admin');

    // No file at all: the required slot refuses the submit and names itself.
    const refused = await act(id, 'employee', 'submit');
    expect(refused.status).toBe(422);
    expect(JSON.stringify(refused.body)).toContain('invoice');

    // A general file does not fill a named slot.
    expect((await upload(tokens.employee!, id, 'random.txt')).status).toBe(201);
    expect((await act(id, 'employee', 'submit')).status).toBe(422);

    // An unknown slot is refused; the invoice slot fills the requirement.
    expect((await upload(tokens.employee!, id, 'x.txt', 'nope')).status).toBe(422);
    const filled = await upload(tokens.employee!, id, 'invoice.txt', 'invoice');
    expect(filled.status).toBe(201);
    expect(filled.body.slotKey).toBe('invoice');
    expect((await act(id, 'employee', 'submit')).status).toBe(204);

    // Stage 1 is the creator's department manager; stage 2 is Adel by name alone.
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    expect((await act(id, 'accountsmanager', 'approve')).status).toBe(403);
    expect((await act(id, 'accountsadmin', 'approve')).status).toBe(204);
    const done = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect(done.body.status).toBe('APPROVED');
  });

  it('a person node on the cycle canvas derives a stage held by that employee', async () => {
    const cycles = (await h.call('GET', '/admin/cycles', { token: tokens.cfo! })).body as {
      items: { id: string; code: string; docTypeCode: string | null }[];
    };
    const acc = cycles.items.find((c) => c.docTypeCode === 'ACC')!;
    const save = await h.call('PUT', `/admin/cycles/${acc.id}`, {
      token: tokens.cfo!,
      body: {
        nodes: [
          { id: 'n1', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 120, ownerKind: 'none', config: {} },
          {
            id: 'n2', kind: 'approval', label: 'Fadi Factory Manager', icon: 'user', posX: 300, posY: 120,
            ownerKind: 'account', ownerUserId: h.ids.factorymanager, config: {},
          },
        ],
        edges: [{ from: 'n1', to: 'n2' }],
      },
    });
    expect(save.status).toBe(200);
    const node = (save.body.nodes as { kind: string; ownerName: string | null; stepNo: number | null }[]).find((n) => n.kind === 'approval')!;
    expect(node.ownerName).toBe('Fadi Factory Manager');
    expect(node.stepNo).toBe(1);

    const draft = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'ACC', siteId: h.sites.F1, summary: 'Canvas person paper', amount: null, currency: null, payload: { note: 'canvas' } },
    });
    const id = draft.body.id as string;
    expect((await upload(tokens.employee!, id, 'invoice.txt', 'invoice')).status).toBe(201);
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    // The department manager no longer holds a stage on this cycle; Fadi does.
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(403);
    expect((await act(id, 'factorymanager', 'approve')).status).toBe(204);
  });

  it('an approval node with no holder is refused instead of silently skipped', async () => {
    const cycles = (await h.call('GET', '/admin/cycles', { token: tokens.cfo! })).body as { items: { id: string; docTypeCode: string | null }[] };
    const acc = cycles.items.find((c) => c.docTypeCode === 'ACC')!;
    const save = await h.call('PUT', `/admin/cycles/${acc.id}`, {
      token: tokens.cfo!,
      body: {
        nodes: [
          { id: 'n1', kind: 'trigger', label: 'Paper raised', icon: 'send', posX: 40, posY: 120, ownerKind: 'none', config: {} },
          { id: 'n2', kind: 'approval', label: 'Nobody', icon: 'check', posX: 300, posY: 120, ownerKind: 'none', config: {} },
        ],
        edges: [{ from: 'n1', to: 'n2' }],
      },
    });
    expect(save.status).toBe(422);
  });

  it('cancel follows a per-factory grant to a role that does not hold it by default', async () => {
    const draft = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Cancel by factory manager', amount: null, currency: null, payload: { description: 'Brackets', requiredBy: '2026-12-20' } },
    });
    const id = draft.body.id as string;
    expect((await act(id, 'employee', 'submit')).status).toBe(204);
    // The factory manager cannot cancel by default.
    expect((await act(id, 'factorymanager', 'cancel', { reason: 'Not allowed yet at all' })).status).toBe(403);
    // A grant scoped to the other factory does not open this one.
    await h.pool.query(
      `INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, resource_site_id, effect, origin, note)
       VALUES ('test:cancel:factory_manager:f2', 'role', 'factory_manager', 'documents.cancel', 'factory', $1, 'allow', 'manual', 'test')`,
      [h.sites.F2],
    );
    expect((await act(id, 'factorymanager', 'cancel', { reason: 'Wrong factory grant' })).status).toBe(403);
    // The same grant for this factory does.
    await h.pool.query(
      `INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, resource_site_id, effect, origin, note)
       VALUES ('test:cancel:factory_manager:f1', 'role', 'factory_manager', 'documents.cancel', 'factory', $1, 'allow', 'manual', 'test')`,
      [h.sites.F1],
    );
    const detail = await h.call('GET', `/documents/${id}`, { token: tokens.factorymanager! });
    expect(detail.body.actions.cancel).toBe(true);
    expect((await act(id, 'factorymanager', 'cancel', { reason: 'Factory manager closing it' })).status).toBe(204);
  });

  it('an all-factories role reaches both factories even when its bundle omits the visibility capability', async () => {
    // Only the Administrator may raise a role to all-factories; lend the CFO that role for this test.
    await h.pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'administrator' ON CONFLICT DO NOTHING`,
      [h.ids.cfo],
    );
    tokens.cfo = await h.login('cfo');
    const role = await h.call('POST', '/roles', {
      token: tokens.cfo!,
      body: {
        code: 'both_factories_auditor',
        nameEn: 'Both factories auditor',
        nameAr: 'مراجع المصنعين',
        allSites: true,
        siteWideView: true,
        topApprover: false,
        adminGrantOnly: false,
        signupOffered: false,
        claimScope: 'none',
        capabilities: [],
      },
    });
    expect(role.status).toBe(201);
    expect(role.body.capabilities).toContain('visibility.otherFactories');

    await h.pool.query(
      `INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'both_factories_auditor' ON CONFLICT DO NOTHING`,
      [h.ids.employee2],
    );
    tokens.employee2 = await h.login('employee2');
    const list = await h.call('GET', '/documents?scope=visible&page=1&page_size=50', { token: tokens.employee2! });
    expect(list.status).toBe(200);
    const siteCodes = (list.body.items as { siteCode: string }[]).map((x) => x.siteCode);
    expect(siteCodes).toContain('BNF');
  });

  it('signature placement: a person beats their role, and the voucher prints at the anchor', () => {
    const placements = [
      { subjectKind: 'role' as const, roleCode: 'cfo', userId: null, anchor: 'header' },
      { subjectKind: 'person' as const, roleCode: null, userId: 'u1', anchor: 'footer' },
    ];
    expect(placementAnchorFor(placements, { userId: 'u1', roleCode: 'cfo' })).toBe('footer');
    expect(placementAnchorFor(placements, { userId: 'u2', roleCode: 'cfo' })).toBe('header');
    expect(placementAnchorFor(placements, { userId: 'u2', roleCode: 'gm' })).toBe('approvals');

    const html = renderVoucherHtml(
      {
        number: 'ACC-1', id: 'doc-1', typeCode: 'ACC', typeName: 'Acceptance', siteCode: 'BNF',
        status: 'APPROVED', statusName: 'Approved', summary: 's', amount: null, currency: null,
        creatorName: 'Hana', revision: 1, payload: { note: 'hello' },
        fields: [{ key: 'note', labelEn: 'Note', labelAr: 'ملاحظة' }],
        payment: null,
        steps: [{ step_no: 1, revision: 1, decision: 'approved', assignee_name: 'Adel', decided_at: null }],
        workflowSteps: [{ stepNo: 1, roleCode: null }],
        roleNames: {},
        signatures: [{
          stepNo: 1, revision: 1, signerUserId: 'u1', signerName: 'Adel Accounts Admin',
          signerPublicId: 'FL-1', signerRoleCode: 'accounts_admin', dataUrl: 'data:image/png;base64,AAAA',
        }],
        signaturePlacements: [{ subjectKind: 'person', roleCode: null, userId: 'u1', anchor: 'note' }],
      },
      'en',
      'http://localhost/documents/doc-1',
    );
    // The mark sits beside the note field, named, and not in the approvals table cell.
    const noteRow = html.split('\n').find((line) => line.includes('hello')) ?? '';
    expect(noteRow).toContain('Adel Accounts Admin');
    expect(html).toContain('sigbox--placed');
  });
});
