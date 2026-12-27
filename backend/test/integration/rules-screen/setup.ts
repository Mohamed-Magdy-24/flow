import { afterAll, beforeAll } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const ctx = { h: undefined as unknown as Harness, cfo: '', gm: '', employee: '', docId: '' };

beforeAll(async () => {
  ctx.h = await startHarness();
  ctx.cfo = await ctx.h.login('cfo');
  ctx.gm = await ctx.h.login('gm');
  ctx.employee = await ctx.h.login('employee');
  const r = await ctx.h.call('POST', '/documents', {
    token: ctx.employee,
    body: { typeCode: 'CDV', siteId: ctx.h.sites.F1, summary: 'Rules screen', amount: '400.00', currency: 'EGP', payload: { payee: 'Acme', paymentMethod: 'cash', purpose: 'Test' } },
  });
  ctx.docId = r.body.id;
}, 120_000);
afterAll(async () => {
  await ctx.h?.stop();
});
// Maker-checker: deleting a deny is an expansion, so the GM checks the CFO's removal.
export const removeRule = async (id: string) => {
  const r = await ctx.h.call('DELETE', `/rules/${id}`, { token: ctx.cfo });
  if (r.status === 202) await ctx.h.call('POST', `/privilege-changes/${r.body.privilegeChangeRequestId}/approve`, { token: ctx.gm, body: {} });
  return r;
};
export const hardDenyAmount = () => ({
  subject: { kind: 'everyone' },
  action: 'documents.viewAmount',
  resource: { kind: 'global' },
  effect: 'deny',
  hardDeny: true,
  note: 'Cost fields stay closed',
});
