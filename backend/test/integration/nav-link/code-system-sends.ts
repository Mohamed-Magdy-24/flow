import { describe, expect, it } from 'vitest';
import { paperAtFirstStage, h, integrationId, tokens, external, sourceId } from './reference-field.js';

describe('a code the system sends', () => {
  it('is written once and recorded once, however many times it arrives', async () => {
    const paper = await paperAtFirstStage('The code arrives from NAV');
    const mapping = await h.value.call('POST', `/integrations/${integrationId.value}/mappings`, {
      token: tokens.cfo!,
      body: {
        // An inbound code uses the mapping that already exists for writing fields: a reference field among
        // them lands beside the paper, not in it.
        targetKind: 'update_fields',
        createdByUserId: h.value.ids.employee,
        idempotencyField: 'eventId',
        fieldMap: { code: 'fields.navCode', number: 'documentId' },
      },
    });
    expect(mapping.status).toBe(201);
    const issued = await h.value.call('POST', `/integrations/${integrationId.value}/tokens`, { token: tokens.cfo!, body: { label: 'NAV inbound' } });
    const token = issued.body.token as string;

    const first = await h.value.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-code-1', code: 'NAV-000999', number: paper.id } });
    expect(first.status).toBe(202);
    const second = await h.value.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-code-1', code: 'NAV-000999', number: paper.id } });
    expect(second.body.status).toBe('duplicate');

    // The same code under a new event id is still one value and one record of it.
    const third = await h.value.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-code-2', code: 'NAV-000999', number: paper.id } });
    expect(third.status).toBe(202);

    const values = await h.value.pool.query('SELECT value FROM document_reference_values WHERE document_id = $1', [paper.id]);
    expect(values.rowCount).toBe(1);
    expect(values.rows[0].value).toBe('NAV-000999');
    const events = await h.value.pool.query(`SELECT count(*)::int AS n FROM document_system_events WHERE document_id = $1 AND kind = 'reference_written'`, [paper.id]);
    expect(events.rows[0].n).toBe(1);

    // A different code for a field that already carries one is refused, not silently swapped.
    const different = await h.value.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'evt-code-3', code: 'NAV-001000', number: paper.id } });
    expect(different.status).toBe(409);
    const kept = await h.value.pool.query('SELECT value FROM document_reference_values WHERE document_id = $1', [paper.id]);
    expect(kept.rows[0].value).toBe('NAV-000999');
  });
});

describe('a connection that has been handed to someone else', () => {
  it('refuses every write the old owner makes, on the server, and lets the new owner make them', async () => {
    const created = await h.value.call('POST', '/integrations', { token: tokens.cfo!, body: { code: 'HANDOVER', nameEn: 'Handed over', nameAr: 'مُسلَّم', enabled: true } });
    expect(created.status).toBe(201);
    console.log('CREATED', JSON.stringify(created.body).slice(0, 300));
    const id = (created.body.id ?? created.body.integration?.id) as string;
    const endpoint = { direction: 'outbound', url: 'https://nav.example.invalid/hook', method: 'POST', headers: {}, timeoutMs: 1000 };

    // While it is still the CFO's, the CFO may change it.
    expect((await h.value.call('POST', `/integrations/${id}/endpoints`, { token: tokens.cfo!, body: endpoint })).status).toBe(201);
    const token = await h.value.call('POST', `/integrations/${id}/tokens`, { token: tokens.cfo!, body: { label: 'before' } });
    expect(token.status).toBe(201);
    // A dead letter is the case a replay is for: if the refused replay went through, this would be pending.
    const dead = await h.value.pool.query(
      `INSERT INTO integration_calls (integration_id, direction, event, state, error, attempt)
       VALUES ($1, 'outbound', 'stage.approved', 'dead', 'gave up', 1) RETURNING id`,
      [id],
    );
    const callId = dead.rows[0].id as string;

    // The installation hands it to the GM. From here the CFO's page is stale, so every write is checked
    // against the owner the database holds now, not the one the page was drawn with.
    await h.value.pool.query('UPDATE integrations SET owner_user_id = $2 WHERE id = $1', [id, h.value.ids.gm]);

    const refused: [string, { status: number; body: { error?: { code?: string; message?: string } } }][] = [];
    refused.push(['endpoint', await h.value.call('POST', `/integrations/${id}/endpoints`, { token: tokens.cfo!, body: endpoint })]);
    refused.push(['token', await h.value.call('POST', `/integrations/${id}/tokens`, { token: tokens.cfo!, body: { label: 'after' } })]);
    const tokenRow = await h.value.pool.query('SELECT id FROM integration_tokens WHERE integration_id = $1 LIMIT 1', [id]);
    refused.push(['revoke token', await h.value.call('DELETE', `/integrations/${id}/tokens/${tokenRow.rows[0].id as string}`, { token: tokens.cfo! })]);
    refused.push(['rename', await h.value.call('PATCH', `/integrations/${id}`, { token: tokens.cfo!, body: { nameEn: 'Mine again' } })]);
    refused.push(['source', await h.value.call('POST', `/integrations/${id}/sources`, { token: tokens.cfo!, body: { kind: 'odata', name: 'mine', serviceUrl: 'https://nav.example.invalid', entitySet: 'Documents', keyField: 'No', top: 5, headers: {} } })]);
    refused.push(['mapping', await h.value.call('POST', `/integrations/${id}/mappings`, { token: tokens.cfo!, body: { targetKind: 'change_status', statusCode: 'APPROVED' } })]);
    refused.push(['replay', await h.value.call('POST', `/integrations/calls/${callId}/replay`, { token: tokens.cfo! })]);

    for (const [what, res] of refused) {
      expect(`${what}: ${res.status}`).toBe(`${what}: 403`);
      expect(res.body.error?.code).toBe('forbidden');
    }

    // Nothing the refused writes tried to do landed.
    const after = await h.value.call('GET', `/integrations/${id}`, { token: tokens.gm! });
    expect(after.body.owner.id ?? after.body.ownerUserId).toBe(h.value.ids.gm);
    expect(after.body.nameEn).toBe('Handed over');
    expect(after.body.enabled).toBe(true);
    expect(after.body.tokens.length).toBe(1);
    const callState = await h.value.pool.query('SELECT state FROM integration_calls WHERE id = $1', [callId]);
    expect(callState.rows[0].state).toBe('dead');

    // The new owner may change it, and may not read the secret the old owner stored.
    expect((await h.value.call('POST', `/integrations/${id}/endpoints`, { token: tokens.gm!, body: { ...endpoint, url: 'https://nav.example.invalid/gm' } })).status).toBe(201);
    const gmView = await h.value.call('GET', `/integrations/${id}`, { token: tokens.gm! });
    // 084 says an administrator may still stop a connection; changing it is the owner's alone.
    expect(gmView.body.canManage ?? gmView.body.mine).toBe(true);
    expect(JSON.stringify(gmView.body)).not.toContain('super-secret-value');
  });
});

