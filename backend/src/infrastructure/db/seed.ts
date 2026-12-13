import type pg from 'pg';
import { ALL_ROLES, ROLE, ROLE_NAMES } from '../../domain/roles.js';
import { withTransaction } from './pool.js';

/**
 * Idempotent reference data for every installation: the role list only. A fresh production install
 * starts with no document type and no cycle, because those are the factory's own papers: the GM and
 * the CFO create them from the real documents. Demonstration content lives in demo-configuration.ts
 * and is only seeded when SEED_DEMO is on.
 */
export async function seedReference(pool: pg.Pool): Promise<void> {
  await withTransaction(pool, async (tx) => {
    for (const code of ALL_ROLES) {
      await tx.query(
        'INSERT INTO roles (code, name_en, name_ar) VALUES ($1, $2, $3) ON CONFLICT (code) DO UPDATE SET name_en = $2, name_ar = $3',
        [code, ROLE_NAMES[code].en, ROLE_NAMES[code].ar],
      );
    }
  });
}
