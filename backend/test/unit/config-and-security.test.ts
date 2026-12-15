import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { GENESIS_HASH, chainHash } from '../../src/infrastructure/security/audit-hash.js';
import { hashPassword, passwordHasher } from '../../src/infrastructure/security/password.js';
import { TokenService, hashToken } from '../../src/infrastructure/security/tokens.js';

const env = {
  PORT: '4000',
  DATABASE_URL: 'postgres://u:p@localhost:5432/db',
  JWT_ACCESS_SECRET: 'x'.repeat(32),
  JWT_ACCESS_TTL_SECONDS: '900',
  REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: 'http://a.test, http://b.test',
  LOGIN_MAX_FAILURES: '5',
  LOGIN_LOCK_MINUTES: '15',
  RATE_LIMIT_PER_MINUTE: '300',
  LOGIN_RATE_LIMIT_PER_MINUTE: '60',
  PAGE_SIZE_DEFAULT: '25',
  PAGE_SIZE_MAX: '100',
  ATTACHMENTS_DIR: '/tmp/flow-test-attachments',
  ATTACHMENT_MAX_BYTES: '10485760',
  CHAT_EDIT_MINUTES: '5',
};

describe('configuration', () => {
  it('parses a complete environment', () => {
    const c = loadConfig(env);
    expect(c.corsOrigins).toEqual(['http://a.test', 'http://b.test']);
    expect(c.pageSizeMax).toBe(100);
  });

  it('reads database pool limits and the statement timeout from the environment, with safe defaults', () => {
    expect(loadConfig(env).db).toEqual({ poolMax: 20, idleTimeoutMs: 30_000, statementTimeoutMs: 30_000, connectTimeoutMs: 10_000 });
    const c = loadConfig({ ...env, DB_POOL_MAX: '50', DB_IDLE_TIMEOUT_MS: '5000', DB_STATEMENT_TIMEOUT_MS: '8000', DB_CONNECT_TIMEOUT_MS: '4000', LIST_TOTAL_CAP: '500' });
    expect(c.db).toEqual({ poolMax: 50, idleTimeoutMs: 5000, statementTimeoutMs: 8000, connectTimeoutMs: 4000 });
    expect(c.listTotalCap).toBe(500);
  });

  it('fails fast on missing or weak values and never prints their content', () => {
    expect(() => loadConfig({ ...env, JWT_ACCESS_SECRET: 'short' })).toThrow('JWT_ACCESS_SECRET');
    const { DATABASE_URL: _omit, ...rest } = env;
    expect(() => loadConfig(rest)).toThrow('DATABASE_URL');
  });
});

describe('signing secret in production', () => {
  const prod = { ...env, NODE_ENV: 'production' };

  it('refuses the sample values shipped in the example env files', () => {
    expect(() => loadConfig({ ...prod, JWT_ACCESS_SECRET: 'change-me-to-a-random-string-of-at-least-32-characters' })).toThrow('JWT_ACCESS_SECRET');
    expect(() => loadConfig({ ...prod, JWT_ACCESS_SECRET: 'replace-with-at-least-32-random-characters' })).toThrow('JWT_ACCESS_SECRET');
  });

  it('refuses a long but repetitive secret', () => {
    expect(() => loadConfig({ ...prod, JWT_ACCESS_SECRET: 'a'.repeat(64) })).toThrow('JWT_ACCESS_SECRET');
  });

  it('accepts a random secret', () => {
    const secret = randomBytes(48).toString('base64url');
    expect(loadConfig({ ...prod, JWT_ACCESS_SECRET: secret }).jwtAccessSecret).toBe(secret);
  });

  it('does not echo the rejected value in the error', () => {
    const bad = 'change-me-to-a-random-string-of-at-least-32-characters';
    try {
      loadConfig({ ...prod, JWT_ACCESS_SECRET: bad });
      throw new Error('expected rejection');
    } catch (err) {
      expect((err as Error).message).not.toContain(bad);
    }
  });

  it('keeps the placeholder accepted outside production so local tooling still starts', () => {
    expect(loadConfig({ ...env, JWT_ACCESS_SECRET: 'change-me-to-a-random-string-of-at-least-32-characters' }).jwtAccessSecret).toContain('change-me');
  });
});

