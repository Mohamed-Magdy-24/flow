import { invalid } from '../shared/errors.js';

/** Signature images are stored as the drawn or extracted picture; nothing else is accepted. */
export const SIGNATURE_MIME = ['image/png', 'image/jpeg'] as const;
export type SignatureMime = (typeof SIGNATURE_MIME)[number];

export interface SignaturePayload {
  readonly mime: string;
  /** Base64, with or without a data: prefix. */
  readonly data: string;
}

export interface DecodedSignature {
  readonly mime: SignatureMime;
  readonly bytes: Buffer;
}

/**
 * A signature is a mark, not a photograph archive: the byte limit is the
 * operator's, and these dimension limits stop a small file that expands to
 * an enormous bitmap (a decompression bomb) from reaching the print sheet,
 * the voucher PDF, or a browser.
 */
export const SIGNATURE_MAX_DIMENSION = 8192;
export const SIGNATURE_MAX_PIXELS = 16_777_216;

const badContent = () => invalid('The signature image does not match its type', { signature: 'content' });

function checkDimensions(width: number, height: number): void {
  if (width < 1 || height < 1 || width > SIGNATURE_MAX_DIMENSION || height > SIGNATURE_MAX_DIMENSION) throw badContent();
  if (width * height > SIGNATURE_MAX_PIXELS) {
    throw invalid('The signature image is too large', { signature: 'size' });
  }
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(bytes: Buffer, start: number, end: number): number {
  let crc = 0xffffffff;
  for (let i = start; i < end; i++) crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/**
 * A real PNG, not a PNG header with filler behind it: every chunk is inside
 * the file and checksummed, the header names sane dimensions, image data is
 * present, and the file ends at IEND so nothing rides along behind it.
 */
function validatePng(bytes: Buffer): void {
  const magic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 8 || !magic.every((byte, i) => bytes[i] === byte)) throw badContent();
  let offset = 8;
  let seenIhdr = false;
  let seenIdat = false;
  let colorType = -1;
  let seenPlte = false;
  for (let chunks = 0; ; chunks++) {
    if (chunks > 10_000 || offset + 8 > bytes.length) throw badContent();
    const length = bytes.readUInt32BE(offset);
    const type = bytes.toString('ascii', offset + 4, offset + 8);
    if (!/^[A-Za-z]{4}$/.test(type)) throw badContent();
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (length > bytes.length || dataEnd + 4 > bytes.length) throw badContent();
    if (crc32(bytes, offset + 4, dataEnd) !== bytes.readUInt32BE(dataEnd)) throw badContent();
    if (!seenIhdr && type !== 'IHDR') throw badContent();
    if (type === 'IHDR') {
      if (seenIhdr || length !== 13) throw badContent();
      seenIhdr = true;
      checkDimensions(bytes.readUInt32BE(dataStart), bytes.readUInt32BE(dataStart + 4));
      const bitDepth = bytes[dataStart + 8]!;
      colorType = bytes[dataStart + 9]!;
      if (![1, 2, 4, 8, 16].includes(bitDepth) || ![0, 2, 3, 4, 6].includes(colorType)) throw badContent();
      if (bytes[dataStart + 10] !== 0 || bytes[dataStart + 11] !== 0 || ![0, 1].includes(bytes[dataStart + 12]!)) throw badContent();
    } else if (type === 'PLTE') {
      seenPlte = true;
    } else if (type === 'IDAT') {
      if (colorType === 3 && !seenPlte) throw badContent();
      seenIdat = true;
    } else if (type === 'IEND') {
      if (length !== 0 || !seenIdat || dataEnd + 4 !== bytes.length) throw badContent();
      return;
    }
    offset = dataEnd + 4;
  }
}

/**
 * A real JPEG: markers walk cleanly to a frame with sane dimensions, a scan
 * follows, and the entropy data ends at EOI at the very end of the file.
 */
function validateJpeg(bytes: Buffer): void {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw badContent();
  let offset = 2;
  let seenFrame = false;
  markers: for (;;) {
    if (offset + 2 > bytes.length || bytes[offset] !== 0xff) throw badContent();
    let marker = bytes[offset + 1]!;
    while (marker === 0xff) {
      offset++;
      if (offset + 2 > bytes.length) throw badContent();
      marker = bytes[offset + 1]!;
    }
    if (marker === 0x00 || marker === 0xd8 || marker === 0xd9) throw badContent();
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      offset += 2;
      continue;
    }
    if (offset + 4 > bytes.length) throw badContent();
    const length = bytes.readUInt16BE(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) throw badContent();
    const isFrame = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (isFrame) {
      if (length < 8) throw badContent();
      checkDimensions(bytes.readUInt16BE(offset + 7), bytes.readUInt16BE(offset + 5));
      seenFrame = true;
    }
    if (marker === 0xda) {
      if (!seenFrame) throw badContent();
      let i = offset + 2 + length;
      for (;;) {
        if (i + 2 > bytes.length) throw badContent();
        if (bytes[i] !== 0xff) {
          i++;
          continue;
        }
        const next = bytes[i + 1]!;
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) {
          i += 2;
          continue;
        }
        if (next === 0xff) {
          i++;
          continue;
        }
        if (next === 0xd9) {
          if (i + 2 === bytes.length) return;
          throw badContent();
        }
        // A progressive JPEG carries several scans: the entropy data ends
        // where the next marker segment begins, and the walk resumes there.
        offset = i;
        continue markers;
      }
    }
    offset += 2 + length;
  }
}

