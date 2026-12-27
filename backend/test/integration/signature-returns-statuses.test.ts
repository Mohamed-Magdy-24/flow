import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let departmentId = '';
const tokens: Record<string, string> = {};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEElEQVR4nGNgYGD4j4ZRBQB7pgf5fzpslgAAAABJRU5ErkJggg==', 'base64');
const SIGNATURE = { mime: 'image/png', data: PNG.toString('base64') };

beforeAll(async () => {
  h = await startHarness();
  departmentId = (await h.pool.query(`SELECT d.id FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.code = 'BNF' ORDER BY d.name_en LIMIT 1`)).rows[0].id;
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager', 'factorymanager', 'accountant', 'supervisor', 'accountsmanager']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const stepOf = (roleCode: string, extra: Record<string, unknown> = {}) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : roleCode === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role',
  actionKind: 'approve',
  ...extra,
});

const typeBody = (code: string, steps: Record<string, unknown>[], extra: Record<string, unknown> = {}) => ({
  nameEn: `${code} test type`,
  nameAr: `نوع ${code}`,
  creatorRoles: ['standard_user'],
  amountRequired: false,
  minAttachments: 0,
  enabled: true,
  terminalState: 'APPROVED',
  fields: [{ key: 'note', type: 'text', required: true, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
  steps,
  ...extra,
});

async function createType(code: string, steps: Record<string, unknown>[], extra: Record<string, unknown> = {}): Promise<string> {
  const r = await h.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...typeBody(code, steps, extra), code } });
  expect(r.status).toBe(201);
  return r.body.id as string;
}

/** The employee needs an explicit grant for every new type before it can create one. */
async function grantEmployee(): Promise<void> {
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const r = await h.call('PUT', `/access/users/${me.body.id}`, {
    token: tokens.cfo!,
    body: { typeCodes: types.body.items.map((x: { code: string }) => x.code), siteIds: [h.sites.F1] },
  });
  if (r.status === 202) {
    expect((await h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  } else {
    expect(r.status).toBe(204);
  }
}

async function submitted(code: string): Promise<string> {
  const d = await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: code, siteId: h.sites.F1, summary: 'Batch one check', payload: { note: 'x' } } });
  expect(d.status).toBe(201);
  expect((await h.call('POST', `/documents/${d.body.id}/submit`, { token: tokens.employee!, body: { version: d.body.version } })).status).toBe(204);
  return d.body.id as string;
}

const versionOf = async (id: string): Promise<number> => ((await h.call('GET', `/documents/${id}`, { token: tokens.cfo! })).body as { version: number }).version;
const act = async (id: string, as: string, action: string, body: Record<string, unknown> = {}) =>
  h.call('POST', `/documents/${id}/${action}`, { token: tokens[as]!, body: { version: await versionOf(id), ...body } });
const detailAs = async (id: string, as: string) => (await h.call('GET', `/documents/${id}`, { token: tokens[as]! })).body;

describe('approver signature', () => {
  it('refuses an approval the type asks a signature for, then keeps the signature and serves it', async () => {
    await createType('SIGA', [stepOf('dept_manager'), stepOf('factory_manager')], { requiresSignature: true });
    await grantEmployee();
    const id = await submitted('SIGA');

    const refused = await act(id, 'deptmanager', 'approve');
    expect(refused.status).toBe(422);
    expect((refused.body as { error: { code: string; fields?: Record<string, string> } }).error.code).toBe('validation_failed');
    expect((refused.body as { error: { fields?: Record<string, string> } }).error.fields?.signature).toBe('required');

    expect((await act(id, 'deptmanager', 'approve', { signature: SIGNATURE })).status).toBe(204);
    const detail = await detailAs(id, 'employee');
    expect(detail.steps.find((s: { step_no: number }) => s.step_no === 1).signed).toBe(true);
    expect(detail.signatureRequired).toBe(true);

    const image = await h.app.inject({ method: 'GET', url: `/api/v1/documents/${id}/signatures/1`, headers: { authorization: `Bearer ${tokens.employee!}` } });
    expect(image.statusCode).toBe(200);
    expect(String(image.headers['content-type'])).toContain('image/png');
    expect(Buffer.compare(image.rawPayload, PNG)).toBe(0);

    const html = await h.call('GET', `/documents/${id}/signatures/1`, { token: tokens.employee! });
    expect(html.status).toBe(200);
  });

  it('lets one stage ask for a signature while the rest of the cycle does not', async () => {
    await createType('SIGB', [stepOf('dept_manager'), stepOf('factory_manager', { requiresSignature: true })]);
    await grantEmployee();
    const id = await submitted('SIGB');
    expect((await act(id, 'deptmanager', 'approve')).status).toBe(204);
    expect((await detailAs(id, 'cfo')).signatureRequired).toBe(true);
    expect((await act(id, 'factorymanager', 'approve')).status).toBe(422);
    expect((await act(id, 'factorymanager', 'approve', { signature: SIGNATURE })).status).toBe(204);
    expect((await detailAs(id, 'cfo')).status).toBe('APPROVED');
  });

  it('serves a signature only to accounts that can open the document', async () => {
    const id = await submitted('SIGA');
    await act(id, 'deptmanager', 'approve', { signature: SIGNATURE });
    const outsider = await h.call('POST', '/auth/register', { body: { fullName: 'Sara Stranger', email: 'sara.stranger@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Clerk', departmentId } });
    expect(outsider.status).toBe(201);
    const r = await h.call('GET', `/documents/${id}/signatures/1`, { token: outsider.body.accessToken as string });
    expect(r.status).toBe(404);
  });
});

