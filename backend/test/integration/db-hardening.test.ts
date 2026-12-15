import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';
import { seedReference } from '../../src/infrastructure/db/seed.js';
import { seedDemoConfiguration } from '../fixtures/demo-configuration.js';

const MIGRATIONS = path.resolve('migrations');
let pg: EmbeddedPostgres;
let pool: ReturnType<typeof createPool>;

beforeAll(async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-pg-hardening-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  pg = new EmbeddedPostgres({ databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test', port, persistent: false, onLog: () => {}, onError: () => {} });
  await pg.initialise();
  await pg.start();
  pool = createPool(`postgres://flow:flow-test@localhost:${port}/postgres`);
  await runMigrations(pool, MIGRATIONS);
  await seedReference(pool);
  await seedDemoConfiguration(pool);
}, 180_000);

afterAll(async () => {
  await pool?.end();
  await pg?.stop();
});

const indexNames = async (): Promise<string[]> =>
  (await pool.query<{ indexname: string }>(`SELECT indexname FROM pg_indexes WHERE schemaname = 'public'`)).rows.map((r) => r.indexname);

describe('hot-path indexes', () => {
  it('creates the indexes that back the hot queries', async () => {
    const names = await indexNames();
    expect(names).toEqual(expect.arrayContaining([
      'documents_site_status_updated_idx',
      'step_instances_assignee_approved_idx',
      'audit_log_actor_at_idx',
      'refresh_tokens_user_family_idx',
    ]));
  });

  it('replaces the factory and status index with one that also covers the newest-first sort', async () => {
    expect(await indexNames()).not.toContain('documents_site_status_idx');
    const def = (await pool.query<{ def: string }>(`SELECT indexdef AS def FROM pg_indexes WHERE indexname = 'documents_site_status_updated_idx'`)).rows[0]?.def;
    expect(def).toContain('(site_id, status, updated_at DESC, id)');
  });

  it('keeps the token-hash lookup served by a unique index', async () => {
    const r = await pool.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM pg_index i JOIN pg_attribute a ON a.attrelid = i.indrelid AND a.attnum = i.indkey[0]
       WHERE i.indrelid = 'refresh_tokens'::regclass AND i.indisunique AND a.attname = 'token_hash'`,
    );
    expect(r.rows[0]?.n).toBeGreaterThan(0);
  });
});

describe('role catalogue', () => {
  it('seeds the sixteen system roles as data (migration 091)', async () => {
    const rows = (await pool.query<{ code: string }>('SELECT code FROM roles WHERE is_system ORDER BY code')).rows.map((r) => r.code);
    expect(rows).toHaveLength(16);
    expect(rows).toContain('administrator');
  });

  it('accepts a new catalogue role and refuses a malformed code', async () => {
    await pool.query(`INSERT INTO roles (code, name_en, name_ar) VALUES ('quality_inspector', 'Quality Inspector', 'مفتش جودة')`);
    await expect(pool.query(`INSERT INTO roles (code, name_en, name_ar) VALUES ('Not A Role', 'x', 'x')`)).rejects.toMatchObject({ code: '23514' });
  });

  it('refuses a workflow step whose role is not in the catalogue', async () => {
    const wf = (await pool.query<{ id: string }>('SELECT id FROM workflows LIMIT 1')).rows[0]?.id;
    await expect(
      pool.query(`INSERT INTO workflow_steps (workflow_id, step_no, role_code, resolver, action_kind) VALUES ($1, 999, 'not_a_role', 'fixed_role', 'approve')`, [wf]),
    ).rejects.toMatchObject({ code: '23503' });
  });
});
