import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'deptmanager', 'cfo', 'factorymanager']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

interface Conversation { id: string; peer_name: string; pinned_at: string | null; archived_at: string | null }

const list = async (as: string, includeArchived = false) => {
  const r = await h.call('GET', `/dm/conversations${includeArchived ? '?includeArchived=1' : ''}`, { token: tokens[as]! });
  expect(r.status).toBe(200);
  return (r.body as { items: Conversation[] }).items;
};

async function openWith(as: string, userId: string | undefined): Promise<string> {
  if (!userId) throw new Error('no such user');
  const r = await h.call('POST', '/dm/conversations', { token: tokens[as]!, body: { userId } });
  expect([200, 201]).toContain(r.status);
  return (r.body as { id: string }).id;
}

/**
 * His section 14: "pin any chat he wants, and archive any chat he wants, exactly like WhatsApp". Both
 * are the person's own view: one side pinning or archiving does nothing to the other side's list.
 */
describe('pinning and archiving a chat', () => {
  it('pins a chat to the top of that person\'s list only', async () => {
    const older = await openWith('employee', h.ids.deptmanager);
    const newer = await openWith('employee', h.ids.factorymanager);
    await h.call('POST', `/dm/conversations/${older}/messages`, { token: tokens.employee!, body: { body: 'first' } });
    await h.call('POST', `/dm/conversations/${newer}/messages`, { token: tokens.employee!, body: { body: 'second' } });
    const before = await list('employee');
    expect(before[0]?.id).toBe(newer);

    expect((await h.call('POST', `/dm/conversations/${older}/pin`, { token: tokens.employee!, body: { pinned: true } })).status).toBe(204);
    const after = await list('employee');
    expect(after[0]?.id).toBe(older);
    expect(after[0]?.pinned_at).toBeTruthy();

    // The other person's list is untouched.
    const other = await list('deptmanager');
    expect(other.find((c) => c.id === older)?.pinned_at ?? null).toBeNull();

    expect((await h.call('POST', `/dm/conversations/${older}/pin`, { token: tokens.employee!, body: { pinned: false } })).status).toBe(204);
    expect((await list('employee'))[0]?.id).toBe(newer);
  });

  it('archives a chat out of the list, keeps it findable, and leaves the other side alone', async () => {
    const id = await openWith('cfo', h.ids.deptmanager);
    await h.call('POST', `/dm/conversations/${id}/messages`, { token: tokens.cfo!, body: { body: 'archive me' } });
    expect((await h.call('POST', `/dm/conversations/${id}/archive`, { token: tokens.cfo!, body: { archived: true } })).status).toBe(204);

    expect((await list('cfo')).some((c) => c.id === id)).toBe(false);
    expect((await list('cfo', true)).some((c) => c.id === id)).toBe(true);
    expect((await list('deptmanager')).some((c) => c.id === id)).toBe(true);

    expect((await h.call('POST', `/dm/conversations/${id}/archive`, { token: tokens.cfo!, body: { archived: false } })).status).toBe(204);
    expect((await list('cfo')).some((c) => c.id === id)).toBe(true);
  });

  it('refuses a chat that is not this person\'s', async () => {
    const id = await openWith('cfo', h.ids.deptmanager);
    expect((await h.call('POST', `/dm/conversations/${id}/pin`, { token: tokens.employee!, body: { pinned: true } })).status).toBe(404);
  });
});
