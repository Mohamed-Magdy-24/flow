import { describe, expect, it } from 'vitest';
import { node, edge, h, newWorkflow, save, detail, publish } from './publishing-refuses-board-canvas-already.js';

describe('publishing refuses a board that can only fail on its first run', () => {
  const board = (trigger: Record<string, unknown>, action: Record<string, unknown>) => ({
    version: 1,
    nodes: [node('t', 'trigger', trigger), node('a', 'action', action), node('e', 'end', {})],
    edges: [edge('t', 'a'), edge('a', 'e')],
  });

  const createPaper = (extra: Record<string, unknown> = {}) => ({
    action: 'create_paper',
    typeCode: 'CDV',
    siteFrom: 'fixed',
    siteId: h.value.sites.F1,
    creatorFrom: 'fixed',
    creatorId: h.value.ids['cfo'],
    summary: 'Raised by the automation',
    submit: false,
    ...extra,
  });

  // Two walls now: a board whose cards cannot be wired together is refused when it is saved, and a
  // board that names something this installation does not have is refused when it is published. The
  // test says which wall it expects, so a refusal that moved is not mistaken for a pass.
  const refusedWith = async (definition: unknown, expected: string, wall: 'save' | 'publish') => {
    const id = await newWorkflow(`refusal ${expected}`);
    const saved = await save(id, definition);
    if (wall === 'save') {
      expect(saved.status, JSON.stringify(saved.body)).toBe(422);
      expect(JSON.stringify(saved.body)).toContain(expected);
      const versions = await h.value.pool.query('SELECT count(*)::int AS n FROM automation_versions WHERE workflow_id = $1', [id]);
      expect(versions.rows[0].n).toBe(0);
      expect((await detail(id)).current).toBeNull();
      return id;
    }
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    const refused = await publish(id, saved.body.versionId as string);
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect(JSON.stringify(refused.body)).toContain(expected);
    // Nothing went live, so the header cannot say this workflow is running.
    const after = await detail(id);
    expect(after.current).toBeNull();
    return id;
  };

  it('refuses a new paper with no factory when the factory is fixed', async () => {
    await refusedWith(board({ type: 'paper_created' }, createPaper({ siteId: null })), 'definition_invalid', 'save');
  }, 60_000);

  it('refuses a new paper with no creator when the creator is fixed', async () => {
    await refusedWith(board({ type: 'paper_created' }, createPaper({ creatorId: null })), 'definition_invalid', 'save');
  }, 60_000);

  it('refuses a creator taken from the trigger on a webhook, which carries no actor', async () => {
    await refusedWith(board({ type: 'webhook' }, createPaper({ creatorFrom: 'trigger_actor' })), 'account_unknown', 'save');
  }, 60_000);

  it('refuses a factory taken from the trigger on a webhook, which carries no paper', async () => {
    await refusedWith(board({ type: 'webhook' }, createPaper({ siteFrom: 'trigger' })), 'definition_invalid', 'save');
  }, 60_000);

  it('refuses a notify addressed to one person with no person named', async () => {
    const notify = {
      action: 'notify',
      audience: 'user',
      subjectEn: 'Hello',
      subjectAr: 'مرحبًا',
      bodyEn: 'Body',
      bodyAr: 'النص',
    };
    await refusedWith(board({ type: 'webhook' }, notify), 'notification_refused', 'publish');
  }, 60_000);

  it('refuses a notify addressed to a role with no role named', async () => {
    const notify = {
      action: 'notify',
      audience: 'role',
      subjectEn: 'Hello',
      subjectAr: 'مرحبًا',
      bodyEn: 'Body',
      bodyAr: 'النص',
    };
    await refusedWith(board({ type: 'webhook' }, notify), 'notification_refused', 'publish');
  }, 60_000);

  it('refuses a start_workflow whose target has never been published', async () => {
    const target = await newWorkflow('never published target');
    await refusedWith(board({ type: 'webhook' }, { action: 'start_workflow', workflowId: target }), 'version_not_published', 'publish');
  }, 60_000);

  it('refuses a decide on a paper the acting account raised itself, which it can never decide', async () => {
    const definition = {
      version: 1,
      nodes: [
        node('t', 'trigger', { type: 'paper_created' }),
        node('c', 'action', createPaper({ creatorFrom: 'acting_account', submit: true })),
        node('d', 'action', { action: 'decide', target: 'created_paper', decision: 'approve' }),
        node('e', 'end', {}),
      ],
      edges: [edge('t', 'c'), edge('c', 'd'), edge('d', 'e')],
    };
    await refusedWith(definition, 'acting_account_not_allowed', 'publish');
  }, 60_000);

  it('still publishes a board whose new paper names a real factory and a real creator', async () => {
    const id = await newWorkflow('a board that can run');
    const saved = await save(id, board({ type: 'paper_created' }, createPaper({ submit: true })));
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect(saved.body.issues).toEqual([]);
    const published = await publish(id, saved.body.versionId as string);
    expect(published.status, JSON.stringify(published.body)).toBe(200);
    expect((await detail(id)).status).toBe('live');
  }, 60_000);
});
