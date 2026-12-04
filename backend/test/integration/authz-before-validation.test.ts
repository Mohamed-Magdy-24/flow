import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
let employee = '';
let cfo = '';

beforeAll(async () => {
  h = await startHarness();
  employee = await h.login('employee');
  cfo = await h.login('cfo');
}, 180_000);
afterAll(async () => {
  await h?.stop();
});

const ID = '00000000-0000-4000-8000-000000000000';
const routes: [string, string][] = [
  ['POST', '/sites'],
  ['PATCH', `/sites/${ID}`],
  ['POST', '/users'],
  ['PUT', `/users/${ID}/roles`],
  ['PUT', `/users/${ID}/sites`],
  ['POST', '/admin/document-types'],
  ['PUT', `/admin/document-types/${ID}`],
  ['PUT', `/access/users/${ID}`],
  ['PUT', `/access/users/${ID}/capabilities`],
];

describe('authorization is checked before the body is validated', () => {
  for (const [method, path] of routes) {
    it(`${method} ${path}: no permission gives 403 even with a malformed body`, async () => {
      const r = await h.call(method, path, { token: employee, body: { nonsense: true } });
      expect(r.status).toBe(403);
    });
    it(`${method} ${path}: no token gives 401`, async () => {
      const r = await h.call(method, path, { body: { nonsense: true } });
      expect(r.status).toBe(401);
    });
  }
  it('an authorised caller still gets 422 for a malformed body', async () => {
    const r = await h.call('POST', '/users', { token: cfo, body: { nonsense: true } });
    expect(r.status).toBe(422);
  });
});
