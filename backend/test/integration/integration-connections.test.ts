import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Principal } from '../../src/domain/authorization.js';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};
/** The connection each person made, and the paper an ordinary user sends through a shared one. */
const connections: Record<string, string> = {};
let paperId = '';

const SECRET = 'eta-account-secret-value';

/**
 * A connection belongs to the person who made it. This suite is the evidence for that: what a person
 * without one sees, what a person with one sees, what a share opens and what revoking it closes, what
 * stopping a person's connection does to their automations and to their papers, and that no API hands a
 * secret to anybody, an administrator included.
 */
beforeAll(async () => {
  h = await startHarness({ INTEGRATION_SECRET_KEY: 'test-integration-key-0123456789' });
  for (const key of ['cfo', 'gm', 'accountant', 'accountsadmin', 'employee', 'employee2', 'treasuryofficer', 'deptmanager', 'supervisor']) {
    tokens[key] = await h.login(key);
  }
  // Two people allowed to connect an account of their own. The right is the installation's existing one:
  // the people who configure integrations, granted here to two accountants so the two-ETA-accounts case is real.
  for (const key of ['accountant', 'accountsadmin']) {
    const granted = await h.call('PUT', `/access/users/${h.ids[key]}/capabilities`, {
      token: tokens.cfo!,
      body: { overrides: [{ key: 'admin.integrations', effect: 'allow' }] },
    });
    expect(granted.status, `grant for ${key}`).toBe(204);
  }
  // Both accountants call theirs ETA: a code is unique for a person, not for the installation.
  for (const [key, nameEn, nameAr] of [
    ['accountant', 'ETA e-invoice', 'الفاتورة الإلكترونية'],
    ['accountsadmin', 'ETA e-invoice', 'الفاتورة الإلكترونية'],
    ['cfo', 'NAV', 'ناف'],
  ] as const) {
    const created = await h.call('POST', '/integrations', { token: tokens[key]!, body: { code: 'ETA', nameEn, nameAr, enabled: true } });
    expect(created.status, `create for ${key}`).toBe(201);
    connections[key] = created.body.id as string;
  }
  // The accountant's connection has an outbound address and a sealed secret, and it is theirs.
  const endpoint = await h.call('POST', `/integrations/${connections.accountant}/endpoints`, {
    token: tokens.accountant!,
    body: { direction: 'outbound', url: 'https://eta.example.invalid/invoice', method: 'POST', headers: {}, bodyTemplate: '{"document":"{{document.number}}","summary":"{{document.summary}}"}', timeoutMs: 1000, secret: SECRET },
  });
  expect(endpoint.status).toBe(201);
  const second = await h.call('POST', `/integrations/${connections.accountsadmin}/endpoints`, {
    token: tokens.accountsadmin!,
    body: { direction: 'outbound', url: 'https://nav.example.invalid/hook', method: 'POST', headers: {}, bodyTemplate: '{"document":"{{document.id}}"}', timeoutMs: 1000, secret: 'nav-secret' },
  });
  expect(second.status).toBe(201);
  const third = await h.call('POST', `/integrations/${connections.cfo}/endpoints`, {
    token: tokens.cfo!,
    body: { direction: 'outbound', url: 'https://nav.example.invalid/cfo-hook', method: 'POST', headers: {}, bodyTemplate: '{"document":"{{document.id}}"}', timeoutMs: 1000 },
  });
  expect(third.status).toBe(201);
  // A paper the ordinary user owns, to send through somebody else's shared connection.
  const paper = await h.call('POST', '/documents', {
    token: tokens.employee!,
    body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Courier invoice', amount: '120.00', currency: 'EGP', payload: { payee: 'Delta Supplies', paymentMethod: 'cash', purpose: 'Courier' } },
  });
  expect(paper.status).toBe(201);
  paperId = paper.body.id as string;
  // Submitted, so the department manager can see it: a draft is its writer's alone.
  const version = (await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! })).body.version as number;
  const submitted = await h.call('POST', `/documents/${paperId}/submit`, { token: tokens.employee!, body: { version } });
  expect(submitted.status).toBe(204);
}, 180_000);

