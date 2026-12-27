import { describe, expect, it } from 'vitest';
import { pinnedRequest, OutboundRefused } from '../../src/shared/pinned-outbound.js';
import { testDestination } from '../fixtures/approved-destination.js';

const resolvePublic = async () => ['203.0.113.10'];

function scripted(script: readonly Response[]) {
  const calls: string[] = [];
  const fetchImpl: typeof fetch = async (input) => {
    calls.push(String(input));
    const next = script[calls.length - 1];
    if (!next) throw new Error(`scripted: no answer for call ${calls.length}`);
    return next;
  };
  return { fetchImpl, calls };
}
const redirectTo = (status: number, location: string) =>
  new Response(null, { status, headers: { location } });

describe('pinned containment', () => {
  const destination = testDestination('https://erp.example.com/DynamicsNAV/OData', { allowPrivate: false, basePath: '/DynamicsNAV/OData' });

  it('refuses a first URL outside the destination before any dial', async () => {
    const { fetchImpl, calls } = scripted([new Response('never')]);
    await expect(
      pinnedRequest('https://erp.example.com/Admin', { destination, fetchImpl, resolveHost: resolvePublic }),
    ).rejects.toThrow(/outside the approved destination/);
    await expect(
      pinnedRequest('https://erp.example.com/DynamicsNAV/ODataAdmin', { destination, fetchImpl, resolveHost: resolvePublic }),
    ).rejects.toBeInstanceOf(OutboundRefused);
    expect(calls).toHaveLength(0);
  });

  it('follows a redirect that stays under the base path', async () => {
    const { fetchImpl, calls } = scripted([redirectTo(302, '/DynamicsNAV/OData/Invoices'), new Response('done')]);
    const res = await pinnedRequest('https://erp.example.com/DynamicsNAV/OData', {
      destination, fetchImpl, resolveHost: resolvePublic,
    });
    expect(res.text).toBe('done');
    expect(calls).toHaveLength(2);
  });

  it('refuses redirects to a sibling path, another port, or http downgrade', async () => {
    for (const location of [
      '/DynamicsNAV/ODataAdmin',
      '/Admin',
      'https://erp.example.com:8443/DynamicsNAV/OData',
      'http://erp.example.com/DynamicsNAV/OData',
      'https://other.example.com/DynamicsNAV/OData',
    ]) {
      const { fetchImpl, calls } = scripted([redirectTo(307, location), new Response('never')]);
      await expect(
        pinnedRequest('https://erp.example.com/DynamicsNAV/OData/Invoices', {
          destination, method: 'POST', body: '{}', fetchImpl, resolveHost: resolvePublic,
        }),
        location,
      ).rejects.toThrow(/outside the approved destination/);
      expect(calls, location).toHaveLength(1);
    }
  });

  it('refuses a pending or revoked destination at runtime, whatever the type said', async () => {
    const { fetchImpl, calls } = scripted([new Response('never')]);
    for (const status of ['pending', 'revoked'] as const) {
      await expect(
        pinnedRequest('https://erp.example.com/DynamicsNAV/OData', {
          destination: { ...destination, status } as never,
          fetchImpl,
          resolveHost: resolvePublic,
        }),
      ).rejects.toThrow(/not approved/);
    }
    expect(calls).toHaveLength(0);
  });

  it('refuses DNS answers the destination does not allow, on every hop', async () => {
    const { fetchImpl, calls } = scripted([new Response('never')]);
    await expect(
      pinnedRequest('https://erp.example.com/DynamicsNAV/OData', {
        destination, fetchImpl, resolveHost: async () => ['192.168.1.20'],
      }),
    ).rejects.toThrow(/inside the local network/);
    expect(calls).toHaveLength(0);
  });
});
