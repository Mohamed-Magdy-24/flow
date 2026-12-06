import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isNoTransactionMigration, splitStatements } from '../../src/infrastructure/db/migrate.js';

const MIGRATION = path.resolve('migrations/038_archive_search_indexes_concurrent.sql');

describe('non-transactional migrations', () => {
  it('detects the marker only on the first line', () => {
    expect(isNoTransactionMigration('-- flow:no-transaction\nCREATE INDEX x ON t (c);\n')).toBe(true);
    expect(isNoTransactionMigration('CREATE TABLE t (c int);\n')).toBe(false);
    expect(isNoTransactionMigration('-- note\n-- flow:no-transaction\nSELECT 1;\n')).toBe(false);
  });

  it('splits statements at line-ending semicolons and drops comment-only pieces', () => {
    const sql = [
      '-- header comment',
      'CREATE EXTENSION IF NOT EXISTS pg_trgm;',
      '-- between',
      "CREATE INDEX CONCURRENTLY IF NOT EXISTS i ON t USING gin (c gin_trgm_ops);",
      "INSERT INTO t (c) VALUES ('a;b');",
    ].join('\n');
    expect(splitStatements(sql)).toEqual([
      '-- header comment\nCREATE EXTENSION IF NOT EXISTS pg_trgm',
      '-- between\nCREATE INDEX CONCURRENTLY IF NOT EXISTS i ON t USING gin (c gin_trgm_ops)',
      "INSERT INTO t (c) VALUES ('a;b')",
    ]);
  });

  it('handles CRLF line endings', () => {
    expect(splitStatements('SELECT 1;\r\nSELECT 2;\r\n')).toEqual(['SELECT 1', 'SELECT 2']);
  });
});

describe('038 archive search index migration', () => {
  const sql = readFileSync(MIGRATION, 'utf8');
  const statements = splitStatements(sql);

  it('is marked as non-transactional and has no transaction control', () => {
    expect(isNoTransactionMigration(sql)).toBe(true);
    expect(sql).not.toMatch(/^\s*(BEGIN|COMMIT|ROLLBACK)\b/im);
  });

  it('builds the five archive trigram indexes concurrently and only if missing', () => {
    const indexes = statements.filter((s) => s.startsWith('CREATE INDEX'));
    expect(indexes).toHaveLength(5);
    for (const s of indexes) {
      expect(s).toMatch(/^CREATE INDEX CONCURRENTLY IF NOT EXISTS \w+ ON archive_(items|files) USING gin \(\w+ gin_trgm_ops\)$/);
    }
  });

  it('uses the same index names as migration 036', () => {
    const older = readFileSync(path.resolve('migrations/036_archive_search_indexes.sql'), 'utf8');
    const names = (text: string) => {
      const code = text.split('\n').filter((line) => !line.trim().startsWith('--')).join('\n');
      return [...code.matchAll(/CREATE INDEX (?:CONCURRENTLY )?(?:IF NOT EXISTS )?(\w+)/g)].map((m) => m[1]).sort();
    };
    expect(names(sql)).toHaveLength(5);
    expect(names(sql)).toEqual(names(older));
  });
});

describe('039 access token revocation migration', () => {
  const sql = readFileSync(path.resolve('migrations/039_access_token_revocations.sql'), 'utf8');
  const statements = splitStatements(sql).map((s) => s.split('\n').filter((line) => !line.trim().startsWith('--')).join('\n').trim());

  it('runs inside a transaction (no marker) and every statement is safe to repeat', () => {
    expect(isNoTransactionMigration(sql)).toBe(false);
    expect(statements).toHaveLength(4);
    for (const s of statements) {
      expect(s).toMatch(/IF NOT EXISTS/);
    }
  });

  it('adds the token id columns to refresh_tokens and creates the revocation table', () => {
    expect(statements[0]).toMatch(/^ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS access_jti text$/);
    expect(statements[1]).toMatch(/^ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS access_expires_at timestamptz$/);
    expect(statements[2]).toMatch(/^CREATE TABLE IF NOT EXISTS revoked_access_tokens \(/);
    expect(statements[3]).toMatch(/^CREATE INDEX IF NOT EXISTS revoked_access_tokens_expires_idx ON revoked_access_tokens \(expires_at\)$/);
  });
});
