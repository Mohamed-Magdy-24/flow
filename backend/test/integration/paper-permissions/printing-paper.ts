import { describe, expect, it } from 'vitest';
import { PAPER_PERMISSION, PAPER_PERMISSION_KINDS, type PaperGrantInput } from '../../../src/domain/paper-permissions.js';
import { idOf, setAccess, h, submit, tokens, setRights } from './paper-permission-catalog.js';

describe('printing a paper', () => {
  it('gives a clean sheet and records every copy, and stops when the right is taken away', async () => {
    const employee = await idOf('employee');
    await setAccess(employee, { typeCodes: ['PPX'], siteIds: [h.value.sites.F1] });
    const id = await submit('PPX');

    const sheet = await h.value.call('GET', `/documents/${id}/print-sheet`, { token: tokens.employee! });
    expect(sheet.status).toBe(200);
    expect(sheet.body.detail.number).toBeTruthy();
    expect(sheet.body.detail.siteCode).toBe('BNF');
    expect(sheet.body.typeNameEn).toContain('PPX');
    expect(sheet.body.signatures).toEqual([]);

    expect((await h.value.call('POST', `/documents/${id}/prints`, { token: tokens.employee!, body: { copy: 'soft' } })).status).toBe(201);
    expect((await h.value.call('POST', `/documents/${id}/prints`, { token: tokens.employee!, body: { copy: 'hard' } })).status).toBe(201);
    const log = await h.value.call('GET', `/documents/${id}/prints`, { token: tokens.employee! });
    expect(log.body.items.map((x: { copy: string; userName: string; siteCode: string }) => `${x.copy}:${x.userName}:${x.siteCode}`)).toEqual([
      'hard:Hana Employee:BNF',
      'soft:Hana Employee:BNF',
    ]);

    const audit = await h.value.pool.query(`SELECT action, after FROM audit_log WHERE entity_id = $1 AND action = 'printed'`, [id]);
    expect(audit.rows).toHaveLength(2);
    expect(audit.rows[0].after).toMatchObject({ copy: 'soft' });

    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.create, siteId: h.value.sites.F1 }])).status).toBe(200);
    expect((await h.value.call('GET', `/documents/${id}/print-sheet`, { token: tokens.employee! })).status).toBe(403);
    expect((await h.value.call('POST', `/documents/${id}/prints`, { token: tokens.employee!, body: { copy: 'hard' } })).status).toBe(403);
    // The record of what was printed stays readable to anyone who can open the paper.
    expect((await h.value.call('GET', `/documents/${id}/prints`, { token: tokens.employee! })).status).toBe(200);
  });

  it('refuses a paper the account cannot see at all, whatever it may print elsewhere', async () => {
    const employee = await idOf('employee');
    await setAccess(employee, { typeCodes: ['PPX'], siteIds: [h.value.sites.F1] });
    const id = await submit('PPX');
    expect((await h.value.call('GET', `/documents/${id}/print-sheet`, { token: tokens.employee! })).status).toBe(200);
    // The RNF factory manager holds printing in RNF; this paper belongs to a factory they cannot see.
    expect((await h.value.call('GET', `/documents/${id}/print-sheet`, { token: tokens.factorymanager2! })).status).toBe(404);
  });
});

describe('who may set the rights', () => {
  it('shows the finance manager the kinds, the factories and everyone with their rights', async () => {
    const r = await h.value.call('GET', '/access/paper-permissions', { token: tokens.finance! });
    expect(r.status).toBe(200);
    expect(r.body.kinds.map((k: { code: string }) => k.code)).toEqual(PAPER_PERMISSION_KINDS.map((k) => k.code));
    expect(r.body.sites.map((s: { code: string }) => s.code)).toEqual(['BNF', 'RNF']);
    const employee = (r.body.users as { fullName: string; grants: unknown[] }[]).find((u) => u.fullName === 'Hana Employee');
    expect(employee?.grants.length).toBeGreaterThan(0);
  });

  it('refuses an account without the access capability, and refuses a right that makes no sense', async () => {
    const employee = await idOf('employee');
    expect((await h.value.call('GET', '/access/paper-permissions', { token: tokens.employee! })).status).toBe(403);
    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.print, siteId: h.value.sites.F1 }], tokens.employee!)).status).toBe(403);

    expect((await setRights(employee, [{ permission: 'papers.approve', siteId: h.value.sites.F1 }])).status).toBe(422);
    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.send, siteId: h.value.sites.F1 }])).status).toBe(422);
    expect((await setRights(employee, [{ permission: PAPER_PERMISSION.send, siteId: h.value.sites.F1, counterpartSiteId: h.value.sites.F1 }])).status).toBe(422);
  });

  it('keeps an approving account out of the finance manager reach, and audits the change', async () => {
    const cfo = await idOf('cfo');
    // A subset of the rights the CFO already holds: restrictive, so it lands at once
    // (an added right for a top approver would wait for an administrator checker).
    const theirs: PaperGrantInput[] = [{ permission: PAPER_PERMISSION.receive, siteId: h.value.sites.F1 }];
    expect((await setRights(cfo, theirs, tokens.finance!)).status).toBe(403);
    expect((await setRights(cfo, theirs, tokens.gm!)).status).toBe(200);

    const audit = await h.value.pool.query(`SELECT before, after FROM audit_log WHERE entity = 'user_paper_permissions' AND entity_id = $1 ORDER BY seq DESC LIMIT 1`, [cfo]);
    expect(audit.rows[0].after).toMatchObject({ grants: theirs });
    expect((audit.rows[0].before as { grants: unknown[] }).grants.length).toBeGreaterThan(0);
  });
});

describe('paper rights sent to the access endpoint', () => {
  // The field used to be accepted and dropped, so a screen could report success while the grants
  // stayed empty. It is now refused with the field named.
  it('are refused with the field named instead of silently dropped', async () => {
    const employee = await idOf('employee');
    const r = await h.value.call('PUT', `/access/users/${employee}`, {
      token: tokens.cfo!,
      body: { typeCodes: [], siteIds: [h.value.sites.F1], paperPermissions: [{ permission: 'create', siteId: h.value.sites.F1 }] },
    });
    expect(r.status).toBe(422);
    expect(JSON.stringify(r.body)).toContain('paperPermissions');
  });
});
