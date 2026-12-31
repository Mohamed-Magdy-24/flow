import { randomInt } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';
import { SetupCodeRepository } from '../../src/infrastructure/repositories/role-claim-repository.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'employee']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const signup = (body: Record<string, unknown>) => h.call('POST', '/auth/register', { body });
const base = { fullName: 'Claim Tester', password: 'Passw0rd!xyz-long', jobTitle: 'Boss' };
let pm1Id = '';
const roleList = async () => (await h.call('GET', '/auth/registration-options')).body.roles.map((r: { code: string }) => codeOf(r));
const codeOf = (r: { code: string }) => r.code;

describe('role claims at sign-up', () => {
  it('a critical role is claimed at sign-up, disappears from the options, and refuses a second claim', async () => {
    expect(await roleList()).toContain('purchasing_manager');
    const r = await signup({ ...base, email: 'pm1@flow.test', roleCode: 'purchasing_manager' });
    expect(r.status).toBe(201);
    pm1Id = (await h.call('GET', '/me', { token: r.body.accessToken })).body.id as string;
    expect(await roleList()).not.toContain('purchasing_manager');
    const taken = await signup({ ...base, email: 'pm2@flow.test', roleCode: 'purchasing_manager' });
    expect(taken.status).toBe(409);
    // The client shows the reason, not "the document changed": the code says a role was claimed, so a
    // person is told to choose another or ask the Administrator instead of re-ticking the same one.
    expect(taken.body.error.fields?.roleCode).toBe('role_taken');
    // The loser did not get an account either.
    expect((await h.call('POST', '/auth/login', { body: { email: 'pm2@flow.test', password: base.password } })).status).toBe(401);
  });

  it('two simultaneous sign-ups for one critical role: exactly one wins', async () => {
    // A fresh factory, so its Factory Manager claim is free.
    const site = await h.call('POST', '/sites', { token: tokens.cfo!, body: { code: 'F3', nameEn: 'Factory North', nameAr: 'المصنع الثالث' } });
    expect(site.status).toBe(201);
    const siteId = site.body.id as string;
    const [a, b] = await Promise.all([
      signup({ ...base, email: 'fm1@flow.test', roleCode: 'factory_manager', siteId }),
      signup({ ...base, email: 'fm2@flow.test', roleCode: 'factory_manager', siteId }),
    ]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    // The taken factory is reported so the form can hide it for this role.
    const opts = await h.call('GET', '/auth/registration-options');
    expect(opts.body.takenSiteIds).toContain(siteId);
    // Another factory's claim is still free.
    const site4 = await h.call('POST', '/sites', { token: tokens.cfo!, body: { code: 'F4', nameEn: 'Factory South', nameAr: 'المصنع الرابع' } });
    expect((await signup({ ...base, email: 'fm3@flow.test', roleCode: 'factory_manager', siteId: site4.body.id })).status).toBe(201);
  });

  it('sign-up cannot claim roles outside the signup list, or an admin-grant-only top role', async () => {
    expect((await signup({ ...base, email: 'sa@flow.test', roleCode: 'system_admin' })).status).toBe(422);
    // CFO/GM are admin-grant-only: never self-claimed at sign-up, vacant or
    // taken, and never offered in the registration options (migration 112).
    expect((await signup({ ...base, email: 'cfo2@flow.test', roleCode: 'cfo' })).status).toBe(422);
    expect((await signup({ ...base, email: 'gm2@flow.test', roleCode: 'gm' })).status).toBe(422);
    expect(await roleList()).not.toContain('cfo');
    expect(await roleList()).not.toContain('gm');
    expect((await signup({ ...base, email: 'x@flow.test', roleCode: 'super_root' })).status).toBe(422);
    expect((await signup({ ...base, email: 'fm9@flow.test', roleCode: 'factory_manager' })).status).toBe(422);
    expect((await signup({ ...base, email: 'fm10@flow.test', roleCode: 'factory_manager', siteId: '00000000-0000-0000-0000-000000000000' })).status).toBe(422);
  });

  it('the normal account is always open and never claimed', async () => {
    const dept = (await h.call('GET', '/auth/registration-options')).body.departments[0];
    const r = await signup({ ...base, email: 'normal1@flow.test', departmentId: dept.id });
    expect(r.status).toBe(201);
    const me = await h.call('GET', '/me', { token: r.body.accessToken });
    expect(me.body.roles).toEqual(['standard_user']);
    expect(await roleList()).toContain('standard_user');
  });

  it('administrator sign-up needs the one-time setup code, then the role is gone', async () => {
    expect((await signup({ ...base, email: 'adm1@flow.test', roleCode: 'administrator' })).status).toBe(403);
    expect((await signup({ ...base, email: 'adm1@flow.test', roleCode: 'administrator', activationCode: 'WRONGCODE1' })).status).toBe(403);
    const { generated } = await new SetupCodeRepository().ensure(h.pool, randomInt);
    expect(generated).toBeTruthy();
    const r = await signup({ ...base, email: 'adm1@flow.test', roleCode: 'administrator', activationCode: generated });
    expect(r.status).toBe(201);
    tokens.administrator = r.body.accessToken as string;
    const opts = await h.call('GET', '/auth/registration-options');
    expect(opts.body.administratorNeedsCode).toBe(false);
    expect((opts.body.roles as { code: string }[]).some((x) => x.code === 'administrator')).toBe(false);
    // The code is consumed and the role claimed: a second attempt fails even with the same code.
    expect((await signup({ ...base, email: 'adm2@flow.test', roleCode: 'administrator', activationCode: generated })).status).toBe(403);
  });

  it('only the administrator can delete an account, and deleting frees the role claim', async () => {
    expect((await h.call('DELETE', `/access/users/${pm1Id}`, { token: tokens.cfo! })).status).toBe(403);
    expect((await h.call('DELETE', `/access/users/${pm1Id}`, { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('DELETE', `/access/users/${pm1Id}`, { token: tokens.administrator! })).status).toBe(204);
    // The deleted account cannot log in and its role is claimable again.
    expect((await h.call('POST', '/auth/login', { body: { email: 'pm1@flow.test', password: base.password } })).status).toBe(401);
    expect(await roleList()).toContain('purchasing_manager');
    expect((await signup({ ...base, email: 'pm4@flow.test', roleCode: 'purchasing_manager' })).status).toBe(201);
  });

  it('deleted accounts disappear from the user lists, even with includeDisabled', async () => {
    const users = await h.call('GET', '/users?includeDisabled=1', { token: tokens.administrator! });
    const emails = (users.body.items as { email: string }[]).map((u) => u.email);
    expect(emails).not.toContain('pm1@flow.test');
    expect(emails).toContain('pm4@flow.test');
  });

  it('nobody can hand out users.delete as a capability override, not even the CFO', async () => {
    const employeeId = (await h.call('GET', '/me', { token: tokens.employee! })).body.id as string;
    const r = await h.call('PUT', `/access/users/${employeeId}/capabilities`, { token: tokens.cfo!, body: { overrides: [{ key: 'users.delete', effect: 'allow' }] } });
    expect(r.status).toBe(422);
    // And a direct delete attempt by that account still fails.
    const victim = (await h.call('GET', '/me', { token: tokens.employee! })).body.id as string;
    expect((await h.call('DELETE', `/access/users/${victim}`, { token: tokens.employee! })).status).toBe(403);
  });

  it('the administrator cannot delete their own account', async () => {
    const me = await h.call('GET', '/me', { token: tokens.administrator! });
    expect((await h.call('DELETE', `/access/users/${me.body.id}`, { token: tokens.administrator! })).status).toBe(403);
  });
});
