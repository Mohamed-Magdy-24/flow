import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ntowfV2 } from '../../src/domain/ntlm.js';
import { startHarness, type Harness } from './harness.js';

/**
 * Acceptance items 7, 9 and 10 against mock servers, because neither a real
 * NAV nor the real Tax Portal can be called from a test:
 *
 * - a mock NAV that demands each credential type in turn (NavUserPassword
 *   Basic + access key, Windows NTLM with the proof verified server-side,
 *   Bearer) and answers different records per account, the way NAV's own
 *   permissions scope what an account sees;
 * - a mock Tax Portal implementing the contract in portal-client.ts.
 *
 * The live counterparts are the checklist in docs/INTEGRATIONS_LIVE_TEST.md.
 */

let h: Harness;
const tokens: Record<string, string> = {};
let nav: Server;
let portal: Server;
let navBase = '';
const seenAuth: string[] = [];
/** One-shot portal failures a test arms, to prove the retry and refusal paths. */
const portalFaults = { documents401: false, pdf401: false, documents500: false, pdf500: false, logins: 0 };

const BASIC_RECORDS = [
  { No: 'PI-100', Description: 'Cartons from supplier A', Posting_Date: '2026-11-02', Document_Type: 'Invoice', Amount: 12500 },
  { No: 'PI-101', Description: 'Film rolls', Posting_Date: '2026-12-01', Document_Type: 'Invoice', Amount: 800 },
  { No: 'CM-7', Description: 'Damaged cartons returned', Posting_Date: '2025-06-15', Document_Type: 'Credit Memo', Amount: -300 },
];
// The Windows account may see only one of them: NAV scopes by account.
const NTLM_RECORDS = [BASIC_RECORDS[0]];

const SERVER_CHALLENGE = Buffer.from('0123456789abcdef', 'hex');
function challengeMessage(): string {
  const targetInfo = Buffer.concat([
    Buffer.from([2, 0, 14, 0]),
    Buffer.from('FACTORY', 'utf16le'),
    Buffer.from([0, 0, 0, 0]),
  ]);
  const msg = Buffer.alloc(48 + targetInfo.length);
  Buffer.from('NTLMSSP\0', 'latin1').copy(msg, 0);
  msg.writeUInt32LE(2, 8);
  msg.writeUInt32LE(0x00800205, 20);
  SERVER_CHALLENGE.copy(msg, 24);
  msg.writeUInt16LE(targetInfo.length, 40);
  msg.writeUInt16LE(targetInfo.length, 42);
  msg.writeUInt32LE(48, 44);
  targetInfo.copy(msg, 48);
  return msg.toString('base64');
}

function verifyType3(base64: string): boolean {
  const msg = Buffer.from(base64, 'base64');
  if (msg.readUInt32LE(8) !== 3) return false;
  const field = (index: number): Buffer => {
    const at = 12 + index * 8;
    return msg.subarray(msg.readUInt32LE(at + 4), msg.readUInt32LE(at + 4) + msg.readUInt16LE(at));
  };
  if (field(3).toString('utf16le') !== 'nav.windows') return false;
  const ntResponse = field(1);
  const expected = createHmac('md5', ntowfV2('nav.windows', 'FACTORY', 'windows-password'))
    .update(Buffer.concat([SERVER_CHALLENGE, ntResponse.subarray(16)]))
    .digest();
  return ntResponse.subarray(0, 16).equals(expected);
}

const PORTAL_PAPERS = [
  { uuid: 'uuid-1', internalId: 'INV-1', type: 'i', status: 'Valid', issueDate: '2026-12-01', receiverName: 'Buyer One', totalAmount: '1140.00', currency: 'EGP' },
  { uuid: 'uuid-2', internalId: 'INV-2', type: 'i', status: 'Valid', issueDate: '2025-05-20', receiverName: 'Buyer Two', totalAmount: '570.00', currency: 'EGP' },
  { uuid: 'uuid-3', internalId: 'CN-1', type: 'c', status: 'Valid', issueDate: '2026-12-05', receiverName: 'Buyer One', totalAmount: '-114.00', currency: 'EGP' },
];

