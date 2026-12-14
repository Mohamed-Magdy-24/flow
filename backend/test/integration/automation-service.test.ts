import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * The service behind the automation screens, proved through the API a person actually uses: the
 * overview, one workflow's detail, renaming it, pausing and resuming it, archiving it, issuing and
 * revoking a webhook token, reading its deliveries, and the publish refusals that stop a definition
 * naming something this installation does not have.
 *
 * None of this was exercised while the suite was green, which is why the branch coverage sat at 71%
 * with every test passing.
 */

let h: Harness;
let token = '';

beforeAll(async () => {
  h = await startHarness({ AUTOMATION_BATCH: '25', AUTOMATION_WEBHOOK_PER_MINUTE: '1000' });
  token = await h.login('cfo');
}, 240_000);

afterAll(async () => {
  await h?.stop();
});

const node = (id: string, kind: string, config: Record<string, unknown>) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });
const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });

async function newWorkflow(name: string): Promise<string> {
  const created = await h.call('POST', '/automation/workflows', {
    token,
    body: { nameEn: name, nameAr: name, ownerUserId: h.ids['cfo'], actingUserId: h.ids['cfo'] },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return created.body.id as string;
}

const simpleDefinition = () => ({
  version: 1,
  nodes: [node('t', 'trigger', { type: 'webhook' }), node('e', 'end', {})],
  edges: [edge('t', 'e')],
});

describe('the workflow screens', () => {
  it('reads the overview and one workflow, and answers a workflow that does not exist with a 404', async () => {
    const id = await newWorkflow('overview workflow');
    const overview = await h.call('GET', '/automation/overview', { token });
    expect(overview.status).toBe(200);
    expect(typeof overview.body).toBe('object');

    const detail = await h.call('GET', `/automation/workflows/${id}`, { token });
    expect(detail.status, JSON.stringify(detail.body)).toBe(200);
    expect(detail.body.id).toBe(id);
    expect(Array.isArray(detail.body.versions)).toBe(true);
    expect(Array.isArray(detail.body.tokens)).toBe(true);

    const missing = await h.call('GET', '/automation/workflows/00000000-0000-4000-8000-000000000000', { token });
    expect(missing.status).toBe(404);
  }, 90_000);

  it('renames a workflow and refuses to rename one that is not there', async () => {
    const id = await newWorkflow('before rename');
    const renamed = await h.call('PATCH', `/automation/workflows/${id}`, { token, body: { nameEn: 'after rename', nameAr: 'بعد' } });
    expect([200, 204]).toContain(renamed.status);

    const detail = await h.call('GET', `/automation/workflows/${id}`, { token });
    expect(detail.body.nameEn).toBe('after rename');

    const missing = await h.call('PATCH', '/automation/workflows/00000000-0000-4000-8000-000000000000', { token, body: { nameEn: 'x', nameAr: 'x' } });
    expect(missing.status).toBe(404);
  }, 90_000);

  it('pauses a live workflow, refuses to pause it twice, resumes it, and refuses to resume one that was never published', async () => {
    const id = await newWorkflow('pause and resume');
    await h.call('PUT', `/automation/workflows/${id}/definition`, { token, body: { definition: simpleDefinition() } });
    const published = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
    expect(published.status, JSON.stringify(published.body)).toBe(200);

    const paused = await h.call('POST', `/automation/workflows/${id}/pause`, { token, body: {} });
    expect([200, 204]).toContain(paused.status);
    const pausedTwice = await h.call('POST', `/automation/workflows/${id}/pause`, { token, body: {} });
    expect(pausedTwice.status).toBe(409);

    const resumed = await h.call('POST', `/automation/workflows/${id}/resume`, { token, body: {} });
    expect([200, 204]).toContain(resumed.status);
    const resumedTwice = await h.call('POST', `/automation/workflows/${id}/resume`, { token, body: {} });
    expect(resumedTwice.status).toBe(409);

    // A workflow with a draft but no published version cannot be resumed either.
    const unpublished = await newWorkflow('never published');
    await h.call('PUT', `/automation/workflows/${unpublished}/definition`, { token, body: { definition: simpleDefinition() } });
    const resumeDraft = await h.call('POST', `/automation/workflows/${unpublished}/resume`, { token, body: {} });
    expect(resumeDraft.status).toBe(409);
  }, 90_000);

  it('archives a workflow, and then it is gone from the list', async () => {
    const id = await newWorkflow('archive me');
    const archived = await h.call('DELETE', `/automation/workflows/${id}`, { token });
    expect([200, 204]).toContain(archived.status);
    const list = await h.call('GET', '/automation/workflows', { token });
    expect((list.body.items as { id: string }[]).some((w) => w.id === id)).toBe(false);
    const archivedTwice = await h.call('DELETE', '/automation/workflows/00000000-0000-4000-8000-000000000000', { token });
    expect(archivedTwice.status).toBe(404);
  }, 90_000);

  it('issues a webhook token, lists it without the secret, revokes it, and answers a second revoke with a 404', async () => {
    const id = await newWorkflow('tokens');
    const issued = await h.call('POST', `/automation/workflows/${id}/tokens`, { token, body: { label: 'first' } });
    expect(issued.status).toBe(201);
    expect(typeof issued.body.token).toBe('string');

    const detail = await h.call('GET', `/automation/workflows/${id}`, { token });
    const listed = (detail.body.tokens as { id: string; label: string; token?: string }[]).find((t) => t.label === 'first')!;
    expect(listed).toBeDefined();
    // The token is written once and never returned again.
    expect(listed.token).toBeUndefined();

    const revoked = await h.call('DELETE', `/automation/workflows/${id}/tokens/${listed.id}`, { token });
    expect([200, 204]).toContain(revoked.status);
    const again = await h.call('DELETE', `/automation/workflows/${id}/tokens/${listed.id}`, { token });
    expect(again.status).toBe(404);
  }, 90_000);

  it('reads the deliveries of a workflow that has had none', async () => {
    const id = await newWorkflow('deliveries');
    const deliveries = await h.call('GET', `/automation/workflows/${id}/deliveries`, { token });
    expect(deliveries.status).toBe(200);
    expect(deliveries.body.items).toEqual([]);
  }, 90_000);
});

describe('publishing refuses a definition that names something this installation does not have', () => {
  const save = (id: string, definition: unknown) => h.call('PUT', `/automation/workflows/${id}/definition`, { token, body: { definition } });

  it('refuses a status the document type does not carry', async () => {
    const id = await newWorkflow('bad status');
    const saved = await save(id, {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'paper_status', statuses: ['NOT_A_STATUS'] }), node('e', 'end', {})],
      edges: [edge('t', 'e')],
    });
    expect(saved.status).toBe(200);
    const published = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
    expect(published.status).toBe(422);
    expect(JSON.stringify(published.body)).toContain('status_unknown');
  }, 90_000);

  it('refuses a role the installation does not have, on an action and on a notify', async () => {
    const id = await newWorkflow('bad role');
    // The trigger carries a paper, because an action on "the trigger's paper" from a webhook trigger can
    // never find one; that board is refused at save now, and this test is about the role.
    const saved = await save(id, {
      version: 1,
      nodes: [
        node('t', 'trigger', { type: 'paper_status', statuses: ['IN_REVIEW'] }),
        node('a', 'action', { action: 'assign_stage', target: 'trigger_paper', toRole: 'not_a_role' }),
        node('n', 'action', { action: 'notify', audience: 'role', role: 'not_a_role', subjectEn: 's', subjectAr: 'س', bodyEn: 'b', bodyAr: 'ب' }),
        node('e', 'end', {}),
      ],
      edges: [edge('t', 'a'), edge('a', 'n'), edge('n', 'e')],
    });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    const published = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
    expect(published.status).toBe(422);
    expect(JSON.stringify(published.body)).toContain('role_unknown');
  }, 90_000);

  it('refuses a start_workflow naming a workflow that does not exist', async () => {
    const id = await newWorkflow('bad target');
    const saved = await save(id, {
      version: 1,
      nodes: [
        node('t', 'trigger', { type: 'webhook' }),
        node('s', 'action', { action: 'start_workflow', workflowId: '00000000-0000-4000-8000-000000000000' }),
        node('e', 'end', {}),
      ],
      edges: [edge('t', 's'), edge('s', 'e')],
    });
    expect(saved.status).toBe(200);
    const published = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
    expect(published.status).toBe(422);
    expect(JSON.stringify(published.body)).toContain('workflow_unknown');
  }, 90_000);
});

