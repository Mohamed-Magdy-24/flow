import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SignJWT } from 'jose';
import { startHarness, TEST_CORS_ORIGINS, TEST_PASSWORD, type Harness } from './harness.js';
// Attack-style checks: forged or malformed credentials, cookie and CSRF abuse, enumeration,
// mass assignment, injection-shaped input, path tricks, oversized bodies and error leakage.
// Each test asserts the attacker does not get the thing they were after.
let h: Harness;
beforeAll(async () => {
  h = await startHarness();
}, 180_000);
afterAll(async () => {
  await h?.stop();
});
const SECRET = 'test-secret-test-secret-test-secret-123';
const CSRF = { 'x-requested-with': 'flow' };
const RANDOM_UUID = '11111111-2222-4333-8444-555555555555';
const EMAIL = 'employee@flow.test';
const b64url = (s: string) => Buffer.from(s).toString('base64url');
const cookieFrom = (r: { headers?: Record<string, unknown> }): string => String(r.headers?.['set-cookie']).split(';')[0] ?? '';
const login = async (email: string, password = TEST_PASSWORD) => {
  const r = await h.call('POST', '/auth/login', { body: { email, password } });
  return { status: r.status, body: r.body, token: r.body?.accessToken as string | undefined, cookie: cookieFrom(r) };
};
const signed = (claims: Record<string, unknown>, opts: { audience?: string; issuer?: string; exp?: number; secret?: string; subject?: string } = {}) => {
  const now = Math.floor(Date.now() / 1000);
  let jwt = new SignJWT(claims)
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(opts.subject ?? (h.ids.employee as string))
    .setIssuer(opts.issuer ?? 'flow-api')
    .setAudience(opts.audience ?? 'flow-web')
    .setIssuedAt(now);
  jwt = opts.exp !== undefined ? jwt.setExpirationTime(opts.exp) : jwt.setExpirationTime(now + 900);
  return jwt.sign(new TextEncoder().encode(opts.secret ?? SECRET));
};
describe('forged and malformed access tokens', () => {
  it('rejects a token signed with a different secret', async () => {
    const forged = await signed({}, { secret: 'attacker-guessed-secret-value-000' });
    expect((await h.call('GET', '/me', { token: forged })).status).toBe(401);
  });
  it('rejects an unsigned token (alg none)', async () => {
    const header = b64url(JSON.stringify({ alg: 'none', typ: 'JWT' }));
    const payload = b64url(JSON.stringify({ sub: h.ids.cfo, iss: 'flow-api', aud: 'flow-web', exp: Math.floor(Date.now() / 1000) + 600 }));
    expect((await h.call('GET', '/me', { token: `${header}.${payload}.` })).status).toBe(401);
  });
  it('rejects a token whose payload was edited after signing', async () => {
    const real = (await login(EMAIL)).token!;
    const [h64, , sig] = real.split('.');
    const edited = b64url(JSON.stringify({ sub: h.ids.gm, iss: 'flow-api', aud: 'flow-web', iat: 1, exp: Math.floor(Date.now() / 1000) + 600 }));
    expect((await h.call('GET', '/me', { token: `${h64}.${edited}.${sig}` })).status).toBe(401);
  });
  it('rejects an expired token even with the right secret', async () => {
    const old = await signed({}, { exp: Math.floor(Date.now() / 1000) - 60 });
    expect((await h.call('GET', '/me', { token: old })).status).toBe(401);
  });
  it('rejects a token for another audience or issuer', async () => {
    expect((await h.call('GET', '/me', { token: await signed({}, { audience: 'other-app' }) }))).toMatchObject({ status: 401 });
    expect((await h.call('GET', '/me', { token: await signed({}, { issuer: 'someone-else' }) }))).toMatchObject({ status: 401 });
  });
  it('rejects a valid-looking token for a user id that does not exist', async () => {
    const ghost = await signed({}, { subject: RANDOM_UUID });
    expect((await h.call('GET', '/me', { token: ghost })).status).toBe(401);
  });
  it('rejects a missing, empty or non-Bearer authorization header', async () => {
    const real = (await login(EMAIL)).token!;
    const res = async (authorization: string) => (await h.app.inject({ method: 'GET', url: '/api/v1/me', headers: { authorization } })).statusCode;
    expect(await res('')).toBe(401);
    expect(await res(`Basic ${real}`)).toBe(401);
    expect(await res(`bearer ${real}`)).toBe(401);
  });
});
describe('cookie and CSRF abuse on the refresh and logout endpoints', () => {
  it('refuses refresh and logout without the request header, even with a valid cookie', async () => {
    const s = await login(EMAIL);
    expect((await h.call('POST', '/auth/refresh', { headers: { cookie: s.cookie } })).status).toBe(403);
    expect((await h.call('POST', '/auth/logout', { headers: { cookie: s.cookie } })).status).toBe(403);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: s.cookie } })).status).toBe(200);
  });
  it('rejects a made-up refresh cookie', async () => {
    const r = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: 'flow_rt=not-a-real-token' } });
    expect(r.status).toBe(401);
  });
  it('detects reuse of a rotated refresh token and ends the whole session family', async () => {
    const first = await login(EMAIL);
    const rotated = await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: first.cookie } });
    expect(rotated.status).toBe(200);
    const latestCookie = cookieFrom(rotated);
    // An attacker replays the old cookie after the legitimate client already rotated it.
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: first.cookie } })).status).toBe(401);
    // The reuse must also shut out the token that was issued after it.
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: latestCookie } })).status).toBe(401);
  });
  it('a logged-out refresh cookie cannot be used again', async () => {
    const s = await login(EMAIL);
    expect((await h.call('POST', '/auth/logout', { headers: { ...CSRF, cookie: s.cookie } })).status).toBe(204);
    expect((await h.call('POST', '/auth/refresh', { headers: { ...CSRF, cookie: s.cookie } })).status).toBe(401);
  });
});
describe('CORS allow-list', () => {
  const preflight = (origin: string) => h.app.inject({ method: 'OPTIONS', url: '/api/v1/auth/login', headers: { origin, 'access-control-request-method': 'POST' } });
  const plain = (origin: string) => h.app.inject({ method: 'GET', url: '/api/v1/health', headers: { origin } });
  it('the loaded allow-list is exactly the configured origins, in order', () => {
    expect(h.services.config.corsOrigins).toEqual([...TEST_CORS_ORIGINS]);
  });
  it('echoes each allowed origin exactly, on preflight and on a normal request', async () => {
    for (const origin of TEST_CORS_ORIGINS) {
      const pre = await preflight(origin);
      expect(pre.headers['access-control-allow-origin'], origin).toBe(origin);
      expect(pre.headers['access-control-allow-credentials'], origin).toBe('true');
      const get = await plain(origin);
      expect(get.headers['access-control-allow-origin'], origin).toBe(origin);
    }
  });
  it('gives no allow-origin header to a foreign origin or a near-miss of an allowed one', async () => {
    const refused = ['https://evil.example', 'http://localhost:5173.evil.example', 'http://localhost:51730', 'https://localhost:5173', 'http://localhost:5173/', 'null'];
    for (const origin of refused) {
      expect((await preflight(origin)).headers['access-control-allow-origin'], origin).toBeUndefined();
      expect((await plain(origin)).headers['access-control-allow-origin'], origin).toBeUndefined();
    }
  });
});
describe('account enumeration and sign-in abuse', () => {
  it('answers an unknown email and a wrong password the same way', async () => {
    const unknown = await h.call('POST', '/auth/login', { body: { email: 'nobody-here@flow.test', password: TEST_PASSWORD } });
    const wrong = await h.call('POST', '/auth/login', { body: { email: EMAIL, password: 'definitely-wrong-password-1' } });
    expect(unknown.status).toBe(wrong.status);
    expect(unknown.body).toEqual(wrong.body);
  });
  it('does not leak the password hash or refresh token in the sign-in response body', async () => {
    const r = await login(EMAIL);
    // The property is the shape of the answer, not the characters in it: the access token is a
    // random base64url blob, and about one in twenty thousand of them happens to spell "hash", so
    // a regex over the raw body fails on a token that leaked nothing. What must hold is that the
    // body carries the session and nothing else, that no refresh cookie is set, and that the token's
    // own claims name no credential.
    expect(Object.keys(r.body as object).sort()).toEqual(['accessToken', 'expiresIn']);
    // The refresh token belongs in its httpOnly cookie and nowhere else: it must not appear in the body.
    const refresh = r.cookie.replace('flow_rt=', '');
    if (refresh) expect(JSON.stringify(r.body)).not.toContain(refresh);
    const claims = JSON.parse(Buffer.from(String((r.body as { accessToken: string }).accessToken).split('.')[1] ?? '', 'base64url').toString('utf8')) as Record<string, unknown>;
    expect(Object.keys(claims).sort()).toEqual(['aud', 'exp', 'iat', 'iss', 'jti', 'sub']);
    expect(JSON.stringify(claims)).not.toMatch(/password|hash|\$2[aby]\$|argon/i);
  });
});
describe('mass assignment and privilege escalation', () => {
  it('ignores or refuses role and department fields sent to the profile update', async () => {
    const before = await h.call('GET', '/me', { token: (await login(EMAIL)).token });
    const roles = JSON.stringify(before.body.roles ?? before.body.user?.roles ?? null);
    const r = await h.call('PATCH', '/me', { token: (await login(EMAIL)).token, body: { roles: ['cfo'], role: 'gm', isAdmin: true, departmentId: RANDOM_UUID } });
    expect([204, 422]).toContain(r.status);
    const after = await h.call('GET', '/me', { token: (await login(EMAIL)).token });
    expect(JSON.stringify(after.body.roles ?? after.body.user?.roles ?? null)).toBe(roles);
    expect(after.body.roles).toEqual(['standard_user']);
    expect(after.body.departmentId).toBe(before.body.departmentId);
    expect(after.body).not.toHaveProperty('isAdmin');
  });
  it('a standard user cannot grant themselves a role through the admin routes', async () => {
    const t = (await login(EMAIL)).token;
    expect((await h.call('PUT', `/users/${h.ids.employee}/roles`, { token: t, body: { roles: ['cfo'] } })).status).toBe(403);
    expect((await h.call('PUT', `/access/users/${h.ids.employee}`, { token: t, body: { roles: ['gm'] } })).status).toBe(403);
    expect((await h.call('POST', '/users', { token: t, body: { email: 'x@flow.test', roles: ['cfo'] } })).status).toBe(403);
  });
});
describe('injection-shaped and malformed input', () => {
  const t = async () => (await login(EMAIL)).token!;
  it('treats SQL-looking search text as plain text and keeps the database intact', async () => {
    const token = await t();
    const r = await h.call('GET', `/documents?q=${encodeURIComponent("' OR 1=1; DROP TABLE users; --")}`, { token });
    expect(r.status).toBe(200);
    expect((await h.call('GET', '/me', { token })).status).toBe(200);
    expect((await login('cfo@flow.test')).status).toBe(200);
  });
  it('never answers a malformed id with a server error', async () => {
    const token = await t();
    const ids = ['not-a-uuid', '../../etc/passwd', '%00', '1%27%20OR%20%271%27%3D%271', RANDOM_UUID.slice(0, -1)];
    for (const id of ids) {
      for (const url of [`/documents/${id}`, `/attachments/${id}/download`, `/archive/items/${id}`, `/messages/${id}`]) {
        const r = await h.call('GET', url, { token });
        expect(r.status, url).toBeLessThan(500);
        expect(r.status, url).not.toBe(200);
      }
    }
  });
  it('a random but well-formed document id is not found for a standard user', async () => {
    expect((await h.call('GET', `/documents/${RANDOM_UUID}`, { token: await t() })).status).toBe(404);
  });
  it('refuses a body that is far over the size limit', async () => {
    const payload = `{"email":"${'a'.repeat(15_000_000)}","password":"x"}`;
    const res = await h.app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { 'content-type': 'application/json' }, payload });
    expect(res.statusCode).toBe(413);
  });
  it('returns a clean client error for broken JSON, with no stack trace or internals', async () => {
    const res = await h.app.inject({ method: 'POST', url: '/api/v1/auth/login', headers: { 'content-type': 'application/json' }, payload: '{"email": ' });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(res.statusCode).toBeLessThan(500);
    expect(res.body).not.toMatch(/at \w+ \(|node_modules|\.ts:\d+|postgres|SELECT |stack/i);
  });
});
describe('response hardening', () => {
  it('sends the basic browser hardening headers on the API', async () => {
    const res = await h.app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options'] ?? res.headers['content-security-policy']).toBeTruthy();
  });
  it('marks sign-in responses as not cacheable', async () => {
    const r = await h.call('POST', '/auth/login', { body: { email: EMAIL, password: TEST_PASSWORD } });
    expect(String(r.headers?.['cache-control'])).toMatch(/no-store/);
  });
});
