import { describe, expect, it } from 'vitest';
import { automationReasonIsKnown } from '../../src/domain/automation-policy.js';
import { branchGraphProblem, type RoutingEdge, type RoutingNode } from '../../src/domain/canvas-routing.js';
import {
  EMPTY_STAGE_PERMISSIONS,
  parseStagePermissions,
  stagePermissionsEmpty,
} from '../../src/domain/stage-permissions.js';
import { scopeExcludedIds, scopeSiteIdsOrNull } from '../../src/domain/site-scope.js';
import { currentTenant, enterTenant } from '../../src/shared/tenant-context.js';

/**
 * The small answers the screens lean on, each one line of a rule that a person sees as a sentence:
 * which automation reasons a screen may show, which factories a scope leaves out, whether a stage
 * permission matrix is empty, and why a canvas cannot be a route. They are here because each had a
 * branch nobody had ever run, and a branch nobody ran is a sentence nobody has read.
 */
describe('the reason codes a screen may show', () => {
  it('knows the codes it lists and refuses the rest', () => {
    expect(automationReasonIsKnown('run_cancelled')).toBe(true);
    expect(automationReasonIsKnown('not_a_reason')).toBe(false);
  });
});

describe('the tenant bound to the rest of the request', () => {
  it('is readable after it is entered', () => {
    const ctx = { userId: 'u1', siteIds: ['s1'], roles: ['standard_user'] } as const;
    enterTenant(ctx);
    expect(currentTenant()).toEqual(ctx);
  });
});

describe('a site scope answers for the shapes it was not enumerated in', () => {
  it('names the factories an open-ended scope leaves out, and none for a plain list', () => {
    expect(scopeExcludedIds({ kind: 'allExcept', excludedIds: ['s1', 's2'] })).toEqual(['s1', 's2']);
    expect(scopeExcludedIds({ kind: 'sites', ids: ['s1'] })).toEqual([]);
  });

  it('answers null rather than an enumeration when the scope is open-ended', () => {
    expect(scopeSiteIdsOrNull({ kind: 'sites', ids: ['s1'] })).toEqual(['s1']);
    expect(scopeSiteIdsOrNull({ kind: 'all' })).toBeNull();
    expect(scopeSiteIdsOrNull({ kind: 'allExcept', excludedIds: ['s1'] })).toBeNull();
  });
});

describe('a stage permission matrix refuses what it cannot store', () => {
  it('refuses a list longer than it stores instead of trimming it', () => {
    const codes = Array.from({ length: 21 }, (_, i) => `role_${i}`);
    expect(() => parseStagePermissions({ viewRoleCodes: codes })).toThrow('at most 20');
  });

  it('refuses a shape that is not the object it reads', () => {
    expect(() => parseStagePermissions(['viewRoleCodes'])).toThrow('must be an object');
  });

  it('says whether anything at all is set', () => {
    expect(stagePermissionsEmpty(EMPTY_STAGE_PERMISSIONS)).toBe(true);
    expect(stagePermissionsEmpty({ ...EMPTY_STAGE_PERMISSIONS, viewUserIds: ['u1'] })).toBe(false);
  });
});

describe('a canvas that cannot be a route says why', () => {
  const nodes: RoutingNode[] = [
    { id: 'a', kind: 'subflow' },
    { id: 'b', kind: 'approval' },
    { id: 'c', kind: 'approval' },
  ];
  const edge = (from: string, to: string, branch?: 'true' | 'false'): RoutingEdge => ({ from, to, branch });

  it('refuses a subflow stage whose two connections are the same side', () => {
    expect(branchGraphProblem(nodes, [edge('a', 'b', 'true'), edge('a', 'c', 'true')]))
      .toBe('A subflow stage needs one true connection and one false connection');
  });

  it('refuses a decision stage whose two outcomes are the same side', () => {
    expect(branchGraphProblem([{ id: 'a', kind: 'approval' }, { id: 'b', kind: 'approval' }, { id: 'c', kind: 'approval' }], [edge('a', 'b', 'true'), edge('a', 'c', 'true')]))
      .toBe('A stage with two outcomes needs one true connection and one false connection');
  });
});
