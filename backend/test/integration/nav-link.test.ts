import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { startHarness, type Harness } from './harness.js';

/**
 * The link to a system of record: a paper goes out when it reaches the status a person chose, the code the
 * system answers with comes back onto the paper, the system's own documents are mirrored into the archive,
 * and nothing either side does can rewrite what an approver decided.
 *
 * The other side is a real HTTP server in this file, so every assertion is about what actually crossed the
 * wire: the address, the method, the credential, the body, and the answer the code was read from.
 */

let h: Harness;
const tokens: Record<string, string> = {};
let integrationId = '';
let sourceId = '';
/** The code the system gave the first paper, which the import then finds and links. */
let firstPaperCode = '';

const external: {
  posts: { url: string; body: Record<string, unknown>; authorization: string | undefined }[];
  updates: { url: string; method: string; body: Record<string, unknown> }[];
  reads: string[];
  documents: Record<string, unknown>[];
  /** The code the system answered for each record it was given, keyed by the paper's number. */
  answers: Record<string, string>;
  issued: number;
  refuseWrites: boolean;
} = { posts: [], updates: [], reads: [], documents: [], answers: {}, issued: 0, refuseWrites: false };

let server: Server;

function startExternalSystem(): Promise<string> {
  server = createServer((req, res) => {
    const url = req.url ?? '';
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8');
      const body = raw.length > 0 ? (JSON.parse(raw) as Record<string, unknown>) : {};
      if (req.method === 'GET' && url.startsWith('/Documents')) {
        external.reads.push(url);
        res.writeHead(200, { 'content-type': 'application/json' });
        // OData v3, which is what NAV 2015 speaks: the collection is under results, not value.
        res.end(JSON.stringify({ results: external.documents }));
        return;
      }
      if (req.method === 'POST' && url.startsWith('/Documents')) {
        external.posts.push({ url, body, authorization: req.headers.authorization });
        if (external.refuseWrites) {
          res.writeHead(500, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'The posting date is not open' } }));
          return;
        }
        external.issued += 1;
        const code = `NAV-${String(100000 + external.issued)}`;
        external.answers[String(body.Document_No)] = code;
        res.writeHead(201, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ No: code, Description: body.Description ?? '' }));
        return;
      }
      if (req.method === 'DELETE' && url.startsWith('/Documents')) {
        external.updates.push({ url, method: req.method, body });
        res.writeHead(204);
        res.end();
        return;
      }
      if ((req.method === 'PATCH' || req.method === 'MERGE') && url.startsWith('/Documents')) {
        external.updates.push({ url, method: req.method, body });
        res.writeHead(204);
        res.end();
        return;
      }
      res.writeHead(404, { 'content-type': 'application/json' });
      res.end('{}');
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${(server.address() as AddressInfo).port}`));
  });
}

beforeAll(async () => {
  h = await startHarness({ INTEGRATION_SECRET_KEY: 'test-integration-key-0123456789' });
  for (const key of ['cfo', 'gm', 'employee', 'deptmanager']) tokens[key] = await h.login(key);
  const serviceUrl = await startExternalSystem();

  // The document type declares a reference field: written by the system of record, never by the person.
  const types = await h.call('GET', '/admin/document-types', { token: tokens.cfo! });
  const pr = types.body.items.find((t: { code: string }) => t.code === 'PR');
  const saved = await h.call('PUT', `/admin/document-types/${pr.id}`, {
    token: tokens.cfo!,
    body: {
      nameEn: pr.nameEn,
      nameAr: pr.nameAr,
      creatorRoles: pr.creatorRoles,
      amountRequired: pr.formSchema.amountRequired,
      minAttachments: pr.minAttachments,
      enabled: pr.enabled,
      requiresSignature: pr.requiresSignature,
      allowSelfPayment: pr.allowSelfPayment,
      fields: [
        ...pr.formSchema.fields.map((f: Record<string, unknown>) => ({
          key: f.key,
          type: f.type,
          required: f.required,
          labelKey: f.labelKey,
          ...(f.options ? { options: f.options } : {}),
          ...(f.maxLength ? { maxLength: f.maxLength } : {}),
        })),
        { key: 'navCode', type: 'text', required: false, labelKey: 'custom.navCode', labelEn: 'NAV code', labelAr: 'كود ناف', reference: true },
      ],
      terminalState: pr.terminalState,
      steps: pr.steps.map((s: Record<string, unknown>) => ({ roleCode: s.roleCode, resolver: s.resolver, actionKind: s.actionKind, returnTo: s.returnTo, requiresSignature: s.requiresSignature })),
      statuses: pr.statuses.map((s: Record<string, unknown>) => ({ code: s.code, nameEn: s.nameEn, nameAr: s.nameAr })),
    },
  });
  expect(saved.status).toBe(200);

  const created = await h.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'NAV', nameEn: 'NAV', nameAr: 'ناف', enabled: true } });
  expect(created.status).toBe(201);
  integrationId = created.body.id as string;

  const source = await h.call('POST', `/integrations/${integrationId}/sources`, {
    token: tokens.cfo!,
    body: { kind: 'odata', name: 'NAV 2015', serviceUrl, entitySet: 'Documents', keyField: 'No', top: 10, headers: {}, secret: 'nav-service-token' },
  });
  expect(source.status).toBe(201);
  sourceId = source.body.id as string;
}, 180_000);

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await h?.stop();
});

/** A purchase requisition, submitted, so it is sitting at the first stage of its cycle. */
async function paperAtFirstStage(summary: string): Promise<{ id: string; number: string }> {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'PR', siteId: h.sites.F1, summary, payload: { description: 'Spare parts for line 2', requiredBy: '2026-12-31' } },
  });
  expect(created.status).toBe(201);
  const id = created.body.id as string;
  const detail = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
  const submitted = await h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: detail.body.version } });
  expect(submitted.status).toBe(204);
  const after = await h.call('GET', `/documents/${id}`, { token: tokens.employee! });
  expect(after.body.status).toBe('IN_REVIEW');
  expect(after.body.currentStep).toBe(1);
  return { id, number: after.body.number as string };
}

describe('a reference field', () => {
  it('is declared on the type, kept out of the form, and a paper with no code says so', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'No code yet', payload: { description: 'Nothing posted', requiredBy: '2026-12-31' } },
    });
    expect(created.status).toBe(201);
    const detail = await h.call('GET', `/documents/${created.body.id}`, { token: tokens.employee! });
    expect(detail.status).toBe(200);
    const field = detail.body.fields.find((f: { key: string }) => f.key === 'navCode');
    expect(field.reference).toBe(true);
    // The reference field is not part of what the person fills, so it is not a payload key.
    const refused = await h.call('PATCH', `/documents/${created.body.id}`, {
      token: tokens.employee!,
      body: { version: detail.body.version, summary: 'No code yet', payload: { description: 'Nothing posted', requiredBy: '2026-12-31', navCode: 'typed-by-hand' } },
    });
    expect(refused.status).toBe(422);
    const shown = detail.body.references.find((r: { fieldKey: string }) => r.fieldKey === 'navCode');
    expect(shown.value).toBeNull();
    expect(shown.writtenAt).toBeNull();
    expect(detail.body.systemEvents).toEqual([]);
  });
});

describe('a push on a rule', () => {
  it('is refused when it names a field that is not a reference field, or a status the type does not have', async () => {
    const base = { targetKind: 'push_document', typeCode: 'PR', sourceId, targetEntitySet: 'Documents', codeResponseField: 'No', fieldMap: { 'document.number': 'Document_No' } };
    const notReference = await h.call('POST', `/integrations/${integrationId}/mappings`, {
      token: tokens.cfo!,
      body: { ...base, triggerStatusCode: 'STAGE_1', referenceField: 'description' },
    });
    expect(notReference.status).toBe(422);
    expect(notReference.body.error.fields?.referenceField).toBe('not_reference');

    const noStatus = await h.call('POST', `/integrations/${integrationId}/mappings`, {
      token: tokens.cfo!,
      body: { ...base, triggerStatusCode: 'STAGE_9', referenceField: 'navCode' },
    });
    expect(noStatus.status).toBe(422);
    expect(noStatus.body.error.fields?.triggerStatusCode).toBe('unknown');
  });

  it('sends the paper when it reaches the status the person chose, and writes the answer back', async () => {
    const rule = await h.call('POST', `/integrations/${integrationId}/mappings`, {
      token: tokens.cfo!,
      body: {
        targetKind: 'push_document',
        typeCode: 'PR',
        triggerStatusCode: 'STAGE_1',
        referenceField: 'navCode',
        sourceId,
        targetEntitySet: 'Documents',
        codeResponseField: 'No',
        updateMethod: 'MERGE',
        fieldMap: { 'document.number': 'Document_No', 'document.summary': 'Description', 'payload.description': 'Comment' },
      },
    });
    expect(rule.status).toBe(201);

    const paper = await paperAtFirstStage('Push me to NAV');
    const before = await h.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });

    const run = await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(run.status).toBe(200);
    expect(run.body.sent).toBeGreaterThan(0);
    expect(run.body.codes).toBeGreaterThan(0);

    const sent = external.posts.find((p) => p.body.Document_No === paper.number);
    expect(sent).toBeTruthy();
    expect(sent!.url).toBe(`/Documents`);
    expect(sent!.authorization).toBe('Bearer nav-service-token');
    expect(sent!.body.Description).toBe('Push me to NAV');
    expect(sent!.body.Comment).toBe('Spare parts for line 2');

    const after = await h.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    const code = after.body.references.find((r: { fieldKey: string }) => r.fieldKey === 'navCode');
    firstPaperCode = external.answers[paper.number]!;
    expect(code.value).toBe(firstPaperCode);
    expect(code.writtenAt).toBeTruthy();
    expect(code.connection.code).toBe('NAV');

    // A system update, visibly not a decision.
    expect(after.body.systemEvents.length).toBe(1);
    expect(after.body.systemEvents[0].kind).toBe('reference_written');
    expect(after.body.systemEvents[0].value).toBe(external.answers[paper.number]);
    expect(after.body.steps.length).toBe(before.body.steps.length);
    expect(after.body.handover.length).toBe(before.body.handover.length);

    // And it never changed what the approver saw.
    expect(after.body.payload).toEqual(before.body.payload);
    expect(after.body.version).toBe(before.body.version);
    expect(after.body.revision).toBe(before.body.revision);
    expect(after.body.summary).toBe(before.body.summary);

    // One push for one paper, revision, status and rule: a second sweep sends nothing again.
    const again = await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(again.body.sent).toBe(0);
    const pushes = await h.pool.query(`SELECT count(*)::int AS n FROM integration_calls WHERE event = 'paper.push' AND document_id = $1`, [paper.id]);
    expect(pushes.rows[0].n).toBe(1);
  });

  it('updates the record it already created when the paper moves on, rather than posting it twice', async () => {
    const second = await h.call('POST', `/integrations/${integrationId}/mappings`, {
      token: tokens.cfo!,
      body: {
        targetKind: 'push_document',
        typeCode: 'PR',
        triggerStatusCode: 'STAGE_2',
        referenceField: 'navCode',
        sourceId,
        targetEntitySet: 'Documents',
        codeResponseField: 'No',
        updateMethod: 'MERGE',
        fieldMap: { 'document.number': 'Document_No', 'document.summary': 'Description' },
      },
    });
    expect(second.status).toBe(201);

    const paper = await paperAtFirstStage('Moves to the second stage');
    await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    const code = external.answers[paper.number]!;
    expect(code).toBeTruthy();
    const posted = external.posts.filter((p) => p.body.Document_No === paper.number).length;
    expect(posted).toBe(1);

    // The department manager approves the first stage, so the paper reaches the second one.
    const detail = await h.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    const approved = await h.call('POST', `/documents/${paper.id}/approve`, { token: tokens.deptmanager!, body: { version: detail.body.version } });
    expect(approved.status).toBe(204);
    const moved = await h.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    expect(moved.body.currentStep).toBe(2);

    const run = await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(run.body.sent).toBeGreaterThan(0);
    const update = external.updates.find((u) => u.url.includes(code));
    expect(update).toBeTruthy();
    expect(update!.method).toBe('MERGE');
    expect(update!.body.Document_No).toBe(paper.number);
    // One record in the system of record, not two.
    expect(external.posts.filter((p) => p.body.Document_No === paper.number).length).toBe(1);
  });

  it('retries a failed push, keeps it as a dead letter with the reason, and replays it', async () => {
    external.refuseWrites = true;
    const paper = await paperAtFirstStage('The posting date is closed');
    const run = await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(run.body.failed).toBeGreaterThan(0);

    const failed = await h.pool.query(`SELECT id, state, attempt, error FROM integration_calls WHERE event = 'paper.push' AND document_id = $1`, [paper.id]);
    expect(failed.rows[0].state).toBe('failed');
    expect(failed.rows[0].attempt).toBe(2);
    expect(String(failed.rows[0].error)).toContain('HTTP 500');
    expect(String(failed.rows[0].error)).toContain('posting date is not open');

    // The last attempt gives up, and the reason stays with the call.
    await h.pool.query(`UPDATE integration_calls SET attempt = 5, next_attempt_at = now() WHERE id = $1`, [failed.rows[0].id]);
    const last = await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(last.body.dead).toBeGreaterThan(0);
    const dead = await h.pool.query('SELECT state, error, request FROM integration_calls WHERE id = $1', [failed.rows[0].id]);
    expect(dead.rows[0].state).toBe('dead');
    expect(String(dead.rows[0].error)).toContain('HTTP 500');
    expect(dead.rows[0].request.documentId).toBe(paper.id);

    // Nothing was written onto the paper by a push that failed.
    const beforeReplay = await h.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    expect(beforeReplay.body.references[0].value).toBeNull();

    external.refuseWrites = false;
    const replayed = await h.call('POST', `/integrations/calls/${failed.rows[0].id}/replay`, { token: tokens.cfo! });
    expect(replayed.status).toBe(204);
    const after = await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(after.body.sent).toBeGreaterThan(0);
    const delivered = await h.pool.query('SELECT state, error FROM integration_calls WHERE id = $1', [failed.rows[0].id]);
    expect(delivered.rows[0].state).toBe('delivered');
    const detail = await h.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    expect(detail.body.references[0].value).toBe(external.answers[paper.number]);
  });
});

describe('a code the system sends', () => {
  it('is written once and recorded once, however many times it arrives', async () => {
    const paper = await paperAtFirstStage('The code arrives from NAV');
    const mapping = await h.call('POST', `/integrations/${integrationId}/mappings`, {
      token: tokens.cfo!,
      body: {
        // An inbound code uses the mapping that already exists for writing fields: a reference field among
        // them lands beside the paper, not in it.
        targetKind: 'update_fields',
        createdByUserId: h.ids.employee,
        idempotencyField: 'eventId',
        fieldMap: { code: 'fields.navCode', number: 'documentId' },
      },
    });
    expect(mapping.status).toBe(201);
    const issued = await h.call('POST', `/integrations/${integrationId}/tokens`, { token: tokens.cfo!, body: { label: 'NAV inbound' } });
    const token = issued.body.token as string;

    const first = await h.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-code-1', code: 'NAV-000999', number: paper.id } });
    expect(first.status).toBe(202);
    const second = await h.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-code-1', code: 'NAV-000999', number: paper.id } });
    expect(second.body.status).toBe('duplicate');

    // The same code under a new event id is still one value and one record of it.
    const third = await h.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-code-2', code: 'NAV-000999', number: paper.id } });
    expect(third.status).toBe(202);

    const values = await h.pool.query('SELECT value FROM document_reference_values WHERE document_id = $1', [paper.id]);
    expect(values.rowCount).toBe(1);
    expect(values.rows[0].value).toBe('NAV-000999');
    const events = await h.pool.query(`SELECT count(*)::int AS n FROM document_system_events WHERE document_id = $1 AND kind = 'reference_written'`, [paper.id]);
    expect(events.rows[0].n).toBe(1);

    // A different code for a field that already carries one is refused, not silently swapped.
    const different = await h.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-code-3', code: 'NAV-001000', number: paper.id } });
    expect(different.status).toBe(409);
    const kept = await h.pool.query('SELECT value FROM document_reference_values WHERE document_id = $1', [paper.id]);
    expect(kept.rows[0].value).toBe('NAV-000999');
  });
});

describe('a connection that has been handed to someone else', () => {
  it('refuses every write the old owner makes, on the server, and lets the new owner make them', async () => {
    const created = await h.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'HANDOVER', nameEn: 'Handed over', nameAr: 'مُسلَّم', enabled: true } });
    expect(created.status).toBe(201);
    console.log('CREATED', JSON.stringify(created.body).slice(0, 300));
    const id = (created.body.id ?? created.body.integration?.id) as string;
    const endpoint = { direction: 'outbound', url: 'https://nav.example.invalid/hook', method: 'POST', headers: {}, timeoutMs: 1000 };

    // While it is still the CFO's, the CFO may change it.
    expect((await h.call('POST', `/integrations/${id}/endpoints`, { token: tokens.cfo!, body: endpoint })).status).toBe(201);
    const token = await h.call('POST', `/integrations/${id}/tokens`, { token: tokens.cfo!, body: { label: 'before' } });
    expect(token.status).toBe(201);
    // A dead letter is the case a replay is for: if the refused replay went through, this would be pending.
    const dead = await h.pool.query(
      `INSERT INTO integration_calls (integration_id, direction, event, state, error, attempt)
       VALUES ($1, 'outbound', 'stage.approved', 'dead', 'gave up', 1) RETURNING id`,
      [id],
    );
    const callId = dead.rows[0].id as string;

    // The installation hands it to the GM. From here the CFO's page is stale, so every write is checked
    // against the owner the database holds now, not the one the page was drawn with.
    await h.pool.query('UPDATE integrations SET owner_user_id = $2 WHERE id = $1', [id, h.ids.gm]);

    const refused: [string, { status: number; body: { error?: { code?: string; message?: string } } }][] = [];
    refused.push(['endpoint', await h.call('POST', `/integrations/${id}/endpoints`, { token: tokens.cfo!, body: endpoint })]);
    refused.push(['token', await h.call('POST', `/integrations/${id}/tokens`, { token: tokens.cfo!, body: { label: 'after' } })]);
    const tokenRow = await h.pool.query('SELECT id FROM integration_tokens WHERE integration_id = $1 LIMIT 1', [id]);
    refused.push(['revoke token', await h.call('DELETE', `/integrations/${id}/tokens/${tokenRow.rows[0].id as string}`, { token: tokens.cfo! })]);
    refused.push(['rename', await h.call('PATCH', `/integrations/${id}`, { token: tokens.cfo!, body: { nameEn: 'Mine again' } })]);
    refused.push(['source', await h.call('POST', `/integrations/${id}/sources`, { token: tokens.cfo!, body: { kind: 'odata', name: 'mine', serviceUrl: 'https://nav.example.invalid', entitySet: 'Documents', keyField: 'No', top: 5, headers: {} } })]);
    refused.push(['mapping', await h.call('POST', `/integrations/${id}/mappings`, { token: tokens.cfo!, body: { targetKind: 'change_status', statusCode: 'APPROVED' } })]);
    refused.push(['replay', await h.call('POST', `/integrations/calls/${callId}/replay`, { token: tokens.cfo! })]);

    for (const [what, res] of refused) {
      expect(`${what}: ${res.status}`).toBe(`${what}: 403`);
      expect(res.body.error?.code).toBe('forbidden');
    }

    // Nothing the refused writes tried to do landed.
    const after = await h.call('GET', `/integrations/${id}`, { token: tokens.gm! });
    expect(after.body.owner.id ?? after.body.ownerUserId).toBe(h.ids.gm);
    expect(after.body.nameEn).toBe('Handed over');
    expect(after.body.enabled).toBe(true);
    expect(after.body.tokens.length).toBe(1);
    const callState = await h.pool.query('SELECT state FROM integration_calls WHERE id = $1', [callId]);
    expect(callState.rows[0].state).toBe('dead');

    // The new owner may change it, and may not read the secret the old owner stored.
    expect((await h.call('POST', `/integrations/${id}/endpoints`, { token: tokens.gm!, body: { ...endpoint, url: 'https://nav.example.invalid/gm' } })).status).toBe(201);
    const gmView = await h.call('GET', `/integrations/${id}`, { token: tokens.gm! });
    // 084 says an administrator may still stop a connection; changing it is the owner's alone.
    expect(gmView.body.canManage ?? gmView.body.mine).toBe(true);
    expect(JSON.stringify(gmView.body)).not.toContain('super-secret-value');
  });
});

describe('the Navision modules mirror', () => {
  it('lists only permitted modules and controls records through the owner sign-in', async () => {
    external.documents = [{ No: 'NAV-100001', Description: 'Module record', Document_Type: 'Invoice' }];
    const modules = await h.call('GET', '/navision/modules', { token: tokens.cfo! });
    expect(modules.status).toBe(200);
    const mine = modules.body.items.find((m: { sourceId: string }) => m.sourceId === sourceId);
    expect(mine).toBeTruthy();
    expect(mine.writable).toBe(true);
    expect(mine.entitySet).toBe('Documents');

    const records = await h.call('GET', `/navision/modules/${integrationId}/${sourceId}/records`, { token: tokens.cfo! });
    expect(records.status).toBe(200);
    expect(records.body.writable).toBe(true);
    expect(records.body.items[0].key).toBe('NAV-100001');
    expect(records.body.items[0].fields.Description).toBe('Module record');

    const created = await h.call('POST', `/navision/modules/${integrationId}/${sourceId}/records`, {
      token: tokens.cfo!,
      body: { action: 'create', values: { Description: 'Created in Flow' } },
    });
    expect(created.status).toBe(200);
    expect(created.body.ok).toBe(true);

    const updated = await h.call('POST', `/navision/modules/${integrationId}/${sourceId}/records`, {
      token: tokens.cfo!,
      body: { action: 'update', key: 'NAV-100001', values: { Description: 'Changed in Flow' } },
    });
    expect(updated.status).toBe(200);
    expect(external.updates.some((u) => u.method === 'PATCH' && u.body.Description === 'Changed in Flow')).toBe(true);

    const deleted = await h.call('POST', `/navision/modules/${integrationId}/${sourceId}/records`, {
      token: tokens.cfo!,
      body: { action: 'delete', key: 'NAV-100001' },
    });
    expect(deleted.status).toBe(200);
    expect(external.updates.some((u) => u.method === 'DELETE')).toBe(true);

    // Someone the link was never shared with sees no module and cannot write through it.
    const theirs = await h.call('GET', '/navision/modules', { token: tokens.employee! });
    expect(theirs.body.items.find((m: { sourceId: string }) => m.sourceId === sourceId)).toBeUndefined();
    const refused = await h.call('POST', `/navision/modules/${integrationId}/${sourceId}/records`, {
      token: tokens.employee!,
      body: { action: 'create', values: { Description: 'Not mine' } },
    });
    expect([403, 404]).toContain(refused.status);
  });
});

describe('a connection that belongs to one person', () => {
  it('refuses another administrator its settings, and keeps the papers and the archive when it is revoked', async () => {
    const refused = await h.call('POST', `/integrations/${integrationId}/sources`, {
      token: tokens.gm!,
      body: { kind: 'odata', name: 'GM source', serviceUrl: 'https://nav.example.invalid', entitySet: 'Documents', keyField: 'No', top: 5, headers: {} },
    });
    expect(refused.status).toBe(403);
    const list = await h.call('GET', '/integrations', { token: tokens.gm! });
    const row = list.body.items.find((i: { id: string }) => i.id === integrationId);
    expect(row.owner.name).toBe('Chadi CFO');
    expect(row.mine).toBe(false);

    const codeBefore = await h.pool.query('SELECT count(*)::int AS n FROM document_reference_values WHERE integration_id = $1', [integrationId]);
    expect(codeBefore.rows[0].n).toBeGreaterThan(0);

    const revoked = await h.call('POST', `/integrations/${integrationId}/revoke`, { token: tokens.cfo! });
    expect(revoked.status).toBeLessThan(300);

    // Every paper keeps its code, and every archive record stays.
    const codes = await h.pool.query(`SELECT count(*)::int AS n FROM document_reference_values WHERE integration_id = $1`, [integrationId]);
    expect(codes.rows[0].n).toBe(codeBefore.rows[0].n);
    const papers = await h.pool.query('SELECT count(*)::int AS n FROM documents');
    expect(papers.rows[0].n).toBeGreaterThan(0);

    // The connection itself stops: nothing is pushed, and its tokens no longer open the door.
    const run = await h.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(run.body.queuedForPush).toBe(0);
    const token = (await h.pool.query('SELECT revoked_at FROM integration_tokens WHERE integration_id = $1', [integrationId])).rows;
    expect(token.every((t: { revoked_at: Date | null }) => t.revoked_at !== null)).toBe(true);
    const closed = await h.call('POST', '/integrations/webhook/flow_thisTokenWasRevokedWithTheConnection', { body: { eventId: 'x' } });
    expect(closed.status).toBeGreaterThanOrEqual(400);
  });
});
