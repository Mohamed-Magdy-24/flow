import { describe, expect, it } from 'vitest';
import {
  canonicalJson,
  idempotencyRequestHash,
  isIdempotencyClaimConflict,
  isValidIdempotencyKey,
} from '../../src/domain/idempotency.js';

describe('idempotency keys', () => {
  it('accepts the keys clients send and refuses what a header cannot carry cleanly', () => {
    expect(isValidIdempotencyKey('550e8400-e29b-41d4-a716-446655440000')).toBe(true);
    expect(isValidIdempotencyKey('a')).toBe(true);
    expect(isValidIdempotencyKey('x'.repeat(255))).toBe(true);
    expect(isValidIdempotencyKey('')).toBe(false);
    expect(isValidIdempotencyKey('x'.repeat(256))).toBe(false);
    expect(isValidIdempotencyKey('has a space')).toBe(false);
    expect(isValidIdempotencyKey('tab\there')).toBe(false);
    expect(isValidIdempotencyKey('مفتاح')).toBe(false);
  });

  it('hashes the same request alike however the client ordered its fields', () => {
    const a = { typeCode: 'CDV', payload: { payee: 'Acme', meta: { b: 2, a: 1 } }, amount: '10.00' };
    const b = { amount: '10.00', payload: { meta: { a: 1, b: 2 }, payee: 'Acme' }, typeCode: 'CDV' };
    expect(canonicalJson(a)).toBe(canonicalJson(b));
    expect(idempotencyRequestHash('POST', '/documents', a)).toBe(idempotencyRequestHash('POST', '/documents', b));
  });

  it('hashes a different body, operation or array order differently', () => {
    const base = idempotencyRequestHash('POST', '/documents', { summary: 'one', items: [1, 2] });
    expect(idempotencyRequestHash('POST', '/documents', { summary: 'two', items: [1, 2] })).not.toBe(base);
    expect(idempotencyRequestHash('POST', '/documents', { summary: 'one', items: [2, 1] })).not.toBe(base);
    expect(idempotencyRequestHash('POST', '/other', { summary: 'one', items: [1, 2] })).not.toBe(base);
    expect(idempotencyRequestHash('PUT', '/documents', { summary: 'one', items: [1, 2] })).not.toBe(base);
  });

  it('drops undefined fields the way JSON does, and keeps null', () => {
    expect(canonicalJson({ a: undefined, b: null })).toBe('{"b":null}');
    expect(canonicalJson([undefined, null])).toBe('[null,null]');
  });

  it('recognises only the claim primary key as a claim conflict', () => {
    expect(isIdempotencyClaimConflict({ code: '23505', constraint: 'http_idempotency_keys_pkey' })).toBe(true);
    expect(isIdempotencyClaimConflict({ code: '23505', constraint: 'documents_pkey' })).toBe(false);
    expect(isIdempotencyClaimConflict({ code: '23503', constraint: 'http_idempotency_keys_pkey' })).toBe(false);
    expect(isIdempotencyClaimConflict(new Error('boom'))).toBe(false);
    expect(isIdempotencyClaimConflict(null)).toBe(false);
    expect(isIdempotencyClaimConflict('23505')).toBe(false);
  });
});
