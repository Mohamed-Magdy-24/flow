import type pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * A capability with no rule is silently dead, and the failure looks like a person doing something
 * wrong. The database refuses to commit that state, so the migration that adds a capability has to
 * add its rules in the same transaction, and a rule that names an action nobody knows is refused
 * rather than sitting there matching nothing.
 */
let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 120_000);

afterAll(async () => {
  await h?.stop();
});

const inTransaction = async (body: (c: pg.PoolClient) => Promise<void>): Promise<void> => {
  const client = await h.pool.connect();
  try {
    await client.query('BEGIN');
    await body(client);
    await client.query('COMMIT');
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
};

describe('a capability cannot exist without its rules', () => {
  it('refuses to commit a capability whose rules were not written with it', async () => {
    await expect(
      inTransaction(async (c) => {
        await c.query(`INSERT INTO access_actions (code, area, requires_rule) VALUES ('documents.experimental', 'documents', true)`);
      }),
    ).rejects.toThrow(/documents\.experimental/);
  });

  it('accepts a capability that arrives with its rules in the same transaction', async () => {
    await inTransaction(async (c) => {
      await c.query(`INSERT INTO access_actions (code, area, requires_rule) VALUES ('documents.experimental', 'documents', true)`);
      await c.query(
        `INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin)
         VALUES ('cap:documents.experimental:role:cfo', 'role', 'cfo', 'documents.experimental', 'global', 'allow', 'generated')`,
      );
    });
    const gone = await h.pool.query(`SELECT 1 FROM access_actions WHERE code = 'documents.experimental'`);
    expect(gone.rows).toHaveLength(1);
    await h.pool.query(`DELETE FROM access_rules WHERE action = 'documents.experimental'`);
    await h.pool.query(`DELETE FROM access_actions WHERE code = 'documents.experimental'`);
  });

  it('refuses a rule that names an action the catalog does not know', async () => {
    await expect(
      inTransaction(async (c) => {
        await c.query(
          `INSERT INTO access_rules (code, subject_kind, subject_role_code, action, resource_kind, effect, origin)
           VALUES ('manual:documents.nonsense:role:cfo', 'role', 'cfo', 'documents.nonsense', 'global', 'allow', 'manual')`,
        );
      }),
    ).rejects.toThrow(/documents\.nonsense/);
  });
});
