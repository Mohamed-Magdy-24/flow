import { describe, expect, it } from 'vitest';
import { setDownloadHeaders, safeDownloadStem } from '../../src/interfaces/http/download-headers.js';
import { trustProxyOption } from '../../src/interfaces/http/app.js';
import { importFailureMessage } from '../../src/application/archive-service.js';
import { AppError, invalid } from '../../src/shared/errors.js';

function fakeReply() {
  const headers: Record<string, string> = {};
  return { headers, header(name: string, value: string) { headers[name] = value; return this; } };
}

describe('file downloads are saved, never rendered', () => {
  it('sends octet-stream and nosniff whatever type the uploader gave', () => {
    const reply = fakeReply();
    setDownloadHeaders(reply, 'evil.html', 'abc123');
    expect(reply.headers['content-type']).toBe('application/octet-stream');
    expect(reply.headers['x-content-type-options']).toBe('nosniff');
    expect(reply.headers['content-disposition']).toBe("attachment; filename*=UTF-8''evil.html");
    expect(reply.headers['x-content-sha256']).toBe('abc123');
  });

  it('keeps the name readable in the save dialog', () => {
    const reply = fakeReply();
    setDownloadHeaders(reply, 'فاتورة 1.pdf', 'h');
    expect(reply.headers['content-disposition']).toContain(encodeURIComponent('فاتورة 1.pdf'));
  });
});

describe('PDF file names cannot break the header', () => {
  it('replaces quotes, separators and line breaks', () => {
    const stem = safeDownloadStem('PO-1"\r\nSet-Cookie: x\\..');
    expect(stem).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(stem).not.toContain('"');
    expect(stem).not.toMatch(/^\./);
  });

  it('keeps normal document numbers', () => {
    expect(safeDownloadStem('PO-2026.0007')).toBe('PO-2026.0007');
  });

  it('falls back to a plain name when nothing usable is left', () => {
    expect(safeDownloadStem('"""')).toBe('___');
    expect(safeDownloadStem('')).toBe('document');
  });
});

describe('import errors do not leak internals', () => {
  it('shows our own validation message', () => {
    expect(importFailureMessage(invalid('File exceeds the size limit'))).toBe('File exceeds the size limit');
    expect(importFailureMessage(new AppError('forbidden', 'Not allowed'))).toBe('Not allowed');
  });

  it('hides driver and system errors behind a generic message', () => {
    expect(importFailureMessage(new Error('duplicate key value violates unique constraint "documents_pkey"'))).toBe('Failed');
    expect(importFailureMessage('plain string')).toBe('Failed');
  });
});

describe('trusted proxy hops', () => {
  it('trusts no forwarded address when there is no proxy', () => {
    expect(trustProxyOption(0)).toBe(false);
  });

  it('trusts only the configured number of proxies', () => {
    const trust = trustProxyOption(1) as (address: string, hop: number) => boolean;
    expect(trust('10.0.0.1', 0)).toBe(true);
    expect(trust('10.0.0.2', 1)).toBe(false);
  });
});