afterAll(async () => {
  await h?.stop();
});

describe('a person who has not connected anything', () => {
  it('may link their own account, and until they do is offered no connection on a paper', async () => {
    const me = await h.call('GET', '/me', { token: tokens.employee! });
    // Linking their own external account to a factory they reach is every
    // signed-in account's right (integrations.ownAccount); nothing is usable yet.
    expect(me.body.integrations).toMatchObject({ canConnect: true, usable: 0, sendable: 0 });
    // The installation has a sealing key, so the screen has nothing to warn about.
    expect(me.body.integrations.sealingAvailable).toBe(true);

    const usable = await h.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(usable.status).toBe(200);
    expect(usable.body.items).toEqual([]);

    const list = await h.call('GET', '/integrations', { token: tokens.employee! });
    expect(list.body.items).toEqual([]);

    // A company (unbound) connection is still an administrator's alone: the
    // own-account right covers a personal link to a factory they reach.
    const created = await h.call('POST', '/integrations', { token: tokens.employee!, body: { code: 'MINE', nameEn: 'Mine', nameAr: 'لي', enabled: true } });
    expect(created.status).toBe(403);
    expect(created.body.error.code).toBe('forbidden');

    // The paper carries no connection to send through, so the screen draws no button.
    const detail = await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! });
    expect(detail.body.connections).toEqual([]);

    // And reaching for somebody else's connection directly is refused, with a reason.
    const send = await h.call('POST', `/documents/${paperId}/integrations/${connections.accountant}/send`, { token: tokens.employee! });
    expect(send.status).toBe(403);
    expect(send.body.error.message).toContain('not yours and has not been shared with you');

    // Not shared and not an administrator: the connection is not even named to them.
    const stranger = await h.call('GET', `/integrations/${connections.accountant}`, { token: tokens.employee! });
    expect(stranger.status).toBe(404);
  });
});

describe('a person who has connected their own', () => {
  it('sees their own connection, and only their own data behind it', async () => {
    const me = await h.call('GET', '/me', { token: tokens.accountant! });
    expect(me.body.integrations.canConnect).toBe(true);
    expect(me.body.integrations.usable).toBe(1);
    expect(me.body.integrations.sendable).toBe(1);

    const list = await h.call('GET', '/integrations', { token: tokens.accountant! });
    const own = list.body.items.find((i: { id: string }) => i.id === connections.accountant);
    expect(own.mine).toBe(true);
    expect(own.owner.name).toBe('Amal Accountant');
    // The other accountant's connection is listed as somebody else's, and carries nothing of its contents.
    const other = list.body.items.find((i: { id: string }) => i.id === connections.accountsadmin);
    expect(other.mine).toBe(false);
    expect(other.owner.name).toBe('Adel Accounts Admin');

    const otherDetail = await h.call('GET', `/integrations/${connections.accountsadmin}`, { token: tokens.accountant! });
    expect(otherDetail.status).toBe(200);
    expect(otherDetail.body.full).toBe(false);
    expect(otherDetail.body.endpoints).toEqual([]);
    expect(otherDetail.body.tokens).toEqual([]);
    expect(JSON.stringify(otherDetail.body)).not.toContain(SECRET);

    // Changing somebody else's connection is refused, and the reason names the rule.
    const attempt = await h.call('POST', `/integrations/${connections.accountsadmin}/endpoints`, {
      token: tokens.accountant!,
      body: { direction: 'outbound', url: 'https://elsewhere.example.invalid/x', method: 'POST', headers: {}, timeoutMs: 1000 },
    });
    expect(attempt.status).toBe(403);
    expect(attempt.body.error.message).toContain('Only the person whose connection this is');

    // A paper of their own is offered their own connection, not anybody else's.
    const paper = await h.call('POST', '/documents', {
      token: tokens.accountant!,
      body: { typeCode: 'CDV', siteId: h.sites.F1, summary: 'Petty cash', amount: '40.00', currency: 'EGP', payload: { payee: 'Stationery', paymentMethod: 'cash', purpose: 'Pens' } },
    });
    const detail = await h.call('GET', `/documents/${paper.body.id}`, { token: tokens.accountant! });
    expect(detail.body.connections.map((c: { id: string }) => c.id)).toEqual([connections.accountant]);
  });
});

