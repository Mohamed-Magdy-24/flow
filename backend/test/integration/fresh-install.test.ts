import { describe, expect, it, beforeAll, afterAll } from 'vitest';
import EmbeddedPostgres from 'embedded-postgres';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type pg from 'pg';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { fileURLToPath } from 'node:url';

const MIGRATIONS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../migrations');
import { seedReference } from '../../src/infrastructure/db/seed.js';

/**
 * A fresh production install carries no document type and no cycle: those are the factory's own
 * papers, created by the GM and the CFO. Only the demo seed, behind SEED_DEMO, adds any.
 */
describe('a fresh installation', () => {
  let pg: EmbeddedPostgres;
  let pool: pg.Pool;
  const dir = mkdtempSync(path.join(tmpdir(), 'flow-fresh-'));

  beforeAll(async () => {
    const port = 55999;
    pg = new EmbeddedPostgres({ databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test', port, persistent: false, onLog: () => {}, onError: () => {} });
    await pg.initialise();
    await pg.start();
    pool = createPool(`postgres://flow:flow-test@localhost:${port}/postgres`);
    await runMigrations(pool, MIGRATIONS);
    await seedReference(pool);
  }, 180_000);

  afterAll(async () => {
    await pool?.end();
    await pg?.stop();
    rmSync(dir, { recursive: true, force: true });
  });

  it('starts with no document type and no cycle, so no invented form is shipped', async () => {
    const types = await pool.query('SELECT count(*)::int AS n FROM document_types');
    const cycles = await pool.query('SELECT count(*)::int AS n FROM workflows');
    expect(types.rows[0].n).toBe(0);
    expect(cycles.rows[0].n).toBe(0);
  });

  it('still seeds the role list every installation needs', async () => {
    const roles = await pool.query('SELECT count(*)::int AS n FROM roles');
    expect(roles.rows[0].n).toBeGreaterThan(10);
  });
});
