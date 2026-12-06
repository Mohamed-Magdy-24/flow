/** Minimal "store" (no compression) zip writer; attachments are already compressed formats for the most part. */
const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

/** One file for the streaming writer: its name, and a way to read its content in order. */
export type ZipSource = { name: string; open: () => AsyncIterable<Buffer> };

/**
 * Streams a "store" zip without holding the files in memory. Each entry's size and checksum follow its data in a
 * data descriptor (flag bit 3), so the local headers can be written before the content is read.
 */
export async function* streamZip(entries: ZipSource[]): AsyncGenerator<Buffer> {
  const central: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'utf8');
    const entryOffset = offset;
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0808, 6); // data descriptor follows the content; UTF-8 names
    local.writeUInt32LE(0x21, 10); // fixed dos date (1980-01-01)
    local.writeUInt16LE(name.length, 26);
    yield local;
    yield name;
    offset += 30 + name.length;
    let state = 0xffffffff;
    let size = 0;
    for await (const chunk of entry.open()) {
      for (const b of chunk) state = TABLE[(state ^ b) & 0xff]! ^ (state >>> 8);
      size += chunk.length;
      offset += chunk.length;
      yield chunk;
    }
    const crc = (state ^ 0xffffffff) >>> 0;
    const descriptor = Buffer.alloc(16);
    descriptor.writeUInt32LE(0x08074b50, 0);
    descriptor.writeUInt32LE(crc, 4);
    descriptor.writeUInt32LE(size, 8);
    descriptor.writeUInt32LE(size, 12);
    yield descriptor;
    offset += 16;
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt16LE(20, 6);
    c.writeUInt16LE(0x0808, 8);
    c.writeUInt32LE(0x21, 12);
    c.writeUInt32LE(crc, 16);
    c.writeUInt32LE(size, 20);
    c.writeUInt32LE(size, 24);
    c.writeUInt16LE(name.length, 28);
    c.writeUInt32LE(entryOffset, 42);
    central.push(c, name);
  }
  let centralSize = 0;
  for (const part of central) {
    yield part;
    centralSize += part.length;
  }
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  yield end;
}
