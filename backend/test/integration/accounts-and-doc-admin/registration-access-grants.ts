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

export async function register(email: string) {
  const r = await h.value.call('POST', '/auth/register', { body: { fullName: 'Rana Registrant', email, password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId: departmentId.value } });
  expect(r.status).toBe(201);
  return r.body.accessToken as string;
}

describe('registration and access grants', () => {
  it('a new registration has only the normal user role, no sites or creatable types', async () => {
    const t = await register('rana@test.flow.demo');
    const me = await h.value.call('GET', '/me', { token: t });
    expect(me.body.roles).toEqual(['standard_user']);
    expect(me.body.sites).toEqual([]);
    expect(me.body.publicId).toMatch(/^FL-\d+$/);
    const types = await h.value.call('GET', '/document-types', { token: t });
    expect(types.body.items).toEqual([]);
    const create = await h.value.call('POST', '/documents', { token: t, body: draftBody('CDV', { payee: 'X', paymentMethod: 'cash', purpose: 'Y' }) });
    expect(create.status).toBe(403);
  });

  it('keeps the language chosen on the registration form', async () => {
    const ar = await h.value.call('POST', '/auth/register', { body: { fullName: 'Layla Arabic', email: 'layla@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId: departmentId.value, locale: 'ar' } });
    expect(ar.status).toBe(201);
    expect((await h.value.call('GET', '/me', { token: ar.body.accessToken })).body.locale).toBe('ar');
    const dflt = await h.value.call('POST', '/auth/register', { body: { fullName: 'Eli English', email: 'eli@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId: departmentId.value } });
    expect((await h.value.call('GET', '/me', { token: dflt.body.accessToken })).body.locale).toBe('en');
    expect((await h.value.call('POST', '/auth/register', { body: { fullName: 'Bad Lang', email: 'badlang@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId: departmentId.value, locale: 'fr' } })).status).toBe(422);
  });

  it('rejects duplicate email and weak password', async () => {
    // An existing email gets the same 201 and a same-shaped session as a new one, but the token opens nothing (no enumeration).
    const dup = await h.value.call('POST', '/auth/register', { body: { fullName: 'Dup', email: 'RANA@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId: departmentId.value } });
    expect(dup.status).toBe(201);
    const decoy = (dup.body as { accessToken: string }).accessToken;
    expect(typeof decoy).toBe('string');
    expect((await h.value.call('GET', '/me', { token: decoy })).status).toBe(401);
    expect((await h.value.call('POST', '/auth/register', { body: { fullName: 'Weak', email: 'weak@test.flow.demo', password: 'short', jobTitle: 'Accountant', departmentId: departmentId.value } })).status).toBe(422);
    // registration cannot smuggle roles
    expect((await h.value.call('POST', '/auth/register', { body: { fullName: 'Evil', email: 'evil@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId: departmentId.value, roleCodes: ['cfo'] } })).status).toBe(422);
  });

  it('registration requires a position, stores it, and rejects an empty or oversized one', async () => {
    const base = { fullName: 'Pos Person', password: 'Passw0rd!xyz', departmentId: departmentId.value };
    expect((await h.value.call('POST', '/auth/register', { body: { ...base, email: 'pos1@test.flow.demo' } })).status).toBe(422);
    expect((await h.value.call('POST', '/auth/register', { body: { ...base, email: 'pos2@test.flow.demo', jobTitle: ' ' } })).status).toBe(422);
    expect((await h.value.call('POST', '/auth/register', { body: { ...base, email: 'pos3@test.flow.demo', jobTitle: 'x'.repeat(81) } })).status).toBe(422);
    const ok = await h.value.call('POST', '/auth/register', { body: { ...base, email: 'pos4@test.flow.demo', jobTitle: '  Senior Accountant ' } });
    expect(ok.status).toBe(201);
    const me = await h.value.call('GET', '/me', { token: ok.body.accessToken });
    expect(me.body.jobTitle ?? me.body.profile?.jobTitle).toBe('Senior Accountant');
  });

  it('registration requires a real department and carries it from signup', async () => {
    expect((await h.value.call('POST', '/auth/register', { body: { fullName: 'No Dept', email: 'nodept@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant' } })).status).toBe(422);
    expect(
      (await h.value.call('POST', '/auth/register', { body: { fullName: 'Bad Dept', email: 'baddept@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId: '00000000-0000-0000-0000-000000000000' } })).status,
    ).toBe(422);
    const options = await h.value.call('GET', '/auth/registration-options');
    expect(options.status).toBe(200);
    expect((options.body.departments as { id: string; siteCode: string }[]).some((d) => d.id === departmentId.value && d.siteCode === 'BNF')).toBe(true);
    const t = await register('dept@test.flow.demo');
    const me = await h.value.call('GET', '/me', { token: t });
    expect(me.body.departmentId).toBe(departmentId.value);
  });

  it('neither the access screen nor user admin can grant the CFO or GM role, and the GM has the CFO\'s user-admin powers', async () => {
    const t = await register('noroles@test.flow.demo');
    const me = await h.value.call('GET', '/me', { token: t });
    const viaAccess = await h.value.call('PUT', `/access/users/${me.body.id}`, { token: tokens.cfo!, body: { typeCodes: [], siteIds: [h.value.sites.F1], roleCodes: ['standard_user', 'cfo'] } });
    expect(viaAccess.status).toBe(422);
    const viaUsers = await h.value.call('PUT', `/users/${me.body.id}/roles`, { token: tokens.cfo!, body: { roleCodes: ['standard_user', 'gm'] } });
    expect(viaUsers.status).toBe(422);
    const createTop = await h.value.call('POST', '/users', { token: tokens.cfo!, body: { email: 'top@test.flow.demo', fullName: 'Top Role', password: 'Passw0rd!x', roleCodes: ['standard_user', 'cfo'] } });
    expect(createTop.status).toBe(422);
    // The GM can do the same user-admin work the CFO can.
    const gmList = await h.value.call('GET', '/users', { token: tokens.gm! });
    expect(gmList.status).toBe(200);
    const gmRoles = await h.value.call('PUT', `/users/${me.body.id}/roles`, { token: tokens.gm!, body: { roleCodes: ['standard_user', 'accountant'] } });
    expect(gmRoles.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${gmRoles.body.privilegeChangeRequestId}/approve`, { token: tokens.cfo!, body: {} })).status).toBe(200);
    const gmRolesBlocked = await h.value.call('PUT', `/users/${me.body.id}/roles`, { token: tokens.gm!, body: { roleCodes: ['standard_user', 'gm'] } });
    expect(gmRolesBlocked.status).toBe(422);
  });

  it('finance manager grants CDV creation and a factory; the account can then create only CDV', async () => {
    const t = await register('sara@test.flow.demo');
    const me = await h.value.call('GET', '/me', { token: t });
    const list = await h.value.call('GET', '/access/users', { token: tokens.finance! });
    expect(list.status).toBe(200);
    const sara = list.body.items.find((u: { id: string }) => u.id === me.body.id);
    expect(sara.roleCodes).toEqual(['standard_user']);
    const put = await h.value.call('PUT', `/access/users/${me.body.id}`, { token: tokens.finance!, body: { typeCodes: ['CDV'], siteIds: [h.value.sites.F1] } });
    expect(put.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${put.body.privilegeChangeRequestId}/approve`, { token: tokens.cfo!, body: {} })).status).toBe(200);
    const types = await h.value.call('GET', '/document-types', { token: t });
    expect(types.body.items.map((x: { code: string }) => x.code)).toEqual(['CDV']);
    const notes = await h.value.call('GET', '/notifications', { token: t });
    expect(notes.body.items.map((n: { event: string }) => n.event)).toContain('access_granted');
    expect((await h.value.call('POST', '/documents', { token: t, body: draftBody('CDV', { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' }) })).status).toBe(201);
    expect((await h.value.call('POST', '/documents', { token: t, body: draftBody('PR', { description: 'x', requiredBy: '2026-12-20' }) })).status).toBe(403);
  });

  it('only finance manager, CFO and GM manage access; the finance manager cannot touch approvers or roles', async () => {
    const me = await h.value.call('GET', '/me', { token: tokens.deptmanager! });
    expect((await h.value.call('GET', '/access/users', { token: tokens.employee! })).status).toBe(403);
    expect((await h.value.call('PUT', `/access/users/${me.body.id}`, { token: tokens.finance!, body: { typeCodes: [], siteIds: [h.value.sites.F1] } })).status).toBe(403);
    const t = await register('omar@test.flow.demo');
    const omar = (await h.value.call('GET', '/me', { token: t })).body.id;
    expect((await h.value.call('PUT', `/access/users/${omar}`, { token: tokens.finance!, body: { typeCodes: [], siteIds: [], roleCodes: ['cfo'] } })).status).toBe(403);
    const omarGrant = await h.value.call('PUT', `/access/users/${omar}`, { token: tokens.cfo!, body: { typeCodes: ['PR'], siteIds: [h.value.sites.F1], roleCodes: ['standard_user'] } });
    expect(omarGrant.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${omarGrant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    expect((await h.value.call('PUT', `/access/users/${omar}`, { token: tokens.cfo!, body: { typeCodes: ['NOPE'], siteIds: [] } })).status).toBe(422);
  });

  it('document lists and chat carry the creator Flow ID and photo flag', async () => {
    await h.value.call('POST', '/documents', { token: tokens.employee!, body: draftBody('PR', { description: 'ids', requiredBy: '2026-12-20' }) });
    const mine = await h.value.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    expect(mine.body.items[0].creatorPublicId).toMatch(/^FL-\d+$/);
    expect(typeof mine.body.items[0].creatorHasAvatar).toBe('boolean');
    const detail = await h.value.call('GET', `/documents/${mine.body.items[0].id}`, { token: tokens.employee! });
    expect(detail.body.creatorPublicId).toBe(mine.body.items[0].creatorPublicId);
    expect(detail.body.creatorPublicId).toMatch(/^FL-\d+$/);
    const contacts = await h.value.call('GET', '/dm/contacts', { token: tokens.employee! });
    expect(contacts.body.items[0].public_id).toMatch(/^FL-\d+$/);
  });

  it('existing demo users keep their behaviour', async () => {
    const types = await h.value.call('GET', '/document-types', { token: tokens.employee! });
    expect(types.body.items.map((x: { code: string }) => x.code).sort()).toEqual(['CDV', 'PCV', 'PR']);
  });
});
