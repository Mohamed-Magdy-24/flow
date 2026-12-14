import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * The limits on a per-user integration, each proved by the failure it produces rather than by reading
 * the code: the paper's own visibility, what a payload may set, what a limit does when it is reached,
 * and how fast a revoked token stops working.
 *
 * Everything here runs against a real installation: a database, migrations, the seeded factories and
 * the HTTP routes the outside world calls. Nothing is mocked, so a pass means the running system
 * refused, not that a stub was written to refuse.
 */
let h: Harness;
const tokens: Record<string, string> = {};
/** One connection per case, because a webhook resolves the first mapping on its own connection. */
const connections: Record<string, string> = {};
const webhooks: Record<string, string> = {};
const typeCode = 'LIM';

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['cfo', 'employee', 'employee2', 'deptmanager']) tokens[key] = await h.login(key);
  await makeType(typeCode);
  // The person the mappings act as may see one factory. The second person's paper lives in the other.
  await grant('employee', [h.sites.F1]);
  await grant('employee2', [h.sites.F2]);

  for (const [key, nameEn] of [
    ['visibility', 'NAV visibility'],
    ['create', 'NAV create'],
    ['payload', 'NAV payload'],
    ['revoke', 'NAV revoke'],
    ['limits', 'NAV limits'],
  ] as const) {
    const created = await h.call('POST', '/integrations', { token: tokens.cfo!, body: { code: `LIM${key.slice(0, 3).toUpperCase()}`, nameEn, nameAr: 'حدود', enabled: true } });
    expect(created.status, `connection ${key}`).toBe(201);
    connections[key] = (created.body as { id: string }).id;
    const issued = await h.call('POST', `/integrations/${connections[key]}/tokens`, { token: tokens.cfo!, body: { label: key } });
    expect(issued.status, `token ${key}`).toBe(201);
    webhooks[key] = (issued.body as { token: string }).token;
  }

  // A field write acting as the person who may see one factory.
  const fields = await h.call('POST', `/integrations/${connections.visibility}/mappings`, {
    token: tokens.cfo!,
    body: { targetKind: 'update_fields', typeCode, siteId: h.sites.F1, createdByUserId: h.ids.employee, idempotencyField: 'eventId', requiredFields: [], fieldMap: { documentId: 'documentId', fields: 'fields' } },
  });
  expect(fields.status).toBe(201);
  // Raising a paper in the factory that person may not see.
  const across = await h.call('POST', `/integrations/${connections.create}/mappings`, {
    token: tokens.cfo!,
    body: { targetKind: 'create_document', typeCode, siteId: h.sites.F2, createdByUserId: h.ids.employee, idempotencyField: 'eventId', requiredFields: ['eventId', 'summary'], fieldMap: { summary: 'summary' } },
  });
  expect(across.status).toBe(201);
  // Raising a paper in the factory that person may see, for the payload case and the limit cases.
  for (const key of ['payload', 'revoke', 'limits'] as const) {
    const mapped = await h.call('POST', `/integrations/${connections[key]}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode, siteId: h.sites.F1, createdByUserId: h.ids.employee, idempotencyField: 'eventId', requiredFields: ['eventId', 'summary'], fieldMap: { summary: 'summary' } },
    });
    expect(mapped.status, `mapping ${key}`).toBe(201);
  }
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

/** A paper type with one ordinary field and one the type declares as a reference from another system. */
async function makeType(code: string): Promise<void> {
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
}

async function grant(key: string, siteIds: string[]): Promise<void> {
  const granted = await h.call('PUT', `/access/users/${h.ids[key]}`, { token: tokens.cfo!, body: { typeCodes: [typeCode], siteIds } });
  expect(granted.status, `grant ${key}`).toBe(204);
}

describe('a per-user connection reaching a paper', () => {
  it('cannot write a paper its owner could not open, and cannot raise one in a factory its owner cannot see', async () => {
    // A paper in the other factory, written by the person who works there.
    const paper = await h.call('POST', '/documents', {
      token: tokens.employee2!,
      body: { typeCode, siteId: h.sites.F2, summary: 'Other factory paper', amount: '10.00', currency: 'EGP', payload: { purpose: 'untouched' } },
    });
    expect(paper.status, 'the other factory paper is created').toBe(201);
    const otherId = (paper.body as { id: string }).id;

    // The connection acts as a person who may see one factory only.
    const write = await h.call('POST', `/integrations/webhook/${webhooks.visibility!}`, {
      body: { eventId: 'vis-1', documentId: otherId, fields: { purpose: 'hijacked' } },
    });
    expect(write.status, 'the field write is refused').toBe(404);
    const after = await h.pool.query('SELECT payload FROM documents WHERE id = $1', [otherId]);
    expect(after.rows[0].payload.purpose, 'the paper is untouched').toBe('untouched');

    // And it cannot raise a paper in that factory either.
    const raise = await h.call('POST', `/integrations/webhook/${webhooks.create!}`, {
      body: { eventId: 'vis-2', summary: 'Raised across factories' },
    });
    expect(raise.status, 'raising a paper there is refused').toBeGreaterThanOrEqual(400);
    const raised = await h.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary = 'Raised across factories'`);
    expect(raised.rows[0].n, 'no paper was raised').toBe(0);

    // Reading is the same limit from the other side: sharing the connection with that person does not let
    // them send a paper they could not open, because the paper is read with their own access first.
    const shared = await h.call('POST', `/integrations/${connections.visibility!}/shares`, { token: tokens.cfo!, body: { subjectKind: 'user', userId: h.ids.employee } });
    expect(shared.status, 'the connection is shared with them').toBe(201);
    const send = await h.call('POST', `/documents/${otherId}/integrations/${connections.visibility!}/send`, { token: tokens.employee! });
    expect(send.status, 'the paper cannot be read in order to send it').toBe(404);
  }, 90_000);
});

