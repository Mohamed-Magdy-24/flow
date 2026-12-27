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
