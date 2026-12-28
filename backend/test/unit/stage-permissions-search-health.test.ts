import { describe, expect, it } from 'vitest';
import {
  parseStagePermissions,
  stageMayEdit,
  stageMayView,
  stagePermissionsSignature,
} from '../../src/domain/stage-permissions.js';
import { cycleHealth } from '../../src/domain/cycle-health.js';
import { parseSearchAmount } from '../../src/application/global-search-service.js';
import type { Principal } from '../../src/domain/authorization.js';

const principal = (over: Partial<Principal> = {}): Principal => ({
  id: '11111111-1111-4111-8111-111111111111',
  roles: ['accountant'],
  siteIds: [],
  departmentId: null,
  managedDepartmentIds: [],
  rules: [],
  ...over,
});

describe('stage permission matrix (#41)', () => {
  it('absent means empty, malformed is refused, duplicates collapse', () => {
    expect(parseStagePermissions(undefined).viewRoleCodes).toEqual([]);
    expect(() => parseStagePermissions({ viewRoleCodes: ['Not A Role'] })).toThrow();
    expect(() => parseStagePermissions({ viewUserIds: ['nope'] })).toThrow();
    expect(() => parseStagePermissions({ surprise: [] })).toThrow();
    expect(parseStagePermissions({ viewRoleCodes: ['cfo', 'cfo'] }).viewRoleCodes).toEqual(['cfo']);
  });

  it('edit implies view, view does not imply edit, password reset closes both', () => {
    const matrix = parseStagePermissions({ viewRoleCodes: ['accountant'], editUserIds: [principal().id] });
    expect(stageMayView(principal(), matrix)).toBe(true);
    expect(stageMayEdit(principal(), matrix)).toBe(true);
    const viewOnly = parseStagePermissions({ viewRoleCodes: ['accountant'] });
    expect(stageMayView(principal(), viewOnly)).toBe(true);
    expect(stageMayEdit(principal(), viewOnly)).toBe(false);
    expect(stageMayView(principal({ mustChangePassword: true }), matrix)).toBe(false);
    expect(stageMayView(principal({ roles: ['gm'] }), viewOnly)).toBe(false);
  });

  it('signature is order-insensitive and changes with the matrix', () => {
    const a = parseStagePermissions({ viewRoleCodes: ['cfo', 'gm'] });
    const b = parseStagePermissions({ viewRoleCodes: ['gm', 'cfo'] });
    expect(stagePermissionsSignature(a)).toBe(stagePermissionsSignature(b));
    expect(stagePermissionsSignature(a)).not.toBe(stagePermissionsSignature(parseStagePermissions({})));
  });
});

describe('global search amount parsing (#28)', () => {
  it('reads Latin and Arabic amounts, refuses text', () => {
    expect(parseSearchAmount('1,500.50')).toBe('1500.50');
    expect(parseSearchAmount('١٥٠٠')).toBe('1500');
    expect(parseSearchAmount('CDV-BNF')).toBeNull();
    expect(parseSearchAmount('12.345')).toBeNull();
  });
});

describe('cycle health (#46)', () => {
  it('no decided stage means no invented score', () => {
    const health = cycleHealth({
      submitted: 3,
      returnedPapers: 0,
      pending: 3,
      stages: [
        { stepNo: 1, roleCode: 'dept_manager', assigneeName: null, decided: 0, returned: 0, avgHours: null, pending: 3, oldestPendingHours: 100 },
      ],
    });
    expect(health.score).toBeNull();
    expect(health.blockingStage?.stepNo).toBe(1);
    expect(health.returnRate).toEqual({ submitted: 3, returned: 0, rate: 0 });
  });

  it('score loses for returns, slow stages and a long-blocking stage', () => {
    const health = cycleHealth({
      submitted: 10,
      returnedPapers: 2,
      pending: 4,
      stages: [
        { stepNo: 1, roleCode: 'dept_manager', assigneeName: null, decided: 10, returned: 2, avgHours: 10, pending: 1, oldestPendingHours: 5 },
        { stepNo: 2, roleCode: 'cfo', assigneeName: null, decided: 10, returned: 0, avgHours: 96, pending: 3, oldestPendingHours: 240 },
      ],
    });
    // returns 2/20*40=4, speed avg 53h -> (53-24)/72*30=12.08, blocking 20 => 64
    expect(health.score).toBe(64);
    expect(health.avgStageHours).toBe(53);
    expect(health.blockingStage?.stepNo).toBe(2);
    expect(health.returnRate.rate).toBe(20);
  });

  it('a clean fast cycle scores 100 with no blocking stage', () => {
    const health = cycleHealth({
      submitted: 5,
      returnedPapers: 0,
      pending: 0,
      stages: [
        { stepNo: 1, roleCode: 'cfo', assigneeName: null, decided: 5, returned: 0, avgHours: 2, pending: 0, oldestPendingHours: null },
      ],
    });
    expect(health.score).toBe(100);
    expect(health.blockingStage).toBeNull();
  });
});
