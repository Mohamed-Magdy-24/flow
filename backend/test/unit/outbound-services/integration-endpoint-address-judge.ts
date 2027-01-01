import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { endpointInput } from '../../../src/application/integration-service.js';

export interface Seen {
  method: string;
  url: string;
  headers: IncomingMessage['headers'];
  body: string;
}

export const servers: Server[] = [];

afterEach(async () => {
  while (servers.length > 0) {
    const server = servers.pop() as Server;
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

export async function listen(handler: (seen: Seen, res: ServerResponse) => void): Promise<{ base: string; seen: Seen[] }> {
  const seen: Seen[] = [];
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const recorded: Seen = {
        method: req.method ?? '',
        url: req.url ?? '',
        headers: req.headers,
        body: Buffer.concat(chunks).toString('utf8'),
      };
      seen.push(recorded);
      handler(recorded, res);
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return { base: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, seen };
}

describe('the integration endpoint address judge', () => {
  it('accepts a LAN endpoint and a public one, with the documented defaults', () => {
    const lan = endpointInput.parse({ direction: 'outbound', url: 'http://192.168.1.20:8080/hook' });
    expect(lan).toMatchObject({ method: 'POST', headers: {}, timeoutMs: 10_000 });
    expect(endpointInput.safeParse({ direction: 'outbound', url: 'https://hooks.example.com/flow' }).success).toBe(true);
    expect(endpointInput.safeParse({ direction: 'outbound', url: 'http://nav:7048/hook' }).success).toBe(true);
  });

  it('accepts an inbound endpoint with no address at all', () => {
    expect(endpointInput.safeParse({ direction: 'inbound', url: null }).success).toBe(true);
    expect(endpointInput.safeParse({ direction: 'inbound' }).success).toBe(true);
  });

  it.each([
    'http://169.254.169.254/latest/meta-data/',
    'http://0xA9FEA9FE/latest/meta-data/',
    'http://metadata.google.internal/computeMetadata/v1/',
    'http://[fd00:ec2::254]/latest/meta-data/',
    'http://100.100.100.200/latest/meta-data/',
  ])('refuses the metadata endpoint %s at save time', (url) => {
    const parsed = endpointInput.safeParse({ direction: 'outbound', url });
    expect(parsed.success).toBe(false);
    if (!parsed.success) expect(parsed.error.issues.map((i) => i.message).join(' ')).toContain('metadata');
  });

  it('refuses non-http schemes and credentials embedded in the address', () => {
    const ftp = endpointInput.safeParse({ direction: 'outbound', url: 'ftp://files.example.com/hook' });
    expect(ftp.success).toBe(false);
    // The refusal names its cause as a code the screens translate, not as an English sentence.
    if (!ftp.success) expect(ftp.error.issues.map((i) => i.message)).toContain('outbound_scheme');

    const credentialed = endpointInput.safeParse({ direction: 'outbound', url: 'https://user:secret@hooks.example.com/flow' });
    expect(credentialed.success).toBe(false);
    if (!credentialed.success) expect(credentialed.error.issues.map((i) => i.message)).toContain('outbound_credentials');
  });

  it('refuses an address that is not a URL', () => {
    expect(endpointInput.safeParse({ direction: 'outbound', url: 'not a url' }).success).toBe(false);
    expect(endpointInput.safeParse({ direction: 'outbound', url: '' }).success).toBe(false);
  });
});
