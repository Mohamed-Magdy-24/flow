import { describe, expect, it } from 'vitest';
import { isWeakSecret, loadConfig, withDbPassword } from '../../../src/config/env.js';
import { BASE_ENV } from './circuit-breaker-branch-branch.js';

describe('env parsing, branch by branch', () => {
it.each([
    [{ NODE_ENV: 'staging' }, 'NODE_ENV'],
    [{ PORT: '0' }, 'PORT'],
    [{ PORT: '-1' }, 'PORT'],
    [{ PORT: 'abc' }, 'PORT'],
    [{ PORT: '1.5' }, 'PORT'],
    [{ DATABASE_URL: 'not a url' }, 'DATABASE_URL'],
    [{ JWT_ACCESS_SECRET: 'short' }, 'JWT_ACCESS_SECRET'],
    [{ INSTALLATION_CURRENCY: 'US' }, 'INSTALLATION_CURRENCY'],
    [{ INSTALLATION_CURRENCY: 'USDD' }, 'INSTALLATION_CURRENCY'],
    [{ INSTALLATION_CURRENCY: 'U1D' }, 'INSTALLATION_CURRENCY'],
    [{ REDIS_URL: 'http://cache.internal' }, 'REDIS_URL'],
    [{ COOKIE_SECURE: 'yes' }, 'COOKIE_SECURE'],
    [{ TRUST_PROXY_HOPS: '6' }, 'TRUST_PROXY_HOPS'],
    [{ AUTOMATION_TICK_MS: '999' }, 'AUTOMATION_TICK_MS'],
    [{ AUTOMATION_BATCH: '201' }, 'AUTOMATION_BATCH'],
    [{ PIN_MAX_ATTEMPTS: '0' }, 'PIN_MAX_ATTEMPTS'],
    [{ PIN_LOCK_MINUTES: '0' }, 'PIN_LOCK_MINUTES'],
    [{ ETA_SIGNING_BRIDGE_TOKEN: 'short' }, 'ETA_SIGNING_BRIDGE_TOKEN'],
    [{ INTEGRATION_SECRET_KEY: 'short' }, 'INTEGRATION_SECRET_KEY'],
    [{ RATE_LIMIT_KEY_PREFIX: 'x'.repeat(65) }, 'RATE_LIMIT_KEY_PREFIX'],
    [{ REFRESH_REUSE_GRACE_SECONDS: '-1' }, 'REFRESH_REUSE_GRACE_SECONDS'],
  ])('refuses %j naming the field', (over, field) => {
    expect(() => loadConfig({ ...BASE_ENV, ...over })).toThrow(field);
  });
it.each([
    [{ REFRESH_TTL_DAYS: '30', REFRESH_ABSOLUTE_TTL_DAYS: '29' }, 'REFRESH_ABSOLUTE_TTL_DAYS'],
    [{ RETURN_RESUBMIT_HOURS: '24', RETURN_REMIND_HOURS: '24' }, 'RETURN_REMIND_HOURS'],
    [{ RETURN_RESUBMIT_HOURS: '24', RETURN_REMIND_HOURS: '25' }, 'RETURN_REMIND_HOURS'],
    [{ REALTIME_LISTENER_RETRY_MIN_MS: '5000', REALTIME_LISTENER_RETRY_MAX_MS: '4999' }, 'REALTIME_LISTENER_RETRY_MAX_MS'],
    [{ LOGIN_MAX_FAILURES: '10', LOGIN_ACCOUNT_MAX_FAILURES: '10' }, 'LOGIN_ACCOUNT_MAX_FAILURES'],
  ])('refuses the inconsistent pair %j', (over, field) => {
    expect(() => loadConfig({ ...BASE_ENV, ...over })).toThrow(field);
  });
it('fills every default a fresh installation relies on', () => {
    const c = loadConfig(BASE_ENV);
    expect(c.nodeEnv).toBe('development');
    expect(c.host).toBe('0.0.0.0');
    expect(c.setupCodeFile).toBeNull();
    expect(c.redisUrl).toBeNull();
    expect(c.installationCurrency).toBe('EGP');
    expect(c.cookieSecure).toBe(false);
    expect(c.chromeNoSandbox).toBe(false);
    expect(c.autoArchiveCompleted).toBe(true);
    expect(c.eta).toEqual({
      signingBridgeUrl: null,
      signingBridgeToken: null,
      requestTimeoutMs: 30_000,
      identityBaseUrl: null,
      apiBaseUrl: null,
      portalBaseUrl: null,
    });
    expect(c.pin).toMatchObject({ maxAttempts: 5, lockMinutes: 15, challengeTtlSeconds: 300 });
    expect(c.realtimeTicket).toEqual({ ttlMs: 30_000, maxPending: 10_000, maxPerUser: 5 });
    expect(c.deadlineWindow).toEqual({ resubmitHours: 72, remindHours: 12 });
    expect(c.uploads.blockedExtensions).toContain('exe');
    expect(c.automation.retry).toEqual({ maxAttempts: 5, baseMs: 2_000, maxMs: 300_000 });
  });
it('maps explicit values, trimming and converting where the shape changes', () => {
    const c = loadConfig({
      ...BASE_ENV,
      NODE_ENV: 'test',
      HOST: '127.0.0.1',
      INSTALLATION_CURRENCY: ' usd ',
      REDIS_URL: 'rediss://cache.internal:6380/0',
      RATE_LIMIT_KEY_PREFIX: 'factory:',
      COOKIE_SECURE: 'true',
      CHROME_NO_SANDBOX: 'true',
      AUTO_ARCHIVE_COMPLETED: 'false',
      UPLOAD_BLOCKED_MIME_TYPES: ' text/html , ,application/zip ',
      UPLOAD_BLOCKED_EXTENSIONS: 'html,, zip',
      ETA_SIGNING_BRIDGE_URL: 'http://127.0.0.1:8791',
      ETA_SIGNING_BRIDGE_TOKEN: 'bridge-token-123456',
      ETA_IDENTITY_BASE_URL: 'https://id.example.test',
      ETA_API_BASE_URL: 'https://api.example.test',
      ETA_PORTAL_BASE_URL: 'https://portal.example.test',
      ETA_REQUEST_TIMEOUT_MS: '45000',
      TOTP_ISSUER: ' Factory Flow ',
      REALTIME_REQUIRE_ORIGIN: 'true',
      REALTIME_TICKET_TTL_SECONDS: '45',
      RETURN_RESUBMIT_HOURS: '48',
      RETURN_REMIND_HOURS: '0',
      SETUP_CODE_FILE: '/tmp/flow-setup-code',
      WEB_URL: 'https://flow.example.test',
    });
    expect(c.nodeEnv).toBe('test');
    expect(c.host).toBe('127.0.0.1');
    expect(c.installationCurrency).toBe('USD');
    expect(c.redisUrl).toBe('rediss://cache.internal:6380/0');
    expect(c.rateLimitKeyPrefix).toBe('factory:');
    expect(c.cookieSecure).toBe(true);
    expect(c.chromeNoSandbox).toBe(true);
    expect(c.autoArchiveCompleted).toBe(false);
    expect(c.uploads).toEqual({ blockedMimeTypes: ['text/html', 'application/zip'], blockedExtensions: ['html', 'zip'] });
    expect(c.eta.signingBridgeUrl).toBe('http://127.0.0.1:8791');
    expect(c.eta.requestTimeoutMs).toBe(45_000);
    expect(c.pin.maxAttempts).toBe(5);
    expect(c.realtime.requireOrigin).toBe(true);
    expect(c.realtimeTicket.ttlMs).toBe(45_000);
    expect(c.deadlineWindow).toEqual({ resubmitHours: 48, remindHours: 0 });
    expect(c.setupCodeFile).toBe('/tmp/flow-setup-code');
    expect(c.webUrl).toBe('https://flow.example.test');
  });
it('names every broken field at once and echoes no value', () => {
    let message = '';
    try {
      loadConfig({ ...BASE_ENV, PORT: 'nope', JWT_ACCESS_SECRET: 'tiny-secret-value' });
    } catch (err) {
      message = (err as Error).message;
    }
    expect(message).toContain('PORT');
    expect(message).toContain('JWT_ACCESS_SECRET');
    expect(message).not.toContain('tiny-secret-value');
  });
it('holds production to the argon2 floor, field by field', () => {
    const prod = { ...BASE_ENV, NODE_ENV: 'production' };
    expect(() => loadConfig({ ...prod, ARGON2_MEMORY_KIB: '8192' })).toThrow('ARGON2_MEMORY_KIB');
    expect(() => loadConfig({ ...prod, ARGON2_TIME_COST: '1' })).toThrow('ARGON2_TIME_COST');
    expect(loadConfig(prod).argon2).toEqual({ memoryKib: 19_456, timeCost: 2, parallelism: 1 });
    // The same weaker cost is a local-tooling choice outside production.
    expect(loadConfig({ ...BASE_ENV, ARGON2_MEMORY_KIB: '8192' }).argon2.memoryKib).toBe(8192);
  });
it('judges a weak secret by placeholder words and by repetition', () => {
    for (const weak of ['change-me-now-please-1234567890', 'CHANGEME-1234567890-abcdefghij', 'replace-with-a-real-one-123456', 'a-placeholder-value-123456789', 'example-secret-value-1234567890', 'my-password-is-long-enough-1234', 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'abcabcabcabcabcabcabcabcabcabcab']) {
      expect(isWeakSecret(weak), weak).toBe(true);
    }
    expect(isWeakSecret('kX9$mQ2!vR7#zL4&pW8*sN3@hJ6%tY1^uE5')).toBe(false);
    expect(isWeakSecret('abcdefghij'.repeat(4))).toBe(false);
    expect(isWeakSecret('abcdefghi'.repeat(4))).toBe(true);
  });
it('puts a separate database password into the URL without moving the host', () => {
    expect(withDbPassword('postgres://flow@db.internal/flow', undefined)).toBe('postgres://flow@db.internal/flow');
    expect(withDbPassword('postgres://flow@db.internal/flow', '')).toBe('postgres://flow@db.internal/flow');
    const withPassword = withDbPassword('postgres://flow@db.internal:5432/flow', 'p@ss:w/rd#?');
    const parsed = new URL(withPassword);
    expect(parsed.hostname).toBe('db.internal');
    expect(parsed.port).toBe('5432');
    expect(parsed.username).toBe('flow');
    expect(decodeURIComponent(parsed.password)).toBe('p@ss:w/rd#?');
    expect(loadConfig({ ...BASE_ENV, DB_PASSWORD: 'p@ss' }).databaseUrl).toContain('db.internal');
  });
});
