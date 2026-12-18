import { access, mkdir } from 'node:fs/promises';
import { constants } from 'node:fs';
import type pg from 'pg';
import { listMigrationFiles, pendingMigrations } from '../../infrastructure/db/migrate.js';
import type { RateLimitCounter } from '../../infrastructure/rate-limit/rate-limit-store.js';

/**
 * Readiness, distinct from liveness.
 *
 * Liveness (/health) answers one question: is the process up? It touches no
 * dependency, so a database outage never restart-loops a healthy process.
 *
 * Readiness (/ready) answers whether this instance should take traffic:
 *
 *   - database: it must answer. Nothing works without it.
 *   - migrations: every migration this build ships must be applied. Code
 *     ahead of its schema fails one request at a time; failing the probe
 *     keeps the instance out of rotation until the deploy finishes.
 *   - storage: the attachment directory must be writable. Uploads are part
 *     of the product, and a read-only volume is a deployment fault an
 *     operator should see on the probe, not in a user's failed upload.
 *   - rate-limit store and realtime listener are reported but do not fail
 *     readiness: both have a designed fallback (per-process counting, and a
 *     reconnect loop with refetch-on-reconnect), so the instance can serve
 *     correctly while they recover. They read 'degraded'/'reconnecting' so
 *     the fault is visible without taking the instance out.
 *
 * The body names check states only -- no error text, paths or connection
 * details -- because the probe is unauthenticated by design.
 */

export interface ReadinessChecks {
  database: 'ok' | 'unavailable';
  migrations: 'ok' | 'pending' | 'unavailable';
  storage: 'ok' | 'unavailable';
  rateLimitStore: 'memory' | 'redis' | 'degraded';
  realtime: 'connected' | 'reconnecting';
}

export interface ReadinessReport {
  ready: boolean;
  checks: ReadinessChecks;
  /** Shipped migrations not yet applied; present only when some are pending. */
  migrationsPending?: number;
}

export interface ReadinessDeps {
  pool: pg.Pool;
  migrationsDir: string;
  attachmentsDir: string;
  rateLimitCounter: RateLimitCounter;
  /** True when REDIS_URL is configured, so a silent store reads 'degraded', not 'memory'. */
  redisConfigured: boolean;
  realtimeConnected: () => boolean;
  /** Per-check bound, so a hung dependency fails the probe instead of hanging it. */
  timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 2_000;

function withTimeout<T>(work: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('readiness check timed out')), timeoutMs);
    timer.unref();
    work.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err: unknown) => {
        clearTimeout(timer);
        reject(err instanceof Error ? err : new Error(String(err)));
      },
    );
  });
}

export class ReadinessChecker {
  /** The shipped migration list cannot change while the process runs; read it once. */
  private shipped: Promise<string[]> | null = null;

  constructor(private readonly deps: ReadinessDeps) {}

  async check(): Promise<ReadinessReport> {
    const timeoutMs = this.deps.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const [database, migrations, storage, rateLimitStore] = await Promise.all([
      this.databaseCheck(timeoutMs),
      this.migrationsCheck(timeoutMs),
      this.storageCheck(timeoutMs),
      this.rateLimitCheck(timeoutMs),
    ]);
    const checks: ReadinessChecks = {
      database,
      migrations: migrations.state,
      storage,
      rateLimitStore,
      realtime: this.deps.realtimeConnected() ? 'connected' : 'reconnecting',
    };
    const ready = checks.database === 'ok' && checks.migrations === 'ok' && checks.storage === 'ok';
    return {
      ready,
      checks,
      ...(migrations.pending > 0 ? { migrationsPending: migrations.pending } : {}),
    };
  }

  private async databaseCheck(timeoutMs: number): Promise<'ok' | 'unavailable'> {
    try {
      await withTimeout(this.deps.pool.query('SELECT 1'), timeoutMs);
      return 'ok';
    } catch {
      return 'unavailable';
    }
  }

  private async migrationsCheck(timeoutMs: number): Promise<{ state: 'ok' | 'pending' | 'unavailable'; pending: number }> {
    try {
      this.shipped ??= listMigrationFiles(this.deps.migrationsDir).catch((err: unknown) => {
        this.shipped = null;
        throw err;
      });
      const shipped = await withTimeout(this.shipped, timeoutMs);
      const pending = await withTimeout(pendingMigrations(this.deps.pool, this.deps.migrationsDir, shipped), timeoutMs);
      return pending.length === 0 ? { state: 'ok', pending: 0 } : { state: 'pending', pending: pending.length };
    } catch {
      return { state: 'unavailable', pending: 0 };
    }
  }

  private async storageCheck(timeoutMs: number): Promise<'ok' | 'unavailable'> {
    try {
      // The store creates the directory lazily on first upload; creating it
      // here makes the check real on a fresh deployment instead of failing
      // until someone uploads. A read-only or unmounted volume still fails.
      await withTimeout(
        (async () => {
          await mkdir(this.deps.attachmentsDir, { recursive: true });
          await access(this.deps.attachmentsDir, constants.W_OK);
        })(),
        timeoutMs,
      );
      return 'ok';
    } catch {
      return 'unavailable';
    }
  }

  private async rateLimitCheck(timeoutMs: number): Promise<'memory' | 'redis' | 'degraded'> {
    if (!this.deps.redisConfigured) return 'memory';
    try {
      return (await withTimeout(this.deps.rateLimitCounter.ping(), timeoutMs)) ? 'redis' : 'degraded';
    } catch {
      return 'degraded';
    }
  }
}
