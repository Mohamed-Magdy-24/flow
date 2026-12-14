import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * The whole ETA path on a real installation: configuration entered by an administrator, an invoice
 * built from a paper, signed through a stand-in for the operator's bridge, and submitted to a
 * stand-in for ETA that answers the way ETA documents its API.
 *
 * Neither stand-in is ETA. The bridge returns a marker, not a signature ETA would accept, and the
 * server speaks the documented contract and nothing more. What this test proves is that Flow's own
 * path holds together: the right bytes are hashed, the signature is stored as it arrived, nothing
 * is submitted unsigned, the attempt is written down, and no secret comes back out.
 */
const BRIDGE_TOKEN = 'bridge-token-for-tests-123456';
const CLIENT_SECRET = 'eta-client-secret-for-tests';
/** Not a signature. A test double for the operator's bridge, so the path after signing can be exercised. */
const BRIDGE_MARKER = Buffer.from('test double: not a CAdES-BES signature').toString('base64');

interface Seen {
  path: string;
  body: string;
  authorization: string | undefined;
}

const servers: Server[] = [];

function start(handler: (seen: Seen, res: import('node:http').ServerResponse) => void): Promise<{ base: string; seen: Seen[] }> {
  const seen: Seen[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      const recorded: Seen = { path: req.url ?? '', body, authorization: req.headers.authorization };
      seen.push(recorded);
      handler(recorded, res);
    });
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      servers.push(server);
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({ base: `http://127.0.0.1:${port}`, seen });
    });
  });
}

let h: Harness;
let tokens: Record<string, string> = {};
let bridge: { base: string; seen: Seen[] };
let eta: { base: string; seen: Seen[] };

beforeAll(async () => {
  bridge = await start((_seen, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ contract: 'flow.eta-signing.v1', signature: BRIDGE_MARKER, certificateThumbprint: 'AA:BB:CC' }));
  });
  eta = await start((seen, res) => {
    if (seen.path === '/connect/token') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ access_token: 'eta-access-token', token_type: 'Bearer', expires_in: 3600 }));
      return;
    }
    const documents = (JSON.parse(seen.body) as { documents: { internalID: string }[] }).documents;
    res.writeHead(202, { 'content-type': 'application/json', correlationid: 'corr-eta-1' });
    res.end(
      JSON.stringify({
        submissionUUID: 'SUB-ETA-1',
        acceptedDocuments: documents.map((d) => ({ internalId: d.internalID, uuid: 'ETA-UUID-1', longId: 'ETA-LONG-1' })),
        rejectedDocuments: [],
      }),
    );
  });

  h = await startHarness({
    INTEGRATION_SECRET_KEY: 'eta-test-integration-secret-key-1234',
    ETA_SIGNING_BRIDGE_URL: bridge.base,
    ETA_SIGNING_BRIDGE_TOKEN: BRIDGE_TOKEN,
    ETA_IDENTITY_BASE_URL: eta.base,
    ETA_API_BASE_URL: eta.base,
  });
  tokens = { cfo: await h.login('cfo'), employee: await h.login('employee') };
}, 240_000);

afterAll(async () => {
  await h?.stop();
  for (const server of servers) await new Promise<void>((resolve) => server.close(() => resolve()));
});

const PROFILE = {
  rin: '113317713',
  name: 'Flow Factory',
  activityCode: '2599',
  branchId: '0',
  address: { country: 'EG', governate: 'Cairo', regionCity: 'Nasr City', street: '12 Factory Road', buildingNumber: '12' },
  environment: 'preproduction',
  clientId: 'eta-client-id',
  clientSecret: CLIENT_SECRET,
};

