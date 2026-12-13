import { describe, expect, it } from 'vitest';
import { decodeSignature } from '../../src/domain/signature.js';

const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(48, 1)]);
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(48, 2)]);
const LIMIT = 4096;

describe('approver signature payload', () => {
  it('accepts a PNG and a JPEG, with or without the data: prefix', () => {
    expect(decodeSignature({ mime: 'image/png', data: PNG.toString('base64') }, LIMIT)?.mime).toBe('image/png');
    expect(decodeSignature({ mime: 'image/jpeg', data: `data:image/jpeg;base64,${JPEG.toString('base64')}` }, LIMIT)?.bytes.length).toBe(JPEG.length);
  });

  it('treats a missing signature as none given', () => {
    expect(decodeSignature(null, LIMIT)).toBeNull();
    expect(decodeSignature(undefined, LIMIT)).toBeNull();
  });

  it('refuses another image type, broken base64, bytes that are not the type they claim, and an oversized image', () => {
    expect(() => decodeSignature({ mime: 'image/gif', data: PNG.toString('base64') }, LIMIT)).toThrow(/PNG or JPEG/);
    expect(() => decodeSignature({ mime: 'image/png', data: 'not base64 !!' }, LIMIT)).toThrow(/base64/);
    expect(() => decodeSignature({ mime: 'image/png', data: JPEG.toString('base64') }, LIMIT)).toThrow(/does not match/);
    expect(() => decodeSignature({ mime: 'image/png', data: PNG.toString('base64') }, 8)).toThrow(/too large/);
  });
});