beforeAll(async () => {
  nav = createServer((req, res) => {
    const auth = req.headers.authorization ?? '';
    seenAuth.push(auth.split(' ')[0] ?? '');
    const url = decodeURIComponent(req.url ?? '');
    const json = (status: number, body: unknown): void => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (url.includes('Missing_Set')) return json(404, { error: { message: 'no such set' } });
    if (auth.startsWith('Basic ')) {
      const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
      if (decoded !== 'nav.user:ACCESS-KEY-123') return json(401, {});
      return json(200, { value: BASIC_RECORDS });
    }
    if (auth.startsWith('NTLM ')) {
      const token = auth.slice(5);
      const type = Buffer.from(token, 'base64').readUInt32LE(8);
      if (type === 1) {
        res.writeHead(401, { 'www-authenticate': `NTLM ${challengeMessage()}` });
        return res.end();
      }
      if (!verifyType3(token)) return json(401, {});
      // OData v3 envelope, as NAV 2015 answers.
      return json(200, { d: undefined, results: NTLM_RECORDS });
    }
    if (auth === 'Bearer good-token') return json(200, { value: BASIC_RECORDS });
    res.writeHead(401, { 'www-authenticate': 'Basic realm="nav", NTLM' });
    return res.end();
  });
  await new Promise<void>((resolve) => nav.listen(0, '127.0.0.1', resolve));
  navBase = `http://127.0.0.1:${(nav.address() as { port: number }).port}/DynamicsNAV/OData`;

  portal = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://portal.mock');
    const json = (status: number, body: unknown): void => {
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    if (url.pathname === '/api/v1.0/portal/login' && req.method === 'POST') {
      let raw = '';
      req.on('data', (c) => { raw += c; });
      req.on('end', () => {
        const body = JSON.parse(raw) as { username: string; password: string };
        if (body.username !== 'portal.user' || body.password !== 'portal-password') return json(401, {});
        portalFaults.logins += 1;
        return json(200, {
          accessToken: 'portal-token',
          expiresInSeconds: 3600,
          company: { name: 'Factory Foods SAE', taxRegistrationNumber: '123-456-789' },
        });
      });
      return;
    }
    if (req.headers.authorization !== 'Bearer portal-token') return json(401, {});
    if (url.pathname === '/api/v1.0/portal/documents' && portalFaults.documents401) {
      portalFaults.documents401 = false;
      return json(401, {});
    }
    if (url.pathname === '/api/v1.0/portal/documents' && portalFaults.documents500) {
      portalFaults.documents500 = false;
      return json(500, {});
    }
    if (/\/pdf$/.test(url.pathname) && portalFaults.pdf401) {
      portalFaults.pdf401 = false;
      return json(401, {});
    }
    if (/\/pdf$/.test(url.pathname) && portalFaults.pdf500) {
      portalFaults.pdf500 = false;
      return json(500, {});
    }
    if (url.pathname === '/api/v1.0/portal/documents') {
      let items = PORTAL_PAPERS;
      const q = url.searchParams.get('q');
      const type = url.searchParams.get('type');
      const from = url.searchParams.get('from');
      const to = url.searchParams.get('to');
      if (q) items = items.filter((x) => JSON.stringify(x).toLowerCase().includes(q.toLowerCase()));
      if (type) items = items.filter((x) => x.type === type);
      if (from) items = items.filter((x) => x.issueDate >= from);
      if (to) items = items.filter((x) => x.issueDate <= to);
      return json(200, { items, total: items.length });
    }
    const pdf = /^\/api\/v1\.0\/portal\/documents\/([^/]+)\/pdf$/.exec(url.pathname);
    if (pdf) {
      if (!PORTAL_PAPERS.some((x) => x.uuid === pdf[1])) return json(404, {});
      res.writeHead(200, { 'content-type': 'application/pdf' });
      return res.end(Buffer.from(`%PDF-1.4 mock ${pdf[1]}`));
    }
    return json(404, {});
  });
  await new Promise<void>((resolve) => portal.listen(0, '127.0.0.1', resolve));
  const portalBase = `http://127.0.0.1:${(portal.address() as { port: number }).port}`;

  h = await startHarness({ ETA_PORTAL_BASE_URL: portalBase });
  for (const key of ['cfo', 'accountant', 'employee']) tokens[key] = await h.login(key);
}, 180_000);

