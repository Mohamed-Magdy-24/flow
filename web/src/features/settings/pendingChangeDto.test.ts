import { describe, expect, it } from 'vitest';
import {
  PrivilegeChangeStatuses, canCheckPendingChanges, parsePendingChange, pendingOutcome,
} from './pendingChangeDto';

describe('pendingOutcome', () => {
  it('reads the 202 body a held write answers with', () => {
    const outcome = pendingOutcome({
      status: PrivilegeChangeStatuses.Pending,
      privilegeChangeRequestId: 'pc1',
      diff: [{ path: 'roleCodes', before: ['a'], after: ['a', 'b'], direction: 'expansion', reason: 'gains' }],
    });
    expect(outcome?.privilegeChangeRequestId).toBe('pc1');
    expect(outcome?.diff[0]).toMatchObject({ path: 'roleCodes', before: 'a', after: 'a, b', direction: 'expansion' });
  });

  it('is null when the write applied at once', () => {
    expect(pendingOutcome({ id: 'r1', code: 'R-1' })).toBeNull();
    expect(pendingOutcome(undefined)).toBeNull();
    expect(pendingOutcome({ status: PrivilegeChangeStatuses.Pending })).toBeNull();
  });
});

describe('parsePendingChange', () => {
  it('parses the queue row and survives a sparse payload', () => {
    const change = parsePendingChange({
      id: 'pc1', kind: 'capability', status: PrivilegeChangeStatuses.Pending, makerId: 'u1',
      makerName: 'Maker', selfBenefit: true, reasons: ['widens'], diff: [],
    });
    expect(change).toMatchObject({ kind: 'capability', status: PrivilegeChangeStatuses.Pending, makerName: 'Maker', selfBenefit: true });
    expect(parsePendingChange(null).status).toBe(PrivilegeChangeStatuses.Pending);
  });
});

describe('canCheckPendingChanges', () => {
  it('opens for any checker capability and no one else', () => {
    expect(canCheckPendingChanges((a) => a === 'configTransfer')).toBe(true);
    expect(canCheckPendingChanges((a) => a === 'rulesManage')).toBe(true);
    expect(canCheckPendingChanges(() => false)).toBe(false);
  });
});