describe('an inbound payload', () => {
  it('cannot set a field the mapping does not carry, and cannot move the paper off its first stage', async () => {
    const posted = await h.call('POST', `/integrations/webhook/${webhooks.payload!}`, {
      body: {
        eventId: 'pay-1',
        summary: 'Inbound with opinions',
        // Everything below is what an outside system would like to decide for itself.
        status: 'APPROVED',
        currentStep: 2,
        current_step: 2,
        approverId: h.ids.deptmanager,
        purpose: 'written without a mapping',
      },
    });
    expect(posted.status, 'the mapped part is accepted').toBe(202);
    const made = await h.pool.query(
      `SELECT d.status, d.current_step, d.payload, d.creator_id FROM documents d WHERE d.summary = 'Inbound with opinions'`,
    );
    expect(made.rowCount, 'exactly one paper').toBe(1);
    const row = made.rows[0];
    expect(row.status, 'the paper opens as a draft').toBe('DRAFT');
    expect(row.current_step, 'no stage was entered').toBeNull();
    expect(row.payload.status, 'a status in the payload is not written').toBeUndefined();
    expect(row.payload.currentStep, 'a stage in the payload is not written').toBeUndefined();
    expect(row.payload.purpose, 'a field the mapping does not carry is not written').toBeUndefined();
    expect(row.creator_id, 'the paper belongs to the account the mapping names').toBe(h.ids.employee);
  }, 90_000);
});

