import { describe, expect, it } from 'vitest';
import { CAPABILITIES } from '../../src/domain/capabilities.js';
import { capabilityCoverage } from '../../src/domain/rules/coverage.js';

const everyCapability = CAPABILITIES.map((c) => c.key as string);

describe('the catalog and the rules must agree', () => {
  it('is satisfied by the catalog itself, so the boot check passes on a healthy install', () => {
    expect(capabilityCoverage(everyCapability)).toEqual({ missing: [], unknown: [] });
  });

  it('names a capability that has no rule at all, which is a right nobody can hold', () => {
    const { missing } = capabilityCoverage(everyCapability.filter((k) => k !== 'documents.pay'));
    expect(missing).toEqual(['documents.pay']);
  });

  it('names a rule whose action the catalog does not know, which can never match', () => {
    const { unknown } = capabilityCoverage([...everyCapability, 'documents.experimental']);
    expect(unknown).toEqual(['documents.experimental']);
  });

  it('lets a rule on any action through, because "any action" is a real rule', () => {
    expect(capabilityCoverage([...everyCapability, '*']).unknown).toEqual([]);
  });
});
