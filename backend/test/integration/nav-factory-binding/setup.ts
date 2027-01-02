import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, expect } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const nav: { value: Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse> } = { value: undefined as unknown as Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse> };

export const navBase: { value: string } = { value: '' };

export const tokens: Record<string, string> = {};

beforeAll(async () => {
  nav.value = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' });
    const authorization = String(req.headers.authorization ?? '');
    const navUser = authorization.startsWith('Basic ')
      ? (Buffer.from(authorization.slice(6), 'base64').toString('utf8').split(':')[0] ?? '')
      : '';
    // The server answers what THIS account may open: the companies are the server's own answer,
    // never something Flow decides or remembers on its behalf.
    if ((req.url ?? '').includes('/Company')) {
      const reach: Record<string, string[]> = {
        'flow.admin': ['BNF', 'RNF', 'HNF'],
        'employee.nav': ['BNF'],
        'accountant.nav': ['BNF', 'RNF'],
      };
      res.end(JSON.stringify({ value: (reach[navUser] ?? []).map((Name: string) => ({ Name })) }));
      return;
    }
    res.end(JSON.stringify({ value: [{ No: 'PI-200', Description: 'Bound pull', Posting_Date: '2026-12-01', Document_Type: 'Invoice' }] }));
  });
  await new Promise<void>((resolve) => nav.value.listen(0, '127.0.0.1', resolve));
  navBase.value = `http://127.0.0.1:${(nav.value.address() as { port: number }).port}/OData`;
  h.value = await startHarness();
  for (const key of ['cfo', 'gm', 'accountant', 'employee', 'employee2']) tokens[key] = await h.value.login(key);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
  await new Promise<void>((resolve) => nav.value.close(() => resolve()));
});

export const code = () => `NAV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;

export async function boundConnection(siteId: string, token = tokens.cfo!): Promise<string> {
  const r = await h.value.call('POST', '/integrations', {
    token,
    body: { code: code(), nameEn: 'Navision bound', nameAr: 'نافيجن', enabled: true, siteId },
  });
  expect(r.status, JSON.stringify(r.body)).toBe(201);
  return r.body.id as string;
}

export const companyAddress: { value: string | null; integrationId: string; sourceId: string } = { value: null, integrationId: '', sourceId: '' };

/**
 * The Navision server address is company-level: an integration administrator sets it once on a
 * company connection, with the connection test beside it, and the address is cleared through the
 * outbound registry (the fixture approves it, with a second administrator). Every other user's
 * personal link may only use that address.
 */
export async function setCompanyAddress(): Promise<string> {
  if (companyAddress.value) return companyAddress.value;
  const company = await h.value.call('POST', '/integrations', {
    token: tokens.cfo!,
    body: { code: code(), nameEn: 'Navision server', nameAr: 'خادم نافيجن', enabled: true },
  });
  expect(company.status, JSON.stringify(company.body)).toBe(201);
  const source = await h.value.call('POST', `/integrations/${company.body.id}/sources`, {
    token: tokens.cfo!,
    body: { kind: 'odata', name: 'Company server', serviceUrl: navBase.value, entitySet: "Company('BNF')/Purchase_Invoice", top: 10, keyField: 'No', headers: {}, authMode: 'basic', authUsername: 'flow.admin', secret: 'admin-key' },
  });
  expect(source.status, JSON.stringify(source.body)).toBe(201);
  // Maker-checker: the administrator who set the address is never the one who clears it.
  const cleared = await h.value.call('POST', `/outbound-destinations/${source.body.destination.id}/approve`, { token: tokens.gm!, body: {} });
  expect(cleared.status, JSON.stringify(cleared.body)).toBe(200);
  companyAddress.value = navBase.value;
  companyAddress.integrationId = company.body.id as string;
  companyAddress.sourceId = source.body.id as string;
  return navBase.value;
}
