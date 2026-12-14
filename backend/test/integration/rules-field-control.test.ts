import { createServer } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { htmlToPdf } from '../../src/infrastructure/pdf/voucher-pdf.js';
import { CHROME_PATH, startHarness, type Harness } from './harness.js';

/**
 * Field-level control, proven on every path a paper is read and every path a field is written.
 *
 * Read: a field a rule hides is absent from the response, the list row, the print sheet, the PDF and
 * the automation body, not blanked, and the key is named in the left-out list an automation run uses,
 * so a shorter paper says what it left out. A person who cannot see the paper gets 404, never 403.
 * Write: a field a rule forbids cannot be set by a draft, an edit, a submit or an inbound integration
 * payload, and the refusal names the field and the rule.
 */
let h: Harness;
let cfo = '';
let employee = '';
let otherFactory = '';

const SECRET = 'Budget line 42';
// PDF rendering runs Chromium with its sandbox on, which some hosts cannot start. The suite probes it
// once, the same way the PDF suite does, so the rendering half skips where it cannot run.
let pdfUnavailable: string | null = null;

beforeAll(async () => {
  h = await startHarness();
  cfo = await h.login('cfo');
  employee = await h.login('employee');
  // A person in the other factory: the paper is not theirs to see at all.
  otherFactory = await h.login('employee2');
  try {
    await htmlToPdf('<p>sandbox probe</p>', CHROME_PATH);
  } catch {
    pdfUnavailable = `Chromium ("${CHROME_PATH}") cannot start with its sandbox in this environment.`;
    console.warn(`[rules-field-control] PDF half skipped: ${pdfUnavailable}`);
  }
  if (pdfUnavailable && process.env.CI === 'true') throw new Error(`PDF export tests cannot run in CI: ${pdfUnavailable}`);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

const draft = async (payload: Record<string, unknown> = { description: 'Stationery', requiredBy: '2026-12-31', justification: SECRET }, amount = '600.00') => {
  const made = await h.call('POST', '/documents', {
    token: employee,
    body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Field control', amount, currency: 'EGP', payload },
  });
  expect(made.status, JSON.stringify(made.body)).toBe(201);
  return made.body as { id: string; version: number };
};

/** Writes a rule and hands back its code and a function that removes it again. */
async function rule(body: Record<string, unknown>): Promise<{ code: string; drop: () => Promise<void> }> {
  const made = await h.call('POST', '/rules', { token: cfo, body });
  expect(made.status, JSON.stringify(made.body)).toBe(201);
  const id = made.body.id as string;
  return { code: made.body.code as string, drop: async () => { await h.call('DELETE', `/rules/${id}`, { token: cfo }); } };
}

const denyViewField = (name: string, condition?: Record<string, unknown>) =>
  rule({ subject: { kind: 'everyone' }, action: 'documents.viewField', resource: { kind: 'field', name }, ...(condition ? { condition } : {}), effect: 'deny', note: `hide ${name}` });

const denyEditField = (name: string) =>
  rule({ subject: { kind: 'everyone' }, action: 'documents.editField', resource: { kind: 'field', name }, effect: 'deny', note: `no writing ${name}` });

describe('a field rule on what a person reads', () => {
  it('takes the key out of the detail and names it in the left-out list, rather than blanking it', async () => {
    const paper = await draft();
    const open = await h.call('GET', `/documents/${paper.id}`, { token: employee });
    expect(open.body.payload.justification).toBe(SECRET);
    expect(open.body.fieldsLeftOut).toEqual([]);

    const hide = await denyViewField('justification');
    try {
      const detail = await h.call('GET', `/documents/${paper.id}`, { token: employee });
      expect(detail.status).toBe(200);
      expect(detail.body.payload.justification).toBeUndefined();
      expect(Object.keys(detail.body.payload)).not.toContain('justification');
      expect(detail.body.fields.map((f: { key: string }) => f.key)).not.toContain('justification');
      // The value is not in the response at all: not the key with an empty string, and not the text.
      expect(JSON.stringify(detail.body)).not.toContain(SECRET);
      // The paper says what it left out, by name, in the same list an automation run records.
      expect(detail.body.fieldsLeftOut).toEqual(['justification']);
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('takes the amount out of the detail and the list row, and names it in both', async () => {
    const paper = await draft();
    const hide = await rule({ subject: { kind: 'everyone' }, action: 'documents.viewAmount', resource: { kind: 'global' }, effect: 'deny', note: 'no amounts' });
    try {
      const detail = await h.call('GET', `/documents/${paper.id}`, { token: employee });
      expect(detail.body.amount).toBeUndefined();
      expect(detail.body.fieldsLeftOut).toContain('amount');

      const list = await h.call('GET', '/documents', { token: employee });
      const row = list.body.items.find((x: { id: string }) => x.id === paper.id);
      expect(row).toBeTruthy();
      expect(row.amount).toBeUndefined();
      expect(row.fieldsLeftOut).toContain('amount');
      // A row of a paper the reader may not see the amount of does not read as a paper without one.
      expect(row.currency).toBe('EGP');
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('reads a condition on the paper itself, so a rule about the amount decides the field', async () => {
    const big = await draft(undefined, '600.00');
    const small = await draft(undefined, '50.00');
    const hide = await denyViewField('justification', { fact: 'paper.amount', op: 'gt', value: 500 });
    try {
      const above = await h.call('GET', `/documents/${big.id}`, { token: employee });
      expect(above.body.payload.justification).toBeUndefined();
      expect(above.body.fieldsLeftOut).toContain('justification');
      const below = await h.call('GET', `/documents/${small.id}`, { token: employee });
      expect(below.body.payload.justification).toBe(SECRET);
      expect(below.body.fieldsLeftOut).toEqual([]);
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('carries the rule into the print sheet and into the data the PDF is drawn from', async () => {
    const paper = await draft();
    const hide = await denyViewField('justification');
    try {
      const sheet = await h.call('GET', `/documents/${paper.id}/print-sheet`, { token: employee });
      expect(sheet.status, JSON.stringify(sheet.body)).toBe(200);
      const printed = sheet.body.detail ?? sheet.body;
      expect(printed.payload.justification).toBeUndefined();
      expect(printed.fieldsLeftOut).toEqual(['justification']);
      expect(JSON.stringify(sheet.body)).not.toContain(SECRET);

      // The PDF is rendered from exactly this data, so the sheet that leaves the building carries the
      // same absence; the route itself still answers the account that may open the paper.
      const principal = await h.services.users.loadPrincipal(h.pool, h.ids['employee']!);
      const voucher = await h.services.documentReads.voucher(principal!, paper.id);
      expect((voucher.detail as { payload: Record<string, unknown> }).payload.justification).toBeUndefined();
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('renders the PDF for the account that may open the paper, from that same filtered data', async (ctx) => {
    if (pdfUnavailable) ctx.skip(pdfUnavailable);
    const paper = await draft();
    const hide = await denyViewField('justification');
    try {
      const pdf = await h.call('GET', `/documents/${paper.id}/pdf`, { token: employee, raw: true });
      expect(pdf.status).toBe(200);
      expect(Buffer.from(pdf.body as Buffer).subarray(0, 5).toString()).toBe('%PDF-');
    } finally {
      await hide.drop();
    }
  }, 60_000);

  it('answers 404, not 403, to a person the paper is out of reach for, on every path', async () => {
    const paper = await draft();
    const detail = await h.call('GET', `/documents/${paper.id}`, { token: otherFactory });
    expect(detail.status).toBe(404);
    const sheet = await h.call('GET', `/documents/${paper.id}/print-sheet`, { token: otherFactory });
    expect(sheet.status).toBe(404);
    const pdf = await h.call('GET', `/documents/${paper.id}/pdf`, { token: otherFactory });
    expect(pdf.status).toBe(404);
    const messages = await h.call('GET', `/documents/${paper.id}/messages`, { token: otherFactory });
    expect(messages.status).toBe(404);
    const posted = await h.call('POST', `/documents/${paper.id}/messages`, { token: otherFactory, body: { body: 'hello' } });
    expect(posted.status).toBe(404);
    // A 403 would confirm the paper exists for any id someone tries; none of these answers do.
    for (const answer of [detail, sheet, pdf, messages, posted]) expect(JSON.stringify(answer.body)).not.toContain(paper.id);
  }, 60_000);

  it('leaves the chat and the timeline with no field values to read', async () => {
    const paper = await draft();
    const hide = await denyViewField('justification');
    try {
      const posted = await h.call('POST', `/documents/${paper.id}/messages`, { token: employee, body: { body: 'Checking the line' } });
      expect(posted.status).toBe(201);
      const messages = await h.call('GET', `/documents/${paper.id}/messages`, { token: employee });
      expect(JSON.stringify(messages.body)).not.toContain(SECRET);
      const detail = await h.call('GET', `/documents/${paper.id}`, { token: employee });
      expect(JSON.stringify(detail.body.handover)).not.toContain(SECRET);
      expect(JSON.stringify(detail.body.steps)).not.toContain(SECRET);
    } finally {
      await hide.drop();
    }
  }, 60_000);
});

describe('a direct message about a paper out of reach', () => {
  it('answers 404 in both directions, and the answer does not echo the paper', async () => {
    const mine = await draft();
    const theirs = await h.call('POST', '/documents', {
      token: otherFactory,
      body: { typeCode: 'PR', siteId: h.sites.F2, summary: 'Their paper', payload: { description: 'Theirs', requiredBy: '2026-12-31' } },
    });
    expect(theirs.status, JSON.stringify(theirs.body)).toBe(201);
    const theirPaperId = theirs.body.id as string;

    // Cross-factory messaging is its own question about the two people. Grant it, so the only thing
    // left to refuse is the paper, which is the case that used to answer 403 and confirm it existed.
    const cross = await rule({
      subject: { kind: 'person', userId: h.ids['employee2'] },
      action: 'communication.dmCrossSite',
      resource: { kind: 'global' },
      effect: 'allow',
      note: 'proof: messaging across factories',
    });
    const crossBack = await rule({
      subject: { kind: 'person', userId: h.ids['employee'] },
      action: 'communication.dmCrossSite',
      resource: { kind: 'global' },
      effect: 'allow',
      note: 'proof: messaging across factories',
    });
    try {
      const fromMine = await h.call('POST', '/dm/conversations', { token: otherFactory, body: { userId: h.ids['employee'], documentId: mine.id } });
      expect(fromMine.status, JSON.stringify(fromMine.body)).toBe(404);
      expect(JSON.stringify(fromMine.body)).not.toContain(mine.id);
      const fromTheirs = await h.call('POST', '/dm/conversations', { token: employee, body: { userId: h.ids['employee2'], documentId: theirPaperId } });
      expect(fromTheirs.status, JSON.stringify(fromTheirs.body)).toBe(404);
      expect(JSON.stringify(fromTheirs.body)).not.toContain(theirPaperId);
      // Nothing was created either: a refused open leaves no conversation behind.
      const created = await h.pool.query('SELECT count(*)::int AS n FROM dm_conversations WHERE document_id = ANY($1::uuid[])', [[mine.id, theirPaperId]]);
      expect(created.rows[0].n).toBe(0);
    } finally {
      await cross.drop();
      await crossBack.drop();
    }
  }, 60_000);
});

describe('a field rule on what a person writes', () => {
  it('refuses a draft that sets the field, names the field and the rule, and writes nothing', async () => {
    const before = await h.pool.query('SELECT count(*)::int AS n FROM documents');
    const deny = await denyEditField('justification');
    try {
      const made = await h.call('POST', '/documents', {
        token: employee,
        body: { typeCode: 'PR', siteId: h.sites.F1, summary: 'Forbidden field', payload: { description: 'Stationery', requiredBy: '2026-12-31', justification: SECRET } },
      });
      expect(made.status).toBe(403);
      expect(made.body.error.message).toContain("'justification'");
      expect(made.body.error.rule).toBe(deny.code);
      const after = await h.pool.query('SELECT count(*)::int AS n FROM documents');
      expect(after.rows[0].n).toBe(before.rows[0].n);
    } finally {
      await deny.drop();
    }
  }, 60_000);

  it('refuses an edit that changes the field, names it, and leaves the value as it was', async () => {
    const paper = await draft();
    const deny = await denyEditField('justification');
    try {
      const edit = await h.call('PATCH', `/documents/${paper.id}`, {
        token: employee,
        body: { version: paper.version, summary: 'Field control', payload: { description: 'Stationery', requiredBy: '2026-12-31', justification: 'rewritten' } },
      });
      expect(edit.status).toBe(403);
      expect(edit.body.error.message).toContain("'justification'");
      expect(edit.body.error.rule).toBe(deny.code);
      const stored = await h.pool.query('SELECT payload, version FROM documents WHERE id = $1', [paper.id]);
      expect(stored.rows[0].payload.justification).toBe(SECRET);
      expect(stored.rows[0].version).toBe(paper.version);

      // An edit that does not touch the forbidden field still goes through: the rule is about the write.
      const other = await h.call('PATCH', `/documents/${paper.id}`, {
        token: employee,
        body: { version: paper.version, summary: 'Field control, renamed', payload: { description: 'Stationery', requiredBy: '2026-12-31', justification: SECRET } },
      });
      expect(other.status, JSON.stringify(other.body)).toBe(204);
    } finally {
      await deny.drop();
    }
  }, 60_000);

  it('refuses a submit that would carry the field forward, and the paper stays a draft', async () => {
    const paper = await draft();
    const deny = await denyEditField('justification');
    try {
      const sent = await h.call('POST', `/documents/${paper.id}/submit`, { token: employee, body: { version: paper.version } });
      expect(sent.status).toBe(403);
      expect(sent.body.error.message).toContain("'justification'");
      expect(sent.body.error.rule).toBe(deny.code);
      const stored = await h.pool.query('SELECT status, number FROM documents WHERE id = $1', [paper.id]);
      expect(stored.rows[0].status).toBe('DRAFT');
      expect(stored.rows[0].number).toBeNull();
    } finally {
      await deny.drop();
    }
  }, 60_000);

  it('refuses an inbound integration payload that sets the field, and leaves the payload alone', async () => {
    const integration = await h.call('POST', '/integrations', { token: cfo, body: { code: 'NAVFIELD', nameEn: 'NAV fields', nameAr: 'حقول', enabled: true } });
    expect(integration.status, JSON.stringify(integration.body)).toBe(201);
    const integrationId = integration.body.id as string;
    const token = (await h.call('POST', `/integrations/${integrationId}/tokens`, { token: cfo, body: { label: 'fields' } })).body.token as string;
    const mapping = await h.call('POST', `/integrations/${integrationId}/mappings`, {
      token: cfo,
      body: {
        targetKind: 'update_fields',
        typeCode: 'PR',
        siteId: h.sites.F1,
        createdByUserId: h.ids['employee'],
        idempotencyField: 'eventId',
        requiredFields: [],
        fieldMap: { documentId: 'documentId', fields: 'fields' },
      },
    });
    expect(mapping.status, JSON.stringify(mapping.body)).toBe(201);

    const paper = await draft();
    const deny = await denyEditField('justification');
    try {
      const attempt = await h.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'fc-1', documentId: paper.id, fields: { justification: 'from NAV' } } });
      expect(attempt.status).toBe(403);
      expect(attempt.body.error.message).toContain("'justification'");
      expect(attempt.body.error.rule).toBe(deny.code);
      const stored = await h.pool.query('SELECT payload FROM documents WHERE id = $1', [paper.id]);
      expect(stored.rows[0].payload.justification).toBe(SECRET);
    } finally {
      await deny.drop();
    }
  }, 60_000);
});

describe('a field rule and the automation body', () => {
  it('names a hidden field in the left-out list the run page reads', async () => {
    const endpoint = await receiver();
    try {
      const created = await h.call('POST', '/automation/workflows', {
        token: cfo,
        body: { nameEn: 'Send the line', nameAr: 'أرسل البند', ownerUserId: h.ids['cfo'], actingUserId: h.ids['cfo'] },
      });
      expect(created.status, JSON.stringify(created.body)).toBe(201);
      const workflowId = created.body.id as string;
      const saved = await h.call('PUT', `/automation/workflows/${workflowId}/definition`, {
        token: cfo,
        body: {
          definition: {
            version: 1,
            nodes: [
              node('t', 'trigger', { type: 'paper_created', typeCodes: ['PR'] }),
              node('w', 'action', { action: 'webhook', url: `http://127.0.0.1:${endpoint.port}/line`, method: 'POST', headers: {}, body: '{"justification":"{{paper.field.justification}}","summary":"{{paper.summary}}"}' }),
              node('e', 'end', {}),
            ],
            edges: [{ from: 't', to: 'w', when: null }, { from: 'w', to: 'e', when: null }],
          },
        },
      });
      expect(saved.status, JSON.stringify(saved.body)).toBe(200);
      const published = await h.call('POST', `/automation/workflows/${workflowId}/publish`, { token: cfo, body: {} });
      expect(published.status, JSON.stringify({ saved: saved.body, published: published.body })).toBe(200);

      const hide = await denyViewField('justification');
      try {
        const before = endpoint.requests.length;
        await draft();
        await pumpUntil(h.services.automationEngine, async () => endpoint.requests.length > before);
        const sent = JSON.parse(endpoint.requests[endpoint.requests.length - 1]!.body) as Record<string, unknown>;
        // The key is gone from the body, not sent as an empty string.
        expect(sent.justification).toBeUndefined();
        expect(Object.keys(sent)).not.toContain('justification');
        expect(JSON.stringify(sent)).not.toContain(SECRET);

        // The run records what it left out, by name, in the list the run page shows.
        const attempts = await attemptsOfLatestRun(workflowId);
        expect(attempts[0]!.dropped_fields).toContain('justification');
        expect(JSON.stringify(attempts[0]!.request)).not.toContain(SECRET);
      } finally {
        await hide.drop();
      }
    } finally {
      await endpoint.close();
    }
  }, 120_000);
});

// ---------------------------------------------------------------- helpers

function node(id: string, kind: string, config: Record<string, unknown>) {
  return { id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function pumpUntil(engine: { tick: () => Promise<unknown> }, check: () => Promise<boolean>, rounds = 80, gap = 60): Promise<void> {
  for (let i = 0; i < rounds; i += 1) {
    await engine.tick();
    if (await check()) return;
    await sleep(gap);
  }
  throw new Error('the engine did not reach the expected state');
}

const attemptsOfLatestRun = async (workflowId: string) =>
  (await h.pool.query<{ request: unknown; dropped_fields: string[] }>(
    `SELECT a.request, a.dropped_fields FROM automation_step_attempts a
       JOIN automation_steps s ON s.id = a.step_id
       JOIN automation_runs r ON r.id = s.run_id
      WHERE r.workflow_id = $1 ORDER BY a.started_at DESC`,
    [workflowId],
  )).rows;

async function receiver(): Promise<{ port: number; requests: { body: string }[]; close: () => Promise<void> }> {
  const requests: { body: string }[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += String(chunk)));
    req.on('end', () => {
      requests.push({ body });
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  return {
    port,
    requests,
    close: () => new Promise<void>((resolve) => { server.closeAllConnections(); server.close(() => resolve()); }),
  };
}
