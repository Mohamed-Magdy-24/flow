import { describe, expect, it } from 'vitest';
import { streamZip } from '../../src/infrastructure/zip.js';
import { readZip } from '../../src/infrastructure/storage/zip-reader.js';

async function collect(gen: AsyncIterable<Buffer>): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const p of gen) parts.push(Buffer.from(p));
  return Buffer.concat(parts);
}

const limits = { maxEntries: 100, maxEntryBytes: 1_000_000, maxTotalBytes: 1_000_000 };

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
    const entries = readZip(zip, limits);
    expect(entries.map((e) => e.name)).toEqual(Object.keys(files));
    for (const e of entries) expect(Buffer.from(e.data).equals(files[e.name]!)).toBe(true);
  });

  it('writes a valid archive for an empty list', async () => {
    const zip = await collect(streamZip([]));
    expect(readZip(zip, limits)).toEqual([]);
  });
});