afterAll(async () => {
  await h?.stop();
  await Promise.all([
    new Promise<void>((resolve) => nav.close(() => resolve())),
    new Promise<void>((resolve) => portal.close(() => resolve())),
  ]);
});

async function makeSource(body: Record<string, unknown>): Promise<{ integrationId: string; sourceId: string }> {
  const integration = await h.call('POST', '/integrations', {
    token: tokens.cfo!,
    body: { code: `NAV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, nameEn: 'Navision', nameAr: 'نافيجن', enabled: true },
  });
  const integrationId = integration.body.id as string;
  const made = await h.call('POST', `/integrations/${integrationId}/sources`, {
    token: tokens.cfo!,
    body: {
      kind: 'odata',
      name: 'Purchase invoices',
      serviceUrl: navBase,
      entitySet: "Company('CRONUS')/Purchase_Invoice",
      top: 100,
      keyField: 'No',
      headers: {},
      archiveTitleField: 'Description',
      archiveDateField: 'Posting_Date',
      archiveTypeField: 'Document_Type',
      ...body,
    },
  });
  expect(made.status, JSON.stringify(made.body)).toBe(201);
  return { integrationId, sourceId: made.body.id as string };
}

describe('item 7: Navision auth modes against a mock NAV', () => {
  it('NavUserPassword: Basic with username and access key; test says ok', async () => {
    const { integrationId, sourceId } = await makeSource({ authMode: 'basic', authUsername: 'nav.user', secret: 'ACCESS-KEY-123' });
    const test = await h.call('POST', `/integrations/${integrationId}/sources/${sourceId}/test`, { token: tokens.cfo! });
    expect(test.status).toBe(200);
    expect(test.body).toMatchObject({ ok: true, diagnosis: 'ok' });
    const listed = await h.call('GET', `/integrations/${integrationId}/sources`, { token: tokens.cfo! });
    expect(listed.body.items[0]).toMatchObject({ authMode: 'basic', authUsername: 'nav.user', hasSecret: true });
    expect(JSON.stringify(listed.body)).not.toContain('ACCESS-KEY-123');
  });

  it('Windows: NTLM negotiate and authenticate, proof verified by the server', async () => {
    const { integrationId, sourceId } = await makeSource({
      authMode: 'ntlm', authUsername: 'nav.windows', authDomain: 'FACTORY', secret: 'windows-password',
    });
    const test = await h.call('POST', `/integrations/${integrationId}/sources/${sourceId}/test`, { token: tokens.cfo! });
    expect(test.body).toMatchObject({ ok: true, diagnosis: 'ok' });
    expect(seenAuth.filter((x) => x === 'NTLM').length).toBeGreaterThanOrEqual(2);
  });

  it('Bearer still works, and a wrong key is diagnosed as auth, a missing set as not_found', async () => {
    const good = await makeSource({ authMode: 'bearer', secret: 'good-token' });
    const okTest = await h.call('POST', `/integrations/${good.integrationId}/sources/${good.sourceId}/test`, { token: tokens.cfo! });
    expect(okTest.body).toMatchObject({ ok: true, diagnosis: 'ok' });

    const wrong = await makeSource({ authMode: 'basic', authUsername: 'nav.user', secret: 'WRONG-KEY' });
    const authTest = await h.call('POST', `/integrations/${wrong.integrationId}/sources/${wrong.sourceId}/test`, { token: tokens.cfo! });
    expect(authTest.body).toMatchObject({ ok: false, diagnosis: 'auth', status: 401 });

    const missing = await makeSource({ authMode: 'bearer', secret: 'good-token', entitySet: 'Missing_Set' });
    const missingTest = await h.call('POST', `/integrations/${missing.integrationId}/sources/${missing.sourceId}/test`, { token: tokens.cfo! });
    expect(missingTest.body).toMatchObject({ ok: false, diagnosis: 'not_found', status: 404 });
  });

  it('basic without a username, and a password to a public http address, are refused at save', async () => {
    const integration = await h.call('POST', '/integrations', {
      token: tokens.cfo!,
      body: { code: `NAV-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, nameEn: 'Navision', nameAr: 'نافيجن', enabled: true },
    });
    const id = integration.body.id as string;
    const noUser = await h.call('POST', `/integrations/${id}/sources`, {
      token: tokens.cfo!,
      body: { kind: 'odata', name: 'x', serviceUrl: navBase, entitySet: 'Purchase_Invoice', headers: {}, authMode: 'basic', secret: 'k' },
    });
    expect(noUser.status).toBeGreaterThanOrEqual(400);
    const publicHttp = await h.call('POST', `/integrations/${id}/sources`, {
      token: tokens.cfo!,
      body: {
        kind: 'odata', name: 'x', serviceUrl: 'http://nav.example.com/DynamicsNAV/OData', entitySet: 'Purchase_Invoice',
        headers: {}, authMode: 'basic', authUsername: 'nav.user', secret: 'k',
      },
    });
    expect(publicHttp.status).toBeGreaterThanOrEqual(400);
  });
});

