import { describe, expect, it } from 'vitest';
import {
  exportAutomationDefinition,
  importAutomationDefinition,
} from '../../src/domain/configuration-automations.js';
import { configurationFile } from '../../src/domain/configuration-file.js';

const USER = '11111111-1111-4111-8111-111111111111';
const SITE = '22222222-2222-4222-8222-222222222222';
const OTHER = '33333333-3333-4333-8333-333333333333';

const definition = {
  version: 1,
  nodes: [
    { id: 't', kind: 'trigger', labelEn: '', labelAr: '', x: 0, y: 0, config: { type: 'paper_created', condition: { field: 'paper.creatorId', cmp: 'eq', value: USER } } },
    { id: 'a', kind: 'action', labelEn: '', labelAr: '', x: 1, y: 0, config: { action: 'create_paper', typeCode: 'CDV', siteFrom: 'fixed', siteId: SITE, creatorFrom: 'fixed', creatorId: USER, summary: 'x' } },
    { id: 'w', kind: 'action', labelEn: '', labelAr: '', x: 2, y: 0, config: { action: 'webhook', url: 'https://example.com/hook', headers: { Authorization: 'Bearer secret-value' }, headersCipher: 'cipher', secret: 'sealed', body: '{}' } },
    { id: 's', kind: 'action', labelEn: '', labelAr: '', x: 3, y: 0, config: { action: 'start_workflow', workflowId: OTHER } },
    { id: 'e', kind: 'end', labelEn: '', labelAr: '', x: 4, y: 0, config: {} },
  ],
  edges: [],
};

describe('automation configuration transfer (#59)', () => {
  it('exports natural keys and strips every secret value', () => {
    const { definition: out, strippedHeaders } = exportAutomationDefinition(definition, {
      users: new Map([[USER, 'owner@example.com']]),
      sites: new Map([[SITE, 'BNF']]),
      workflows: new Map([[OTHER, 'Nightly sweep']]),
    });
    const text = JSON.stringify(out);
    expect(text).toContain('user:owner@example.com');
    expect(text).toContain('site:BNF');
    expect(text).toContain('workflow:Nightly sweep');
    expect(text).not.toContain(USER);
    expect(text).not.toContain('secret-value');
    expect(text).not.toContain('cipher');
    expect(text).not.toContain('sealed');
    expect(strippedHeaders).toContain('Authorization');
  });

  it('imports back to local ids and names unresolved references', () => {
    const exported = exportAutomationDefinition(definition, {
      users: new Map([[USER, 'owner@example.com']]),
      sites: new Map([[SITE, 'BNF']]),
      workflows: new Map([[OTHER, 'Nightly sweep']]),
    }).definition;
    const back = importAutomationDefinition(exported, {
      users: new Map([['owner@example.com', USER]]),
      sites: new Map([['BNF', SITE]]),
      workflows: new Map(),
    });
    expect(JSON.stringify(back.definition)).toContain(USER);
    expect(back.unresolved).toEqual(['workflow:Nightly sweep']);
  });

  it('accepts automations in the file and still accepts older files without them', () => {
    const base = {
      format: 'flow.configuration', version: 1, exportedAt: '2026-12-28T00:00:00Z',
      factories: [], departments: [], cycles: [], documentTypes: [], accounts: [], budgets: [],
    };
    expect(configurationFile.safeParse(base).success).toBe(true);
    const withAutomation = {
      ...base,
      automations: [{
        nameEn: 'Nightly sweep', nameAr: 'مسح ليلي', siteCode: null,
        ownerEmail: 'owner@example.com', actingEmail: 'owner@example.com',
        status: 'live', strippedHeaders: [], definition,
      }],
    };
    expect(configurationFile.safeParse(withAutomation).success).toBe(true);
  });
});
