import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * The generated rules are rebuilt whenever a grant changes. A rule somebody wrote by hand must survive
 * that rebuild: the refresh deletes only what it generated.
 */
let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const GLOBAL = '00000000-0000-0000-0000-000000000000';

describe('regenerating a person’s rules', () => {
  it('rebuilds the generated set and leaves a hand-made rule alone', async () => {
    const userId = h.ids.employee!;
    await h.pool.query(
      `INSERT INTO access_rules (code, subject_kind, subject_user_id, action, resource_kind, effect, origin, note)
       VALUES ($1, 'person', $2, 'documents.cancel', 'global', 'deny', 'manual', 'written by hand')`,
      [`manual:${userId}:cancel`, userId],
    );
    const before = await h.pool.query(`SELECT count(*)::int AS n FROM access_rules WHERE subject_user_id = $1 AND origin = 'generated'`, [userId]);
    expect(before.rows[0].n).toBeGreaterThan(0);

    // Any grant change fires the refresh.
    await h.pool.query(
      `INSERT INTO user_capabilities (user_id, capability, effect, site_id, department_id, set_by)
       VALUES ($1, 'documents.exportPdf', 'allow', $2, $2, $1)`,
      [userId, GLOBAL],
    );

    const manual = await h.pool.query(`SELECT effect FROM access_rules WHERE subject_user_id = $1 AND origin = 'manual'`, [userId]);
    expect(manual.rows).toHaveLength(1);
    expect(manual.rows[0].effect).toBe('deny');
    const regenerated = await h.pool.query(`SELECT count(*)::int AS n FROM access_rules WHERE subject_user_id = $1 AND origin = 'generated'`, [userId]);
    expect(regenerated.rows[0].n).toBeGreaterThan(0);
  }, 60_000);
});