describe('item 9: the Navision archive reads through the reader connection', () => {
  it('shows what the NAV account may see, filtered by type, date and text', async () => {
    const { integrationId, sourceId } = await makeSource({ authMode: 'basic', authUsername: 'nav.user', secret: 'ACCESS-KEY-123' });
    const all = await h.call('GET', `/archive/navision/${integrationId}/${sourceId}/papers`, { token: tokens.cfo! });
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.items[0]).toMatchObject({ key: 'PI-100', title: 'Cartons from supplier A', date: '2026-11-02', type: 'Invoice' });
    expect(all.body.mine).toBe(true);

    const byType = await h.call('GET', `/archive/navision/${integrationId}/${sourceId}/papers?type=${encodeURIComponent('Credit Memo')}`, { token: tokens.cfo! });
    expect(byType.body.total).toBe(1);
    const byDate = await h.call('GET', `/archive/navision/${integrationId}/${sourceId}/papers?from=2026-01-01&to=2026-12-31`, { token: tokens.cfo! });
    expect(byDate.body.total).toBe(2);
    const byText = await h.call('GET', `/archive/navision/${integrationId}/${sourceId}/papers?q=film`, { token: tokens.cfo! });
    expect(byText.body.total).toBe(1);
  });

  it('a different NAV account sees a different archive; sharing opens it, unshared does not', async () => {
    const windows = await makeSource({ authMode: 'ntlm', authUsername: 'nav.windows', authDomain: 'FACTORY', secret: 'windows-password' });
    const mine = await h.call('GET', `/archive/navision/${windows.integrationId}/${windows.sourceId}/papers`, { token: tokens.cfo! });
    expect(mine.body.total).toBe(1);

    const unshared = await h.call('GET', `/archive/navision/${windows.integrationId}/${windows.sourceId}/papers`, { token: tokens.accountant! });
    expect(unshared.status).toBe(404);
    const sourcesBefore = await h.call('GET', '/archive/navision/sources', { token: tokens.accountant! });
    expect(sourcesBefore.body.items.some((x: { sourceId: string }) => x.sourceId === windows.sourceId)).toBe(false);

    const share = await h.call('POST', `/integrations/${windows.integrationId}/shares`, {
      token: tokens.cfo!,
      body: { subjectKind: 'user', userId: h.ids.accountant },
    });
    expect([200, 201]).toContain(share.status);
    const shared = await h.call('GET', `/archive/navision/${windows.integrationId}/${windows.sourceId}/papers`, { token: tokens.accountant! });
    expect(shared.status).toBe(200);
    expect(shared.body.total).toBe(1);
    expect(shared.body.mine).toBe(false);
    expect(shared.body.ownerName).toBeTruthy();

    const employee = await h.call('GET', `/archive/navision/${windows.integrationId}/${windows.sourceId}/papers`, { token: tokens.employee! });
    expect(employee.status).toBe(403);

    const audit = await h.pool.query(
      `SELECT count(*)::int AS n FROM audit_log WHERE action = 'browse_nav_archive' AND entity_id = $1`,
      [windows.integrationId],
    );
    expect(audit.rows[0].n).toBeGreaterThanOrEqual(2);
  });
});

