import { createServer, type Server } from 'node:http';
import { afterEach, describe, expect, it } from 'vitest';
import { HttpSigningBridge, SIGNING_BRIDGE_CONTRACT } from '../../src/infrastructure/eta/signing-bridge-client.js';
import { SigningBridgeError } from '../../src/application/eta-ports.js';

const REQUEST = {
  internalUuid: '6f6b0d2e-6f0a-4d38-9f0f-0e9b0b6d1a11',
  canonicalHash: 'a'.repeat(64),
  document: '{"documentType":"I","internalID":"PR-1"}',
  environment: 'preproduction' as const,
};

const servers: Server[] = [];
afterEach(async () => {
  while (servers.length > 0) await new Promise<void>((resolve) => (servers.pop() as Server).close(() => resolve()));
});

function startBridge(handler: (body: string, headers: Record<string, string | string[] | undefined>, res: import('node:http').ServerResponse) => void) {
  const seen: { body: string; headers: Record<string, string | string[] | undefined> }[] = [];
  const server = createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      seen.push({ body, headers: req.headers });
      handler(body, req.headers, res);
    });
  });
  return new Promise<{ base: string; seen: typeof seen }>((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      servers.push(server);
      const address = server.address();
      const port = typeof address === 'object' && address ? address.port : 0;
      resolve({ base: `http://127.0.0.1:${port}`, seen });
    });
  });
}

describe('the signing bridge boundary', () => {
  it('is not configured when the installation has no bridge, and refuses to sign', async () => {
    const bridge = new HttpSigningBridge({ url: null, token: null });
    expect(bridge.configured).toBe(false);
    await expect(bridge.sign(REQUEST)).rejects.toBeInstanceOf(SigningBridgeError);
  });

  it('sends the document, the hash and the contract, and keeps the signature verbatim', async () => {
    const eta = await startBridge((_body, _headers, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ contract: SIGNING_BRIDGE_CONTRACT, signature: 'MIIB\n  AQ==', certificateThumbprint: 'AB:CD' }));
    });
    const bridge = new HttpSigningBridge({ url: eta.base, token: 'bridge-token-1234567890' });

    const result = await bridge.sign(REQUEST);

    const sent = JSON.parse(eta.seen[0]?.body ?? '{}') as Record<string, unknown>;
    expect(eta.seen[0]?.headers.authorization).toBe('Bearer bridge-token-1234567890');
    expect(sent.contract).toBe(SIGNING_BRIDGE_CONTRACT);
    expect(sent.internalUuid).toBe(REQUEST.internalUuid);
    expect(sent.canonicalHash).toBe(REQUEST.canonicalHash);
    expect(sent.document).toBe(REQUEST.document);
    expect(sent.environment).toBe('preproduction');
    expect(result.signature).toBe('MIIBAQ==');
    expect(result.certificateThumbprint).toBe('AB:CD');
  });

  it('refuses an answer that is not for this contract', async () => {
    const eta = await startBridge((_body, _headers, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ contract: 'something-else', signature: 'AAAA' }));
    });
    const bridge = new HttpSigningBridge({ url: eta.base, token: 'bridge-token-1234567890' });
    await expect(bridge.sign(REQUEST)).rejects.toThrow(/contract/);
  });

  it('refuses an empty or non-base64 signature rather than storing it', async () => {
    const empty = await startBridge((_body, _headers, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ contract: SIGNING_BRIDGE_CONTRACT, signature: '' }));
    });
    await expect(new HttpSigningBridge({ url: empty.base, token: 'bridge-token-1234567890' }).sign(REQUEST)).rejects.toThrow(/without a signature/);

    const garbage = await startBridge((_body, _headers, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ contract: SIGNING_BRIDGE_CONTRACT, signature: 'not base64 !!!' }));
    });
    await expect(new HttpSigningBridge({ url: garbage.base, token: 'bridge-token-1234567890' }).sign(REQUEST)).rejects.toThrow(/not base64/);
  });

  it('keeps the bridge token out of an error message', async () => {
    const eta = await startBridge((_body, _headers, res) => {
      res.writeHead(500, { 'content-type': 'text/plain' });
      res.end('bridge failed with token bridge-token-1234567890');
    });
    const bridge = new HttpSigningBridge({ url: eta.base, token: 'bridge-token-1234567890' });
    await expect(bridge.sign(REQUEST)).rejects.toThrow(/\*\*\*/);
    await expect(bridge.sign(REQUEST)).rejects.not.toThrow(/bridge-token-1234567890/);
  });

  it('treats an unreachable bridge as a failure to sign, never as a signature', async () => {
    const bridge = new HttpSigningBridge({ url: 'http://127.0.0.1:9', token: 'bridge-token-1234567890', timeoutMs: 2000 });
    await expect(bridge.sign(REQUEST)).rejects.toBeInstanceOf(SigningBridgeError);
  });
});
