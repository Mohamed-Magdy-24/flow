import { describe, expect, it } from 'vitest';
import { startHarness } from '../harness.js';
import { h, employeeToken } from './part_0.js';

describe('the rules the engine is held to', () => {
it('keeps a fresh installation empty: no workflows, no runs, no events', async () => {
    const other = await startHarness();
    try {
      const cfo = await other.login('cfo');
      const list = await other.call('GET', '/automation/workflows', { token: cfo });
      expect(list.status).toBe(200);
      expect(list.body.items).toEqual([]);
      const runs = await other.call('GET', '/automation/runs', { token: cfo });
      expect(runs.body.items).toEqual([]);
      const counts = await other.pool.query<{ workflows: string; runs: string; events: string }>(
        `SELECT (SELECT count(*) FROM automation_workflows) AS workflows, (SELECT count(*) FROM automation_runs) AS runs, (SELECT count(*) FROM automation_events) AS events`,
      );
      expect(Number(counts.rows[0]!.workflows)).toBe(0);
      expect(Number(counts.rows[0]!.runs)).toBe(0);
      expect(Number(counts.rows[0]!.events)).toBe(0);
    } finally {
      await other.stop();
    }
  }, 240_000);
it('refuses an account that does not hold the automation capability', async () => {
    const listed = await h.value.call('GET', '/automation/workflows', { token: employeeToken.value });
    expect(listed.status).toBe(403);
  }, 30_000);
});
