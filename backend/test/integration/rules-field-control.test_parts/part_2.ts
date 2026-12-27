import { describe, expect, it } from 'vitest';
import { draft, h, otherFactory, rule, employee, denyEditField, SECRET, cfo } from './part_0.js';

describe('a direct message about a paper out of reach', () => {
  it('answers 404 in both directions, and the answer does not echo the paper', async () => {
    const mine = await draft();
    const theirs = await h.value.call('POST', '/documents', {
      token: otherFactory.value,
      body: { typeCode: 'PR', siteId: h.value.sites.F2, summary: 'Their paper', payload: { description: 'Theirs', requiredBy: '2026-12-31' } },
    });
    expect(theirs.status, JSON.stringify(theirs.body)).toBe(201);
    const theirPaperId = theirs.body.id as string;

    // Cross-factory messaging is its own question about the two people. Grant it, so the only thing
    // left to refuse is the paper, which is the case that used to answer 403 and confirm it existed.
    const cross = await rule({
      subject: { kind: 'person', userId: h.value.ids['employee2'] },
      action: 'communication.dmCrossSite',
      resource: { kind: 'global' },
      effect: 'allow',
      note: 'proof: messaging across factories',
    });
    const crossBack = await rule({
      subject: { kind: 'person', userId: h.value.ids['employee'] },
      action: 'communication.dmCrossSite',
      resource: { kind: 'global' },
      effect: 'allow',
      note: 'proof: messaging across factories',
    });
    try {
      const fromMine = await h.value.call('POST', '/dm/conversations', { token: otherFactory.value, body: { userId: h.value.ids['employee'], documentId: mine.id } });
      expect(fromMine.status, JSON.stringify(fromMine.body)).toBe(404);
      expect(JSON.stringify(fromMine.body)).not.toContain(mine.id);
      const fromTheirs = await h.value.call('POST', '/dm/conversations', { token: employee.value, body: { userId: h.value.ids['employee2'], documentId: theirPaperId } });
      expect(fromTheirs.status, JSON.stringify(fromTheirs.body)).toBe(404);
      expect(JSON.stringify(fromTheirs.body)).not.toContain(theirPaperId);
      // Nothing was created either: a refused open leaves no conversation behind.
      const created = await h.value.pool.query('SELECT count(*)::int AS n FROM dm_conversations WHERE document_id = ANY($1::uuid[])', [[mine.id, theirPaperId]]);
      expect(created.rows[0].n).toBe(0);
    } finally {
      await cross.drop();
      await crossBack.drop();
    }
  }, 60_000);
});

describe('a field rule on what a person writes', () => {
  it('refuses a draft that sets the field, names the field and the rule, and writes nothing', async () => {
    const before = await h.value.pool.query('SELECT count(*)::int AS n FROM documents');
    const deny = await denyEditField('justification');
    try {
      const made = await h.value.call('POST', '/documents', {
        token: employee.value,
        body: { typeCode: 'PR', siteId: h.value.sites.F1, summary: 'Forbidden field', payload: { description: 'Stationery', requiredBy: '2026-12-31', justification: SECRET } },
      });
      expect(made.status).toBe(403);
      expect(made.body.error.message).toContain("'justification'");
      expect(made.body.error.rule).toBe(deny.code);
      const after = await h.value.pool.query('SELECT count(*)::int AS n FROM documents');
      expect(after.rows[0].n).toBe(before.rows[0].n);
    } finally {
      await deny.drop();
    }
  }, 60_000);

  it('refuses an edit that changes the field, names it, and leaves the value as it was', async () => {
    const paper = await draft();
    const deny = await denyEditField('justification');
    try {
      const edit = await h.value.call('PATCH', `/documents/${paper.id}`, {
        token: employee.value,
        body: { version: paper.version, summary: 'Field control', payload: { description: 'Stationery', requiredBy: '2026-12-31', justification: 'rewritten' } },
      });
      expect(edit.status).toBe(403);
      expect(edit.body.error.message).toContain("'justification'");
      expect(edit.body.error.rule).toBe(deny.code);
      const stored = await h.value.pool.query('SELECT payload, version FROM documents WHERE id = $1', [paper.id]);
      expect(stored.rows[0].payload.justification).toBe(SECRET);
      expect(stored.rows[0].version).toBe(paper.version);

      // An edit that does not touch the forbidden field still goes through: the rule is about the write.
      const other = await h.value.call('PATCH', `/documents/${paper.id}`, {
        token: employee.value,
        body: { version: paper.version, summary: 'Field control, renamed', payload: { description: 'Stationery', requiredBy: '2026-12-31', justification: SECRET } },
      });
      expect(other.status, JSON.stringify(other.body)).toBe(204);
    } finally {
      await deny.drop();
    }
  }, 60_000);

  it('refuses a submit that would carry the field forward, and the paper stays a draft', async () => {
    const paper = await draft();
    const deny = await denyEditField('justification');
    try {
      const sent = await h.value.call('POST', `/documents/${paper.id}/submit`, { token: employee.value, body: { version: paper.version } });
      expect(sent.status).toBe(403);
      expect(sent.body.error.message).toContain("'justification'");
      expect(sent.body.error.rule).toBe(deny.code);
      const stored = await h.value.pool.query('SELECT status, number FROM documents WHERE id = $1', [paper.id]);
      expect(stored.rows[0].status).toBe('DRAFT');
      expect(stored.rows[0].number).toBeNull();
    } finally {
      await deny.drop();
    }
  }, 60_000);

  it('refuses an inbound integration payload that sets the field, and leaves the payload alone', async () => {
    const integration = await h.value.call('POST', '/integrations', { token: cfo.value, body: { code: 'NAVFIELD', nameEn: 'NAV fields', nameAr: 'حقول', enabled: true } });
    expect(integration.status, JSON.stringify(integration.body)).toBe(201);
    const integrationId = integration.body.id as string;
    const token = (await h.value.call('POST', `/integrations/${integrationId}/tokens`, { token: cfo.value, body: { label: 'fields' } })).body.token as string;
    const mapping = await h.value.call('POST', `/integrations/${integrationId}/mappings`, {
      token: cfo.value,
      body: {
        targetKind: 'update_fields',
        typeCode: 'PR',
        siteId: h.value.sites.F1,
        createdByUserId: h.value.ids['employee'],
        idempotencyField: 'eventId',
        requiredFields: [],
        fieldMap: { documentId: 'documentId', fields: 'fields' },
      },
    });
    expect(mapping.status, JSON.stringify(mapping.body)).toBe(201);

    const paper = await draft();
    const deny = await denyEditField('justification');
    try {
      const attempt = await h.value.call('POST', `/integrations/webhook/${token}`, { body: { eventId: 'fc-1', documentId: paper.id, fields: { justification: 'from NAV' } } });
      expect(attempt.status).toBe(403);
      expect(attempt.body.error.message).toContain("'justification'");
      expect(attempt.body.error.rule).toBe(deny.code);
      const stored = await h.value.pool.query('SELECT payload FROM documents WHERE id = $1', [paper.id]);
      expect(stored.rows[0].payload.justification).toBe(SECRET);
    } finally {
      await deny.drop();
    }
  }, 60_000);
});
