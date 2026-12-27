import { describe, expect, it } from 'vitest';
import { h, tokens, exportConfiguration, statusListFor, importFile } from './part_0.js';
import type { ConfigFile } from './part_0.js';

describe('configuration export and import', () => {
it('makes a new cycle version when a cycle changed, so the papers already in review keep the cycle they started with', async () => {
    const draft = await h.value.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.value.sites.F1, summary: 'Paper in review during the import', amount: '250', currency: 'EGP', payload: { description: 'Bearing', requiredBy: '2026-12-30' } },
    });
    const documentId = (draft.body as { id: string }).id;
    const version = (draft.body as { version: number }).version;
    expect((await h.value.call('POST', `/documents/${documentId}/submit`, { token: tokens.employee!, body: { version } })).status).toBe(204);
    const workflowBefore = (await h.value.pool.query('SELECT workflow_id FROM documents WHERE id = $1', [documentId])).rows[0].workflow_id as string;

    const file = await exportConfiguration();
    const next: ConfigFile = structuredClone(file);
    const prCycle = next.cycles.find((c) => c.code === next.documentTypes.find((t) => t.code === 'PR')!.cycleCode)!;
    const before = prCycle.steps.length;
    prCycle.steps.push({ stepNo: before + 1, roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve', returnTo: 'creator', requiresSignature: false });
    const prType = next.documentTypes.find((t) => t.code === 'PR')!;
    prType.statuses = statusListFor(before + 1);

    const applied = await importFile(next);
    expect(applied.status).toBe(200);
    expect(applied.body.counts.cycle!.created).toBe(1);
    const change = applied.body.changes.find((c) => c.entity === 'cycle' && c.action === 'created');
    expect(change?.detail).toMatchObject({ newVersionOf: prCycle.code });
    expect(applied.body.counts.document_type!.updated).toBe(1);
    const typeChange = applied.body.changes.find((c) => c.entity === 'document_type' && c.key === 'PR')!;
    expect(typeChange.detail).toMatchObject({ fields: expect.arrayContaining(['cycle', 'statuses']) });

    const workflowAfter = (await h.value.pool.query('SELECT workflow_id FROM documents WHERE id = $1', [documentId])).rows[0].workflow_id as string;
    expect(workflowAfter).toBe(workflowBefore);
    // The type now points at the new version, and the paper in review still walks its own two steps.
    const typeWorkflow = (await h.value.pool.query(`SELECT workflow_id FROM document_types WHERE code = 'PR'`)).rows[0].workflow_id as string;
    expect(typeWorkflow).not.toBe(workflowBefore);
    const steps = (await h.value.pool.query('SELECT count(*)::int AS n FROM workflow_steps WHERE workflow_id = $1', [workflowBefore])).rows[0].n;
    expect(steps).toBe(before);

    const again = await importFile(next);
    expect(again.body.counts.cycle!.created).toBe(0);
    expect(again.body.counts.cycle!.unchanged).toBeGreaterThanOrEqual(1);
  });
it('skips a top approval role it may not grant and says so, instead of failing the whole file', async () => {
    const file = await exportConfiguration();
    const next: ConfigFile = structuredClone(file);
    next.accounts.push({
      email: 'second.cfo@flow.local',
      fullName: 'Second CFO',
      locale: 'en',
      department: null,
      siteCodes: [],
      roleCodes: ['standard_user', 'cfo'],
      typeCodes: [],
      // A real per-person grant. Creating a document cannot be granted without naming its type, so a
      // wildcard create belongs to no file this importer will accept.
      capabilities: [{ capability: 'documents.editAfterSubmit', effect: 'allow', siteCode: null, department: null, expiresAt: null }],
    });
    const applied = await importFile(next);
    expect(applied.status).toBe(200);
    expect(applied.body.warnings.some((w) => w.includes('top approval role'))).toBe(true);
    const user = (await h.value.pool.query(`SELECT id FROM users WHERE lower(email) = 'second.cfo@flow.local'`)).rows[0];
    const roles = (await h.value.pool.query('SELECT r.code FROM user_roles ur JOIN roles r ON r.id = ur.role_id WHERE ur.user_id = $1', [user.id])).rows.map((x) => x.code);
    expect(roles).toContain('standard_user');
    expect(roles).not.toContain('cfo');
  });
it('refuses a file that is not a Flow configuration, and refuses a caller without the capability', async () => {
    const bad = await importFile({ format: 'something.else', version: 1 });
    expect(bad.status).toBe(422);
    expect((bad.body as unknown as { error: { fields: { file: string } } }).error.fields.file).toBe('invalid');

    expect((await h.value.call('GET', '/configuration/export', { token: tokens.employee! })).status).toBe(403);
    expect((await importFile(await exportConfiguration(), false, tokens.employee!)).status).toBe(403);
    expect((await h.value.call('GET', '/configuration/transfers', { token: tokens.finance! })).status).toBe(403);
  });
});

it('round-trips a type’s approval fields and preserves them when an older file omits them', async () => {
  const original = await exportConfiguration();
  const edited = structuredClone(original);
  const type = edited.documentTypes.find((item) => item.code === 'CDV')!;
  expect(type.approvalFields).toEqual(['amount', 'currency', 'summary']);
  type.approvalFields = ['purpose'];
  const imported = await importFile(edited);
  expect(imported.status, JSON.stringify(imported.body)).toBe(200);
  expect((await exportConfiguration()).documentTypes.find((item) => item.code === 'CDV')?.approvalFields).toEqual(['purpose']);
  delete type.approvalFields;
  const legacy = await importFile(edited);
  expect(legacy.status, JSON.stringify(legacy.body)).toBe(200);
  expect((await exportConfiguration()).documentTypes.find((item) => item.code === 'CDV')?.approvalFields).toEqual(['purpose']);
});
