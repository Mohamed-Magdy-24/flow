import { inflateRawSync } from 'node:zlib';

import { ZipError, type ZipEntry, type ZipLimits, type ZipReader } from '../../application/ports.js';

export { ZipError, type ZipEntry, type ZipLimits };

/**
 * Minimal, dependency-free zip reader for archive imports. Supports stored and
 * deflated entries; refuses encrypted and zip64 archives, and enforces entry
 * count and size limits while inflating so a zip bomb cannot exhaust memory.
 */
export function readZip(buf: Buffer, limits: ZipLimits): ZipEntry[] {
  const minEocd = 22;
  let eocd = -1;
  for (let i = buf.length - minEocd; i >= Math.max(0, buf.length - minEocd - 0xffff); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new ZipError('Not a valid zip file');
  const total = buf.readUInt16LE(eocd + 10);
  let p = buf.readUInt32LE(eocd + 16);
  if (total === 0xffff || p === 0xffffffff) throw new ZipError('Zip64 archives are not supported');
  if (total > limits.maxEntries) throw new ZipError(`The zip has more than ${limits.maxEntries} entries`);

  const out: ZipEntry[] = [];
  let sum = 0;
  let unpacked = 0;
  for (let n = 0; n < total; n++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new ZipError('Corrupt zip directory');
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const compSize = buf.readUInt32LE(p + 20);
    const size = buf.readUInt32LE(p + 24);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString((flags & 0x800) !== 0 ? 'utf8' : 'latin1');
    p += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    if ((flags & 1) !== 0) throw new ZipError('Encrypted zip files are not supported');
    if (compSize === 0xffffffff || size === 0xffffffff) throw new ZipError('Zip64 archives are not supported');
    if (size > limits.maxEntryBytes) throw new ZipError(`"${name}" exceeds the size limit`);
    sum += size;
    if (sum > limits.maxTotalBytes) throw new ZipError('The zip is too large when unpacked');
    if (local + 30 > buf.length || buf.readUInt32LE(local) !== 0x04034b50) throw new ZipError('Corrupt zip entry');
    const start = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    const raw = buf.subarray(start, start + compSize);
    let data: Buffer;
    if (method === 0) data = Buffer.from(raw);
    else if (method === 8) {
      try {
        data = inflateRawSync(raw, { maxOutputLength: limits.maxEntryBytes });
      } catch {
        throw new ZipError(`"${name}" could not be unpacked`);
      }
    } else throw new ZipError(`"${name}" uses an unsupported compression method`);
    // The headers may understate the size, so the total is counted from what was really unpacked.
    unpacked += data.length;
    if (unpacked > limits.maxTotalBytes) throw new ZipError('The zip is too large when unpacked');
    out.push({ name, data });
  }
  return out;
}

export const zipReader: ZipReader = { read: readZip };
