import { createHash } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { startHarness, type Harness } from './harness.js';

/**
 * Single sign-on (#58) against a real (loopback) identity provider and
 * the real database: discovery, PKCE, JWKS verification, linking to an
 * existing active account, the web cookie flow and the mobile claim.
 * This proves the code path end to end; a production tenant is still
 * the operator's to configure and prove live.
 */
let h: Harness;
let idp: Server;
let issuer: string;
let idpEmail = 'cfo@flow.test';
let idpSubject = 'provider-subject-1';
let expectedChallenge = '';
let expectedNonce = '';

beforeAll(async () => {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'test-key', use: 'sig', alg: 'RS256' };
  idp = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', issuer);
    const json = (body: unknown) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === '/.well-known/openid-configuration') {
      return json({
        issuer,
        authorization_endpoint: `${issuer}/authorize`,
        token_endpoint: `${issuer}/token`,
        jwks_uri: `${issuer}/jwks`,
        grant_types_supported: ['authorization_code'],
        code_challenge_methods_supported: ['S256'],
      });
    }
    if (url.pathname === '/jwks') return json({ keys: [jwk] });
    if (url.pathname === '/token') {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const body = new URLSearchParams(Buffer.concat(chunks).toString());
      const basic = Buffer.from('flow-client:provider-secret').toString('base64');
      const verifier = body.get('code_verifier') ?? '';
      const challenge = createHash('sha256').update(verifier).digest('base64url');
      if (req.headers.authorization !== `Basic ${basic}`
        || body.get('grant_type') !== 'authorization_code'
        || challenge !== expectedChallenge) {
        res.writeHead(400, { 'content-type': 'application/json' });
        return res.end(JSON.stringify({ error: 'invalid_grant' }));
      }
      const idToken = await new SignJWT({
        nonce: expectedNonce, email: idpEmail, email_verified: true,
      })
        .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
        .setIssuer(issuer)
        .setAudience('flow-client')
        .setSubject(idpSubject)
        .setIssuedAt()
        .setExpirationTime('5m')
        .sign(privateKey);
      return json({ id_token: idToken, access_token: 'at', token_type: 'Bearer' });
    }
    res.writeHead(404);
    return res.end('{}');
  });
  await new Promise<void>((resolve) => idp.listen(0, '127.0.0.1', resolve));
  const address = idp.address() as { port: number };
  issuer = `http://127.0.0.1:${address.port}`;
  h = await startHarness({
    WEB_URL: 'http://localhost:5173',
    OIDC_ENABLED: 'true',
    OIDC_ISSUER: issuer,
    OIDC_CLIENT_ID: 'flow-client',
    OIDC_CLIENT_SECRET: 'provider-secret',
    OIDC_REDIRECT_URI: 'http://localhost:4000/api/v1/auth/oidc/callback',
  });
}, 180_000);

afterAll(async () => {
  await h?.stop();
  await new Promise<void>((resolve) => idp?.close(() => resolve()));
});

const cookieValue = (headers: Record<string, unknown> | undefined, name: string): string => {
  const lines = ([] as string[]).concat((headers?.['set-cookie'] as string | string[]) ?? []);
  for (const line of lines) {
    const match = new RegExp(`(?:^|,\\s*)${name}=([^;]*)`).exec(line);
    if (match) return match[1]!;
  }
  return '';
};

async function start(client: 'web' | 'mobile') {
  const r = await h.call('POST', '/auth/oidc/start', { body: { client, rememberMe: true } });
  expect(r.status).toBe(200);
  const url = new URL(r.body.authorizationUrl as string);
  expectedChallenge = url.searchParams.get('code_challenge')!;
  expectedNonce = url.searchParams.get('nonce')!;
  return { r, state: url.searchParams.get('state')! };
}

