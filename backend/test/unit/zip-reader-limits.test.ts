import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { readZip, ZipError } from '../../src/infrastructure/storage/zip-reader.js';

/** Builds a zip whose headers declare `declaredSize` for every entry, whatever the real content is. */
function buildZip(entries: Array<{ name: string; content: Buffer }>, declaredSize: number): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const data = deflateRawSync(e.content);
    const name = Buffer.from(e.name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(declaredSize, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(declaredSize, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, name, data);
    centrals.push(central, name);
    offset += 30 + name.length + data.length;
  }
  const dir = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(dir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, dir, eocd]);
}

const limits = { maxEntries: 10, maxEntryBytes: 2000, maxTotalBytes: 2500 };

describe('zip reader limits', () => {
  it('reads an honest archive', () => {
    const zip = buildZip([{ name: 'a.txt', content: Buffer.alloc(1000, 1) }], 1000);
    expect(readZip(zip, limits).map((e) => e.name)).toEqual(['a.txt']);
  });

  it('counts the bytes it really unpacks, not the size the headers claim', () => {
    const zip = buildZip(
      [1, 2, 3].map((n) => ({ name: `f${n}.txt`, content: Buffer.alloc(1000, n) })),
      1,
    );
    expect(() => readZip(zip, limits)).toThrow(ZipError);
  });
});
