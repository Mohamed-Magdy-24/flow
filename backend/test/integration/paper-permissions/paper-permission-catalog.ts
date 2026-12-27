import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { PAPER_PERMISSION, PAPER_PERMISSION_KINDS, type PaperGrantInput } from '../../../src/domain/paper-permissions.js';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

beforeAll(async () => {
  h.value = await startHarness();
  for (const key of ['cfo', 'gm', 'finance', 'employee', 'employee2', 'accountsadmin', 'factorymanager2']) tokens[key] = await h.value.login(key);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const stepOf = (roleCode: string) => ({
  roleCode,
  resolver: roleCode === 'dept_manager' ? 'creator_department_manager' : roleCode === 'factory_manager' ? 'creator_factory_manager' : 'fixed_role',
  actionKind: 'approve',
});

export async function createType(code: string): Promise<void> {
  const r = await h.value.call('POST', '/admin/document-types', {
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

export async function idOf(key: string): Promise<string> {
  const me = await h.value.call('GET', '/me', { token: tokens[key]! });
  return me.body.id as string;
}

// Maker-checker: an expanding grant waits (202); the other top approver checks it.
async function checked(r: { status: number; body: { privilegeChangeRequestId?: string } }, maker: string, appliedStatus: number) {
  if (r.status !== 202) return r;
  const checker = maker === tokens.gm ? tokens.cfo! : tokens.gm!;
  const approved = await h.value.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: checker, body: {} });
  return { ...r, status: approved.status === 200 ? appliedStatus : approved.status };
}

export async function setAccess(userId: string, body: { typeCodes?: string[]; siteIds: string[]; paperPermissions?: PaperGrantInput[] }, token = tokens.cfo!) {
  return checked(await h.value.call('PUT', `/access/users/${userId}`, { token, body: { typeCodes: body.typeCodes ?? [], siteIds: body.siteIds, ...(body.paperPermissions ? { paperPermissions: body.paperPermissions } : {}) } }), token, 204);
}

export async function setRights(userId: string, grants: PaperGrantInput[], token = tokens.cfo!) {
  return checked(await h.value.call('PUT', `/access/users/${userId}/paper-permissions`, { token, body: { grants } }), token, 200);
}

export async function submit(typeCode: string, siteId = h.value.sites.F1, token = tokens.employee!): Promise<string> {
  const draft = await h.value.call('POST', '/documents', { token, body: { typeCode, siteId, summary: 'Paper rights check', payload: { note: 'x' } } });
  expect(draft.status).toBe(201);
  expect((await h.value.call('POST', `/documents/${draft.body.id}/submit`, { token, body: { version: draft.body.version } })).status).toBe(204);
  return draft.body.id as string;
}

describe('the paper permission catalog', () => {
  it('is the list the database holds, so the screen, the API and the enforcement cannot drift', async () => {
    const r = await h.value.pool.query('SELECT code, direction, position FROM paper_permission_kinds ORDER BY position, code');
    expect(r.rows).toEqual(PAPER_PERMISSION_KINDS.map((k) => ({ code: k.code, direction: k.direction, position: k.position })));
  });
});

describe('creating a paper in a factory', () => {
  it('needs the create right there, and granting a factory brings it with the printing right', async () => {
    await createType('PPR');
    const employee = await idOf('employee');
    expect((await setAccess(employee, { typeCodes: ['PPR'], siteIds: [h.value.sites.F1] })).status).toBe(204);

    const granted = await h.value.call('GET', `/access/users/${employee}/paper-permissions`, { token: tokens.cfo! });
    const rights = (granted.body.grants as { permission: string; siteCode: string }[]).map((g) => `${g.permission}@${g.siteCode}`);
    expect(rights).toEqual([`${PAPER_PERMISSION.create}@BNF`, `${PAPER_PERMISSION.print}@BNF`]);

    expect((await h.value.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'PPR', siteId: h.value.sites.F1, summary: 'Allowed', payload: { note: 'x' } } })).status).toBe(201);

    // Taking the create right away stops new papers without touching the type or factory grant.
    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.print, siteId: h.value.sites.F1 }])).status).toBe(200);
    const refused = await h.value.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'PPR', siteId: h.value.sites.F1, summary: 'Refused', payload: { note: 'x' } } });
    expect(refused.status).toBe(403);
  });

  it('keeps the create right when a factory is granted explicitly, and drops the rights of a factory taken away', async () => {
    const employee = await idOf('employee');
    expect((await setAccess(employee, { typeCodes: ['PPR'], siteIds: [h.value.sites.F1, h.value.sites.F2] })).status).toBe(204);
    const both = await h.value.call('GET', `/access/users/${employee}/paper-permissions`, { token: tokens.cfo! });
    expect((both.body.grants as unknown[]).length).toBe(4);

    expect((await setAccess(employee, { typeCodes: ['PPR'], siteIds: [h.value.sites.F1] })).status).toBe(204);
    const one = await h.value.call('GET', `/access/users/${employee}/paper-permissions`, { token: tokens.cfo! });
    expect((one.body.grants as { siteCode: string }[]).map((g) => g.siteCode)).toEqual(['BNF', 'BNF']);
  });
});

