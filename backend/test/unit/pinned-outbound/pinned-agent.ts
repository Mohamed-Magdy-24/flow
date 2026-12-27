import { createServer, Agent as HttpAgent, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import { Agent as HttpsAgent } from 'node:https';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';
import { pinnedAgent } from '../../../src/shared/pinned-outbound.js';
import { PUBLIC_IP } from './pinned-outbound-dns-rebinding-closure.js';

describe('pinned outbound (DNS rebinding closure)', () => {
let server: Server | null = null;
afterEach(async () => {
    if (server) {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server!.close(() => resolve()));
    }
    server = null;
  });
async function _listen(
    handler: (req: IncomingMessage, res: ServerResponse) => void = (req, res) => {
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ host: req.headers.host ?? null, url: req.url ?? null }));
    },
    host = '127.0.0.1',
  ): Promise<number> {
    server = createServer(handler);
    await new Promise<void>((resolve) => server!.listen(0, host, resolve));
    return (server.address() as AddressInfo).port;
  }
describe('pinnedAgent', () => {
    type PinnedLookup = (
      hostname: string,
      options: { all?: boolean },
      callback: (
        err: NodeJS.ErrnoException | null,
        address?: string | { address: string; family: number }[],
        family?: number,
      ) => void,
    ) => void;
    const lookupOf = (agent: HttpAgent | HttpsAgent): PinnedLookup =>
      (agent as unknown as { options: { lookup: PinnedLookup } }).options.lookup;

    it('builds an https agent for https: and an http agent otherwise', () => {
      const https = pinnedAgent('https:', [PUBLIC_IP]);
      const http = pinnedAgent('http:', [PUBLIC_IP]);
      try {
        expect(https).toBeInstanceOf(HttpsAgent);
        expect(http).toBeInstanceOf(HttpAgent);
        expect(http).not.toBeInstanceOf(HttpsAgent);
      } finally {
        https.destroy();
        http.destroy();
      }
    });

    it('its lookup can only answer with the judged addresses, whatever hostname is asked', async () => {
      const agent = pinnedAgent('https:', ['192.168.1.20', '2001:db8::1']);
      try {
        const lookup = lookupOf(agent);
        const all = await new Promise<{ address: string; family: number }[]>((resolve, reject) => {
          lookup('anything.example.test', { all: true }, (err, address) =>
            err ? reject(err) : resolve(address as { address: string; family: number }[]),
          );
        });
        expect(all).toEqual([
          { address: '192.168.1.20', family: 4 },
          { address: '2001:db8::1', family: 6 },
        ]);
        const single = await new Promise<{ address: string; family: number }>((resolve, reject) => {
          lookup('anything.example.test', {}, (err, address, family) =>
            err ? reject(err) : resolve({ address: address as string, family: family as number }),
          );
        });
        expect(single).toEqual({ address: '192.168.1.20', family: 4 });
      } finally {
        agent.destroy();
      }
    });

    it('single-socket mode keeps one keep-alive socket; the default does not', () => {
      const single = pinnedAgent('http:', ['127.0.0.1'], true);
      const plain = pinnedAgent('http:', ['127.0.0.1']);
      try {
        expect(single.maxSockets).toBe(1);
        expect((single as unknown as { keepAlive: boolean }).keepAlive).toBe(true);
        expect(plain.maxSockets).toBe(Infinity);
      } finally {
        single.destroy();
        plain.destroy();
      }
    });
  });
});
