import { describe, expect, it } from 'vitest';
import { ctx, tokens, setOv } from './setup.js';

describe('DM scope through the capability layer', () => {
  const openDm = (as: string, target: string) => ctx.h.call('POST', '/dm/conversations', { token: tokens[as]!, body: { userId: ctx.h.ids[target] } });

  it('denying communication.dmAnyone reduces a manager to messaging managers only', async () => {
    expect((await openDm('deptmanager', 'cfo')).status).toBe(201);
    expect((await setOv('deptmanager', [{ key: 'communication.dmAnyone', effect: 'deny' }])).status).toBe(204);
    const shared = await ctx.h.call('POST', '/dm/conversations', { token: tokens.deptmanager!, body: { userId: ctx.h.ids.employee } });
    expect(shared.status).toBe(403); // same factory, but the target is not a manager
    expect((await openDm('deptmanager', 'gm')).status).toBe(201); // managers stay reachable
    expect((await setOv('deptmanager', [])).status).toBe(204);
    expect((await openDm('deptmanager', 'employee')).status).toBe(201);
  });

  it('allowing communication.dmAnyone and communication.dmCrossSite opens the same rules for a standard user', async () => {
    expect((await openDm('employee', 'employee2')).status).toBe(403); // no shared factory
    expect((await setOv('employee', [{ key: 'communication.dmAnyone', effect: 'allow' }])).status).toBe(204);
    expect((await openDm('employee', 'employee2')).status).toBe(403); // still no shared factory
    expect((await setOv('employee', [{ key: 'communication.dmAnyone', effect: 'allow' }, { key: 'communication.dmCrossSite', effect: 'allow' }])).status).toBe(204);
    expect((await openDm('employee', 'employee2')).status).toBe(201);
    expect((await setOv('employee', [])).status).toBe(204);
  });
});

describe('newly enforced: documents.create, documents.approve, visibility.pipeline', () => {
  it('documents.create: allowed by default, a deny blocks new drafts, clearing restores', async () => {
    const mk = () => ctx.h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'CDV', siteId: ctx.h.sites.F1, summary: 'Create gate', amount: '10.00', currency: 'EGP', payload: { payee: 'X', paymentMethod: 'cash', purpose: 'Gate' } } });
    expect((await mk()).status).toBe(201);
    expect((await setOv('employee', [{ key: 'documents.create', effect: 'deny' }])).status).toBe(204);
    expect((await mk()).status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await mk()).status).toBe(201);
  });

  it('visibility.pipeline: the approval queue shows by default, a deny hides it, document pages still open', async () => {
    expect((await ctx.h.call('GET', '/inbox', { token: tokens.deptmanager! })).status).toBe(200);
    expect((await setOv('deptmanager', [{ key: 'visibility.pipeline', effect: 'deny' }])).status).toBe(204);
    expect((await ctx.h.call('GET', '/inbox', { token: tokens.deptmanager! })).status).toBe(403);
    expect((await ctx.h.call('GET', '/documents', { token: tokens.deptmanager! })).status).toBe(200);
    expect((await setOv('deptmanager', [])).status).toBe(204);
    expect((await ctx.h.call('GET', '/inbox', { token: tokens.deptmanager! })).status).toBe(200);
  });

  it('documents.approve: a deny blocks acting on a step the role holds, clearing restores', async () => {
    const r = await ctx.h.call('POST', '/documents', { token: tokens.employee!, body: { typeCode: 'CDV', siteId: ctx.h.sites.F1, summary: 'Approve gate', amount: '20.00', currency: 'EGP', payload: { payee: 'Y', paymentMethod: 'cash', purpose: 'Gate' } } });
    expect(r.status).toBe(201);
    const id = r.body.id as string;
    const d0 = await ctx.h.call('GET', `/documents/${id}`, { token: tokens.employee! });
    expect((await ctx.h.call('POST', `/documents/${id}/submit`, { token: tokens.employee!, body: { version: d0.body.version } })).status).toBe(204);
    const act = async () => {
      const d = await ctx.h.call('GET', `/documents/${id}`, { token: tokens.deptmanager! });
      return ctx.h.call('POST', `/documents/${id}/approve`, { token: tokens.deptmanager!, body: { version: d.body.version } });
    };
    expect((await setOv('deptmanager', [{ key: 'documents.approve', effect: 'deny' }])).status).toBe(204);
    expect((await act()).status).toBe(403);
    expect((await setOv('deptmanager', [])).status).toBe(204);
    expect((await act()).status).toBe(204);
  });
});
