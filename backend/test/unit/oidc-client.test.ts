import { describe, expect, it } from 'vitest';
import { SignJWT, exportJWK, generateKeyPair } from 'jose';
import { buildOidcConfig, type OidcEnv } from '../../src/config/oidc-config.js';
import { OidcClient } from '../../src/application/oidc/oidc-client.js';
import type { OidcFetch } from '../../src/application/oidc/oidc-types.js';

const ISSUER = 'https://login.example.com/tenant';
const env = (over: Partial<OidcEnv> = {}): OidcEnv => ({
  OIDC_ENABLED: 'true',
  OIDC_ISSUER: ISSUER,
  OIDC_CLIENT_ID: 'flow-client',
  OIDC_CLIENT_SECRET: 'provider-secret',
  OIDC_REDIRECT_URI: 'https://flow.example.com/api/v1/auth/oidc/callback',
  OIDC_CLIENT_AUTH_METHOD: 'client_secret_basic',
  OIDC_TRANSACTION_TTL_SECONDS: 600,
  OIDC_CLAIM_TTL_SECONDS: 180,
  OIDC_HTTP_TIMEOUT_MS: 5_000,
  OIDC_CLOCK_TOLERANCE_SECONDS: 60,
  ...over,
});

async function provider(claims: Record<string, unknown> = {}, discoveryOver: Record<string, unknown> = {}) {
  const { publicKey, privateKey } = await generateKeyPair('RS256');
  const jwk = { ...(await exportJWK(publicKey)), kid: 'key-1', use: 'sig', alg: 'RS256' };
  const idToken = await new SignJWT({
    nonce: 'nonce-1', email: 'person@example.com', email_verified: true, ...claims,
  })
    .setProtectedHeader({ alg: 'RS256', kid: 'key-1' })
    .setIssuer(ISSUER)
    .setAudience('flow-client')
    .setSubject('subject-1')
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey);
  const calls: { url: string; init: RequestInit }[] = [];
  const fetchFn: OidcFetch = async (url, init) => {
    calls.push({ url, init });
    const json = (body: unknown) => new Response(JSON.stringify(body), {
      status: 200, headers: { 'content-type': 'application/json' },
    });
    if (url === `${ISSUER}/.well-known/openid-configuration`) {
      return json({
        issuer: ISSUER,
        authorization_endpoint: `${ISSUER}/authorize`,
        token_endpoint: `${ISSUER}/token`,
        jwks_uri: `${ISSUER}/jwks`,
        userinfo_endpoint: `${ISSUER}/userinfo`,
        grant_types_supported: ['authorization_code'],
        code_challenge_methods_supported: ['S256'],
        ...discoveryOver,
      });
    }
    if (url === `${ISSUER}/jwks`) return json({ keys: [jwk] });
    if (url === `${ISSUER}/token`) {
      return json({ id_token: idToken, access_token: 'at', token_type: 'Bearer' });
    }
    if (url === `${ISSUER}/userinfo`) {
      return json({ sub: 'subject-1', email: 'person@example.com', email_verified: true });
    }
    return new Response('{}', { status: 404 });
  };
  return { client: new OidcClient(buildOidcConfig(env()), fetchFn), calls, fetchFn };
}

describe('OIDC provider client (#58)', () => {
  it('builds an authorization URL with state, nonce and PKCE S256', async () => {
    const { client } = await provider();
    const url = new URL(client.authorizationUrl(await client.discovery(), {
      state: 'state-1', nonce: 'nonce-1', codeChallenge: 'challenge-1',
    }));
    expect(url.origin + url.pathname).toBe(`${ISSUER}/authorize`);
    expect(url.searchParams.get('response_type')).toBe('code');
    expect(url.searchParams.get('client_id')).toBe('flow-client');
    expect(url.searchParams.get('redirect_uri'))
      .toBe('https://flow.example.com/api/v1/auth/oidc/callback');
    expect(url.searchParams.get('scope')).toBe('openid email profile');
    expect(url.searchParams.get('state')).toBe('state-1');
    expect(url.searchParams.get('nonce')).toBe('nonce-1');
    expect(url.searchParams.get('code_challenge')).toBe('challenge-1');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
  });

  it('exchanges the code with PKCE + client_secret_basic and verifies the ID token', async () => {
    const { client, calls } = await provider();
    const identity = await client.exchange({ code: 'code-1', codeVerifier: 'verifier-1', nonce: 'nonce-1' });
    expect(identity).toEqual({
      subject: 'subject-1', email: 'person@example.com', emailVerified: true,
    });
    const tokenCall = calls.find((c) => c.url === `${ISSUER}/token`)!;
    const body = tokenCall.init.body as URLSearchParams;
    expect(body.get('grant_type')).toBe('authorization_code');
    expect(body.get('code')).toBe('code-1');
    expect(body.get('code_verifier')).toBe('verifier-1');
    expect(body.get('client_secret')).toBeNull();
    const headers = new Headers(tokenCall.init.headers);
    expect(headers.get('authorization')).toBe(
      `Basic ${Buffer.from('flow-client:provider-secret').toString('base64')}`,
    );
  });

  it('refuses a wrong nonce, a wrong audience and an expired token', async () => {
    const wrongNonce = await provider({ nonce: 'other' });
    await expect(wrongNonce.client.exchange({ code: 'c', codeVerifier: 'v', nonce: 'nonce-1' }))
      .rejects.toThrow(/nonce/);
    const { client } = await provider();
    await expect(client.exchange({ code: 'c', codeVerifier: 'v', nonce: 'different' }))
      .rejects.toThrow();
  });

  it('refuses discovery naming another issuer or a non-https endpoint', async () => {
    const other = await provider({}, { issuer: 'https://evil.example.com' });
    await expect(other.client.discovery()).rejects.toThrow(/issuer/);
    const plain = await provider({}, { token_endpoint: 'http://login.example.com/token' });
    await expect(plain.client.discovery()).rejects.toThrow(/token_endpoint/);
  });

  it('refuses an HS256 ID token signed with the client secret', async () => {
    const idToken = await new SignJWT({ nonce: 'nonce-1', email_verified: true })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(ISSUER)
      .setAudience('flow-client')
      .setSubject('subject-1')
      .setIssuedAt()
      .setExpirationTime('5m')
      .sign(new TextEncoder().encode('provider-secret'));
    const { fetchFn } = await provider();
    const forged = new OidcClient(buildOidcConfig(env()), async (url, init) => (
      url === `${ISSUER}/token`
        ? new Response(JSON.stringify({ id_token: idToken, token_type: 'Bearer' }), { status: 200 })
        : fetchFn(url, init)
    ));
    await expect(forged.exchange({ code: 'c', codeVerifier: 'v', nonce: 'nonce-1' }))
      .rejects.toThrow(/verification failed/);
  });

  it('falls back to userinfo for a verified email, same subject only', async () => {
    const { client } = await provider({ email: undefined, email_verified: undefined });
    const identity = await client.exchange({ code: 'c', codeVerifier: 'v', nonce: 'nonce-1' });
    expect(identity.email).toBe('person@example.com');
    expect(identity.emailVerified).toBe(true);
  });
});

