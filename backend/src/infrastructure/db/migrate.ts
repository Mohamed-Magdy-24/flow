import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { runAsSystem } from '../../shared/tenant-context.js';

/**
 * The migrations this build ships, beside the backend package. The same
 * relative depth holds from src/ in development and dist/ in the image, so
 * the readiness check and the migrate command read one directory.
 */
export const MIGRATIONS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../migrations');

/** The migration files in a directory, in the order they apply. */
export async function listMigrationFiles(dir: string): Promise<string[]> {
  return (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
}

/**
 * Shipped migrations the database has not applied yet. An instance whose
 * database is behind its code must not take traffic: queries would fail on
 * the missing tables and columns one request at a time instead of the
 * deployment failing its readiness probe where an operator can see it.
 */
export async function pendingMigrations(pool: pg.Pool, dir: string, shipped?: string[]): Promise<string[]> {
  const files = shipped ?? (await listMigrationFiles(dir));
  // The readiness probe is unauthenticated and schema_migrations is
  // context-required under RLS (migration 118); reading the applied list
  // is a named system caller, like the migration runner itself.
  const done = new Set((await runAsSystem(() => pool.query<{ name: string }>('SELECT name FROM schema_migrations'))).rows.map((r) => r.name));
  return files.filter((f) => !done.has(f));
}

const LOCK_KEY = 727_001;
const NO_TRANSACTION_MARKER = '-- flow:no-transaction';

/** A migration whose first line is the marker runs outside a transaction, which CREATE INDEX CONCURRENTLY needs. */
export function isNoTransactionMigration(sql: string): boolean {
  return (sql.split('\n', 1)[0] ?? '').trim() === NO_TRANSACTION_MARKER;
}

/**
 * Splits a migration at the semicolon that ends a line. Each statement runs on its own, so none is
 * wrapped in an implicit transaction. Comment-only pieces are dropped.
 */
export function splitStatements(sql: string): string[] {
  return sql
    .split(/;[ \t\r]*$/m)
    .map((part) => part.trim())
    .filter((part) => part.split('\n').some((line) => line.trim() !== '' && !line.trim().startsWith('--')));
}

export async function runMigrations(pool: pg.Pool, dir: string): Promise<string[]> {
  const client = await pool.connect();
  const applied: string[] = [];
  try {
    await client.query('SELECT pg_advisory_lock($1)', [LOCK_KEY]);
    await client.query(
      'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
    );
    const done = new Set((await client.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map((r) => r.name));
    const files = await listMigrationFiles(dir);
    for (const file of files) {
      if (done.has(file)) continue;
      const sql = await readFile(path.join(dir, file), 'utf8');
      if (isNoTransactionMigration(sql)) {
        // Not wrapped in BEGIN and COMMIT. A failed run stops here with no row recorded, so the
        // file runs again on the next start and must therefore use IF NOT EXISTS style statements.
        for (const statement of splitStatements(sql)) await client.query(statement);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        applied.push(file);
        continue;
      }
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
        await client.query('COMMIT');
        applied.push(file);
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    }
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [LOCK_KEY]);
    client.release();
  }
  return applied;
}
