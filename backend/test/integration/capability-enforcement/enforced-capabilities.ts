import { describe, expect, it } from 'vitest';
import { ctx, tokens, download, setOv, upload } from './setup.js';

describe('enforced capabilities', () => {
  it('files.download: allowed by default, refused by the server once denied, restored when cleared', async () => {
    expect((await download(tokens.employee!)).status).toBe(200);
    expect((await setOv('employee', [{ key: 'files.download', effect: 'deny' }])).status).toBe(204);
    const denied = await download(tokens.employee!);
    expect(denied.status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
    expect((await download(tokens.employee!)).status).toBe(200);
  });

  it('files.upload, documents.exportPdf, chat and DM denies are refused', async () => {
    expect((await setOv('employee', [
      { key: 'files.upload', effect: 'deny' }, { key: 'documents.exportPdf', effect: 'deny' },
      { key: 'communication.chat', effect: 'deny' }, { key: 'communication.dm', effect: 'deny' },
    ])).status).toBe(204);
    expect((await upload(tokens.employee!, 'b.txt')).status).toBe(403);
    expect((await ctx.h.call('GET', `/documents/${ctx.docId}/pdf`, { token: tokens.employee!, raw: true })).status).toBe(403);
    expect((await ctx.h.call('POST', `/documents/${ctx.docId}/messages`, { token: tokens.employee!, body: { body: 'hi' } })).status).toBe(403);
    expect((await ctx.h.call('POST', '/dm/conversations', { token: tokens.employee!, body: { userId: ctx.h.ids.cfo } })).status).toBe(403);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('reports.export: the export flag is refused when denied, plain listing still works', async () => {
    expect((await ctx.h.call('GET', '/documents?export=1', { token: tokens.employee! })).status).toBe(200);
    expect((await setOv('employee', [{ key: 'reports.export', effect: 'deny' }])).status).toBe(204);
    expect((await ctx.h.call('GET', '/documents?export=1', { token: tokens.employee! })).status).toBe(403);
    expect((await ctx.h.call('GET', '/documents', { token: tokens.employee! })).status).toBe(200);
    expect((await setOv('employee', [])).status).toBe(204);
  });

  it('visibility.otherFactories: an allow lets a factory-bound account see the other factory', async () => {
    const before = await ctx.h.call('GET', '/sites', { token: tokens.employee! });
    expect(before.body.items.length).toBe(1);
    expect((await setOv('employee', [{ key: 'visibility.otherFactories', effect: 'allow' }])).status).toBe(204);
    const after = await ctx.h.call('GET', '/sites', { token: tokens.employee! });
    expect(after.body.items.length).toBeGreaterThan(1);
    expect((await setOv('employee', [])).status).toBe(204);
  });
});
