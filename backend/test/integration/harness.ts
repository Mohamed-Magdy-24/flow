import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';
import type { FastifyInstance } from 'fastify';
import { loadConfig } from '../../src/config/env.js';
import { composeServices } from '../../src/composition.js';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { seedReference } from '../../src/infrastructure/db/seed.js';
import { seedDemoConfiguration } from '../fixtures/demo-configuration.js';
import { seedDemo } from '../../src/infrastructure/db/seed-demo.js';
import { buildApp } from '../../src/interfaces/http/app.js';

export const TEST_PASSWORD = 'Correct-Horse-Battery-9';
export const TEST_CORS_ORIGINS = ['http://localhost:5173', 'http://localhost:4173'] as const;
/** The Chromium binary used by PDF export tests. Tests always keep the Chrome sandbox on; there is no test-time opt-out. */
export const CHROME_PATH = process.env.CHROME_PATH ?? 'chromium';
const DOMAIN = 'flow.test';
const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../migrations');

const freePort = (): Promise<number> =>
  new Promise((resolve, reject) => {
    const srv = createServer();
    srv.listen(0, () => {
      const { port } = srv.address() as { port: number };
      srv.close(() => resolve(port));
    });
    srv.on('error', reject);
  });

export interface Harness {
  app: FastifyInstance;
  ids: Record<string, string>;
  sites: { F1: string; F2: string };
  // Test helper: each test checks its own response shape, so the body stays loosely typed.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  call: (method: string, url: string, opts?: { token?: string; body?: unknown; site?: string; raw?: boolean; headers?: Record<string, string>; keepDestinationsPending?: boolean }) => Promise<{ status: number; body: any; headers?: Record<string, unknown> }>;
  /** Approves every pending outbound destination through the real admin route. */
  approvePendingDestinations: (token: string) => Promise<number>;
  login: (key: string) => Promise<string>;
  stop: () => Promise<void>;
  pool: ReturnType<typeof createPool>;
  services: ReturnType<typeof composeServices>;
}

/** The environment any test installation boots with. Only the database URL differs between installations. */
export function testEnv(databaseUrl: string, overrides: Record<string, string> = {}): Record<string, string> {
  return {
    NODE_ENV: 'test',
    PORT: '4000',
    DATABASE_URL: databaseUrl,
    JWT_ACCESS_SECRET: 'test-secret-test-secret-test-secret-123',
    JWT_ACCESS_TTL_SECONDS: '900',
    REFRESH_TTL_DAYS: '30',
    // Strict reuse detection for the suite; the grace window itself is covered by unit tests.
    REFRESH_REUSE_GRACE_SECONDS: '0',
    CORS_ORIGINS: TEST_CORS_ORIGINS.join(','),
    LOGIN_MAX_FAILURES: '5',
    LOGIN_LOCK_MINUTES: '15',
    RATE_LIMIT_PER_MINUTE: '100000',
    LOGIN_RATE_LIMIT_PER_MINUTE: '100000',
    PAGE_SIZE_DEFAULT: '25',
    PAGE_SIZE_MAX: '100',
    ATTACHMENTS_DIR: process.env.FLOW_TEST_ATTACHMENTS_DIR ?? '/tmp/flow-test-attachments',
    INTEGRATION_SECRET_KEY_FILE: process.env.FLOW_TEST_SECRET_KEY_FILE ?? '/tmp/flow-test-attachments/integration-secret.key',
    ATTACHMENT_MAX_BYTES: '10485760',
    CHAT_EDIT_MINUTES: '5',
    CHROME_PATH,
    CHROME_NO_SANDBOX: 'false',
    ...overrides,
  };
}

