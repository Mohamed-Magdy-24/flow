import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PAPER_PERMISSION, PAPER_PERMISSION_KINDS, type PaperGrantInput } from '../../src/domain/paper-permissions.js';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'finance', 'employee', 'employee2', 'accountsadmin', 'factorymanager2']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const stepOf = (roleCode: string) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : roleCode === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role',
  actionKind: 'approve',
});

/** A document type the standard user may raise, with a two-stage cycle. */
async function createType(code: string): Promise<void> {
  const r = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code,
      nameEn: `${code} paper`,
      nameAr: `ورقة ${code}`,
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [{ key: 'note', type: 'text', required: true, labelKey: 'custom.note', labelEn: 'Note', labelAr: 'ملاحظة' }],
      steps: [stepOf('dept_manager'), stepOf('factory_manager')],
    },
  });
  expect(r.status).toBe(201);
}

async function idOf(key: string): Promise<string> {
  const me = await h.call('GET', '/me', { token: tokens[key]! });
  return me.body.id as string;
}

/** The access screen: document types, factories, and the paper rights that go with them. */
async function setAccess(userId: string, body: { typeCodes?: string[]; siteIds: string[]; paperPermissions?: PaperGrantInput[] }, token = tokens.cfo!) {
  return h.call('PUT', `/access/users/${userId}`, { token, body: { typeCodes: body.typeCodes ?? [], siteIds: body.siteIds, ...(body.paperPermissions ? { paperPermissions: body.paperPermissions } : {}) } });
}

async function setRights(userId: string, grants: PaperGrantInput[], token = tokens.cfo!) {
  return h.call('PUT', `/access/users/${userId}/paper-permissions`, { token, body: { grants } });
}

async function submit(typeCode: string, siteId = h.sites.F1, token = tokens.employee!): Promise<string> {
  const draft = await h.call('POST', '/documents', { token, body: { typeCode, siteId, summary: 'Paper rights check', payload: { note: 'x' } } });
  expect(draft.status).toBe(201);
  expect((await h.call('POST', `/documents/${draft.body.id}/submit`, { token, body: { version: draft.body.version } })).status).toBe(204);
  return draft.body.id as string;
}

describe('the paper permission catalog', () => {
  it('is the list the database holds, so the screen, the API and the enforcement cannot drift', async () => {
    const r = await h.pool.query('SELECT code, direction, position FROM paper_permission_kinds ORDER BY position, code');
    expect(r.rows).toEqual(PAPER_PERMISSION_KINDS.map((k) => ({ code: k.code, direction: k.direction, position: k.position })));
  });
});

describe('creating a paper in a factory', () => {
  it('needs the create right there, and granting a factory brings it with the printing right', async () => {
    await createType('PPR');
    const employee = await idOf('employee');
    expect((await setAccess(employee, { typeCodes: ['PPR'], siteIds: [h.sites.F1] })).status).toBe(204);

    const granted = await h.call('GET', `/access/users/${employee}/paper-permissions`, { token: tokens.cfo! });
    const rights = (granted.body.grants as { permission: string; siteCode: string }[]).map((g) => `${g.permission}@${g.siteCode}`);
    expect(rights).toEqual([`${PAPER_PERMISSION.create}@BNF`, `${PAPER_PERMISSION.print}@BNF`]);

    expect((await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'PPR', siteId: h.sites.F1, summary: 'Allowed', payload: { note: 'x' } } })).status).toBe(201);

    // Taking the create right away stops new papers without touching the type or factory grant.
    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.print, siteId: h.sites.F1 }])).status).toBe(200);
    const refused = await h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'PPR', siteId: h.sites.F1, summary: 'Refused', payload: { note: 'x' } } });
    expect(refused.status).toBe(403);
  });

  it('keeps the create right when a factory is granted explicitly, and drops the rights of a factory taken away', async () => {
    const employee = await idOf('employee');
    expect((await setAccess(employee, { typeCodes: ['PPR'], siteIds: [h.sites.F1, h.sites.F2] })).status).toBe(204);
    const both = await h.call('GET', `/access/users/${employee}/paper-permissions`, { token: tokens.cfo! });
    expect((both.body.grants as unknown[]).length).toBe(4);

    expect((await setAccess(employee, { typeCodes: ['PPR'], siteIds: [h.sites.F1] })).status).toBe(204);
    const one = await h.call('GET', `/access/users/${employee}/paper-permissions`, { token: tokens.cfo! });
    expect((one.body.grants as { siteCode: string }[]).map((g) => g.siteCode)).toEqual(['BNF', 'BNF']);
  });
});

