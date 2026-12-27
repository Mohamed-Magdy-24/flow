import { describe, expect, it } from 'vitest';
import {
  destinationAllowsAddress,
  destinationContains,
  destinationFromUrl,
  destinationLabel,
  isEntitySet,
  longestContaining,
  normalizeBasePath,
  operatorDestination,
  publicDestination,
} from '../../src/domain/approved-destination.js';
import { mappingInput } from '../../src/application/integration-core.js';

describe('approved destination identity', () => {
  it('is scheme + host + port + base path, normalized', () => {
    const dest = destinationFromUrl('http://NAV:7048/DynamicsNAV/OData/', 'registry', { status: 'pending' });
    expect(dest).toMatchObject({
      kind: 'registry', status: 'pending', scheme: 'http', host: 'nav', port: 7048,
      basePath: '/DynamicsNAV/OData',
    });
    expect(destinationLabel(dest)).toBe('http://nav:7048/DynamicsNAV/OData');
    expect(destinationLabel(publicDestination('https://api.invoicing.eta.gov.eg/api'))).toBe(
      'https://api.invoicing.eta.gov.eg',
    );
    expect(normalizeBasePath('')).toBe('/');
    expect(normalizeBasePath('/a//b/')).toBe('/a/b');
  });

  it('refuses metadata and credentialed addresses at registration', () => {
    expect(() => destinationFromUrl('http://169.254.169.254/latest/', 'registry')).toThrow(/metadata/);
    expect(() => destinationFromUrl('http://user:secret@nav/OData', 'registry')).toThrow(/password/);
    expect(() => publicDestination('http://api.example.com/')).toThrow(/https/);
  });

  it('records private reach honestly: LAN hosts allow private, public names do not', () => {
    expect(destinationFromUrl('http://192.168.1.20:7048/OData', 'registry').allowPrivate).toBe(true);
    expect(destinationFromUrl('http://nav:7048/OData', 'registry').allowPrivate).toBe(true);
    expect(destinationFromUrl('https://erp.example.com/OData', 'registry').allowPrivate).toBe(false);
    expect(operatorDestination('http://127.0.0.1:8787').allowPrivate).toBe(true);
    expect(publicDestination('https://push.example.com/send').allowPrivate).toBe(false);
  });
});

describe('destination containment', () => {
  const nav = destinationFromUrl('http://nav:7048/DynamicsNAV/OData', 'registry');

  it('contains the base path and below, on a segment boundary', () => {
    expect(destinationContains(nav, 'http://nav:7048/DynamicsNAV/OData')).toBe(true);
    expect(destinationContains(nav, "http://nav:7048/DynamicsNAV/OData/Company('BNF')/Purchase_Invoice?$top=5")).toBe(true);
    expect(destinationContains(nav, 'http://nav:7048/DynamicsNAV/ODataAdmin')).toBe(false);
    expect(destinationContains(nav, 'http://nav:7048/DynamicsNAV')).toBe(false);
    expect(destinationContains(nav, 'http://nav:7048/')).toBe(false);
  });

  it('contains nothing on another scheme, host or port', () => {
    expect(destinationContains(nav, 'https://nav:7048/DynamicsNAV/OData')).toBe(false);
    expect(destinationContains(nav, 'http://other:7048/DynamicsNAV/OData')).toBe(false);
    expect(destinationContains(nav, 'http://nav:7049/DynamicsNAV/OData')).toBe(false);
    expect(destinationContains(nav, 'http://nav/DynamicsNAV/OData')).toBe(false);
    expect(destinationContains(nav, 'not a url')).toBe(false);
  });

  it('longest match governs, so a revoked narrow row beats a wider approval', () => {
    const wide = { ...destinationFromUrl('http://nav:7048/DynamicsNAV', 'registry'), status: 'approved' as const };
    const narrow = { ...nav, status: 'revoked' as const };
    expect(longestContaining([wide, narrow], 'http://nav:7048/DynamicsNAV/OData/Invoices')?.status).toBe('revoked');
    expect(longestContaining([wide, narrow], 'http://nav:7048/DynamicsNAV/Other')?.status).toBe('approved');
    expect(longestContaining([wide], 'http://elsewhere/DynamicsNAV')).toBeNull();
  });

  it('judges resolved addresses: metadata never, private only when allowed', () => {
    const pub = publicDestination('https://erp.example.com/OData');
    expect(destinationAllowsAddress(pub, '203.0.113.10')).toBe(true);
    expect(destinationAllowsAddress(pub, '192.168.1.20')).toBe(false);
    expect(destinationAllowsAddress(pub, '169.254.169.254')).toBe(false);
    expect(destinationAllowsAddress(nav, '192.168.1.20')).toBe(true);
    expect(destinationAllowsAddress(nav, '169.254.169.254')).toBe(false);
    expect(destinationAllowsAddress(nav, '::ffff:a9fe:a9fe')).toBe(false);
  });
});

describe('entity set names', () => {
  it('accepts NAV shapes and refuses path smuggling', () => {
    expect(isEntitySet('Purchase_Invoice')).toBe(true);
    expect(isEntitySet("Company('BNF')/Purchase_Invoice")).toBe(true);
    for (const bad of ['../Admin', 'Invoices/../../Admin', 'Invoices?x=1', 'Invoices#frag', '/Invoices', 'Invoices/', '9Invoices', "Company('BNF')/../Admin", '']) {
      expect(isEntitySet(bad), bad).toBe(false);
    }
  });

  it('targetEntitySet is held to the same pattern in the mapping schema', () => {
    const base = { targetKind: 'push_document' as const };
    expect(mappingInput.safeParse({ ...base, targetEntitySet: "Company('BNF')/Purchase_Invoice" }).success).toBe(true);
    expect(mappingInput.safeParse({ ...base, targetEntitySet: '../Admin' }).success).toBe(false);
    expect(mappingInput.safeParse({ ...base, targetEntitySet: 'Invoices/../../Admin' }).success).toBe(false);
  });
});
