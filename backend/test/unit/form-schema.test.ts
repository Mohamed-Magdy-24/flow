import { describe, expect, it } from 'vitest';
import { buildPayloadValidator, formSchemaDef } from '../../src/domain/form-schema.js';

const schema = formSchemaDef.parse({
  amountRequired: false,
  fields: [
    { key: 'payee', type: 'text', required: true, labelKey: 'a', maxLength: 5 },
    { key: 'method', type: 'select', required: true, labelKey: 'b', options: ['cash', 'cheque'] },
    { key: 'when', type: 'date', required: false, labelKey: 'c' },
    { key: 'count', type: 'number', required: false, labelKey: 'd' },
  ],
});
const v = buildPayloadValidator(schema);

describe('form engine', () => {
  it('accepts valid payloads and optional fields', () => {
    expect(v.safeParse({ payee: 'Acme', method: 'cash' }).success).toBe(true);
    expect(v.safeParse({ payee: 'Acme', method: 'cheque', when: '2026-12-04', count: 3 }).success).toBe(true);
  });

  it('rejects missing, oversized, unknown and wrongly typed values', () => {
    expect(v.safeParse({ method: 'cash' }).success).toBe(false);
    expect(v.safeParse({ payee: 'too long', method: 'cash' }).success).toBe(false);
    expect(v.safeParse({ payee: 'Acme', method: 'barter' }).success).toBe(false);
    expect(v.safeParse({ payee: 'Acme', method: 'cash', when: '04/12/2026' }).success).toBe(false);
    expect(v.safeParse({ payee: 'Acme', method: 'cash', count: '3' }).success).toBe(false);
    expect(v.safeParse({ payee: 'Acme', method: 'cash', extra: 1 }).success).toBe(false);
  });
});
