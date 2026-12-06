import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LocalAttachmentStore } from '../../src/infrastructure/storage/local-attachment-store.js';

let root = '';

beforeEach(async () => {
  root = await mkdtemp(path.join(tmpdir(), 'flow-store-test-'));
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

describe('LocalAttachmentStore size limit', () => {
  it('stores a file within the limit and reports its size and hash', async () => {
    const store = new LocalAttachmentStore(root);
    const stored = await store.put('doc-1', 'invoice.pdf', Readable.from([Buffer.from('hello '), Buffer.from('world')]), 100);
    expect(stored.byteSize).toBe(11);
    expect(stored.sha256).toHaveLength(64);
    expect(await filesUnder(root)).toHaveLength(1);
  });

  it('cuts off an oversized upload and removes the partial file', async () => {
    const store = new LocalAttachmentStore(root);
    const chunks = Array.from({ length: 20 }, () => Buffer.alloc(1024, 1));
    await expect(store.put('doc-1', 'big.bin', Readable.from(chunks), 4096)).rejects.toMatchObject({ httpStatus: 422 });
    expect(await filesUnder(root)).toEqual([]);
  });

  it('accepts a file exactly at the limit', async () => {
    const store = new LocalAttachmentStore(root);
    const stored = await store.put('doc-1', 'exact.bin', Readable.from([Buffer.alloc(4096, 2)]), 4096);
    expect(stored.byteSize).toBe(4096);
  });
});

describe('LocalAttachmentStore remove', () => {
  it('deletes a stored file and ignores one that is already gone', async () => {
    const store = new LocalAttachmentStore(root);
    const stored = await store.put('doc-2', 'gone.txt', Readable.from([Buffer.from('hello')]));
    expect(await filesUnder(root)).toHaveLength(1);
    await store.remove(stored.storageKey);
    expect(await filesUnder(root)).toHaveLength(0);
    await expect(store.remove(stored.storageKey)).resolves.toBeUndefined();
  });

  it('refuses a key that points outside the storage root', async () => {
    const store = new LocalAttachmentStore(root);
    await expect(store.remove('../outside.txt')).rejects.toThrow('Invalid storage key');
  });
});
