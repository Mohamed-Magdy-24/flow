import { describe, expect, it } from 'vitest';
import { ACTION_ROLES, PAYMENT_BLOCKED_ROLES } from '../../src/domain/permissions.js';
import { ALL_ROLES, ROLE, ROLE_NAMES } from '../../src/domain/roles.js';
import { FULL_9 } from '../../src/domain/workflow.js';
import { LruCache } from '../../src/shared/lru-cache.js';

describe('site action roles', () => {
  it('only the treasury officer may record payment', () => {
    expect(ACTION_ROLES.pay).toEqual([ROLE.TREASURY_OFFICER]);
    expect(ACTION_ROLES.pay).not.toContain(ROLE.SYSTEM_ADMIN);
    expect(ACTION_ROLES.pay).not.toContain(ROLE.CFO);
  });

  it('cancel is CFO and GM only, never system admin', () => {
    expect([...ACTION_ROLES.cancel].sort()).toEqual([ROLE.CFO, ROLE.GM].sort());
  });

  it('purchase is purchasing manager, CFO and GM', () => {
    expect([...ACTION_ROLES.purchase].sort()).toEqual([ROLE.CFO, ROLE.GM, ROLE.PURCHASING_MANAGER].sort());
  });

  it('dashboards are for finance head, CFO and GM and never for managers', () => {
    expect([...ACTION_ROLES.dashboards].sort()).toEqual([ROLE.CFO, ROLE.FINANCE_MANAGER, ROLE.GM].sort());
    expect(ACTION_ROLES.dashboards).not.toContain(ROLE.DEPT_MANAGER);
    expect(ACTION_ROLES.dashboards).not.toContain(ROLE.FACTORY_MANAGER);
  });

  it('the treasury manager approves but cannot also record payment', () => {
    expect(PAYMENT_BLOCKED_ROLES).toContain(ROLE.TREASURY_MANAGER);
  });

  it('every role referenced by the permission map exists in the role catalogue', () => {
    for (const roles of Object.values(ACTION_ROLES)) {
      for (const r of roles) expect(ALL_ROLES).toContain(r);
    }
  });
});

describe('approval chain roles', () => {
  it('stage 6 is the accounts manager, not the finance head', () => {
    const s6 = FULL_9.steps.find((s) => s.stepNo === 6);
    expect(s6?.roleCode).toBe(ROLE.ACCOUNTS_MANAGER);
    expect(FULL_9.steps.filter((s) => s.roleCode === ROLE.FINANCE_MANAGER)).toHaveLength(0);
  });

  it('new roles have bilingual names', () => {
    expect(ROLE_NAMES.accounts_manager.en).toBeTruthy();
    expect(ROLE_NAMES.accounts_manager.ar).toBeTruthy();
    expect(ROLE_NAMES.treasury_officer.en).toBeTruthy();
    expect(ROLE_NAMES.treasury_officer.ar).toBeTruthy();
  });
});

describe('LruCache', () => {
  it('never holds more than max entries', () => {
    const c = new LruCache<string, number>(3);
    for (let i = 0; i < 10; i++) c.set(`k${i}`, i);
    expect(c.size).toBe(3);
    expect(c.get('k0')).toBeUndefined();
    expect(c.get('k9')).toBe(9);
  });

  it('evicts the least recently used entry, not the oldest inserted', () => {
    const c = new LruCache<string, number>(2);
    c.set('a', 1);
    c.set('b', 2);
    expect(c.get('a')).toBe(1);
    c.set('c', 3);
    expect(c.get('b')).toBeUndefined();
    expect(c.get('a')).toBe(1);
  });

  it('rejects a non-positive bound', () => {
    expect(() => new LruCache<string, number>(0)).toThrow(RangeError);
  });
});