describe('a connection shared with one person', () => {
  let shareId = '';

  it('works for the person it was shared with, and says whose it is', async () => {
    const shared = await h.call('POST', `/integrations/${connections.accountant}/shares`, {
      token: tokens.accountant!,
      body: { subjectKind: 'user', userId: h.ids.employee! },
    });
    expect(shared.status).toBe(201);
    shareId = shared.body.id as string;

    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.integrations).toMatchObject({ canConnect: true, usable: 1, sendable: 1 });

    const usable = await h.call('GET', '/integrations/usable', { token: tokens.employee! });
    expect(usable.body.items).toHaveLength(1);
    expect(usable.body.items[0].mine).toBe(false);
    expect(usable.body.items[0].owner.name).toBe('Amal Accountant');
    expect(usable.body.items[0].sharedWithMe.sharedBy.name).toBe('Amal Accountant');

    // The person using somebody else's connection sees that they are using it, on the paper itself.
    const detail = await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! });
    expect(detail.body.connections).toHaveLength(1);
    expect(detail.body.connections[0]).toMatchObject({ id: connections.accountant, mine: false, ownerName: 'Amal Accountant' });

    const sent = await h.call('POST', `/documents/${paperId}/integrations/${connections.accountant}/send`, { token: tokens.employee! });
    expect(sent.status).toBe(202);
    expect(sent.body.queued).toBe(1);

    // The use is written down with both names on it: who used it, whose connection it was, for what.
    const log = await h.call('GET', '/integrations/calls?direction=outbound', { token: tokens.accountant! });
    const use = log.body.items.find((c: { event: string; documentId: string | null }) => c.event === 'document.send' && c.documentId === paperId);
    expect(use).toBeTruthy();
    expect(use.actor.name).toBe('Hana Employee');
    expect(use.owner.name).toBe('Amal Accountant');
    expect(use.viaShareId).toBe(shareId);
    expect(use.state).toBe('pending');
    expect(JSON.stringify(use.request)).toContain('Courier invoice');

    // The person it was shared with does not get to change it.
    const edit = await h.call('POST', `/integrations/${connections.accountant}/tokens`, { token: tokens.employee!, body: { label: 'mine now' } });
    expect(edit.status).toBe(403);
  });

  it('does not work for anybody else, and a role share opens it for the role alone', async () => {
    const notShared = await h.call('POST', `/documents/${paperId}/integrations/${connections.accountant}/send`, { token: tokens.deptmanager! });
    expect(notShared.status).toBe(403);
    expect(notShared.body.error.message).toContain('not yours and has not been shared with you');

    const byRole = await h.call('POST', `/integrations/${connections.accountant}/shares`, {
      token: tokens.accountant!,
      body: { subjectKind: 'role', role: 'treasury_officer' },
    });
    expect(byRole.status).toBe(201);
    const officer = await h.call('GET', '/integrations/usable', { token: tokens.treasuryofficer! });
    expect(officer.body.items.map((c: { id: string }) => c.id)).toEqual([connections.accountant]);
    expect(officer.body.items[0].sharedWithMe.subject).toBe('role');
    expect(officer.body.items[0].sharedWithMe.subjectLabel).toBe('treasury_officer');
    // The department manager holds no such role and still has nothing.
    expect((await h.call('GET', '/integrations/usable', { token: tokens.deptmanager! })).body.items).toEqual([]);

    const byFactory = await h.call('POST', `/integrations/${connections.accountant}/shares`, {
      token: tokens.accountant!,
      body: { subjectKind: 'site', siteId: h.sites.F2 },
    });
    expect(byFactory.status).toBe(201);
    // A person in that factory can use it; a person in the other factory still cannot.
    expect((await h.call('GET', '/integrations/usable', { token: tokens.employee2! })).body.items).toHaveLength(1);
    expect((await h.call('GET', '/integrations/usable', { token: tokens.deptmanager! })).body.items).toEqual([]);
  });

  it('stops working the moment the share is revoked, and the call waiting on it stops with it', async () => {
    const revoked = await h.call('DELETE', `/integrations/${connections.accountant}/shares/${shareId}`, { token: tokens.accountant! });
    expect(revoked.status).toBe(200);
    expect(revoked.body.stopped).toBe(1);

    const me = await h.call('GET', '/me', { token: tokens.employee! });
    expect(me.body.integrations.usable).toBe(0);
    expect((await h.call('GET', '/integrations/usable', { token: tokens.employee! })).body.items).toEqual([]);

    const again = await h.call('POST', `/documents/${paperId}/integrations/${connections.accountant}/send`, { token: tokens.employee! });
    expect(again.status).toBe(403);
    const detail = await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! });
    expect(detail.body.connections).toEqual([]);

    // The call queued through that share is a dead letter that says which share stopped it.
    const call = await h.pool.query(`SELECT state, error FROM integration_calls WHERE document_id = $1 AND event = 'document.send'`, [paperId]);
    expect(call.rows[0].state).toBe('dead');
    expect(call.rows[0].error).toBe('share_revoked');

    const shares = await h.call('GET', `/integrations/${connections.accountant}/shares`, { token: tokens.accountant! });
    const closed = shares.body.items.find((s: { id: string }) => s.id === shareId);
    expect(closed.revokedAt).not.toBeNull();
  });
});

