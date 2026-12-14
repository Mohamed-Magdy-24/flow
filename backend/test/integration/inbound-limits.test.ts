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

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'employee', 'deptmanager']) tokens[key] = await h.login(key);
  const integration = await h.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'NAVLIM', nameEn: 'NAV limits', nameAr: 'حدود', enabled: true } });
  expect(integration.status).toBe(201);
  integrationId = (integration.body as { id: string }).id;
  const issued = await h.call('POST', `/integrations/${integrationId}/tokens`, { token: tokens.cfo!, body: { label: 'limits' } });
  webhookToken = issued.body.token as string;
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
  await h.call('PUT', `/access/users/${(me.body as { id: string }).id}`, { token: tokens.cfo!, body: { typeCodes: [code], siteIds: [h.sites.F1] } });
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
