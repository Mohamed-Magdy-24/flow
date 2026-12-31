import { createHash } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, TEST_PASSWORD, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
const SETUP_CODE = 'TESTCODE01';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee']) tokens[key] = await h.login(key);
  // The server issues this code at boot while no administrator exists (main.ts); the harness boots
  // the app without that step, so the same row is written here, hashed the way the repository hashes it.
  await h.pool.query('INSERT INTO setup_code (id, code_hash) VALUES (true, $1) ON CONFLICT (id) DO UPDATE SET code_hash = $1, consumed_at = NULL', [
    createHash('sha256').update(SETUP_CODE).digest('hex'),
  ]);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const signup = (body: Record<string, unknown>) => h.call('POST', '/auth/register', { body });
const person = { fullName: 'Mona Adel', email: 'mona@flow.test', password: TEST_PASSWORD };

/**
 * Public sign-up is the administrator's door and nothing else: the account that makes the first
 * administrator possible, claimed with the one-time code the server issues while none exists.
 * Every other account is created by an administrator from inside, with its role and locations.
 */
describe('public sign-up creates the administrator and nothing else', () => {
  it('offers the administrator door while nobody holds it', async () => {
    const r = await h.call('GET', '/auth/registration-options');
    expect(r.status).toBe(200);
    expect(r.body).toEqual({ administratorAvailable: true });
  });

  it('refuses a sign-up that names a role, a department or a position', async () => {
    // The form has no such fields, and the request schema is strict, so a hand-made request that
    // tries to claim a role is refused rather than silently ignored.
    const r = await signup({ ...person, activationCode: SETUP_CODE, roleCode: 'cfo', jobTitle: 'Boss' });
    expect(r.status).toBe(422);
    expect(r.body.error.fields.roleCode).toBe('unrecognized_key');
    expect(r.body.error.fields.jobTitle).toBe('unrecognized_key');
  });

  it('refuses a missing or wrong setup code, and creates no account', async () => {
    const wrong = await signup({ ...person, activationCode: 'WRONGCODE1' });
    expect(wrong.status).toBe(403);
    expect(wrong.body.error.fields.activationCode).toBe('setup_code_wrong');
    const missing = await signup({ ...person });
    expect(missing.status).toBe(422);
    expect(missing.body.error.fields.activationCode).toBe('invalid_type');
    expect((await h.call('POST', '/auth/login', { body: { email: person.email, password: person.password } })).status).toBe(401);
  });

  it('creates the administrator with the code, and the door closes behind them', async () => {
    const created = await signup({ ...person, activationCode: SETUP_CODE });
    expect(created.status).toBe(201);
    tokens.admin = created.body.accessToken;
    const me = await h.call('GET', '/me', { token: created.body.accessToken });
    expect(me.body.roles).toContain('administrator');
    expect(me.body.publicId).toMatch(/^FL-/);
    expect((await h.call('GET', '/auth/registration-options')).body).toEqual({ administratorAvailable: false });
    const again = await signup({ fullName: 'Second Admin', email: 'second.admin@flow.test', password: TEST_PASSWORD, activationCode: SETUP_CODE });
    expect(again.status).toBe(403);
    expect(again.body.error.fields.activationCode).toBe('administrator_taken');
  });

  it('creates an ordinary account only from inside, bare until its grant is approved', async () => {
    const r = await h.call('POST', '/users', {
      token: tokens.cfo!,
      body: { email: 'hired@flow.test', fullName: 'Hana Hired', password: TEST_PASSWORD, roleCodes: ['standard_user'] },
    });
    expect(r.status).toBe(202);
    expect((await h.call('POST', '/auth/login', { body: { email: 'hired@flow.test', password: TEST_PASSWORD } })).status).not.toBe(200);
    const approved = await h.call('POST', `/privilege-changes/${(r.body as { privilegeChangeRequestId: string }).privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
    expect(approved.status).toBe(200);
    expect((await h.call('POST', '/auth/login', { body: { email: 'hired@flow.test', password: TEST_PASSWORD } })).status).toBe(200);
  });
});

describe('account deletion stays the administrator\'s alone', () => {
  const hire = async (email: string) => {
    const r = await h.call('POST', '/users', { token: tokens.cfo!, body: { email, fullName: 'Leaver Person', password: TEST_PASSWORD, roleCodes: ['standard_user'] } });
    expect(r.status).toBe(202);
    await h.call('POST', `/privilege-changes/${(r.body as { privilegeChangeRequestId: string }).privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
    return (r.body as { id: string }).id;
  };

  it('refuses deletion to everyone but the administrator, and frees the account afterwards', async () => {
    const id = await hire('leaver@flow.test');
    expect((await h.call('DELETE', `/access/users/${id}`, { token: tokens.cfo! })).status).toBe(403);
    expect((await h.call('DELETE', `/access/users/${id}`, { token: tokens.employee! })).status).toBe(403);
    expect((await h.call('DELETE', `/access/users/${id}`, { token: tokens.admin! })).status).toBe(204);
    const list = await h.call('GET', '/users?includeDisabled=1', { token: tokens.cfo! });
    expect((list.body.items as { id: string }[]).some((u) => u.id === id)).toBe(false);
  });

  it('nobody can hand out users.delete as a capability override, not even the CFO', async () => {
    const r = await h.call('PUT', `/access/users/${h.ids.employee}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [{ key: 'users.delete', effect: 'allow' }] },
    });
    expect(r.status).toBe(422);
  });

  it('the administrator cannot delete their own account', async () => {
    const me = await h.call('GET', '/me', { token: tokens.admin! });
    // Refused, and the account is still there afterwards: the refusal is the assertion, not the code.
    expect((await h.call('DELETE', `/access/users/${me.body.id}`, { token: tokens.admin! })).status).toBeGreaterThanOrEqual(400);
    expect((await h.call('GET', '/me', { token: tokens.admin! })).status).toBe(200);
  });
});
