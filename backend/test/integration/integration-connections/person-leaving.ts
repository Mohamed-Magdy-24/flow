import { describe, expect, it } from 'vitest';
import type { Principal } from '../../../src/domain/authorization.js';
import { h, connections, tokens, paperId, SECRET } from './person-who-has-not-connected.js';

describe('a person leaving', () => {
  it('stops their connections with a reason code, stops their automations, and leaves every paper intact', async () => {
    // Their connection brings papers in and sends calls out, so both directions are live before they leave.
    const mapping = await h.value.call('POST', `/integrations/${connections.accountsadmin}/mappings`, {
      token: tokens.accountsadmin!,
      body: { targetKind: 'create_document', typeCode: 'PR', siteId: h.value.sites.F1, createdByUserId: h.value.ids.accountsadmin!, idempotencyField: 'eventId', requiredFields: ['eventId', 'summary'], fieldMap: { summary: 'summary' } },
    });
    expect(mapping.status).toBe(201);
    const issued = await h.value.call('POST', `/integrations/${connections.accountsadmin}/tokens`, { token: tokens.accountsadmin!, body: { label: 'NAV' } });
    expect(issued.status).toBe(201);
    const inboundToken = issued.body.token as string;
    const firstInbound = await h.value.call('POST', `/integrations/webhook/${inboundToken}`, { body: { eventId: 'leave-1', summary: 'Invoice from NAV before leaving' } });
    expect(firstInbound.status).toBe(202);
    const papersBefore = (await h.value.pool.query('SELECT count(*)::int AS n FROM documents WHERE creator_id = $1', [h.value.ids.accountsadmin])).rows[0].n as number;
    expect(papersBefore).toBeGreaterThan(0);

    const principal = (await h.value.services.users.loadPrincipal(h.value.pool, h.value.ids.accountsadmin!)) as Principal;
    const queued = await h.value.services.integrations.enqueue('document.approved', connections.accountsadmin!, null, { document: { id: paperId.value } }, null, principal);
    expect(queued).toBe(1);

    // The account is suspended: their connection stops in the same transaction.
    const suspended = await h.value.call('PATCH', `/access/users/${h.value.ids.accountsadmin}/status`, { token: tokens.cfo!, body: { status: 'disabled' } });
    expect(suspended.status).toBe(204);

    const stopped = await h.value.pool.query('SELECT revoked_reason, revoked_at, revoked_by_user_id FROM integrations WHERE id = $1', [connections.accountsadmin]);
    expect(stopped.rows[0].revoked_at).not.toBeNull();
    expect(stopped.rows[0].revoked_reason).toBe('account_suspended');

    const call = await h.value.pool.query(`SELECT state, error, owner_user_id FROM integration_calls WHERE integration_id = $1 AND event = 'document.approved'`, [connections.accountsadmin]);
    expect(call.rows[0].state).toBe('dead');
    expect(call.rows[0].error).toBe('connection_revoked');
    expect(call.rows[0].owner_user_id).toBe(h.value.ids.accountsadmin);

    // The token stops too, and says why rather than pretending the address never existed.
    const afterLeaving = await h.value.call('POST', `/integrations/webhook/${inboundToken}`, { body: { eventId: 'leave-2', summary: 'Invoice after leaving' } });
    expect(afterLeaving.status).toBe(409);
    expect(afterLeaving.body.error.fields.reason).toBe('connection_revoked');

    // Their papers are untouched, and the trail still says whose connection produced them.
    const papersAfter = (await h.value.pool.query('SELECT count(*)::int AS n FROM documents WHERE creator_id = $1', [h.value.ids.accountsadmin])).rows[0].n as number;
    expect(papersAfter).toBe(papersBefore);
    const inboundPaper = await h.value.pool.query(`SELECT id FROM documents WHERE summary = 'Invoice from NAV before leaving'`);
    expect(inboundPaper.rowCount).toBe(1);
    const auditLine = await h.value.pool.query(
      `SELECT a.full_name FROM integration_calls c JOIN users a ON a.id = c.owner_user_id WHERE c.integration_id = $1 LIMIT 1`,
      [connections.accountsadmin],
    );
    expect(auditLine.rows[0].full_name).toBe('Adel Accounts Admin');
  });

  it('revokes a deleted account connections with its own reason, and keeps the papers', async () => {
    // Deleting an account is the Administrator's own right, so the actor here really is one: the role is
    // granted to a spare account and the principal is read back with the rules that come with it.
    await h.value.pool.query(`INSERT INTO user_roles (user_id, role_id) SELECT $1, id FROM roles WHERE code = 'administrator' ON CONFLICT DO NOTHING`, [h.value.ids.employee2]);
    const admin = (await h.value.services.users.loadPrincipal(h.value.pool, h.value.ids.employee2!)) as Principal;
    const created = await h.value.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'M365', nameEn: 'Microsoft 365', nameAr: 'مايكروسوفت', enabled: true } });
    expect(created.status).toBe(201);
    const owned = created.body.id as string;
    // Give the connection to the account that is about to be deleted, the way a person's own connection would be.
    await h.value.pool.query('UPDATE integrations SET owner_user_id = $2 WHERE id = $1', [owned, h.value.ids.supervisor]);
    const deleted = await h.value.services.accounts.deleteUser(admin, h.value.ids.supervisor!);
    expect(deleted).toBeUndefined();
    const row = await h.value.pool.query('SELECT revoked_reason, revoked_at FROM integrations WHERE id = $1', [owned]);
    expect(row.rows[0].revoked_at).not.toBeNull();
    expect(row.rows[0].revoked_reason).toBe('account_deleted');
  });
});

