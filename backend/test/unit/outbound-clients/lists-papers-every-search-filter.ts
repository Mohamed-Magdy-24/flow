import { describe, expect, it } from 'vitest';
import { EtaPortalClient, PortalRefused } from '../../../src/infrastructure/eta/portal-client.js';
import { scriptedFetch, LAN, LAN_OTHER, json } from './tax-portal-client-over-pinned.js';

describe('the Tax Portal client over pinned outbound', () => {
const portalWith = (script: readonly (Response | Error | string)[]) => {
    const { fetchImpl, calls } = scriptedFetch(script);
    const client = new EtaPortalClient({
      endpoints: { preproduction: LAN, production: LAN_OTHER },
      fetchImpl,
      timeoutMs: 5_000,
    });
    return { client, calls };
  };
it.each([401, 403])('refuses a wrong username or password with HTTP %i, without echoing either', async (status) => {
    const { client } = portalWith([json(status, { error: 'no' })]);
    const failure = await client.login('preproduction', 'portal.user', 'wrong-password').catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(PortalRefused);
    expect(failure).toMatchObject({ status, message: 'The Tax Portal refused this username or password' });
    expect(String(failure)).not.toContain('wrong-password');
  });
it.each([
    ['an empty token', json(200, { accessToken: '' })],
    ['no token field', json(200, { company: { name: 'X' } })],
    ['a token of the wrong shape', json(200, { accessToken: { value: 't' } })],
    ['a page instead of JSON', new Response('<html>sign in</html>', { status: 200 })],
    ['JSON null', new Response('null', { status: 200 })],
    ['an empty body', new Response('', { status: 200 })],
  ])('refuses a sign-in answered with %s', async (_label, answer) => {
    const { client } = portalWith([answer]);
    await expect(client.login('preproduction', 'u', 'p')).rejects.toMatchObject({
      status: 200,
      message: 'The Tax Portal answered the sign-in without a token',
    });
  });
it.each([
    [404, 'The Tax Portal has no such paper for this company'],
    [500, 'The Tax Portal answered HTTP 500'],
    [401, 'The Tax Portal answered HTTP 401'],
  ])('refuses a PDF answered HTTP %i', async (status, message) => {
    const { client } = portalWith([json(status, {})]);
    await expect(client.pdf('preproduction', 't', 'uuid-9')).rejects.toMatchObject({ status, message });
  });
it.each([
    ['an HTML page', new Response('<html>not a paper</html>', { status: 200 })],
    ['an empty body', new Response('', { status: 200 })],
    ['a truncated header', new Response('%PDF', { status: 200 })],
  ])('refuses %s in place of a PDF', async (_label, answer) => {
    const { client } = portalWith([answer]);
    await expect(client.pdf('preproduction', 't', 'uuid-1')).rejects.toMatchObject({
      status: 200,
      message: 'The Tax Portal answered with something that is not a PDF',
    });
  });
it('lists papers with every search filter, mapping odd field shapes to null', async () => {
    const { client, calls } = portalWith([
      json(200, {
        total: 4,
        items: [
          {
            uuid: 'uuid-1',
            internalId: 'PR-1',
            type: 'I',
            status: 'Valid',
            issueDate: '2026-12-01',
            receiverName: 'Buyer Two',
            totalAmount: 1250.5,
            currency: 'EGP',
          },
          { uuid: 'uuid-2', internalId: '', totalAmount: null },
          { internalId: 'no uuid, dropped' },
          'not an object',
          null,
        ],
      }),
    ]);
    const answer = await client.documents('preproduction', 'portal-token', {
      q: 'Buyer Two',
      type: 'I',
      from: '2026-12-01',
      to: '2026-12-31',
      page: 2,
      pageSize: 25,
    });
    expect(answer.total).toBe(4);
    expect(answer.items).toEqual([
      {
        uuid: 'uuid-1',
        internalId: 'PR-1',
        type: 'I',
        status: 'Valid',
        issueDate: '2026-12-01',
        receiverName: 'Buyer Two',
        totalAmount: '1250.5',
        currency: 'EGP',
      },
      {
        uuid: 'uuid-2',
        internalId: null,
        type: null,
        status: null,
        issueDate: null,
        receiverName: null,
        totalAmount: null,
        currency: null,
      },
    ]);
    const url = new URL(calls[0]?.url ?? '');
    expect(url.pathname).toBe('/api/v1.0/portal/documents');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: '2',
      pageSize: '25',
      q: 'Buyer Two',
      type: 'I',
      from: '2026-12-01',
      to: '2026-12-31',
    });
    expect(calls[0]?.headers).toEqual({ accept: 'application/json', authorization: 'Bearer portal-token' });
    expect(calls[0]?.body).toBeUndefined();
  });
it('sends no empty filters, and counts the items when the portal gives no total', async () => {
    const { client, calls } = portalWith([json(200, { items: [{ uuid: 'uuid-1' }], total: 'many' })]);
    const answer = await client.documents('preproduction', 't', { page: 1, pageSize: 10 });
    expect(answer).toMatchObject({ total: 1 });
    expect(new URL(calls[0]?.url ?? '').search).toBe('?page=1&pageSize=10');

    const shapeless = portalWith([json(200, { items: 'not a list' })]);
    await expect(shapeless.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).resolves.toEqual({
      items: [],
      total: 0,
    });

    const unreadable = portalWith([new Response('<html>papers</html>', { status: 200 })]);
    await expect(unreadable.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).resolves.toEqual({
      items: [],
      total: 0,
    });
  });
it('says the sign-in expired on 401 and names the status otherwise', async () => {
    const expired = portalWith([json(401, {})]);
    await expect(expired.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).rejects.toMatchObject({
      status: 401,
      message: 'The Tax Portal sign-in has expired',
    });
    const down = portalWith([json(500, {})]);
    await expect(down.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).rejects.toMatchObject({
      status: 500,
      message: 'The Tax Portal answered HTTP 500',
    });
  });
it('returns the paper PDF byte for byte, encoding the uuid into the path', async () => {
    const bytes = Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.from([0x00, 0xff, 0xfe])]);
    const { client, calls } = portalWith([new Response(bytes, { status: 200, headers: { 'content-type': 'application/pdf' } })]);
    await expect(client.pdf('preproduction', 'portal-token', 'uuid/1 ?')).resolves.toEqual(bytes);
    expect(calls[0]?.url).toBe(`${LAN}/api/v1.0/portal/documents/uuid%2F1%20%3F/pdf`);
    expect(calls[0]?.headers.authorization).toBe('Bearer portal-token');
  });
it('reports an unreachable portal as status 0, whatever the transport said', async () => {
    const thrown = portalWith([new Error('connect ECONNREFUSED 127.0.0.1:9')]);
    await expect(thrown.client.login('preproduction', 'u', 'p')).rejects.toMatchObject({
      status: 0,
      message: 'The Tax Portal could not be reached',
    });
    const thrownText = portalWith(['socket hang up']);
    await expect(thrownText.client.documents('preproduction', 't', { page: 1, pageSize: 10 })).rejects.toMatchObject({ status: 0 });
  });
});
