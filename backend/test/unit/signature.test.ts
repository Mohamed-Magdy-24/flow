import { describe, expect, it } from 'vitest';
import { decodeSignature, validateSignatureImage } from '../../src/domain/signature.js';

/** A real 4x2 PNG, as the client's extraction would send it. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qH1jAAAAEElEQVR4nGNgYGD4j4ZRBQB7pgf5fzpslgAAAABJRU5ErkJggg==',
  'base64',
);
/** A real 8x4 JPEG. */
const JPEG = Buffer.from(
  '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAEAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD4cooor9zPkj//2Q==',
  'base64',
);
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

  it('refuses a header with filler behind it, a truncated image, and a file with a tail', () => {
    const pngHeaderOnly = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64, 7)]);
    expect(() => decodeSignature({ mime: 'image/png', data: pngHeaderOnly.toString('base64') }, LIMIT)).toThrow(/does not match/);
    const jpegHeaderOnly = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(64, 2)]);
    expect(() => decodeSignature({ mime: 'image/jpeg', data: jpegHeaderOnly.toString('base64') }, LIMIT)).toThrow(/does not match/);
    expect(() => validateSignatureImage('image/png', PNG.subarray(0, PNG.length - 10), LIMIT)).toThrow(/does not match/);
    expect(() => validateSignatureImage('image/png', Buffer.concat([PNG, Buffer.from('<script>')]), LIMIT)).toThrow(/does not match/);
    expect(() => validateSignatureImage('image/jpeg', Buffer.concat([JPEG, Buffer.from('tail')]), LIMIT)).toThrow(/does not match/);
    // A flipped byte inside the image data fails the chunk checksum.
    const corrupted = Buffer.from(PNG);
    corrupted[corrupted.length - 20] = corrupted[corrupted.length - 20]! ^ 0xff;
    expect(() => validateSignatureImage('image/png', corrupted, LIMIT)).toThrow(/does not match/);
  });

  it('refuses a data: prefix that names another type, and non-canonical base64', () => {
    expect(() => decodeSignature({ mime: 'image/png', data: `data:image/jpeg;base64,${PNG.toString('base64')}` }, LIMIT)).toThrow(/does not match/);
    expect(() => decodeSignature({ mime: 'image/png', data: `data:text/html;base64,${PNG.toString('base64')}` }, LIMIT)).toThrow(/does not match/);
    expect(() => decodeSignature({ mime: 'image/png', data: 'AAAAA' }, LIMIT)).toThrow(/base64/);
  });

  it('a stored signature is only the extracted PNG', () => {
    expect(decodeSignature({ mime: 'image/png', data: PNG.toString('base64') }, LIMIT, { pngOnly: true })?.mime).toBe('image/png');
    expect(() => decodeSignature({ mime: 'image/jpeg', data: JPEG.toString('base64') }, LIMIT, { pngOnly: true })).toThrow(/extracted PNG/);
  });
});
