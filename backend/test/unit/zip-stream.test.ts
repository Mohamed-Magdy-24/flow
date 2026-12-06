import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { streamZip } from '../../src/infrastructure/zip.js';
import { openZip } from '../../src/infrastructure/storage/zip-reader.js';

async function collect(gen: AsyncIterable<Buffer>): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const p of gen) parts.push(Buffer.from(p));
  return Buffer.concat(parts);
}

async function readAll(stream: Readable): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const c of stream) parts.push(Buffer.from(c as Buffer));
  return Buffer.concat(parts);
}

const limits = { maxEntries: 100, maxEntryBytes: 1_000_000, maxTotalBytes: 1_000_000 };

let dir = '';

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'zip-stream-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function writeZip(buf: Buffer): Promise<string> {
  const file = path.join(dir, `${randomUUID()}.zip`);
  await writeFile(file, buf);
  return file;
}

describe('streamZip', () => {
  it('writes entries that read back with their names and content', async () => {
    const files: Record<string, Buffer> = {
      'plan.txt': Buffer.from('first file'),
      'empty.txt': Buffer.alloc(0),
      'Ünïcode name.pdf': Buffer.from([1, 2, 3, 4, 5]),
    };
    const zip = await collect(
      streamZip(Object.entries(files).map(([name, data]) => ({ name, open: async function* () { yield data.subarray(0, 2); yield data.subarray(2); } }))),
    );
    const archive = await openZip(await writeZip(zip), limits);
    expect(archive.entries.map((e) => e.name)).toEqual(Object.keys(files));
    await archive.verify();
    for (const e of archive.entries) expect((await readAll(await archive.open(e))).equals(files[e.name]!)).toBe(true);
  });

  it('writes a valid archive for an empty list', async () => {
    const zip = await collect(streamZip([]));
    const archive = await openZip(await writeZip(zip), limits);
    expect(archive.entries).toEqual([]);
    await archive.verify();
  });
});