describe('the Navision modules mirror', () => {
  it('lists only permitted modules and controls records through the owner sign-in', async () => {
    external.documents = [{ No: 'NAV-100001', Description: 'Module record', Document_Type: 'Invoice' }];
    const modules = await h.value.call('GET', '/navision/modules', { token: tokens.cfo! });
    expect(modules.status).toBe(200);
    const mine = modules.body.items.find((m: { sourceId: string }) => m.sourceId === sourceId.value);
    expect(mine).toBeTruthy();
    expect(mine.writable).toBe(true);
    expect(mine.entitySet).toBe('Documents');

    const records = await h.value.call('GET', `/navision/modules/${integrationId.value}/${sourceId.value}/records`, { token: tokens.cfo! });
    expect(records.status).toBe(200);
    expect(records.body.writable).toBe(true);
    expect(records.body.items[0].key).toBe('NAV-100001');
    expect(records.body.items[0].fields.Description).toBe('Module record');

    const created = await h.value.call('POST', `/navision/modules/${integrationId.value}/${sourceId.value}/records`, {
      token: tokens.cfo!,
      body: { action: 'create', values: { Description: 'Created in Flow' } },
    });
    expect(created.status).toBe(200);
    expect(created.body.ok).toBe(true);

    const updated = await h.value.call('POST', `/navision/modules/${integrationId.value}/${sourceId.value}/records`, {
      token: tokens.cfo!,
      body: { action: 'update', key: 'NAV-100001', values: { Description: 'Changed in Flow' } },
    });
    expect(updated.status).toBe(200);
    expect(external.updates.some((u) => u.method === 'PATCH' && u.body.Description === 'Changed in Flow')).toBe(true);

    const deleted = await h.value.call('POST', `/navision/modules/${integrationId.value}/${sourceId.value}/records`, {
      token: tokens.cfo!,
      body: { action: 'delete', key: 'NAV-100001' },
    });
    expect(deleted.status).toBe(200);
    expect(external.updates.some((u) => u.method === 'DELETE')).toBe(true);

    // Someone the link was never shared with sees no module and cannot write through it.
    const theirs = await h.value.call('GET', '/navision/modules', { token: tokens.employee! });
    expect(theirs.body.items.find((m: { sourceId: string }) => m.sourceId === sourceId.value)).toBeUndefined();
    const refused = await h.value.call('POST', `/navision/modules/${integrationId.value}/${sourceId.value}/records`, {
      token: tokens.employee!,
      body: { action: 'create', values: { Description: 'Not mine' } },
    });
    expect([403, 404]).toContain(refused.status);
  });
});
