import { randomUUID } from 'node:crypto';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import type { Readable } from 'node:stream';
import { deflateRawSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { openZip, ZipError, type ZipLimits } from '../../src/infrastructure/storage/zip-reader.js';

/**
 * Builds a zip whose headers declare `declaredSize` for every entry, whatever the real content is.
 * `flags` lets a test mark entries as encrypted.
 */
function buildZip(entries: Array<{ name: string; content: Buffer }>, declaredSize: number, flags = 0): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const data = deflateRawSync(e.content);
    const name = Buffer.from(e.name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(flags, 6);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(declaredSize, 22);
    local.writeUInt16LE(name.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(flags, 8);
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

async function readAll(stream: Readable): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const c of stream) parts.push(Buffer.from(c as Buffer));
  return Buffer.concat(parts);
}

const limits: ZipLimits = { maxEntries: 10, maxEntryBytes: 2000, maxTotalBytes: 2500 };

let dir = '';

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), 'zip-limits-'));
});

afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function writeZip(buf: Buffer): Promise<string> {
  const file = path.join(dir, `${randomUUID()}.zip`);
  await writeFile(file, buf);
  return file;
}

describe('zip reader limits', () => {
  it('reads an honest archive and streams the entry back', async () => {
    const archive = await openZip(await writeZip(buildZip([{ name: 'a.txt', content: Buffer.alloc(1000, 1) }], 1000)), limits);
    expect(archive.entries.map((e) => e.name)).toEqual(['a.txt']);
    await archive.verify();
    const data = await readAll(await archive.open(archive.entries[0]!));
    expect(data.equals(Buffer.alloc(1000, 1))).toBe(true);
  });

  it('counts the bytes it really unpacks, not the size the headers claim', async () => {
    const zip = buildZip(
      [1, 2, 3].map((n) => ({ name: `f${n}.txt`, content: Buffer.alloc(1000, n) })),
      1,
    );
    const archive = await openZip(await writeZip(zip), limits);
    await expect(archive.verify()).rejects.toThrow(ZipError);
  });

  it('refuses an entry whose real size is over the entry limit even when the header is small', async () => {
    const zip = buildZip([{ name: 'big.bin', content: Buffer.alloc(2100, 7) }], 1);
    const archive = await openZip(await writeZip(zip), { ...limits, maxTotalBytes: 100_000 });
    await expect(archive.verify()).rejects.toThrow(/exceeds the size limit/);
  });

  it('refuses a header that declares an entry over the entry limit', async () => {
    const zip = buildZip([{ name: 'big.bin', content: Buffer.alloc(10, 7) }], 3000);
    await expect(openZip(await writeZip(zip), limits)).rejects.toThrow(/exceeds the size limit/);
  });

  it('refuses more entries than allowed', async () => {
    const zip = buildZip([1, 2, 3].map((n) => ({ name: `f${n}.txt`, content: Buffer.from('x') })), 1);
    await expect(openZip(await writeZip(zip), { ...limits, maxEntries: 2 })).rejects.toThrow(/more than 2 entries/);
  });

  it('refuses encrypted entries', async () => {
    const zip = buildZip([{ name: 'secret.txt', content: Buffer.from('x') }], 1, 1);
    await expect(openZip(await writeZip(zip), limits)).rejects.toThrow(/Encrypted/);
  });

  it('refuses a file that is not a zip', async () => {
    await expect(openZip(await writeZip(Buffer.from('not a zip at all, just text')), limits)).rejects.toThrow(/Not a valid zip file/);
  });

  it('refuses a compressed entry whose data is corrupt', async () => {
    const zip = buildZip([{ name: 'a.txt', content: Buffer.alloc(1000, 1) }], 1000);
    // The first data byte sits right after the 30-byte local header and the 5-byte name.
    zip[30 + 'a.txt'.length] = 0xff;
    const archive = await openZip(await writeZip(zip), limits);
    await expect(archive.verify()).rejects.toThrow(/could not be unpacked/);
  });
});
