import Fastify from 'fastify';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { systemRoutes } from '../../src/interfaces/http/routes/system-routes.js';
import type { Services } from '../../src/interfaces/http/context.js';
import { listMigrationFiles, MIGRATIONS_DIR } from '../../src/infrastructure/db/migrate.js';
import { MemoryRateLimitCounter } from '../../src/infrastructure/rate-limit/rate-limit-store.js';

async function appWith(opts: { dbOk: boolean; listenerConnected: boolean; migrationsApplied?: boolean }) {
  const app = Fastify();
  const shipped = await listMigrationFiles(MIGRATIONS_DIR);
  const attachmentsDir = await mkdtemp(path.join(os.tmpdir(), 'flow-ready-route-'));
  const s = {
    pool: {
      query: async (sql: string) => {
        if (!opts.dbOk) throw new Error('down');
        if (sql.includes('schema_migrations')) {
          return { rows: (opts.migrationsApplied === false ? shipped.slice(1) : shipped).map((name) => ({ name })) };
        }
        return { rows: [] };
      },
    },
    hub: { listenerConnected: opts.listenerConnected },
    config: { attachmentsDir, redisUrl: null },
    rateLimitCounter: new MemoryRateLimitCounter(),
  } as unknown as Services;
  systemRoutes(app, s);
  return app;
}

describe('GET /health and /ready', () => {
  it('answers liveness without touching a dependency', async () => {
    const app = await appWith({ dbOk: false, listenerConnected: false });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: 'ok' });
    await app.close();
  });

  it('reports ready with every dependency check when all pass', async () => {
    const app = await appWith({ dbOk: true, listenerConnected: true });
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      status: 'ready',
      realtime: 'connected',
      checks: { database: 'ok', migrations: 'ok', storage: 'ok', rateLimitStore: 'memory', realtime: 'connected' },
    });
    await app.close();
  });

  it('keeps answering ready while the listener reconnects', async () => {
    const app = await appWith({ dbOk: true, listenerConnected: false });
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ready', realtime: 'reconnecting' });
    await app.close();
  });

  it('returns 503 when the database does not answer', async () => {
    const app = await appWith({ dbOk: false, listenerConnected: true });
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ status: 'unavailable', checks: { database: 'unavailable' } });
    await app.close();
  });

  it('returns 503 while a shipped migration is unapplied, naming the count only', async () => {
    const app = await appWith({ dbOk: true, listenerConnected: true, migrationsApplied: false });
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ status: 'unavailable', checks: { migrations: 'pending' }, migrationsPending: 1 });
    await app.close();
  });
});
