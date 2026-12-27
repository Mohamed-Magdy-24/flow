import { describe, expect, it } from 'vitest';
import { HttpSigningBridge, SIGNING_BRIDGE_CONTRACT } from '../../../src/infrastructure/eta/signing-bridge-client.js';
import { SigningBridgeError } from '../../../src/application/eta-ports.js';
import { LAN, scriptedFetch, json, LAN_OTHER } from './tax-portal-client-over-pinned.js';

describe('the signing bridge over pinned outbound', () => {
  const REQUEST = {
    internalUuid: '6f6b0d2e-6f0a-4d38-9f0f-0e9b0b6d1a11',
    canonicalHash: 'a'.repeat(64),
    document: '{"documentType":"I","internalID":"PR-1"}',
    environment: 'preproduction' as const,
  };
  const bridgeWith = (script: readonly (Response | Error | string)[], url: string | null = LAN, tokenValue: string | null = 'bridge-token') => {
    const { fetchImpl, calls } = scriptedFetch(script);
    return { bridge: new HttpSigningBridge({ url, token: tokenValue, fetchImpl, timeoutMs: 5_000 }), calls };
  };
  const signed = (body: Record<string, unknown> = {}) =>
    json(200, { contract: SIGNING_BRIDGE_CONTRACT, signature: 'MIIBAQ==', ...body });

  it.each([
    [null, null, false],
    [LAN, null, false],
    [null, 'bridge-token', false],
    ['', 'bridge-token', false],
    ['   ', 'bridge-token', false],
    [LAN, '', false],
    [LAN, '   ', false],
    [LAN, 'bridge-token', true],
  ])('is configured only with both an address and a token (%s, %s)', (url, tokenValue, configured) => {
    expect(new HttpSigningBridge({ url, token: tokenValue }).configured).toBe(configured);
  });

  it('trims the address and token, and posts to /sign under the LAN policy', async () => {
    const { bridge, calls } = bridgeWith([signed()], `  ${LAN}///  `, '  bridge-token  ');
    await expect(bridge.sign(REQUEST)).resolves.toEqual({ signature: 'MIIBAQ==' });
    expect(calls[0]?.url).toBe(`${LAN}/sign`);
    expect(calls[0]?.headers.authorization).toBe('Bearer bridge-token');
    expect(JSON.parse(calls[0]?.body ?? '{}')).toEqual({
      contract: SIGNING_BRIDGE_CONTRACT,
      internalUuid: REQUEST.internalUuid,
      canonicalHash: REQUEST.canonicalHash,
      environment: 'preproduction',
      document: REQUEST.document,
    });
  });

  it.each([
    ['no thumbprint', signed()],
    ['an empty thumbprint', signed({ certificateThumbprint: '' })],
    ['a numeric thumbprint', signed({ certificateThumbprint: 42 })],
  ])('omits %s from the result rather than inventing one', async (_label, answer) => {
    const { bridge } = bridgeWith([answer]);
    const result = await bridge.sign(REQUEST);
    expect(result).toEqual({ signature: 'MIIBAQ==' });
    expect('certificateThumbprint' in result).toBe(false);
  });

  it('strips wrapping whitespace from the signature', async () => {
    const { bridge } = bridgeWith([signed({ signature: '  MIIB\n\tAQ==  ' })]);
    await expect(bridge.sign(REQUEST)).resolves.toEqual({ signature: 'MIIBAQ==' });
  });

  it.each([
    ['a missing contract', json(200, { signature: 'AAAA' }), /contract none/],
    ['a null contract', json(200, { contract: null, signature: 'AAAA' }), /contract none/],
    ['a numeric contract', json(200, { contract: 7, signature: 'AAAA' }), /contract 7/],
    ['a JSON string body', new Response('"signed"', { status: 200 }), /contract none/],
  ])('refuses %s', async (_label, answer, message) => {
    const { bridge } = bridgeWith([answer]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow(message);
  });

  it.each([
    ['a whitespace-only signature', signed({ signature: '  \n ' })],
    ['a numeric signature', signed({ signature: 42 })],
    ['no signature field', json(200, { contract: SIGNING_BRIDGE_CONTRACT })],
  ])('refuses %s', async (_label, answer) => {
    const { bridge } = bridgeWith([answer]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow(/without a signature/);
  });

  it('refuses a non-JSON answer by name', async () => {
    const { bridge } = bridgeWith([new Response('<html>bridge</html>', { status: 200 })]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow('the bridge answered with something that is not JSON');
  });

  it('names a refusal by status, with its body only when it sent one, truncated', async () => {
    const empty = bridgeWith([new Response('', { status: 500 })]);
    await expect(empty.bridge.sign(REQUEST)).rejects.toThrow('the bridge answered HTTP 500');

    const long = bridgeWith([new Response('x'.repeat(400), { status: 502 })]);
    const failure = await long.bridge.sign(REQUEST).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(SigningBridgeError);
    expect((failure as Error).message).toBe(`the bridge answered HTTP 502: ${'x'.repeat(300)}`);
  });

  it('scrubs the token out of a transport failure and names a shapeless one plainly', async () => {
    const leaking = bridgeWith([new Error('dial failed with bridge-token')]);
    const failure = await leaking.bridge.sign(REQUEST).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(SigningBridgeError);
    expect((failure as Error).message).toBe('dial failed with ***');

    const shapeless = bridgeWith(['socket hang up']);
    await expect(shapeless.bridge.sign(REQUEST)).rejects.toThrow('the bridge did not answer');
  });

  it('never follows a redirect to a metadata address', async () => {
    const { bridge, calls } = bridgeWith([
      new Response(null, { status: 307, headers: { location: 'http://169.254.169.254/latest/meta-data/' } }),
      signed(),
    ]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow(/metadata/);
    expect(calls).toHaveLength(1);
  });

  it('keeps method, body and credential across a same-origin 307', async () => {
    const { bridge, calls } = bridgeWith([
      new Response(null, { status: 307, headers: { location: '/sign/' } }),
      signed(),
    ]);
    await expect(bridge.sign(REQUEST)).resolves.toEqual({ signature: 'MIIBAQ==' });
    expect(calls.map((c) => c.url)).toEqual([`${LAN}/sign`, `${LAN}/sign/`]);
    expect(calls[1]?.method).toBe('POST');
    expect(calls[1]?.headers.authorization).toBe('Bearer bridge-token');
    expect(calls[1]?.body).toBe(calls[0]?.body);
  });

  it('refuses a redirect that crosses origins; the credential never leaves', async () => {
    const { bridge, calls } = bridgeWith([
      new Response(null, { status: 307, headers: { location: `${LAN_OTHER}/sign` } }),
      signed(),
    ]);
    await expect(bridge.sign(REQUEST)).rejects.toThrow(/outside the approved destination/);
    expect(calls).toHaveLength(1);
  });
});
