import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from '../harness.js';

export const h: { value: Harness } = { value: undefined as unknown as Harness };

export const token: { value: string } = { value: '' };

beforeAll(async () => {
  h.value = await startHarness({ AUTOMATION_BATCH: '25', AUTOMATION_WEBHOOK_PER_MINUTE: '1000' });
  token.value = await h.value.login('cfo');
}, 240_000);

afterAll(async () => {
  await h.value?.stop();
});

export const node = (id: string, kind: string, config: Record<string, unknown>) => ({ id, kind, labelEn: id, labelAr: id, x: 0, y: 0, config });

export const edge = (from: string, to: string, when: string | null = null) => ({ from, to, when });

export async function newWorkflow(name: string): Promise<string> {
  const created = await h.value.call('POST', '/automation/workflows', {
    token: token.value,
    body: { nameEn: name, nameAr: name, ownerUserId: h.value.ids['cfo'], actingUserId: h.value.ids['cfo'] },
  });
  expect(created.status, JSON.stringify(created.body)).toBe(201);
  return created.body.id as string;
}

export const finishedBoard = () => ({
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

export const save = (id: string, definition: unknown) => h.value.call('PUT', `/automation/workflows/${id}/definition`, { token: token.value, body: { definition } });

export const publish = (id: string, versionId?: string) =>
  h.value.call('POST', `/automation/workflows/${id}/publish`, { token: token.value, body: versionId ? { versionId } : {} });

export const detail = async (id: string) => {
  const r = await h.value.call('GET', `/automation/workflows/${id}`, { token: token.value });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  return r.body as { current: { id: string; versionNo: number; definition: { nodes: { id: string }[] } } | null; draft: { id: string; versionNo: number } | null; status: string };
};

describe('publishing refuses a board the canvas is already refusing', () => {
  it('refuses to publish a board with no cards at all, and the workflow stays unpublished', async () => {
    const id = await newWorkflow('empty board');
    const saved = await save(id, { version: 1, nodes: [], edges: [] });
    // The save itself is refused: a board the server has judged unrunnable is not stored as a draft
    // that reads back as saved work. The refusal carries the same reason the list on the screen uses.
    expect(saved.status, JSON.stringify(saved.body)).toBe(422);
    expect(Object.keys(saved.body.error.fields).length).toBeGreaterThan(0);

    // There is no version to publish at all, which is the point: nothing invalid was stored.
    const refused = await publish(id);
    expect(refused.status, JSON.stringify(refused.body)).toBe(404);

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
    expect(saved.status, JSON.stringify(saved.body)).toBe(422);
    // The refusal names the card, so the list on the screen and the answer from the server agree.
    expect(JSON.stringify(saved.body)).toContain('@a');
    // Nothing was stored: no draft, so a reload shows the last board that was valid rather than a
    // half-built one pretending to be saved work.
    const draft = await detail(id);
    expect(draft.draft).toBeNull();
    const versions = await h.value.pool.query('SELECT count(*)::int AS n FROM automation_versions WHERE workflow_id = $1', [id]);
    expect(versions.rows[0].n).toBe(0);

    // There is no version to publish at all, which is the point: nothing invalid was stored.
    const refused = await publish(id);
    expect(refused.status, JSON.stringify(refused.body)).toBe(404);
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
    expect(saved.status, JSON.stringify(saved.body)).toBe(422);
    const fields = saved.body.error.fields as Record<string, string>;
    const aboutTheCard = Object.values(fields).filter((value) => value.endsWith('@a'));
    expect(aboutTheCard.map((value) => value.split('@')[0])).toEqual(['node_unreachable']);

    // There is no version to publish at all, which is the point: nothing invalid was stored.
    const refused = await publish(id);
    expect(refused.status, JSON.stringify(refused.body)).toBe(404);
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
    const list = await h.value.call('GET', '/automation/workflows', { token: token.value });
    const row = (list.body.items as { id: string; status: string; trigger: { type: string } | null }[]).find((w) => w.id === id);
    expect(row?.status).toBe('live');
    expect(row?.trigger?.type).toBe('webhook');

    // And the index the engine reads when a paper arrives names this workflow on this version, so a
    // submitted paper finds it: an empty published version is indexed on nothing.
    const index = await h.value.pool.query<{ version_id: string; trigger_type: string }>(
      'SELECT version_id, trigger_type FROM automation_trigger_index WHERE workflow_id = $1',
      [id],
    );
    expect(index.rows).toEqual([{ version_id: saved.body.versionId, trigger_type: 'webhook' }]);
  }, 90_000);
});
