import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * The four ways the ETA path is used, end to end, on a real installation.
 *
 * A real paper is created, its invoice data entered, the document built, signed through a stand-in
 * for the operator's signing bridge, and submitted to a stand-in for the Tax Authority that speaks
 * the documented contract. The stand-in is not ETA: it answers the way ETA documents its API and
 * nothing more, and the bridge returns a marker, not a signature ETA would accept. What is proved
 * here is Flow's own behaviour on each path:
 *
 *  1. the successful send, and what is written down afterwards;
 *  2. a person without the right: 403, and nothing reaches the authority;
 *  3. a paper in a factory the person cannot see: 404, never 403 (no enumeration);
 *  4. the authority answering something that is not JSON, and the authority not answering at all.
 */
const BRIDGE_TOKEN = 'bridge-token-for-tests-123456';
const CLIENT_SECRET = 'eta-client-secret-for-tests';
const BRIDGE_MARKER = Buffer.from('test double: not a CAdES-BES signature').toString('base64');

type Mode = 'accepted' | 'rejected' | 'garbage';

interface Seen {
  path: string;
  body: string;
  authorization: string | undefined;
}

const servers: Server[] = [];
let mode: Mode = 'accepted';
let etaPort = 0;

function start(handler: (seen: Seen, res: import('node:http').ServerResponse) => void): Promise<{ base: string; seen: Seen[]; port: number }> {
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
      resolve({ base: `http://127.0.0.1:${port}`, seen, port });
    });
  });
}

let h: Harness;
let bridge: { base: string; seen: Seen[] };
let eta: { base: string; seen: Seen[]; port: number };
const tokens: Record<string, string> = {};

const submissions = (): Seen[] => eta.seen.filter((s) => s.path === '/api/v1/documentsubmissions');

const RECEIVER = { type: 'B', id: '313717919', name: 'Buyer Company', address: { country: 'EG', governate: 'Giza', regionCity: 'Dokki', street: '4 Nile Street', buildingNumber: '4' } };

/** A paper in the given factory with its invoice data entered, built, and signed by the CFO. */
async function signedPaper(summary: string, siteId: string): Promise<string> {
  const created = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId, summary, amount: '1710.57', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } },
  });
  expect(created.status).toBe(201);
  const id = created.body.id as string;
  const saved = await h.call('PUT', `/documents/${id}/eta`, {
    token: tokens.employee!,
    body: { receiver: RECEIVER, invoiceDate: '2026-12-10', lines: [{ description: 'Spares', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '1', unitPrice: '1500.50', taxCode: 'T1', taxSubtype: 'V009' }] },
  });
  expect(saved.status).toBe(204);
  const built = await h.call('POST', `/documents/${id}/eta/generate`, { token: tokens.employee! });
  expect(built.status).toBe(200);
  const signed = await h.call('POST', `/documents/${id}/eta/sign`, { token: tokens.cfo! });
  expect(signed.status).toBe(200);
  return id;
}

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
    if (mode === 'garbage') {
      // A proxy or a wrong host answering: HTTP 200, and a page instead of a submission.
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html><body>Service temporarily unavailable</body></html>');
      return;
    }
    const documents = (JSON.parse(seen.body) as { documents: { internalID: string }[] }).documents;
    if (mode === 'rejected') {
      res.writeHead(202, { 'content-type': 'application/json', correlationid: 'corr-eta-2' });
      res.end(
        JSON.stringify({
          submissionUUID: 'SUB-ETA-2',
          acceptedDocuments: [],
          rejectedDocuments: documents.map((d) => ({ internalId: d.internalID, error: { code: 'InvalidTaxRate', message: 'The tax rate does not match the tax subtype' } })),
        }),
      );
      return;
    }
    res.writeHead(202, { 'content-type': 'application/json', correlationid: 'corr-eta-1' });
    res.end(
      JSON.stringify({
        submissionUUID: 'SUB-ETA-1',
        acceptedDocuments: documents.map((d) => ({ internalId: d.internalID, uuid: 'ETA-UUID-1', longId: 'ETA-LONG-1' })),
        rejectedDocuments: [],
      }),
    );
  });
  etaPort = eta.port;

  h = await startHarness({
    INTEGRATION_SECRET_KEY: 'eta-test-integration-secret-key-1234',
    ETA_SIGNING_BRIDGE_URL: bridge.base,
    ETA_SIGNING_BRIDGE_TOKEN: BRIDGE_TOKEN,
    ETA_IDENTITY_BASE_URL: eta.base,
    ETA_API_BASE_URL: eta.base,
  });
  tokens.cfo = await h.login('cfo');
  tokens.employee = await h.login('employee');
  tokens.employee2 = await h.login('employee2');
  tokens.accountant = await h.login('accountant');

  const profile = await h.call('PUT', `/eta/profile?siteId=${h.sites.F1}`, {
    token: tokens.cfo!,
    body: {
      rin: '113317713',
      name: 'Flow Factory',
      activityCode: '2599',
      branchId: '0',
      address: { country: 'EG', governate: 'Cairo', regionCity: 'Nasr City', street: '12 Factory Road', buildingNumber: '12' },
      environment: 'preproduction',
      clientId: 'eta-client-id',
      clientSecret: CLIENT_SECRET,
    },
  });
  expect(profile.status).toBe(204);
  const codes = await h.call('PUT', `/eta/tax-codes?siteId=${h.sites.F1}`, {
    token: tokens.cfo!,
    body: { code: 'T1', subtype: 'V009', nameEn: 'Value added tax', nameAr: 'ضريبة القيمة المضافة', rate: 14, active: true },
  });
  expect(codes.status).toBe(204);
}, 240_000);

