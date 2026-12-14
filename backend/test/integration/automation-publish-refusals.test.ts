import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

/**
 * Publish used to report success over a board the canvas was already refusing.
 *
 * The canvas refuses an unfinished card in plain sentences and lists them under "Why it cannot run
 * yet", but Publish asked a weaker question - only whether the definition named things this
 * installation has - so an empty board published as "version 1" and a half-built one published as
 * the next version. Both went live, both did nothing, and the toast said it worked. The tests below
 * are named for what publish refuses and for what it must publish, because those are the two halves
 * that were wrong: it refused nothing, and what it published was not what was on screen.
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

/** A board the canvas would accept: a trigger, a card that tells someone, and an end. */
const finishedBoard = () => ({
  version: 1,
  nodes: [
    node('t', 'trigger', { type: 'webhook' }),
    node('a', 'action', {
      action: 'notify',
      audience: 'owner',
      subjectEn: 'A paper arrived',
      subjectAr: 'وصل مستند',
      bodyEn: 'A paper arrived and the workflow ran.',
      bodyAr: 'وصل مستند وتم تشغيل الأتمتة.',
    }),
    node('e', 'end', {}),
  ],
  edges: [edge('t', 'a'), edge('a', 'e')],
});

const save = (id: string, definition: unknown) => h.call('PUT', `/automation/workflows/${id}/definition`, { token, body: { definition } });
const publish = (id: string, versionId?: string) =>
  h.call('POST', `/automation/workflows/${id}/publish`, { token, body: versionId ? { versionId } : {} });
const detail = async (id: string) => {
  const r = await h.call('GET', `/automation/workflows/${id}`, { token });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body as { current: { id: string; versionNo: number; definition: { nodes: { id: string }[] } } | null; draft: { id: string; versionNo: number } | null; status: string };
};

describe('publishing refuses a board the canvas is already refusing', () => {
  it('refuses to publish a board with no cards at all, and the workflow stays unpublished', async () => {
    const id = await newWorkflow('empty board');
    const saved = await save(id, { version: 1, nodes: [], edges: [] });
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    // The save said so, in the words the panel uses.
    expect((saved.body.issues as { code: string }[]).length).toBeGreaterThan(0);

    const refused = await publish(id);
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    // Refused with the same reason the save reported, so the list on the screen and the answer from
    // the server are one sentence rather than two.
    const reported = (saved.body.issues as { code: string }[])[0]!.code;
    expect(JSON.stringify(refused.body)).toContain(reported);

    // Nothing was published, so the header cannot say "live on version 1" and the runs tab has
    // nothing to wait for.
    const after = await detail(id);
    expect(after.current).toBeNull();
    expect(after.status).not.toBe('live');
  }, 90_000);

  it('refuses to publish a card that is not finished, naming that card', async () => {
    const id = await newWorkflow('unfinished card');
    const unfinished = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'webhook' }), node('a', 'action', { action: 'notify' }), node('e', 'end', {})],
      edges: [edge('t', 'a'), edge('a', 'e')],
    };
    const saved = await save(id, unfinished);
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect((saved.body.issues as { nodeId?: string }[]).some((i) => i.nodeId === 'a')).toBe(true);
    // The half-built board is kept, not thrown away: a reload has to show the cards the person drew,
    // and it was this that made the canvas come back empty.
    const draft = await detail(id);
    expect(draft.draft?.id).toBe(saved.body.versionId);
    expect((draft.draft as unknown as { definition: { nodes: { id: string }[] } }).definition.nodes.map((n) => n.id).sort()).toEqual(['a', 'e', 't']);

    const refused = await publish(id);
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    // The refusal names the card, so the list on the screen and the answer from the server agree.
    expect(JSON.stringify(refused.body)).toContain('@a');
    expect((await detail(id)).current).toBeNull();
  }, 90_000);

  it('refuses an unconnected card once, naming the card rather than the mistake twice', async () => {
    // A board with two cards and no connector between them is one mistake, so it reads as one line
    // about the card that is not wired in - not as a missing way out as well.
    const id = await newWorkflow('cards nobody connected');
    const board = {
      version: 1,
      nodes: [node('t', 'trigger', { type: 'paper_submitted' }), node('a', 'action', { action: 'notify', audience: 'owner', subjectEn: 's', subjectAr: 'س', bodyEn: 'b', bodyAr: 'ب' })],
      edges: [],
    };
    const saved = await save(id, board);
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    const aboutTheCard = (saved.body.issues as { code: string; nodeId?: string }[]).filter((i) => i.nodeId === 'a');
    expect(aboutTheCard.map((i) => i.code)).toEqual(['node_unreachable']);

    const refused = await publish(id);
    expect(refused.status, JSON.stringify(refused.body)).toBe(422);
    expect(JSON.stringify(refused.body)).toContain('node_unreachable@a');
    expect(JSON.stringify(refused.body)).not.toContain('action_out@a');
    expect((await detail(id)).current).toBeNull();
  }, 90_000);

  it('publishes exactly the board that was saved, and the live version holds those cards', async () => {
    const id = await newWorkflow('what you see is what goes live');
    const board = finishedBoard();
    const saved = await save(id, board);
    expect(saved.status, JSON.stringify(saved.body)).toBe(200);
    expect(saved.body.issues).toEqual([]);

    const published = await publish(id, saved.body.versionId as string);
    expect(published.status, JSON.stringify(published.body)).toBe(200);
    expect(published.body.versionId).toBe(saved.body.versionId);

    // The live version is the one that was just saved, with the same cards on it - not a different
    // version that happened to be the latest row, and not an empty one.
    const after = await detail(id);
    expect(after.current?.id).toBe(saved.body.versionId);
    expect(after.current?.versionNo).toBe(published.body.versionNo);
    expect(after.current?.definition.nodes.map((n) => n.id).sort()).toEqual(['a', 'e', 't']);
    expect(after.status).toBe('live');

    // Proved from the list, not only from the editor: the row a person sees carries the trigger the
    // published board fires on, instead of the dash that came with an empty published version.
    const list = await h.call('GET', '/automation/workflows', { token });
    const row = (list.body.items as { id: string; status: string; trigger: { type: string } | null }[]).find((w) => w.id === id);
    expect(row?.status).toBe('live');
    expect(row?.trigger?.type).toBe('webhook');

    // And the index the engine reads when a paper arrives names this workflow on this version, so a
    // submitted paper finds it: an empty published version is indexed on nothing.
    const index = await h.pool.query<{ version_id: string; trigger_type: string }>(
      'SELECT version_id, trigger_type FROM automation_trigger_index WHERE workflow_id = $1',
      [id],
    );
    expect(index.rows).toEqual([{ version_id: saved.body.versionId, trigger_type: 'webhook' }]);
  }, 90_000);
});
