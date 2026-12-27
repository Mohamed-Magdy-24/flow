import { describe, expect, it } from 'vitest';
import { typeByCode, LIST_FOR_THREE_STAGES, h, tokens, TYPE_CODE, paperId, exported, startFreshInstallation, statusesOf, typeId, repairStatusLists } from './setup.js';
import type { Detail, StatusRow } from './setup.js';

describe('a cycle rebuilt with more stages', () => {
  it('gives its type a status for every stage it now has, and none for a stage it does not', async () => {
    const type = await typeByCode();
    expect(type.statuses.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
    expect(type.statuses.map((s) => s.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(type.statuses.filter((s) => s.kind === 'stage').map((s) => s.stepNo)).toEqual([1, 2, 3]);
    expect(type.statuses.some((s) => s.code === 'STAGE_4')).toBe(false);
  });

  it('shows a chip for every stage on the paper the type raises', async () => {
    const me = await h.value.call('GET', '/me', { token: tokens.employee! });
    const accessGrant = await h.value.call('PUT', `/access/users/${me.body.id}`, { token: tokens.cfo!, body: { typeCodes: [TYPE_CODE], siteIds: [h.value.sites.F1] } });
    expect(accessGrant.status).toBe(202);
    expect((await h.value.call('POST', `/privilege-changes/${accessGrant.body.privilegeChangeRequestId}/approve`, { token: tokens.gm!, body: {} })).status).toBe(200);
    const draft = await h.value.call('POST', '/documents', {
      token: tokens.employee!,
      body: { typeCode: TYPE_CODE, siteId: h.value.sites.F1, summary: 'Spare part for the press', amount: '900.00', currency: 'EGP', payload: { part: 'Bearing 6204' } },
    });
    expect(draft.status).toBe(201);
    paperId.value = draft.body.id as string;
    expect((await h.value.call('POST', `/documents/${paperId.value}/submit`, { token: tokens.employee!, body: { version: draft.body.version } })).status).toBe(204);
    for (const approver of ['deptmanager', 'factorymanager']) {
      const version = (await h.value.call('GET', `/documents/${paperId.value}`, { token: tokens[approver]! })).body.version as number;
      expect((await h.value.call('POST', `/documents/${paperId.value}/approve`, { token: tokens[approver]!, body: { version } })).status).toBe(204);
    }
    const detail = (await h.value.call('GET', `/documents/${paperId.value}`, { token: tokens.employee! })).body as Detail;
    // The paper stands at stage three, and every stage of its cycle has a status the paper can point at.
    expect(detail.status).toBe('IN_REVIEW');
    expect(detail.currentStep).toBe(3);
    expect(detail.workflowSteps.map((s) => s.stepNo)).toEqual([1, 2, 3]);
    for (const step of detail.workflowSteps) {
      expect(detail.statuses.find((s) => s.code === `STAGE_${step.stepNo}`)).toMatchObject({ kind: 'stage', stepNo: step.stepNo });
    }
    expect(detail.currentStatus?.code).toBe('STAGE_3');
    expect(detail.statuses.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
  });

  it('exports a file the same installation imports back without a change', async () => {
    const res = await h.value.call('GET', '/configuration/export', { token: tokens.cfo! });
    expect(res.status).toBe(200);
    exported.value = res.body as Record<string, unknown>;
    const types = exported.value.documentTypes as { code: string; statuses: StatusRow[] }[];
    expect(types.find((t) => t.code === TYPE_CODE)!.statuses.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);

    const applied = await h.value.call('POST', '/configuration/import', { token: tokens.cfo!, body: { file: exported.value } });
    expect(applied.status).toBe(200);
    expect(applied.body.warnings).toEqual([]);
    expect(applied.body.counts.document_type).toMatchObject({ created: 0, updated: 0 });
    expect((await typeByCode()).statuses.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
  });

  it('imports into a fresh installation and gives it the same status lists', async () => {
    const fresh = await startFreshInstallation();
    try {
      expect((await fresh.pool.query('SELECT count(*)::int AS n FROM document_types')).rows[0].n).toBe(0);
      const applied = await fresh.app.inject({
        method: 'POST',
        url: '/api/v1/configuration/import',
        headers: { authorization: `Bearer ${fresh.token}` },
        payload: { file: exported.value },
      });
      expect(applied.statusCode, applied.body).toBe(202);
      const pending = applied.json() as { privilegeChangeRequestId: string };
      const approved = await fresh.app.inject({
        method: 'POST',
        url: `/api/v1/privilege-changes/${pending.privilegeChangeRequestId}/approve`,
        headers: { authorization: `Bearer ${fresh.checkerToken}` },
        payload: {},
      });
      expect(approved.statusCode, approved.body).toBe(200);
      const report = { warnings: (approved.json() as { result: { warnings: string[] } }).result.warnings, counts: (approved.json() as { result: { counts: { document_type: { created: number } } } }).result.counts };
      expect(report.warnings, JSON.stringify(report.warnings)).toEqual([]);
      expect(report.counts.document_type.created).toBeGreaterThan(0);
      const imported = (await fresh.pool.query('SELECT id FROM document_types WHERE code = $1', [TYPE_CODE])).rows[0].id as string;
      expect(await statusesOf(fresh.pool, imported)).toEqual(await statusesOf(h.value.pool, typeId.value));
      expect((await statusesOf(fresh.pool, imported)).map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
    } finally {
      await fresh.stop();
    }
  });

  it('repairs a list an older installation already left out of step, and leaves a matching one alone', async () => {
    // The state this defect left behind: one stage's worth of statuses on a three-stage cycle.
    await h.value.pool.query('DELETE FROM document_type_statuses WHERE doc_type_id = $1 AND code IN ($2, $3)', [typeId.value, 'STAGE_2', 'STAGE_3']);
    await h.value.pool.query('UPDATE document_type_statuses SET seq = 3 WHERE doc_type_id = $1 AND code = $2', [typeId.value, 'RETURNED']);
    await h.value.pool.query('UPDATE document_type_statuses SET name_en = $3 WHERE doc_type_id = $1 AND code = $2', [typeId.value, 'STAGE_1', 'With the head of department']);
    expect((await statusesOf(h.value.pool, typeId.value)).map((s) => s.code)).not.toContain('STAGE_2');

    // A type whose list matches its cycle but whose order the CFO chose: the repair must not touch it.
    const cdv = (await h.value.pool.query(`SELECT id FROM document_types WHERE code = 'CDV'`)).rows[0].id as string;
    const chosen = await statusesOf(h.value.pool, cdv);
    await h.value.pool.query('UPDATE document_type_statuses SET seq = seq + 100 WHERE doc_type_id = $1', [cdv]);
    for (const [index, entry] of [...chosen].reverse().entries()) {
      await h.value.pool.query('UPDATE document_type_statuses SET seq = $3 WHERE doc_type_id = $1 AND code = $2', [cdv, entry.code, index + 1]);
    }
    const cdvBefore = await statusesOf(h.value.pool, cdv);

    await repairStatusLists(h.value.pool);

    const repaired = await statusesOf(h.value.pool, typeId.value);
    expect(repaired.map((s) => s.code)).toEqual(LIST_FOR_THREE_STAGES);
    expect(repaired.map((s) => s.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    // The name the CFO gave the stage survives the repair.
    expect(repaired.find((s) => s.code === 'STAGE_1')?.nameEn).toBe('With the head of department');
    expect(await statusesOf(h.value.pool, cdv)).toEqual(cdvBefore);

    // Running it again changes nothing: an installation that is already right is left as it is.
    await repairStatusLists(h.value.pool);
    expect(await statusesOf(h.value.pool, typeId.value)).toEqual(repaired);
  });
});