describe('a person leaving', () => {
  it('stops their connections with a reason code, stops their automations, and leaves every paper intact', async () => {
    // Their connection brings papers in and sends calls out, so both directions are live before they leave.
    const mapping = await h.call('POST', `/integrations/${connections.accountsadmin}/mappings`, {
      token: tokens.accountsadmin!,
      body: { targetKind: 'create_document', typeCode: 'PR', siteId: h.sites.F1, createdByUserId: h.ids.accountsadmin!, idempotencyField: 'eventId', requiredFields: ['eventId', 'summary'], fieldMap: { summary: 'summary' } },
    });
    expect(mapping.status).toBe(201);
    const issued = await h.call('POST', `/integrations/${connections.accountsadmin}/tokens`, { token: tokens.accountsadmin!, body: { label: 'NAV' } });
    expect(issued.status).toBe(201);
    const inboundToken = issued.body.token as string;
    const firstInbound = await h.call('POST', `/integrations/webhook/${inboundToken}`, { body: { eventId: 'leave-1', summary: 'Invoice from NAV before leaving' } });
    expect(firstInbound.status).toBe(202);
    const papersBefore = (await h.pool.query('SELECT count(*)::int AS n FROM documents WHERE creator_id = $1', [h.ids.accountsadmin])).rows[0].n as number;
    expect(papersBefore).toBeGreaterThan(0);

    const principal = (await h.services.users.loadPrincipal(h.pool, h.ids.accountsadmin!)) as Principal;
    const queued = await h.services.integrations.enqueue('document.approved', connections.accountsadmin!, null, { document: { id: paperId } }, null, principal);
    expect(queued).toBe(1);

    // The account is suspended: their connection stops in the same transaction.
    const suspended = await h.call('PATCH', `/access/users/${h.ids.accountsadmin}/status`, { token: tokens.cfo!, body: { status: 'disabled' } });
    expect(suspended.status).toBe(204);

    const stopped = await h.pool.query('SELECT revoked_reason, revoked_at, revoked_by_user_id FROM integrations WHERE id = $1', [connections.accountsadmin]);
    expect(stopped.rows[0].revoked_at).not.toBeNull();
    expect(stopped.rows[0].revoked_reason).toBe('account_suspended');

    const call = await h.pool.query(`SELECT state, error, owner_user_id FROM integration_calls WHERE integration_id = $1 AND event = 'document.approved'`, [connections.accountsadmin]);
    expect(call.rows[0].state).toBe('dead');
    expect(call.rows[0].error).toBe('connection_revoked');
    expect(call.rows[0].owner_user_id).toBe(h.ids.accountsadmin);

    // The token stops too, and says why rather than pretending the address never existed.
    const afterLeaving = await h.call('POST', `/integrations/webhook/${inboundToken}`, { body: { eventId: 'leave-2', summary: 'Invoice after leaving' } });
    expect(afterLeaving.status).toBe(409);
    expect(afterLeaving.body.error.fields.reason).toBe('connection_revoked');

    // Their papers are untouched, and the trail still says whose connection produced them.
    const papersAfter = (await h.pool.query('SELECT count(*)::int AS n FROM documents WHERE creator_id = $1', [h.ids.accountsadmin])).rows[0].n as number;
    expect(papersAfter).toBe(papersBefore);
    const inboundPaper = await h.pool.query(`SELECT id FROM documents WHERE summary = 'Invoice from NAV before leaving'`);
    expect(inboundPaper.rowCount).toBe(1);
    const auditLine = await h.pool.query(
      `SELECT a.full_name FROM integration_calls c JOIN users a ON a.id = c.owner_user_id WHERE c.integration_id = $1 LIMIT 1`,
      [connections.accountsadmin],
    );
    expect(auditLine.rows[0].full_name).toBe('Adel Accounts Admin');
  });

  it('revokes a deleted account connections with its own reason, and keeps the papers', async () => {
    // Deleting an account is the Administrator's own right, so the actor here really is one: the role is
    // granted to a spare account and the principal is read back with the rules that come with it.
    await h.pool.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'administrator' ON CONFLICT DO NOTHING`, [h.ids.employee2]);
    const admin = (await h.services.users.loadPrincipal(h.pool, h.ids.employee2!)) as Principal;
    const created = await h.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'M365', nameEn: 'Microsoft 365', nameAr: 'مايكروسوفت', enabled: true } });
    expect(created.status).toBe(201);
    const owned = created.body.id as string;
    // Give the connection to the account that is about to be deleted, the way a person's own connection would be.
    await h.pool.query('UPDATE integrations SET owner_user_id = $2 WHERE id = $1', [owned, h.ids.supervisor]);
    const deleted = await h.services.accounts.deleteUser(admin, h.ids.supervisor!);
    expect(deleted).toBeUndefined();
    const row = await h.pool.query('SELECT revoked_reason, revoked_at FROM integrations WHERE id = $1', [owned]);
    expect(row.rows[0].revoked_at).not.toBeNull();
    expect(row.rows[0].revoked_reason).toBe('account_deleted');
  });
});

describe('the secret', () => {
  it('is never returned to anybody, the administrator included, and never stored in the clear', async () => {
    const own = await h.call('GET', `/integrations/${connections.accountant}`, { token: tokens.accountant! });
    expect(own.status).toBe(200);
    expect(own.body.full).toBe(true);
    expect(own.body.endpoints[0].hasSecret).toBe(true);
    expect(JSON.stringify(own.body)).not.toContain(SECRET);

    // An administrator sees that it exists, whose it is and whether it is healthy, and nothing usable.
    const admin = await h.call('GET', `/integrations/${connections.accountant}`, { token: tokens.cfo! });
    expect(admin.status).toBe(200);
    expect(admin.body.owner.name).toBe('Amal Accountant');
    expect(admin.body.health).toBeDefined();
    expect(admin.body.endpoints).toEqual([]);
    expect(admin.body.mappings).toEqual([]);
    expect(admin.body.tokens).toEqual([]);
    expect(JSON.stringify(admin.body)).not.toContain(SECRET);
    expect(JSON.stringify(admin.body)).not.toContain('eta.example.invalid');

    // The administrator cannot use it either: no test, no send, no replay.
    const test = await h.call('POST', `/integrations/${connections.accountant}/test`, { token: tokens.cfo! });
    expect(test.status).toBe(403);
    expect(test.body.error.message).toContain('Only the person whose connection this is');

    // The list of every connection is metadata: no address, no secret, no payload.
    const all = await h.call('GET', '/integrations', { token: tokens.cfo! });
    expect(all.status).toBe(200);
    expect(JSON.stringify(all.body)).not.toContain(SECRET);
    expect(JSON.stringify(all.body)).not.toContain('eta.example.invalid');

    // The log shows an administrator the line an auditor asks for, without the payload that travelled.
    const log = await h.call('GET', '/integrations/calls', { token: tokens.cfo! });
    const foreign = log.body.items.filter((c: { mine: boolean }) => !c.mine);
    expect(foreign.length).toBeGreaterThan(0);
    for (const row of foreign) expect(row.request).toBeNull();
    const ownUse = log.body.items.find((c: { mine: boolean; request: unknown }) => c.mine);
    if (ownUse) expect(ownUse.request).not.toBeNull();

    // And the stored value is ciphertext, not the secret.
    const stored = await h.pool.query(`SELECT secret_cipher FROM integration_endpoints WHERE integration_id = $1`, [connections.accountant]);
    expect(stored.rows[0].secret_cipher).toBeTruthy();
    expect(stored.rows[0].secret_cipher).not.toContain(SECRET);

    // A token is shown once and only its hash is kept.
    const token = await h.call('POST', `/integrations/${connections.accountant}/tokens`, { token: tokens.accountant!, body: { label: 'inbound' } });
    expect(token.status).toBe(201);
    const detail = await h.call('GET', `/integrations/${connections.accountant}`, { token: tokens.accountant! });
    expect(JSON.stringify(detail.body)).not.toContain(token.body.token as string);
    expect(JSON.stringify(detail.body)).not.toContain('token_hash');
  });

  it('reports the health of a connection its owner tested, and nothing when it fails', async () => {
    const tested = await h.call('POST', `/integrations/${connections.accountant}/test`, { token: tokens.accountant! });
    expect(tested.status).toBe(200);
    // Nothing is listening at that address, so the honest outcome is a failure with the real error.
    expect(tested.body.ok).toBe(false);
    expect(String(tested.body.error).length).toBeGreaterThan(0);
    expect(JSON.stringify(tested.body)).not.toContain(SECRET);

    const own = await h.call('GET', `/integrations/${connections.accountant}`, { token: tokens.accountant! });
    expect(own.body.health).toBe('unhealthy');
    expect(own.body.healthCheckedAt).not.toBeNull();
    // The administrator reads the same health without the secret that produced it.
    const admin = await h.call('GET', `/integrations/${connections.accountant}`, { token: tokens.cfo! });
    expect(admin.body.health).toBe('unhealthy');
    expect(admin.body.healthError).not.toContain(SECRET);
  });
});

describe('stopping a connection', () => {
  it('is the owner decision, keeps the papers it produced, and says the reason on every waiting call', async () => {
    const queued = await h.services.integrations.enqueue(
      'document.approved',
      connections.accountant!,
      paperId,
      { document: { id: paperId } },
      null,
      (await h.services.users.loadPrincipal(h.pool, h.ids.accountant!)) as Principal,
    );
    expect(queued).toBe(1);

    const revoked = await h.call('POST', `/integrations/${connections.accountant}/revoke`, { token: tokens.accountant!, body: {} });
    expect(revoked.status).toBe(200);
    expect(revoked.body.stopped).toBe(1);

    const row = await h.pool.query('SELECT revoked_reason FROM integrations WHERE id = $1', [connections.accountant]);
    expect(row.rows[0].revoked_reason).toBe('owner_revoked');
    const call = await h.pool.query(`SELECT state, error FROM integration_calls WHERE integration_id = $1 AND event = 'document.approved'`, [connections.accountant]);
    expect(call.rows[0].state).toBe('dead');
    expect(call.rows[0].error).toBe('connection_revoked');

    // It is gone from every list and cannot be used again.
    expect((await h.call('GET', '/integrations/usable', { token: tokens.accountant! })).body.items).toEqual([]);
    const again = await h.call('POST', `/documents/${paperId}/integrations/${connections.accountant}/send`, { token: tokens.accountant! });
    expect(again.status).toBe(409);

    // The paper the connection sent is still there.
    const paper = await h.call('GET', `/documents/${paperId}`, { token: tokens.employee! });
    expect(paper.status).toBe(200);
  });
});

describe('what an incoming payload becomes', () => {
  it('is entered on the connection, counted, and can be taken away', async () => {
    const created = await h.call('POST', `/integrations/${connections.cfo}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: 'PR', siteId: h.sites.F1, createdByUserId: h.ids.employee!, idempotencyField: 'eventId', requiredFields: ['eventId'], fieldMap: { summary: 'summary' } },
    });
    expect(created.status).toBe(201);
    const mappingId = created.body.id as string;

    const detail = await h.call('GET', `/integrations/${connections.cfo}`, { token: tokens.cfo! });
    expect(detail.body.mappings).toHaveLength(1);
    expect(detail.body.mappings[0]).toMatchObject({ targetKind: 'create_document', typeCode: 'PR', idempotencyField: 'eventId' });

    // The same mapping twice is a second mapping the webhook would never read.
    const twin = await h.call('POST', `/integrations/${connections.cfo}/mappings`, {
      token: tokens.cfo!,
      body: { targetKind: 'create_document', typeCode: 'PR', siteId: h.sites.F1, createdByUserId: h.ids.employee!, idempotencyField: 'other', requiredFields: [], fieldMap: {} },
    });
    expect(twin.status).toBe(409);
    // The count the card shows is the count the editor holds.
    const list = await h.call('GET', '/integrations', { token: tokens.cfo! });
    expect(list.body.items.find((i: { id: string }) => i.id === connections.cfo).mappings).toBe(1);

    // Somebody else cannot take it away.
    const refused = await h.call('DELETE', `/integrations/${connections.cfo}/mappings/${mappingId}`, { token: tokens.gm! });
    expect(refused.status).toBe(403);

    const gone = await h.call('DELETE', `/integrations/${connections.cfo}/mappings/${mappingId}`, { token: tokens.cfo! });
    expect(gone.status).toBe(204);
    const after = await h.call('GET', `/integrations/${connections.cfo}`, { token: tokens.cfo! });
    expect(after.body.mappings).toEqual([]);
    const again = await h.call('DELETE', `/integrations/${connections.cfo}/mappings/${mappingId}`, { token: tokens.cfo! });
    expect(again.status).toBe(404);
  });
});

