import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export const connections: Record<string, string> = {};

export const webhooks: Record<string, string> = {};

export const typeCode = 'LIM';

beforeAll(async () => {
  h.value = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'employee2', 'deptmanager']) tokens[key] = await h.value.login(key);
  await makeType(typeCode);
  // The person the mappings act as may see one factory. The second person's paper lives in the other.
  await grant('employee', [h.value.sites.F1]);
  await grant('employee2', [h.value.sites.F2]);

  for (const [key, nameEn] of [
    ['visibility', 'NAV visibility'],
    ['create', 'NAV create'],
    ['payload', 'NAV payload'],
    ['revoke', 'NAV revoke'],
    ['limits', 'NAV limits'],
  ] as const) {
    const created = await h.value.call('POST', '/integrations', { token: tokens.cfo!, body: { code: `LIM${key.slice(0, 3).toUpperCase()}`, nameEn, nameAr: 'حدود', enabled: true } });
    expect(created.status, `connection ${key}`).toBe(201);
    connections[key] = (created.body as { id: string }).id;
    const issued = await h.value.call('POST', `/integrations/${connections[key]}/tokens`, { token: tokens.cfo!, body: { label: key } });
    expect(issued.status, `token ${key}`).toBe(201);
    webhooks[key] = (issued.body as { token: string }).token;
  }

  // A field write acting as the person who may see one factory.
  const fields = await h.value.call('POST', `/integrations/${connections.visibility}/mappings`, {
    token: tokens.cfo!,
    body: { targetKind: 'update_fields', typeCode, siteId: h.value.sites.F1, createdByUserId: h.value.ids.employee, idempotencyField: 'eventId', requiredFields: [], fieldMap: { documentId: 'documentId', fields: 'fields' } },
  });
  expect(fields.status).toBe(201);
  // Raising a paper in the factory that person may not see.
  const across = await h.value.call('POST', `/integrations/${connections.create}/mappings`, {
    token: tokens.cfo!,
    body: { targetKind: 'create_document', typeCode, siteId: h.value.sites.F2, createdByUserId: h.value.ids.employee, idempotencyField: 'eventId', requiredFields: ['eventId', 'summary'], fieldMap: { summary: 'summary' } },
  });
  expect(across.status).toBe(201);
  // Raising a paper in the factory that person may see, for the payload case and the limit cases.
  for (const key of ['payload', 'revoke', 'limits'] as const) {
    const mapped = await h.value.call('POST', `/integrations/${connections[key]}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode, siteId: h.value.sites.F1, createdByUserId: h.value.ids.employee, idempotencyField: 'eventId', requiredFields: ['eventId', 'summary'], fieldMap: { summary: 'summary' } },
    });
    expect(mapped.status, `mapping ${key}`).toBe(201);
  }
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export async function makeType(code: string): Promise<void> {
  const made = await h.value.call('POST', '/admin/document-types', {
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
  await h.value.pool.query(
    `UPDATE document_types SET form_schema = jsonb_set(form_schema, '{fields}', (
       SELECT jsonb_agg(CASE WHEN f->>'key' = 'navCode' THEN f || '{"reference": true}'::jsonb ELSE f END)
       FROM jsonb_array_elements(form_schema->'fields') f)) WHERE id = $1`,
    [id],
  );
}

export async function grant(key: string, siteIds: string[]): Promise<void> {
  const granted = await h.value.call('PUT', `/access/users/${h.value.ids[key]}`, { token: tokens.cfo!, body: { typeCodes: [typeCode], siteIds } });
  if (granted.status === 202) {
    expect((await h.value.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
  } else {
    expect(granted.status, `grant ${key}`).toBe(204);
  }
}

describe('a per-user connection reaching a paper', () => {
  it('cannot write a paper its owner could not open, and cannot raise one in a factory its owner cannot see', async () => {
    // A paper in the other factory, written by the person who works there.
    const paper = await h.value.call('POST', '/documents', {
      token: tokens.employee2!,
      body: { typeCode, siteId: h.value.sites.F2, summary: 'Other factory paper', amount: '10.00', currency: 'EGP', payload: { purpose: 'untouched' } },
    });
    expect(paper.status, 'the other factory paper is created').toBe(201);
    const otherId = (paper.body as { id: string }).id;

    // The connection acts as a person who may see one factory only.
    const write = await h.value.call('POST', `/integrations/webhook/${webhooks.visibility!}`, {
      body: { eventId: 'vis-1', documentId: otherId, fields: { purpose: 'hijacked' } },
    });
    expect(write.status, 'the field write is refused').toBe(404);
    const after = await h.value.pool.query('SELECT payload FROM documents WHERE id = $1', [otherId]);
    expect(after.rows[0].payload.purpose, 'the paper is untouched').toBe('untouched');

    // And it cannot raise a paper in that factory either.
    const raise = await h.value.call('POST', `/integrations/webhook/${webhooks.create!}`, {
      body: { eventId: 'vis-2', summary: 'Raised across factories' },
    });
    expect(raise.status, 'raising a paper there is refused').toBeGreaterThanOrEqual(400);
    const raised = await h.value.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary = 'Raised across factories'`);
    expect(raised.rows[0].n, 'no paper was raised').toBe(0);

    // Reading is the same limit from the other side: sharing the connection with that person does not let
    // them send a paper they could not open, because the paper is read with their own access first.
    const shared = await h.value.call('POST', `/integrations/${connections.visibility!}/shares`, { token: tokens.cfo!, body: { subjectKind: 'user', userId: h.value.ids.employee } });
    expect(shared.status, 'the connection is shared with them').toBe(201);
    const send = await h.value.call('POST', `/documents/${otherId}/integrations/${connections.visibility!}/send`, { token: tokens.employee! });
    expect(send.status, 'the paper cannot be read in order to send it').toBe(404);
  }, 90_000);
});

describe('an inbound payload', () => {
  it('cannot set a field the mapping does not carry, and cannot move the paper off its first stage', async () => {
    const posted = await h.value.call('POST', `/integrations/webhook/${webhooks.payload!}`, {
      body: {
        eventId: 'pay-1',
        summary: 'Inbound with opinions',
        // Everything below is what an outside system would like to decide for itself.
        status: 'APPROVED',
        currentStep: 2,
        current_step: 2,
        approverId: h.value.ids.deptmanager,
        purpose: 'written without a mapping',
      },
    });
    expect(posted.status, 'the mapped part is accepted').toBe(202);
    const made = await h.value.pool.query(
      `SELECT d.status, d.current_step, d.payload, d.creator_id FROM documents d WHERE d.summary = 'Inbound with opinions'`,
    );
    expect(made.rowCount, 'exactly one paper').toBe(1);
    const row = made.rows[0];
    expect(row.status, 'the paper opens as a draft').toBe('DRAFT');
    expect(row.current_step, 'no stage was entered').toBeNull();
    expect(row.payload.status, 'a status in the payload is not written').toBeUndefined();
    expect(row.payload.currentStep, 'a stage in the payload is not written').toBeUndefined();
    expect(row.payload.purpose, 'a field the mapping does not carry is not written').toBeUndefined();
    expect(row.creator_id, 'the paper belongs to the account the mapping names').toBe(h.value.ids.employee);
  }, 90_000);
});
