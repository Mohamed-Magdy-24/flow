import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['employee', 'employee2', 'deptmanager']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => { await h?.stop(); });

/** A tiny PNG, so the upload policy sees a real image rather than a named blob. */
const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

/** One file as a multipart body, so the real upload route is what the test exercises. */
function multipart(name: string, mime: string, bytes: Buffer): { body: Buffer; contentType: string } {
  const boundary = '----flowtest' + Math.random().toString(16).slice(2);
  const head = Buffer.from(
    `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${name}"\r\nContent-Type: ${mime}\r\n\r\n`,
  );
  const tail = Buffer.from(`\r\n--${boundary}--\r\n`);
  return { body: Buffer.concat([head, bytes, tail]), contentType: `multipart/form-data; boundary=${boundary}` };
}

async function upload(token: string, conversationId: string, name = 'photo.png', mime = 'image/png') {
  const form = multipart(name, mime, png);
  const r = await h.call('POST', `/dm/conversations/${conversationId}/attachments`, {
    token, body: form.body, headers: { 'content-type': form.contentType },
  });
  return { status: r.status, body: r.body as { id?: string } | null };
}

/**
 * His section 14: "He can send a photo, a document ... in a chat". The file belongs to the conversation:
 * the two people in it can read it, and nobody else can.
 */
describe('a file in a direct message', () => {
  it('sends a photo into the chat, and the thread carries it', async () => {
    const conv = await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.deptmanager } });
    const conversationId = (conv.body as { id: string }).id;
    const up = await upload(tokens.employee!, conversationId);
    expect(up.status, JSON.stringify(up.body)).toBe(201);
    const attachmentId = up.body!.id!;
    const sent = await h.call('POST', `/dm/conversations/${conversationId}/messages`, {
      token: tokens.employee!, body: { body: '', attachmentId },
    });
    expect(sent.status, JSON.stringify(sent.body)).toBe(201);
    const thread = await h.call('GET', `/dm/conversations/${conversationId}/messages`, { token: tokens.deptmanager! });
    const row = (thread.body as { items: { attachment_id: string | null; attachment_name: string | null }[] }).items.at(-1)!;
    expect(row.attachment_id).toBe(attachmentId);
    expect(row.attachment_name).toBe('photo.png');
  });

  it('lets the other person in the chat download it, and refuses everyone else', async () => {
    const conv = await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.deptmanager } });
    const conversationId = (conv.body as { id: string }).id;
    const up = await upload(tokens.employee!, conversationId);
    const attachmentId = up.body!.id!;
    const mine = await h.call('GET', `/dm/attachments/${attachmentId}/download`, { token: tokens.deptmanager!, raw: true });
    expect(mine.status).toBe(200);
    const stranger = await h.call('GET', `/dm/attachments/${attachmentId}/download`, { token: tokens.employee2!, raw: true });
    expect([403, 404]).toContain(stranger.status);
  });

  it('refuses a file that belongs to another conversation, and a file type the policy blocks', async () => {
    const a = await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.deptmanager } });
    const b = await h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: h.ids.employee2 } });
    const up = await upload(tokens.employee!, (a.body as { id: string }).id);
    const sent = await h.call('POST', `/dm/conversations/${(b.body as { id: string }).id}/messages`, {
      token: tokens.employee!, body: { body: '', attachmentId: up.body!.id! },
    });
    expect([422, 403, 404]).toContain(sent.status);
    const blocked = await upload(tokens.employee!, (a.body as { id: string }).id, 'evil.exe', 'application/x-msdownload');
    expect(blocked.status).toBe(422);
  });
});
