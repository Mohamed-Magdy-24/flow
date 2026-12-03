import pg from 'pg';

export type Db = pg.Pool | pg.PoolClient;

// numeric(18,2) must stay exact: return as strings, convert at the edge.
pg.types.setTypeParser(1700, (v) => v);

export function createPool(connectionString: string): pg.Pool {
  const pool = new pg.Pool({ connectionString, max: 20, idleTimeoutMillis: 30_000 });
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