describe('single sign-on (OIDC, #58)', () => {
  it('reports enabled and signs the linked account in on the web', async () => {
    const status = await h.call('GET', '/auth/oidc/status');
    expect(status.body).toEqual({ enabled: true, label: null });
    const { r, state } = await start('web');
    const binding = cookieValue(r.headers, 'flow_oidc_bind');
    expect(binding).not.toBe('');
    expect(r.body.bindingSecret).toBeUndefined();
    const callback = await h.call('GET', `/auth/oidc/callback?code=code-1&state=${state}`, {
      headers: { cookie: `flow_oidc_bind=${binding}` },
    });
    expect(callback.status).toBe(302);
    expect(callback.headers?.location).toBe('http://localhost:5173/');
    const refresh = cookieValue(callback.headers, 'flow_rt');
    expect(refresh).not.toBe('');
    const refreshed = await h.call('POST', '/auth/refresh', {
      headers: { 'x-requested-with': 'flow', cookie: `flow_rt=${refresh}` },
      body: {},
    });
    expect(refreshed.status).toBe(200);
    const me = await h.call('GET', '/me', { token: refreshed.body.accessToken });
    expect(me.body.email).toBe('cfo@flow.test');
    const identities = await h.pool.query(
      'SELECT user_id, email_at_link FROM oidc_identities WHERE issuer = $1', [issuer]);
    expect(identities.rows).toHaveLength(1);
    expect(identities.rows[0].email_at_link).toBe('cfo@flow.test');
    const audit = await h.pool.query(
      "SELECT action FROM audit_log WHERE action LIKE 'oidc_%' ORDER BY seq");
    expect(audit.rows.map((row: { action: string }) => row.action))
      .toEqual(['oidc_identity_linked', 'oidc_login']);
  });

  it('refuses a web callback without the binding cookie', async () => {
    const { state } = await start('web');
    const callback = await h.call('GET', `/auth/oidc/callback?code=code-2&state=${state}`);
    expect(callback.status).toBe(302);
    expect(callback.headers?.location).toBe('http://localhost:5173/login?oidc=error');
    expect(cookieValue(callback.headers, 'flow_rt')).toBe('');
  });

  it('mobile: callback parks the sign-in and the app claims it once', async () => {
    const { r, state } = await start('mobile');
    const bindingSecret = r.body.bindingSecret as string;
    expect(bindingSecret.length).toBeGreaterThan(16);
    const pending = await h.call('POST', '/auth/oidc/claim', { body: { bindingSecret } });
    expect(pending.body).toEqual({ status: 'pending' });
    const callback = await h.call('GET', `/auth/oidc/callback?code=code-3&state=${state}`, { raw: true });
    expect(callback.status).toBe(200);
    expect(String(callback.body)).toContain('go back to the Flow app');
    const claim = await h.call('POST', '/auth/oidc/claim', { body: { bindingSecret } });
    expect(claim.body.status).toBe('ready');
    const me = await h.call('GET', '/me', { token: claim.body.accessToken });
    expect(me.body.email).toBe('cfo@flow.test');
    const again = await h.call('POST', '/auth/oidc/claim', { body: { bindingSecret } });
    expect(again.status).toBe(401);
  });

  it('never provisions: an unknown verified email is refused, no account created', async () => {
    idpEmail = 'stranger@flow.test';
    idpSubject = 'provider-subject-stranger';
    try {
      const before = await h.pool.query('SELECT count(*)::int AS n FROM users');
      const { r, state } = await start('web');
      const binding = cookieValue(r.headers, 'flow_oidc_bind');
      const callback = await h.call('GET', `/auth/oidc/callback?code=code-4&state=${state}`, {
        headers: { cookie: `flow_oidc_bind=${binding}` },
      });
      expect(callback.headers?.location).toBe('http://localhost:5173/login?oidc=error');
      const after = await h.pool.query('SELECT count(*)::int AS n FROM users');
      expect(after.rows[0].n).toBe(before.rows[0].n);
    } finally {
      idpEmail = 'cfo@flow.test';
      idpSubject = 'provider-subject-1';
    }
  });
});
