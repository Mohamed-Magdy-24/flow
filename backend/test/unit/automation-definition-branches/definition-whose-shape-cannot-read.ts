import { describe, expect, it } from 'vitest';
import { parseDefinition } from '../../../src/domain/automation-definition.js';

export const node = (id: string, kind: string, config: Record<string, unknown> = {}) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });

export const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });

export const codes = (raw: unknown): string[] => parseDefinition(raw).issues.map((i) => i.code);

export const details = (raw: unknown): (string | undefined)[] => parseDefinition(raw).issues.map((i) => i.detail);

export const createPaper = (over: Record<string, unknown> = {}) => ({
  action: 'create_paper',
  typeCode: 'PR',
  siteFrom: 'trigger',
  creatorFrom: 'acting_account',
  summary: 'New paper',
  ...over,
});

describe('a definition whose shape cannot be read', () => {
  it.each([
    null,
    'a board',
    {},
    { version: 0, nodes: [node('e', 'end')], edges: [] },
    { version: 1, nodes: [], edges: [] },
    { version: 1, nodes: [node('BAD ID', 'end')], edges: [] },
    { version: 1, nodes: [node('e', 'invented')], edges: [] },
    { version: 1, nodes: [{ ...node('e', 'end'), extra: 1 }], edges: [] },
    { version: 1, nodes: [node('e', 'end')], edges: [edge('e', 'e', 'sometimes')] },
    { version: 1, nodes: [node('e', 'end')], edges: [], extra: true },
  ])('comes back null with definition_invalid issues: %j', (raw) => {
    const parsed = parseDefinition(raw);
    expect(parsed.definition).toBeNull();
    expect(parsed.issues.length).toBeGreaterThan(0);
    expect(parsed.issues.every((i) => i.code === 'definition_invalid')).toBe(true);
  });

  it('keeps a readable draft definition alongside its issues, so work is never thrown away', () => {
    const parsed = parseDefinition({ version: 1, nodes: [node('e', 'end')], edges: [] });
    expect(parsed.definition).not.toBeNull();
    expect(parsed.issues.map((i) => i.code)).toContain('trigger_missing');
  });
});
