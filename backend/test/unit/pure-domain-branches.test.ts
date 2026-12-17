import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { isWeakSecret, loadConfig, withDbPassword } from '../../src/config/env.js';
import { loadDotEnv } from '../../src/config/load-dotenv.js';
import { approvalFieldsSchema, invalidApprovalField } from '../../src/domain/approval-fields.js';
import { qrPayload } from '../../src/domain/eta/qr.js';
import { buildPayloadValidator, labelKeyOf, optionName, type FormSchema } from '../../src/domain/form-schema.js';
import { backoffSeconds, givesUpAfter, MAX_ATTEMPTS } from '../../src/domain/integration-retry.js';
import { isBlockedAddress, isPrivateAddress, judgeOutboundUrl } from '../../src/domain/outbound-url.js';
import {
  attachmentSlotsSchema,
  invalidPlacementAnchor,
  missingRequiredSlots,
  placementAnchorFor,
  readAttachmentSlots,
  readSignaturePlacements,
  signaturePlacementSchema,
  type SignaturePlacement,
} from '../../src/domain/paper-form.js';
import { findReferenceField, isReferenceField, referenceFields } from '../../src/domain/reference-fields.js';
import { claimScopeFor, isClaimedScope, roleTakenError, SETUP_CODE_ROLE } from '../../src/domain/role-claims.js';
import {
  CIRCUIT_BREAKER_DEFAULTS,
  CircuitBreaker,
  CircuitBreakers,
  CircuitOpenError,
  isDependencyFailureStatus,
} from '../../src/shared/circuit-breaker.js';
import { AppError, conflict, forbidden, invalid, notFound, passwordChangeRequired, tooBusy, unauthorized } from '../../src/shared/errors.js';
import { LruCache } from '../../src/shared/lru-cache.js';
import { peekHead } from '../../src/shared/peek-stream.js';

/**
 * Branch-level proof for the pure modules the integration suite only reaches
 * on their happy paths: the outbound-address judge, the breaker, env parsing
 * and the small domain vocabularies. Every case asserts the value a caller
 * acts on, not merely that the code ran.
 */

