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

describe('LocalAttachmentStore staging', () => {
  it('leaves no staged file behind when an upload is over the limit', async () => {
    const store = new LocalAttachmentStore(root);
    const chunks = Array.from({ length: 8 }, () => Buffer.alloc(1024, 3));
    await expect(store.stage(Readable.from(chunks), 2048, 'too big')).rejects.toMatchObject({ httpStatus: 422, message: 'too big' });
    expect(await filesUnder(root)).toEqual([]);
  });

  it('reports size and hash for a staged file, then drops it on discard', async () => {
    const store = new LocalAttachmentStore(root);
    const staged = await store.stage(Readable.from([Buffer.from('abc')]));
    expect(staged.byteSize).toBe(3);
    expect(staged.sha256).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(await filesUnder(root)).toHaveLength(1);
    await store.discard(staged);
    expect(await filesUnder(root)).toEqual([]);
  });

  it('moves a staged file to its permanent key on commit', async () => {
    const store = new LocalAttachmentStore(root);
    const staged = await store.stage(Readable.from([Buffer.from('keep me')]));
    const stored = await store.commit(staged, 'doc-3', 'keep.txt');
    expect(stored.byteSize).toBe(7);
    expect(stored.storageKey.startsWith('doc-3/')).toBe(true);
    expect(await filesUnder(root)).toHaveLength(1);
    await store.discard(staged);
    expect(await filesUnder(root)).toHaveLength(1);
    const back = await new Promise<string>((resolve, reject) => {
      let s = '';
      store.openStream(stored.storageKey).on('data', (c) => (s += c)).on('end', () => resolve(s)).on('error', reject);
    });
    expect(back).toBe('keep me');
  });
});
