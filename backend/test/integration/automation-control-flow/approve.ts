import { describe, expect, it } from 'vitest';
import { edge, h, newWorkflow, node, post, publish, pumpUntil, runOf, save, token, webhookToken } from './condition.js';

/** A type an ordinary user raises, so a submit really enters review and there is a stage to approve. */
async function reviewType(code: string): Promise<void> {
  const added = await h.value.call('POST', '/admin/document-types', {
    token: token.value,
    body: {
      code,
      nameEn: `Approve proof ${code}`,
      nameAr: 'اختبار الموافقة',
      creatorRoles: ['standard_user'],
      enabled: true,
      amountRequired: false,
      minAttachments: 0,
      terminalState: 'APPROVED',
      approvalFields: [],
      fields: [],
      steps: [{ roleCode: 'cfo', resolver: 'fixed_role', actionKind: 'approve' }],
    },
  });
  expect(added.status, JSON.stringify(added.body)).toBe(201);
  const employee = await h.value.login('employee');
  const me = await h.value.call('GET', '/me', { token: employee });
  const granted = await h.value.call('PUT', `/access/users/${me.body.id}`, { token: token.value, body: { typeCodes: ['CDV', code], siteIds: [h.value.sites.F1] } });
  if (granted.status === 202) {
    const gm = await h.value.login('gm');
    expect((await h.value.call('POST', `/privilege-changes/${granted.body.privilegeChangeRequestId}/approve`, { token: gm, body: {} })).status).toBe(200);
  } else {
    expect(granted.status, JSON.stringify(granted.body)).toBe(204);
  }
}

async function inReviewPaper(code: string): Promise<{ id: string; number: string; creatorId: string }> {
  const as = await h.value.login('employee');
  const created = await h.value.call('POST', '/documents', {
    token: as,
    body: { typeCode: code, siteId: h.value.sites.F1, summary: 'Paper to approve', amount: '10.00', currency: 'EGP', payload: {} },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  const id = created.body.id as string;
  const submitted = await h.value.call('POST', `/documents/${id}/submit`, { token: as, body: { version: created.body.version } });
  expect(submitted.status, JSON.stringify(submitted.body)).toBe(204);
  const detail = await h.value.call('GET', `/documents/${id}`, { token: as });
  expect(detail.body.status).toBe('IN_REVIEW');
  return { id, number: detail.body.number as string, creatorId: (await h.value.call('GET', '/me', { token: as })).body.id as string };
}

const notifications = async (documentId: string) =>
  (await h.value.pool.query<{ user_id: string; event: string; payload: { subjectAr: string; bodyAr: string; bodyEn: string } }>(
    'SELECT user_id, event, payload FROM notifications WHERE document_id = $1 AND event IN (\'automation_approved\', \'automation_execute\') ORDER BY created_at',
    [documentId],
  )).rows;

describe('the approve box', () => {
  it('approves the paper of the run and congratulates its owner in his language, with the paper name', async () => {
    await reviewType('APR');
    const paper = await inReviewPaper('APR');
    const id = await newWorkflow('approve box');
    const saved = await save(id, [
      node('t', 'trigger', { type: 'webhook' }),
      node('a', 'approve', {}),
      node('e', 'end', {}),
    ], [edge('t', 'a'), edge('a', 'e')]);
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { documentId: paper.id }, 'approve-1')).status).toBe(202);
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const after = await h.value.call('GET', `/documents/${paper.id}`, { token: await h.value.login('employee') });
    expect(after.body.status).toBe('APPROVED');
    const rows = await notifications(paper.id);
    expect(rows).toHaveLength(1);
    expect(rows[0]!.user_id).toBe(paper.creatorId);
    expect(rows[0]!.payload.bodyAr).toContain('مبروك');
    expect(rows[0]!.payload.bodyAr).toContain(paper.number);
    expect(rows[0]!.payload.bodyEn).toContain(paper.number);
    expect(rows[0]!.payload.bodyEn).toContain('has been approved');
  }, 90_000);

  it('tells the person named to execute it, and only him, when the box names one', async () => {
    await reviewType('APX');
    const paper = await inReviewPaper('APX');
    const id = await newWorkflow('approve box with an executor');
    const saved = await save(id, [
      node('t', 'trigger', { type: 'webhook' }),
      node('a', 'approve', { executorUserId: h.value.ids['gm'] }),
      node('e', 'end', {}),
    ], [edge('t', 'a'), edge('a', 'e')]);
    expect(saved.issues).toEqual([]);
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { documentId: paper.id }, 'approve-2')).status).toBe(202);
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const rows = await notifications(paper.id);
    expect(rows).toHaveLength(2);
    const executor = rows.find((row) => row.user_id === h.value.ids['gm']);
    expect(executor?.payload.bodyAr).toContain('لتنفيذها');
    expect(rows.filter((row) => row.user_id === paper.creatorId)).toHaveLength(1);
  }, 90_000);

  it('refuses a box with a field it does not have', async () => {
    const id = await newWorkflow('approve box with a comment');
    const saved = await h.value.call('PUT', `/automation/workflows/${id}/definition`, {
      token: token.value,
      body: { definition: { version: 1, nodes: [node('t', 'trigger', { type: 'webhook' }), node('a', 'approve', { comment: 'well done' }), node('e', 'end', {})], edges: [edge('t', 'a'), edge('a', 'e')] } },
    });
    expect(saved.status, JSON.stringify(saved.body)).toBe(422);
    expect(JSON.stringify(saved.body)).toContain('definition_invalid@a');
  }, 60_000);
});
