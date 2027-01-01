import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

/** A tiny PNG, so the upload policy sees a real picture rather than a named blob. */
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** One picture as a multipart body, so the real upload route is what the test exercises. */
function multipart(name: string, mime: string, bytes: Buffer): { body: Buffer; contentType: string } {
  const boundary = '----flowtest' + Math.random().toString(16).slice(2);
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${mime}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { body: Buffer.concat([head, bytes, tail]), contentType: `multipart/form-data; boundary=${boundary}` };
}

async function makeSticker(token: string, name = 'smile.png', mime = 'image/png') {
  const form = multipart(name, mime, png);
  const r = await h.call('POST', '/dm/stickers', { token, body: form.body, headers: { 'content-type': form.contentType } });
  return { status: r.status, body: r.body as { id?: string } | null };
}

async function conversationBetween(token: string, userId: string): Promise<string> {
  const conv = await h.call('POST', '/dm/conversations', { token, body: { userId } });
  return (conv.body as { id: string }).id;
}

/**
 * His section 14: "He can ... send ... stickers, create stickers". A sticker belongs to the person who
 * made it, so it can be sent again; the picture is visible to the two people in the chat and to nobody
 * else, and taking it out of the set never breaks the messages that already carry it.
 */
describe('stickers in a chat', () => {
  it('creates a sticker from a picture and keeps it in that person\'s own set', async () => {
    const made = await makeSticker(tokens.employee!);
    expect(made.status, JSON.stringify(made.body)).toBe(201);
    const mine = await h.call('GET', '/dm/stickers', { token: tokens.employee! });
    const ids = (mine.body as { items: { id: string }[] }).items.map((item) => item.id);
    expect(ids).toContain(made.body!.id!);
    const theirs = await h.call('GET', '/dm/stickers', { token: tokens.deptmanager! });
    expect((theirs.body as { items: { id: string }[] }).items.map((item) => item.id)).not.toContain(made.body!.id!);
  });

  it('sends a sticker into a chat, and the other person in the chat can see the picture', async () => {
    const made = await makeSticker(tokens.employee!);
    const conversationId = await conversationBetween(tokens.employee!, h.ids.deptmanager!);
    const sent = await h.call('POST', `/dm/conversations/${conversationId}/stickers`, {
      token: tokens.employee!, body: { stickerId: made.body!.id! },
    });
    expect(sent.status, JSON.stringify(sent.body)).toBe(201);
    const thread = await h.call('GET', `/dm/conversations/${conversationId}/messages`, { token: tokens.deptmanager! });
    const row = (thread.body as { items: { sticker_id: string | null; body: string }[] }).items.at(-1)!;
    expect(row.sticker_id).toBe(made.body!.id!);
    expect(row.body).toBe('');
    const seen = await h.call('GET', `/dm/stickers/${made.body!.id!}/file`, { token: tokens.deptmanager!, raw: true });
    expect(seen.status).toBe(200);
    const stranger = await h.call('GET', `/dm/stickers/${made.body!.id!}/file`, { token: tokens.employee2!, raw: true });
    expect([403, 404]).toContain(stranger.status);
  });

  it('refuses someone else\'s sticker, a sticker taken out of the set, and a file that is not a picture', async () => {
    const made = await makeSticker(tokens.employee!);
    const stickerId = made.body!.id!;
    const conversationId = await conversationBetween(tokens.deptmanager!, h.ids.employee!);
    const borrowed = await h.call('POST', `/dm/conversations/${conversationId}/stickers`, {
      token: tokens.deptmanager!, body: { stickerId },
    });
    expect([403, 422]).toContain(borrowed.status);
    const notPicture = await makeSticker(tokens.employee!, 'notes.pdf', 'application/pdf');
    expect(notPicture.status).toBe(422);
    const removed = await h.call('DELETE', `/dm/stickers/${stickerId}`, { token: tokens.employee! });
    expect(removed.status).toBe(204);
    const afterRemoval = await h.call('POST', `/dm/conversations/${conversationId}/stickers`, {
      token: tokens.employee!, body: { stickerId },
    });
    expect([403, 422]).toContain(afterRemoval.status);
    const notMine = await h.call('DELETE', `/dm/stickers/${stickerId}`, { token: tokens.employee2! });
    expect([403, 404]).toContain(notMine.status);
  });
});