describe('the log of one call', () => {
  it('shows the owner the payload and the answer, and shows an administrator neither', async () => {
    const principal = (await h.services.users.loadPrincipal(h.pool, h.ids.cfo!)) as Principal;
    const queued = await h.services.integrations.enqueue('document.approved', connections.cfo!, paperId, { document: { id: paperId }, note: 'payload-marker' }, null, principal);
    expect(queued).toBe(1);

    const mine = await h.call('GET', `/integrations/calls?integrationId=${connections.cfo}`, { token: tokens.cfo! });
    const row = mine.body.items.find((c: { event: string }) => c.event === 'document.approved');
    expect(row).toBeTruthy();
    expect(JSON.stringify(row.request)).toContain(paperId);
    expect(row).toHaveProperty('responseBody');

    // An administrator sees the line, not the paper's data inside it.
    const admin = await h.call('GET', `/integrations/calls?integrationId=${connections.cfo}`, { token: tokens.gm! });
    const foreign = admin.body.items.find((c: { id: string }) => c.id === row.id);
    expect(foreign).toBeTruthy();
    expect(foreign.mine).toBe(false);
    expect(foreign.request).toBeNull();
    expect(foreign.responseBody).toBeNull();
    expect(foreign.actor.name).toBe('Chadi CFO');
  });
});

describe('an installation with no key in its environment', () => {
  it('makes one on the first boot, so a person can save a secret straight away', async () => {
    const bare = await startHarness({ INTEGRATION_SECRET_KEY_FILE: `${process.env.FLOW_TEST_ATTACHMENTS_DIR ?? '/tmp/flow-test-attachments'}/no-env-key.key` });
    try {
      const cfo = await bare.login('cfo');
      const me = await bare.call('GET', '/me', { token: cfo });
      // The screen only warns where somebody deliberately removed the key; a first boot is not that.
      expect(me.body.integrations.sealingAvailable).toBe(true);
    } finally {
      await bare.stop();
    }
  }, 180_000);
});