describe('item 10: the Portal against a mock ETA portal', () => {
  let connectionId = '';

  it('a refused sign-in stores nothing; a good one seals the password per person and company', async () => {
    const refused = await h.call('POST', '/portal/connections', {
      token: tokens.accountant!,
      body: { username: 'portal.user', password: 'wrong', environment: 'preproduction' },
    });
    expect(refused.status).toBeGreaterThanOrEqual(400);
    const empty = await h.call('GET', '/portal/connections', { token: tokens.accountant! });
    expect(empty.body.items).toHaveLength(0);

    const made = await h.call('POST', '/portal/connections', {
      token: tokens.accountant!,
      body: { username: 'portal.user', password: 'portal-password', environment: 'preproduction', siteId: h.sites.F1 },
    });
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    expect(made.body).toMatchObject({ companyName: 'Factory Foods SAE', taxRegistrationNo: '123-456-789', username: 'portal.user' });
    expect(JSON.stringify(made.body)).not.toContain('portal-password');
    connectionId = made.body.id as string;

    const stored = await h.pool.query('SELECT secret_cipher FROM portal_connections WHERE id = $1', [connectionId]);
    expect(stored.rows[0].secret_cipher).not.toContain('portal-password');
  });

  it('lists the company papers with filters, and nobody else reads through it', async () => {
    const all = await h.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.accountant! });
    expect(all.status).toBe(200);
    expect(all.body.total).toBe(3);
    expect(all.body.companyName).toBe('Factory Foods SAE');
    const byType = await h.call('GET', `/portal/connections/${connectionId}/papers?type=c`, { token: tokens.accountant! });
    expect(byType.body.total).toBe(1);
    const byDate = await h.call('GET', `/portal/connections/${connectionId}/papers?from=2026-01-01&to=2026-12-31`, { token: tokens.accountant! });
    expect(byDate.body.total).toBe(2);
    const byText = await h.call('GET', `/portal/connections/${connectionId}/papers?q=${encodeURIComponent('Buyer Two')}`, { token: tokens.accountant! });
    expect(byText.body.total).toBe(1);

    const other = await h.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.cfo! });
    expect(other.status).toBe(404);
    const otherList = await h.call('GET', '/portal/connections', { token: tokens.cfo! });
    expect(otherList.body.items).toHaveLength(0);
  });

  it('opens the PDF inline for printing and as a download, audit-logged', async () => {
    const inline = await h.call('GET', `/portal/connections/${connectionId}/papers/uuid-1/pdf`, { token: tokens.accountant!, raw: true });
    expect(inline.status).toBe(200);
    expect(String(inline.body)).toContain('%PDF-');
    expect(String(inline.headers?.['content-disposition'])).toContain('inline');
    const download = await h.call('GET', `/portal/connections/${connectionId}/papers/uuid-1/pdf?download=1`, { token: tokens.accountant!, raw: true });
    expect(String(download.headers?.['content-disposition'])).toContain('attachment');
    const missing = await h.call('GET', `/portal/connections/${connectionId}/papers/uuid-9/pdf`, { token: tokens.accountant! });
    expect(missing.status).toBe(404);

    const audit = await h.pool.query(
      `SELECT action FROM audit_log WHERE entity = 'portal_connection' AND entity_id = $1 ORDER BY at`,
      [connectionId],
    );
    const actions = audit.rows.map((r: { action: string }) => r.action);
    expect(actions).toContain('portal_connect');
    expect(actions).toContain('portal_list_papers');
    expect(actions).toContain('portal_open_pdf');
  });

  it('a factory that is not yours cannot be connected for', async () => {
    // The employee belongs to BNF only; connecting for RNF is refused before
    // any sign-in is attempted, so no password is sent or stored.
    const loginsBefore = portalFaults.logins;
    const refused = await h.call('POST', '/portal/connections', {
      token: tokens.employee!,
      body: { username: 'portal.user', password: 'portal-password', environment: 'preproduction', siteId: h.sites.F2 },
    });
    expect(refused.status).toBe(403);
    expect(portalFaults.logins).toBe(loginsBefore);
    const list = await h.call('GET', '/portal/connections', { token: tokens.employee! });
    expect(list.body.items).toHaveLength(0);
  });

  it('reconnecting the same company updates the one connection instead of duplicating it', async () => {
    const again = await h.call('POST', '/portal/connections', {
      token: tokens.accountant!,
      body: { username: 'portal.user', password: 'portal-password', environment: 'preproduction', siteId: h.sites.F1 },
    });
    expect(again.status, JSON.stringify(again.body)).toBe(201);
    expect(again.body.id).toBe(connectionId);
    const list = await h.call('GET', '/portal/connections', { token: tokens.accountant! });
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].lastError).toBeNull();
    expect(list.body.items[0].lastCheckedAt).toBeTruthy();
  });

  it('a token that dies early is signed in again once, for the list and for the PDF', async () => {
    const loginsBefore = portalFaults.logins;
    portalFaults.documents401 = true;
    const papers = await h.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.accountant! });
    expect(papers.status).toBe(200);
    expect(papers.body.total).toBe(3);
    expect(portalFaults.logins).toBe(loginsBefore + 1);

    portalFaults.pdf401 = true;
    const pdf = await h.call('GET', `/portal/connections/${connectionId}/papers/uuid-1/pdf`, { token: tokens.accountant!, raw: true });
    expect(pdf.status).toBe(200);
    expect(String(pdf.body)).toContain('%PDF-');
    expect(portalFaults.logins).toBe(loginsBefore + 2);
  });

  it('a portal failure that is not an expired sign-in is answered honestly, not retried into success', async () => {
    portalFaults.documents500 = true;
    const papers = await h.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.accountant! });
    expect(papers.status).toBe(409);
    portalFaults.pdf500 = true;
    const pdf = await h.call('GET', `/portal/connections/${connectionId}/papers/uuid-1/pdf`, { token: tokens.accountant! });
    expect(pdf.status).toBe(409);
    // The connection itself survives a portal outage and reads again after it.
    const after = await h.call('GET', `/portal/connections/${connectionId}/papers`, { token: tokens.accountant! });
    expect(after.status).toBe(200);
    expect(after.body.total).toBe(3);
  });

  it('disconnect removes the sealed password', async () => {
    const gone = await h.call('DELETE', `/portal/connections/${connectionId}`, { token: tokens.accountant! });
    expect(gone.status).toBe(204);
    const list = await h.call('GET', '/portal/connections', { token: tokens.accountant! });
    expect(list.body.items).toHaveLength(0);
  });
});

