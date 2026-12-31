import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const departmentId: { value: string } = { value: '' };

export const tokens: Record<string, string> = {};

export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);

beforeAll(async () => {
  h.value = await startHarness();
  departmentId.value = (await h.value.pool.query(`SELECT d.id FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.code = 'BNF' ORDER BY d.name_en LIMIT 1`)).rows[0].id;
  for (const key of ['cfo', 'gm', 'finance', 'employee', 'deptmanager', 'factorymanager']) tokens[key] = await h.value.login(key);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const draftBody = (typeCode: string, payload: Record<string, unknown>) => ({ typeCode, siteId: h.value.sites.F1, summary: 'Account test', amount: '100.00', currency: 'EGP', payload });

/**
 * An account created the way every account is created now: by an administrator from inside, with its
 * department and locations, then approved by a second administrator (maker-checker). The person signs
 * in afterwards; there is no public form that makes an ordinary account.
 */
export async function createAccount(email: string, roles: string[] = ['standard_user'], password = 'Passw0rd!xyz'): Promise<{ token: string; id: string }> {
  const made = await h.value.call('POST', '/users', {
    token: tokens.cfo!,
    body: { email, fullName: 'Rana Registrant', password, roleCodes: roles, departmentId: departmentId.value, siteIds: [h.value.sites.F1] },
  });
  expect(made.status).toBe(202);
  const approved = await h.value.call('POST', `/privilege-changes/${(made.body as { privilegeChangeRequestId: string }).privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  expect(approved.status).toBe(200);
  const login = await h.value.call('POST', '/auth/login', { body: { email, password } });
  expect(login.status).toBe(200);
  return { token: login.body.accessToken as string, id: (made.body as { id: string }).id };
}

describe('accounts created by an administrator, and the access grants that follow', () => {
  it('a new account has the role it was given, no creatable types and no document of its own', async () => {
    const { token } = await createAccount('rana@flow.demo');
    const me = await h.value.call('GET', '/me', { token });
    expect(me.body.roles).toEqual(['standard_user']);
    expect(me.body.publicId).toMatch(/^FL-\d+$/);
    const types = await h.value.call('GET', '/document-types', { token });
    expect(types.body.items).toEqual([]);
    expect((await h.value.call('POST', '/documents', { token, body: draftBody('CDV', { payee: 'X', paymentMethod: 'cash', purpose: 'Y' }) })).status).toBe(403);
  });

  it('the account carries its department, and an unknown department is refused', async () => {
    const { token } = await createAccount('dept@flow.demo');
    expect((await h.value.call('GET', '/me', { token })).body.departmentId).toBe(departmentId.value);
    const bad = await h.value.call('POST', '/users', {
      token: tokens.cfo!,
      body: { email: 'baddept@flow.demo', fullName: 'Bad Dept', password: 'Passw0rd!xyz', roleCodes: ['standard_user'], departmentId: '00000000-0000-0000-0000-000000000000', siteIds: [h.value.sites.F1] },
    });
    expect(bad.status).toBe(422);
  });

  it('rejects a duplicate email, a weak password, an unknown role and a top role', async () => {
    const dup = await h.value.call('POST', '/users', {
      token: tokens.cfo!,
      body: { email: 'RANA@flow.demo', fullName: 'Dup Person', password: 'Passw0rd!xyz', roleCodes: ['standard_user'], siteIds: [h.value.sites.F1] },
    });
    expect(dup.status).toBe(409);
    expect((await h.value.call('POST', '/users', { token: tokens.cfo!, body: { email: 'weak@flow.demo', fullName: 'Weak Person', password: 'short', roleCodes: ['standard_user'] } })).status).toBe(422);
    expect((await h.value.call('POST', '/users', { token: tokens.cfo!, body: { email: 'wizard@flow.demo', fullName: 'Wizard Person', password: 'Passw0rd!xyz', roleCodes: ['wizard'] } })).status).toBe(422);
    expect((await h.value.call('POST', '/users', { token: tokens.cfo!, body: { email: 'top@flow.demo', fullName: 'Top Role', password: 'Passw0rd!x', roleCodes: ['standard_user', 'cfo'] } })).status).toBe(422);
  });

  it('creation carries no position, and the person picks their own language afterwards', async () => {
    // The position is the administrator's to set on the account, never something the person types
    // into a public form; the request that carries one is refused rather than silently ignored.
    const withPosition = await h.value.call('POST', '/users', {
      token: tokens.cfo!,
      body: { email: 'pos@flow.demo', fullName: 'Pos Person', password: 'Passw0rd!xyz', roleCodes: ['standard_user'], jobTitle: 'Senior Accountant' },
    });
    expect(withPosition.status).toBe(422);
    expect(withPosition.body.error.fields.jobTitle).toBe('unrecognized_key');
    const { token } = await createAccount('lang@flow.demo');
    expect((await h.value.call('PATCH', '/me', { token, body: { locale: 'ar' } })).status).toBe(204);
    expect((await h.value.call('GET', '/me', { token })).body.locale).toBe('ar');
  });

  it('neither the access screen nor user admin can grant the CFO or GM role, and the GM has the CFO\'s user-admin powers', async () => {
    const { token, id } = await createAccount('noroles@flow.demo');
    expect((await h.value.call('PUT', `/access/users/${id}`, { token: tokens.cfo!, body: { typeCodes: [], siteIds: [h.value.sites.F1], roleCodes: ['standard_user', 'cfo'] } })).status).toBe(422);
    expect((await h.value.call('PUT', `/users/${id}/roles`, { token: tokens.cfo!, body: { roleCodes: ['standard_user', 'gm'] } })).status).toBe(422);
    // The GM can do the same user-admin work the CFO can.
    expect((await h.value.call('GET', '/users', { token: tokens.gm! })).status).toBe(200);
    const gmRoles = await h.value.call('PUT', `/users/${id}/roles`, { token: tokens.gm!, body: { roleCodes: ['standard_user', 'accountant'] } });
    expect(gmRoles.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${gmRoles.body.privilegeChangeRequestId}/approve`, { token: tokens.cfo!, body: {} })).status).toBe(200);
    expect((await h.value.call('GET', '/me', { token })).body.roles).toContain('accountant');
    expect((await h.value.call('PUT', `/users/${id}/roles`, { token: tokens.gm!, body: { roleCodes: ['standard_user', 'gm'] } })).status).toBe(422);
  });

  it('finance manager grants CDV creation and a factory; the account can then create only CDV', async () => {
    const { token, id } = await createAccount('sara@flow.demo');
    const list = await h.value.call('GET', '/access/users', { token: tokens.finance! });
    expect(list.status).toBe(200);
    expect(list.body.items.find((u: { id: string }) => u.id === id).roleCodes).toEqual(['standard_user']);
    const put = await h.value.call('PUT', `/access/users/${id}`, { token: tokens.finance!, body: { typeCodes: ['CDV'], siteIds: [h.value.sites.F1] } });
    expect(put.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${put.body.privilegeChangeRequestId}/approve`, { token: tokens.cfo!, body: {} })).status).toBe(200);
    const types = await h.value.call('GET', '/document-types', { token });
    expect(types.body.items.map((x: { code: string }) => x.code)).toEqual(['CDV']);
    const notes = await h.value.call('GET', '/notifications', { token });
    expect(notes.body.items.map((n: { event: string }) => n.event)).toContain('access_granted');
    expect((await h.value.call('POST', '/documents', { token, body: draftBody('CDV', { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' }) })).status).toBe(201);
    expect((await h.value.call('POST', '/documents', { token, body: draftBody('PR', { description: 'x', requiredBy: '2026-12-20' }) })).status).toBe(403);
  });

  it('only finance manager, CFO and GM manage access; the finance manager cannot touch approvers or roles', async () => {
    const me = await h.value.call('GET', '/me', { token: tokens.deptmanager! });
    expect((await h.value.call('GET', '/access/users', { token: tokens.employee! })).status).toBe(403);
    expect((await h.value.call('PUT', `/access/users/${me.body.id}`, { token: tokens.finance!, body: { typeCodes: [], siteIds: [h.value.sites.F1] } })).status).toBe(403);
    const { id } = await createAccount('omar@flow.demo');
    expect((await h.value.call('PUT', `/access/users/${id}`, { token: tokens.finance!, body: { typeCodes: [], siteIds: [], roleCodes: ['cfo'] } })).status).toBe(403);
    const grant = await h.value.call('PUT', `/access/users/${id}`, { token: tokens.cfo!, body: { typeCodes: ['PR'], siteIds: [h.value.sites.F1], roleCodes: ['standard_user'] } });
    expect(grant.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${grant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    expect((await h.value.call('PUT', `/access/users/${id}`, { token: tokens.cfo!, body: { typeCodes: ['NOPE'], siteIds: [] } })).status).toBe(422);
  });

  it('document lists and chat carry the creator Flow ID and photo flag', async () => {
    await h.value.call('POST', '/documents', { token: tokens.employee!, body: draftBody('PR', { description: 'ids', requiredBy: '2026-12-20' }) });
    const mine = await h.value.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    expect(mine.body.items[0].creatorPublicId).toMatch(/^FL-\d+$/);
    expect(typeof mine.body.items[0].creatorHasAvatar).toBe('boolean');
    const detail = await h.value.call('GET', `/documents/${mine.body.items[0].id}`, { token: tokens.employee! });
    expect(detail.body.creatorPublicId).toBe(mine.body.items[0].creatorPublicId);
    const contacts = await h.value.call('GET', '/dm/contacts', { token: tokens.employee! });
    expect(contacts.body.items[0].public_id).toMatch(/^FL-\d+$/);
  });

  it('existing demo users keep their behaviour', async () => {
    const types = await h.value.call('GET', '/document-types', { token: tokens.employee! });
    expect(types.body.items.map((x: { code: string }) => x.code).sort()).toEqual(['CDV', 'PCV', 'PR']);
  });
});
