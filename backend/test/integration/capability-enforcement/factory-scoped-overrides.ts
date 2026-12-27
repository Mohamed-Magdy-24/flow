import { describe, expect, it } from 'vitest';
import { ctx, tokens, setOv, submit, visibleIds, createCdv, uploadTo } from './setup.js';

describe('factory-scoped overrides', () => {
  it('files.download denied in one factory only blocks downloads there', async () => {
    // Give the employee access to both factories so the contrast is visible.
    const accessGrant = await ctx.h.call('PUT', `/access/users/${ctx.h.ids.employee}`, { token: tokens.cfo!, body: { typeCodes: ['CDV'], siteIds: [ctx.h.sites.F1, ctx.h.sites.F2] } });
    expect(accessGrant.status).toBe(202);
    expect((await ctx.h.call('POST', `/privilege-changes/${accessGrant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    try {
      const f1Doc = await createCdv('employee', ctx.h.sites.F1, 'Scoped deny F1');
      const f2Doc = await createCdv('employee', ctx.h.sites.F2, 'Scoped deny F2');
      const f1Att = (await uploadTo(f1Doc, tokens.employee!, 'f1.txt')).body.id;
      const f2Att = (await uploadTo(f2Doc, tokens.employee!, 'f2.txt')).body.id;
      const dl = (att: string) => ctx.h.call('GET', `/attachments/${att}/download`, { token: tokens.employee!, raw: true });
      expect((await dl(f1Att)).status).toBe(200);
      expect((await dl(f2Att)).status).toBe(200);
      expect((await setOv('employee', [{ key: 'files.download', effect: 'deny', siteId: ctx.h.sites.F1 }])).status).toBe(204);
      expect((await dl(f1Att)).status).toBe(403);
      expect((await dl(f2Att)).status).toBe(200);
      expect((await setOv('employee', [])).status).toBe(204);
      expect((await dl(f1Att)).status).toBe(200);
    } finally {
      await setOv('employee', []);
      // Restore the employee's original single-factory access.
      await ctx.h.call('PUT', `/access/users/${ctx.h.ids.employee}`, { token: tokens.cfo!, body: { typeCodes: ['CDV'], siteIds: [ctx.h.sites.F1] } });
    }
  });

  it('a factory-scoped visibility allow opens exactly that factory\u2019s documents', async () => {
    const f2Doc = await createCdv('employee2', ctx.h.sites.F2, 'Scoped visibility F2');
    expect((await submit(f2Doc, 'employee2')).status).toBe(204);
    // A department manager who raises a paper their own stage holds can no longer send it - nobody may
    // approve a paper they raised - so this stage is given a second holder. The paper still has to be
    // invisible to the employee until the allow below, which is what this test is about.
    const cdvStage = (await ctx.h.call('GET', '/rules/stages', { token: tokens.cfo! })).body.items.find((s: { typeCodes: string[] }) => s.typeCodes.includes('CDV'));
    const grant = await ctx.h.call('POST', '/rules', {
      token: tokens.cfo!,
      body: { subject: { kind: 'person', userId: ctx.h.ids.accountant }, action: 'documents.approve', resource: { kind: 'step', stepId: cdvStage.id }, effect: 'allow' },
    });
    // Maker-checker: the allow waits for the GM; the applied rule id comes back on approval.
    expect(grant.status, JSON.stringify(grant.body)).toBe(202);
    const checked = await ctx.h.call('POST', `/privilege-changes/${grant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} });
    expect(checked.status).toBe(200);
    grant.body.id = checked.body.result.id;
    const f1Doc = await createCdv('deptmanager', ctx.h.sites.F1, 'Scoped visibility F1');
    expect((await submit(f1Doc, 'deptmanager')).status).toBe(204);
    await ctx.h.call('DELETE', `/rules/${grant.body.id}`, { token: tokens.cfo! });
    expect(await visibleIds('employee')).not.toContain(f2Doc);
    expect(await visibleIds('employee')).not.toContain(f1Doc);
    expect((await setOv('employee', [{ key: 'visibility.otherFactories', effect: 'allow', siteId: ctx.h.sites.F2 }])).status).toBe(204);
    const scoped = await visibleIds('employee');
    expect(scoped).toContain(f2Doc);
    expect(scoped).not.toContain(f1Doc); // own factory is not widened
    expect((await setOv('employee', [{ key: 'visibility.otherFactories', effect: 'allow' }])).status).toBe(204);
    const global = await visibleIds('employee');
    expect(global).toContain(f2Doc);
    expect(global).toContain(f1Doc);
    expect((await setOv('employee', [])).status).toBe(204);
  });
});
