import { describe, expect, it } from 'vitest';
import { sourceId, h, integrationId, tokens, paperAtFirstStage, external, firstPaperCode } from './reference-field.js';

describe('a push on a rule', () => {
it('is refused when it names a field that is not a reference field, or a status the type does not have', async () => {
    const base = { targetKind: 'push_document', typeCode: 'PR', sourceId: sourceId.value, targetEntitySet: 'Documents', codeResponseField: 'No', fieldMap: { 'document.number': 'Document_No' } };
    const notReference = await h.value.call('POST', `/integrations/${integrationId.value}/mappings`, {
      token: tokens.cfo!,
      body: { ...base, triggerStatusCode: 'STAGE_1', referenceField: 'description' },
    });
    expect(notReference.status).toBe(422);
    expect(notReference.body.error.fields?.referenceField).toBe('not_reference');

    const noStatus = await h.value.call('POST', `/integrations/${integrationId.value}/mappings`, {
      token: tokens.cfo!,
      body: { ...base, triggerStatusCode: 'STAGE_9', referenceField: 'navCode' },
    });
    expect(noStatus.status).toBe(422);
    expect(noStatus.body.error.fields?.triggerStatusCode).toBe('unknown');
  });
it('sends the paper when it reaches the status the person chose, and writes the answer back', async () => {
    const rule = await h.value.call('POST', `/integrations/${integrationId.value}/mappings`, {
      token: tokens.cfo!,
      body: {
        targetKind: 'push_document',
        typeCode: 'PR',
        triggerStatusCode: 'STAGE_1',
        referenceField: 'navCode',
        sourceId: sourceId.value,
        targetEntitySet: 'Documents',
        codeResponseField: 'No',
        updateMethod: 'MERGE',
        fieldMap: { 'document.number': 'Document_No', 'document.summary': 'Description', 'payload.description': 'Comment' },
      },
    });
    expect(rule.status).toBe(201);

    const paper = await paperAtFirstStage('Push me to NAV');
    const before = await h.value.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });

    const run = await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(run.status).toBe(200);
    expect(run.body.sent).toBeGreaterThan(0);
    expect(run.body.codes).toBeGreaterThan(0);

    const sent = external.posts.find((p) => p.body.Document_No === paper.number);
    expect(sent).toBeTruthy();
    expect(sent!.url).toBe(`/Documents`);
    expect(sent!.authorization).toBe('Bearer nav-service-token');
    expect(sent!.body.Description).toBe('Push me to NAV');
    expect(sent!.body.Comment).toBe('Spare parts for line 2');

    const after = await h.value.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    const code = after.body.references.find((r: { fieldKey: string }) => r.fieldKey === 'navCode');
    firstPaperCode.value = external.answers[paper.number]!;
    expect(code.value).toBe(firstPaperCode.value);
    expect(code.writtenAt).toBeTruthy();
    expect(code.connection.code).toBe('NAV');

    // A system update, visibly not a decision.
    expect(after.body.systemEvents.length).toBe(1);
    expect(after.body.systemEvents[0].kind).toBe('reference_written');
    expect(after.body.systemEvents[0].value).toBe(external.answers[paper.number]);
    expect(after.body.steps.length).toBe(before.body.steps.length);
    expect(after.body.handover.length).toBe(before.body.handover.length);

    // And it never changed what the approver saw.
    expect(after.body.payload).toEqual(before.body.payload);
    expect(after.body.version).toBe(before.body.version);
    expect(after.body.revision).toBe(before.body.revision);
    expect(after.body.summary).toBe(before.body.summary);

    // One push for one paper, revision, status and rule: a second sweep sends nothing again.
    const again = await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(again.body.sent).toBe(0);
    const pushes = await h.value.pool.query(`SELECT count(*)::int AS n FROM integration_calls WHERE event = 'paper.push' AND document_id = $1`, [paper.id]);
    expect(pushes.rows[0].n).toBe(1);
  });
