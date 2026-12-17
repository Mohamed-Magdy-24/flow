import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import type pg from 'pg';
import { describe, expect, it } from 'vitest';
import { ReadinessChecker, type ReadinessDeps } from '../../src/interfaces/http/readiness.js';
import { MemoryRateLimitCounter, type RateLimitCounter } from '../../src/infrastructure/rate-limit/rate-limit-store.js';

/** A pool stand-in answering the two readiness queries from a script. */
function fakePool(script: { select1?: 'ok' | 'down' | 'hang'; applied?: string[] | 'down' }): pg.Pool {
  return {
    query: async (sql: string) => {
      if (sql.includes('schema_migrations')) {
        if (script.applied === 'down') throw new Error('relation "schema_migrations" does not exist');
        return { rows: (script.applied ?? []).map((name) => ({ name })) };
      }
      if (script.select1 === 'down') throw new Error('connect ECONNREFUSED');
      if (script.select1 === 'hang') return new Promise(() => undefined);
      return { rows: [{ '?column?': 1 }] };
    },
  } as unknown as pg.Pool;
}

async function fixture(overrides: Partial<ReadinessDeps> = {}): Promise<ReadinessChecker> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'flow-ready-'));
  const migrationsDir = path.join(root, 'migrations');
  const attachmentsDir = path.join(root, 'attachments');
  await mkdir(migrationsDir);
  await writeFile(path.join(migrationsDir, '001_init.sql'), 'SELECT 1;');
  await writeFile(path.join(migrationsDir, '002_next.sql'), 'SELECT 1;');
  return new ReadinessChecker({
    pool: fakePool({ applied: ['001_init.sql', '002_next.sql'] }),
    migrationsDir,
    attachmentsDir,
    rateLimitCounter: new MemoryRateLimitCounter(),
    redisConfigured: false,
    realtimeConnected: () => true,
    timeoutMs: 200,
    ...overrides,
  });
}

const redisCounter = (answers: boolean): RateLimitCounter => ({
  incr: async () => ({ current: 1, ttlMs: 1000 }),
  ping: async () => answers,
  close: async () => undefined,
});

describe('readiness', () => {
  it('is ready when the database answers, migrations are applied and storage is writable', async () => {
    const report = await (await fixture()).check();
    expect(report.ready).toBe(true);
    expect(report.checks).toEqual({
      database: 'ok',
      migrations: 'ok',
      storage: 'ok',
      rateLimitStore: 'memory',
      realtime: 'connected',
    });
    expect(report.migrationsPending).toBeUndefined();
  });

  it('is not ready while shipped migrations are unapplied, and says how many', async () => {
    const checker = await fixture({ pool: fakePool({ applied: ['001_init.sql'] }) });
    const report = await checker.check();
    expect(report.ready).toBe(false);
    expect(report.checks.migrations).toBe('pending');
    expect(report.migrationsPending).toBe(1);
    expect(report.checks.database).toBe('ok');
  });

  it('is not ready when the database does not answer or has no migration record', async () => {
    const down = await (await fixture({ pool: fakePool({ select1: 'down', applied: 'down' }) })).check();
    expect(down.ready).toBe(false);
    expect(down.checks.database).toBe('unavailable');
    expect(down.checks.migrations).toBe('unavailable');

    const fresh = await (await fixture({ pool: fakePool({ applied: 'down' }) })).check();
    expect(fresh.ready).toBe(false);
    expect(fresh.checks.database).toBe('ok');
    expect(fresh.checks.migrations).toBe('unavailable');
  });

  it('fails the probe instead of hanging on a stuck database', async () => {
    const checker = await fixture({ pool: fakePool({ select1: 'hang', applied: ['001_init.sql', '002_next.sql'] }), timeoutMs: 50 });
    const report = await checker.check();
    expect(report.ready).toBe(false);
    expect(report.checks.database).toBe('unavailable');
  });

  it('is not ready when attachment storage cannot be written', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'flow-ready-file-'));
    const file = path.join(root, 'a-file');
    await writeFile(file, 'x');
    const checker = await fixture({ attachmentsDir: path.join(file, 'attachments') });
    const report = await checker.check();
    expect(report.ready).toBe(false);
    expect(report.checks.storage).toBe('unavailable');
  });

  it('reports a dead Redis as degraded without failing readiness, and a live one as redis', async () => {
    const degraded = await (await fixture({ redisConfigured: true, rateLimitCounter: redisCounter(false) })).check();
    expect(degraded.checks.rateLimitStore).toBe('degraded');
    expect(degraded.ready).toBe(true);

    const live = await (await fixture({ redisConfigured: true, rateLimitCounter: redisCounter(true) })).check();
    expect(live.checks.rateLimitStore).toBe('redis');
    expect(live.ready).toBe(true);
  });

  it('reports a reconnecting realtime listener without failing readiness', async () => {
    const report = await (await fixture({ realtimeConnected: () => false })).check();
    expect(report.checks.realtime).toBe('reconnecting');
    expect(report.ready).toBe(true);
  });
});
