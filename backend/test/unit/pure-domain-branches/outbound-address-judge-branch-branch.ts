import { describe, expect, it } from 'vitest';
import { isBlockedAddress, isPrivateAddress, judgeOutboundUrl } from '../../../src/domain/outbound-url.js';

describe('the outbound-address judge, branch by branch', () => {
  it.each([
    '169.254.169.254',
    '169.254.0.1',
    '0.0.0.0',
    '0.1.2.3',
    '100.100.100.200',
    '192.0.0.192',
    'fd00:ec2::254',
    '[fd00:ec2::254]',
    '::',
    'fe80::1',
    'febf::abcd',
    'FE80::1',
    '169.254.169.254.',
    '::ffff:169.254.169.254',
    '::ffff:a9fe:a9fe',
    '::ffff:0000:0000',
  ])('blocks the metadata/link-local address %s', (address) => {
    expect(isBlockedAddress(address)).toBe(true);
  });

  it.each([
    '203.0.113.10',
    '192.168.1.20',
    '10.0.0.5',
    'fec0::1',
    'fd00::1',
    '::1',
    '::ffff:0a00:0001',
    '999.1.1.1',
    '1.2.3',
    '1.2.3.4.5',
    'erp.example.com',
    '',
  ])('does not block the ordinary address %s', (address) => {
    expect(isBlockedAddress(address)).toBe(false);
  });

  it.each([
    '10.1.2.3',
    '127.0.0.1',
    '172.16.0.1',
    '172.31.255.254',
    '192.168.0.1',
    '100.64.0.1',
    '100.127.0.1',
    '::1',
    '[::1]',
    'fc00::1',
    'fd12:3456::1',
    '::ffff:c0a8:0114',
    '::ffff:192.168.1.20',
  ])('calls %s private', (address) => {
    expect(isPrivateAddress(address)).toBe(true);
  });

  it.each([
    '172.15.0.1',
    '172.32.0.1',
    '192.167.0.1',
    '100.63.0.1',
    '100.128.0.1',
    '8.8.8.8',
    'fe80::1',
    '::ffff:0808:0808',
    'erp.example.com',
  ])('does not call %s private', (address) => {
    expect(isPrivateAddress(address)).toBe(false);
  });

  it.each([
    'http://metadata.google.internal/',
    'http://metadata.goog/',
    'http://metadata/',
    'http://instance-data/',
    'http://instance-data.ec2.internal/',
    'http://METADATA.GOOGLE.INTERNAL./',
    'https://[fe80::1]/',
    'https://[::]/',
  ])('refuses the metadata address %s by name', (url) => {
    const verdict = judgeOutboundUrl(url);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) {
      expect(verdict.code).toBe('outbound_metadata');
      expect(verdict.reason).toContain('cloud metadata endpoint');
    }
  });

  it.each(['', 'not a url', 'http://', '//erp.example.com/OData', 'erp.example.com'])('refuses %j as not an address', (raw) => {
    const verdict = judgeOutboundUrl(raw);
    // The refusal carries a code a screen can translate as well as the sentence a log reads.
    expect(verdict).toEqual({ ok: false, code: 'outbound_not_url', reason: 'This is not a valid address' });
  });

  it.each(['ws://erp.example.com/', 'file:///etc/passwd', 'javascript:alert(1)'])('refuses the scheme in %s', (url) => {
    const verdict = judgeOutboundUrl(url);
    expect(verdict.ok).toBe(false);
    if (!verdict.ok) {
      expect(verdict.code).toBe('outbound_scheme');
      expect(verdict.reason).toContain('must start with http:// or https://');
    }
  });

  it.each(['https://user@erp.example.com/', 'https://:secret@erp.example.com/', 'https://user:secret@erp.example.com/'])(
    'refuses credentials embedded in %s',
    (url) => {
      const verdict = judgeOutboundUrl(url);
      expect(verdict.ok).toBe(false);
      if (!verdict.ok) {
        expect(verdict.code).toBe('outbound_credentials');
        expect(verdict.reason).toContain('secret has its own field');
      }
    },
  );

  it('warns only about plain http for a public address, and not at all over https', () => {
    const http = judgeOutboundUrl('http://erp.example.com:7048/OData?x=1');
    expect(http.ok).toBe(true);
    if (http.ok) {
      expect(http.warning).toContain('plain http');
      expect(http.warning).not.toContain('inside the local network');
      expect(http.url.href).toBe('http://erp.example.com:7048/OData?x=1');
    }
    expect(judgeOutboundUrl('https://erp.example.com/OData')).toMatchObject({ ok: true, warning: null });
    // A public IPv6 literal is allowed; the judge still warns, because a
    // dotless host reads as a local name to it. Over-warning, never a block.
    const v6 = judgeOutboundUrl('https://[2606:4700:4700::1111]/OData');
    expect(v6.ok).toBe(true);
    if (v6.ok) expect(v6.warning).toContain('inside the local network');
    // A dotted name is taken at face value here; resolution is judged later by the pinned transport.
    expect(judgeOutboundUrl('https://erp.factory.local/OData')).toMatchObject({ ok: true, warning: null });
  });

  it.each([
    ['https://localhost:7048/OData', ['inside the local network']],
    ['https://nav/OData', ['inside the local network']],
    ['https://[fd00::1]/OData', ['inside the local network']],
    ['https://[::ffff:10.0.0.5]/OData', ['inside the local network']],
    ['http://localhost/OData', ['inside the local network', 'plain http']],
  ])('warns in words about %s', (url, fragments) => {
    const verdict = judgeOutboundUrl(url);
    expect(verdict.ok).toBe(true);
    if (verdict.ok) for (const fragment of fragments) expect(verdict.warning).toContain(fragment);
  });
});
