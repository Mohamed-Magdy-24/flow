import { describe, expect, it } from 'vitest';
import { classifyPrivilegeChange, hashSnapshot } from '../../../src/domain/privilege-change/classify.js';
import { maker } from './helpers.js';

describe('config import classification', () => {
  const config = (over: {[key: string]: unknown} = {}) => ({
    accounts: [{ email: 'a@x.test', roleCodes: ['standard_user'], siteCodes: ['BNF'], typeCodes: [], capabilities: [] }],
    documentTypes: [{ code: 'CDV', enabled: true, creatorRoles: ['standard_user'], allowSelfPayment: false }],
    cycles: [{ code: 'main', steps: [{ stepNo: 1, roleCode: 'finance_manager', assigneeEmail: null }] }],
    factories: [{ code: 'BNF', active: true }],
    ...over,
  });
  const base = { kind: 'config-import' as const, ...maker, makerEmail: 'a@x.test' };

  it('an unchanged file is neutral; unreadable shapes wait', () => {
    expect(classifyPrivilegeChange({ ...base, before: config(), after: config() }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: config(), after: { accounts: 'nope' } }).classification).toBe('unclassifiable');
    expect(classifyPrivilegeChange({ ...base, before: null, after: config() }).decision).toBe('pending');
  });

  it('account gains, creator roles and self-payment wait; losses land', () => {
    const gained = config({ accounts: [{ email: 'a@x.test', roleCodes: ['standard_user', 'cfo'], siteCodes: ['BNF'], typeCodes: [], capabilities: [] }] });
    const c = classifyPrivilegeChange({ ...base, before: config(), after: gained });
    expect(c.decision).toBe('pending');
    expect(c.selfBenefit).toBe(true);
    const lost = config({ accounts: [{ email: 'a@x.test', roleCodes: [], siteCodes: [], typeCodes: [], capabilities: [] }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: lost }).decision).toBe('immediate');
    const selfPay = config({ documentTypes: [{ code: 'CDV', enabled: true, creatorRoles: ['standard_user'], allowSelfPayment: true }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: selfPay }).decision).toBe('pending');
    const creators = config({ documentTypes: [{ code: 'CDV', enabled: true, creatorRoles: ['standard_user', 'accountant'], allowSelfPayment: false }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: creators }).decision).toBe('pending');
  });

  it('stage holder changes are unclassifiable; factory reactivation expands', () => {
    const holders = config({ cycles: [{ code: 'main', steps: [{ stepNo: 1, roleCode: 'cfo', assigneeEmail: null }] }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: holders }).classification).toBe('unclassifiable');
    const off = config({ factories: [{ code: 'BNF', active: false }] });
    expect(classifyPrivilegeChange({ ...base, before: config(), after: off }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ ...base, before: off, after: config() }).decision).toBe('pending');
  });
});

describe('base hash', () => {
  it('is stable across field order and changes with content', () => {
    expect(hashSnapshot({ a: 1, b: { c: [1, 2] } })).toBe(hashSnapshot({ b: { c: [1, 2] }, a: 1 }));
    expect(hashSnapshot({ a: 1 })).not.toBe(hashSnapshot({ a: 2 }));
    expect(hashSnapshot(null)).toHaveLength(64);
  });
});
