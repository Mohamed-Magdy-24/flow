import { describe, expect, it } from 'vitest';
import { decodeSignature, validateSignatureImage } from '../../src/domain/signature.js';

/**
 * The two image walks behind a signature: a PNG's chunks and a JPEG's markers. A signature is a mark
 * a person drew or uploaded, and the whole point of these walks is that a renamed file, a header with
 * filler behind it, or a picture that expands to an enormous bitmap cannot pass as one. The accept
 * paths were already proved; these are the refusals, built byte by byte, because a refusal nobody
 * exercised is a refusal nobody knows works.
 */

/** The PNG chunk checksum, so a hand-built file is a file the walk will actually accept. */
function crc32(bytes: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, sum]);
}

const MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function ihdr(width: number, height: number, colorType: number): Buffer {
  const data = Buffer.alloc(13);
  data.writeUInt32BE(width, 0);
  data.writeUInt32BE(height, 4);
  data[8] = 8;
  data[9] = colorType;
  return chunk('IHDR', data);
}

function png(...chunks: Buffer[]): Buffer {
  return Buffer.concat([MAGIC, ...chunks]);
}

const LIMIT = 1_000_000;

describe('a PNG signature is walked chunk by chunk', () => {
  it('accepts a palette image, whose palette chunk must be seen before its data', () => {
    const file = png(ihdr(1, 1, 3), chunk('PLTE', Buffer.from([1, 2, 3])), chunk('IDAT', Buffer.alloc(0)), chunk('IEND', Buffer.alloc(0)));
    expect(validateSignatureImage('image/png', file, LIMIT).mime).toBe('image/png');
  });

  it('refuses palette image data that arrives before the palette', () => {
    const file = png(ihdr(1, 1, 3), chunk('IDAT', Buffer.alloc(0)), chunk('IEND', Buffer.alloc(0)));
    expect(() => validateSignatureImage('image/png', file, LIMIT)).toThrow('does not match its type');
  });

  it('refuses a small file that would expand to an enormous bitmap', () => {
    // Each side is inside the dimension limit; together they are past the pixel limit.
    const file = png(ihdr(5000, 5000, 2), chunk('IDAT', Buffer.alloc(0)), chunk('IEND', Buffer.alloc(0)));
    expect(() => validateSignatureImage('image/png', file, LIMIT)).toThrow('too large');
  });

  it('refuses a chunk whose checksum does not match its bytes', () => {
    const broken = chunk('IDAT', Buffer.from([1, 2, 3]));
    broken[broken.length - 1] = (broken[broken.length - 1]! ^ 0xff) & 0xff;
    const file = png(ihdr(1, 1, 2), broken, chunk('IEND', Buffer.alloc(0)));
    expect(() => validateSignatureImage('image/png', file, LIMIT)).toThrow('does not match its type');
  });

  it('refuses a file that carries anything after its end chunk', () => {
    const file = png(ihdr(1, 1, 2), chunk('IDAT', Buffer.alloc(0)), chunk('IEND', Buffer.alloc(0)), Buffer.from([0]));
    expect(() => validateSignatureImage('image/png', file, LIMIT)).toThrow('does not match its type');
  });
});

/** A JPEG segment: its marker and the length-prefixed body the walk reads next. */
function segment(marker: number, body: Buffer): Buffer {
  const head = Buffer.from([0xff, marker, 0, 0]);
  head.writeUInt16BE(body.length + 2, 2);
  return Buffer.concat([head, body]);
}

const SOI = Buffer.from([0xff, 0xd8]);

/** A baseline frame with one 16 by 16 component, then the scan the entropy data follows. */
const FRAME = segment(0xc0, Buffer.from([8, 0, 16, 0, 16, 1, 1, 0x11, 0]));

describe('a JPEG signature is walked marker by marker', () => {
  it('skips padding bytes and standalone markers before the frame', () => {
    const file = Buffer.concat([
      SOI,
      Buffer.from([0xff, 0xff]), // padding the writer left in front of the next marker
      segment(0xe0, Buffer.from([0, 0])),
      Buffer.from([0xff, 0x01]), // a standalone marker, which carries no length
      FRAME,
      segment(0xda, Buffer.from([1, 1, 0, 0, 0, 1])),
      Buffer.from([0x11, 0xff, 0x00, 0xff, 0xff]), // entropy: a stuffed byte, then padding
      Buffer.from([0xff, 0xd9]),
    ]);
    expect(validateSignatureImage('image/jpeg', file, LIMIT).mime).toBe('image/jpeg');
  });

  it('walks on through a second scan, as a progressive picture carries', () => {
    const file = Buffer.concat([
      SOI,
      FRAME,
      segment(0xda, Buffer.from([1, 1, 0, 0, 0, 1])),
      Buffer.from([0x11, 0x22]),
      segment(0xda, Buffer.from([1, 1, 0, 0, 0, 1])),
      Buffer.from([0x33]),
      Buffer.from([0xff, 0xd9]),
    ]);
    expect(validateSignatureImage('image/jpeg', file, LIMIT).mime).toBe('image/jpeg');
  });

  it('refuses a picture whose end marker is not the last thing in the file', () => {
    const file = Buffer.concat([
      SOI,
      FRAME,
      segment(0xda, Buffer.from([1, 1, 0, 0, 0, 1])),
      Buffer.from([0x11]),
      Buffer.from([0xff, 0xd9, 0x00]),
    ]);
    expect(() => validateSignatureImage('image/jpeg', file, LIMIT)).toThrow('does not match its type');
  });

  it('refuses a scan that arrives before any frame says what the picture is', () => {
    const file = Buffer.concat([SOI, segment(0xda, Buffer.from([1, 1, 0, 0, 0, 1])), Buffer.from([0xff, 0xd9])]);
    expect(() => validateSignatureImage('image/jpeg', file, LIMIT)).toThrow('does not match its type');
  });
});

describe('the declared type and the encoding are checked before the bytes are walked', () => {
  it('refuses a type that is not a picture a signature may be', () => {
    expect(() => validateSignatureImage('image/gif', png(ihdr(1, 1, 2)), LIMIT)).toThrow('must be a PNG or JPEG');
  });

  it('refuses base64 whose length cannot be a whole number of bytes', () => {
    expect(() => decodeSignature({ mime: 'image/png', data: 'abcde' }, LIMIT)).toThrow('not valid base64');
  });

  it('refuses base64 that carries a character outside the alphabet', () => {
    expect(() => decodeSignature({ mime: 'image/png', data: 'ab!d' }, LIMIT)).toThrow('not valid base64');
  });

  it('refuses a stored signature that is not the extracted PNG', () => {
    expect(() => decodeSignature({ mime: 'image/jpeg', data: '' }, LIMIT, { pngOnly: true })).toThrow('extracted PNG');
  });

  it('reads a data: prefix that names the type the payload claims', () => {
    const file = png(ihdr(1, 1, 2), chunk('IDAT', Buffer.alloc(0)), chunk('IEND', Buffer.alloc(0)));
    const decoded = decodeSignature({ mime: 'image/png', data: `data:image/png;base64,${file.toString('base64')}` }, LIMIT);
    expect(decoded?.bytes.length).toBe(file.length);
    expect(() => decodeSignature({ mime: 'image/png', data: `data:image/jpeg;base64,${file.toString('base64')}` }, LIMIT))
      .toThrow('does not match its type');
  });
});
