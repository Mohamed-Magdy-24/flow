import { describe, expect, it } from 'vitest';
import { isBlockedAddress, judgeOutboundUrl } from '../../src/domain/outbound-url.js';
import { ODataSourceService, sourceInput } from '../../src/application/odata-source-service.js';
import { approvingGate } from '../fixtures/approved-destination.js';

describe('the outbound-address policy', () => {
  it('refuses cloud metadata however it is spelled', () => {
    for (const url of [
      'http://169.254.169.254/latest/meta-data/',
      'http://169.254.170.2/v2/credentials',
      'http://0xA9FEA9FE/latest/meta-data/',
      'http://2852039166/latest/meta-data/',
      'http://[::ffff:a9fe:a9fe]/latest/meta-data/',
      'http://[fd00:ec2::254]/latest/meta-data/',
      'http://[fe80::1]/',
      'http://100.100.100.200/latest/meta-data/',
      'http://metadata.google.internal/computeMetadata/v1/',
      'http://metadata.google.internal./computeMetadata/v1/',
      'http://metadata/computeMetadata/v1/',
      'http://0.0.0.0/',
    ]) {
      expect(judgeOutboundUrl(url).ok, url).toBe(false);
    }
  });

  it('refuses non-http schemes and credentials in the address', () => {
    expect(judgeOutboundUrl('file:///etc/passwd').ok).toBe(false);
    expect(judgeOutboundUrl('gopher://nav/').ok).toBe(false);
    expect(judgeOutboundUrl('ftp://nav/').ok).toBe(false);
    expect(judgeOutboundUrl('http://user:secret@nav:7048/OData').ok).toBe(false);
    expect(judgeOutboundUrl('not a url').ok).toBe(false);
  });

  it('allows the LAN NAV address and warns about it in words', () => {
    const verdict = judgeOutboundUrl('http://nav:7048/DynamicsNAV/OData');
    expect(verdict.ok).toBe(true);
    if (verdict.ok) {
      expect(verdict.warning).toContain('inside the local network');
      expect(verdict.warning).toContain('plain http');
    }
    for (const url of ['http://192.168.1.20:7048/OData', 'https://10.0.0.5/OData', 'http://127.0.0.1:7048/OData', 'https://[::1]/OData']) {
      const v = judgeOutboundUrl(url);
      expect(v.ok, url).toBe(true);
      if (v.ok) expect(v.warning, url).toContain('inside the local network');
    }
  });

  it('allows a public https address without a warning', () => {
    const verdict = judgeOutboundUrl('https://erp.example.com/OData');
    expect(verdict).toMatchObject({ ok: true, warning: null });
  });

  it('judges resolved addresses with the same rule', () => {
    expect(isBlockedAddress('169.254.169.254')).toBe(true);
    expect(isBlockedAddress('::ffff:169.254.169.254')).toBe(true);
    expect(isBlockedAddress('fe80::abcd')).toBe(true);
    expect(isBlockedAddress('192.168.1.20')).toBe(false);
    expect(isBlockedAddress('203.0.113.10')).toBe(false);
  });

  it('is enforced by the source input schema, not only by the service', () => {
    const base = { name: 'NAV', entitySet: 'Purchase_Invoice' };
    expect(sourceInput.safeParse({ ...base, serviceUrl: 'http://169.254.169.254/' }).success).toBe(false);
    expect(sourceInput.safeParse({ ...base, serviceUrl: 'http://nav:7048/OData' }).success).toBe(true);
  });
});

/** A source service whose database, resolver and fetch are fakes, for the call-time half of the policy. */
function serviceWith(net: { resolveHost?: (h: string) => Promise<readonly string[]>; fetchImpl?: typeof fetch }) {
  const pool = {
    query: async () => ({
      rowCount: 1,
      rows: [{ service_url: 'https://erp.example.com/OData', entity_set: 'Invoices', headers_sealed: { cipher: null, stored: {} }, secret_cipher: 'sealed', enabled: true }],
    }),
  };
  return new ODataSourceService(
    pool as never,
    {} as never,
    { available: true, open: () => 'the-secret', seal: () => 'sealed' } as never,
    {} as never,
    { ...net, destinations: approvingGate },
  );
}

describe('calling a source under the policy', () => {
  it('refuses a hostname that resolves to a metadata address', async () => {
    let fetched = false;
    const service = serviceWith({
      resolveHost: async () => ['169.254.169.254'],
      fetchImpl: (async () => {
        fetched = true;
        return new Response('{}', { status: 200 });
      }) as typeof fetch,
    });
    const answer = await service.createRecord('i', 's', 'Invoices', { No: '1' });
    expect(answer.ok).toBe(false);
    expect(answer.failure).toContain('no source may point at');
    expect(fetched).toBe(false);
  });

  it('refuses a redirect to a metadata address', async () => {
    const service = serviceWith({
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (async () => new Response(null, { status: 302, headers: { location: 'http://169.254.169.254/latest/meta-data/' } })) as typeof fetch,
    });
    const answer = await service.createRecord('i', 's', 'Invoices', { No: '1' });
    expect(answer.ok).toBe(false);
    expect(answer.failure).toContain('metadata');
  });

  it('refuses a redirect that crosses to another origin; the saved secret never leaves', async () => {
    const seen: (string | undefined)[] = [];
    let hop = 0;
    const service = serviceWith({
      resolveHost: async () => ['203.0.113.10'],
      fetchImpl: (async (_url: string, init: { headers: Record<string, string> }) => {
        seen.push(init.headers.authorization);
        hop += 1;
        if (hop === 1) return new Response(null, { status: 307, headers: { location: 'https://elsewhere.example.net/OData/Invoices' } });
        return new Response('{}', { status: 200 });
      }) as typeof fetch,
    });
    const answer = await service.createRecord('i', 's', 'Invoices', { No: '1' });
    expect(answer.ok).toBe(false);
    expect(answer.failure).toContain('outside the approved destination');
    expect(seen).toHaveLength(1);
  });

  it('still calls a LAN address that resolves inside the network', async () => {
    const service = serviceWith({
      resolveHost: async () => ['192.168.1.20'],
      fetchImpl: (async () => new Response('{}', { status: 200 })) as typeof fetch,
    });
    const answer = await service.createRecord('i', 's', 'Invoices', { No: '1' });
    expect(answer).toMatchObject({ ok: true, status: 200 });
  });
});
