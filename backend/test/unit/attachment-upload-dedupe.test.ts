import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AttachmentService } from '../../src/application/attachment-service.js';
import { uploadPolicy } from '../../src/domain/upload-policy.js';
import type { Principal } from '../../src/domain/authorization.js';
import type { AttachmentRow } from '../../src/infrastructure/repositories/attachment-repository.js';
import { LocalAttachmentStore } from '../../src/infrastructure/storage/local-attachment-store.js';

let root = '';

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'flow-dedupe-test-'));
});

afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

async function filesUnder(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const entry of await readdir(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile()) out.push(entry.name);
  }
  return out;
}

const principal: Principal = { id: 'u1', roles: [], siteIds: ['s1'], departmentId: null, managedDepartmentIds: [] };

/** In-memory attachment rows; only the calls the upload path makes. */
function fakeAttachments(failInsertWhen?: (sha: string) => boolean) {
  const rows: AttachmentRow[] = [];
  return {
    rows,
    async findBySha(_db: unknown, sha: string) {
      const r = rows.find((x) => x.sha256 === sha);
      return r ? { storageKey: r.storageKey, byteSize: r.byteSize } : null;
    },
    async insert(_db: unknown, row: Omit<AttachmentRow, 'id' | 'createdAt' | 'uploadedByName'>) {
      if (failInsertWhen?.(row.sha256)) throw new Error('insert failed');
      const full = { ...row, id: `a${rows.length + 1}`, createdAt: new Date().toISOString(), uploadedByName: '' };
      rows.push(full);
      return full;
    },
  };
}

function buildService(attachments: ReturnType<typeof fakeAttachments>, store: LocalAttachmentStore) {
  // The pool only needs to hand out a client for the transaction; the document is the creator's own.
  const client = { query: async () => ({ rows: [] }), release: () => undefined };
  const pool = { connect: async () => client, query: async () => ({ rows: [] }) } as unknown as pg.Pool;
  const docs = { detail: async () => ({ id: 'd1', siteId: 's1', creatorId: 'u1', status: 'DRAFT', departmentId: null }) };
  const audit = { append: async () => undefined };
  return new AttachmentService(
    pool,
    docs as never,
    attachments as never,
    audit as never,
    store,
    1_000_000,
    { maxEntries: 10, maxTotalBytes: 1_000_000 },
    50,
    uploadPolicy([], []),
  );
}

const upload = (service: AttachmentService, fileName: string, body: string) =>
  service.upload(principal, 'd1', { fileName, mimeType: 'application/pdf', data: Readable.from([Buffer.from(body)]) });

describe('attachment upload does not write a second copy of the same content', () => {
  it('a duplicate gets a row that points at the stored copy, with no second file written', async () => {
    const store = new LocalAttachmentStore(root);
    const attachments = fakeAttachments();
    const service = buildService(attachments, store);

    const first = await upload(service, 'invoice.pdf', 'same bytes');
    expect(await filesUnder(root)).toHaveLength(1);

    const second = await upload(service, 'copy.pdf', 'same bytes');
    expect(await filesUnder(root)).toHaveLength(1);
    expect(second.storageKey).toBe(first.storageKey);
    expect(second.id).not.toBe(first.id);
    expect(attachments.rows).toHaveLength(2);
  });

  it('different content is still written as a new file', async () => {
    const store = new LocalAttachmentStore(root);
    const attachments = fakeAttachments();
    const service = buildService(attachments, store);

    const first = await upload(service, 'a.pdf', 'one');
    const second = await upload(service, 'b.pdf', 'two');
    expect(second.storageKey).not.toBe(first.storageKey);
    expect(await filesUnder(root)).toHaveLength(2);
  });

  it('removes the copy it wrote when the row cannot be saved', async () => {
    const store = new LocalAttachmentStore(root);
    const attachments = fakeAttachments(() => true);
    const service = buildService(attachments, store);

    await expect(upload(service, 'a.pdf', 'fresh')).rejects.toThrow('insert failed');
    expect(await filesUnder(root)).toEqual([]);
  });

  it('keeps the shared copy when a duplicate row cannot be saved', async () => {
    const store = new LocalAttachmentStore(root);
    const attachments = fakeAttachments();
    const service = buildService(attachments, store);
    const first = await upload(service, 'a.pdf', 'shared');

    attachments.insert = (async (_db: unknown, _row: unknown) => {
      throw new Error('insert failed');
    }) as typeof attachments.insert;
    await expect(upload(service, 'copy.pdf', 'shared')).rejects.toThrow('insert failed');
    expect(await filesUnder(root)).toHaveLength(1);
    const kept = await new Promise<string>((resolve, reject) => {
      let text = '';
      store.openStream(first.storageKey).on('data', (c) => (text += c)).on('end', () => resolve(text)).on('error', reject);
    });
    expect(kept).toBe('shared');
  });
});