describe('item 8: archive filter gaps', () => {
  it('date range, filed range, mine, has-files, sort and full-data search', async () => {
    const mk = (title: string, docDate: string, typeCode: string) =>
      h.call('POST', '/archive/items', {
        token: tokens.cfo!,
        body: { siteId: h.sites.F1, typeCode, title, docDate, referenceNo: `REF-${title}` },
      });
    const a = await mk('Alpha cartons', '2024-03-10', 'CDV');
    const b = await mk('Beta film', '2026-03-10', 'PCV');
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);

    const range = await h.call('GET', '/archive/items?date_from=2026-01-01&date_to=2026-12-31&type=PCV', { token: tokens.cfo! });
    expect(range.body.items.map((x: { title: string }) => x.title)).toEqual(['Beta film']);
    const yearRange = await h.call('GET', '/archive/items?date_from=2024-01-01&date_to=2024-12-31', { token: tokens.cfo! });
    expect(yearRange.body.items.some((x: { title: string }) => x.title === 'Alpha cartons')).toBe(true);
    const mine = await h.call('GET', '/archive/items?mine=1', { token: tokens.cfo! });
    expect(mine.body.total).toBeGreaterThanOrEqual(2);
    const notMine = await h.call('GET', `/archive/items?creator_id=${h.ids.accountant}`, { token: tokens.cfo! });
    expect(notMine.body.items.some((x: { title: string }) => x.title === 'Alpha cartons')).toBe(false);
    const noFiles = await h.call('GET', '/archive/items?has_files=0&q=Alpha', { token: tokens.cfo! });
    expect(noFiles.body.total).toBe(1);
    const withFiles = await h.call('GET', '/archive/items?has_files=1&q=Alpha', { token: tokens.cfo! });
    expect(withFiles.body.total).toBe(0);
    const byTypeText = await h.call('GET', '/archive/items?q=PCV', { token: tokens.cfo! });
    expect(byTypeText.body.items.some((x: { title: string }) => x.title === 'Beta film')).toBe(true);
    const sorted = await h.call('GET', '/archive/items?sort=title&q=cartons', { token: tokens.cfo! });
    expect(sorted.status).toBe(200);
    const badRange = await h.call('GET', '/archive/items?date_from=2026-12-31&date_to=2026-01-01', { token: tokens.cfo! });
    expect(badRange.status).toBeGreaterThanOrEqual(400);
  });
});