describe('the outbound-address judge, branch by branch', () => {
  it.each([
    '169.254.169.254',
    '169.254.0.1',
    '0.0.0.0',
    '0.1.2.3',
    '100.100.100.200',
    '192.0.0.192',
    'fd00:ec2::254',
    '[fd00:ec2::254]',
    '::',
    'fe80::1',
    'febf::abcd',
    'FE80::1',
    '169.254.169.254.',
    '::ffff:169.254.169.254',
    '::ffff:a9fe:a9fe',
    '::ffff:0000:0000',
  ])('blocks the metadata/link-local address %s', (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each([
    '203.0.113.10',
    '192.168.1.20',
    '10.0.0.5',
    'fec0::1',
    'fd00::1',
    '::1',
    '::ffff:0a00:0001',
    '999.1.1.1',
    '1.2.3',
    '1.2.3.4.5',
    'erp.example.com',
    '',
  ])('does not block the ordinary address %s', (address) => {
    expect(isBlockedAddress(address)).toBe(false);
  });

  it.each([
    '10.1.2.3',
    '127.0.0.1',
    '172.16.0.1',
    '172.31.255.254',
    '192.168.0.1',
    '100.64.0.1',
    '100.127.0.1',
    '::1',
    '[::1]',
    'fc00::1',
    'fd12:3456::1',
    '::ffff:c0a8:0114',
    '::ffff:192.168.1.20',
  ])('calls %s private', (address) => {
    expect(isPrivateAddress(address)).toBe(true);
  });

  it.each([
    '172.15.0.1',
    '172.32.0.1',
    '192.167.0.1',
    '100.63.0.1',
    '100.128.0.1',
    '8.8.8.8',
    'fe80::1',
    '::ffff:0808:0808',
    'erp.example.com',
  ])('does not call %s private', (address) => {
    expect(isPrivateAddress(address)).toBe(false);
  });

  it.each([
    'http://metadata.google.internal/',
    'http://metadata.goog/',
    'http://metadata/',
    'http://instance-data/',
    'http://instance-data.ec2.internal/',
    'http://METADATA.GOOGLE.INTERNAL./',
    'https://[fe80::1]/',
    'https://[::]/',
  ])('refuses the metadata address %s by name', (url) => {
    const verdict = judgeOutboundUrl(url);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.reason).toContain('cloud metadata endpoint');
  });

  it.each(['', 'not a url', 'http://', '//erp.example.com/OData', 'erp.example.com'])('refuses %j as not an address', (raw) => {
    const verdict = judgeOutboundUrl(raw);
    expect(verdict).toEqual({ ok: false, reason: 'This is not a valid address' });
  });

  it.each(['ws://erp.example.com/', 'file:///etc/passwd', 'javascript:alert(1)'])('refuses the scheme in %s', (url) => {
    const verdict = judgeOutboundUrl(url);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) expect(verdict.reason).toContain('must start with http:// or https://');
  });

  it.each(['https://user@erp.example.com/', 'https://:secret@erp.example.com/', 'https://user:secret@erp.example.com/'])(
    'refuses credentials embedded in %s',
    (url) => {
      const verdict = judgeOutboundUrl(url);
      expect(verdict.ok).toBe(false);
      if (!verdict.ok) expect(verdict.reason).toContain('secret has its own field');
    },
  );

  it('warns only about plain http for a public address, and not at all over https', () => {
    const http = judgeOutboundUrl('http://erp.example.com:7048/OData?x=1');
    expect(http.ok).toBe(true);
    if (http.ok) {
      expect(http.warning).toContain('plain http');
      expect(http.warning).not.toContain('inside the local network');
      expect(http.url.href).toBe('http://erp.example.com:7048/OData?x=1');
    }
    expect(judgeOutboundUrl('https://erp.example.com/OData')).toMatchObject({ ok: true, warning: null });
    // A public IPv6 literal is allowed; the judge still warns, because a
    // dotless host reads as a local name to it. Over-warning, never a block.
    const v6 = judgeOutboundUrl('https://[2606:4700:4700::1111]/OData');
    expect(v6.ok).toBe(true);
    if (v6.ok) expect(v6.warning).toContain('inside the local network');
    // A dotted name is taken at face value here; resolution is judged later by the pinned transport.
    expect(judgeOutboundUrl('https://erp.factory.local/OData')).toMatchObject({ ok: true, warning: null });
  });

  it.each([
    ['https://localhost:7048/OData', ['inside the local network']],
    ['https://nav/OData', ['inside the local network']],
    ['https://[fd00::1]/OData', ['inside the local network']],
    ['https://[::ffff:10.0.0.5]/OData', ['inside the local network']],
    ['http://localhost/OData', ['inside the local network', 'plain http']],
  ])('warns in words about %s', (url, fragments) => {
    const verdict = judgeOutboundUrl(url);
    expect(verdict.ok).toBe(true);
    if (verdict.ok) for (const fragment of fragments) expect(verdict.warning).toContain(fragment);
  });
});

