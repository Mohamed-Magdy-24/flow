import { createReadStream } from 'node:fs';
import { open, type FileHandle } from 'node:fs/promises';
import { PassThrough, Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createInflateRaw } from 'node:zlib';

import { ZipError, type ZipArchive, type ZipEntry, type ZipLimits, type ZipReader } from '../../application/ports.js';

export { ZipError, type ZipArchive, type ZipEntry, type ZipLimits };

const EOCD_MIN = 22;
const EOCD_SIG = 0x06054b50;
const CENTRAL_SIG = 0x02014b50;
const LOCAL_SIG = 0x04034b50;
const LOCAL_HEADER_LEN = 30;
const CENTRAL_HEADER_LEN = 46;
const MAX_FIELD = 0xffff;
/** Name, extra field and comment of one directory record, each at most 65535 bytes. */
const MAX_RECORD_EXTRA = 3 * MAX_FIELD;

interface Entry extends ZipEntry {
  method: number;
  compSize: number;
  declaredSize: number;
  localOffset: number;
}

/** Reads exactly `buf.length` bytes at `position`, or refuses the file. */
async function readAt(fh: FileHandle, buf: Buffer, position: number, message: string): Promise<void> {
  let done = 0;
  while (done < buf.length) {
    const { bytesRead } = await fh.read(buf, done, buf.length - done, position + done);
    if (bytesRead === 0) throw new ZipError(message);
    done += bytesRead;
  }
}

/**
 * Opens a zip file on disk for archive imports. Reads the directory and checks headers up front; entry data
 * is streamed from disk one entry at a time, so the archive is never held in memory whole. Supports stored
 * and deflated entries; refuses encrypted and zip64 archives and enforces the entry count and size limits.
 */
export async function openZip(file: string, limits: ZipLimits): Promise<ZipArchive> {
  const fh = await open(file, 'r');
  try {
    const { size } = await fh.stat();
    const tailLen = Math.min(size, EOCD_MIN + MAX_FIELD);
    const tail = Buffer.alloc(tailLen);
    await readAt(fh, tail, size - tailLen, 'Not a valid zip file');
    let eocd = -1;
    for (let i = tailLen - EOCD_MIN; i >= 0; i--) {
      if (tail.readUInt32LE(i) === EOCD_SIG) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) throw new ZipError('Not a valid zip file');
    const total = tail.readUInt16LE(eocd + 10);
    const dirSize = tail.readUInt32LE(eocd + 12);
    const dirOffset = tail.readUInt32LE(eocd + 16);
    if (total === MAX_FIELD || dirOffset === 0xffffffff) throw new ZipError('Zip64 archives are not supported');
    if (total > limits.maxEntries) throw new ZipError(`The zip has more than ${limits.maxEntries} entries`);
    if (dirSize > total * (CENTRAL_HEADER_LEN + MAX_RECORD_EXTRA) || dirOffset + dirSize > size) throw new ZipError('Corrupt zip directory');

    const dir = Buffer.alloc(dirSize);
    await readAt(fh, dir, dirOffset, 'Corrupt zip directory');
    const entries: Entry[] = [];
    let p = 0;
    let sum = 0;
    for (let n = 0; n < total; n++) {
      if (p + CENTRAL_HEADER_LEN > dir.length || dir.readUInt32LE(p) !== CENTRAL_SIG) throw new ZipError('Corrupt zip directory');
      const flags = dir.readUInt16LE(p + 8);
      const method = dir.readUInt16LE(p + 10);
      const compSize = dir.readUInt32LE(p + 20);
      const declaredSize = dir.readUInt32LE(p + 24);
      const nameLen = dir.readUInt16LE(p + 28);
      const extraLen = dir.readUInt16LE(p + 30);
      const commentLen = dir.readUInt16LE(p + 32);
      const localOffset = dir.readUInt32LE(p + 42);
      const name = dir.subarray(p + CENTRAL_HEADER_LEN, p + CENTRAL_HEADER_LEN + nameLen).toString((flags & 0x800) !== 0 ? 'utf8' : 'latin1');
      p += CENTRAL_HEADER_LEN + nameLen + extraLen + commentLen;
      if (name.endsWith('/')) continue;
      if ((flags & 1) !== 0) throw new ZipError('Encrypted zip files are not supported');
      if (compSize === 0xffffffff || declaredSize === 0xffffffff) throw new ZipError('Zip64 archives are not supported');
      if (declaredSize > limits.maxEntryBytes) throw new ZipError(`"${name}" exceeds the size limit`);
      sum += declaredSize;
      if (sum > limits.maxTotalBytes) throw new ZipError('The zip is too large when unpacked');
      if (method !== 0 && method !== 8) throw new ZipError(`"${name}" uses an unsupported compression method`);
      entries.push({ name, method, compSize, declaredSize, localOffset });
    }
    return new FileZipArchive(file, size, entries, limits);
  } finally {
    await fh.close();
  }
}

class FileZipArchive implements ZipArchive {
  constructor(
    private readonly file: string,
    private readonly fileSize: number,
    readonly entries: Entry[],
    private readonly limits: ZipLimits,
  ) {}

  async verify(): Promise<void> {
    let total = 0;
    for (const e of this.entries) {
      try {
        for await (const chunk of await this.open(e)) {
          total += (chunk as Buffer).length;
          if (total > this.limits.maxTotalBytes) throw new ZipError('The zip is too large when unpacked');
        }
      } catch (err) {
        if (err instanceof ZipError) throw err;
        throw new ZipError(`"${e.name}" could not be unpacked`);
      }
    }
  }

  async open(entry: ZipEntry): Promise<Readable> {
    const e = entry as Entry;
    const start = await this.dataStart(e);
    if (start + e.compSize > this.fileSize) throw new ZipError('Corrupt zip entry');
    const source = e.compSize === 0 ? Readable.from([]) : createReadStream(this.file, { start, end: start + e.compSize - 1 });
    const decode = e.method === 8 ? createInflateRaw() : new PassThrough();
    let produced = 0;
    const limiter = new Transform({
      transform: (chunk: Buffer, _enc, callback) => {
        produced += chunk.length;
        if (produced > this.limits.maxEntryBytes) callback(new ZipError(`"${e.name}" exceeds the size limit`));
        else callback(null, chunk);
      },
    });
    // Errors reach the reader through the returned stream; pipeline only needs its own handler here.
    pipeline(source, decode, limiter).catch(() => undefined);
    return limiter;
  }

  /** Where an entry's data starts: past its local header, whose name and extra field lengths can differ from the directory's. */
  private async dataStart(e: Entry): Promise<number> {
    const fh = await open(this.file, 'r');
    try {
      const head = Buffer.alloc(LOCAL_HEADER_LEN);
      await readAt(fh, head, e.localOffset, 'Corrupt zip entry');
      if (head.readUInt32LE(0) !== LOCAL_SIG) throw new ZipError('Corrupt zip entry');
      return e.localOffset + LOCAL_HEADER_LEN + head.readUInt16LE(26) + head.readUInt16LE(28);
    } finally {
      await fh.close();
    }
  }
}

export const zipReader: ZipReader = { open: openZip };
