import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('user admin', () => {
  it('creates a user with roles, department and sites; the new user can log in', async () => {
    const depts = await h.call('GET', '/departments', { token: tokens.cfo! });
    expect(depts.status).toBe(200);
    // Departments are ordered by factory id (a uuid), so the first row is not
    // necessarily in F1; pick one in the factory granted below, which
    // createUser requires (the department must belong to a granted factory).
    const dept = (depts.body as { items: { id: string; siteId: string }[] }).items.find((d) => d.siteId === h.sites.F1)!;

    const r = await h.call('POST', '/users', {
      token: tokens.cfo!,
      body: { email: 'newaccountant@test.flow.demo', fullName: 'Nadia New', password: 'Passw0rd!x', roleCodes: ['standard_user', 'accountant'], departmentId: dept.id, siteIds: [h.sites.F1] },
    });
    // Maker-checker: the account waits bare and disabled until the GM approves its grant.
    expect(r.status).toBe(202);
    const { id } = r.body as { id: string };
    expect((await h.call('POST', '/auth/login', { body: { email: 'newaccountant@test.flow.demo', password: 'Passw0rd!x' } })).status).not.toBe(200);
    expect((await h.call('POST', `/privilege-changes/${(r.body as { privilegeChangeRequestId: string }).privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);

    const login = await h.call('POST', '/auth/login', { body: { email: 'newaccountant@test.flow.demo', password: 'Passw0rd!x' } });
    expect(login.status).toBe(200);

    const users = await h.call('GET', '/users', { token: tokens.cfo! });
    const created = (users.body as { items: { id: string; roleCodes: string[]; siteIds: string[]; departmentId: string }[] }).items.find((u) => u.id === id)!;
    expect(created.roleCodes.sort()).toEqual(['accountant', 'standard_user']);
    expect(created.siteIds).toEqual([h.sites.F1]);
    expect(created.departmentId).toBe(dept.id);

    const replace = await h.call('PUT', `/users/${id}/roles`, { token: tokens.cfo!, body: { roleCodes: ['standard_user', 'purchasing_manager'] } });
    expect(replace.status).toBe(202);
    expect((await h.call('POST', `/privilege-changes/${replace.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    const after = await h.call('GET', '/users', { token: tokens.cfo! });
    const updated = (after.body as { items: { id: string; roleCodes: string[] }[] }).items.find((u) => u.id === id)!;
    expect(updated.roleCodes.sort()).toEqual(['purchasing_manager', 'standard_user']);
  });

  it('rejects non-CFO callers, duplicate emails and unknown roles', async () => {
    expect(
      (await h.call('POST', '/users', { token: tokens.employee!, body: { email: 'x@test.flow.demo', fullName: 'X Y', password: 'Passw0rd!x', roleCodes: ['standard_user'] } })).status,
    ).toBe(403);
    expect(
      (await h.call('POST', '/users', { token: tokens.cfo!, body: { email: 'employee@flow.test', fullName: 'Dup E', password: 'Passw0rd!x', roleCodes: ['standard_user'] } })).status,
    ).toBe(409);
    expect(
      (await h.call('POST', '/users', { token: tokens.cfo!, body: { email: 'y@test.flow.demo', fullName: 'Y Z', password: 'Passw0rd!x', roleCodes: ['wizard'] } })).status,
    ).toBe(422);
  });
});
