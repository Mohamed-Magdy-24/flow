import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll } from 'vitest';
import { ntowfV2 } from '../../../src/domain/ntlm.js';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

export const nav: { value: Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse> } = { value: undefined as unknown as Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse> };

export const portal: { value: Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse> } = { value: undefined as unknown as Server<typeof import("http").IncomingMessage, typeof import("http").ServerResponse> };

export const navBase: { value: string } = { value: '' };

export const seenAuth: string[] = [];

export const portalFaults = { documents401: false, pdf401: false, documents500: false, pdf500: false, logins: 0 };

export const BASIC_RECORDS = [
  { No: 'PI-100', Description: 'Cartons from supplier A', Posting_Date: '2026-11-02', Document_Type: 'Invoice', Amount: 12500 },
  { No: 'PI-101', Description: 'Film rolls', Posting_Date: '2026-12-01', Document_Type: 'Invoice', Amount: 800 },
  { No: 'CM-7', Description: 'Damaged cartons returned', Posting_Date: '2025-06-15', Document_Type: 'Credit Memo', Amount: -300 },
];

export const NTLM_RECORDS = [BASIC_RECORDS[0]];

export const SERVER_CHALLENGE = Buffer.from('0123456789abcdef', 'hex');

export function challengeMessage(): string {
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

export function verifyType3(base64: string): boolean {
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

export const PORTAL_PAPERS = [
  { uuid: 'uuid-1', internalId: 'INV-1', type: 'i', status: 'Valid', issueDate: '2026-12-01', receiverName: 'Buyer One', totalAmount: '1140.00', currency: 'EGP' },
  { uuid: 'uuid-2', internalId: 'INV-2', type: 'i', status: 'Valid', issueDate: '2025-05-20', receiverName: 'Buyer Two', totalAmount: '570.00', currency: 'EGP' },
  { uuid: 'uuid-3', internalId: 'CN-1', type: 'c', status: 'Valid', issueDate: '2026-12-05', receiverName: 'Buyer One', totalAmount: '-114.00', currency: 'EGP' },
];

beforeAll(async () => {
  nav.value = createServer((req, res) => {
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
  await new Promise<void>((resolve) => nav.value.listen(0, '127.0.0.1', resolve));
  navBase.value = `http://127.0.0.1:${(nav.value.address() as { port: number }).port}/DynamicsNAV/OData`;

  portal.value = createServer((req, res) => {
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
  await new Promise<void>((resolve) => portal.value.listen(0, '127.0.0.1', resolve));
  const portalBase = `http://127.0.0.1:${(portal.value.address() as { port: number }).port}`;

  h.value = await startHarness({ ETA_PORTAL_BASE_URL: portalBase });
  for (const key of ['cfo', 'accountant', 'employee']) tokens[key] = await h.value.login(key);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
  await Promise.all([
    new Promise<void>((resolve) => nav.value.close(() => resolve())),
    new Promise<void>((resolve) => portal.value.close(() => resolve())),
  ]);
});
