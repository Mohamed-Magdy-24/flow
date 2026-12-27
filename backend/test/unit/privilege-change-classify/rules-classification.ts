import { describe, expect, it } from 'vitest';
import { classifyPrivilegeChange } from '../../../src/domain/privilege-change/classify.js';
import { maker, rule } from './helpers.js';

describe('rules classification', () => {
  it('creating an allow expands and waits; creating a deny restricts and lands', () => {
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: null, after: rule() }).decision).toBe('pending');
    const deny = classifyPrivilegeChange({ kind: 'rules', ...maker, before: null, after: rule({ effect: 'deny', hardDeny: true }) });
    expect(deny.decision).toBe('immediate');
    expect(deny.classification).toBe('restrictive');
  });

  it('deleting an allow restricts; deleting a deny expands', () => {
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: null }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule({ effect: 'deny' }), after: null }).decision).toBe('pending');
  });

  it('flags self-benefit through person, role, factory and everyone subjects', () => {
    const self = rule({ subject: { kind: 'person', userId: 'maker', roleCode: null, siteId: null, departmentId: null } });
    const c = classifyPrivilegeChange({ kind: 'rules', ...maker, before: null, after: self });
    expect(c.selfBenefit).toBe(true);
    expect(c.beneficiaryUserIds).toEqual(['maker']);
    const role = rule({ subject: { kind: 'role', userId: null, roleCode: 'cfo', siteId: null, departmentId: null } });
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: null, after: role }).selfBenefit).toBe(true);
    const other = rule({ subject: { kind: 'role', userId: null, roleCode: 'accountant', siteId: null, departmentId: null } });
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: null, after: other }).selfBenefit).toBe(false);
  });

  it('widening subject/action/resource on an allow waits; narrowing lands', () => {
    const everyone = rule({ subject: { kind: 'everyone', userId: null, roleCode: null, siteId: null, departmentId: null } });
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: everyone }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: everyone, after: rule() }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: rule({ action: '*' }) }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule({ action: '*' }), after: rule() }).decision).toBe('immediate');
    const factory = rule({ resource: { ...rule().resource, kind: 'factory', siteId: 'site-1' } });
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: factory, after: rule() }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: factory }).decision).toBe('immediate');
  });

  it('a different subject, action, resource or condition is unclassifiable and waits', () => {
    const otherPerson = rule({ subject: { kind: 'person', userId: 'someone-else', roleCode: null, siteId: null, departmentId: null } });
    const c = classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: otherPerson });
    expect(c.classification).toBe('unclassifiable');
    expect(c.decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: rule({ action: 'documents.pay' }) }).classification).toBe('unclassifiable');
    const condA = rule({ condition: { fact: 'paper.amount', op: 'lte', value: 500 } });
    const condB = rule({ condition: { fact: 'paper.amount', op: 'lte', value: 900 } });
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: condA, after: condB }).classification).toBe('unclassifiable');
    // Adding a condition narrows an allow; removing it widens.
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: condA }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: condA, after: rule() }).decision).toBe('pending');
  });

  it('effect, hard deny, expiry and priority move in the right direction', () => {
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: rule({ effect: 'deny' }) }).decision).toBe('immediate');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule({ effect: 'deny' }), after: rule() }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule({ effect: 'deny', hardDeny: true }), after: rule({ effect: 'deny' }) }).decision).toBe('pending');
    const exp = '2030-01-01T00:00:00.000Z';
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule({ expiresAt: exp }), after: rule() }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: rule({ expiresAt: exp }) }).decision).toBe('immediate');
    // Lower priority runs first: strengthening an allow expands, a deny restricts.
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: rule({ priority: -5 }) }).decision).toBe('pending');
    expect(classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule({ effect: 'deny' }), after: rule({ effect: 'deny', priority: -5 }) }).decision).toBe('immediate');
  });

  it('a note-only edit is neutral and lands; a mixed edit waits atomically', () => {
    const note = classifyPrivilegeChange({ kind: 'rules', ...maker, before: rule(), after: rule({ note: 'renamed' }) });
    expect(note.classification).toBe('neutral');
    expect(note.decision).toBe('immediate');
    const mixed = classifyPrivilegeChange({
      kind: 'rules', ...maker,
      before: rule({ priority: 0 }),
      after: rule({ priority: 5, action: '*' }),
    });
    expect(mixed.diff.some((d) => d.direction === 'restrictive')).toBe(true);
    expect(mixed.decision).toBe('pending');
  });

  it('broad restrictions on checker capabilities are a lockout risk and wait', () => {
    const denyCheckers = rule({
      subject: { kind: 'everyone', userId: null, roleCode: null, siteId: null, departmentId: null },
      action: 'access.rules.manage', effect: 'deny', hardDeny: true,
    });
    const c = classifyPrivilegeChange({ kind: 'rules', ...maker, before: null, after: denyCheckers });
    expect(c.lockoutRisk).toBe(true);
    expect(c.decision).toBe('pending');
    const lastChecker = classifyPrivilegeChange({ kind: 'rules', ...maker, checkersBefore: 1, checkersAfter: 0, before: rule(), after: null });
    expect(lastChecker.lockoutRisk).toBe(true);
    expect(lastChecker.decision).toBe('pending');
  });
});
