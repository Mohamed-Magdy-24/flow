import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let departmentId = '';

beforeAll(async () => {
  h = await startHarness();
  departmentId = (await h.pool.query(`SELECT d.id FROM departments d JOIN sites s ON s.id = d.site_id WHERE s.code = 'BNF' ORDER BY d.name_en LIMIT 1`)).rows[0].id;
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const signup = (email: string) =>
  h.call('POST', '/auth/register', { body: { fullName: 'Nour Newcomer', email, password: 'Passw0rd!xyz', jobTitle: 'Clerk', departmentId } });

describe('registration does not reveal which emails exist', () => {
  it('answers a new email and an existing email with the same status and shape', async () => {
    const fresh = await signup('nour.new@test.flow.demo');
    const again = await signup('nour.new@test.flow.demo');
    expect(fresh.status).toBe(201);
    expect(again.status).toBe(201);
    expect(typeof (fresh.body as { accessToken: unknown }).accessToken).toBe('string');
    expect(typeof (again.body as { accessToken: unknown }).accessToken).toBe('string');
    expect((again.body as { accessToken: string }).accessToken.split('.')).toHaveLength(3);
    expect(Object.keys(again.body as object).sort()).toEqual(Object.keys(fresh.body as object).sort());
  });

  it('sets the same kind of cookie for the existing email, which is not a working session, and records the attempt in the audit trail', async () => {
    const fresh = await signup('nour.fresh2@test.flow.demo');
    const again = await signup('nour.new@test.flow.demo');
    const cookieName = (r: { headers?: Record<string, unknown> }) => (String(r.headers?.['set-cookie']).split(';')[0] ?? '').split('=')[0];
    expect(cookieName(again)).not.toBe('');
    expect(cookieName(again)).toBe(cookieName(fresh));
    const decoyToken = (again.body as { accessToken: string }).accessToken;
    const me = await h.call('GET', '/me', { token: decoyToken });
    expect(me.status).toBe(401);
    const row = await h.pool.query(`SELECT count(*)::int AS n FROM audit_log WHERE action = 'register_duplicate'`);
    expect(row.rows[0].n).toBeGreaterThanOrEqual(1);
  });
});

describe('sign-in does not reveal which emails exist', () => {
  it('gives the same answer for an unknown email and a wrong password', async () => {
    const unknown = await h.call('POST', '/auth/login', { body: { email: 'nobody@test.flow.demo', password: 'Wrong-Password-1' } });
    const wrong = await h.call('POST', '/auth/login', { body: { email: 'employee@test.flow.demo', password: 'Wrong-Password-1' } });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect((unknown.body as { error: unknown }).error).toEqual((wrong.body as { error: unknown }).error);
  });
});
