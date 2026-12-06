import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { extensionOf, startsLikeProgram, uploadPolicy, uploadRefused } from '../../src/domain/upload-policy.js';
import { peekHead } from '../../src/shared/peek-stream.js';

const policy = uploadPolicy(['application/x-msdownload'], ['.EXE', 'sh']);

describe('upload policy', () => {
  it('refuses a blocked extension whatever the case or leading dot', () => {
    expect(uploadRefused(policy, { fileName: 'setup.exe', mimeType: 'application/octet-stream' })).toBe(true);
    expect(uploadRefused(policy, { fileName: 'run.SH', mimeType: 'text/plain' })).toBe(true);
  });

  it('refuses a blocked declared type under any name', () => {
    expect(uploadRefused(policy, { fileName: 'notes.txt', mimeType: 'application/x-msdownload' })).toBe(true);
  });

  it('refuses program content renamed to an ordinary extension', () => {
    const elf = Uint8Array.from([0x7f, 0x45, 0x4c, 0x46, 0x02]);
    const pe = Uint8Array.from([0x4d, 0x5a, 0x90, 0x00]);
    expect(uploadRefused(policy, { fileName: 'report.pdf', mimeType: 'application/pdf', head: elf })).toBe(true);
    expect(uploadRefused(policy, { fileName: 'photo.jpg', mimeType: 'image/jpeg', head: pe })).toBe(true);
  });

  it('allows ordinary documents, including zip-based office files', () => {
    const zip = Uint8Array.from([0x50, 0x4b, 0x03, 0x04]);
    expect(uploadRefused(policy, { fileName: 'plan.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', head: zip })).toBe(false);
    expect(uploadRefused(policy, { fileName: 'notes.txt', mimeType: 'text/plain', head: new TextEncoder().encode('hello') })).toBe(false);
  });

  it('reads extensions from the last path segment', () => {
    expect(extensionOf('folder.v1/readme')).toBe('');
    expect(extensionOf('C:\\temp\\Archive.ZIP')).toBe('zip');
    expect(startsLikeProgram(new Uint8Array([0x4d]))).toBe(false);
  });
});

describe('peekHead', () => {
  it('returns the head and still yields the whole content', async () => {
    const source = Readable.from([Buffer.from('ab'), Buffer.from('cdef'), Buffer.from('gh')]);
    const { head, stream } = await peekHead(source, 4);
    expect(head.toString()).toBe('abcd');
    const chunks: Buffer[] = [];
    for await (const c of stream) chunks.push(Buffer.from(c));
    expect(Buffer.concat(chunks).toString()).toBe('abcdefgh');
  });

  it('handles a stream shorter than the sniff length', async () => {
    const { head, stream } = await peekHead(Readable.from([Buffer.from('xy')]), 4);
    expect(head.toString()).toBe('xy');
    const chunks: Buffer[] = [];
    for await (const c of stream) chunks.push(Buffer.from(c));
    expect(Buffer.concat(chunks).toString()).toBe('xy');
  });
});
