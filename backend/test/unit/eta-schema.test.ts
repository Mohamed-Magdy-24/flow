import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import AjvModule from 'ajv';
import { describe, expect, it } from 'vitest';
import { buildEtaInvoice } from '../../src/domain/eta/invoice.js';

type Validator = ((data: unknown) => boolean) & { errors?: unknown[] };
type Compile = new (options?: Record<string, unknown>) => { compile(schema: object): Validator };

const Ajv = AjvModule as unknown as Compile;

const schema = JSON.parse(readFileSync(join(__dirname, '../../eta/schema/invoice-1.0.schema.json'), 'utf8')) as object;
const etaSample = JSON.parse(readFileSync(join(__dirname, '../fixtures/eta/one-doc.json'), 'utf8')) as object;

const ajv = new Ajv({ allErrors: true, strict: false });
const validate: Validator = ajv.compile(schema);

const generated = () =>
  buildEtaInvoice({
    issuer: {
      rin: '113317713',
      name: 'Flow Factory',
      activityCode: '2599',
      branchId: '0',
      address: { country: 'EG', governate: 'Cairo', regionCity: 'Nasr City', street: '12 Factory Road', buildingNumber: '12' },
    },
    receiver: {
      type: 'B',
      id: '313717919',
      name: 'Buyer Company',
      address: { country: 'EG', governate: 'Giza', regionCity: 'Dokki', street: '4 Nile Street', buildingNumber: '4' },
    },
    issuedAt: new Date('2026-12-10T09:30:00Z'),
    internalId: 'PR-BNF-2026-00042',
    lines: [
      { description: 'Steel sheet', itemType: 'EGS', itemCode: 'EG-113317713-0001', unitType: 'TNE', quantity: '2.5', unitPrice: '1000', taxCode: 'T1', taxSubtype: 'V009', taxRate: '14' },
    ],
  }).invoice;

describe('the document against the ETA schema', () => {
  it('accepts the document Flow builds', () => {
    const errors = validate(generated());
    expect(validate.errors ?? []).toEqual([]);
    expect(errors).toBe(true);
  });

  it("accepts ETA's own published sample document", () => {
    // If the transcription of ETA's structure were wrong, ETA's own example would fail here.
    const ok = validate(etaSample);
    expect(validate.errors ?? []).toEqual([]);
    expect(ok).toBe(true);
  });

  it('refuses a field ETA does not define', () => {
    expect(validate({ ...generated(), somethingElse: 1 })).toBe(false);
  });

  it('refuses a document with no issuer registration number', () => {
    const doc = generated() as unknown as { issuer: Record<string, unknown> };
    expect(validate({ ...doc, issuer: { ...doc.issuer, id: undefined } })).toBe(false);
    expect(validate({ ...doc, issuer: { ...doc.issuer, id: '12345' } })).toBe(false);
  });

  it('refuses a document type this build does not issue', () => {
    const doc = generated() as unknown as Record<string, unknown>;
    expect(validate({ ...doc, documentType: 'C' })).toBe(false);
    expect(validate({ ...doc, documentTypeVersion: '2.0' })).toBe(false);
  });

  it('refuses a line with no tax item', () => {
    const doc = generated() as unknown as { invoiceLines: Record<string, unknown>[] };
    const [line] = doc.invoiceLines;
    expect(validate({ ...doc, invoiceLines: [{ ...line, taxableItems: undefined }] })).toBe(false);
  });
});