describe('a save the server judges invalid is refused, and the last valid definition stays', () => {
  const save = (id: string, definition: unknown) => h.call('PUT', `/automation/workflows/${id}/definition`, { token, body: { definition } });

  it('refuses a board with no connector and leaves the stored definition as it was', async () => {
    // The audit's case: a trigger and an action with nothing between them. The save used to answer 200
    // with two issues and store the board anyway, so the screen read back an invalid board as saved work
    // and the workflow's draft held two nodes with nothing joining them.
    const id = await newWorkflow('incomplete board');
    const good = await save(id, simpleDefinition());
    expect(good.status, JSON.stringify(good.body)).toBe(200);

    const incomplete = await save(id, {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('a', 'action', { action: 'notify', audience: 'creator', subjectEn: 's', subjectAr: 'س', bodyEn: 'b', bodyAr: 'ب' })],
      edges: [],
    });
    expect(incomplete.status, JSON.stringify(incomplete.body)).toBe(422);
    const fields = JSON.stringify(incomplete.body.error.fields);
    expect(fields).toContain('edge_invalid');
    expect(fields).toContain('node_unreachable');

    // Nothing was stored: the draft is still the board that was valid, which is the same version the
    // save before the refusal returned, and it is still publishable.
    const versions = await h.pool.query('SELECT count(*)::int AS n FROM automation_versions WHERE workflow_id = $1', [id]);
    expect(versions.rows[0].n).toBe(1);
    const published = await h.call('POST', `/automation/workflows/${id}/publish`, { token, body: {} });
    expect(published.status, JSON.stringify(published.body)).toBe(200);
    expect(published.body.versionId).toBe(good.body.versionId);
  }, 90_000);
});
