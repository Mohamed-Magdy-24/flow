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

// Maker-checker: an expanding override waits (202); the GM checks the CFO's.
export const setOv = async (userKey: string, overrides: unknown[]) => {
  const r = await h.value.call('PUT', `/access/users/${h.value.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });
  if (r.status !== 202) return r;
  const approved = await h.value.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  return { ...r, status: approved.status === 200 ? 204 : approved.status };
};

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