it('updates the record it already created when the paper moves on, rather than posting it twice', async () => {
    const second = await h.value.call('POST', `/integrations/${integrationId.value}/mappings`, {
      token: tokens.cfo!,
      body: {
        targetKind: 'push_document',
        typeCode: 'PR',
        triggerStatusCode: 'STAGE_2',
        referenceField: 'navCode',
        sourceId: sourceId.value,
        targetEntitySet: 'Documents',
        codeResponseField: 'No',
        updateMethod: 'MERGE',
        fieldMap: { 'document.number': 'Document_No', 'document.summary': 'Description' },
      },
    });
    expect(second.status).toBe(201);

    const paper = await paperAtFirstStage('Moves to the second stage');
    await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    const code = external.answers[paper.number]!;
    expect(code).toBeTruthy();
    const posted = external.posts.filter((p) => p.body.Document_No === paper.number).length;
    expect(posted).toBe(1);

    // The department manager approves the first stage, so the paper reaches the second one.
    const detail = await h.value.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    const approved = await h.value.call('POST', `/documents/${paper.id}/approve`, { token: tokens.deptmanager!, body: { version: detail.body.version } });
    expect(approved.status).toBe(204);
    const moved = await h.value.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    expect(moved.body.currentStep).toBe(2);

    const run = await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(run.body.sent).toBeGreaterThan(0);
    const update = external.updates.find((u) => u.url.includes(code));
    expect(update).toBeTruthy();
    expect(update!.method).toBe('MERGE');
    expect(update!.body.Document_No).toBe(paper.number);
    // One record in the system of record, not two.
    expect(external.posts.filter((p) => p.body.Document_No === paper.number).length).toBe(1);
  });
it('retries a failed push, keeps it as a dead letter with the reason, and replays it', async () => {
    external.refuseWrites = true;
    const paper = await paperAtFirstStage('The posting date is closed');
    const run = await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(run.body.failed).toBeGreaterThan(0);

    const failed = await h.value.pool.query(`SELECT id, state, attempt, error FROM integration_calls WHERE event = 'paper.push' AND document_id = $1`, [paper.id]);
    expect(failed.rows[0].state).toBe('failed');
    expect(failed.rows[0].attempt).toBe(2);
    expect(String(failed.rows[0].error)).toContain('HTTP 500');
    expect(String(failed.rows[0].error)).toContain('posting date is not open');

    // The last attempt gives up, and the reason stays with the call.
    await h.value.pool.query(`UPDATE integration_calls SET attempt = 5, next_attempt_at = now() WHERE id = $1`, [failed.rows[0].id]);
    const last = await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(last.body.dead).toBeGreaterThan(0);
    const dead = await h.value.pool.query('SELECT state, error, request FROM integration_calls WHERE id = $1', [failed.rows[0].id]);
    expect(dead.rows[0].state).toBe('dead');
    expect(String(dead.rows[0].error)).toContain('HTTP 500');
    expect(dead.rows[0].request.documentId).toBe(paper.id);

    // Nothing was written onto the paper by a push that failed.
    const beforeReplay = await h.value.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    expect(beforeReplay.body.references[0].value).toBeNull();

    external.refuseWrites = false;
    const replayed = await h.value.call('POST', `/integrations/calls/${failed.rows[0].id}/replay`, { token: tokens.cfo! });
    expect(replayed.status).toBe(204);
    const after = await h.value.call('POST', '/integrations/push/run', { token: tokens.cfo! });
    expect(after.body.sent).toBeGreaterThan(0);
    const delivered = await h.value.pool.query('SELECT state, error FROM integration_calls WHERE id = $1', [failed.rows[0].id]);
    expect(delivered.rows[0].state).toBe('delivered');
    const detail = await h.value.call('GET', `/documents/${paper.id}`, { token: tokens.employee! });
    expect(detail.body.references[0].value).toBe(external.answers[paper.number]);
  });
});
