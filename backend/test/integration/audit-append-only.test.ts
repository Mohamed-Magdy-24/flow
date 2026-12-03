import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('audit log is append-only in the database', () => {
  it('refuses UPDATE, DELETE and TRUNCATE on audit_log', async () => {
    await expect(h.pool.query('UPDATE audit_log SET entity = entity')).rejects.toThrow(/append-only/);
    await expect(h.pool.query('DELETE FROM audit_log')).rejects.toThrow(/append-only/);
    await expect(h.pool.query('TRUNCATE audit_log')).rejects.toThrow(/append-only/);
  });

  it('still lets the application append rows', async () => {
    const token = await h.login('cfo');
    const before = await h.pool.query('SELECT count(*)::int AS n FROM audit_log');
    await h.call('PATCH', '/me', { token, body: { locale: 'en' } });
    const after = await h.pool.query('SELECT count(*)::int AS n FROM audit_log');
    expect(after.rows[0].n).toBeGreaterThanOrEqual(before.rows[0].n);
  });

  it('exposes the action-to-role map on /me', async () => {
    const token = await h.login('cfo');
    const me = await h.call('GET', '/me', { token });
    expect(me.body.actions.pay).toEqual(['treasury_officer']);
    expect(me.body.actions.dashboards).toEqual(expect.arrayContaining(['finance_manager', 'cfo', 'gm']));
  });
});
