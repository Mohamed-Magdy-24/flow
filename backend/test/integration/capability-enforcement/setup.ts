import { afterAll, beforeAll } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const ctx = { h: undefined as unknown as Harness, docId: '', attId: '' };
export const tokens: Record<string, string> = {};

beforeAll(async () => {
  ctx.h = await startHarness();
  for (const key of ['cfo', 'gm', 'employee', 'employee2', 'deptmanager']) tokens[key] = await ctx.h.login(key);
  const r = await ctx.h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: ctx.h.sites.F1, summary: 'Enforcement test', amount: '90.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
  });
  ctx.docId = r.body.id;
  ctx.attId = (await upload(tokens.employee!, 'a.txt')).body.id;
}, 180_000);

afterAll(async () => {
  await ctx.h?.stop();
});

export async function uploadTo(docIdArg: string, token: string, name: string) {
  const b = '----flowb';
  const payload = [`--${b}`, `Content-Disposition: form-data; name="file"; filename="${name}"`, 'Content-Type: text/plain', '', 'hello', `--${b}--`, ''].join('\r\n');
  const res = await ctx.h.app.inject({ method: 'POST', url: `/api/v1/documents/${docIdArg}/attachments`, headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${b}` }, payload });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
}
export const upload = (token: string, name: string) => uploadTo(ctx.docId, token, name);
export const download = (token: string) => ctx.h.call('GET', `/attachments/${ctx.attId}/download`, { token, raw: true });
// Maker-checker: an expanding override waits (202); the GM checks the CFO's.
export const setOv = async (userKey: string, overrides: unknown[]) => {
  const r = await ctx.h.call('PUT', `/access/users/${ctx.h.ids[userKey]}/capabilities`, { token: tokens.cfo!, body: { overrides } });
  if (r.status !== 202) return r;
  const approved = await ctx.h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
  return { ...r, status: approved.status === 200 ? 204 : approved.status };
};

export const submit = async (id: string, as: string) => {
  const d = await ctx.h.call('GET', `/documents/${id}`, { token: tokens[as]! });
  return ctx.h.call('POST', `/documents/${id}/submit`, { token: tokens[as]!, body: { version: d.body.version } });
};
export const visibleIds = async (as: string): Promise<string[]> => (await ctx.h.call('GET', '/documents?scope=visible', { token: tokens[as]! })).body.items.map((x: { id: string }) => x.id);
export const createCdv = async (as: string, siteId: string, summary: string) => {
  const r = await ctx.h.call('POST', '/documents', {
    token: tokens[as]!,
    body: { typeCode: 'CDV', siteId, summary, amount: '10.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
  });
  return r.body.id as string;
};