describe('the ETA e-invoice path', () => {
  it('refuses to build an invoice before the company has entered its ETA identity', async () => {
    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'ETA test 1', amount: '1710.57', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } },
    });
    expect(created.status).toBe(201);
    const generate = await h.call('POST', `/documents/${created.body.id}/eta/generate`, { token: tokens.employee! });
    expect(generate.status).toBe(409);
    expect(String(generate.body.error?.message ?? generate.body.message)).toMatch(/no ETA identity|receiver|lines/i);
  });

  it('keeps the identity and the secret in the hands of an administrator', async () => {
    const refused = await h.call('PUT', `/eta/profile?siteId=${h.sites.F1}`, { token: tokens.employee!, body: PROFILE });
    expect(refused.status).toBe(403);

    const saved = await h.call('PUT', `/eta/profile?siteId=${h.sites.F1}`, { token: tokens.cfo!, body: PROFILE });
    expect(saved.status).toBe(204);

    const profile = await h.call('GET', `/eta/profile?siteId=${h.sites.F1}`, { token: tokens.cfo! });
    expect(profile.status).toBe(200);
    expect(profile.body.rin).toBe('113317713');
    expect(profile.body.hasClientSecret).toBe(true);
    expect(JSON.stringify(profile.body)).not.toContain(CLIENT_SECRET);
  });

  it('takes the tax rate from the factory configuration, and refuses a code it does not have', async () => {
    const saved = await h.call('PUT', `/eta/tax-codes?siteId=${h.sites.F1}`, {
      token: tokens.cfo!,
      body: { code: 'T1', subtype: 'V009', nameEn: 'Value added tax', nameAr: 'ضريبة القيمة المضافة', rate: 14, active: true },
    });
    expect(saved.status).toBe(204);

    const created = await h.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'ETA test 2', amount: '1710.57', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } },
    });
    const receiver = { type: 'B', id: '313717919', name: 'Buyer Company', address: { country: 'EG', governate: 'Giza', regionCity: 'Dokki', street: '4 Nile Street', buildingNumber: '4' } };
    const refused = await h.call('PUT', `/documents/${created.body.id}/eta`, {
      token: tokens.employee!,
      body: { receiver, invoiceDate: '2026-12-10', lines: [{ description: 'Spares', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '1', unitPrice: '1500.50', taxCode: 'T4', taxSubtype: 'W001' }] },
    });
    expect(refused.status).toBe(422);

    const saved2 = await h.call('PUT', `/documents/${created.body.id}/eta`, {
      token: tokens.employee!,
      body: { receiver, invoiceDate: '2026-12-10', lines: [{ description: 'Spares', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '1', unitPrice: '1500.50', taxCode: 'T1', taxSubtype: 'V009' }] },
    });
    expect(saved2.status).toBe(204);

    const generate = await h.call('POST', `/documents/${created.body.id}/eta/generate`, { token: tokens.employee! });
    expect(generate.status).toBe(200);
    expect(generate.body.total).toBe('1710.57');
    expect(generate.body.status).toBe('generated');
    expect(generate.body.qr.status).toBe('pending');
    expect(generate.body.canonicalHash).toMatch(/^[0-9a-f]{64}$/);
    (globalThis as { etaDocumentId?: string }).etaDocumentId = created.body.id as string;
  });

  it('refuses to submit a document nobody signed', async () => {
    const id = (globalThis as { etaDocumentId?: string }).etaDocumentId as string;
    const submit = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    expect(submit.status).toBe(409);
    expect(String(submit.body.error?.message ?? submit.body.message)).toMatch(/not been signed/i);
    expect(eta.seen.filter((s) => s.path === '/api/v1/documentsubmissions')).toHaveLength(0);
  });

  it('signs through the bridge, submits, and records what ETA answered', async () => {
    const id = (globalThis as { etaDocumentId?: string }).etaDocumentId as string;

    const signed = await h.call('POST', `/documents/${id}/eta/sign`, { token: tokens.cfo! });
    expect(signed.status).toBe(200);
    expect(signed.body.status).toBe('signed');
    expect(bridge.seen).toHaveLength(1);
    const sent = JSON.parse(bridge.seen[0]?.body ?? '{}') as { contract: string; canonicalHash: string; document: string };
    expect(sent.contract).toBe('flow.eta-signing.v1');
    expect(sent.canonicalHash).toMatch(/^[0-9a-f]{64}$/);
    expect(sent.document).toContain('"documentType":"I"');

    const submit = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    expect(submit.status).toBe(200);
    expect(submit.body.outcome).toBe('accepted');
    expect(submit.body.httpStatus).toBe(202);
    expect(submit.body.etaUuid).toBe('ETA-UUID-1');
    expect(JSON.stringify(submit.body)).not.toContain(CLIENT_SECRET);

    const submission = eta.seen.find((s) => s.path === '/api/v1/documentsubmissions');
    expect(submission?.authorization).toBe('Bearer eta-access-token');
    const submitted = JSON.parse(submission?.body ?? '{}') as { documents: { signatures: { type: string; value: string }[] }[] };
    expect(submitted.documents[0]?.signatures[0]?.type).toBe('I');
    expect(submitted.documents[0]?.signatures[0]?.value).toBe(BRIDGE_MARKER);
    expect(JSON.stringify(submitted)).not.toContain(CLIENT_SECRET);

    const attempts = await h.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.cfo! });
    expect(attempts.status).toBe(200);
    expect(attempts.body[0].outcome).toBe('accepted');
    expect(attempts.body[0].etaUuid).toBe('ETA-UUID-1');

    const read = await h.call('GET', `/documents/${id}/eta`, { token: tokens.employee! });
    expect(read.body.document.status).toBe('accepted');
    expect(read.body.document.signed).toBe(true);
    expect(read.body.document.etaUuid).toBe('ETA-UUID-1');
    expect(read.body.document.qr.status).toBe('pending');
  });

  it('keeps the signature out of the audit trail and the secret out of every response', async () => {
    const audit = await h.call('GET', '/audit?entity=eta_submission', { token: tokens.cfo! });
    if (audit.status === 200) {
      const text = JSON.stringify(audit.body);
      expect(text).not.toContain(BRIDGE_MARKER);
      expect(text).not.toContain(CLIENT_SECRET);
    }
  });
});