describe('the circuit breaker, branch by branch', () => {
  it('ships the documented defaults and opens on the fifth consecutive failure', async () => {
    expect(CIRCUIT_BREAKER_DEFAULTS).toEqual({ failureThreshold: 5, cooldownMs: 30_000 });
    const breaker = new CircuitBreaker('ETA');
    expect(breaker.state).toBe('closed');
    for (let i = 0; i < 4; i += 1) await expect(breaker.run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(breaker.state).toBe('closed');
    await expect(breaker.run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(breaker.state).toBe('open');
    const failure = await breaker.run(() => Promise.resolve('never')).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(CircuitOpenError);
    expect(failure).toMatchObject({ dependency: 'ETA', name: 'CircuitOpenError' });
    expect((failure as CircuitOpenError).retryAfterMs).toBeGreaterThan(0);
    expect((failure as CircuitOpenError).retryAfterMs).toBeLessThanOrEqual(30_000);
  });

  it.each([
    [{ failureThreshold: 0 }, /failureThreshold/],
    [{ failureThreshold: -1 }, /failureThreshold/],
    [{ failureThreshold: 1.5 }, /failureThreshold/],
    [{ failureThreshold: Number.NaN }, /failureThreshold/],
    [{ cooldownMs: 0 }, /cooldownMs/],
    [{ cooldownMs: -5 }, /cooldownMs/],
    [{ cooldownMs: Number.NaN }, /cooldownMs/],
  ])('refuses the tuning %j', (options, message) => {
    expect(() => new CircuitBreaker('x', options)).toThrow(RangeError);
    expect(() => new CircuitBreaker('x', options)).toThrow(message);
  });

  it.each([
    [100, false],
    [200, false],
    [301, false],
    [400, false],
    [404, false],
    [428, false],
    [429, true],
    [500, true],
    [502, true],
    [503, true],
  ])('dependency-failure status %i is %s', (status, expected) => {
    expect(isDependencyFailureStatus(status)).toBe(expected);
  });

  it('a probe answered with a failure result reopens; a 4xx probe closes', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('NAV', { failureThreshold: 1, cooldownMs: 1_000, now: () => at });
    const isFailure = (status: number) => isDependencyFailureStatus(status);
    await expect(breaker.run(() => Promise.resolve(503), isFailure)).resolves.toBe(503);
    expect(breaker.state).toBe('open');
    at = 1_000;
    await expect(breaker.run(() => Promise.resolve(500), isFailure)).resolves.toBe(500);
    expect(breaker.state).toBe('open');
    at = 2_000;
    await expect(breaker.run(() => Promise.resolve(403), isFailure)).resolves.toBe(403);
    expect(breaker.state).toBe('closed');
  });

  it('while a probe runs the state reads half-open and the refusal waits 0s', async () => {
    let at = 0;
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 1, cooldownMs: 1_000, now: () => at });
    await expect(breaker.run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    at = 5_000;
    let release: (value: string) => void = () => undefined;
    const probe = breaker.run(() => new Promise<string>((resolve) => (release = resolve)));
    expect(breaker.state).toBe('half-open');
    await expect(breaker.run(() => Promise.resolve('never'))).rejects.toThrow('try again in 0s');
    release('back');
    await expect(probe).resolves.toBe('back');
    expect(breaker.state).toBe('closed');
  });

  it('returns the call result itself and never asks isFailure about a throw', async () => {
    const breaker = new CircuitBreaker('ETA', { failureThreshold: 3, cooldownMs: 1_000, now: () => 0 });
    const value = { status: 200 };
    await expect(breaker.run(() => Promise.resolve(value))).resolves.toBe(value);
    let asked = false;
    await expect(
      breaker.run(
        () => Promise.reject(new Error('down')),
        () => {
          asked = true;
          return false;
        },
      ),
    ).rejects.toThrow('down');
    expect(asked).toBe(false);
  });

  it('the registry keeps the first breaker for a key and evicts the oldest past its cap', async () => {
    const registry = new CircuitBreakers({ failureThreshold: 1, cooldownMs: 60_000, now: () => 0 }, 1);
    const first = registry.for('https://a.example', 'A');
    expect(registry.for('https://a.example', 'A renamed')).toBe(first);
    await expect(first.run(() => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(first.state).toBe('open');
    registry.for('https://b.example', 'B');
    const recreated = registry.for('https://a.example', 'A');
    expect(recreated).not.toBe(first);
    expect(recreated.state).toBe('closed');
  });
});

const BASE_ENV: Record<string, string> = {
  PORT: '4000',
  DATABASE_URL: 'postgres://flow@db.internal:5432/flow',
  JWT_ACCESS_SECRET: 'kX9$mQ2!vR7#zL4&pW8*sN3@hJ6%tY1^uE5',
  JWT_ACCESS_TTL_SECONDS: '900',
  REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: 'http://a.test, http://b.test',
  PAGE_SIZE_DEFAULT: '25',
  PAGE_SIZE_MAX: '100',
  ATTACHMENTS_DIR: '/tmp/flow-test-attachments',
  ATTACHMENT_MAX_BYTES: '10485760',
  CHAT_EDIT_MINUTES: '5',
};

describe('env parsing, branch by branch', () => {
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
    expect(c.totp).toMatchObject({ issuer: 'Flow', digits: 6, periodSeconds: 30, windowSteps: 1 });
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
    expect(c.totp.issuer).toBe('Factory Flow');
    expect(c.realtime.requireOrigin).toBe(true);
    expect(c.realtimeTicket.ttlMs).toBe(45_000);
    expect(c.deadlineWindow).toEqual({ resubmitHours: 48, remindHours: 0 });
    expect(c.setupCodeFile).toBe('/tmp/flow-setup-code');
    expect(c.webUrl).toBe('https://flow.example.test');
  });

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
    [{ TOTP_DIGITS: '5' }, 'TOTP_DIGITS'],
    [{ TOTP_DIGITS: '9' }, 'TOTP_DIGITS'],
    [{ ETA_SIGNING_BRIDGE_TOKEN: 'short' }, 'ETA_SIGNING_BRIDGE_TOKEN'],
    [{ INTEGRATION_SECRET_KEY: 'short' }, 'INTEGRATION_SECRET_KEY'],
    [{ RATE_LIMIT_KEY_PREFIX: 'x'.repeat(65) }, 'RATE_LIMIT_KEY_PREFIX'],
    [{ REFRESH_REUSE_GRACE_SECONDS: '-1' }, 'REFRESH_REUSE_GRACE_SECONDS'],
  ])('refuses %j naming the field', (over, field) => {
    expect(() => loadConfig({ ...BASE_ENV, ...over })).toThrow(field);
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

  it.each([
    [{ REFRESH_TTL_DAYS: '30', REFRESH_ABSOLUTE_TTL_DAYS: '29' }, 'REFRESH_ABSOLUTE_TTL_DAYS'],
    [{ RETURN_RESUBMIT_HOURS: '24', RETURN_REMIND_HOURS: '24' }, 'RETURN_REMIND_HOURS'],
    [{ RETURN_RESUBMIT_HOURS: '24', RETURN_REMIND_HOURS: '25' }, 'RETURN_REMIND_HOURS'],
    [{ REALTIME_LISTENER_RETRY_MIN_MS: '5000', REALTIME_LISTENER_RETRY_MAX_MS: '4999' }, 'REALTIME_LISTENER_RETRY_MAX_MS'],
    [{ LOGIN_MAX_FAILURES: '10', LOGIN_ACCOUNT_MAX_FAILURES: '10' }, 'LOGIN_ACCOUNT_MAX_FAILURES'],
  ])('refuses the inconsistent pair %j', (over, field) => {
    expect(() => loadConfig({ ...BASE_ENV, ...over })).toThrow(field);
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

describe('the .env reader', () => {
  const cwd = process.cwd();
  const keys = ['FLOW_DOTENV_A', 'FLOW_DOTENV_B', 'FLOW_DOTENV_C', 'FLOW_DOTENV_D', 'FLOW_DOTENV_E'];
  let root = '';

  afterEach(() => {
    process.chdir(cwd);
    for (const key of keys) delete process.env[key];
    if (root) rmSync(root, { recursive: true, force: true });
    root = '';
  });

  const nest = (): string => {
    root = mkdtempSync(join(tmpdir(), 'flow-dotenv-'));
    const deep = join(root, 'a', 'b');
    mkdirSync(deep, { recursive: true });
    return deep;
  };

  it('answers null when no candidate file exists', () => {
    process.chdir(nest());
    expect(loadDotEnv()).toBeNull();
  });

  it('reads quoted, bare and equals-carrying values, skipping comments and junk', () => {
    const deep = nest();
    writeFileSync(
      join(deep, '.env'),
      [
        '# a comment',
        '',
        'FLOW_DOTENV_A=bare',
        'FLOW_DOTENV_B="double quoted"',
        "FLOW_DOTENV_C='single quoted'",
        'FLOW_DOTENV_D=key=value=with=equals',
        'FLOW_DOTENV_E = spaced ',
        'NO_EQUALS_HERE',
        '1BAD=nope',
        'BAD-KEY=nope',
      ].join('\r\n'),
    );
    process.chdir(deep);
    expect(loadDotEnv()).toBe(join(deep, '.env'));
    expect(process.env.FLOW_DOTENV_A).toBe('bare');
    expect(process.env.FLOW_DOTENV_B).toBe('double quoted');
    expect(process.env.FLOW_DOTENV_C).toBe('single quoted');
    expect(process.env.FLOW_DOTENV_D).toBe('key=value=with=equals');
    expect(process.env.FLOW_DOTENV_E).toBe('spaced');
  });

  it('never replaces a variable the real environment already set', () => {
    const deep = nest();
    writeFileSync(join(deep, '.env'), 'FLOW_DOTENV_A=from-file\nFLOW_DOTENV_B=\n');
    process.env.FLOW_DOTENV_A = 'from-shell';
    process.chdir(deep);
    loadDotEnv();
    expect(process.env.FLOW_DOTENV_A).toBe('from-shell');
    expect(process.env.FLOW_DOTENV_B).toBe('');
  });

  it('falls back to backend/.env, then to the parent folder, cwd first', () => {
    const deep = nest();
    mkdirSync(join(deep, 'backend'));
    writeFileSync(join(deep, 'backend', '.env'), 'FLOW_DOTENV_A=backend\n');
    writeFileSync(join(root, 'a', '.env'), 'FLOW_DOTENV_A=parent\n');
    process.chdir(deep);
    expect(loadDotEnv()).toBe(join(deep, 'backend', '.env'));
    expect(process.env.FLOW_DOTENV_A).toBe('backend');

    delete process.env.FLOW_DOTENV_A;
    rmSync(join(deep, 'backend', '.env'));
    expect(loadDotEnv()).toBe(join(root, 'a', '.env'));
    expect(process.env.FLOW_DOTENV_A).toBe('parent');
  });
});

describe('the small domain vocabularies', () => {
  it('retries on the one schedule, clamped at both ends', () => {
    expect(MAX_ATTEMPTS).toBe(5);
    expect([1, 2, 3, 4, 5].map(backoffSeconds)).toEqual([30, 120, 600, 1800, 3600]);
    expect(backoffSeconds(0)).toBe(30);
    expect(backoffSeconds(-3)).toBe(30);
    expect(backoffSeconds(6)).toBe(3600);
    expect(backoffSeconds(100)).toBe(3600);
    expect(givesUpAfter(0)).toBe(false);
    expect(givesUpAfter(4)).toBe(false);
    expect(givesUpAfter(5)).toBe(true);
    expect(givesUpAfter(9)).toBe(true);
  });

  it('claims a critical role at its scope, or says what is missing', () => {
    expect(claimScopeFor('global', {})).toEqual({});
    expect(claimScopeFor('factory', { siteId: 'site-1' })).toEqual({ siteId: 'site-1' });
    expect(claimScopeFor('department', { departmentId: 'dept-1' })).toEqual({ departmentId: 'dept-1' });
    expect(claimScopeFor('none', { siteId: 'site-1' })).toBeNull();
    expect(() => claimScopeFor('factory', {})).toThrow(AppError);
    expect(() => claimScopeFor('factory', { departmentId: 'dept-1' })).toThrow(/Pick a factory/);
    expect(() => claimScopeFor('department', { siteId: 'site-1' })).toThrow(/Pick a department/);
    expect(isClaimedScope('none')).toBe(false);
    expect(isClaimedScope('global')).toBe(true);
    expect(isClaimedScope('factory')).toBe(true);
    expect(SETUP_CODE_ROLE).toBe('administrator');
    const taken = roleTakenError();
    expect(taken.code).toBe('conflict');
    expect(taken.httpStatus).toBe(409);
    expect(taken.fields).toEqual({ roleCode: 'role_taken' });
  });

  it('approval fields: defaults and form fields allowed, reference fields not', () => {
    const fields = [{ key: 'payee' }, { key: 'erp_code', reference: true }, { key: 'note', reference: false }];
    expect(invalidApprovalField(['amount', 'currency', 'summary', 'payee', 'note'], fields)).toBeUndefined();
    expect(invalidApprovalField(['erp_code'], fields)).toBe('erp_code');
    expect(invalidApprovalField(['payee', 'invented', 'also_bad'], fields)).toBe('invented');
    expect(invalidApprovalField([], fields)).toBeUndefined();
    expect(approvalFieldsSchema.safeParse([' amount ', 'payee']).success).toBe(true);
    expect(approvalFieldsSchema.safeParse(['amount', 'amount']).success).toBe(false);
    expect(approvalFieldsSchema.safeParse(['']).success).toBe(false);
    expect(approvalFieldsSchema.safeParse(['x'.repeat(41)]).success).toBe(false);
    expect(approvalFieldsSchema.safeParse(Array.from({ length: 34 }, (_, i) => `f${i}`)).success).toBe(false);
  });

  it('reference fields are the externally writable ones, in type order', () => {
    const schema = {
      amountRequired: false,
      fields: [
        { key: 'payee', type: 'text', required: true, labelKey: 'custom.payee' },
        { key: 'erp_code', type: 'text', required: false, labelKey: 'custom.erp_code', reference: true },
        { key: 'nav_no', type: 'text', required: false, labelKey: 'custom.nav_no', reference: true },
      ],
    } as FormSchema;
    expect(isReferenceField({ reference: true })).toBe(true);
    expect(isReferenceField({ reference: false })).toBe(false);
    expect(isReferenceField({})).toBe(false);
    expect(referenceFields(schema).map((f) => f.key)).toEqual(['erp_code', 'nav_no']);
    expect(findReferenceField(schema, 'nav_no')?.key).toBe('nav_no');
    expect(findReferenceField(schema, 'payee')).toBeNull();
    expect(findReferenceField(schema, 'missing')).toBeNull();
    expect(referenceFields({ amountRequired: false } as FormSchema)).toEqual([]);
  });

  it('attachment slots read defensively and name the required ones still missing', () => {
    const slots = [
      { key: 'invoice', nameEn: 'Supplier invoice', nameAr: 'فاتورة', required: true },
      { key: 'delivery', nameEn: 'Delivery note', nameAr: 'إذن', required: false },
    ];
    expect(readAttachmentSlots(slots)).toEqual(slots);
    expect(readAttachmentSlots(null)).toEqual([]);
    expect(readAttachmentSlots(undefined)).toEqual([]);
    expect(readAttachmentSlots('garbage')).toEqual([]);
    expect(readAttachmentSlots([{ key: 'BAD KEY' }])).toEqual([]);
    expect(attachmentSlotsSchema.parse([{ key: 'invoice', nameEn: 'Invoice', nameAr: 'فاتورة' }])[0]?.required).toBe(false);
    expect(attachmentSlotsSchema.safeParse([...slots, slots[0]]).success).toBe(false);
    expect(attachmentSlotsSchema.safeParse([{ ...slots[0], extra: 1 }]).success).toBe(false);
    expect(missingRequiredSlots(slots, []).map((s) => s.key)).toEqual(['invoice']);
    expect(missingRequiredSlots(slots, [null, 'delivery']).map((s) => s.key)).toEqual(['invoice']);
    expect(missingRequiredSlots(slots, ['invoice'])).toEqual([]);
  });

  it('signature placements: subject shape, anchors and the person-beats-role rule', () => {
    expect(signaturePlacementSchema.safeParse({ subjectKind: 'role', roleCode: 'cfo', anchor: 'footer' }).success).toBe(true);
    expect(
      signaturePlacementSchema.safeParse({ subjectKind: 'person', userId: '11111111-1111-4111-8111-111111111111', anchor: 'amount' }).success,
    ).toBe(true);
    expect(signaturePlacementSchema.safeParse({ subjectKind: 'role', userId: '11111111-1111-4111-8111-111111111111', anchor: 'footer' }).success).toBe(false);
    expect(signaturePlacementSchema.safeParse({ subjectKind: 'person', roleCode: 'cfo', anchor: 'footer' }).success).toBe(false);
    expect(signaturePlacementSchema.safeParse({ subjectKind: 'person', userId: 'not-a-uuid', anchor: 'footer' }).success).toBe(false);
    expect(readSignaturePlacements(null)).toEqual([]);
    expect(readSignaturePlacements([{ subjectKind: 'role' }])).toEqual([]);

    const placements: SignaturePlacement[] = [
      { subjectKind: 'role', roleCode: 'cfo', userId: null, anchor: 'footer' },
      { subjectKind: 'person', roleCode: null, userId: 'user-1', anchor: 'amount' },
    ];
    expect(invalidPlacementAnchor(placements, [{ key: 'amount' }])).toBeUndefined();
    expect(invalidPlacementAnchor(placements, [{ key: 'payee' }])).toBe('amount');
    expect(invalidPlacementAnchor([{ ...placements[0]!, anchor: 'header' }], [])).toBeUndefined();
    expect(placementAnchorFor(placements, { userId: 'user-1', roleCode: 'cfo' })).toBe('amount');
    expect(placementAnchorFor(placements, { userId: 'user-2', roleCode: 'cfo' })).toBe('footer');
    expect(placementAnchorFor(placements, { userId: null, roleCode: null })).toBe('approvals');
    expect(placementAnchorFor([], { userId: 'user-1', roleCode: 'cfo' })).toBe('approvals');
  });

  it('the ETA QR payload says why it is pending, then fills the template', () => {
    expect(qrPayload({ etaUuid: null, longId: null, template: 'https://eta.example/{uuid}' })).toMatchObject({
      status: 'pending',
      code: 'awaiting-eta-uuid',
    });
    expect(qrPayload({ etaUuid: '', longId: 'L1', template: 'https://eta.example/{uuid}' })).toMatchObject({ code: 'awaiting-eta-uuid' });
    expect(qrPayload({ etaUuid: 'U1', longId: 'L1', template: null })).toMatchObject({ code: 'no-template' });
    expect(qrPayload({ etaUuid: 'U1', longId: 'L1', template: '   ' })).toMatchObject({ code: 'no-template' });
    expect(qrPayload({ etaUuid: 'U1', longId: 'L1', template: 'https://eta.example/verify' })).toMatchObject({ code: 'template-invalid' });
    expect(qrPayload({ etaUuid: 'U1', longId: null, template: 'https://eta.example/{uuid}/{longId}' })).toMatchObject({
      code: 'awaiting-long-id',
    });
    expect(qrPayload({ etaUuid: 'U 1/2', longId: null, template: ' https://eta.example/{uuid}?again={uuid} ' })).toEqual({
      status: 'ready',
      value: 'https://eta.example/U%201%2F2?again=U%201%2F2',
      encoding: 'url',
    });
    expect(qrPayload({ etaUuid: 'U1', longId: 'L&1', template: 'https://eta.example/{uuid}/{longId}' })).toMatchObject({
      status: 'ready',
      value: 'https://eta.example/U1/L%261',
    });
  });

  it('form payload validation by field type, reference fields excluded, strict keys', () => {
    const schema = {
      amountRequired: true,
      fields: [
        { key: 'payee', type: 'text', required: true, labelKey: 'custom.payee', maxLength: 5 },
        { key: 'qty', type: 'number', required: false, labelKey: 'custom.qty' },
        { key: 'due', type: 'date', required: false, labelKey: 'custom.due' },
        { key: 'method', type: 'select', required: false, labelKey: 'custom.method', options: ['cash', 'cheque'] },
        { key: 'free', type: 'select', required: false, labelKey: 'custom.free' },
        { key: 'note', type: 'longtext', required: false, labelKey: 'custom.note' },
        { key: 'erp_code', type: 'text', required: true, labelKey: 'custom.erp_code', reference: true },
      ],
    } as FormSchema;
    const validator = buildPayloadValidator(schema);
    expect(validator.safeParse({ payee: 'Acme' }).success).toBe(true);
    expect(validator.safeParse({}).success).toBe(false);
    expect(validator.safeParse({ payee: 'TooLongName' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', qty: '3' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', qty: Number.POSITIVE_INFINITY }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', due: '10/12/2026' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', due: '2026-12-10' }).success).toBe(true);
    expect(validator.safeParse({ payee: 'Acme', method: 'transfer' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', method: 'cash', free: 'anything' }).success).toBe(true);
    expect(validator.safeParse({ payee: 'Acme', erp_code: 'X1' }).success).toBe(false);
    expect(validator.safeParse({ payee: 'Acme', invented: 1 }).success).toBe(false);
    expect(labelKeyOf({ key: 'payee' })).toBe('custom.payee');
    expect(labelKeyOf({ key: 'payee', labelKey: 'paper.payee' })).toBe('paper.payee');
    expect(optionName('cash', 'en')).toBe('Cash');
    expect(optionName('cash', 'ar')).toBe('نقدًا');
    expect(optionName('card', 'en')).toBeNull();
  });
});

describe('shared primitives', () => {
  it('the LRU evicts the least recently used, and a read counts as use', () => {
    expect(() => new LruCache(0)).toThrow(RangeError);
    expect(() => new LruCache(1.5)).toThrow(RangeError);
    expect(() => new LruCache(Number.NaN)).toThrow(RangeError);
    const cache = new LruCache<string, number>(2);
    expect(cache.get('missing')).toBeUndefined();
    cache.set('a', 1);
    cache.set('b', 2);
    expect(cache.size).toBe(2);
    expect(cache.get('a')).toBe(1);
    cache.set('c', 3);
    expect(cache.get('b')).toBeUndefined();
    expect(cache.get('a')).toBe(1);
    cache.set('a', 10);
    cache.set('d', 4);
    expect(cache.get('c')).toBeUndefined();
    expect(cache.get('a')).toBe(10);
    cache.delete('a');
    expect(cache.get('a')).toBeUndefined();
    cache.clear();
    expect(cache.size).toBe(0);
    const single = new LruCache<string, number>(1);
    single.set('x', 1);
    single.set('y', 2);
    expect(single.get('x')).toBeUndefined();
    expect(single.get('y')).toBe(2);
  });

  it('every error factory carries its code, status and fields', () => {
    expect(unauthorized()).toMatchObject({ code: 'unauthorized', httpStatus: 401, message: 'Authentication required' });
    expect(unauthorized('Sign in again').message).toBe('Sign in again');
    expect(forbidden()).toMatchObject({ code: 'forbidden', httpStatus: 403, message: 'Not allowed' });
    expect(forbidden('No', 'rule-1', 'hard-deny')).toMatchObject({ rule: 'rule-1', ruleReason: 'hard-deny' });
    expect(passwordChangeRequired()).toMatchObject({ code: 'password_change_required', httpStatus: 403 });
    expect(notFound()).toMatchObject({ code: 'not_found', httpStatus: 404 });
    expect(conflict('Taken', { roleCode: 'role_taken' })).toMatchObject({ code: 'conflict', httpStatus: 409, fields: { roleCode: 'role_taken' } });
    expect(invalid('Bad', { amount: 'required' })).toMatchObject({ code: 'validation_failed', httpStatus: 422 });
    expect(tooBusy('Busy')).toMatchObject({ code: 'too_busy', httpStatus: 429 });
    expect(new AppError('bad_request', 'Bad request')).toMatchObject({ code: 'bad_request', httpStatus: 400 });
    expect(new AppError('locked', 'Locked')).toMatchObject({ code: 'locked', httpStatus: 423 });
  });

  it('peeking at a stream head loses none of it', async () => {
    const collect = async (stream: Readable): Promise<string> => {
      const parts: Buffer[] = [];
      for await (const chunk of stream) parts.push(Buffer.from(chunk as Buffer));
      return Buffer.concat(parts).toString('utf8');
    };
    const first = await peekHead(Readable.from(['ab', 'cdef', 'gh']), 4);
    expect(first.head.toString('utf8')).toBe('abcd');
    expect(await collect(first.stream)).toBe('abcdefgh');

    const short = await peekHead(Readable.from([Buffer.from('xy')]), 10);
    expect(short.head.toString('utf8')).toBe('xy');
    expect(await collect(short.stream)).toBe('xy');

    const empty = await peekHead(Readable.from([]), 4);
    expect(empty.head.length).toBe(0);
    expect(await collect(empty.stream)).toBe('');

    const zero = await peekHead(Readable.from(['data']), 0);
    expect(zero.head.length).toBe(0);
    expect(await collect(zero.stream)).toBe('data');
  });
});
