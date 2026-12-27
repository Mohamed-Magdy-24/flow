import { describe, expect, it } from 'vitest';
import { canActOnBehalf, canActOnStep, type Principal } from '../../src/domain/authorization.js';
import { parseQuorum, quorumMet, quorumOf, quorumRemaining } from '../../src/domain/quorum.js';
import type { RoleCode } from '../../src/domain/roles.js';
import { personRule, rulesForRoles } from './support/rules.js';

describe('parallel approval quorum (#15)', () => {
  it('reads a stored quorum and refuses anything unreadable', () => {
    expect(parseQuorum(1)).toBe(1);
    expect(parseQuorum(3)).toBe(3);
    expect(parseQuorum(0)).toBeNull();
    expect(parseQuorum(21)).toBeNull();
    expect(parseQuorum(1.5)).toBeNull();
    expect(parseQuorum('2')).toBeNull();
    expect(parseQuorum(null)).toBeNull();
  });

  it('a stage with no quorum runs as a single approver', () => {
    expect(quorumOf({})).toBe(1);
    expect(quorumOf({ approvalQuorum: null })).toBe(1);
    expect(quorumOf({ approvalQuorum: 2 })).toBe(2);
  });

  it('counts distinct votes towards the quorum', () => {
    expect(quorumMet(2, 1)).toBe(false);
    expect(quorumMet(2, 2)).toBe(true);
    expect(quorumRemaining(3, 1)).toBe(2);
    expect(quorumRemaining(3, 5)).toBe(0);
  });
});

const principal = (id: string, roles: RoleCode[]): Principal => ({
  id,
  roles,
  siteIds: ['s1'],
  departmentId: null,
  managedDepartmentIds: [],
  rules: [
    ...rulesForRoles(roles),
    personRule(id, { action: 'factory.access', kind: 'factory', siteId: 's1' }),
  ],
});

describe('escalation transfer seat (#13/#14)', () => {
  const step = { roleCode: 'dept_manager' as const, resolver: 'creator_department_manager' };
  const base = {
    creatorId: 'creator',
    siteId: 's1',
    departmentManagerId: 'dm',
    priorApproverIds: [] as string[],
    paper: { id: 'doc-1', documentTypeId: 'type-1', departmentId: null, status: 'IN_REVIEW', amount: 100, stepNo: 1 },
  };
  const holder = principal('dm', ['dept_manager']);
  const manager = principal('fm', ['factory_manager']);

  it('the manager the stage was transferred to acts for the holder, and the holder no longer does', () => {
    const transferred = { ...base, assigneeId: 'fm' };
    expect(canActOnBehalf(manager, [holder], step, transferred)).toBe('dm');
    expect(canActOnStep(holder, step, transferred)).toBe(false);
    expect(canActOnStep(manager, step, transferred)).toBe(false);
  });

  it('a delegate does not act when the stage is assigned to somebody else entirely', () => {
    expect(canActOnBehalf(manager, [holder], step, { ...base, assigneeId: 'someone-else' })).toBeNull();
  });
});