describe('proxy trust and form select validation', () => {
  it('trusts no proxy hop by default and parses an explicit hop count', () => {
    expect(loadConfig(env).trustProxyHops).toBe(0);
    expect(loadConfig({ ...env, TRUST_PROXY_HOPS: '1' }).trustProxyHops).toBe(1);
  });

  it('rejects a negative or absurd hop count', () => {
    expect(() => loadConfig({ ...env, TRUST_PROXY_HOPS: '-1' })).toThrow('TRUST_PROXY_HOPS');
    expect(() => loadConfig({ ...env, TRUST_PROXY_HOPS: '50' })).toThrow('TRUST_PROXY_HOPS');
  });
});

describe('sign-in lockout limits', () => {
  it('defaults the account backstop to 100, above the pair limit', () => {
    const c = loadConfig(env);
    expect(c.loginAccountMaxFailures).toBe(100);
    expect(c.loginAccountMaxFailures).toBeGreaterThan(c.loginMaxFailures);
  });

  it('refuses an account backstop that is not above the pair limit', () => {
    expect(() => loadConfig({ ...env, LOGIN_ACCOUNT_MAX_FAILURES: '5' })).toThrow('LOGIN_ACCOUNT_MAX_FAILURES');
  });

  it('refuses a refresh retention shorter than the absolute sign-in limit', () => {
    expect(() => loadConfig({ ...env, REFRESH_ABSOLUTE_TTL_DAYS: '60', RETENTION_REFRESH_DAYS: '30' })).toThrow('RETENTION_REFRESH_DAYS');
    expect(() => loadConfig({ ...env, REFRESH_ABSOLUTE_TTL_DAYS: '30', RETENTION_REFRESH_DAYS: '30' })).not.toThrow();
  });
});

describe('security primitives', () => {
  it('hashes passwords with argon2id and verifies them', async () => {
    const h = await hashPassword('s3cret-value');
    expect(h.startsWith('$argon2id$')).toBe(true);
    expect(await passwordHasher.verify(h, 's3cret-value')).toBe(true);
    expect(await passwordHasher.verify(h, 'other')).toBe(false);
    expect(await passwordHasher.verify('garbage', 'x')).toBe(false);
  });

  it('signs and verifies access tokens and rejects tampering or other keys', async () => {
    const svc = new TokenService('k'.repeat(32), 60);
    const { token } = await svc.signAccess('user-1');
    expect((await svc.verifyAccess(token)).userId).toBe('user-1');
    await expect(svc.verifyAccess(token + 'x')).rejects.toThrow();
    await expect(new TokenService('z'.repeat(32), 60).verifyAccess(token)).rejects.toThrow();
  });

  it('hashes refresh tokens deterministically', () => {
    expect(hashToken('a')).toBe(hashToken('a'));
    expect(hashToken('a')).not.toBe(hashToken('b'));
  });

  it('chains audit hashes so any change is detectable', () => {
    const entry = { actorId: 'u', entity: 'document', entityId: 'd', action: 'approve', before: null, after: { s: 1 } };
    const a = chainHash(GENESIS_HASH, entry, '2026-12-03T00:00:00.000Z');
    const b = chainHash(a, entry, '2026-12-03T00:00:01.000Z');
    expect(b).not.toBe(a);
    expect(chainHash(GENESIS_HASH, { ...entry, action: 'return' }, '2026-12-03T00:00:00.000Z')).not.toBe(a);
  });
});

describe('realtime origin setting', () => {
  it('does not require an Origin header unless the deployment asks for it', () => {
    expect(loadConfig(env).realtime.requireOrigin).toBe(false);
    expect(loadConfig({ ...env, REALTIME_REQUIRE_ORIGIN: 'true' }).realtime.requireOrigin).toBe(true);
    expect(() => loadConfig({ ...env, REALTIME_REQUIRE_ORIGIN: 'yes' })).toThrow('REALTIME_REQUIRE_ORIGIN');
  });
});
