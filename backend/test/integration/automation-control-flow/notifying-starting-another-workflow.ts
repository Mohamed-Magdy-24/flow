import { describe, expect, it } from 'vitest';
import { newWorkflow, save, node, h, edge, publish, webhookToken, post, pumpUntil, runOf, token } from './condition.js';

describe('notifying, and starting another workflow', () => {
  it('tells the owner and the step holder of the paper, and nobody twice', async () => {
    const id = await newWorkflow('notify the owner');
    await save(
      id,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('c', 'action', {
          action: 'create_paper',
          typeCode: 'CDV',
          siteFrom: 'fixed',
          siteId: h.value.sites.F1,
          creatorFrom: 'acting_account',
          summary: 'notified paper {{event.name}}',
          amount: '10.00',
          currency: 'EGP',
          values: { payee: 'automation', paymentMethod: 'cash', purpose: 'automation' },
          submit: false,
        }),
        node('n', 'action', {
          action: 'notify',
          audience: 'owner',
          subjectEn: 'A paper arrived',
          subjectAr: 'وصل مستند',
          bodyEn: 'Paper {{event.name}} was created by automation.',
          bodyAr: 'أنشأت الأتمتة المستند {{event.name}}.',
        }),
        node('e', 'end', {}),
      ],
      [edge('t', 'c'), edge('c', 'n'), edge('n', 'e')],
    );
    await publish(id);
    const whToken = await webhookToken(id);
    expect((await post(whToken, { name: 'notify-1' }, 'notify-1')).status).toBe(202);
    await pumpUntil(h.value.services.automationEngine, async () => (await runOf(id))[0]?.status === 'succeeded');

    const paper = await h.value.pool.query<{ id: string }>("SELECT id FROM documents WHERE summary = 'notified paper notify-1'");
    const told = await h.value.pool.query<{ n: string }>('SELECT count(*) AS n FROM notifications WHERE document_id = $1', [paper.rows[0]!.id]);
    expect(Number(told.rows[0]!.n)).toBeGreaterThan(0);
    // One row per person, not one per audience hit.
    const dupes = await h.value.pool.query<{ n: string }>('SELECT count(*) AS n FROM (SELECT user_id FROM notifications WHERE document_id = $1 GROUP BY user_id HAVING count(*) > 1) d', [paper.rows[0]!.id]);
    expect(Number(dupes.rows[0]!.n)).toBe(0);
  }, 90_000);

  it('refuses at publish to start a workflow that does not exist, and one that was never published', async () => {
    // Both were run-time failures before: a board published cleanly and then died with a refusal the
    // person reading the notice could do nothing about. Neither can become true after publish - a
    // version is never un-published, and a workflow that does not exist cannot start existing - so
    // the person looking at the board is the one who is told.
    const target = await newWorkflow('target that is never published');
    const neverPublished = await newWorkflow('starter for an unpublished target');
    await save(
      neverPublished,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('s', 'action', { action: 'start_workflow', workflowId: target }),
        node('e', 'end', {}),
      ],
      [edge('t', 's'), edge('s', 'e')],
    );
    const unpublished = await h.value.call('POST', `/automation/workflows/${neverPublished}/publish`, { token: token.value, body: {} });
    expect(unpublished.status, JSON.stringify(unpublished.body)).toBe(422);
    expect(JSON.stringify(unpublished.body)).toContain('version_not_published');

    const missing = await newWorkflow('starter for a workflow that does not exist');
    await save(
      missing,
      [
        node('t', 'trigger', { type: 'webhook' }),
        node('s', 'action', { action: 'start_workflow', workflowId: '00000000-0000-4000-8000-000000000000' }),
        node('e', 'end', {}),
      ],
      [edge('t', 's'), edge('s', 'e')],
    );
    const unknown = await h.value.call('POST', `/automation/workflows/${missing}/publish`, { token: token.value, body: {} });
    expect(unknown.status, JSON.stringify(unknown.body)).toBe(422);
    expect(JSON.stringify(unknown.body)).toContain('workflow_unknown');
  }, 90_000);
});
