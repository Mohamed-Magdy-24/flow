import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crc32, deflateRawSync } from 'node:zlib';
import { startHarness, type Harness } from './harness.js';

let h: Harness;
const tokens: Record<string, string> = {};

beforeAll(async () => {
  h = await startHarness();
  for (const key of ['accountsadmin', 'employee']) tokens[key] = await h.login(key);
}, 180_000);
afterAll(async () => {
  await h?.stop();
});

function makeZip(files: { name: string; data: string; deflate?: boolean }[]): Buffer {
  const locals: Buffer[] = [];
  const central: Buffer[] = [];
  let offset = 0;
  for (const f of files) {
    const name = Buffer.from(f.name, 'utf8');
    const raw = Buffer.from(f.data, 'utf8');
    const comp = f.deflate ? deflateRawSync(raw) : raw;
    const crc = crc32(raw);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(20, 4); lh.writeUInt16LE(0x800, 6); lh.writeUInt16LE(f.deflate ? 8 : 0, 8);
    lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(name.length, 26);
    const local = Buffer.concat([lh, name, comp]);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(20, 4); ch.writeUInt16LE(20, 6); ch.writeUInt16LE(0x800, 8); ch.writeUInt16LE(f.deflate ? 8 : 0, 10);
    ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(name.length, 28); ch.writeUInt32LE(offset, 42);
    central.push(Buffer.concat([ch, name]));
    locals.push(local);
    offset += local.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

const importZip = async (token: string, siteId: string, zip: Buffer) => {
  const b = '----flowz';
  const parts: Buffer[] = [];
  for (const [k, v] of Object.entries({ siteId, typeCode: 'CDV', docDate: '2018-06-01' }))
    parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`));
  parts.push(Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="file"; filename="old.zip"\r\nContent-Type: application/zip\r\n\r\n`), zip, Buffer.from(`\r\n--${b}--\r\n`));
  const res = await h.app.inject({ method: 'POST', url: '/api/v1/archive/import', headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${b}` }, payload: Buffer.concat(parts) });
  return { status: res.statusCode, body: res.body ? JSON.parse(res.body) : null };
};

describe('bulk archive import', () => {
  it('creates one record per file, applies the manifest, skips duplicates, and refuses bad input', async () => {
    const zip = makeZip([
      { name: 'scans/invoice-a.txt', data: 'invoice A body', deflate: true },
      { name: 'scans/invoice-b.pdf', data: 'invoice B body' },
      { name: 'manifest.csv', data: 'file,title,reference,date\r\ninvoice-a.txt,"Invoice A, March",REF-7,2019-03-02\r\n' },
      { name: '__MACOSX/junk', data: 'x' },
    ]);
    const r = await importZip(tokens.accountsadmin!, h.sites.F1, zip);
    expect(r.status).toBe(200);
    expect(r.body.created).toBe(2);
    expect(r.body.failed).toBe(0);

    const list = await h.call('GET', '/archive/items?q=Invoice', { token: tokens.accountsadmin! });
    const a = (list.body.items as { title: string; referenceNo: string; docDate: string }[]).find((i) => i.title === 'Invoice A, March');
    expect(a?.referenceNo).toBe('REF-7');
    expect(String(a?.docDate).slice(0, 10)).toBe('2019-03-02');
    expect((list.body.items as { title: string }[]).some((i) => i.title === 'invoice-b')).toBe(true);

    const again = await importZip(tokens.accountsadmin!, h.sites.F1, zip);
    expect(again.body.created).toBe(0);
    expect(again.body.duplicates).toBe(2);

    expect((await importZip(tokens.accountsadmin!, h.sites.F1, Buffer.from("not a zip at all, just text"))).status).toBe(422);
    expect((await importZip(tokens.employee!, h.sites.F1, zip)).status).toBe(403);
  });

  it('imports hostile entry names under their safe base names only', async () => {
    const longName = `${'n'.repeat(300)}.txt`;
    const zip = makeZip([
      { name: '../../etc/evil.txt', data: 'traversal attempt' },
      { name: '/absolute/path/leak.txt', data: 'absolute path' },
      { name: '....//dots.txt', data: 'dot segments' },
      { name: '.hidden', data: 'dotfile' },
      { name: longName, data: 'long name' },
      { name: 'a/dup.txt', data: 'first copy' },
      { name: 'b/dup.txt', data: 'second copy' },
    ]);
    const r = await importZip(tokens.accountsadmin!, h.sites.F1, zip);
    expect(r.status).toBe(200);
    expect(r.body.failed).toBe(0);
    expect(r.body.duplicates).toBe(0);
    // .hidden is skipped as a dotfile; the rest import under their base name.
    expect(r.body.created).toBe(6);
    const rows = r.body.rows as { file: string; status: string; itemId?: string }[];
    expect(rows.some((row) => row.file === '.hidden')).toBe(false);
    for (const row of rows) expect(row.status).toBe('created');

    const list = await h.call('GET', '/archive/items?q=dup', { token: tokens.accountsadmin! });
    expect((list.body.items as { title: string }[]).filter((i) => i.title === 'dup')).toHaveLength(2);
    const long = await h.call('GET', `/archive/items?q=${'n'.repeat(40)}`, { token: tokens.accountsadmin! });
    const longItem = (long.body.items as { title: string }[]).find((i) => i.title.startsWith('n'.repeat(40)));
    expect(longItem).toBeDefined();
    expect(longItem!.title.length).toBeLessThanOrEqual(200);
  });

  it('runs one import at a time', async () => {
    const zipA = makeZip([{ name: 'concur-a.txt', data: 'concurrent A unique 7d21' }]);
    const zipB = makeZip([{ name: 'concur-b.txt', data: 'concurrent B unique 7d21' }]);
    const [ra, rb] = await Promise.all([importZip(tokens.accountsadmin!, h.sites.F1, zipA), importZip(tokens.accountsadmin!, h.sites.F1, zipB)]);
    expect([ra.status, rb.status].sort()).toEqual([200, 429]);
  });
});

describe('archive content search', () => {
  it('finds a record by words inside its text file, not only by name', async () => {
    const item = await h.call('POST', '/archive/items', { token: tokens.accountsadmin!, body: { siteId: h.sites.F1, typeCode: 'CDV', title: 'Plain record', docDate: '2017-01-01' } });
    const b = '----flowc';
    const payload = [`--${b}`, 'Content-Disposition: form-data; name="file"; filename="scan001.txt"', 'Content-Type: text/plain', '', 'Settlement with Zephyrine Logistics for pallet rental', `--${b}--`, ''].join('\r\n');
    const up = await h.app.inject({ method: 'POST', url: `/api/v1/archive/items/${item.body.id}/files`, headers: { authorization: `Bearer ${tokens.accountsadmin!}`, 'content-type': `multipart/form-data; boundary=${b}` }, payload });
    expect(up.statusCode).toBe(201);
    // Text extraction runs in the background; poll until the record is searchable.
    let ids: string[] = [];
    for (let attempt = 0; attempt < 50 && !ids.includes(item.body.id); attempt++) {
      const hit = await h.call('GET', '/archive/items?q=zephyrine', { token: tokens.accountsadmin! });
      ids = (hit.body.items as { id: string }[]).map((i) => i.id);
      if (!ids.includes(item.body.id)) await new Promise((r) => setTimeout(r, 100));
    }
    expect(ids).toContain(item.body.id);
    const miss = await h.call('GET', '/archive/items?q=nonexistentword', { token: tokens.accountsadmin! });
    expect(miss.body.items).toHaveLength(0);
  });
});
