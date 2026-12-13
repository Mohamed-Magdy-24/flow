import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let departmentId = '';
const tokens: Record<string, string> = {};
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);

beforeAll(async () => {
  h = await startHarness();
  departmentId = (await h.pool.query(`SELECT d.id FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.code = 'BNF' ORDER BY d.name_en LIMIT 1`)).rows[0].id;
  for (const key of ['cfo', 'gm', 'finance', 'employee', 'deptmanager', 'factorymanager']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const draftBody = (typeCode: string, payload: Record<string, unknown>) => ({ typeCode, siteId: h.sites.F1, summary: 'Account test', amount: '100.00', currency: 'EGP', payload });

async function register(email: string) {
  const r = await h.call('POST', '/auth/register', { body: { fullName: 'Rana Registrant', email, password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId } });
  expect(r.status).toBe(201);
  return r.body.accessToken as string;
}

describe('registration and access grants', () => {
  it('a new registration has only the normal user role, no sites or creatable types', async () => {
    const t = await register('rana@test.flow.demo');
    const me = await h.call('GET', '/me', { token: t });
    expect(me.body.roles).toEqual(['standard_user']);
    expect(me.body.sites).toEqual([]);
    expect(me.body.publicId).toMatch(/^FL-\d+$/);
    const types = await h.call('GET', '/document-types', { token: t });
    expect(types.body.items).toEqual([]);
    const create = await h.call('POST', '/documents', { token: t, body: draftBody('CDV', { payee: 'X', paymentMethod: 'cash', purpose: 'Y' }) });
    expect(create.status).toBe(403);
  });

  it('keeps the language chosen on the registration form', async () => {
    const ar = await h.call('POST', '/auth/register', { body: { fullName: 'Layla Arabic', email: 'layla@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId, locale: 'ar' } });
    expect(ar.status).toBe(201);
    expect((await h.call('GET', '/me', { token: ar.body.accessToken })).body.locale).toBe('ar');
    const dflt = await h.call('POST', '/auth/register', { body: { fullName: 'Eli English', email: 'eli@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId } });
    expect((await h.call('GET', '/me', { token: dflt.body.accessToken })).body.locale).toBe('en');
    expect((await h.call('POST', '/auth/register', { body: { fullName: 'Bad Lang', email: 'badlang@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId, locale: 'fr' } })).status).toBe(422);
  });

  it('rejects duplicate email and weak password', async () => {
    // An existing email gets the same 201 and a same-shaped session as a new one, but the token opens nothing (no enumeration).
    const dup = await h.call('POST', '/auth/register', { body: { fullName: 'Dup', email: 'RANA@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId } });
    expect(dup.status).toBe(201);
    const decoy = (dup.body as { accessToken: string }).accessToken;
    expect(typeof decoy).toBe('string');
    expect((await h.call('GET', '/me', { token: decoy })).status).toBe(401);
    expect((await h.call('POST', '/auth/register', { body: { fullName: 'Weak', email: 'weak@test.flow.demo', password: 'short', jobTitle: 'Accountant', departmentId } })).status).toBe(422);
    // registration cannot smuggle roles
    expect((await h.call('POST', '/auth/register', { body: { fullName: 'Evil', email: 'evil@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId, roleCodes: ['cfo'] } })).status).toBe(422);
  });

  it('registration requires a position, stores it, and rejects an empty or oversized one', async () => {
    const base = { fullName: 'Pos Person', password: 'Passw0rd!xyz', departmentId };
    expect((await h.call('POST', '/auth/register', { body: { ...base, email: 'pos1@test.flow.demo' } })).status).toBe(422);
    expect((await h.call('POST', '/auth/register', { body: { ...base, email: 'pos2@test.flow.demo', jobTitle: ' ' } })).status).toBe(422);
    expect((await h.call('POST', '/auth/register', { body: { ...base, email: 'pos3@test.flow.demo', jobTitle: 'x'.repeat(81) } })).status).toBe(422);
    const ok = await h.call('POST', '/auth/register', { body: { ...base, email: 'pos4@test.flow.demo', jobTitle: '  Senior Accountant ' } });
    expect(ok.status).toBe(201);
    const me = await h.call('GET', '/me', { token: ok.body.accessToken });
    expect(me.body.jobTitle ?? me.body.profile?.jobTitle).toBe('Senior Accountant');
  });

  it('registration requires a real department and carries it from signup', async () => {
    expect((await h.call('POST', '/auth/register', { body: { fullName: 'No Dept', email: 'nodept@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant' } })).status).toBe(422);
    expect(
      (await h.call('POST', '/auth/register', { body: { fullName: 'Bad Dept', email: 'baddept@test.flow.demo', password: 'Passw0rd!xyz', jobTitle: 'Accountant', departmentId: '00000000-0000-0000-0000-000000000000' } })).status,
    ).toBe(422);
    const options = await h.call('GET', '/auth/registration-options');
    expect(options.status).toBe(200);
    expect((options.body.departments as { id: string; siteCode: string }[]).some((d) => d.id === departmentId && d.siteCode === 'BNF')).toBe(true);
    const t = await register('dept@test.flow.demo');
    const me = await h.call('GET', '/me', { token: t });
    expect(me.body.departmentId).toBe(departmentId);
  });

  it('neither the access screen nor user admin can grant the CFO or GM role, and the GM has the CFO\'s user-admin powers', async () => {
    const t = await register('noroles@test.flow.demo');
    const me = await h.call('GET', '/me', { token: t });
    const viaAccess = await h.call('PUT', `/access/users/${me.body.id}`, { token: tokens.cfo!, body: { typeCodes: [], siteIds: [h.sites.F1], roleCodes: ['standard_user', 'cfo'] } });
    expect(viaAccess.status).toBe(422);
    const viaUsers = await h.call('PUT', `/users/${me.body.id}/roles`, { token: tokens.cfo!, body: { roleCodes: ['standard_user', 'gm'] } });
    expect(viaUsers.status).toBe(422);
    const createTop = await h.call('POST', '/users', { token: tokens.cfo!, body: { email: 'top@test.flow.demo', fullName: 'Top Role', password: 'Passw0rd!x', roleCodes: ['standard_user', 'cfo'] } });
    expect(createTop.status).toBe(422);
    // The GM can do the same user-admin work the CFO can.
    const gmList = await h.call('GET', '/users', { token: tokens.gm! });
    expect(gmList.status).toBe(200);
    const gmRoles = await h.call('PUT', `/users/${me.body.id}/roles`, { token: tokens.gm!, body: { roleCodes: ['standard_user', 'accountant'] } });
    expect(gmRoles.status).toBe(204);
    const gmRolesBlocked = await h.call('PUT', `/users/${me.body.id}/roles`, { token: tokens.gm!, body: { roleCodes: ['standard_user', 'gm'] } });
    expect(gmRolesBlocked.status).toBe(422);
  });

  it('finance manager grants CDV creation and a factory; the account can then create only CDV', async () => {
    const t = await register('sara@test.flow.demo');
    const me = await h.call('GET', '/me', { token: t });
    const list = await h.call('GET', '/access/users', { token: tokens.finance! });
    expect(list.status).toBe(200);
    const sara = list.body.items.find((u: { id: string }) => u.id === me.body.id);
    expect(sara.roleCodes).toEqual(['standard_user']);
    const put = await h.call('PUT', `/access/users/${me.body.id}`, { token: tokens.finance!, body: { typeCodes: ['CDV'], siteIds: [h.sites.F1] } });
    expect(put.status).toBe(204);
    const types = await h.call('GET', '/document-types', { token: t });
    expect(types.body.items.map((x: { code: string }) => x.code)).toEqual(['CDV']);
    const notes = await h.call('GET', '/notifications', { token: t });
    expect(notes.body.items.map((n: { event: string }) => n.event)).toContain('access_granted');
    expect((await h.call('POST', '/documents', { token: t, body: draftBody('CDV', { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' }) })).status).toBe(201);
    expect((await h.call('POST', '/documents', { token: t, body: draftBody('PR', { description: 'x', requiredBy: '2026-12-20' }) })).status).toBe(403);
  });

  it('only finance manager, CFO and GM manage access; the finance manager cannot touch approvers or roles', async () => {
    const me = await h.call('GET', '/me', { token: tokens.deptmanager! });
    expect((await h.call('GET', '/access/users', { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('PUT', `/access/users/${me.body.id}`, { token: tokens.finance!, body: { typeCodes: [], siteIds: [h.sites.F1] } })).status).toBe(403);
    const t = await register('omar@test.flow.demo');
    const omar = (await h.call('GET', '/me', { token: t })).body.id;
    expect((await h.call('PUT', `/access/users/${omar}`, { token: tokens.finance!, body: { typeCodes: [], siteIds: [], roleCodes: ['cfo'] } })).status).toBe(403);
    expect((await h.call('PUT', `/access/users/${omar}`, { token: tokens.cfo!, body: { typeCodes: ['PR'], siteIds: [h.sites.F1], roleCodes: ['standard_user'] } })).status).toBe(204);
    expect((await h.call('PUT', `/access/users/${omar}`, { token: tokens.cfo!, body: { typeCodes: ['NOPE'], siteIds: [] } })).status).toBe(422);
  });

  it('document lists and chat carry the creator Flow ID and photo flag', async () => {
    await h.call('POST', '/documents', { token: tokens.employee!, body: draftBody('PR', { description: 'ids', requiredBy: '2026-12-20' }) });
    const mine = await h.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    expect(mine.body.items[0].creatorPublicId).toMatch(/^FL-\d+$/);
    expect(typeof mine.body.items[0].creatorHasAvatar).toBe('boolean');
    const detail = await h.call('GET', `/documents/${mine.body.items[0].id}`, { token: tokens.employee! });
    expect(detail.body.creatorPublicId).toBe(mine.body.items[0].creatorPublicId);
    expect(detail.body.creatorPublicId).toMatch(/^FL-\d+$/);
    const contacts = await h.call('GET', '/dm/contacts', { token: tokens.employee! });
    expect(contacts.body.items[0].public_id).toMatch(/^FL-\d+$/);
  });

  it('existing demo users keep their behaviour', async () => {
    const types = await h.call('GET', '/document-types', { token: tokens.employee! });
    expect(types.body.items.map((x: { code: string }) => x.code).sort()).toEqual(['CDV', 'PCV', 'PR']);
  });
});

describe('profile and photo', () => {
  it('updates name and details, stores a photo, serves it to other users, rejects non-images', async () => {
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect((await h.call('PATCH', '/me', { token: tokens.employee!, body: { fullName: 'Edited Employee', jobTitle: 'Planner', phone: '+20 100 000 0000' } })).status).toBe(204);
    const after = await h.call('GET', '/me', { token: tokens.employee! });
    expect(after.body).toMatchObject({ fullName: 'Edited Employee', jobTitle: 'Planner', hasAvatar: false });

    const fd = new FormData();
    fd.append('file', new Blob([PNG], { type: 'image/png' }), 'me.png');
    const up = await h.app.inject({ method: 'POST', url: '/api/v1/me/avatar', headers: { authorization: `Bearer ${tokens.employee!}` }, payload: fd });
    expect(up.statusCode).toBe(204);
    const got = await h.app.inject({ method: 'GET', url: `/api/v1/users/${me.body.id}/avatar`, headers: { authorization: `Bearer ${tokens.cfo!}` } });
    expect(got.statusCode).toBe(200);
    expect(got.headers['content-type']).toBe('image/png');

    const bad = new FormData();
    bad.append('file', new Blob(['<html>not an image</html>'], { type: 'image/png' }), 'x.png');
    const rej = await h.app.inject({ method: 'POST', url: '/api/v1/me/avatar', headers: { authorization: `Bearer ${tokens.employee!}` }, payload: bad });
    expect(rej.statusCode).toBe(422);

    const dir = await h.call('GET', '/directory', { token: tokens.deptmanager! });
    const entry = dir.body.items.find((u: { id: string }) => u.id === me.body.id);
    expect(entry).toMatchObject({ fullName: 'Edited Employee', hasAvatar: true });
    expect(entry.email).toBeUndefined();
  });
});

describe('document type admin', () => {
  const base = {
    nameEn: 'Travel Request', nameAr: 'طلب سفر', creatorRoles: ['standard_user'], amountRequired: true, minAttachments: 1, enabled: true, terminalState: 'APPROVED',
    fields: [{ key: 'destination', type: 'text', required: true, labelKey: 'custom.destination', labelEn: 'Destination', labelAr: 'الوجهة' }],
    steps: [
      { roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve' },
      { roleCode: 'accounts_manager', resolver: 'fixed_role', actionKind: 'approve' },
    ],
  };

  it('is CFO and GM only', async () => {
    for (const k of ['employee', 'finance', 'deptmanager']) expect((await h.call('GET', '/admin/document-types', { token: tokens[k]! })).status).toBe(403);
    expect((await h.call('POST', '/admin/document-types', { token: tokens.finance!, body: { ...base, code: 'TRV' } })).status).toBe(403);
    expect((await h.call('GET', '/admin/document-types', { token: tokens.gm! })).status).toBe(200);
  });

  it('a new type runs through the cycle the CFO defined, and needs its required attachment', async () => {
    const c = await h.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'TRV' } });
    expect(c.status).toBe(201);
    // Zero access by default: the employee needs an explicit grant for the new type first.
    const empId = (await h.call('GET', '/me', { token: tokens.employee! })).body.id;
    expect((await h.call('PUT', `/access/users/${empId}`, { token: tokens.cfo!, body: { typeCodes: ['CDV', 'PCV', 'PR', 'TRV'], siteIds: [h.sites.F1] } })).status).toBe(204);
    const types = await h.call('GET', '/document-types', { token: tokens.employee! });
    expect(types.body.items.map((x: { code: string }) => x.code)).toContain('TRV');
    const d = await h.call('POST', '/documents', { token: tokens.employee!, body: draftBody('TRV', { destination: 'Cairo' }) });
    expect(d.status).toBe(201);
    const id = d.body.id as string;
    const submit = () => h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
    expect((await submit()).status).toBe(422);
    const fd = new FormData();
    fd.append('file', new Blob([PNG], { type: 'image/png' }), 'ticket.png');
    const up = await h.app.inject({ method: 'POST', url: `/api/v1/documents/${id}/attachments`, headers: { authorization: `Bearer ${tokens.employee!}` }, payload: fd });
    expect(up.statusCode).toBe(201);
    expect((await submit()).status).toBe(204);
    const mine0 = await h.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    const row = mine0.body.items.find((x: { id: string }) => x.id === id);
    expect(row.stepTotal).toBe(2);
    expect(row.stepRole).toBe('dept_manager');
  });

  it('editing the cycle keeps in-flight documents on the cycle they started with', async () => {
    const list = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const trv = list.body.items.find((x: { code: string }) => x.code === 'TRV');
    expect(trv.inFlight).toBeGreaterThan(0);
    const upd = await h.call('PUT', `/admin/document-types/${trv.id}`, {
      token: tokens.cfo!,
      body: { ...base, steps: [...base.steps, { roleCode: 'finance_manager', resolver: 'fixed_role', actionKind: 'approve' }] },
    });
    expect(upd.status).toBe(200);
    expect(upd.body.newWorkflowVersion).toBe(true);
    const mine = await h.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    const old = mine.body.items.find((x: { typeCode: string }) => x.typeCode === 'TRV');
    expect(old.stepTotal).toBe(2);
    const fresh = await h.call('POST', '/documents', { token: tokens.employee!, body: draftBody('TRV', { destination: 'Alex' }) });
    const fd = new FormData();
    fd.append('file', new Blob([PNG], { type: 'image/png' }), 't.png');
    await h.app.inject({ method: 'POST', url: `/api/v1/documents/${fresh.body.id}/attachments`, headers: { authorization: `Bearer ${tokens.employee!}` }, payload: fd });
    await h.call('POST', `/documents/${fresh.body.id}/submit`, { token: tokens.employee!, body: { version: fresh.body.version } });
    const mine2 = await h.call('GET', '/documents?scope=mine', { token: tokens.employee! });
    expect(mine2.body.items.find((x: { id: string }) => x.id === fresh.body.id).stepTotal).toBe(3);
  });

  it('validates input and records an audit entry', async () => {
    expect((await h.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'trv' } })).status).toBe(422);
    expect((await h.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'TRV' } })).status).toBe(409);
    expect((await h.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'BAD', steps: [] } })).status).toBe(422);
    expect((await h.call('POST', '/admin/document-types', { token: tokens.cfo!, body: { ...base, code: 'BAD', steps: [{ roleCode: 'accountant', resolver: 'creator_department_manager', actionKind: 'approve' }] } })).status).toBe(422);
    const n = await h.pool.query(`SELECT count(*)::int AS n FROM audit_log WHERE entity = 'document_type'`);
    expect(n.rows[0].n).toBeGreaterThanOrEqual(2);
  });

  it('a disabled type disappears from the creation list', async () => {
    const list = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
    const trv = list.body.items.find((x: { code: string }) => x.code === 'TRV');
    expect((await h.call('PUT', `/admin/document-types/${trv.id}`, { token: tokens.cfo!, body: { ...base, enabled: false, steps: trv.steps.map((s: Record<string, string>) => ({ roleCode: s.roleCode, resolver: s.resolver, actionKind: s.actionKind })) } })).status).toBe(200);
    const types = await h.call('GET', '/document-types', { token: tokens.employee! });
    expect(types.body.items.map((x: { code: string }) => x.code)).not.toContain('TRV');
  });
});
