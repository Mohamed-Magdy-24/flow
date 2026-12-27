import pg from 'pg';
import { POOL_DEFAULTS } from '../../config/env.js';
import { currentTenant, tenantSiteGuc, tenantRolesGuc } from './tenant-context.js';

export type Db = pg.Pool | pg.PoolClient;

// numeric(18,2) must stay exact: return as strings, convert at the edge.
pg.types.setTypeParser(1700, (v) => v);

export interface PoolOptions {
  max: number;
  idleTimeoutMs: number;
  /** Longest one statement may run. Left unset for migrations, whose index builds can take long. */
  statementTimeoutMs?: number;
  /** Longest a caller waits for a free connection. Without it, an exhausted pool queues requests forever. */
  connectTimeoutMs?: number;
}

export function createPool(connectionString: string, options: PoolOptions = { max: POOL_DEFAULTS.max, idleTimeoutMs: POOL_DEFAULTS.idleTimeoutMs }): pg.Pool {
  const pool = new pg.Pool({
    connectionString,
    max: options.max,
    idleTimeoutMillis: options.idleTimeoutMs,
    connectionTimeoutMillis: options.connectTimeoutMs ?? POOL_DEFAULTS.connectTimeoutMs,
    ...(options.statementTimeoutMs !== undefined ? { statement_timeout: options.statementTimeoutMs } : {}),
  });
  // An idle client can fail (database restart, network drop). Without a listener Node would
  // treat that as fatal; log the code only, the raw error can carry connection details.
  pool.on('error', (err: NodeJS.ErrnoException & { code?: string }) => {
    console.error(JSON.stringify({ level: 'warn', msg: 'idle database connection failed', code: err.code ?? 'unknown' }));
  });
  return pool;
}

/** Unit of work: one transaction around a use case. */
export async function withTransaction<T>(pool: pg.Pool, fn: (tx: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // RLS phase 2: pin the tenant context for this transaction only.
    // Fail-closed: no context means empty GUCs, so the restrictive site-scope
    // policies (migrations 110/112) see no sites and no roles. Cross-site
    // work must say so explicitly through runAsSystem at a named
    // background/auth/bootstrap caller; it is never the default.
    const tenant = currentTenant();
    await client.query("SELECT set_config('app.user_id', $1, true), set_config('app.site_ids', $2, true), set_config('app.roles', $3, true)",
      [tenant?.userId ?? '', tenantSiteGuc(tenant), tenantRolesGuc(tenant?.roles ?? [])]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
