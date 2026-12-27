import { afterAll, beforeAll } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const tokens: Record<string, string> = {};

beforeAll(async () => {
  h.value = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'employee2', 'deptmanager', 'finance', 'accountant']) tokens[key] = await h.value.login(key);
}, 180_000);

afterAll(async () => {
  await h.value?.stop();
});

export const setOv = (userKey: string, overrides: unknown[]) => h.value.call('PUT', `/access/users/${h.value.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });

export async function draft(as = 'employee', extra: Record<string, unknown> = {}) {
  const r = await h.value.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode: 'CDV', siteId: h.value.sites.F1, summary: 'Granular test', amount: '120.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' }, ...extra },
  });
  return r;
}

export async function submit(id: string, as = 'employee') {
  const d = await h.value.call('GET', `/documents/${id}`, { token: tokens[as]! });
  return h.value.call('POST', `/documents/${id}/submit`, { token: tokens[as]!, body: { version: d.body.version } });
}