describe('return routing comes from the cycle', () => {
  it('sends a first-stage return through the accounts admin when the stage says so', async () => {
    await createType('RETA', [stepOf('dept_manager', { returnTo: 'accounts_admin' }), stepOf('factory_manager', { returnTo: 'creator' })]);
    await grantEmployee();
    const id = await submitted('RETA');
    expect((await act(id, 'deptmanager', 'return', { comment: 'The amount needs a second quote' })).status).toBe(204);
    expect((await detailAs(id, 'cfo')).status).toBe('RETURNED_TO_ADMIN');
  });

  it('sends a late-stage return straight back to the writer when that stage says so', async () => {
    await createType('RETB', [
      stepOf('dept_manager'),
      stepOf('factory_manager'),
      stepOf('accountant'),
      stepOf('accounts_supervisor'),
      stepOf('accounts_manager', { returnTo: 'creator' }),
    ]);
    await grantEmployee();
    const id = await submitted('RETB');
    for (const as of ['deptmanager', 'factorymanager', 'accountant', 'supervisor']) {
      expect((await act(id, as, 'approve')).status).toBe(204);
    }
    expect((await act(id, 'accountsmanager', 'return', { comment: 'Cost centre is missing on this one' })).status).toBe(204);
    expect((await detailAs(id, 'cfo')).status).toBe('RETURNED');
  });
});

describe('admin-defined status list', () => {
  it('shows the list the CFO defined, in that order, to everyone who opens the document', async () => {
    const id = await createType('STAT', [stepOf('dept_manager'), stepOf('factory_manager')]);
    const before = (await h.call('GET', '/admin/document-types', { token: tokens.cfo! })).body.items.find((x: { id: string }) => x.id === id);
    expect(before.statuses.map((s: { code: string }) => s.code)).toEqual(['DRAFT', 'STAGE_1', 'STAGE_2', 'RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED']);

    const statuses = [
      { code: 'DRAFT', nameEn: 'Being written', nameAr: 'قيد الكتابة' },
      { code: 'STAGE_2', nameEn: 'With the factory head', nameAr: 'مع مدير المصنع' },
      { code: 'STAGE_1', nameEn: 'With the department head', nameAr: 'مع مدير القسم' },
      ...['RETURNED', 'RETURNED_TO_ADMIN', 'AT_PURCHASING', 'APPROVED', 'PAID', 'CANCELLED'].map((code) => ({ code, nameEn: null, nameAr: null })),
    ];
    const steps = [stepOf('dept_manager'), stepOf('factory_manager')];
    const put = await h.call('PUT', `/admin/document-types/${id}`, { token: tokens.cfo!, body: { ...typeBody('STAT', steps, { statuses }) } });
    expect(put.status).toBe(200);
    expect(put.body.newWorkflowVersion).toBe(false);

    const after = (await h.call('GET', '/admin/document-types', { token: tokens.cfo! })).body.items.find((x: { id: string }) => x.id === id);
    expect(after.statuses[0]).toMatchObject({ code: 'DRAFT', nameEn: 'Being written', seq: 1 });
    expect(after.statuses[1]).toMatchObject({ code: 'STAGE_2', nameEn: 'With the factory head', seq: 2 });

    await grantEmployee();
    const docId = await submitted('STAT');
    const mine = await detailAs(docId, 'employee');
    expect(mine.currentStatus).toMatchObject({ code: 'STAGE_1', nameEn: 'With the department head', nameAr: 'مع مدير القسم' });
    expect(mine.statuses.map((s: { code: string }) => s.code)[1]).toBe('STAGE_2');
    // Anyone else who can see the document reads the same list.
    const seen = await detailAs(docId, 'deptmanager');
    expect(seen.currentStatus.nameEn).toBe('With the department head');
  });

  it('refuses a status that does not belong to the type', async () => {
    const list = (await h.call('GET', '/admin/document-types', { token: tokens.cfo! })).body.items.find((x: { code: string }) => x.code === 'STAT');
    const steps = [stepOf('dept_manager'), stepOf('factory_manager')];
    const statuses = list.statuses
      .map((s: { code: string; nameEn: string | null; nameAr: string | null }) => ({ code: s.code, nameEn: s.nameEn, nameAr: s.nameAr }))
      .concat([{ code: 'STAGE_9', nameEn: null, nameAr: null }]);
    const r = await h.call('PUT', `/admin/document-types/${list.id}`, { token: tokens.cfo!, body: { ...typeBody('STAT', steps, { statuses }) } });
    expect(r.status).toBe(422);
  });

  it('keeps the labels already set when a caller sends the type without a status list', async () => {
    const list = (await h.call('GET', '/admin/document-types', { token: tokens.cfo! })).body.items.find((x: { code: string }) => x.code === 'STAT');
    const steps = [stepOf('dept_manager'), stepOf('factory_manager')];
    const r = await h.call('PUT', `/admin/document-types/${list.id}`, { token: tokens.cfo!, body: { ...typeBody('STAT', steps) } });
    expect(r.status).toBe(200);
    const after = (await h.call('GET', '/admin/document-types', { token: tokens.cfo! })).body.items.find((x: { id: string }) => x.id === list.id);
    expect(after.statuses[0].nameEn).toBe('Being written');
  });
});