describe('the paper original between factories', () => {
  it('is sent on the route that names the destination, and the way back is its own right', async () => {
    await createType('PPX');
    const employee = await idOf('employee');
    const employee2 = await idOf('employee2');
    const cfo = await idOf('cfo');
    await setAccess(employee, { typeCodes: ['PPX'], siteIds: [h.value.sites.F1] });
    await setAccess(employee2, { typeCodes: ['PPX'], siteIds: [h.value.sites.F2] });
    const id = await submit('PPX');

    // One direction only: BNF to RNF.
    expect((await setRights(cfo, [
      { permission: PAPER_PERMISSION.send, siteId: h.value.sites.F1, counterpartSiteId: h.value.sites.F2 },
      { permission: PAPER_PERMISSION.receive, siteId: h.value.sites.F1 },
      { permission: PAPER_PERMISSION.receive, siteId: h.value.sites.F2 },
    ])).status).toBe(200);

    const sent = await h.value.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.cfo!, body: { toSiteId: h.value.sites.F2 } });
    expect(sent.status).toBe(201);
    expect((await h.value.call('POST', `/tracking/documents/${id}/movements/${sent.body.id}/receive`, { token: tokens.accountsadmin! })).status).toBe(204);

    // A paper raised in RNF needs the RNF to BNF right, which nobody holds here.
    const fromRnf = await submit('PPX', h.value.sites.F2, tokens.employee2!);
    expect((await h.value.call('POST', `/tracking/documents/${fromRnf}/movements`, { token: tokens.cfo!, body: { toSiteId: h.value.sites.F1 } })).status).toBe(403);

    // The accounts admin can receive in both factories but holds no send route at all.
    const accountsadmin = await idOf('accountsadmin');
    expect((await setRights(accountsadmin, [
      { permission: PAPER_PERMISSION.receive, siteId: h.value.sites.F1 },
      { permission: PAPER_PERMISSION.receive, siteId: h.value.sites.F2 },
    ])).status).toBe(200);
    expect((await h.value.call('POST', `/tracking/documents/${fromRnf}/movements`, { token: tokens.accountsadmin!, body: { toSiteId: h.value.sites.F1 } })).status).toBe(403);
  });

  it('needs the receive right at the factory the paper arrived in', async () => {
    const employee = await idOf('employee');
    const accountsadmin = await idOf('accountsadmin');
    await setAccess(employee, { typeCodes: ['PPX'], siteIds: [h.value.sites.F1] });
    const id = await submit('PPX');

    expect((await setRights(accountsadmin, [{ permission: PAPER_PERMISSION.receive, siteId: h.value.sites.F1 }])).status).toBe(200);
    const sent = await h.value.call('POST', `/tracking/documents/${id}/movements`, { token: tokens.cfo!, body: { toSiteId: h.value.sites.F2 } });
    expect(sent.status).toBe(201);
    const refused = await h.value.call('POST', `/tracking/documents/${id}/movements/${sent.body.id}/receive`, { token: tokens.accountsadmin! });
    expect(refused.status).toBe(403);

    expect((await setRights(accountsadmin, [
      { permission: PAPER_PERMISSION.receive, siteId: h.value.sites.F1 },
      { permission: PAPER_PERMISSION.receive, siteId: h.value.sites.F2 },
    ])).status).toBe(200);
    expect((await h.value.call('POST', `/tracking/documents/${id}/movements/${sent.body.id}/receive`, { token: tokens.accountsadmin! })).status).toBe(204);
  });
});
