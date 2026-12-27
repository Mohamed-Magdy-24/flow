import { describe, expect, it } from 'vitest';
import { h, connections, tokens, paperId } from './person-who-has-not-connected.js';

describe('a connection shared with one person', () => {
  let shareId = '';

  it('works for the person it was shared with, and says whose it is', async () => {
    const shared = await h.value.call('POST', `/integrations/${connections.accountant}/shares`, {
      token: tokens.accountant!,
      body: { subjectKind: 'user', userId: h.value.ids.employee! },
    });
    expect(shared.status).toBe(201);
    shareId = shared.body.id as string;

    const me = await h.value.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.integrations).toMatchObject({ canConnect: true, usable: 1, sendable: 1 });

    const usable = await h.value.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(usable.body.items).toHaveLength(1);
    expect(usable.body.items[0].mine).toBe(false);
    expect(usable.body.items[0].owner.name).toBe('Amal Accountant');
    expect(usable.body.items[0].sharedWithMe.sharedBy.name).toBe('Amal Accountant');

    // The person using somebody else's connection sees that they are using it, on the paper itself.
    const detail = await h.value.call('GET', `/documents/${paperId.value}`, { token: tokens.employee! });
    expect(detail.body.connections).toHaveLength(1);
    expect(detail.body.connections[0]).toMatchObject({ id: connections.accountant, mine: false, ownerName: 'Amal Accountant' });

    const sent = await h.value.call('POST', `/documents/${paperId.value}/integrations/${connections.accountant}/send`, { token: tokens.employee! });
    expect(sent.status).toBe(202);
    expect(sent.body.queued).toBe(1);

    // The use is written down with both names on it: who used it, whose connection it was, for what.
    const log = await h.value.call('GET', '/integrations/calls?direction=outbound', { token: tokens.accountant! });
    const use = log.body.items.find((c: { event: string; documentId: string | null }) => c.event === 'document.send' && c.documentId === paperId.value);
    expect(use).toBeTruthy();
    expect(use.actor.name).toBe('Hana Employee');
    expect(use.owner.name).toBe('Amal Accountant');
    expect(use.viaShareId).toBe(shareId);
    expect(use.state).toBe('pending');
    expect(JSON.stringify(use.request)).toContain('Courier invoice');

    // The person it was shared with does not get to change it.
    const edit = await h.value.call('POST', `/integrations/${connections.accountant}/tokens`, { token: tokens.employee!, body: { label: 'mine now' } });
    expect(edit.status).toBe(403);
  });

  it('does not work for anybody else, and a role share opens it for the role alone', async () => {
    const notShared = await h.value.call('POST', `/documents/${paperId.value}/integrations/${connections.accountant}/send`, { token: tokens.deptmanager! });
    expect(notShared.status).toBe(403);
    expect(notShared.body.error.message).toContain('not yours and has not been shared with you');

    const byRole = await h.value.call('POST', `/integrations/${connections.accountant}/shares`, {
      token: tokens.accountant!,
      body: { subjectKind: 'role', role: 'treasury_officer' },
    });
    expect(byRole.status).toBe(201);
    const officer = await h.value.call('GET', '/integrations/usable', { token: tokens.treasuryofficer! });
    expect(officer.body.items.map((c: { id: string }) => c.id)).toEqual([connections.accountant]);
    expect(officer.body.items[0].sharedWithMe.subject).toBe('role');
    expect(officer.body.items[0].sharedWithMe.subjectLabel).toBe('treasury_officer');
    // The department manager holds no such role and still has nothing.
    expect((await h.value.call('GET', '/integrations/usable', { token: tokens.deptmanager! })).body.items).toEqual([]);

    const byFactory = await h.value.call('POST', `/integrations/${connections.accountant}/shares`, {
      token: tokens.accountant!,
      body: { subjectKind: 'site', siteId: h.value.sites.F2 },
    });
    expect(byFactory.status).toBe(201);
    // A person in that factory can use it; a person in the other factory still cannot.
    expect((await h.value.call('GET', '/integrations/usable', { token: tokens.employee2! })).body.items).toHaveLength(1);
    expect((await h.value.call('GET', '/integrations/usable', { token: tokens.deptmanager! })).body.items).toEqual([]);
  });

  it('stops working the moment the share is revoked, and the call waiting on it stops with it', async () => {
    const revoked = await h.value.call('DELETE', `/integrations/${connections.accountant}/shares/${shareId}`, { token: tokens.accountant! });
    expect(revoked.status).toBe(200);
    expect(revoked.body.stopped).toBe(1);

    const me = await h.value.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.integrations.usable).toBe(0);
    expect((await h.value.call('GET', '/integrations/usable', { token: tokens.employee! })).body.items).toEqual([]);

    const again = await h.value.call('POST', `/documents/${paperId.value}/integrations/${connections.accountant}/send`, { token: tokens.employee! });
    expect(again.status).toBe(403);
    const detail = await h.value.call('GET', `/documents/${paperId.value}`, { token: tokens.employee! });
    expect(detail.body.connections).toEqual([]);

    // The call queued through that share is a dead letter that says which share stopped it.
    const call = await h.value.pool.query(`SELECT state, error FROM integration_calls WHERE document_id = $1 AND event = 'document.send'`, [paperId.value]);
    expect(call.rows[0].state).toBe('dead');
    expect(call.rows[0].error).toBe('share_revoked');

    const shares = await h.value.call('GET', `/integrations/${connections.accountant}/shares`, { token: tokens.accountant! });
    const closed = shares.body.items.find((s: { id: string }) => s.id === shareId);
    expect(closed.revokedAt).not.toBeNull();
  });
});
