import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const BRIDGE_TOKEN = 'bridge-token-for-tests-123456';

export const CLIENT_SECRET = 'eta-client-secret-for-tests';

export const BRIDGE_MARKER = Buffer.from('test double: not a CAdES-BES signature').toString('base64');

export type Mode = 'accepted' | 'rejected' | 'garbage';

export interface Seen {
  path: string;
  body: string;
  authorization: string | undefined;
}

export const servers: Server[] = [];

export const mode: { value: Mode } = { value: 'accepted' };

export const etaPort: { value: number } = { value: 0 };

export function start(handler: (seen: Seen, res: import('node:http').ServerResponse) => void): Promise<{ base: string; seen: Seen[]; port: number }> {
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

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const bridge: { value: { base: string; seen: Seen[]; } } = { value: undefined as unknown as { base: string; seen: Seen[]; } };

export const eta: { value: { base: string; seen: Seen[]; port: number; } } = { value: undefined as unknown as { base: string; seen: Seen[]; port: number; } };

export const tokens: Record<string, string> = {};

export const submissions = (): Seen[] => eta.value.seen.filter((s) => s.path === '/api/v1/documentsubmissions');

export const RECEIVER = { type: 'B', id: '313717919', name: 'Buyer Company', address: { country: 'EG', governate: 'Giza', regionCity: 'Dokki', street: '4 Nile Street', buildingNumber: '4' } };

export async function signedPaper(summary: string, siteId: string): Promise<string> {
  const created = await h.value.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId, summary, amount: '1710.57', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'transfer', purpose: 'Spare parts' } },
  });
  expect(created.status).toBe(201);
  const id = created.body.id as string;
  const saved = await h.value.call('PUT', `/documents/${id}/eta`, {
    token: tokens.employee!,
    body: { receiver: RECEIVER, invoiceDate: '2026-12-10', lines: [{ description: 'Spares', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '1', unitPrice: '1500.50', taxCode: 'T1', taxSubtype: 'V009' }] },
  });
  expect(saved.status).toBe(204);
  const built = await h.value.call('POST', `/documents/${id}/eta/generate`, { token: tokens.employee! });
  expect(built.status).toBe(200);
  const signed = await h.value.call('POST', `/documents/${id}/eta/sign`, { token: tokens.cfo! });
  expect(signed.status).toBe(200);
  return id;
}

beforeAll(async () => {
  bridge.value = await start((_seen, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ contract: 'flow.eta-signing.v1', signature: BRIDGE_MARKER, certificateThumbprint: 'AA:BB:CC' }));
  });
  eta.value = await start((seen, res) => {
    if (seen.path === '/connect/token') {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ access_token: 'eta-access-token', token_type: 'Bearer', expires_in: 3600 }));
      return;
    }
    if (mode.value === 'garbage') {
      // A proxy or a wrong host answering: HTTP 200, and a page instead of a submission.
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end('<html><body>Service temporarily unavailable</body></html>');
      return;
    }
    const documents = (JSON.parse(seen.body) as { documents: { internalID: string }[] }).documents;
    if (mode.value === 'rejected') {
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
  etaPort.value = eta.value.port;

  h.value = await startHarness({
    INTEGRATION_SECRET_KEY: 'eta-test-integration-secret-key-1234',
    ETA_SIGNING_BRIDGE_URL: bridge.value.base,
    ETA_SIGNING_BRIDGE_TOKEN: BRIDGE_TOKEN,
    ETA_IDENTITY_BASE_URL: eta.value.base,
    ETA_API_BASE_URL: eta.value.base,
  });
  tokens.cfo = await h.value.login('cfo');
  tokens.employee = await h.value.login('employee');
  tokens.employee2 = await h.value.login('employee2');
  tokens.accountant = await h.value.login('accountant');

  const profile = await h.value.call('PUT', `/eta/profile?siteId=${h.value.sites.F1}`, {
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
  const codes = await h.value.call('PUT', `/eta/tax-codes?siteId=${h.value.sites.F1}`, {
    token: tokens.cfo!,
    body: { code: 'T1', subtype: 'V009', nameEn: 'Value added tax', nameAr: 'ضريبة القيمة المضافة', rate: 14, active: true },
  });
  expect(codes.status).toBe(204);
}, 240_000);

afterAll(async () => {
  await h.value?.stop();
  for (const server of servers) {
    if (server.listening) await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
