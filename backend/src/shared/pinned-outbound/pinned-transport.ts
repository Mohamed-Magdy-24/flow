import { lookup } from 'node:dns/promises';
import { request as httpRequest, Agent as HttpAgent } from 'node:http';
import { request as httpsRequest, Agent as HttpsAgent } from 'node:https';
import { isIP } from 'node:net';
import { isBlockedAddress, isPrivateAddress } from '../../domain/outbound-url.js';
import { destinationAllowsAddress, type ApprovedDestination } from '../../domain/approved-destination.js';

export type { ApprovedDestination };


export const MAX_RESPONSE_BYTES = 25 * 1024 * 1024;

export const CROSS_ORIGIN_SAFE_HEADERS = new Set(['accept', 'accept-language', 'user-agent']);

export interface PinnedResponse {
  status: number;
  ok: boolean;
  headers: {[key: string]: string};
  text: string;
  body: Buffer;
}

export interface PinnedOptions {
  /**
   * The approved destination this call belongs to. There is no policy flag:
   * a call without an approved destination (registry row, operator config,
   * or fixed public service) does not exist as a type, and a pending or
   * revoked row is refused at runtime too.
   */
  destination: ApprovedDestination;
  method?: string;
  headers?: {[key: string]: string};
  body?: string | Uint8Array;
  signal?: AbortSignal;
  /** Seam for tests: how a hostname is resolved (once per hop). */
  resolveHost?: (hostname: string) => Promise<readonly string[]>;
  /** Test seam: replaces the socket dial after judging/pinning. Production never sets it. */
  fetchImpl?: typeof fetch;
  /** Keep one socket for a connection-bound exchange (NTLM). */
  keepAliveSingleSocket?: boolean;
  /** Response-size cap in bytes (default MAX_RESPONSE_BYTES). */
  maxResponseBytes?: number;
}

export class OutboundRefused extends Error {}

export const defaultResolve = async (hostname: string): Promise<readonly string[]> =>
  (await lookup(hostname, { all: true, verbatim: true })).map((a) => a.address);

export function judgeResolvedAddresses(
  host: string,
  addresses: readonly string[],
  destination: ApprovedDestination,
): readonly string[] {
  if (addresses.length === 0) throw new OutboundRefused(`The address ${host} could not be resolved`);
  for (const address of addresses) {
    if (isBlockedAddress(address)) {
      throw new OutboundRefused('This address resolves to a cloud metadata endpoint no source may point at');
    }
    if (!destinationAllowsAddress(destination, address)) {
      throw new OutboundRefused(
        isPrivateAddress(address)
          ? 'This address resolves inside the local network, which this destination was not approved to call'
          : 'This address resolves to an endpoint no source may point at',
      );
    }
  }
  return addresses;
}

export function pinnedAgent(protocol: string, addresses: readonly string[], singleSocket = false): HttpAgent | HttpsAgent {
  const pinnedLookup = (
    _hostname: string,
    options: { all?: boolean },
    callback: (err: NodeJS.ErrnoException | null, address?: string | { address: string; family: number }[], family?: number) => void,
  ): void => {
    const entries = addresses.map((address) => ({ address, family: isIP(address) === 6 ? 6 : 4 }));
    if (options?.all) callback(null, entries);
    else callback(null, entries[0]!.address, entries[0]!.family);
  };
  const agentOptions = {
    lookup: pinnedLookup,
    ...(singleSocket ? { keepAlive: true, maxSockets: 1 } : {}),
  } as never;
  return protocol === 'https:' ? new HttpsAgent(agentOptions) : new HttpAgent(agentOptions);
}

export function rawOnce(
  url: URL,
  init: { method: string; headers: {[key: string]: string}; body?: string | Uint8Array },
  signal: AbortSignal | undefined,
  agent: HttpAgent | HttpsAgent,
  maxResponseBytes: number,
): Promise<PinnedResponse> {
  const send = url.protocol === 'https:' ? httpsRequest : httpRequest;
  return new Promise((resolve, reject) => {
    const req = send(url, { method: init.method, headers: init.headers, agent, ...(signal ? { signal } : {}) }, (res) => {
      const chunks: Buffer[] = [];
      let received = 0;
      res.on('data', (c: Buffer) => {
        received += c.length;
        if (received > maxResponseBytes) {
          // Refuse, do not truncate: a truncated body parsed as whole is worse
          // than a named failure. Destroying the request stops the flood.
          req.destroy();
          reject(new OutboundRefused(`The service answered with more than ${maxResponseBytes} bytes, which is refused`));
          return;
        }
        chunks.push(c);
      });
      res.on('end', () => {
        const headers: {[key: string]: string} = {};
        for (const [name, value] of Object.entries(res.headers)) {
          headers[name.toLowerCase()] = Array.isArray(value) ? value.join(', ') : String(value ?? '');
        }
        const status = res.statusCode ?? 0;
        const body = Buffer.concat(chunks);
        resolve({ status, ok: status >= 200 && status < 300, headers, text: body.toString('utf8'), body });
      });
    });
    req.on('error', reject);
    if (init.body !== undefined) req.write(init.body);
    req.end();
  });
}

export async function readCapped(fetched: Response, maxResponseBytes: number): Promise<Buffer> {
  if (!fetched.body) {
    const buf = Buffer.from(await fetched.arrayBuffer());
    if (buf.length > maxResponseBytes) {
      throw new OutboundRefused(`The service answered with more than ${maxResponseBytes} bytes, which is refused`);
    }
    return buf;
  }
  const reader = fetched.body.getReader();
  const chunks: Buffer[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.length;
    if (received > maxResponseBytes) {
      await reader.cancel().catch(() => undefined);
      throw new OutboundRefused(`The service answered with more than ${maxResponseBytes} bytes, which is refused`);
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}
