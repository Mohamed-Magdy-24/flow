import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { composeServices } from '../../src/composition.js';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { seedReference } from '../../src/infrastructure/db/seed.js';
import { seedDemo } from '../../src/infrastructure/db/seed-demo.js';
import { seedDemoConfiguration } from '../fixtures/demo-configuration.js';
import { buildApp } from '../../src/interfaces/http/app.js';
import { testEnv, TEST_PASSWORD } from './harness.js';

/**
 * The production shape the harness does not exercise: migrations and seed
 * run as the owner, then the API serves traffic as flow_app under FORCE
 * RLS with fail-closed context (migration 118). Login (system context),
 * principal resolution (system, then tenant), bare pool.query reads and
 * the unauthenticated readiness probe must all keep working.
 */
const MIGRATIONS = path.resolve('migrations');
let pg: EmbeddedPostgres;
let owner: ReturnType<typeof createPool>;
let appPool: ReturnType<typeof createPool>;
let app: Awaited<ReturnType<typeof buildApp>>;

beforeAll(async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-pg-rls-app-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  pg = new EmbeddedPostgres({
    databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test', port,
    persistent: false, onLog: () => {}, onError: () => {},
    postgresFlags: ['-c', `unix_socket_directories=${dir}`],
  });
  await pg.initialise();
  await pg.start();
  const ownerUrl = `postgres://flow:flow-test@localhost:${port}/postgres`;
  owner = createPool(ownerUrl);
  await runMigrations(owner, MIGRATIONS);
  await seedReference(owner);
  await seedDemoConfiguration(owner);
  await seedDemo(owner, TEST_PASSWORD, 'flow.test');
  await owner.query(`ALTER ROLE flow_app PASSWORD 'flow-app-test'`);
  const appUrl = `postgres://flow_app:flow-app-test@localhost:${port}/postgres`;
  appPool = createPool(appUrl);
  app = await buildApp(composeServices(appPool, loadConfig(testEnv(appUrl))), false);
  await app.ready();
}, 180_000);

afterAll(async () => {
  await app?.close();
  await appPool?.end();
  await owner?.end();
  await pg?.stop();
});

describe('API serving as flow_app under forced, fail-closed RLS', () => {
  it('logs in and serves authenticated reads', async () => {
    const login = await app.inject({
      method: 'POST', url: '/api/v1/auth/login',
      payload: { email: 'accountant@flow.test', password: TEST_PASSWORD },
    });
    expect(login.statusCode).toBe(200);
    const token = (JSON.parse(login.body) as { accessToken: string }).accessToken;
    const headers = { authorization: `Bearer ${token}` };
    const statuses: Record<string, number> = {};
    for (const url of ['/api/v1/me', '/api/v1/documents', '/api/v1/directory', '/api/v1/access-requests/options']) {
      statuses[url] = (await app.inject({ method: 'GET', url, headers })).statusCode;
    }
    expect(statuses).toEqual({
      '/api/v1/me': 200, '/api/v1/documents': 200, '/api/v1/directory': 200, '/api/v1/access-requests/options': 200,
    });
  });

  it('answers the unauthenticated readiness probe', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/ready' });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body)).toMatchObject({ status: 'ready' });
  });

  it('still fails closed for a bare query with no context', async () => {
    expect((await appPool.query('SELECT id FROM public.users')).rows).toEqual([]);
  });
});
