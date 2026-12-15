import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { DEFAULT_INSTALLATION_CURRENCY } from '../../src/domain/currency.js';
import { buildEtaInvoice, type InvoiceInput } from '../../src/domain/eta/invoice.js';
import { checkInvoice } from '../../src/domain/eta/checks.js';

const env = {
  PORT: '4000',
  DATABASE_URL: 'postgres://flow:flow@localhost:5433/flowdb',
  JWT_ACCESS_SECRET: 'a-random-enough-secret-for-tests-0123456789',
  JWT_ACCESS_TTL_SECONDS: '900',
  REFRESH_TTL_DAYS: '30',
  CORS_ORIGINS: 'http://a.test',
  PAGE_SIZE_DEFAULT: '25',
  PAGE_SIZE_MAX: '100',
  ATTACHMENTS_DIR: '/tmp/flow-test-attachments',
  ATTACHMENT_MAX_BYTES: '10485760',
  CHAT_EDIT_MINUTES: '5',
};

describe('the installation currency setting', () => {
  it('defaults to the shipped currency and counts rate limits in memory', () => {
    const config = loadConfig(env);
    expect(config.installationCurrency).toBe(DEFAULT_INSTALLATION_CURRENCY);
    expect(config.redisUrl).toBeNull();
  });

  it('is configuration, normalised, and refused when it is not a currency code', () => {
    expect(loadConfig({ ...env, INSTALLATION_CURRENCY: 'usd' }).installationCurrency).toBe('USD');
    expect(() => loadConfig({ ...env, INSTALLATION_CURRENCY: 'dollars' })).toThrow('INSTALLATION_CURRENCY');
    expect(() => loadConfig({ ...env, INSTALLATION_CURRENCY: 'US' })).toThrow('INSTALLATION_CURRENCY');
  });

  it('accepts a Redis address for shared rate-limit counting and refuses anything else', () => {
    expect(loadConfig({ ...env, REDIS_URL: 'redis://cache:6379/0' }).redisUrl).toBe('redis://cache:6379/0');
    expect(loadConfig({ ...env, REDIS_URL: 'rediss://cache:6380' }).redisUrl).toBe('rediss://cache:6380');
    expect(() => loadConfig({ ...env, REDIS_URL: 'http://cache:6379' })).toThrow('REDIS_URL');
  });
});

const paper = (currency?: string): InvoiceInput => ({
  ...(currency ? { currency } : {}),
  issuer: {
    rin: '123456789',
    name: 'Factory',
    activityCode: '1234',
    branchId: '0',
    address: { country: 'EG', governate: 'Cairo', regionCity: 'Nasr City', street: 'Main', buildingNumber: '1' },
  },
  receiver: {
    type: 'B',
    id: '987654321',
    name: 'Buyer',
    address: { country: 'EG', governate: 'Giza', regionCity: 'Dokki', street: 'Side', buildingNumber: '2' },
  },
  issuedAt: new Date('2026-12-10T10:00:00Z'),
  internalId: 'INV-1',
  lines: [
    { description: 'Cartons', itemType: 'EGS', itemCode: 'EG-1', unitType: 'EA', quantity: '2', unitPrice: '50', taxCode: 'T1', taxRate: '14' },
  ],
});

describe('the currency on an ETA invoice', () => {
  it('is the installation currency, defaulting to the shipped one', () => {
    expect(buildEtaInvoice(paper()).invoice.invoiceLines[0]?.unitValue.currencySold).toBe(DEFAULT_INSTALLATION_CURRENCY);
    expect(buildEtaInvoice(paper('USD')).invoice.invoiceLines[0]?.unitValue.currencySold).toBe('USD');
  });

  it('is checked against the installation currency, not a built-in one', () => {
    const { invoice } = buildEtaInvoice(paper('USD'));
    const now = new Date('2026-12-10T10:00:00Z');
    expect(checkInvoice(invoice, { now, currency: 'USD' })).toEqual([]);
    const violations = checkInvoice(invoice, { now });
    expect(violations.map((v) => v.code)).toContain('line.currency.unsupported');
  });
});