afterAll(async () => {
  await h?.stop();
  for (const server of servers) {
    if (server.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

describe('the ETA path, end to end', () => {
  it('1. a real paper is built, signed and accepted, and the answer is written down', async () => {
    const id = await signedPaper('ETA e2e: the successful send', h.sites.F1);
    const before = submissions().length;

    const submit = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    expect(submit.status).toBe(200);
    expect(submit.body.outcome).toBe('accepted');
    expect(submit.body.httpStatus).toBe(202);
    expect(submit.body.etaUuid).toBe('ETA-UUID-1');
    expect(submit.body.longId).toBe('ETA-LONG-1');
    expect(submit.body.submissionUuid).toBe('SUB-ETA-1');
    expect(JSON.stringify(submit.body)).not.toContain(CLIENT_SECRET);

    // Exactly one call reached the authority, with the token it was given and the signed document.
    expect(submissions().length).toBe(before + 1);
    const sent = submissions().at(-1)!;
    expect(sent.authorization).toBe('Bearer eta-access-token');
    const body = JSON.parse(sent.body) as { documents: { internalID: string; signatures: { type: string; value: string }[] }[] };
    expect(body.documents[0]?.signatures[0]?.value).toBe(BRIDGE_MARKER);
    expect(sent.body).not.toContain(CLIENT_SECRET);

    const read = await h.call('GET', `/documents/${id}/eta`, { token: tokens.cfo! });
    expect(read.body.document.status).toBe('accepted');
    expect(read.body.document.etaUuid).toBe('ETA-UUID-1');
    // ETA has answered, but no verification link is configured for this factory, so the QR says so
    // instead of drawing a code that would lead nowhere.
    expect(read.body.document.qr.status).toBe('pending');
    expect(String(read.body.document.qr.reason)).toMatch(/verification URL template|UUID/i);

    const attempts = await h.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.cfo! });
    expect(attempts.status).toBe(200);
    expect(attempts.body).toHaveLength(1);
    expect(attempts.body[0]).toMatchObject({ attempt: 1, outcome: 'accepted', httpStatus: 202, etaUuid: 'ETA-UUID-1', correlationId: 'corr-eta-1' });
  });

  it('2. a person without the right gets 403, and nothing reaches the authority', async () => {
    const id = await signedPaper('ETA e2e: a person without the right', h.sites.F1);
    const before = submissions().length;

    const submit = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.accountant! });
    expect(submit.status).toBe(403);
    expect(JSON.stringify(submit.body)).toMatch(/documents\.etaSubmit|Only finance and administration/i);
    expect(submissions().length).toBe(before);

    // Signing is refused for the same person, before the bridge is asked anything.
    const bridgeBefore = bridge.seen.length;
    const sign = await h.call('POST', `/documents/${id}/eta/sign`, { token: tokens.accountant! });
    expect(sign.status).toBe(403);
    expect(bridge.seen.length).toBe(bridgeBefore);
  });

  it('3. a paper in a factory the person cannot see is 404, never 403', async () => {
    const id = await signedPaper('ETA e2e: a paper in another factory', h.sites.F1);
    const before = submissions().length;

    // employee2 belongs to the other factory only.
    const submit = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.employee2! });
    expect(submit.status).toBe(404);
    expect(JSON.stringify(submit.body)).not.toMatch(/permission|documents\.etaSubmit/i);
    expect(submissions().length).toBe(before);

    const read = await h.call('GET', `/documents/${id}/eta`, { token: tokens.employee2! });
    expect(read.status).toBe(404);
    const attempts = await h.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.employee2! });
    expect(attempts.status).toBe(404);
  });

  it('4a. the authority answers something that is not a submission: the failure is recorded, not accepted', async () => {
    const id = await signedPaper('ETA e2e: an unreadable answer', h.sites.F1);
    mode = 'garbage';
    const submit = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    mode = 'accepted';

    expect(submit.status).toBe(409);
    expect(String(submit.body.error?.message ?? submit.body.message)).toMatch(/did not take the submission/i);
    expect(JSON.stringify(submit.body)).not.toContain(CLIENT_SECRET);

    const read = await h.call('GET', `/documents/${id}/eta`, { token: tokens.cfo! });
    // Nothing was submitted, so the document is still only signed and can be sent again.
    expect(read.body.document.status).toBe('signed');
    expect(read.body.document.etaUuid).toBeNull();

    const attempts = await h.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.cfo! });
    expect(attempts.body).toHaveLength(1);
    expect(attempts.body[0].outcome).toBe('failed');
    expect(attempts.body[0].httpStatus).toBe(200);
    expect(attempts.body[0].errorCode).toBe('unreadable-response');
    expect(String(attempts.body[0].errorMessage)).toMatch(/no submission|could not be read/i);

    // The document can be sent again: a failed attempt is not a dead end.
    const again = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    expect(again.status).toBe(200);
    expect(again.body.attempt).toBe(2);
    expect(again.body.outcome).toBe('accepted');
  });

  it('4b. the authority rejects the document: the code and the message are kept', async () => {
    const id = await signedPaper('ETA e2e: a rejection', h.sites.F1);
    mode = 'rejected';
    const submit = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    mode = 'accepted';

    expect(submit.status).toBe(200);
    expect(submit.body.outcome).toBe('rejected');
    expect(submit.body.errorCode).toBe('InvalidTaxRate');
    expect(submit.body.errorMessage).toMatch(/tax subtype/i);

    const read = await h.call('GET', `/documents/${id}/eta`, { token: tokens.cfo! });
    expect(read.body.document.status).toBe('rejected');
  });

  it('4c. nothing listening at all: a transport failure is recorded, with no secret in it', async () => {
    const id = await signedPaper('ETA e2e: nothing listening', h.sites.F1);
    // Stop the stand-in, so the port the app was pointed at refuses connections.
    await new Promise<void>((resolve) => {
      const server = servers.find((s) => (s.address() as { port?: number } | null)?.port === etaPort);
      if (!server) return resolve();
      server.close(() => resolve());
    });

    const submit = await h.call('POST', `/documents/${id}/eta/submit`, { token: tokens.cfo! });
    expect(submit.status).toBe(409);
    expect(String(submit.body.error?.message ?? submit.body.message)).toMatch(/could not be reached/i);
    expect(JSON.stringify(submit.body)).not.toContain(CLIENT_SECRET);

    const attempts = await h.call('GET', `/documents/${id}/eta/attempts`, { token: tokens.cfo! });
    expect(attempts.body).toHaveLength(1);
    expect(attempts.body[0]).toMatchObject({ outcome: 'failed', errorCode: 'transport' });
    expect(JSON.stringify(attempts.body)).not.toContain(CLIENT_SECRET);
  });
});