export async function startHarness(overrides: Record<string, string> = {}): Promise<Harness> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-pg-'));
  const port = await freePort();
  // The unix socket lives in the harness temp dir, not /tmp itself, so a full
  // /tmp (other test runs) cannot stop the database from starting.
  const pg = new EmbeddedPostgres({ databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test', port, persistent: false, onLog: () => {}, onError: () => {}, postgresFlags: ['-c', `unix_socket_directories=${dir}`] });
  await pg.initialise();
  await pg.start();
  const url = `postgres://flow:flow-test@localhost:${port}/postgres`;
  const config = loadConfig(testEnv(url, overrides));
  const pool = createPool(url);
  await runMigrations(pool, MIGRATIONS);
  await seedReference(pool);
  await seedDemoConfiguration(pool);
  const ids = await seedDemo(pool, TEST_PASSWORD, DOMAIN);
  const siteRows = (await pool.query('SELECT id, code FROM sites')).rows;
  // The seeded factories are BNF and RNF; the short keys stay so the suite reads the same.
  const sites = { F1: siteRows.find((s) => s.code === 'BNF').id, F2: siteRows.find((s) => s.code === 'RNF').id };
  const services = composeServices(pool, config);
  const app = await buildApp(services, false);
  await app.ready();

  const call: Harness['call'] = async (method, url2, opts = {}) => {
    const res = await app.inject({
      method: method as 'GET',
      url: `/api/v1${url2}`,
      headers: { ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}), ...(opts.site ? { 'x-active-site': opts.site } : {}), ...(opts.headers ?? {}) },
      ...(opts.body !== undefined ? { payload: opts.body as object } : {}),
    });
    // Fixture convention: a suite that saves a source/endpoint or publishes
    // an automation is exercising the approved state, so pending destinations
    // are approved through the real route right after creation. Suites that
    // prove pending-means-zero-outbound pass keepDestinationsPending.
    // Saving a cycle board stores a draft and publishing is the step that applies it, so a
    // suite that saves a board and then asserts on the live cycle publishes right after the
    // save, the same way the destination hook below approves what a suite has just created.
    // A suite that proves the draft behaviour uses /admin/cycles/:id/draft or the versions list.
    const cycleSave = method === 'PUT' ? /^\/admin\/cycles\/([^/]+)$/.exec(url2) : null;
    if (cycleSave && opts.token && res.statusCode < 300) {
      const published = await app.inject({
        method: 'POST',
        url: `/api/v1/admin/cycles/${cycleSave[1]}/publish`,
        headers: { authorization: `Bearer ${opts.token}` },
        payload: {},
      });
      if (published.statusCode >= 300) console.log('CYCLE PUBLISH FAILED', published.statusCode, published.body);
    }
    if (
      !opts.keepDestinationsPending && opts.token && res.statusCode < 300 &&
      ((method === 'POST' && /^\/integrations\/[^/]+\/(sources|endpoints)$/.test(url2)) ||
        (method === 'POST' && /^\/automation\/workflows\/[^/]+\/publish$/.test(url2)) ||
        (method === 'PUT' && /^\/automation\/workflows\/[^/]+\/definition$/.test(url2)))
    ) {
      await approvePendingDestinations(opts.token);
    }
    if ((opts as { raw?: boolean }).raw) {
      return { status: res.statusCode, body: res.rawPayload as unknown, headers: res.headers } as never;
    }
    return { status: res.statusCode, body: res.body ? safeJson(res.body) : null, headers: res.headers };
  };
  // Maker-checker: a destination is approved by an administrator other than the one who
  // requested it, so the fixture approves with a second administrator (both the CFO and the GM
  // hold admin.integrations), never with the caller's own account.
  const otherAdminToken = async (token: string): Promise<string | null> => {
    // Compare the accounts, not the tokens: a second login of the same account is a new
    // token for the same person, and that person still may not approve their own request.
    const requester = subjectOf(token);
    for (const key of ['cfo', 'gm']) {
      const candidate = await login(key).catch(() => null);
      if (candidate && subjectOf(candidate) !== requester) return candidate;
    }
    return null;
  };
  const subjectOf = (jwt: string): string | null => {
    try {
      const payload = Buffer.from(jwt.split('.')[1] ?? '', 'base64url').toString();
      return (JSON.parse(payload) as { sub?: string }).sub ?? null;
    } catch {
      return null;
    }
  };
  const approvePendingDestinations = async (token: string): Promise<number> => {
    const approver = (await otherAdminToken(token)) ?? token;
    const list = await app.inject({
      method: 'GET',
      url: '/api/v1/outbound-destinations?status=pending',
      headers: { authorization: `Bearer ${approver}` },
    });
    if (list.statusCode !== 200) return 0;
    const items = (JSON.parse(list.body) as { items: { id: string }[] }).items;
    for (const item of items) {
      const approved = await app.inject({
        method: 'POST',
        url: `/api/v1/outbound-destinations/${item.id}/approve`,
        headers: { authorization: `Bearer ${approver}` },
        payload: {},
      });
      if (approved.statusCode >= 300) console.log('APPROVE FAILED', approved.statusCode, approved.body);
    }
    return items.length;
  };
  const login = async (key: string): Promise<string> => {
    const r = await call('POST', '/auth/login', { body: { email: `${key}@${DOMAIN}`, password: TEST_PASSWORD } });
    if (r.status !== 200) throw new Error(`login failed for ${key}: ${r.status}`);
    return r.body.accessToken;
  };
  const stop = async (): Promise<void> => {
    await app.close();
    await pool.end();
    await pg.stop();
    await rm(dir, { recursive: true, force: true });
  };
  return { app, ids, sites, call, login, stop, pool, services, approvePendingDestinations };
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
