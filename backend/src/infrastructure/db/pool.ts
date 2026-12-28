import pg from 'pg';
import { POOL_DEFAULTS } from '../../config/env.js';
import { currentTenant, tenantSiteGuc, tenantRolesGuc } from '../../shared/tenant-context.js';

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

/**
 * Pin the tenant context into transaction-local GUCs on this client.
 * Fail-closed: no context means empty GUCs, so the restrictive policies
 * (migrations 110/112/113/118) see no user, no sites and no roles.
 * Cross-site work must say so explicitly through runAsSystem at a named
 * background/auth/bootstrap caller; it is never the default.
 */
async function pinTenantContext(client: pg.PoolClient): Promise<void> {
  const tenant = currentTenant();
  await client.query("SELECT set_config('app.user_id', $1, true), set_config('app.site_ids', $2, true), set_config('app.roles', $3, true)",
    [tenant?.userId ?? '', tenantSiteGuc(tenant), tenantRolesGuc(tenant?.roles ?? [])]);
}

/**
 * Statements that must not be wrapped in the pinning transaction:
 * transaction control and session state (a wrapped BEGIN/LISTEN/session
 * advisory lock would die at the wrapper's COMMIT), and the statements
 * PostgreSQL refuses inside a transaction block.
 */
const SESSION_STATEMENT = /^\s*(begin|start\s+transaction|commit|rollback|end|listen|unlisten|set\s|reset\s|discard\s|vacuum\b|create\s+(unique\s+)?index\s+concurrently|drop\s+index\s+concurrently|select\s+pg_advisory_(lock|unlock|try_advisory_lock)\b)/i;

type QueryArgs = [text: string | pg.QueryConfig, values?: unknown, callback?: unknown];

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

  // Bare pool.query paths (repositories/services that take the pool, not a
  // transaction client) used to run with whatever GUCs the pooled session
  // happened to carry -- in practice empty, so site-scoped rows were
  // invisible to them under RLS while non-site tables were wide open.
  // Every bare query now runs in its own short transaction with the
  // current tenant context pinned, exactly like withTransaction; no
  // context pins empty GUCs and fails closed. Callers that need several
  // statements atomically still use withTransaction.
  const rawQuery = pool.query.bind(pool) as (...args: QueryArgs) => Promise<pg.QueryResult>;
  pool.query = ((...args: QueryArgs) => {
    const [text, values, callback] = args;
    const sql = typeof text === 'string' ? text : text.text;
    if (SESSION_STATEMENT.test(sql)) return rawQuery(...args);
    const run = async (): Promise<pg.QueryResult> => {
      const client = await pool.connect();
      let destroy: Error | undefined;
      try {
        await client.query('BEGIN');
        await pinTenantContext(client);
        const result = await (client.query as (...a: QueryArgs) => Promise<pg.QueryResult>)(text, values);
        await client.query('COMMIT');
        return result;
      } catch (err) {
        // A failed rollback leaves the session in an unknown state; destroy
        // the connection instead of returning it to the pool.
        await client.query('ROLLBACK').catch(() => { destroy = err as Error; });
        throw err;
      } finally {
        client.release(destroy);
      }
    };
    if (typeof callback === 'function') {
      run().then(
        (result) => (callback as (err: null, result: pg.QueryResult) => void)(null, result),
        (err: Error) => (callback as (err: Error) => void)(err),
      );
      return undefined;
    }
    return run();
  }) as typeof pool.query;
  return pool;
}

/** Unit of work: one transaction around a use case. */
export async function withTransaction<T>(pool: pg.Pool, fn: (tx: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await pinTenantContext(client);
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