describe('a revoked token', () => {
  it('stops the very next call, not the next hour', async () => {
    const first = await h.call('POST', `/integrations/webhook/${webhooks.revoke!}`, { body: { eventId: 'rev-1', summary: 'Before the revoke' } });
    expect(first.status, 'the token works while it is live').toBe(202);
    const listed = await h.call('GET', `/integrations/${connections.revoke!}`, { token: tokens.cfo! });
    const tokenId = (listed.body as { tokens: { id: string; revokedAt: string | null }[] }).tokens.find((t) => t.revokedAt === null)!.id;
    const revoked = await h.call('DELETE', `/integrations/${connections.revoke!}/tokens/${tokenId}`, { token: tokens.cfo! });
    expect(revoked.status, 'the owner revokes it').toBe(204);

    const second = await h.call('POST', `/integrations/webhook/${webhooks.revoke!}`, { body: { eventId: 'rev-2', summary: 'After the revoke' } });
    expect(second.status, 'the next call is refused').toBe(409);
    expect(JSON.stringify(second.body), 'and it says the token was revoked').toContain('token_revoked');
    const after = await h.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary = 'After the revoke'`);
    expect(after.rows[0].n, 'nothing was written').toBe(0);

    // Stopping the whole connection is the same on the next call, with its own reason.
    const stopped = await h.call('POST', `/integrations/${connections.revoke!}/revoke`, { token: tokens.cfo!, body: {} });
    expect(stopped.status, 'the owner stops the connection').toBe(200);
    const third = await h.call('POST', `/integrations/webhook/${webhooks.revoke!}`, { body: { eventId: 'rev-3', summary: 'After the stop' } });
    expect(third.status, 'the call after the stop is refused').toBe(409);
    expect(JSON.stringify(third.body), 'and it says the connection was revoked').toContain('connection_revoked');
  }, 90_000);
});

describe('a limit that is reached', () => {
  it('refuses an oversized payload outright instead of storing part of it', async () => {
    const before = await h.pool.query(`SELECT count(*)::int AS n FROM integration_calls WHERE integration_id = $1`, [connections.limits!]);
    const huge = await h.call('POST', `/integrations/webhook/${webhooks.limits!}`, { body: { eventId: 'big-1', summary: 'x'.repeat(1_100_000) } });
    expect(huge.status, 'the body over the limit is refused').toBe(413);
    const after = await h.pool.query(`SELECT count(*)::int AS n FROM integration_calls WHERE integration_id = $1`, [connections.limits!]);
    expect(after.rows[0].n, 'no call row was written for it').toBe(before.rows[0].n);
    const made = await h.pool.query(`SELECT count(*)::int AS n FROM documents WHERE length(summary) > 1000`);
    expect(made.rows[0].n, 'nothing was stored, not even in part').toBe(0);
  }, 90_000);

  it('refuses an idempotency key too long to be told apart, instead of cutting it and calling the next event a duplicate', async () => {
    const shared = 'K'.repeat(200);
    const first = await h.call('POST', `/integrations/webhook/${webhooks.limits!}`, { body: { eventId: `${shared}-one`, summary: 'Long key one' } });
    const second = await h.call('POST', `/integrations/webhook/${webhooks.limits!}`, { body: { eventId: `${shared}-two`, summary: 'Long key two' } });
    expect(first.status, 'the first long key is refused too, and says why').toBe(422);
    expect(second.status, 'so is the second').toBe(422);
    const made = await h.pool.query(`SELECT count(*)::int AS n FROM documents WHERE summary IN ('Long key one','Long key two')`);
    expect(made.rows[0].n, 'neither event was turned into a paper').toBe(0);
  }, 90_000);

  it('refuses the request after the per-endpoint rate is used up', async () => {
    let refused = 0;
    let lastStatus = 0;
    for (let i = 0; i < 140; i += 1) {
      // Missing a required field: each of these is cheap, and the limiter counts it before the handler.
      const res = await h.call('POST', `/integrations/webhook/${webhooks.limits!}`, { body: { eventId: `rate-${i}` } });
      lastStatus = res.status;
      if (res.status === 429) {
        refused += 1;
        expect(JSON.stringify(res.body)).toContain('Rate limit');
        break;
      }
    }
    expect(refused, 'the limiter refuses instead of letting the burst through').toBeGreaterThan(0);
    expect(lastStatus, 'and the refusal is a 429, not a quiet drop').toBe(429);
  }, 120_000);
});
