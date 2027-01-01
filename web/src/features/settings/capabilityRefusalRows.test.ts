import { describe, expect, it } from 'vitest';
import { capabilityRefusalRows } from './capabilityRefusalRows';

/**
 * A refused capability save names an override by its place in the list that was sent
 * (overrides.3.key). That place has to be read back as the capability and the scope the person
 * actually chose, or the sentence points at a row they cannot find.
 */
const sent = [
  { key: 'approve.documents', effect: 'allow' as const },
  { key: 'view.audit', effect: 'deny' as const, siteId: 'site-1' },
];

const nameOf = (key: string) => key;
const scopeOf = (siteId?: string) => (siteId ? `site ${siteId}` : 'all factories');

describe('a refused capability save names the row it means', () => {
  it('reads the place back as the capability and its scope', () => {
    const rows = capabilityRefusalRows({ 'overrides.1.key': 'That capability is not one we enforce.' }, sent, nameOf, scopeOf);
    expect(rows).toEqual(['view.audit (site site-1): That capability is not one we enforce.']);
  });

  it('keeps a refusal that is not about a row', () => {
    const rows = capabilityRefusalRows({ overrides: 'Too many overrides.' }, sent, nameOf, scopeOf);
    expect(rows).toEqual(['Too many overrides.']);
  });

  it('still says something when the row is gone from the list that was sent', () => {
    const rows = capabilityRefusalRows({ 'overrides.7.key': 'A value is needed.' }, sent, nameOf, scopeOf);
    expect(rows).toEqual(['A value is needed.']);
  });
});
