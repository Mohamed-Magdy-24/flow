import { cpSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import EmbeddedPostgres from 'embedded-postgres';
import { expect, it } from 'vitest';
import { createPool } from '../../src/infrastructure/db/pool.js';
import { runMigrations } from '../../src/infrastructure/db/migrate.js';

const MIGRATIONS = path.resolve('migrations');
const FIRST_EMAIL_MIGRATION = '031_users_email_case_insensitive.sql';

/**
 * Copy of the migrations folder that stops just before the case-insensitive email migration.
 * Only migrations before it are copied: a later migration may depend on one of the migrations
 * being held back (091 rebuilds the role_claims indexes 035 creates), so copying everything
 * except a named few runs the held-back migrations' dependents out of order.
 */
function migrationsBefore(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'flow-mig-email-'));
  for (const f of readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql') && f < FIRST_EMAIL_MIGRATION)) {
    cpSync(path.join(MIGRATIONS, f), path.join(dir, f));
  }
  return dir;
}

/** Every migration from the email one on, in the order runMigrations applies them. */
function migrationsFromEmail(): string[] {
  return readdirSync(MIGRATIONS).filter((f) => f.endsWith('.sql') && f >= FIRST_EMAIL_MIGRATION).sort();
}

async function withPostgres(fn: (pool: ReturnType<typeof createPool>) => Promise<void>): Promise<void> {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'flow-pg-email-'));
  const port = 20000 + Math.floor(Math.random() * 20000);
  const pg = new EmbeddedPostgres({ databaseDir: path.join(dir, 'data'), user: 'flow', password: 'flow-test', port, persistent: false, onLog: () => {}, onError: () => {} });
  await pg.initialise();
  await pg.start();
  const pool = createPool(`postgres://flow:flow-test@localhost:${port}/postgres`);
  try {
    await fn(pool);
  } finally {
    await pool.end();
    await pg.stop();
  }
}

const insertUser = (pool: ReturnType<typeof createPool>, email: string) =>
  pool.query('INSERT INTO users (email, full_name, password_hash) VALUES ($1, $2, $3)', [email, email, 'x']);

it('keeps existing accounts, then rejects a new account whose email differs only by case', async () => {
  const pre = migrationsBefore();
  await withPostgres(async (pool) => {
    try {
      await runMigrations(pool, pre);
      await insertUser(pool, 'mohamed.magdy@flow.test');
      await insertUser(pool, 'Carol.Lee@Flow.test');
      await insertUser(pool, 'other.person@flow.test');

      const applied = await runMigrations(pool, MIGRATIONS);
      expect(applied).toEqual(migrationsFromEmail());

      const rows = (await pool.query<{ email: string }>('SELECT email FROM users ORDER BY email')).rows.map((r) => r.email);
      expect(rows).toEqual(['Carol.Lee@Flow.test', 'mohamed.magdy@flow.test', 'other.person@flow.test']);

      await expect(insertUser(pool, 'MOHAMED.MAGDY@flow.test')).rejects.toMatchObject({ code: '23505' });
      await expect(insertUser(pool, 'carol.lee@flow.test')).rejects.toMatchObject({ code: '23505' });
      await insertUser(pool, 'new.person@flow.test');
      expect((await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n).toBe(4);
    } finally {
      rmSync(pre, { recursive: true, force: true });
    }
  });
}, 180_000);

it('refuses to add the case-insensitive index while two existing accounts collide, and changes nothing', async () => {
  const pre = migrationsBefore();
  await withPostgres(async (pool) => {
    try {
      await runMigrations(pool, pre);
      await insertUser(pool, 'dup.person@flow.test');
      await insertUser(pool, 'DUP.PERSON@flow.test');

      await expect(runMigrations(pool, MIGRATIONS)).rejects.toThrow(/repeat when case is ignored/);

      const applied = (await pool.query<{ name: string }>('SELECT name FROM schema_migrations WHERE name = $1', [FIRST_EMAIL_MIGRATION])).rows;
      expect(applied).toEqual([]);
      expect((await pool.query('SELECT count(*)::int AS n FROM users')).rows[0].n).toBe(2);
      const idx = (await pool.query<{ indexname: string }>(`SELECT indexname FROM pg_indexes WHERE tablename = 'users'`)).rows.map((r) => r.indexname);
      expect(idx).toContain('users_email_key');
    } finally {
      rmSync(pre, { recursive: true, force: true });
    }
  });
}, 180_000);
