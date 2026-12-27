import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * An inbound integration may open a draft and fill fields. It may never move a paper: no status, no
 * stage. On a paper that has left draft it may write only a field the type declares as a reference.
 */
let h: Harness;
const tokens: Record<string, string> = {};
let integrationId = '';
let webhookToken = '';
let fieldsIntegration = '';
let fieldsToken = '';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager']) tokens[key] = await h.login(key);
  const integration = await h.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'NAVLIM', nameEn: 'NAV limits', nameAr: 'حدود', enabled: true } });
  expect(integration.status).toBe(201);
  integrationId = (integration.body as { id: string }).id;
  const issued = await h.call('POST', `/integrations/${integrationId}/tokens`, { token: tokens.cfo!, body: { label: 'limits' } });
  webhookToken = issued.body.token as string;
  // Field writes go through their own integration: a webhook resolves the mapping it was issued for.
  const fieldsInt = await h.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'NAVFLDS', nameEn: 'NAV fields', nameAr: 'حقول', enabled: true } });
  fieldsIntegration = (fieldsInt.body as { id: string }).id;
  fieldsToken = ((await h.call('POST', `/integrations/${fieldsIntegration}/tokens`, { token: tokens.cfo!, body: { label: 'fields' } })).body as { token: string }).token;
  const fieldMapping = await h.call('POST', `/integrations/${fieldsIntegration}/mappings`, {
    token: tokens.cfo!,
    body: { targetKind: 'update_fields', typeCode: 'LIMA', siteId: h.sites.F1, createdByUserId: h.ids.employee, idempotencyField: 'eventId', requiredFields: [], fieldMap: { documentId: 'documentId', fields: 'fields' } },
  });
  expect(fieldMapping.status).toBe(201);
  await makeType('LIMA');
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

async function makeType(code: string): Promise<string> {
  const made = await h.call('POST', '/admin/document-types', {
    token: tokens.cfo!,
    body: {
      code,
      nameEn: `${code} paper`,
      nameAr: `ورقة ${code}`,
      creatorRoles: ['standard_user'],
      amountRequired: false,
      minAttachments: 0,
      enabled: true,
      terminalState: 'APPROVED',
      fields: [
        { key: 'purpose', type: 'text', required: false, labelKey: 'custom.purpose', labelEn: 'Purpose', labelAr: 'الغرض' },
        { key: 'navCode', type: 'text', required: false, labelKey: 'custom.navCode', labelEn: 'NAV code', labelAr: 'كود NAV' },
      ],
      steps: [{ roleCode: 'dept_manager', resolver: 'creator_department_manager', actionKind: 'approve' }],
    },
  });
  expect(made.status).toBe(201);
  const id = (made.body as { id: string }).id;
  await h.pool.query(
    `UPDATE document_types SET form_schema = jsonb_set(form_schema, '{fields}', (
       SELECT jsonb_agg(CASE WHEN f->>'key' = 'navCode' THEN f || '{"reference": true}'::jsonb ELSE f END)
       FROM jsonb_array_elements(form_schema->'fields') f)) WHERE id = $1`,
    [id],
  );
  const me = await h.call('GET', '/me', { token: tokens.employee! });
  const accessGrant = await h.call('PUT', `/access/users/${(me.body as { id: string }).id}`, { token: tokens.cfo!, body: { typeCodes: [code], siteIds: [h.sites.F1] } });
  if (accessGrant.status === 202) {
    expect((await h.call('POST', `/privilege-changes/${accessGrant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  }
  return id;
}

describe('an inbound integration', () => {
  it('cannot set a status, and the paper keeps the one it had', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'LIMA', siteId: h.sites.F1, summary: 'Status attempt', amount: '5.00', currency: 'EGP', payload: { purpose: 'test' } },
    });
    const id = (created.body as { id: string }).id;
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });

    await h.call('POST', `/integrations/${integrationId}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'change_status', typeCode: 'LIMA', siteId: h.sites.F1, createdByUserId: h.ids.employee, statusCode: 'APPROVED', idempotencyField: 'eventId', requiredFields: [], fieldMap: { documentId: 'documentId' } },
    });
    const attempt = await h.call('POST', `/integrations/webhook/${webhookToken}`, { body: { eventId: 'st-1', documentId: id } });
    expect(attempt.status).toBeGreaterThanOrEqual(400);
    expect(JSON.stringify(attempt.body)).toContain('cannot change the status');
    const after = await h.pool.query('SELECT status FROM documents WHERE id = $1', [id]);
    expect(after.rows[0].status).toBe('IN_REVIEW');
  }, 60_000);

});

describe('an inbound integration writing fields', () => {
  it('cannot write an approver field on a paper that has left draft', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'LIMA', siteId: h.sites.F1, summary: 'Field attempt', amount: '6.00', currency: 'EGP', payload: { purpose: 'original' } },
    });
    const id = (created.body as { id: string }).id;
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
    const attempt = await h.call('POST', `/integrations/webhook/${fieldsToken}`, { body: { eventId: 'fl-1', documentId: id, fields: { purpose: 'rewritten' } } });
    expect(attempt.status).toBe(422);
    const payload = await h.pool.query('SELECT payload FROM documents WHERE id = $1', [id]);
    expect(payload.rows[0].payload.purpose).toBe('original');
  }, 60_000);

  it('may write a declared reference field at any time, and the write is recorded', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'LIMA', siteId: h.sites.F1, summary: 'Reference write', amount: '7.00', currency: 'EGP', payload: { purpose: 'keep me' } },
    });
    const id = (created.body as { id: string }).id;
    const d = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d.body.version } });
    const attempt = await h.call('POST', `/integrations/webhook/${fieldsToken}`, { body: { eventId: 'rf-1', documentId: id, fields: { navCode: 'NAV-9911' } } });
    expect(attempt.status).toBe(202);
    // The code is held beside the paper, not inside the payload an approver read.
    const payload = await h.pool.query('SELECT payload FROM documents WHERE id = $1', [id]);
    expect(payload.rows[0].payload.navCode).toBeUndefined();
    expect(payload.rows[0].payload.purpose).toBe('keep me');
    const held = await h.pool.query('SELECT value FROM document_reference_values WHERE document_id = $1 AND field_key = $2', [id, 'navCode']);
    expect(held.rows[0].value).toBe('NAV-9911');
    const audit = await h.pool.query(`SELECT count(*)::int AS n FROM audit_log WHERE entity = 'document' AND entity_id = $1 AND action = 'reference_updated'`, [id]);
    expect(audit.rows[0].n).toBe(1);
  }, 60_000);
});