describe('the paper original between factories', () => {
  it('is sent on the route that names the destination, and the way back is its own right', async () => {
    await createType('PPX');
    const employee = await idOf('employee');
    const employee2 = await idOf('employee2');
    const cfo = await idOf('cfo');
    await setAccess(employee, { typeCodes: ['PPX'], siteIds: [h.sites.F1] });
    await setAccess(employee2, { typeCodes: ['PPX'], siteIds: [h.sites.F2] });
    const id = await submit('PPX');

    // One direction only: BNF to RNF.
    expect((await setRights(cfo, [
      { permission: PAPER_PERMISSION.send, siteId: h.sites.F1, counterpartSiteId: h.sites.F2 },
      { permission: PAPER_PERMISSION.receive, siteId: h.sites.F1 },
      { permission: PAPER_PERMISSION.receive, siteId: h.sites.F2 },
    ])).status).toBe(200);

    const sent = await h.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.cfo!, body: { toSiteId: h.sites.F2 } });
    expect(sent.status).toBe(201);
    expect((await h.call('POST', `/tracking/documents/${id}/movements/${sent.body.id}/receive`, { token: tokens.accountsadmin! })).status).toBe(204);

    // A paper raised in RNF needs the RNF to BNF right, which nobody holds here.
    const fromRnf = await submit('PPX', h.sites.F2, tokens.employee2!);
    expect((await h.call('POST', `/tracking/documents/${fromRnf}/movements`, { token: tokens.cfo!, body: { toSiteId: h.sites.F1 } })).status).toBe(403);

    // The accounts admin can receive in both factories but holds no send route at all.
    const accountsadmin = await idOf('accountsadmin');
    expect((await setRights(accountsadmin, [
      { permission: PAPER_PERMISSION.receive, siteId: h.sites.F1 },
      { permission: PAPER_PERMISSION.receive, siteId: h.sites.F2 },
    ])).status).toBe(200);
    expect((await h.call('POST', `/tracking/documents/${fromRnf}/movements`, { token: tokens.accountsadmin!, body: { toSiteId: h.sites.F1 } })).status).toBe(403);
  });

  it('needs the receive right at the factory the paper arrived in', async () => {
    const employee = await idOf('employee');
    const accountsadmin = await idOf('accountsadmin');
    await setAccess(employee, { typeCodes: ['PPX'], siteIds: [h.sites.F1] });
    const id = await submit('PPX');

    expect((await setRights(accountsadmin, [{ permission: PAPER_PERMISSION.receive, siteId: h.sites.F1 }])).status).toBe(200);
    const sent = await h.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.cfo!, body: { toSiteId: h.sites.F2 } });
    expect(sent.status).toBe(201);
    const refused = await h.call('POST', `/tracking/documents/${id}/movements/${sent.body.id}/receive`, { token: tokens.accountsadmin! });
    expect(refused.status).toBe(403);

    expect((await setRights(accountsadmin, [
      { permission: PAPER_PERMISSION.receive, siteId: h.sites.F1 },
      { permission: PAPER_PERMISSION.receive, siteId: h.sites.F2 },
    ])).status).toBe(200);
    expect((await h.call('POST', `/tracking/documents/${id}/movements/${sent.body.id}/receive`, { token: tokens.accountsadmin! })).status).toBe(204);
  });
});