/** The bytes of a signature, checked against the type they claim and the size limit. */
export function validateSignatureImage(mime: string, bytes: Buffer, maxBytes: number): DecodedSignature {
  if (!SIGNATURE_MIME.includes(mime as SignatureMime)) {
    throw invalid('A signature must be a PNG or JPEG image', { signature: 'mime' });
  }
  if (bytes.length === 0) throw invalid('The signature image is empty', { signature: 'empty' });
  if (bytes.length > maxBytes) throw invalid('The signature image is too large', { signature: 'size' });
  if (mime === 'image/png') validatePng(bytes);
  else validateJpeg(bytes);
  return { mime: mime as SignatureMime, bytes };
}

/**
 * Decodes the signature an approver drew or uploaded. The bytes must be a
 * whole image of the declared type, so a renamed file or a header with
 * filler behind it cannot pass as a signature and break later at print
 * time, and the size limit keeps one approval from bloating a row.
 *
 * A signature stored on an account is the extracted PNG the client made
 * from the drawing or photograph (`pngOnly`): extraction, with its
 * background removal, happens on the client, and the server never stores
 * the original photograph.
 */
export function decodeSignature(
  payload: SignaturePayload | null | undefined,
  maxBytes: number,
  options: { pngOnly?: boolean } = {},
): DecodedSignature | null {
  if (!payload) return null;
  if (options.pngOnly && payload.mime !== 'image/png') {
    throw invalid('A stored signature must be the extracted PNG image', { signature: 'mime' });
  }
  if (!SIGNATURE_MIME.includes(payload.mime as SignatureMime)) {
    throw invalid('A signature must be a PNG or JPEG image', { signature: 'mime' });
  }
  let data = payload.data;
  if (data.startsWith('data:')) {
    const prefix = /^data:(image\/(?:png|jpeg));base64,/.exec(data);
    if (!prefix || prefix[1] !== payload.mime) throw badContent();
    data = data.slice(prefix[0].length);
  }
  const base64 = data.replace(/\s+/g, '');
  if (base64.length === 0) throw invalid('The signature image is empty', { signature: 'empty' });
  if (base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw invalid('The signature image is not valid base64', { signature: 'encoding' });
  }
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.toString('base64') !== base64) {
    throw invalid('The signature image is not valid base64', { signature: 'encoding' });
  }
  return validateSignatureImage(payload.mime, bytes, maxBytes);
}
