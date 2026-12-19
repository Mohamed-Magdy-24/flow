import { describe, expect, it } from 'vitest';
import { DashboardService } from '../../src/application/dashboard-service.js';
import type { Principal } from '../../src/domain/authorization.js';
import { ROLE } from '../../src/domain/roles.js';
import { rulesForRoles } from './support/rules.js';

const cfo: Principal = {
  id: 'u',
  roles: [ROLE.CFO],
  siteIds: [],
  departmentId: null,
  managedDepartmentIds: [],
  rules: rulesForRoles([ROLE.CFO]),
};

/**
 * A pool stand-in for the six aggregate queries. The returned-rate row carries the batch number
 * as its submitted count, so a test can tell which computation a summary came from. While
 * `blocked`, every query waits for `release()`.
 */
class FakePool {
  calls = 0;
  blocked = false;
  private waiters: Array<() => void> = [];

  release(): void {
    this.blocked = false;
    for (const wake of this.waiters.splice(0)) wake();
  }

  async query(sql: string): Promise<{ rows: unknown[] }> {
    const batch = Math.floor(this.calls / 6) + 1;
    this.calls += 1;
    if (this.blocked) await new Promise<void>((resolve) => this.waiters.push(resolve));
    if (sql.includes('AS returned')) return { rows: [{ submitted: batch, returned: 0 }] };
    return { rows: [] };
  }
}

describe('dashboard cache invalidation', () => {
  it('serves the cached scope until a write invalidates it', async () => {
    const pool = new FakePool();
    const dashboards = new DashboardService(pool as never);
    const first = await dashboards.summary(cfo, { months: 6 });
    const second = await dashboards.summary(cfo, { months: 6 });
    expect(second).toBe(first);
    expect(pool.calls).toBe(6);
    dashboards.invalidate();
    const third = await dashboards.summary(cfo, { months: 6 });
    expect(third.returnedRate.submitted).toBe(2);
    expect(pool.calls).toBe(12);
  });

  it('a computation started before a write neither joins later requests nor repopulates the cache', async () => {
    const pool = new FakePool();
    const dashboards = new DashboardService(pool as never);
    pool.blocked = true;
    const beforeWrite = dashboards.summary(cfo, { months: 6 });
    // The write lands while the first computation is still running.
    dashboards.invalidate();
    const afterWrite = dashboards.summary(cfo, { months: 6 });
    // The post-write request started its own computation instead of joining the pre-write one.
    expect(pool.calls).toBe(12);
    pool.release();
    expect((await beforeWrite).returnedRate.submitted).toBe(1);
    expect((await afterWrite).returnedRate.submitted).toBe(2);
    // The cached entry is the post-write computation, not the one that finished around it.
    const cached = await dashboards.summary(cfo, { months: 6 });
    expect(cached.returnedRate.submitted).toBe(2);
    expect(pool.calls).toBe(12);
  });
});