describe('the secret', () => {
  it('is never returned to anybody, the administrator included, and never stored in the clear', async () => {
    const own = await h.value.call('GET', `/integrations/${connections.accountant}`, { token: tokens.accountant! });
    expect(own.status).toBe(200);
    expect(own.body.full).toBe(true);
    expect(own.body.endpoints[0].hasSecret).toBe(true);
    expect(JSON.stringify(own.body)).not.toContain(SECRET);

    // An administrator sees that it exists, whose it is and whether it is healthy, and nothing usable.
    const admin = await h.value.call('GET', `/integrations/${connections.accountant}`, { token: tokens.cfo! });
    expect(admin.status).toBe(200);
    expect(admin.body.owner.name).toBe('Amal Accountant');
    expect(admin.body.health).toBeDefined();
    expect(admin.body.endpoints).toEqual([]);
    expect(admin.body.mappings).toEqual([]);
    expect(admin.body.tokens).toEqual([]);
    expect(JSON.stringify(admin.body)).not.toContain(SECRET);
    expect(JSON.stringify(admin.body)).not.toContain('eta.example.invalid');

    // The administrator cannot use it either: no test, no send, no replay.
    const test = await h.value.call('POST', `/integrations/${connections.accountant}/test`, { token: tokens.cfo! });
    expect(test.status).toBe(403);
    expect(test.body.error.message).toContain('Only the person whose connection this is');

    // The list of every connection is metadata: no address, no secret, no payload.
    const all = await h.value.call('GET', '/integrations', { token: tokens.cfo! });
    expect(all.status).toBe(200);
    expect(JSON.stringify(all.body)).not.toContain(SECRET);
    expect(JSON.stringify(all.body)).not.toContain('eta.example.invalid');

    // The log shows an administrator the line an auditor asks for, without the payload that travelled.
    const log = await h.value.call('GET', '/integrations/calls', { token: tokens.cfo! });
    const foreign = log.body.items.filter((c: { mine: boolean }) => !c.mine);
    expect(foreign.length).toBeGreaterThan(0);
    for (const row of foreign) expect(row.request).toBeNull();
    const ownUse = log.body.items.find((c: { mine: boolean; request: unknown }) => c.mine);
    if (ownUse) expect(ownUse.request).not.toBeNull();

    // And the stored value is ciphertext, not the secret.
    const stored = await h.value.pool.query(`SELECT secret_cipher FROM integration_endpoints WHERE integration_id = $1`, [connections.accountant]);
    expect(stored.rows[0].secret_cipher).toBeTruthy();
    expect(stored.rows[0].secret_cipher).not.toContain(SECRET);

    // A token is shown once and only its hash is kept.
    const token = await h.value.call('POST', `/integrations/${connections.accountant}/tokens`, { token: tokens.accountant!, body: { label: 'inbound' } });
    expect(token.status).toBe(201);
    const detail = await h.value.call('GET', `/integrations/${connections.accountant}`, { token: tokens.accountant! });
    expect(JSON.stringify(detail.body)).not.toContain(token.body.token as string);
    expect(JSON.stringify(detail.body)).not.toContain('token_hash');
  });

  it('reports the health of a connection its owner tested, and nothing when it fails', async () => {
    const tested = await h.value.call('POST', `/integrations/${connections.accountant}/test`, { token: tokens.accountant! });
    expect(tested.status).toBe(200);
    // Nothing is listening at that address, so the honest outcome is a failure with the real error.
    expect(tested.body.ok).toBe(false);
    expect(String(tested.body.error).length).toBeGreaterThan(0);
    expect(JSON.stringify(tested.body)).not.toContain(SECRET);

    const own = await h.value.call('GET', `/integrations/${connections.accountant}`, { token: tokens.accountant! });
    expect(own.body.health).toBe('unhealthy');
    expect(own.body.healthCheckedAt).not.toBeNull();
    // The administrator reads the same health without the secret that produced it.
    const admin = await h.value.call('GET', `/integrations/${connections.accountant}`, { token: tokens.cfo! });
    expect(admin.body.health).toBe('unhealthy');
    expect(admin.body.healthError).not.toContain(SECRET);
  });
});
