import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  HeadersUnsealableError,
  headerWriteError,
  maskAllHeaders,
  maskedHeadersForDto,
  openSealedHeaders,
  sealHeadersForStorage,
} from '../../src/domain/sealed-headers.js';
import { IntegrationSecret, secretKeyFrom } from '../../src/infrastructure/security/integration-secret.js';

const sealer = new IntegrationSecret(secretKeyFrom('unit-test-header-key-0123456789'));
const plain = { authorization: 'Bearer live-token', 'x-tenant': 'bnf' };

describe('sealed headers', () => {
  it('seals the whole map; storage and DTO carry names with masked values only', () => {
    const { stored, cipher } = sealHeadersForStorage(sealer, plain);
    expect(stored).toEqual({ authorization: '•••', 'x-tenant': '•••' });
    expect(cipher).not.toContain('live-token');
    expect(maskAllHeaders(plain)).toEqual(stored);
    expect(maskedHeadersForDto({ cipher, stored })).toEqual(stored);
    expect(openSealedHeaders(sealer, { cipher, stored })).toEqual({ headers: plain, legacy: false });
  });

  it('empty headers need no cipher; a denied or unopenable row fails closed', () => {
    expect(sealHeadersForStorage(sealer, {})).toEqual({ stored: {}, cipher: null });
    expect(openSealedHeaders(sealer, { cipher: null, stored: {} })).toEqual({ headers: {}, legacy: false });
    expect(() => openSealedHeaders(sealer, null)).toThrow(HeadersUnsealableError);
    const { cipher, stored } = sealHeadersForStorage(sealer, plain);
    const wrongKey = new IntegrationSecret(secretKeyFrom('another-key-0123456789abcdef'));
    expect(() => openSealedHeaders(wrongKey, { cipher, stored })).toThrow(HeadersUnsealableError);
    expect(maskedHeadersForDto(null)).toEqual({});
  });

  it('legacy plaintext is flagged for seal-on-read and never masked into a DTO value', () => {
    const legacy = { cipher: null, stored: { 'x-api-key': 'legacy-key' } };
    expect(openSealedHeaders(sealer, legacy)).toEqual({ headers: { 'x-api-key': 'legacy-key' }, legacy: true });
    expect(maskedHeadersForDto(legacy)).toEqual({ 'x-api-key': '•••' });
  });

  it('write-only: masked echoes and header injection are refused', () => {
    expect(headerWriteError({ authorization: '•••' })).toBe('masked_value');
    expect(headerWriteError({ 'x-a': 'v\r\nInjected: 1' })).toBe('bad_value');
    expect(headerWriteError({ 'x-a: b': 'v' })).toBe('bad_name');
    expect(headerWriteError(plain)).toBeNull();
  });

  it('migration 122 restricts both header columns and restates the classify set', () => {
    const sql = readFileSync('migrations/122_headers_sealing.sql', 'utf8');
    expect(sql).toContain("WHEN 'integration_endpoints' THEN ARRAY['secret_cipher', 'headers', 'headers_cipher']");
    expect(sql).toContain("WHEN 'integration_sources' THEN ARRAY['secret_cipher', 'headers', 'headers_cipher']");
    expect(sql).toContain('flow_endpoint_headers_sealed');
    expect(sql).toContain('flow_source_headers_sealed');
    expect(sql).toContain('flow_legacy_header_rows');
    expect(sql).toContain('flow_headers_no_plaintext');
  });

  it('no application reader selects the header columns directly', () => {
    const readers = [
      'src/application/integration-connection-service/mappings-and-detail.ts',
      'src/application/integration-connection-service/testing-and-revocation.ts',
      'src/application/integration-dispatch-service/due-dispatch.ts',
      'src/application/odata-source-service/auth-and-source-inputs.ts',
      'src/application/odata-source-service/testing-and-module-writes.ts',
    ];
    for (const file of readers) {
      const sql = readFileSync(file, 'utf8');
      expect(sql, file).not.toMatch(/SELECT[^;]*\b(e|s)\.headers\b/);
      expect(sql, file).not.toMatch(/SELECT[^;]*,\s*headers\s*,/);
      expect(sql, file).toContain('headers_sealed');
    }
  });
});