describe('printing a paper', () => {
  it('gives a clean sheet and records every copy, and stops when the right is taken away', async () => {
    const employee = await idOf('employee');
    await setAccess(employee, { typeCodes: ['PPX'], siteIds: [h.sites.F1] });
    const id = await submit('PPX');

    const sheet = await h.call('GET', `/documents/${id}/print-sheet`, { token: tokens.employee! });
    expect(sheet.status).toBe(200);
    expect(sheet.body.detail.number).toBeTruthy();
    expect(sheet.body.detail.siteCode).toBe('BNF');
    expect(sheet.body.typeNameEn).toContain('PPX');
    expect(sheet.body.signatures).toEqual([]);

    expect((await h.call('POST', `/documents/${id}/prints`, { token: tokens.employee!, body: { copy: 'soft' } })).status).toBe(201);
    expect((await h.call('POST', `/documents/${id}/prints`, { token: tokens.employee!, body: { copy: 'hard' } })).status).toBe(201);
    const log = await h.call('GET', `/documents/${id}/prints`, { token: tokens.employee! });
    expect(log.body.items.map((x: { copy: string; userName: string; siteCode: string }) => `${x.copy}:${x.userName}:${x.siteCode}`)).toEqual([
      'hard:Hana Employee:BNF',
      'soft:Hana Employee:BNF',
    ]);

    const audit = await h.pool.query(`SELECT action, after FROM audit_log WHERE entity_id = $1 AND action = 'printed'`, [id]);
    expect(audit.rows).toHaveLength(2);
    expect(audit.rows[0].after).toMatchObject({ copy: 'soft' });

    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.create, siteId: h.sites.F1 }])).status).toBe(200);
    expect((await h.call('GET', `/documents/${id}/print-sheet`, { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('POST', `/documents/${id}/prints`, { token: tokens.employee!, body: { copy: 'hard' } })).status).toBe(403);
    // The record of what was printed stays readable to anyone who can open the paper.
    expect((await h.call('GET', `/documents/${id}/prints`, { token: tokens.employee! })).status).toBe(200);
  });

  it('refuses a paper the account cannot see at all, whatever it may print elsewhere', async () => {
    const employee = await idOf('employee');
    await setAccess(employee, { typeCodes: ['PPX'], siteIds: [h.sites.F1] });
    const id = await submit('PPX');
    expect((await h.call('GET', `/documents/${id}/print-sheet`, { token: tokens.employee! })).status).toBe(200);
    // The RNF factory manager holds printing in RNF; this paper belongs to a factory they cannot see.
    expect((await h.call('GET', `/documents/${id}/print-sheet`, { token: tokens.factorymanager2! })).status).toBe(404);
  });
});

describe('who may set the rights', () => {
  it('shows the finance manager the kinds, the factories and everyone with their rights', async () => {
    const r = await h.call('GET', '/access/paper-permissions', { token: tokens.finance! });
    expect(r.status).toBe(200);
    expect(r.body.kinds.map((k: { code: string }) => k.code)).toEqual(PAPER_PERMISSION_KINDS.map((k) => k.code));
    expect(r.body.sites.map((s: { code: string }) => s.code)).toEqual(['BNF', 'RNF']);
    const employee = (r.body.users as { fullName: string; grants: unknown[] }[]).find((u) => u.fullName === 'Hana Employee');
    expect(employee?.grants.length).toBeGreaterThan(0);
  });

  it('refuses an account without the access capability, and refuses a right that makes no sense', async () => {
    const employee = await idOf('employee');
    expect((await h.call('GET', '/access/paper-permissions', { token: tokens.employee! })).status).toBe(403);
    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.print, siteId: h.sites.F1 }], tokens.employee!)).status).toBe(403);

    expect((await setRights(employee, [{ permission: 'papers.approve', siteId: h.sites.F1 }])).status).toBe(422);
    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.send, siteId: h.sites.F1 }])).status).toBe(422);
    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.send, siteId: h.sites.F1, counterpartSiteId: h.sites.F1 }])).status).toBe(422);
  });

  it('keeps an approving account out of the finance manager reach, and audits the change', async () => {
    const cfo = await idOf('cfo');
    const theirs: PaperGrantInput[] = [{ permission: PAPER_PERMISSION.print, siteId: h.sites.F1 }];
    expect((await setRights(cfo, theirs, tokens.finance!)).status).toBe(403);
    expect((await setRights(cfo, theirs, tokens.gm!)).status).toBe(200);

    const audit = await h.pool.query(`SELECT before, after FROM audit_log WHERE entity = 'user_paper_permissions' AND entity_id = $1 ORDER BY seq DESC LIMIT 1`, [cfo]);
    expect(audit.rows[0].after).toMatchObject({ grants: theirs });
    expect((audit.rows[0].before as { grants: unknown[] }).grants.length).toBeGreaterThan(0);
  });
});

describe('paper rights sent to the access endpoint', () => {
  // The field used to be accepted and dropped, so a screen could report success while the grants
  // stayed empty. It is now refused with the field named.
  it('are refused with the field named instead of silently dropped', async () => {
    const employee = await idOf('employee');
    const r = await h.call('PUT', `/access/users/${employee}`, {
      token: tokens.cfo!,
      body: { typeCodes: [], siteIds: [h.sites.F1], paperPermissions: [{ permission: 'create', siteId: h.sites.F1 }] },
    });
    expect(r.status).toBe(422);
    expect(JSON.stringify(r.body)).toContain('paperPermissions');
  });
});
